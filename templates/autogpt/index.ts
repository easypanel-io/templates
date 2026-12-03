import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

// A Compose service, because an app service can't set the shared memory size
// and file limit that the bundled PostgreSQL and browser tooling need.
const composeFile = [
  "services:",
  "  autogpt:",
  "    image: significantgravitas/autogpt:v0.12.2",
  "    restart: unless-stopped",
  "    shm_size: 2g",
  "    ulimits:",
  "      nofile:",
  "        soft: 65536",
  "        hard: 65536",
  "    environment:",
  "      AUTOGPT_PUBLIC_URL: ${AUTOGPT_PUBLIC_URL:?Set AUTOGPT_PUBLIC_URL to the URL you open AutoGPT at}",
  "      AUTH_SIGNUP_ALLOWLIST: ${AUTOGPT_OWNER_EMAIL:?Set AUTOGPT_OWNER_EMAIL to the email address you will sign up with}",
  "      AUTH_ALLOW_NEW_ACCOUNTS: ${AUTH_ALLOW_NEW_ACCOUNTS:-true}",
  "      OPEN_ROUTER_API_KEY: ${OPEN_ROUTER_API_KEY:-}",
  "      OPENAI_API_KEY: ${OPENAI_API_KEY:-}",
  "    volumes:",
  "      - autogpt-data:/data",
  "    healthcheck:",
  '      test: ["CMD", "/usr/local/bin/autogpt-healthcheck"]',
  "      interval: 30s",
  "      timeout: 45s",
  "      retries: 10",
  "      start_period: 5m",
  "    logging:",
  "      driver: json-file",
  "      options:",
  "        max-size: 50m",
  '        max-file: "5"',
  "",
  "volumes:",
  "  autogpt-data: {}",
  "",
].join("\n");

export function generate(input: Input): Output {
  const services: Services = [];

  services.push({
    type: "compose",
    data: {
      serviceName: input.serviceName,
      source: {
        type: "inline",
        content: composeFile,
      },
      createDotEnv: true,
      env: [
        `AUTOGPT_PUBLIC_URL=https://${input.appDomain}`,
        `AUTOGPT_OWNER_EMAIL=${input.ownerEmail}`,
        `AUTH_ALLOW_NEW_ACCOUNTS=true`,
        `OPEN_ROUTER_API_KEY=${input.openRouterApiKey ?? ""}`,
        `OPENAI_API_KEY=${input.openAiApiKey ?? ""}`,
      ].join("\n"),
      domains: [
        {
          host: input.appDomain,
          port: 3000,
          service: "autogpt",
          https: true,
        },
      ],
    },
  });

  return { services };
}
