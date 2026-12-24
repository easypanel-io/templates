import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const password = randomPassword();

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [`GOPEED_USERNAME=gopeed`, `GOPEED_PASSWORD=${password}`].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 9999,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "gopeed-downloads",
          mountPath: "/app/Downloads",
        },
        {
          type: "volume",
          name: "gopeed-storage",
          mountPath: "/app/storage",
        },
      ],
    },
  });

  return { services };
}
