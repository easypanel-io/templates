import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const databasePassword = randomPassword();

  // Easypanel names every service <project>_<service> on the internal network.
  // The web image bakes in http://backend:4000, so point it at the real name.
  const backendHost = `$(PROJECT_NAME)_${input.appServiceName}-backend`;
  const databaseHost = `$(PROJECT_NAME)_${input.appServiceName}-db`;

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: { type: "image", image: input.appServiceImage },
      env: [`BACKEND_URL=http://${backendHost}:4000`].join("\n"),
      domains: [{ host: "$(EASYPANEL_DOMAIN)", port: 3000 }],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-backend`,
      source: { type: "image", image: input.backendServiceImage },
      env: [
        `DATABASE_URL=postgresql://postgres:${databasePassword}@${databaseHost}:5432/$(PROJECT_NAME)`,
        `PORT=4000`,
        `JWT_EXPIRES_IN=12h`,
        `CORS_ORIGIN=https://$(PRIMARY_DOMAIN)`,
        `COOKIE_SECURE=true`,
        `UPLOADS_DIR=/data/uploads`,
      ].join("\n"),
      mounts: [
        { type: "volume", name: "uploads", mountPath: "/data/uploads" },
        { type: "volume", name: "state", mountPath: "/data/state" },
      ],
    },
  });

  services.push({
    type: "postgres",
    data: {
      serviceName: `${input.appServiceName}-db`,
      image: "postgres:16.16-alpine",
      password: databasePassword,
    },
  });

  return { services };
}
