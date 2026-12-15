import { randomBytes } from "crypto";
import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const secretKey = randomBytes(32).toString("hex");

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: { type: "image", image: input.appServiceImage },
      env: [`OLLAMA_KEEP_ALIVE=24h`, `OLLAMA_HOST=0.0.0.0`].join("\n"),
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/data",
        },
        {
          type: "volume",
          name: "ollama",
          mountPath: "/root/.ollama",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-web`,
      source: { type: "image", image: input.uiServiceImage },
      domains: [{ host: "$(EASYPANEL_DOMAIN)", port: 80 }],

      env: [
        `OLLAMA_BASE_URLS=http://$(PROJECT_NAME)_${input.appServiceName}:11434`,
        `WEBUI_NAME=${input.webuiName}`,
        `WEBUI_URL=https://$(PRIMARY_DOMAIN)`,
        `WEBUI_SECRET_KEY=${secretKey}`,
      ].join("\n"),
      mounts: [
        {
          type: "volume",
          name: "webui-data",
          mountPath: "/app/backend/data",
        },
      ],
    },
  });

  return { services };
}
