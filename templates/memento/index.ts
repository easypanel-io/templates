import { randomBytes } from "crypto";
import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  const databaseServiceName = `${input.appServiceName}-db`;
  const redisServiceName = `${input.appServiceName}-redis`;
  const mcpServiceName = `${input.appServiceName}-mcp`;

  const databasePassword = randomPassword();
  const redisPassword = randomPassword();
  const randomSecret = () => randomBytes(32).toString("hex");

  const databaseUrl = `DATABASE_URL=postgresql://postgres:${databasePassword}@$(PROJECT_NAME)_${databaseServiceName}:5432/$(PROJECT_NAME)`;

  services.push({
    type: "postgres",
    data: {
      serviceName: databaseServiceName,
      image: "pgvector/pgvector:pg16",
      password: databasePassword,
    },
  });

  services.push({
    type: "redis",
    data: {
      serviceName: redisServiceName,
      password: redisPassword,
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
        databaseUrl,
        `REDIS_URL=redis://:${redisPassword}@$(PROJECT_NAME)_${redisServiceName}:6379`,
        `NEXTAUTH_URL=https://$(PRIMARY_DOMAIN)`,
        `NEXTAUTH_SECRET=${randomSecret()}`,
        `MASTER_ENCRYPTION_KEY=${randomSecret()}`,
        `CRON_SECRET=${randomSecret()}`,
        `MCP_INTERNAL_URL=http://$(PROJECT_NAME)_${mcpServiceName}:3001`,
        `MCP_SERVER_MODE=sse`,
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 3000,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "uploads",
          mountPath: "/app/data/uploads",
        },
        {
          type: "volume",
          name: "backups",
          mountPath: "/app/data/backups",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: mcpServiceName,
      source: {
        type: "image",
        image: input.mcpServiceImage,
      },
      env: [
        databaseUrl,
        `APP_BASE_URL=http://$(PROJECT_NAME)_${input.appServiceName}:3000`,
        `MCP_MODE=sse`,
        `MCP_REQUIRE_AUTH=true`,
      ].join("\n"),
    },
  });

  return { services };
}
