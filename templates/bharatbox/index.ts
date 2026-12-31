import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const databasePassword = randomPassword();
  const storagePassword = randomPassword();
  const redisPassword = randomPassword();
  // AUTH_ENCRYPTION_KEY must be 64 hex characters.
  const hex = "0123456789abcdef";
  let authEncryptionKey = "";
  for (let i = 0; i < 64; i++) {
    authEncryptionKey += hex[Math.floor(Math.random() * hex.length)];
  }

  const dbHost = `$(PROJECT_NAME)_${input.appServiceName}-db`;
  const storageHost = `$(PROJECT_NAME)_${input.appServiceName}-storage`;
  const apiHost = `$(PROJECT_NAME)_${input.appServiceName}-api`;
  const redisHost = `$(PROJECT_NAME)_${input.appServiceName}-redis`;

  const commonEnv = [
    `DATABASE_URL=postgresql://postgres:${databasePassword}@${dbHost}:5432/$(PROJECT_NAME)`,
    `S3_ENDPOINT=http://${storageHost}:9000`,
    "S3_PATH_STYLE=true",
    "AWS_ACCESS_KEY_ID=bharatbox",
    `AWS_SECRET_ACCESS_KEY=${storagePassword}`,
    `AUTH_ENCRYPTION_KEY=${authEncryptionKey}`,
    "PUBLIC_ORIGIN=https://$(EASYPANEL_DOMAIN)",
    "DEFAULT_QUOTA_GIB=1",
  ].join("\n");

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

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-storage`,
      source: {
        type: "image",
        image: input.storageServiceImage,
      },
      env: [
        "MINIO_ROOT_USER=bharatbox",
        `MINIO_ROOT_PASSWORD=${storagePassword}`,
      ].join("\n"),
      deploy: {
        command: "minio server /data",
      },
      mounts: [
        {
          type: "volume",
          name: "objects",
          mountPath: "/data",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-api`,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [commonEnv, "S3_INIT_BUCKET=true"].join("\n"),
      deploy: {
        command: "node dist/server.js",
      },
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-worker`,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        commonEnv,
        `REDIS_URL=redis://default:${redisPassword}@${redisHost}:6379`,
      ].join("\n"),
      deploy: {
        command: "node dist/worker.js",
      },
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-media`,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: commonEnv,
      deploy: {
        command: "node dist/media-worker.js",
      },
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        `API_ORIGIN=http://${apiHost}:4000`,
        "PUBLIC_ORIGIN=https://$(EASYPANEL_DOMAIN)",
      ].join("\n"),
      deploy: {
        command: "npm run web -- --hostname 0.0.0.0 --port 8080",
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8080,
        },
      ],
    },
  });

  return { services };
}
