import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const licensePath = "/minio.license";
  const license = input.license?.trim();

  const env = [
    "MINIO_SERVER_URL=https://$(PRIMARY_DOMAIN)",
    `MINIO_ROOT_USER=${input.username}`,
    `MINIO_ROOT_PASSWORD=${input.password}`,
  ];

  if (license) {
    env.push(`MINIO_LICENSE=${licensePath}`);
  }

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: env.join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/data",
        },
        ...(license
          ? [
              {
                type: "file" as const,
                content: license,
                mountPath: licensePath,
              },
            ]
          : []),
      ],
      domains: [
        // The first domain becomes the primary domain, so the S3 API comes
        // first and MINIO_SERVER_URL follows it via $(PRIMARY_DOMAIN).
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 9000,
        },
        {
          host: "console-$(EASYPANEL_DOMAIN)",
          port: 9001,
        },
      ],
      deploy: {
        command: `minio server /data --console-address ":9001"`,
      },
    },
  });

  return { services };
}
