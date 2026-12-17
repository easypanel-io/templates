import {
  Output,
  randomPassword,
  randomString,
  Services,
} from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  const clickhousePassword = randomPassword();
  const databasePassword = randomPassword();
  const redisPassword = randomPassword();
  const betterAuthSecret = randomString(32);

  const caddyFile = `
http://{$DOMAIN_NAME} {
    # Enable compression
    encode zstd gzip

    handle /api/* {
        reverse_proxy {$BACKEND_HOST}:3001
    }


    # Proxy all other requests to the client service
    handle {
        reverse_proxy {$CLIENT_HOST}:3002
    }

} 
`;

  const clickhouseNetworkConfig = `<clickhouse>
    <listen_host>0.0.0.0</listen_host>
</clickhouse>
`;

  const clickhouseLoggingConfig = `<clickhouse>
  <logger>
      <level>warning</level>
      <console>true</console>
  </logger>
  <query_thread_log remove="remove"/>
  <query_log remove="remove"/>
  <query_views_log remove="remove"/>
  <query_metric_log remove="remove"/>
  <error_log remove="remove"/>
  <opentelemetry_span_log remove="remove"/>
  <text_log remove="remove"/>
  <trace_log remove="remove"/>
  <metric_log remove="remove"/>
  <asynchronous_metric_log remove="remove"/>
  <session_log remove="remove"/>
  <part_log remove="remove"/>
  <latency_log remove="remove"/>
  <processors_profile_log remove="remove"/>
</clickhouse>
`;

  const clickhouseUserSettings = `<clickhouse>
  <profiles>
    <default>
      <enable_json_type>1</enable_json_type>
      <async_insert>1</async_insert>
      <wait_for_async_insert>1</wait_for_async_insert>
      <log_queries>0</log_queries>
      <log_query_threads>0</log_query_threads>
      <log_processors_profiles>0</log_processors_profiles>
    </default>
  </profiles>
</clickhouse>
`;

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-caddy`,
      source: { type: "image", image: input.caddyImage },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 80,
        },
      ],
      env: [
        `DOMAIN_NAME=$(PRIMARY_DOMAIN)`,
        `BACKEND_HOST=$(PROJECT_NAME)-${input.appServiceName}-backend`,
        `CLIENT_HOST=$(PROJECT_NAME)-${input.appServiceName}-client`,
      ].join("\n"),
      mounts: [
        {
          type: "file",
          content: caddyFile,
          mountPath: "/etc/caddy/Caddyfile",
        },
        {
          type: "volume",
          name: "caddy-data",
          mountPath: "/data",
        },
        {
          type: "volume",
          name: "caddy-config",
          mountPath: "/config",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-clickhouse`,
      source: { type: "image", image: input.clickhouseImage },
      env: [
        `CLICKHOUSE_DB=$(PROJECT_NAME)`,
        `CLICKHOUSE_USER=default`,
        `CLICKHOUSE_PASSWORD=${clickhousePassword}`,
        `CLICKHOUSE_DEFAULT_ACCESS_MANAGEMENT=1`,
      ].join("\n"),
      mounts: [
        {
          type: "volume",
          name: "clickhouse-data",
          mountPath: "/var/lib/clickhouse",
        },
        {
          type: "file",
          content: clickhouseNetworkConfig,
          mountPath: "/etc/clickhouse-server/config.d/network.xml",
        },
        {
          type: "file",
          content: clickhouseLoggingConfig,
          mountPath: "/etc/clickhouse-server/config.d/logging_rules.xml",
        },
        {
          type: "file",
          content: clickhouseUserSettings,
          mountPath: "/etc/clickhouse-server/users.d/user_settings.xml",
        },
      ],
    },
  });

  services.push({
    type: "postgres",
    data: {
      serviceName: `${input.appServiceName}-postgres`,
      password: databasePassword,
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
      serviceName: `${input.appServiceName}-backend`,
      source: { type: "image", image: input.backendImage },
      env: [
        `NODE_ENV=production`,
        `CLICKHOUSE_HOST=http://$(PROJECT_NAME)-${input.appServiceName}-clickhouse:8123`,
        `CLICKHOUSE_DB=$(PROJECT_NAME)`,
        `CLICKHOUSE_PASSWORD=${clickhousePassword}`,
        `POSTGRES_HOST=$(PROJECT_NAME)-${input.appServiceName}-postgres`,
        `POSTGRES_PORT=5432`,
        `POSTGRES_DB=$(PROJECT_NAME)`,
        `POSTGRES_USER=postgres`,
        `POSTGRES_PASSWORD=${databasePassword}`,
        `REDIS_HOST=$(PROJECT_NAME)-${input.appServiceName}-redis`,
        `REDIS_PORT=6379`,
        `REDIS_PASSWORD=${redisPassword}`,
        `BETTER_AUTH_SECRET=${betterAuthSecret}`,
        `BASE_URL=https://$(PROJECT_NAME)-${input.appServiceName}-caddy.$(EASYPANEL_HOST)`,
        `DISABLE_SIGNUP=false`,
        `RESEND_API_KEY=`,
      ].join("\n"),
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-client`,
      source: { type: "image", image: input.clientImage },
      env: [
        `NODE_ENV=production`,
        `NEXT_PUBLIC_BACKEND_URL=https://$(PROJECT_NAME)-${input.appServiceName}-caddy.$(EASYPANEL_HOST)`,
        `NEXT_PUBLIC_DISABLE_SIGNUP=false`,
      ].join("\n"),
    },
  });

  return { services };
}
