import { randomBytes } from "crypto";
import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const databasePassword = randomPassword();
  const redisPassword = randomPassword();
  const encryptionKey = randomBytes(24).toString("hex");
  const runnersAuthToken = randomBytes(24).toString("hex");
  const workerServiceName = `${input.appServiceName}-worker`;

  const sharedEnv = [
    `DB_TYPE=postgresdb`,
    `DB_POSTGRESDB_HOST=$(PROJECT_NAME)_${input.appServiceName}-db`,
    `DB_POSTGRESDB_PORT=5432`,
    `DB_POSTGRESDB_DATABASE=$(PROJECT_NAME)`,
    `DB_POSTGRESDB_USER=postgres`,
    `DB_POSTGRESDB_PASSWORD=${databasePassword}`,
    `N8N_ENCRYPTION_KEY=${encryptionKey}`,
    `EXECUTIONS_MODE=queue`,
    `QUEUE_BULL_REDIS_HOST=$(PROJECT_NAME)_${input.appServiceName}-redis`,
    `QUEUE_BULL_REDIS_PORT=6379`,
    `QUEUE_BULL_REDIS_PASSWORD=${redisPassword}`,
  ];

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        ...sharedEnv,
        `OFFLOAD_MANUAL_EXECUTIONS_TO_WORKERS=true`,
        `WEBHOOK_URL=https://$(PRIMARY_DOMAIN)`,
        `N8N_HOST=$(PRIMARY_DOMAIN)`,
        `N8N_PROTOCOL=https`,
        `N8N_PROXY_HOPS=1`,
        `EXECUTIONS_DATA_PRUNE=true`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        zeroDowntime: false,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 5678,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/home/node/.n8n",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: workerServiceName,
      env: [
        ...sharedEnv,
        `N8N_RUNNERS_MODE=external`,
        `N8N_RUNNERS_AUTH_TOKEN=${runnersAuthToken}`,
        `N8N_RUNNERS_BROKER_LISTEN_ADDRESS=0.0.0.0`,
        `QUEUE_HEALTH_CHECK_ACTIVE=true`,
        `WORKER_CONCURRENCY=${input.workerConcurrency}`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command:
          'exec tini -- /docker-entrypoint.sh worker --concurrency="$WORKER_CONCURRENCY"',
      },
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${workerServiceName}-runner`,
      env: [
        `N8N_RUNNERS_AUTH_TOKEN=${runnersAuthToken}`,
        `N8N_RUNNERS_TASK_BROKER_URI=http://$(PROJECT_NAME)_${workerServiceName}:5679`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.runnerServiceImage,
      },
    },
  });

  services.push({
    type: "postgres",
    data: {
      serviceName: `${input.appServiceName}-db`,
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

  return { services };
}
