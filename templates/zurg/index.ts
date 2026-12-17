import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  // zurg reads its login from config.yml, not the environment.
  const config = `zurg: v1
token: ${input.realDebridToken}
username: zurg
password: ${randomPassword()}
directories:
  shows:
    group: media
    group_order: 10
    filters:
      - has_episodes: true
  movies:
    group: media
    group_order: 20
    only_show_the_biggest_file: true
`;

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: ["LOG_LEVEL=INFO"].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 9999,
        },
      ],
      mounts: [
        {
          type: "file",
          content: config,
          mountPath: "/app/config.yml",
        },
        {
          type: "volume",
          name: "data",
          mountPath: "/app/data",
        },
      ],
    },
  });

  return { services };
}
