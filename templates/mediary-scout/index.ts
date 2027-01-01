import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const databasePassword = randomPassword();
  const workerSecret = randomPassword();
  const databaseName = "mediary";

  services.push({
    type: "postgres",
    data: {
      serviceName: input.databaseServiceName,
      image: "postgres:16.16-alpine",
      databaseName,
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
        "HOSTNAME=127.0.0.1",
        `MEDIA_TRACK_POSTGRES_URL=postgres://postgres:${databasePassword}@$(PROJECT_NAME)_${input.databaseServiceName}:5432/${databaseName}`,
        `MEDIA_TRACK_WORKER_SECRET=${workerSecret}`,
        "MEDIA_TRACK_SEARCH_PROVIDER=tmdb",
        "MEDIA_TRACK_WORKFLOW_ADAPTER=connector",
        "MEDIA_TRACK_EXA_MCP=1",
        "MEDIA_TRACK_STORAGE_ADAPTER=115",
        "MEDIA_TRACK_AGENT_ADAPTER=vercel-ai",
        "MEDIA_TRACK_DEMO_SEED=0",
        "MEDIA_TRACK_DATA_DIR=/app/data",
        "MEDIA_TRACK_REMOTE_ACCESS=1",
        "MEDIA_TRACK_TAILNET=0",
        "MEDIA_TRACK_PROXY_ORIGIN=https://$(PRIMARY_DOMAIN)",
        "MEDIA_TRACK_PROXY_PORT=3301",
        "MEDIA_TRACK_PROXY_BIND=0.0.0.0",
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 3301,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/app/data",
        },
      ],
    },
  });

  return { services };
}
