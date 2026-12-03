import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        `AUTOGPT_PUBLIC_URL=https://$(PRIMARY_DOMAIN)`,
        `AUTH_ALLOW_NEW_ACCOUNTS=true`,
        `AUTH_SIGNUP_ALLOWLIST=${input.adminEmail}`,
        `OPEN_ROUTER_API_KEY=${input.openrouterApiKey || ""}`,
        `OPENAI_API_KEY=${input.openaiApiKey || ""}`,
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
          name: "data",
          mountPath: "/data",
        },
      ],
      deploy: {
        zeroDowntime: false,
      },
    },
  });

  return { services };
}
