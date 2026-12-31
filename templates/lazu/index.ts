import {
  Output,
  randomPassword,
  randomString,
  Services,
} from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  const dbPassword = randomPassword();
  const telemetryPassword = randomPassword();
  const redisPassword = randomPassword();
  const rootPassword = randomPassword();
  const sessionSecret = randomString(64);
  const cryptoSecret = randomString(64);

  const dbService = `${input.appServiceName}-db`;
  const telemetryService = `${input.appServiceName}-telemetry`;
  const redisService = `${input.appServiceName}-redis`;
  const backendService = `${input.appServiceName}-backend`;
  const workerService = `${input.appServiceName}-worker`;

  const databaseUrl = `postgresql://postgres:${dbPassword}@$(PROJECT_NAME)_${dbService}:5432/$(PROJECT_NAME)?sslmode=disable`;
  const telemetryUrl = `postgresql://postgres:${telemetryPassword}@$(PROJECT_NAME)_${telemetryService}:5432/$(PROJECT_NAME)?sslmode=disable`;
  const redisUrl = `redis://default:${redisPassword}@$(PROJECT_NAME)_${redisService}:6379/0`;

  services.push({
    type: "postgres",
    data: {
      serviceName: dbService,
      password: dbPassword,
    },
  });

  services.push({
    type: "postgres",
    data: {
      serviceName: telemetryService,
      password: telemetryPassword,
    },
  });

  services.push({
    type: "redis",
    data: {
      serviceName: redisService,
      password: redisPassword,
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: backendService,
      source: {
        type: "image",
        image: input.apiServiceImage,
      },
      env: [
        `DATABASE_URL=${databaseUrl}`,
        `TELEMETRY_DATABASE_URL=${telemetryUrl}`,
        `REDIS_CONN_STRING=${redisUrl}`,
        `PROCESS_ROLE=api`,
        `LAZU_RUN_MIGRATIONS_ON_START=true`,
        `LAZU_BOOTSTRAP_LEDGER_ON_START=true`,
        `ROOT_USERNAME=${input.rootUsername}`,
        `ROOT_PASSWORD=${rootPassword}`,
        `SESSION_SECRET=${sessionSecret}`,
        `CRYPTO_SECRET=${cryptoSecret}`,
        `FRONTEND_BASE_URL=https://$(PRIMARY_DOMAIN)`,
        `LOG_LEVEL=warn`,
        `ACCESS_LOG=false`,
        `GORM_LOG_LEVEL=error`,
        `ERROR_LOG_ENABLED=true`,
        `GOMEMLIMIT=384MiB`,
        `GOGC=50`,
      ].join("\n"),
      deploy: {
        command: `/entrypoint.sh --log-dir /data/logs`,
      },
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/data",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: workerService,
      source: {
        type: "image",
        image: input.apiServiceImage,
      },
      env: [
        `DATABASE_URL=${databaseUrl}`,
        `TELEMETRY_DATABASE_URL=${telemetryUrl}`,
        `REDIS_CONN_STRING=${redisUrl}`,
        `PROCESS_ROLE=worker`,
        `LAZU_MIGRATION_MODE=validate`,
        `SESSION_SECRET=${sessionSecret}`,
        `CRYPTO_SECRET=${cryptoSecret}`,
        `LOG_LEVEL=warn`,
        `GORM_LOG_LEVEL=error`,
        `TRENDING_CACHE_WARMER_BASE_URL=http://$(PROJECT_NAME)_${backendService}:3000`,
        `TRENDING_WARMER_INTERVAL_SECONDS=600`,
        `GOMEMLIMIT=128MiB`,
        `GOGC=50`,
      ].join("\n"),
      deploy: {
        command: `/entrypoint.sh /worker`,
      },
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/data",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.frontendServiceImage,
      },
      deploy: {
        command: `sh -c "sed -i 's/lazu-backend/$(PROJECT_NAME)_${backendService}/g' /etc/nginx/templates/default.conf.template && exec /docker-entrypoint.sh nginx -g 'daemon off;'"`,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 80,
        },
      ],
    },
  });

  return { services };
}
