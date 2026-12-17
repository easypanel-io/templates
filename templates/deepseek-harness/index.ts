import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  const pkg = `@deepseek-ai/dsh@${input.dshVersion}`;
  const allowScripts = [
    "@deepseek-ai/dsh-subprocess-local",
    "koffi",
    "node-pty",
    "protobufjs",
  ].join(",");
  const installed =
    "/root/.npm-global/lib/node_modules/@deepseek-ai/dsh/package.json";

  const command = [
    "mkdir -p /workspace && cd /workspace &&",
    `if [ "$(node -p "require('${installed}').version" 2>/dev/null)" != "${input.dshVersion}" ];`,
    `then npm install -g --allow-scripts=${allowScripts} ${pkg}; fi &&`,
    `DSH_HOST="$(node /opt/dsh/pick-host.js)" &&`,
    "exec dsh --profile web --patch /opt/dsh/workspace.patch.yml",
    "--no-open --port 3080",
    `--host "$DSH_HOST"`,
    `--public-url "https://$DSH_DOMAIN/"`,
    `--trusted-host "$DSH_DOMAIN"`,
  ].join(" ");

  // dsh only binds one concrete address. The container has one IP per network
  // and `hostname -i` lists them in no fixed order, so pick the one on the
  // network Traefik uses (found via Traefik's own address).
  const pickHost = [
    'const os = require("os");',
    'const dns = require("dns");',
    'const toInt = (ip) => ip.split(".").reduce((n, o) => n * 256 + +o, 0) | 0;',
    'dns.lookup("easypanel-traefik", { family: 4 }, (err, traefik) => {',
    "  const addrs = Object.values(os.networkInterfaces()).flat();",
    "  for (const a of addrs) {",
    '    if (traefik && a.family === "IPv4" && !a.internal &&',
    "        (toInt(a.address) & toInt(a.netmask)) ===",
    "        (toInt(traefik) & toInt(a.netmask))) {",
    "      return console.log(a.address);",
    "    }",
    "  }",
    '  const all = require("child_process").execSync("hostname -i").toString();',
    '  console.log(all.trim().split(" ")[0]);',
    "});",
    "",
  ].join("\n");

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `DSH_DOMAIN=$(PRIMARY_DOMAIN)`,
        `NO_COLOR=1`,
        `NPM_CONFIG_PREFIX=/root/.npm-global`,
        `PATH=/root/.npm-global/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command,
        zeroDowntime: false,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 3080,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "home",
          mountPath: "/root",
        },
        {
          type: "volume",
          name: "workspace",
          mountPath: "/workspace",
        },
        {
          type: "file",
          mountPath: "/opt/dsh/pick-host.js",
          content: pickHost,
        },
        {
          type: "file",
          mountPath: "/opt/dsh/workspace.patch.yml",
          content: [
            "- id: workspace-controller",
            "  config:",
            "    documentsDirectory: /workspace",
            "",
          ].join("\n"),
        },
      ],
    },
  });

  return { services };
}
