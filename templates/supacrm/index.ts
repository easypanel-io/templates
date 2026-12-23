import { Output, randomString, Services } from "~templates-utils";
import { Input } from "./meta";

// OWNER_KEY must be "bk_" followed by 40 hex characters, and randomString uses
// the whole alphabet, so the hex comes from 20 random bytes.
function randomHex(bytes: number): string {
  return Array.from(
    globalThis.crypto.getRandomValues(new Uint8Array(bytes)),
    (byte) => byte.toString(16).padStart(2, "0")
  ).join("");
}

export function generate(input: Input): Output {
  const services: Services = [];
  const databasePassword = randomString(32);
  const secretsKey = randomHex(32);
  const ownerKey = `bk_${randomHex(20)}`;

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        `DATABASE_URL=postgres://postgres:${databasePassword}@$(PROJECT_NAME)_${input.databaseServiceName}:5432/$(PROJECT_NAME)`,
        `SECRETS_KEY=${secretsKey}`,
        `OWNER_KEY=${ownerKey}`,
        `TEAM_NAME=${input.teamName ?? ""}`,
        `OWNER_NAME=${input.ownerName ?? ""}`,
        `OWNER_EMAIL=${input.ownerEmail ?? ""}`,
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 3405,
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

  return { services };
}
