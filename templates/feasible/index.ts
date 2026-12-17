import { Output, randomString } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  return {
    services: [
      {
        type: "compose",
        data: {
          serviceName: input.serviceName,
          source: {
            type: "inline",
            content: composeFile,
          },
          createDotEnv: true,
          env: [
            `FEASIBLE_IMAGE=${input.image}`,
            "FEASIBLE_APP_BASE_URL=https://$(EASYPANEL_DOMAIN)",
            `FEASIBLE_OPERATOR_EMAIL=${input.ownerEmail}`,
            `FEASIBLE_INGEST_SALT=${randomString(64)}`,
            "FEASIBLE_INGEST_TRUSTED_PROXIES=10.0.0.0/8,172.16.0.0/12",
          ].join("\n"),
          domains: [
            {
              host: "$(EASYPANEL_DOMAIN)",
              port: 19301,
              service: "feasible",
            },
          ],
        },
      },
    ],
  };
}

const composeFile = `services:
  feasible:
    image: \${FEASIBLE_IMAGE}
    restart: unless-stopped
    env_file: .env
    expose:
      - 19301
    volumes:
      - feasible-data:/data
    depends_on:
      migrate:
        condition: service_completed_successfully

  migrate:
    image: \${FEASIBLE_IMAGE}
    restart: "no"
    command: ["db", "migrate"]
    env_file: .env
    volumes:
      - feasible-data:/data

  account:
    image: \${FEASIBLE_IMAGE}
    restart: "no"
    command: ["account", "create", "--email", "\${FEASIBLE_OPERATOR_EMAIL}", "--name", "Owner"]
    env_file: .env
    volumes:
      - feasible-data:/data
    depends_on:
      migrate:
        condition: service_completed_successfully

volumes:
  feasible-data: {}
`;
