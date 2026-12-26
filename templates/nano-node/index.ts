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
      ports: [
        {
          published: parseInt(input.peeringPort),
          target: 7075,
          protocol: "tcp",
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/root",
        },
      ],
    },
  });

  return { services };
}
