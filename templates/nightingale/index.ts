import { Output, randomString, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  // Keep SQLite and the embedded TSDB on the same persistent volume.
  const startup = `set -eu
cd /app
sed -i 's|^DSN = "n9e.db"|DSN = "data/n9e.db"|;s/^PProf = true/PProf = false/;s/^ExposeMetrics = true/ExposeMetrics = false/' etc/config.toml
grep -q '^DSN = "data/n9e.db"' etc/config.toml
exec /app/n9e
`;

  const services: Services = [
    {
      type: "app",
      data: {
        serviceName: input.appServiceName,
        source: { type: "image", image: input.appServiceImage },
        deploy: { command: "sh /app/start.sh" },
        domains: [{ host: "$(EASYPANEL_DOMAIN)", port: 17000 }],
        basicAuth: [{ username: "admin", password: randomString(24) }],
        mounts: [
          { type: "volume", name: "data", mountPath: "/app/data" },
          { type: "file", content: startup, mountPath: "/app/start.sh" },
        ],
      },
    },
  ];

  return { services };
}
