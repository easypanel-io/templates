import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  // On its first start, the server makes FONTEGO_INIT_ADMIN its admin and logs
  // a link to choose the password, built from FONTEGO_PUBLIC_URL.
  const env = [
    `FONTEGO_PUBLIC_URL=https://$(PRIMARY_DOMAIN)`,
    `FONTEGO_INIT_ADMIN=${input.adminEmail}`,
  ];

  const workspace = input.firstWorkspace?.trim();
  if (workspace) {
    env.push(`FONTEGO_INIT_WORKSPACE=${workspace}`);
    if (input.sampleFiles) {
      env.push(`FONTEGO_INIT_WORKSPACE_TEMPLATE=demo`);
    }
  }

  // Mail set here is pinned; without it, an admin sets it up in the web app.
  const smtpHost = input.smtpHost?.trim();
  if (smtpHost) {
    env.push(
      `FONTEGO_SMTP_HOST=${smtpHost}`,
      `FONTEGO_SMTP_PORT=${input.smtpPort ?? 587}`,
      `FONTEGO_SMTP_USER=${input.smtpUser?.trim() ?? ""}`,
      `FONTEGO_SMTP_PASSWORD=${input.smtpPassword ?? ""}`,
      `FONTEGO_SMTP_FROM=${input.smtpFrom?.trim() ?? ""}`
    );
  }

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: env.join("\n"),
      deploy: {
        // One server per data volume: the old container stops before the new
        // one starts.
        zeroDowntime: false,
        capDrop: ["ALL"],
        tiniInit: true,
      },
      resources: {
        memoryReservation: 0,
        memoryLimit: 1024,
        cpuReservation: 0,
        cpuLimit: 1,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8740,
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
