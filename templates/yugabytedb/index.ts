import { Output, randomPassword, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const ysqlPassword = randomPassword();
  const ycqlPassword = randomPassword();
  const uiPassword = randomPassword();
  const baseDir = "/home/yugabyte/yb_data";

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [
        `YSQL_PASSWORD=${ysqlPassword}`,
        `YSQL_DB=${input.databaseName}`,
        `YCQL_PASSWORD=${ycqlPassword}`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command: [
          `/home/yugabyte/bin/yugabyted-ui -database_host=127.0.0.1 -bind_address=0.0.0.0 -data_dir=${baseDir}/data -conf_file=${baseDir}/conf/yugabyted.conf -ysql_password="$YSQL_PASSWORD" -ycql_password="$YCQL_PASSWORD" &`,
          `exec /home/yugabyte/bin/yugabyted start --base_dir=${baseDir} --advertise_address=127.0.0.1 --background=false --ui=false --tserver_flags="pgsql_proxy_bind_address=0.0.0.0:5433,cql_proxy_bind_address=0.0.0.0:9042"`,
        ].join(" "),
        zeroDowntime: false,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 15433,
        },
      ],
      basicAuth: [{ username: "admin", password: uiPassword }],
      mounts: [
        {
          type: "volume",
          name: "data",
          mountPath: baseDir,
        },
      ],
    },
  });

  return { services };
}
