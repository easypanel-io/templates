import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const mysqlPassword = randomPassword();

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `ADMIN_EMAIL=${input.adminEmail}`,
        `ADMIN_FIRST_NAME=${input.appServiceName}`,
        `ADMIN_LAST_NAME=User`,
        `ADMIN_PASS=${input.adminPassword}`,
        `DB_TYPE=mysql`,
        `DB_HOST=$(PROJECT_NAME)_${input.databaseServiceName}`,
        `DB_PORT=3306`,
        `DB_USER=mysql`,
        `DB_PASS=${mysqlPassword}`,
        `DB_NAME=$(PROJECT_NAME)`,
        `APP_URL=https://$(PRIMARY_DOMAIN)`,
        `FREESCOUT_APP_FORCE_HTTPS=true`,
        `FREESCOUT_APP_DEBUG=false`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 80,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "logs",
          mountPath: "/logs",
        },
        {
          type: "volume",
          name: "data",
          mountPath: "/data",
        },
      ],
    },
  });

  services.push({
    type: "mysql",
    data: { serviceName: input.databaseServiceName, password: mysqlPassword },
  });

  return { services };
}
