import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  const appEnv = [`TERMALIN_TOKEN=${input.termalinToken}`];

  if (input.termalinTarget) {
    appEnv.push(`TERMALIN_TARGET=${input.termalinTarget}`);
  }

  if (input.termalinUser) {
    appEnv.push(`TERMALIN_USER=${input.termalinUser}`);
  }

  if (input.termalinName) {
    appEnv.push(`TERMALIN_NAME=${input.termalinName}`);
  }

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: appEnv.join("\n"),
      deploy: {
        // One Connector per enrolment: stop the old container before the new
        // one starts, so two never run on the same volume.
        zeroDowntime: false,
      },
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
