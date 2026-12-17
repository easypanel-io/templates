import { randomBytes } from "crypto";
import { Output, randomPassword, Services } from "~templates-utils";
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
      env: [
        `ASPNETCORE_ENVIRONMENT=Production`,
        `ASPNETCORE_HTTP_PORTS=8080`,
        `ConnectionStrings__Sqlite=Data Source=/app/data/elsa_workflows.db;Cache=Shared`,
        `Http__BaseUrl=https://$(PRIMARY_DOMAIN)`,
        `Identity__Tokens__SigningKey=${randomBytes(32).toString("hex")}`,
        `DefaultAdminUser__AdminUserName=admin`,
        `DefaultAdminUser__AdminPassword=${randomPassword()}`,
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
          name: "data",
          mountPath: "/app/data",
        },
        {
          type: "volume",
          name: "keys",
          mountPath: "/root/.aspnet/DataProtection-Keys",
        },
      ],
      deploy: {
        zeroDowntime: false,
      },
    },
  });

  return { services };
}
