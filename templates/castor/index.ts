import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  // An empty CASTOR_PASSWORD disables auth, and the agent has shell tools, so a
  // password is always set.
  const password = input.webPassword || randomPassword();

  // The 0.25.0 image's HEALTHCHECK curls /api/status, which returns 401 once a
  // password is set, so Swarm restarts the container every few minutes (fixed
  // upstream after 0.25.0). curl reads ~/.curlrc, so on start write Castor's
  // auth cookie there, derived from CASTOR_PASSWORD the same way server.py does.
  const writeCurlrc = [
    "import hashlib, hmac, os",
    'p = os.environ.get("CASTOR_PASSWORD", "").encode()',
    't = hmac.new(b"castor-auth-v1", p, hashlib.sha256).hexdigest()[:32]',
    'open("/root/.curlrc", "w").write("cookie = castor_auth=" + t + "\\n")',
  ].join("; ");

  const envVars = [
    `CASTOR_LLM_URL=${input.llmUrl}`,
    `CASTOR_LLM_MODEL=${input.llmModel}`,
    `CASTOR_LLM_KEY=${input.llmKey}`,
    `CASTOR_PASSWORD=${password}`,
  ];

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: envVars.join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command: `python -c '${writeCurlrc}' && exec castor --web --host 0.0.0.0 --port 7860`,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 7860,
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
