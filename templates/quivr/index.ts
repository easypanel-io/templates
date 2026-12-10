import { randomBytes } from "crypto";
import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];
  const name = input.appServiceName;
  const secret = () => randomBytes(32).toString("hex");
  const databasePassword = secret();
  const apiKey = secret();
  const s3AccessKey = secret();
  const s3SecretKey = secret();
  const host = (service: string) => `$(PROJECT_NAME)_${name}-${service}`;

  services.push({
    type: "app",
    data: {
      serviceName: `${name}-postgres`,
      env: [
        `POSTGRES_USER=quivr`,
        `POSTGRES_DB=quivr`,
        `POSTGRES_PASSWORD=${databasePassword}`,
        `QUIVR_POSTGRES_MEMORY_MB=1024`,
        `QUIVR_POSTGRES_MAX_CONNECTIONS=256`,
        `QUIVR_POSTGRES_WORK_MEM=4MB`,
        `QUIVR_POSTGRES_RANDOM_PAGE_COST=1.1`,
        `QUIVR_POSTGRES_EFFECTIVE_IO_CONCURRENCY=200`,
        `QUIVR_POSTGRES_CHECKPOINT_TIMEOUT=15min`,
        `QUIVR_POSTGRES_WAL_COMPRESSION=lz4`,
        `QUIVR_POSTGRES_STAT_STATEMENTS_TRACK=all`,
        `QUIVR_POSTGRES_JIT=on`,
        `QUIVR_POSTGRES_SYNCHRONOUS_COMMIT=on`,
        `QUIVR_POSTGRES_COMMIT_DELAY=100`,
        `QUIVR_POSTGRES_COMMIT_SIBLINGS=5`,
        `QUIVR_POSTGRES_AUTOPREWARM=on`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.postgresImage,
      },
      deploy: {
        zeroDowntime: false,
      },
      mounts: [
        {
          type: "volume",
          name: "postgres-data",
          mountPath: "/var/lib/postgresql/data",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${name}-temporal`,
      env: [
        `DB=postgres12`,
        `DB_PORT=5432`,
        `DBNAME=temporal`,
        `VISIBILITY_DBNAME=temporal_visibility`,
        `NUM_HISTORY_SHARDS=4`,
        `SQL_MAX_CONNS=20`,
        `SQL_MAX_IDLE_CONNS=20`,
        `SQL_VIS_MAX_CONNS=10`,
        `SQL_VIS_MAX_IDLE_CONNS=10`,
        `DEFAULT_NAMESPACE=default`,
        `DEFAULT_NAMESPACE_RETENTION=72h`,
        `SKIP_ADD_CUSTOM_SEARCH_ATTRIBUTES=true`,
        `SKIP_DB_CREATE=false`,
        `SKIP_SCHEMA_SETUP=false`,
        `POSTGRES_SEEDS=${host("postgres")}`,
        `POSTGRES_USER=quivr`,
        `POSTGRES_PWD=${databasePassword}`,
        `BIND_ON_IP=0.0.0.0`,
        `TEMPORAL_BROADCAST_ADDRESS=127.0.0.1`,
        `TEMPORAL_ADDRESS=127.0.0.1:7233`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.temporalImage,
      },
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${name}-seaweed`,
      env: [
        `S3_ACCESS_KEY=${s3AccessKey}`,
        `S3_SECRET_KEY=${s3SecretKey}`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.seaweedImage,
      },
      deploy: {
        zeroDowntime: false,
      },
      mounts: [
        {
          type: "volume",
          name: "seaweed-data",
          mountPath: "/data",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${name}-weaviate`,
      env: [
        `AUTHENTICATION_ANONYMOUS_ACCESS_ENABLED=true`,
        `AUTOSCHEMA_ENABLED=false`,
        `GRPC_PORT=50051`,
        `DEFAULT_VECTORIZER_MODULE=none`,
        `PERSISTENCE_DATA_PATH=/var/lib/weaviate`,
        `DEFAULT_QUANTIZATION=rq-8`,
        `ASYNC_INDEXING=false`,
        `PERSISTENCE_MEMTABLES_MAX_SIZE_MB=200`,
        `RAFT_BOOTSTRAP_TIMEOUT=600`,
        `GOMEMLIMIT=1700MiB`,
        `CLUSTER_HOSTNAME=quivr-index`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.weaviateImage,
      },
      deploy: {
        zeroDowntime: false,
      },
      mounts: [
        {
          type: "volume",
          name: "weaviate-data",
          mountPath: "/var/lib/weaviate",
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${name}-tei`,
      source: {
        type: "image",
        image: input.teiImage,
      },
    },
  });

  const coreEnv = [
    `QUIVR_API_KEY=${apiKey}`,
    `QUIVR_CURSOR_KEY=${secret()}`,
    `QUIVR_CREDENTIAL_KEY=${secret()}`,
    `DATABASE_URL=postgres://quivr:${databasePassword}@${host(
      "postgres"
    )}:5432/quivr?sslmode=disable`,
    `S3_ACCESS_KEY=${s3AccessKey}`,
    `S3_SECRET_KEY=${s3SecretKey}`,
    `S3_ENDPOINT=http://${host("seaweed")}:8333`,
    `TEMPORAL_ADDRESS=${host("temporal")}:7233`,
    `WEAVIATE_URL=http://${host("weaviate")}:8080`,
    `WEAVIATE_GRPC_ADDRESS=${host("weaviate")}:50051`,
    `TEI_URL=http://${host("tei")}:80`,
    `QUIVR_DEMO_PLUGINS=1`,
    `QUIVR_DEMO_CONNECTORS=1`,
    `QUIVR_DEMO_ADMIN=1`,
    `QUIVR_RECORD_QUERY_TEXT=0`,
    `PORT=8081`,
  ];

  services.push({
    type: "app",
    data: {
      serviceName: `${name}-api`,
      env: [...coreEnv, `QUIVR_ROLE=api`].join("\n"),
      source: {
        type: "image",
        image: input.coreImage,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 8080,
        },
      ],
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: `${name}-worker`,
      env: [...coreEnv, `QUIVR_ROLE=worker`].join("\n"),
      source: {
        type: "image",
        image: input.coreImage,
      },
    },
  });

  services.push({
    type: "app",
    data: {
      serviceName: name,
      env: [
        `QUIVR_API_URL=http://${host("api")}:8080`,
        `QUIVR_API_KEY=${apiKey}`,
        `DEMO_PASSWORD=${randomBytes(12).toString("hex")}`,
        `DEMO_SECURE_COOKIE=true`,
        `HOST=0.0.0.0`,
        `PORT=3000`,
      ].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      domains: [
        {
          host: "$(EASYPANEL_DOMAIN)",
          port: 3000,
        },
      ],
    },
  });

  return { services };
}
