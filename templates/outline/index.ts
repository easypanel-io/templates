import {
  Output,
  randomPassword,
  randomString,
  Services,
} from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const appKey = randomString(64);
  const appUtilsSecret = randomString(64);
  const databasePassword = randomPassword();
  const redisPassword = randomPassword();

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `PGSSLMODE=disable`,
        `SECRET_KEY=${appKey}`,
        `UTILS_SECRET=${appUtilsSecret}`,
        `DATABASE_URL=postgres://postgres:${databasePassword}@$(PROJECT_NAME)_${input.databaseServiceName}:5432/$(PROJECT_NAME)?sslmode=disable`,
        `REDIS_URL=redis://default:${redisPassword}@$(PROJECT_NAME)_${input.redisServiceName}:6379`,
        `DB_HOST=$(PROJECT_NAME)_${input.databaseServiceName}`,
        `URL=https://${input.domainURL || "$(EASYPANEL_DOMAIN)"}`,
        `PORT=3000`,
        `FILE_STORAGE=local`,
        `FILE_STORAGE_LOCAL_ROOT_DIR=/var/lib/outline/data`,
        `FILE_STORAGE_UPLOAD_MAX_SIZE=26214400`,
        `GOOGLE_ALLOWED_DOMAINS=gmail.com`,
        `GOOGLE_CLIENT_ID=${input.googleClient}`,
        `GOOGLE_CLIENT_SECRET=${input.googleClientSecret}`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command: `sh -c "yarn db:migrate --env=production-ssl-disabled && yarn start --env=production-ssl-disabled"`,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 3000,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/var/lib/outline/data",
        },
      ],
    },
  });

  services.push({
    type: "postgres",
    data: {
      serviceName: input.databaseServiceName,
      password: databasePassword,
    },
  });

  services.push({
    type: "redis",
    data: { serviceName: input.redisServiceName, password: redisPassword },
  });

  return { services };
}
