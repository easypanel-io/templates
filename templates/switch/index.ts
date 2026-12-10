import {
  Output,
  randomPassword,
  randomString,
  Services,
} from "~templates-utils";
import { Input } from "./meta";

// Switch connects as a restricted runtime role, separate from the schema
// owner, so row-level security applies to it. This creates that role (or
// resets its password) with the owner login before the server starts.
const initRole = `import asyncio, os
import asyncpg

async def main():
    for _ in range(60):
        try:
            conn = await asyncpg.connect(
                host=os.environ["DB_HOST"],
                port=int(os.environ["DB_PORT"]),
                user=os.environ["DB_OWNER_USER"],
                password=os.environ["DB_OWNER_PASSWORD"],
                database=os.environ["DB_NAME"],
            )
            break
        except Exception as error:
            print("waiting for postgres:", error, flush=True)
            await asyncio.sleep(2)
    else:
        raise SystemExit("could not connect to postgres")
    user = os.environ["DB_USER"]
    password = os.environ["DB_PASSWORD"].replace("'", "''")
    exists = await conn.fetchval("SELECT 1 FROM pg_roles WHERE rolname = $1", user)
    if not exists:
        await conn.execute(
            f'CREATE ROLE "{user}" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS'
        )
    await conn.execute(f"ALTER ROLE \\"{user}\\" PASSWORD '{password}'")
    await conn.close()

asyncio.run(main())
`;

export function generate(input: Input): Output {
  const services: Services = [];
  const databasePassword = randomPassword();
  const runtimePassword = randomPassword();
  const adminPassword = randomPassword();

  services.push({
    type: "postgres",
    data: {
      serviceName: input.databaseServiceName,
      password: databasePassword,
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        `DB_HOST=$(PROJECT_NAME)_${input.databaseServiceName}`,
        `DB_PORT=5432`,
        `DB_NAME=$(PROJECT_NAME)`,
        `DB_OWNER_USER=postgres`,
        `DB_OWNER_PASSWORD=${databasePassword}`,
        `DB_USER=switch_app`,
        `DB_PASSWORD=${runtimePassword}`,
        `ID_SERVER_NAME=$(PRIMARY_DOMAIN)`,
        `SECRET_KEYS=k1:${randomString(64)}`,
        `CONTROLLER_TOKEN_SECRET=${randomString(64)}`,
        `AGENT_REGISTRATION_TOKEN=${randomString(48)}`,
        `GATEWAY_ADMIN_EMAIL=${input.adminEmail}`,
        `GATEWAY_ADMIN_PASSWORD=${adminPassword}`,
        `GATEWAY_COOKIE_SECURE=true`,
        `FRONTEND_BASE_URL=https://$(PRIMARY_DOMAIN)`,
        `GATEWAY_PUBLIC_URL=https://$(PRIMARY_DOMAIN)`,
        `MESSAGING_PUBLIC_URL=https://$(PRIMARY_DOMAIN)`,
        `FORWARDED_ALLOW_IPS=*`,
      ].join("\n"),
      deploy: {
        command:
          "python /opt/switch/init-role.py && exec python -m switch_core.main",
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8000,
        },
      ],
      mounts: [
        {
          type: "file",
          content: initRole,
          mountPath: "/opt/switch/init-role.py",
        },
      ],
    },
  });

  return { services };
}
