import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

const randomHex = (length: number) => {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += Math.floor(Math.random() * 16).toString(16);
  }
  return result;
};

export function generate(input: Input): Output {
  const services: Services = [];
  const databasePassword = randomPassword();

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `DB_TYPE=mysql`,
        `DB_HOST=$(PROJECT_NAME)_${input.databaseServiceName}`,
        `DB_PORT=3306`,
        `DB_USERNAME=mariadb`,
        `DB_PASSWORD=${databasePassword}`,
        `DB_NAME=$(PROJECT_NAME)`,
        `ADMIN_USER=${input.limesurveyUsername}`,
        `ADMIN_PASSWORD=${input.limesurveyPassword}`,
        `ENCRYPT_NONCE=${randomHex(48)}`,
        `ENCRYPT_SECRET_BOX_KEY=${randomHex(64)}`,
        `DEBUG=0`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8080,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/var/www/html/upload",
        },
      ],
    },
  });

  services.push({
    type: "mariadb",
    data: {
      serviceName: input.databaseServiceName,
      password: databasePassword,
    },
  });

  return { services };
}
