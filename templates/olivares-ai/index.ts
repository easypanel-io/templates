import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  services.push({
    type: "compose",
    data: {
      serviceName: input.serviceName,
      // Easypanel needs a branch here, so the version is fixed in OLIVARES_IMAGE.
      source: {
        type: "git",
        repo: "https://github.com/olivaresai/olivares.git",
        ref: "main",
        rootPath: "/deploy/compose",
        composeFile: "docker-compose.yml",
      },
      createDotEnv: true,
      env: [
        `OLIVARES_IMAGE=${input.appServiceImage}`,
        `OLIVARES_PUBLIC_URL=${input.publicUrl || ""}`,
        `OLIVARES_APPARMOR_PROFILE=${input.appArmorProfile}`,
      ].join("\n"),
    },
  });

  return { services };
}
