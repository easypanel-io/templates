import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const adminPassword = randomPassword();

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        `BASE_URL=https://$(PRIMARY_DOMAIN)`,
        `SERVER_SECURITY_MODE=safe-onedomain-nojsreplay`,
        `ALLOWED_HOSTS=*`,
        `CSRF_TRUSTED_ORIGINS=https://$(PRIMARY_DOMAIN)`,
        `ADMIN_USERNAME=admin`,
        `ADMIN_PASSWORD=${adminPassword}`,
        `PUBLIC_INDEX=True`,
        `PUBLIC_SNAPSHOTS=True`,
        `PUBLIC_ADD_VIEW=False`,
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 5797,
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
