import { randomBytes } from "crypto";
import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  const config = {
    settings: {
      cert: "$(PRIMARY_DOMAIN)",
      port: 4430,
      aliasPort: 443,
      redirPort: 0,
      tlsOffload: true,
      sessionKey: randomBytes(32).toString("hex"),
      agentPong: 300,
      selfUpdate: false,
      allowFraming: false,
      webRTC: false,
      plugins: {
        enabled: false,
      },
    },
    domains: {
      "": {
        certUrl: "https://$(PRIMARY_DOMAIN):443/",
        newAccounts: false,
        minify: true,
        localSessionRecording: true,
      },
    },
  };

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        "NODE_ENV=production",
        "CONFIG_FILE=/opt/meshcentral/config.json",
        "DYNAMIC_CONFIG=false",
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 4430,
        },
      ],
      mounts: [
        {
          type: "file",
          content: JSON.stringify(config, null, 2),
          mountPath: "/opt/meshcentral/config.json",
        },
        {
          type: "volume",
          name: "data",
          mountPath: "/opt/meshcentral/meshcentral-data",
        },
        {
          type: "volume",
          name: "files",
          mountPath: "/opt/meshcentral/meshcentral-files",
        },
        {
          type: "volume",
          name: "backups",
          mountPath: "/opt/meshcentral/meshcentral-backups",
        },
      ],
      deploy: {
        zeroDowntime: false,
      },
    },
  });

  return { services };
}
