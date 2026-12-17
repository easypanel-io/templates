import { generateKeyPairSync, randomBytes } from "crypto";
import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const databasePassword = randomPassword();
  const databaseRootPassword = randomPassword();
  const adminPassword = randomPassword();
  const hostname = input.postalHostname;
  const smtpServiceName = `${input.appServiceName}-smtp`;
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs1", format: "pem" },
  });

  const waitForDatabase = `until nc -z "$MAIN_DB_HOST" "$MAIN_DB_PORT"; do sleep 2; done`;

  const sharedEnv = [
    `POSTAL_WEB_HOSTNAME=${hostname}`,
    `POSTAL_WEB_PROTOCOL=https`,
    `POSTAL_SMTP_HOSTNAME=${hostname}`,
    `POSTAL_SIGNING_KEY_PATH=/config/signing.key`,
    `MAIN_DB_HOST=$(PROJECT_NAME)_${input.appServiceName}-db`,
    `MAIN_DB_PORT=3306`,
    `MAIN_DB_USERNAME=root`,
    `MAIN_DB_PASSWORD=${databaseRootPassword}`,
    `MAIN_DB_DATABASE=postal`,
    `MESSAGE_DB_HOST=$(PROJECT_NAME)_${input.appServiceName}-db`,
    `MESSAGE_DB_PORT=3306`,
    `MESSAGE_DB_USERNAME=root`,
    `MESSAGE_DB_PASSWORD=${databaseRootPassword}`,
    `MESSAGE_DB_DATABASE_NAME_PREFIX=postal`,
    `DNS_MX_RECORDS=${hostname}`,
    `DNS_SPF_INCLUDE=spf.${hostname}`,
    `DNS_RETURN_PATH_DOMAIN=rp.${hostname}`,
    `DNS_ROUTE_DOMAIN=routes.${hostname}`,
    `DNS_TRACK_DOMAIN=track.${hostname}`,
    `DNS_HELO_HOSTNAME=${hostname}`,
    `SMTP_HOST=$(PROJECT_NAME)_${smtpServiceName}`,
    `SMTP_PORT=25`,
    `SMTP_FROM_ADDRESS=postal@${hostname}`,
    `RAILS_SECRET_KEY=${randomBytes(64).toString("hex")}`,
    `MIGRATION_WAITER_ENABLED=true`,
  ];

  const signingKeyMount = {
    type: "file" as const,
    content: privateKey,
    mountPath: "/config/signing.key",
  };

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        ...sharedEnv,
        `WEB_SERVER_DEFAULT_BIND_ADDRESS=0.0.0.0`,
        `WEB_SERVER_DEFAULT_PORT=5000`,
        `ADMIN_EMAIL=${input.adminEmail}`,
        `ADMIN_PASSWORD=${adminPassword}`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command: [
          waitForDatabase,
          `MIGRATION_WAITER_ENABLED=false postal initialize`,
          `MIGRATION_WAITER_ENABLED=false bundle exec rails runner 'User.exists? || User.create!(email_address: ENV["ADMIN_EMAIL"], first_name: "Admin", last_name: "User", password: ENV["ADMIN_PASSWORD"], admin: true, email_verified_at: Time.now)'`,
          `exec postal web-server`,
        ].join(" && "),
      },
      domains: [
        {
          host: hostname,
          port: 5000,
        },
      ],
      mounts: [signingKeyMount],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: smtpServiceName,
      env: [...sharedEnv, `SMTP_SERVER_DEFAULT_BIND_ADDRESS=0.0.0.0`].join(
        "\n"
      ),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command: `${waitForDatabase} && exec postal smtp-server`,
        capAdd: ["NET_BIND_SERVICE"],
      },
      ports: [
        {
          published: 25,
          target: 25,
          protocol: "tcp",
        },
      ],
      mounts: [signingKeyMount],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-worker`,
      env: sharedEnv.join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command: `${waitForDatabase} && exec postal worker`,
      },
      mounts: [signingKeyMount],
    },
  });

  services.push({
    type: "mariadb",
    data: {
      serviceName: `${input.appServiceName}-db`,
      image: "mariadb:11.4",
      databaseName: "postal",
      password: databasePassword,
      rootPassword: databaseRootPassword,
    },
  });

  return { services };
}
