import { randomBytes } from "crypto";
import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const dbPassword = randomPassword();
  const appHost = `$(PROJECT_NAME)_${input.appServiceName}`;
  const serviceDir = `/etc/easypanel/projects/$(PROJECT_NAME)/${input.appServiceName}`;
  const dataDir = `${serviceDir}/loopforge`;
  const month = new Date().toISOString().slice(0, 7).replace("-", "");

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `AGENTFLOW_HTTP_PORT=8080`,
        `AGENTFLOW_MYSQL_DSN=mysql:${dbPassword}@tcp($(PROJECT_NAME)_${input.appServiceName}-db:3306)/$(PROJECT_NAME)`,
        `AGENTFLOW_SESSION_SECRET=${randomBytes(32).toString("hex")}`,
        `AGENTFLOW_PROJECT_CREDENTIAL_KEY=${randomBytes(32).toString(
          "base64"
        )}`,
        `AGENTFLOW_CREDENTIAL_KEYS=k${month}:${randomBytes(32).toString(
          "base64"
        )}`,
        `AGENTFLOW_AUTH_REQUIRED=true`,
        `AGENTFLOW_ALLOW_SIGNUP=true`,
        `AGENTFLOW_SECURE_COOKIES=true`,
        `AGENTFLOW_PUBLIC_URL=https://$(PRIMARY_DOMAIN)`,
        `AGENTFLOW_ASSISTANT_SESSION_DIR=/data/assistant`,
        `AGENTFLOW_CLARIFY_SESSION_DIR=/data/clarify`,
        `AGENTFLOW_CONVERSATION_DIR=${dataDir}/conversations`,
        `AGENTFLOW_CONVERSATION_RELAY_HOST=${appHost}`,
        `AGENTFLOW_CONVERSATION_DOCKER_NETWORK=easypanel-$(PROJECT_NAME)`,
        `AGENTFLOW_DOCKER_NETWORK=easypanel-$(PROJECT_NAME)`,
        `AGENTFLOW_PLATFORM_MCP_URL=http://${appHost}:8080`,
        `AGENTFLOW_ISOLATED_IMAGE=${input.appServiceImage}`,
        `AGENTFLOW_WORKSPACE_IDLE_TIMEOUT=1h`,
        `AGENTFLOW_RUNNER_BINARY=/app/bin/agentflow-runner-{os}-{arch}`,
        `AGENTFLOW_GATE_MCP_BINARY=/app/bin/agentflow-gate-mcp-{os}-{arch}`,
        `AGENTFLOW_RUNTIME_CLI_DIR=${dataDir}/cli`,
        `LOOPFORGE_DATA_DIR=${dataDir}`,
        `HOME=${dataDir}/home`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command:
          'exec /app/bin/agentflow -workspaces "$LOOPFORGE_DATA_DIR/workspaces"',
        zeroDowntime: false,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8080,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/data",
        },
        {
          type: "bind",
          hostPath: serviceDir,
          mountPath: serviceDir,
        },
        {
          type: "bind",
          hostPath: "/var/run/docker.sock",
          mountPath: "/var/run/docker.sock",
        },
      ],
    },
  });

  services.push({
    type: "mysql",
    data: {
      serviceName: `${input.appServiceName}-db`,
      image: "mysql:8.4",
      password: dbPassword,
    },
  });

  const version = input.appServiceImage.split(":").pop();
  const seedFiles = [
    "migrations/001_run_obs_generated_columns.sql",
    "migrations/seed/001_public_catalog.sql",
    "migrations/seed/002_welcome_project.sql",
    "migrations/033_generic_sop_mr_node.sql",
    "migrations/038_generic_sop_host_credentials.sql",
    "migrations/043_loop_terminology.sql",
  ];

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-seed`,
      env: [
        `MYSQL_HOST=$(PROJECT_NAME)_${input.appServiceName}-db`,
        `MYSQL_DATABASE=$(PROJECT_NAME)`,
        `MYSQL_PWD=${dbPassword}`,
        `SEED_URL=https://raw.githubusercontent.com/Tencent/LoopForge/v${version}`,
        `SEED_FILES=${seedFiles.join(" ")}`,
      ].join("\n"),
      source: {
        type: "image",
        image: "mysql:8.4",
      },
      deploy: {
        command: [
          `until mysql -h "$MYSQL_HOST" -u mysql "$MYSQL_DATABASE" -e "SELECT 1 FROM workflows LIMIT 1; SELECT 1 FROM run_logs LIMIT 1" >/dev/null 2>&1; do sleep 5; done`,
          `for f in $SEED_FILES; do curl -fsSL "$SEED_URL/$f" || exit 1; done > /tmp/seed.sql`,
          `mysql --force -h "$MYSQL_HOST" -u mysql "$MYSQL_DATABASE" < /tmp/seed.sql`,
          `echo "LoopForge seed applied"`,
          `exec sleep infinity`,
        ].join("; "),
        zeroDowntime: false,
      },
    },
  });

  return { services };
}
