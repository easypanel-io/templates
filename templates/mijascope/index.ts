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
      // Sign-in works at this address only.
      env: "PUBLIC_URL=https://$(PRIMARY_DOMAIN)",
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
          mountPath: "/var/lib/mijhar",
        },
      ],
      // Two containers must not write to one SQLite file.
      deploy: {
        zeroDowntime: false,
      },
    },
  });

  return { services };
}
