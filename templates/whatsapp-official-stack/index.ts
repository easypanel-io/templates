import {
  Output,
  randomPassword,
  randomString,
  Services,
} from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  const chatwootKey = randomString(64);
  const chatwootDbPassword = randomPassword();
  const chatwootRedisPassword = randomPassword();
  const n8nKey = randomString(32);
  const n8nDbPassword = randomPassword();
  const runnerToken = randomString(32);
  const typebotDbPassword = randomPassword();
  const typebotRedisPassword = randomPassword();
  const typebotSecret = randomString(32);

  const chatwootEnv = (frontendUrl: string) =>
    [
      `FRONTEND_URL=${frontendUrl}`,
      `SECRET_KEY_BASE=${chatwootKey}`,
      `FORCE_SSL=false`,
      `ENABLE_ACCOUNT_SIGNUP=false`,
      `REDIS_URL=redis://default@$(PROJECT_NAME)_chatwoot-redis:6379`,
      `REDIS_PASSWORD=${chatwootRedisPassword}`,
      `REDIS_OPENSSL_VERIFY_MODE=none`,
      `POSTGRES_DATABASE=$(PROJECT_NAME)`,
      `POSTGRES_HOST=$(PROJECT_NAME)_chatwoot-db`,
      `POSTGRES_USERNAME=postgres`,
      `POSTGRES_PASSWORD=${chatwootDbPassword}`,
      `RAILS_MAX_THREADS=5`,
      `NODE_ENV=production`,
      `RAILS_ENV=production`,
      `INSTALLATION_ENV=docker`,
      `TRUSTED_PROXIES=*`,
      `WHATSAPP_CLOUD_BASE_URL=https://api.zapclaw.app`,
    ].join("\n");

  const typebotEnv = [
    `DATABASE_URL=postgresql://postgres:${typebotDbPassword}@$(PROJECT_NAME)_typebot-db:5432/$(PROJECT_NAME)`,
    `ENCRYPTION_SECRET=${typebotSecret}`,
    `NEXTAUTH_URL=https://$(PROJECT_NAME)-typebot-builder.$(EASYPANEL_HOST)`,
    `NEXT_PUBLIC_VIEWER_URL=https://$(PROJECT_NAME)-typebot-viewer.$(EASYPANEL_HOST)`,
    `ADMIN_EMAIL=${input.typebotAdminEmail}`,
    `REDIS_URL=redis://default:${typebotRedisPassword}@$(PROJECT_NAME)_typebot-redis:6379`,
    `HOSTNAME=0.0.0.0`,
  ].join("\n");

  // Chatwoot
  services.push({
    type: "postgres",
    data: {
      serviceName: "chatwoot-db",
      image: input.chatwootDatabaseImage,
      password: chatwootDbPassword,
    },
  });

  services.push({
    type: "redis",
    data: {
      serviceName: "chatwoot-redis",
      image: input.redisImage,
      password: chatwootRedisPassword,
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: "chatwoot",
      env: chatwootEnv("https://$(PRIMARY_DOMAIN)"),
      source: { type: "image", image: input.chatwootImage },
      domains: [{ host: "$(EASYPANEL_DOMAIN)", port: 3000 }],
      deploy: {
        command:
          "bundle exec rails db:chatwoot_prepare && bundle exec rails s -p 3000 -b 0.0.0.0",
      },
      mounts: [{ type: "volume", name: "storage", mountPath: "/app/storage" }],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: "chatwoot-sidekiq",
      env: chatwootEnv("https://$(PROJECT_NAME)-chatwoot.$(EASYPANEL_HOST)"),
      source: { type: "image", image: input.chatwootImage },
      deploy: { command: "bundle exec sidekiq -C config/sidekiq.yml" },
      mounts: [
        {
          type: "bind",
          hostPath: `/etc/easypanel/projects/$(PROJECT_NAME)/chatwoot/volumes/storage`,
          mountPath: "/app/storage",
        },
      ],
    },
  });

  // n8n
  services.push({
    type: "postgres",
    data: {
      serviceName: "n8n-db",
      image: input.postgresImage,
      password: n8nDbPassword,
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: "n8n",
      env: [
        `DB_TYPE=postgresdb`,
        `DB_POSTGRESDB_HOST=$(PROJECT_NAME)_n8n-db`,
        `DB_POSTGRESDB_PORT=5432`,
        `DB_POSTGRESDB_DATABASE=$(PROJECT_NAME)`,
        `DB_POSTGRESDB_USER=postgres`,
        `DB_POSTGRESDB_PASSWORD=${n8nDbPassword}`,
        `N8N_ENCRYPTION_KEY=${n8nKey}`,
        `N8N_RUNNERS_MODE=external`,
        `N8N_RUNNERS_AUTH_TOKEN=${runnerToken}`,
        `N8N_RUNNERS_BROKER_LISTEN_ADDRESS=0.0.0.0`,
        `N8N_UNVERIFIED_PACKAGES_ENABLED=true`,
        `N8N_WEBHOOK_URL=https://$(PRIMARY_DOMAIN)/`,
        `N8N_EDITOR_BASE_URL=https://$(PRIMARY_DOMAIN)`,
        `N8N_HOST=$(PRIMARY_DOMAIN)`,
        `N8N_PROTOCOL=https`,
        `N8N_PROXY_HOPS=1`,
        `N8N_DIAGNOSTICS_ENABLED=false`,
        `EXECUTIONS_DATA_PRUNE=true`,
      ].join("\n"),
      source: { type: "image", image: input.n8nImage },
      domains: [{ host: "$(EASYPANEL_DOMAIN)", port: 5678 }],
      mounts: [{ type: "volume", name: "data", mountPath: "/home/node/.n8n" }],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: "n8n-runner",
      env: [
        `N8N_RUNNERS_AUTH_TOKEN=${runnerToken}`,
        `N8N_RUNNERS_TASK_BROKER_URI=http://$(PROJECT_NAME)_n8n:5679`,
      ].join("\n"),
      source: { type: "image", image: input.n8nRunnerImage },
    },
  });

  // Typebot
  services.push({
    type: "postgres",
    data: {
      serviceName: "typebot-db",
      image: input.postgresImage,
      password: typebotDbPassword,
    },
  });

  services.push({
    type: "redis",
    data: {
      serviceName: "typebot-redis",
      image: input.redisImage,
      password: typebotRedisPassword,
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: "typebot-builder",
      env: typebotEnv,
      source: { type: "image", image: input.typebotBuilderImage },
      domains: [{ host: "$(EASYPANEL_DOMAIN)", port: 3000 }],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: "typebot-viewer",
      env: typebotEnv,
      source: { type: "image", image: input.typebotViewerImage },
      domains: [{ host: "$(EASYPANEL_DOMAIN)", port: 3000 }],
    },
  });

  // Relay: idle until its three values are filled in.
  services.push({
    type: "app",
    data: {
      serviceName: "typebot-relay",
      env: [
        `ZAPCLAW_API_KEY=`,
        `ZAPCLAW_SECRET=`,
        `TYPEBOT_PUBLIC_ID=`,
        `TYPEBOT_API=http://$(PROJECT_NAME)_typebot-viewer:3000/api`,
      ].join("\n"),
      source: { type: "image", image: input.relayImage },
      domains: [{ host: "$(EASYPANEL_DOMAIN)", port: 8787 }],
    },
  });

  return { services };
}
