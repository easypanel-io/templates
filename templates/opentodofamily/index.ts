import { Output, randomString, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const setupCode = randomString(24);

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `OTF_SETUP_CODE=${setupCode}`,
        `OTF_PUBLIC_URL=https://$(PRIMARY_DOMAIN)`,
        `TZ=UTC`,
      ].join("\n"),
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
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/data",
        },
      ],
    },
  });

  return { services };
}
