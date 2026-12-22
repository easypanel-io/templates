import { randomBytes } from "crypto";
import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  const databasePassword = randomPassword();
  const authSecret = randomBytes(32).toString("hex");
  const authPassword = input.authPassword || randomPassword();

  services.push({
    type: "mongo",
    data: {
      serviceName: input.databaseServiceName,
      image: input.databaseServiceImage,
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
      env: [
        `MONGO_CONNECTION_URL=mongodb://mongo:${databasePassword}@$(PROJECT_NAME)_${input.databaseServiceName}:27017/?authSource=admin`,
        `MONGONAUT_EXTERNAL_URL=https://$(PRIMARY_DOMAIN)`,
        `MONGONAUT_TRUSTED_PROXY_HOPS=1`,
        `MONGONAUT_READONLY=${input.readOnly ?? false}`,
        `MONGONAUT_AUTH_MODE=${input.authMode || "ACCOUNT"}`,
        `MONGONAUT_AUTH_SECRET=${authSecret}`,
        `MONGONAUT_SESSION_TTL=86400`,
        `MONGONAUT_AUTH_PASSWORD=${authPassword}`,
        `MONGONAUT_OIDC_ISSUER=${input.oidcIssuer || ""}`,
        `MONGONAUT_OIDC_CLIENT_ID=${input.oidcClientId || ""}`,
        `MONGONAUT_OIDC_CLIENT_SECRET=${input.oidcClientSecret || ""}`,
        `MONGONAUT_OIDC_SCOPES=openid profile email`,
        `MONGONAUT_OIDC_REDIRECT_URL=`,
        `MONGONAUT_OIDC_ALLOWED_EMAILS=${input.oidcAllowedEmails || ""}`,
        `MONGONAUT_OIDC_GROUP_CLAIM=groups`,
        `MONGONAUT_OIDC_ADMIN_GROUPS=${input.oidcAdminGroups || ""}`,
        `MONGONAUT_OIDC_GROUP_GRANTS=`,
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8081,
        },
      ],
    },
  });

  return { services };
}
