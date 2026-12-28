import { randomBytes } from "crypto";
import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const databaseName = "dory";
  const databasePassword = randomBytes(24).toString("hex");
  const origin = "https://$(PRIMARY_DOMAIN)";

  services.push({
    type: "postgres",
    data: {
      serviceName: input.databaseServiceName,
      image: "postgres:17.11-alpine",
      databaseName,
      password: databasePassword,
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: { type: "image", image: input.appServiceImage },
      domains: [{ host: "$(EASYPANEL_DOMAIN)", port: 3000 }],
      basicAuth: [
        { username: "admin", password: randomBytes(16).toString("hex") },
      ],
      env: [
        "DB_TYPE=postgres",
        `DATABASE_URL=postgresql://postgres:${databasePassword}@$(PROJECT_NAME)_${input.databaseServiceName}:5432/${databaseName}`,
        `BETTER_AUTH_URL=${origin}`,
        `TRUSTED_ORIGINS=${origin}`,
        `BETTER_AUTH_SECRET=${randomBytes(32).toString("hex")}`,
        `DS_SECRET_KEY=${randomBytes(32).toString("base64")}`,
        "NEXT_PUBLIC_REQUIRE_EMAIL_VERIFICATION=false",
        "DORY_LOCAL_FILES_STORAGE_DIR=/app/localdata/local-files",
      ].join("\n"),
      mounts: [{ type: "volume", name: "data", mountPath: "/app/localdata" }],
    },
  });

  return { services };
}
