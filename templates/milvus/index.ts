import {
  Output,
  randomPassword,
  randomString,
  Services,
} from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const s3AccessKey = randomString(16);
  const s3SecretKey = randomPassword();

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      env: [
        `ETCD_ENDPOINTS=$(PROJECT_NAME)_${input.appServiceName}-etcd:2379`,
        `MINIO_ADDRESS=$(PROJECT_NAME)-${input.appServiceName}-minio:9000`,
        `MINIO_ACCESSKEYID=${s3AccessKey}`,
        `MINIO_SECRETACCESSKEY=${s3SecretKey}`,
      ].join("\n"),
      mounts: [
        {
          type: "volume",
          name: "milvus_data",
          mountPath: "/var/lib/milvus",
        },
      ],
      deploy: {
        command: "milvus run standalone",
      },
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-etcd`,
      source: {
        type: "image",
        image: input.etcdImage,
      },
      env: [
        "ETCD_AUTO_COMPACTION_MODE=revision",
        "ETCD_AUTO_COMPACTION_RETENTION=1000",
        "ETCD_QUOTA_BACKEND_BYTES=4294967296",
      ].join("\n"),
      mounts: [
        {
          type: "volume",
          name: "etcd_data",
          mountPath: "/etcd",
        },
      ],
      deploy: {
        command:
          "etcd -advertise-client-urls=http://127.0.0.1:2379 -listen-client-urls http://0.0.0.0:2379 --data-dir /etcd",
      },
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${input.appServiceName}-minio`,
      source: {
        type: "image",
        image: "chrislusf/seaweedfs:4.48",
      },
      env: [
        `AWS_ACCESS_KEY_ID=${s3AccessKey}`,
        `AWS_SECRET_ACCESS_KEY=${s3SecretKey}`,
      ].join("\n"),
      mounts: [
        {
          type: "volume",
          name: "minio_data",
          mountPath: "/data",
        },
      ],
      deploy: {
        command:
          "/entrypoint.sh mini -dir=/data -s3.port=9000 -bucket=a-bucket -master.telemetry=false -admin.ui=false",
      },
    },
  });

  return { services };
}
