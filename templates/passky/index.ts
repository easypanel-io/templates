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
  const redisPassword = randomPassword();
  const serverSecret = randomString(64);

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
          name: "passky_data",
          mountPath: "/app/databases",
        },
      ],
      env: [
        `SERVER_LOCATION=US`,
        `SERVER_CORES=1`,
        `SERVER_SECRET=${serverSecret}`,
        `ADMIN_USERNAME=${input.adminUsername}`,
        `ADMIN_PASSWORD=${input.adminPassword}`,
        `CF_TURNSTILE_SITE_KEY=1x00000000000000000000AA`,
        `CF_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA`,
        `DATABASE_ENGINE=mysql`,
        `DATABASE_FILE=passky`,
        `MYSQL_HOST=$(PROJECT_NAME)_${input.appServiceName}-db`,
        `MYSQL_PORT=3306`,
        `MYSQL_DATABASE=$(PROJECT_NAME)`,
        `MYSQL_USER=mariadb`,
        `MYSQL_PASSWORD=${databasePassword}`,
        `MYSQL_SSL=false`,
        `MYSQL_SSL_CA=/etc/ssl/certs/ca-certificates.crt`,
        `MYSQL_CACHE_MODE=0`,
        `REDIS_HOST=$(PROJECT_NAME)_${input.appServiceName}-redis`,
        `REDIS_PORT=6379`,
        `REDIS_PASSWORD=${redisPassword}`,
        `MAIL_ENABLED=false`,
        `MAIL_HOST=`,
        `MAIL_PORT=465`,
        `MAIL_USERNAME=`,
        `MAIL_PASSWORD=`,
        `MAIL_USE_TLS=true`,
        `WEBAUTHN_RP_ID=`,
        `WEBAUTHN_RP_NAME=Passky`,
        `WEBAUTHN_ORIGINS=`,
        `ACCOUNT_MAX=100`,
        `ACCOUNT_MAX_PASSWORDS=10000`,
        `ACCOUNT_PREMIUM=-1`,
        `YUBI_CLOUD=https://api.yubico.com/wsapi/2.0/verify`,
        `YUBI_ID=67857`,
        `LIMITER_ENABLED=true`,
        `LIMITER_GET_INFO=-1`,
        `LIMITER_GET_STATS=-1`,
        `LIMITER_GET_TOKEN=3`,
        `LIMITER_GET_PASSWORDS=2`,
        `LIMITER_SAVE_PASSWORD=2`,
        `LIMITER_EDIT_PASSWORD=2`,
        `LIMITER_DELETE_PASSWORD=2`,
        `LIMITER_DELETE_PASSWORDS=10`,
        `LIMITER_CREATE_ACCOUNT=10`,
        `LIMITER_DELETE_ACCOUNT=10`,
        `LIMITER_IMPORT_PASSWORDS=10`,
        `LIMITER_FORGOT_USERNAME=60`,
        `LIMITER_ENABLE_2FA=10`,
        `LIMITER_DISABLE_2FA=10`,
        `LIMITER_ADD_YUBIKEY=10`,
        `LIMITER_REMOVE_YUBIKEY=10`,
        `LIMITER_UPGRADE_ACCOUNT=10`,
        `LIMITER_GET_REPORT=-1`,
        `LIMITER_GET_KDF=1`,
        `LIMITER_CHANGE_MASTER_PASSWORD=10`,
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 80,
        },
      ],
    },
  });

  services.push({
    type: "mariadb",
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
