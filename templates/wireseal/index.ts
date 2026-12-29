import { Output, Services, randomString } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  const selfHostApiKey = input.selfHostApiKey?.trim() || randomString(32);
  const ed25519PrivateKey = input.ed25519PrivateKey?.trim();

  const env = [
    "NODE_ENV=production",
    "HOST=::",
    "PORT=8787",
    "RECEIPT_STORE_DRIVER=memory",
    `WIRESEAL_SELFHOST_API_KEY=${selfHostApiKey}`,
    "WIRESEAL_ORIGIN=$(PRIMARY_DOMAIN)/transparency/v1",
  ];

  if (ed25519PrivateKey) {
    env.push(`WIRESEAL_ED25519_PRIVATE_KEY=${ed25519PrivateKey}`);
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
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8787,
        },
      ],
    },
  });

  return { services };
}
