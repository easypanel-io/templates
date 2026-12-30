import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `PORT=3000`,
        `AUTOMATIO_API_KEY=${input.apiKey || ""}`,
        `APP_PASSWORD=${input.password || randomPassword()}`,
        `TOPICS=${input.topics}`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command: `npx --yes @automatio-ai/research-digest@${input.appVersion}`,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 3000,
        },
      ],
    },
  });

  return { services };
}
