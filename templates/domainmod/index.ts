import {
  Output,
  randomPassword,
  randomString,
  Services,
} from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const databasePassword = randomPassword();
  const secretKey = randomString(64);

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `PUID=1000`,
        `PGID=1000`,
        `TZ=${input.timezone}`,
        `DOMAINMOD_WEB_ROOT=`,
        `DOMAINMOD_DATABASE_HOST=$(PROJECT_NAME)_${input.databaseServiceName}`,
        `DOMAINMOD_DATABASE=$(PROJECT_NAME)`,
        `DOMAINMOD_USER=mariadb`,
        `DOMAINMOD_PASSWORD=${databasePassword}`,
        `DOMAINMOD_SECRET_KEY=${secretKey}`,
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
          name: "application",
          mountPath: "/var/www/html",
        },
      ],
      ports: [],
    },
  });

  services.push({
    type: "mariadb",
    data: {
      serviceName: input.databaseServiceName,
      password: databasePassword,
      image: "mariadb:11.8",
    },
  });

  return { services };
}
