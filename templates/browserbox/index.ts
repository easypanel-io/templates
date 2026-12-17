import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  // Compose type with a git source. Docker's default seccomp profile blocks
  // the system calls Chromium's own sandbox needs, so the browser never starts
  // under it. The compose file in BrowserBox/portainer-templates loads a narrow
  // profile that sits beside it (chrome-seccomp.json). Chromium's sandbox
  // stays on. No SYS_ADMIN and no privileged mode.
  // The ref is a branch of that repository that only changes for this template.
  services.push({
    type: "compose",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "git",
        repo: "https://github.com/BrowserBox/portainer-templates.git",
        ref: "easypanel-v1",
        rootPath: "/stacks/browserbox-easypanel",
        composeFile: "docker-compose.yml",
      },
      createDotEnv: true,
      env: [
        `LICENSE_KEY=${input.licenseKey}`,
        `BBX_TEST_AGREEMENT=${input.acceptAgreement}`,
        `BBX_HOST_MAIN=$(EASYPANEL_DOMAIN)`,
        `BBX_HOST_AUDIO=a-$(EASYPANEL_DOMAIN)`,
        `BBX_HOST_DOCS=d-$(EASYPANEL_DOMAIN)`,
        `BBX_HOST_DEVTOOLS=t-$(EASYPANEL_DOMAIN)`,
      ].join("\n"),
      domains: [
        { host: "$(EASYPANEL_DOMAIN)", port: 8080, service: "browserbox" },
        { host: "a-$(EASYPANEL_DOMAIN)", port: 8080, service: "browserbox" },
        { host: "d-$(EASYPANEL_DOMAIN)", port: 8080, service: "browserbox" },
        { host: "t-$(EASYPANEL_DOMAIN)", port: 8080, service: "browserbox" },
      ],
    },
  });

  return { services };
}
