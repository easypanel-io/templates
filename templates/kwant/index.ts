import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  const signInToken = input.signInToken || randomPassword();

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        `KWNT_API_TOKEN=${signInToken}`,
        `KWNT_ALLOWED_ORIGINS=https://$(PRIMARY_DOMAIN)`,
        `KWNT_SIGNIN_HINT=Use the token Easypanel made for kwant: open this service's Environment tab in Easypanel and copy KWNT_API_TOKEN.`,
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8799,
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



































