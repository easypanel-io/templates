import {
  Output,
  randomPassword,
  randomString,
  Services,
} from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const redisPassword = randomPassword();
  const cookieSecret = randomString(32);
  const encryptionKey = randomString(32);

  const apiHost = `$(PROJECT_NAME)_${input.appServiceName}-api`;
  const dashboardHost = `$(PROJECT_NAME)_${input.appServiceName}-dashboard`;
  const clickhouseHost = `$(PROJECT_NAME)_${input.appServiceName}-clickhouse`;
  const redpandaHost = `$(PROJECT_NAME)_${input.appServiceName}-redpanda`;
  const redisHost = `$(PROJECT_NAME)_${input.appServiceName}-redis`;

  const apiUrl = `https://${input.appDomain}/api`;
  const dashboardUrl = `https://${input.appDomain}`;

  // One container runs the API and the background jobs (ROLE=all), so the
  // SQLite metadata file has a single writer. It waits for ClickHouse and
  // Redpanda, applies migrations, then starts.
  const apiCommand = [
    `until curl -fsS http://${clickhouseHost}:8123/ping >/dev/null; do sleep 2; done`,
    `until curl -fsS http://${redpandaHost}:9644/v1/status/ready >/dev/null; do sleep 2; done`,
    `cd /app/packages/db && bun ./scripts/migrate-sqlite.ts && bun ./scripts/migrate-code.ts`,
    `cd /app/apps/api && exec bun run src/main.ts`,
  ].join("; ");

  const caddyFile = `:80 {
  handle_path /api/* {
    reverse_proxy ${apiHost}:3000
  }
  handle {
    reverse_proxy ${dashboardHost}:3000
  }
}
`;

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: { type: "image", image: "caddy:2.8.4-alpine" },
      domains: [{ host: input.appDomain, port: 80 }],
      mounts: [
        {
          type: "file",
          content: caddyFile,
          mountPath: "/etc/caddy/Caddyfile",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-api`,
      source: { type: "image", image: input.apiServiceImage },
      env: [
        `NODE_ENV=production`,
        `SELF_HOSTED=true`,
        `ROLE=all`,
        `DATABASE_URL=file:/data/flarepanel.db`,
        `CLICKHOUSE_URL=http://${clickhouseHost}:8123/flarepanel`,
        `REDIS_URL=redis://default:${redisPassword}@${redisHost}:6379`,
        `KAFKA_BROKERS=${redpandaHost}:9092`,
        `API_URL=${apiUrl}`,
        `DASHBOARD_URL=${dashboardUrl}`,
        `COOKIE_SECRET=${cookieSecret}`,
        `ENCRYPTION_KEY=${encryptionKey}`,
        `TRUSTED_IP_HEADER_ORDER=x-real-ip,x-forwarded-for`,
        `ALLOW_REGISTRATION=false`,
        `ALLOW_INVITATION=true`,
        `SMTP_HOST=${input.smtpHost ?? ""}`,
        `SMTP_PORT=${input.smtpPort ?? ""}`,
        `SMTP_USER=${input.smtpUser ?? ""}`,
        `SMTP_PASS=${input.smtpPass ?? ""}`,
        `EMAIL_SENDER=${input.emailSender ?? ""}`,
      ].join("\n"),
      deploy: { command: `sh -c "${apiCommand}"` },
      mounts: [{ type: "volume", name: "data", mountPath: "/data" }],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-dashboard`,
      source: { type: "image", image: input.dashboardServiceImage },
      env: [
        `NODE_ENV=production`,
        `SELF_HOSTED=true`,
        `API_URL=${apiUrl}`,
        `API_URL_SSR=http://${apiHost}:3000`,
        `DASHBOARD_URL=${dashboardUrl}`,
      ].join("\n"),
    },
  });

  services.push({
    type: "redis",
    data: {
      serviceName: `${input.appServiceName}-redis`,
      password: redisPassword,
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-clickhouse`,
      source: {
        type: "image",
        image: "clickhouse/clickhouse-server:26.1.3.52",
      },
      env: [`CLICKHOUSE_DB=flarepanel`, `CLICKHOUSE_SKIP_USER_SETUP=1`].join(
        "\n"
      ),
      mounts: [
        { type: "volume", name: "data", mountPath: "/var/lib/clickhouse" },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-redpanda`,
      source: { type: "image", image: "redpandadata/redpanda:v25.1.4" },
      deploy: {
        command: [
          "rpk redpanda start",
          "--kafka-addr=internal://0.0.0.0:9092",
          `--advertise-kafka-addr=internal://${redpandaHost}:9092`,
          "--rpc-addr=0.0.0.0:33145",
          `--advertise-rpc-addr=${redpandaHost}:33145`,
          "--smp=1",
          "--memory=1G",
          "--mode=dev-container",
          "--default-log-level=warn",
        ].join(" "),
      },
      mounts: [
        { type: "volume", name: "data", mountPath: "/var/lib/redpanda/data" },
      ],
    },
  });

  return { services };
}
