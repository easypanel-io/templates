import { Output, randomPassword, randomString, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const databasePassword = randomPassword();
  const jwtSecret = randomString(64);

  services.push({
    type: "postgres",
    data: {
      serviceName: input.databaseServiceName,
      password: databasePassword,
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
      mounts: [
        {
          type: "volume",
          name: "files",
          mountPath: "/data/files",
        },
      ],
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8091,
        },
      ],
      deploy: { replicas: 1, command: null, zeroDowntime: true },
      env: [
        `APP_ENV=production`,
        `OARCHAT_SELF_HOSTED=true`,
        `DB_MANAGED_CONFIG=true`,
        `PORT=8091`,
        `DATABASE_URL=postgres://postgres:${databasePassword}@$(PROJECT_NAME)_${input.databaseServiceName}:5432/$(PROJECT_NAME)`,
        `JWT_SECRET=${jwtSecret}`,
        `APP_BASE_URL=https://$(PRIMARY_DOMAIN)`,
        `PUBLIC_API_BASE_URL=https://$(PRIMARY_DOMAIN)`,
        `OARCHAT_ADMIN_BIND=127.0.0.1:9091`,
        `TRUST_PROXY_HEADERS=true`,
        `TRUSTED_PROXY_CIDRS=172.16.0.0/12,10.0.0.0/8,192.168.0.0/16,127.0.0.1/32`,
        `STORAGE_BACKEND=local`,
        `FILES_DIR=/data/files`,
      ].join("\n"),
    },
  });

  return { services };
}
