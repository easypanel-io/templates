import { randomBytes } from "crypto";
import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

const postgresConfig = `listen_addresses = '*'
wal_level = logical
max_replication_slots = 10
max_wal_senders = 10
shared_preload_libraries = 'pg_cron,http,pgcrypto,insforge_pg_utils'
insforge.policy_grant_role = 'project_admin'
insforge.extension_grant_role = 'project_admin'
insforge.policy_grant_tables = 'storage.objects,realtime.channels,realtime.messages,payments.stripe_checkout_sessions,payments.stripe_customer_portal_sessions,payments.razorpay_orders,payments.razorpay_subscriptions'
insforge.internal_schemas = 'ai,auth,compute,deployments,email,functions,memory,payments,realtime,schedules,storage,system'
cron.database_name = 'insforge'
`;

const initSql = `CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE project_admin NOLOGIN;

GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO project_admin;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO project_admin;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated, project_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, project_admin;

CREATE OR REPLACE FUNCTION public.create_default_policies()
RETURNS event_trigger AS $$
DECLARE
  obj record;
  table_schema text;
  table_name text;
  has_rls boolean;
BEGIN
  FOR obj IN SELECT * FROM pg_event_trigger_ddl_commands() WHERE command_tag = 'CREATE TABLE'
  LOOP
    SELECT INTO table_schema, table_name
      split_part(obj.object_identity, '.', 1),
      trim(both '"' from split_part(obj.object_identity, '.', 2));
    SELECT INTO has_rls
      rowsecurity
    FROM pg_tables
    WHERE schemaname = table_schema
      AND tablename = table_name;
    IF has_rls THEN
      EXECUTE format('CREATE POLICY "project_admin_policy" ON %s FOR ALL TO project_admin USING (true) WITH CHECK (true)', obj.object_identity);
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

CREATE EVENT TRIGGER create_policies_on_table_create
  ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE')
  EXECUTE FUNCTION public.create_default_policies();

CREATE OR REPLACE FUNCTION public.create_policies_after_rls()
RETURNS event_trigger AS $$
DECLARE
  obj record;
  table_schema text;
  table_name text;
BEGIN
  FOR obj IN SELECT * FROM pg_event_trigger_ddl_commands() WHERE command_tag = 'ALTER TABLE'
  LOOP
    SELECT INTO table_schema, table_name
      split_part(obj.object_identity, '.', 1),
      trim(both '"' from split_part(obj.object_identity, '.', 2));
    IF EXISTS (
      SELECT 1 FROM pg_tables
      WHERE schemaname = table_schema
        AND tablename = table_name
        AND rowsecurity = true
    ) AND NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = table_schema
        AND tablename = table_name
    ) THEN
      EXECUTE format('CREATE POLICY "project_admin_policy" ON %s FOR ALL TO project_admin USING (true) WITH CHECK (true)', obj.object_identity);
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

CREATE EVENT TRIGGER create_policies_on_rls_enable
  ON ddl_command_end
  WHEN TAG IN ('ALTER TABLE')
  EXECUTE FUNCTION public.create_policies_after_rls();
`;

const jwtSql = [
  '\\set jwt_secret `echo "$JWT_SECRET"`',
  '\\set jwt_exp `echo "$JWT_EXP"`',
  "",
  `ALTER DATABASE postgres SET "app.settings.jwt_secret" TO :'jwt_secret';`,
  `ALTER DATABASE postgres SET "app.settings.jwt_exp" TO :'jwt_exp';`,
  "",
].join("\n");

export function generate(input: Input): Output {
  const services: Services = [];
  const name = input.appServiceName;
  const postgresPassword = randomPassword();
  const adminPassword = randomPassword();
  const jwtSecret = randomBytes(32).toString("hex");
  const encryptionKey = randomBytes(32).toString("hex");
  const apiKey = `ik_${randomBytes(20).toString("hex")}`;
  const anonKey = `anon_${randomBytes(20).toString("hex")}`;
  const version = input.appServiceImage.split(":").pop();

  const dbHost = `$(PROJECT_NAME)_${name}-db`;
  const postgrestUrl = `http://$(PROJECT_NAME)_${name}-postgrest:3000`;
  const databaseEnv = [
    `POSTGRES_HOST=${dbHost}`,
    `POSTGRES_PORT=5432`,
    `POSTGRES_DB=insforge`,
    `POSTGRES_USER=postgres`,
    `POSTGRES_PASSWORD=${postgresPassword}`,
  ];

  services.push({
    type: "app",
    data: {
      serviceName: name,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        `PORT=7130`,
        `PROJECT_ROOT=/app`,
        `API_BASE_URL=https://$(PRIMARY_DOMAIN)`,
        `VITE_API_BASE_URL=https://$(PRIMARY_DOMAIN)`,
        `JWT_SECRET=${jwtSecret}`,
        `ENCRYPTION_KEY=${encryptionKey}`,
        `ROOT_ADMIN_USERNAME=admin`,
        `ROOT_ADMIN_PASSWORD=${adminPassword}`,
        `ACCESS_API_KEY=${apiKey}`,
        `ACCESS_ANON_KEY=${anonKey}`,
        ...databaseEnv,
        `DATABASE_URL=postgresql://postgres:${postgresPassword}@${dbHost}:5432/insforge`,
        `POSTGREST_BASE_URL=${postgrestUrl}`,
        `DENO_RUNTIME_URL=http://$(PROJECT_NAME)_${name}-deno:7133`,
        `LOGS_DIR=/insforge-logs`,
        `STORAGE_DIR=/insforge-storage`,
        `COMPUTE_DEFAULT_INGRESS=none`,
        `COMPUTE_BIND_ADDRESS=127.0.0.1`,
        `INSFORGE_DEPLOYMENT_METHOD=easypanel`,
      ].join("\n"),
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 7130,
        },
      ],
      mounts: [
        {
          type: "volume",
          name: "storage",
          mountPath: "/insforge-storage",
        },
        {
          type: "volume",
          name: "logs",
          mountPath: "/insforge-logs",
        },
      ],
      deploy: {
        zeroDowntime: false,
      },
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${name}-db`,
      source: {
        type: "image",
        image: "ghcr.io/insforge/postgres:v15.13.4",
      },
      env: [
        `POSTGRES_USER=postgres`,
        `POSTGRES_PASSWORD=${postgresPassword}`,
        `POSTGRES_DB=insforge`,
        `PGDATA=/var/lib/postgresql/data/pgdata`,
        `JWT_SECRET=${jwtSecret}`,
        `ENCRYPTION_KEY=${encryptionKey}`,
      ].join("\n"),
      deploy: {
        command:
          'exec docker-entrypoint.sh postgres -c config_file=/etc/postgresql/postgresql.conf -c app.encryption_key="$ENCRYPTION_KEY"',
        zeroDowntime: false,
      },
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: "/var/lib/postgresql/data",
        },
        {
          type: "file",
          content: postgresConfig,
          mountPath: "/etc/postgresql/postgresql.conf",
        },
        {
          type: "file",
          content: initSql,
          mountPath: "/docker-entrypoint-initdb.d/01-init.sql",
        },
        {
          type: "file",
          content: jwtSql,
          mountPath: "/docker-entrypoint-initdb.d/02-jwt.sql",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${name}-postgrest`,
      source: {
        type: "image",
        image: "postgrest/postgrest:v12.2.12",
      },
      env: [
        `PGRST_DB_URI=postgres://postgres:${postgresPassword}@${dbHost}:5432/insforge`,
        `PGRST_OPENAPI_SERVER_PROXY_URI=http://localhost:3000`,
        `PGRST_DB_SCHEMA=public`,
        `PGRST_DB_ANON_ROLE=anon`,
        `PGRST_DB_POOL=50`,
        `PGRST_JWT_SECRET=${jwtSecret}`,
        `PGRST_DB_CHANNEL_ENABLED=true`,
        `PGRST_DB_CHANNEL=pgrst`,
      ].join("\n"),
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${name}-deno`,
      source: {
        type: "image",
        image: "denoland/deno:alpine-2.0.6",
      },
      env: [
        `PORT=7133`,
        `DENO_ENV=production`,
        `DENO_DIR=/deno-dir`,
        ...databaseEnv,
        `POSTGREST_BASE_URL=${postgrestUrl}`,
        `WORKER_TIMEOUT_MS=60000`,
        `ENCRYPTION_KEY=${encryptionKey}`,
        `JWT_SECRET=${jwtSecret}`,
        `FUNCTIONS_URL=https://raw.githubusercontent.com/InsForge/InsForge/${version}/functions`,
      ].join("\n"),
      deploy: {
        command: [
          `mkdir -p /app/functions`,
          `cd /app`,
          `for f in deno.json server.ts worker-template.js; do wget -qO "functions/$f" "$FUNCTIONS_URL/$f" || exit 1; done`,
          `deno cache --no-lock functions/server.ts`,
          `exec deno run --no-lock --unstable-worker-options --allow-net --allow-env --allow-read=./functions/worker-template.js functions/server.ts`,
        ].join(" && "),
        zeroDowntime: false,
      },
      mounts: [
        {
          type: "volume",
          name: "cache",
          mountPath: "/deno-dir",
        },
      ],
    },
  });

  return { services };
}
