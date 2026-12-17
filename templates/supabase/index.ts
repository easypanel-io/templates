import { createHmac, randomBytes } from "crypto";
import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

const hex = (bytes: number) => randomBytes(bytes).toString("hex");
const base64 = (bytes: number) => randomBytes(bytes).toString("base64");
const base64Url = (value: string) => Buffer.from(value).toString("base64url");

// Same as utils/generate-keys.sh in the Supabase docker setup: HS256 JWTs for
// the anon and service_role roles, signed with the generated JWT secret.
function signJwt(payload: object, secret: string) {
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64Url(JSON.stringify(payload));
  const signature = createHmac("sha256", secret)
    .update(`${header}.${body}`)
    .digest("base64url");
  return `${header}.${body}.${signature}`;
}

export function generate(input: Input): Output {
  const services: Services = [];

  const jwtSecret = base64(30);
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + 5 * 365 * 24 * 3600;
  const anonKey = signJwt(
    { role: "anon", iss: "supabase", iat, exp },
    jwtSecret
  );
  const serviceRoleKey = signJwt(
    { role: "service_role", iss: "supabase", iat, exp },
    jwtSecret
  );

  // The compose .env, based on .env.example from the pinned compose ref. A
  // template env replaces .env.example entirely, so every variable is listed.
  const env = [
    "# Secrets (generated for this install)",
    `POSTGRES_PASSWORD=${hex(16)}`,
    `JWT_SECRET=${jwtSecret}`,
    `ANON_KEY=${anonKey}`,
    `SERVICE_ROLE_KEY=${serviceRoleKey}`,
    "SUPABASE_PUBLISHABLE_KEY=",
    "SUPABASE_SECRET_KEY=",
    "JWT_KEYS=",
    "JWT_JWKS=",
    "DASHBOARD_USERNAME=supabase",
    `DASHBOARD_PASSWORD=${hex(16)}`,
    `SECRET_KEY_BASE=${base64(48)}`,
    `VAULT_ENC_KEY=${hex(16)}`,
    `PG_META_CRYPTO_KEY=${base64(24)}`,
    `LOGFLARE_PUBLIC_ACCESS_TOKEN=${base64(24)}`,
    `LOGFLARE_PRIVATE_ACCESS_TOKEN=${base64(24)}`,
    `S3_PROTOCOL_ACCESS_KEY_ID=${hex(16)}`,
    `S3_PROTOCOL_ACCESS_KEY_SECRET=${hex(32)}`,
    "",
    "# URLs",
    "SUPABASE_PUBLIC_URL=https://$(PRIMARY_DOMAIN)",
    "API_EXTERNAL_URL=https://$(PRIMARY_DOMAIN)",
    "SITE_URL=https://$(PRIMARY_DOMAIN)",
    "ADDITIONAL_REDIRECT_URLS=",
    "",
    "# Database",
    "POSTGRES_HOST=db",
    "POSTGRES_DB=postgres",
    "POSTGRES_PORT=5432",
    "",
    "# Supavisor",
    "POOLER_PROXY_PORT_TRANSACTION=6543",
    "POOLER_DEFAULT_POOL_SIZE=20",
    "POOLER_MAX_CLIENT_CONN=100",
    "POOLER_TENANT_ID=your-tenant-id",
    "POOLER_DB_POOL_SIZE=5",
    "",
    "# Studio",
    "STUDIO_DEFAULT_ORGANIZATION=Default Organization",
    "STUDIO_DEFAULT_PROJECT=Default Project",
    "OPENAI_API_KEY=",
    "",
    "# Auth",
    "JWT_EXPIRY=3600",
    "DISABLE_SIGNUP=false",
    'MAILER_URLPATHS_CONFIRMATION="/auth/v1/verify"',
    'MAILER_URLPATHS_INVITE="/auth/v1/verify"',
    'MAILER_URLPATHS_RECOVERY="/auth/v1/verify"',
    'MAILER_URLPATHS_EMAIL_CHANGE="/auth/v1/verify"',
    "ENABLE_EMAIL_SIGNUP=true",
    "ENABLE_EMAIL_AUTOCONFIRM=false",
    "SMTP_ADMIN_EMAIL=admin@example.com",
    "SMTP_HOST=supabase-mail",
    "SMTP_PORT=2500",
    "SMTP_USER=fake_mail_user",
    "SMTP_PASS=fake_mail_password",
    "SMTP_SENDER_NAME=fake_sender",
    "ENABLE_ANONYMOUS_USERS=false",
    "ENABLE_PHONE_SIGNUP=true",
    "ENABLE_PHONE_AUTOCONFIRM=true",
    "",
    "# Storage",
    "GLOBAL_S3_BUCKET=stub",
    "REGION=stub",
    "MINIO_ROOT_USER=supa-storage",
    `MINIO_ROOT_PASSWORD=${hex(16)}`,
    "STORAGE_TENANT_ID=stub",
    "",
    "# Functions",
    "FUNCTIONS_VERIFY_JWT=false",
    "",
    "# API",
    "PGRST_DB_SCHEMAS=public,storage,graphql_public",
    "PGRST_DB_MAX_ROWS=1000",
    "PGRST_DB_EXTRA_SEARCH_PATH=public",
    "",
    "# Logs",
    "DOCKER_SOCKET_LOCATION=/var/run/docker.sock",
    "GOOGLE_PROJECT_ID=GOOGLE_PROJECT_ID",
    "GOOGLE_PROJECT_NUMBER=GOOGLE_PROJECT_NUMBER",
    "",
    "# Kong",
    "KONG_HTTP_PORT=8000",
    "KONG_HTTPS_PORT=8443",
    "ANON_KEY_ASYMMETRIC=",
    "SERVICE_ROLE_KEY_ASYMMETRIC=",
    "",
    "# Image proxy",
    "IMGPROXY_AUTO_WEBP=true",
    "",
    "# Unused here (only for the bundled reverse-proxy overrides)",
    "PROXY_DOMAIN=your-domain.example.com",
    "CERTBOT_EMAIL=admin@example.com",
  ].join("\n");

  services.push({
    type: "compose",
    data: {
      serviceName: input.serviceName,
      source: {
        type: "git",
        repo: "https://github.com/easypanel-io/compose.git",
        ref: "18-05-2026",
        rootPath: "/supabase/code",
        composeFile: "docker-compose.yml",
      },
      createDotEnv: true,
      env,
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8000,
          service: "kong",
        },
      ],
    },
  });

  return { services };
}
