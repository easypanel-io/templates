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
        `PORT=8080`,
        `AUTOTOUCH_API_KEY=${input.autotouchApiKey ?? ""}`,
        `AUTOTOUCH_API_BASE_URL=${
          input.autotouchApiBaseUrl || "https://app.autotouch.ai/api"
        }`,
        `WEBHOOK_SIGNING_SECRET=${input.webhookSigningSecret ?? ""}`,
        `SYNC_COMPANIES=${input.syncCompanies ? "true" : "false"}`,
        `DRY_RUN=${input.dryRun ? "true" : "false"}`,
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8080,
        },
      ],
    },
  });

  return { services };
}
