import { Output, randomString, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const accessCode = randomString(14);
  // Bytes, because the app reads bytes; the form asks in MB because that is
  // what a person thinks in.
  const ceilingBytes =
    Math.max(0, Math.round(input.requestCeilingMb)) * 1024 * 1024;

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        "SENDWERK_ADDR=0.0.0.0:8080",
        "SENDWERK_STORAGE=/data/chunks",
        "SENDWERK_DB=/data/transfers.db",
        "SENDWERK_AUTH_REQUIRED=1",
        `SENDWERK_ACCESS_CODE=${accessCode}`,
        "SENDWERK_BASE_URL=https://$(PRIMARY_DOMAIN)",
        `SENDWERK_ADMIN_EMAILS=${input.adminEmail}`,
        `SENDWERK_REQUEST_MAX_BYTES=${ceilingBytes}`,
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8080,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "sendwerk-data",
          mountPath: "/data",
        },
      ],
    },
  });

  return { services };
}
