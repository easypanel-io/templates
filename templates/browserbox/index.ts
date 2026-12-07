import { Output, randomString, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `LICENSE_KEY=${input.licenseKey}`,
        `BBX_TEST_AGREEMENT=${input.acceptAgreement}`,
        `PORT=8080`,
        `LOGIN_TOKEN=${randomString(32)}`,
        `BBX_SERVICE_HOSTS={"main":"$(EASYPANEL_DOMAIN)","audio":"audio-$(EASYPANEL_DOMAIN)","docs":"docs-$(EASYPANEL_DOMAIN)","devtools":"devtools-$(EASYPANEL_DOMAIN)"}`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      domains: [
        { host: "$(EASYPANEL_DOMAIN)", port: 8080 },
        { host: "audio-$(EASYPANEL_DOMAIN)", port: 8080 },
        { host: "docs-$(EASYPANEL_DOMAIN)", port: 8080 },
        { host: "devtools-$(EASYPANEL_DOMAIN)", port: 8080 },
      ],
      mounts: [
        {
          type: "volume",
          name: "home",
          mountPath: "/home/bbuser",
        },
        { type: "bind", hostPath: "/dev/shm", mountPath: "/dev/shm" },
      ],
      deploy: {
        capAdd: ["SYS_NICE"],
      },
    },
  });

  return { services };
}
