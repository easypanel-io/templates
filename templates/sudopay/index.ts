import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `SUDOPAY_PUBLIC_URL=https://$(PRIMARY_DOMAIN)`,
        `SUDOPAY_SETUP_CODE=${randomPassword()}`,
        `SUDOPAY_TRUST_PROXY=1`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      // One SQLite file: the old container has to stop before the new one starts
      deploy: {
        zeroDowntime: false,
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
