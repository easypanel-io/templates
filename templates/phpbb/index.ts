import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const dbPassword = randomPassword();
  const adminPassword = randomPassword();

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        `PHPBB_DATABASE_DRIVER=mysqli`,
        `PHPBB_DATABASE_HOST=$(PROJECT_NAME)_${input.appServiceName}-db`,
        `PHPBB_DATABASE_PORT=3306`,
        `PHPBB_DATABASE_NAME=$(PROJECT_NAME)`,
        `PHPBB_DATABASE_USER=mariadb`,
        `PHPBB_DATABASE_PASSWORD=${dbPassword}`,
        `PHPBB_USERNAME=admin`,
        `PHPBB_PASSWORD=${adminPassword}`,
        `PHPBB_EMAIL=admin@example.com`,
        `PHPBB_FORUM_NAME=My phpBB Forum`,
        `PHPBB_FORUM_DESCRIPTION=A forum powered by phpBB`,
        `SERVER_NAME=$(PRIMARY_DOMAIN)`,
        `SERVER_PROTOCOL=https://`,
        `SERVER_PORT=443`,
        `COOKIE_SECURE=true`,
        `TRUSTED_PROXIES=10.0.0.0/8`,
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8080,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "phpbb-data",
          mountPath: "/opt/phpbb",
        },
      ],
    },
  });

  services.push({
    type: "mariadb",
    data: {
      serviceName: `${input.appServiceName}-db`,
      password: dbPassword,
    },
  });

  return { services };
}
