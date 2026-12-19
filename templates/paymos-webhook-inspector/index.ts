import { Output, randomString, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const uiToken = randomString(32);

  const appEnv = [
    `PORT=8080`,
    `PAYMOS_WEBHOOK_PATH=${input.webhookPath || "/webhook"}`,
    `PAYMOS_WEBHOOK_TOLERANCE_SECONDS=${input.toleranceSeconds ?? 300}`,
    `PAYMOS_MAX_EVENTS=${input.maxEvents ?? 200}`,
    `PAYMOS_UI_TOKEN=${uiToken}`,
  ];

  if (input.webhookSecret) {
    appEnv.push(`PAYMOS_WEBHOOK_SECRET=${input.webhookSecret}`);
  }
  if (input.webhookPreviousSecret) {
    appEnv.push(
      `PAYMOS_WEBHOOK_PREVIOUS_SECRET=${input.webhookPreviousSecret}`
    );
  }

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: appEnv.join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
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
