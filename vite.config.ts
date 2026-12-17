import react from "@vitejs/plugin-react";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import { defineConfig, Plugin } from "vite";
import YAML from "yaml";

const ROOT_DIR = __dirname;
const TEMPLATES_DIR = path.resolve(ROOT_DIR, "templates");
const VIRTUAL_CATALOG_ID = "virtual:templates-catalog";
const RESOLVED_VIRTUAL_CATALOG_ID = "\0" + VIRTUAL_CATALOG_ID;

interface CatalogEntry {
  slug: string;
  name: string;
  description: string;
  tags: string[];
  logo: string | null;
}

function findLogoFile(slug: string): string | null {
  const assetsDir = path.join(TEMPLATES_DIR, slug, "assets");
  if (!fs.existsSync(assetsDir)) return null;
  if (fs.existsSync(path.join(assetsDir, "logo.svg"))) return "logo.svg";
  if (fs.existsSync(path.join(assetsDir, "logo.png"))) return "logo.png";
  return null;
}

function buildCatalog(): CatalogEntry[] {
  const entries: CatalogEntry[] = [];
  const slugs = fs.readdirSync(TEMPLATES_DIR);

  for (const slug of slugs) {
    const yamlPath = path.join(TEMPLATES_DIR, slug, "meta.yaml");
    if (!fs.existsSync(yamlPath)) continue;

    try {
      const raw = fs.readFileSync(yamlPath, "utf8");
      const meta = YAML.parse(raw) || {};
      const logoFile = findLogoFile(slug);
      entries.push({
        slug,
        name: meta.name || slug,
        description: meta.description || "",
        tags: Array.isArray(meta.tags) ? meta.tags : [],
        logo: logoFile ? `/template-logos/${slug}/${logoFile}` : null,
      });
    } catch (err) {
      console.warn(`[templates-plugin] Failed to parse ${yamlPath}:`, err);
    }
  }

  entries.sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
  return entries;
}

function easypanelTemplatesPlugin(): Plugin {
  return {
    name: "easypanel-templates",

    resolveId(id) {
      if (id === VIRTUAL_CATALOG_ID) {
        return RESOLVED_VIRTUAL_CATALOG_ID;
      }
    },

    load(id) {
      if (id === RESOLVED_VIRTUAL_CATALOG_ID) {
        const catalog = buildCatalog();
        return `export const catalog = ${JSON.stringify(catalog)};\nexport default catalog;\n`;
      }
    },

    transform(code, id) {
      if (id.endsWith(".yaml") || id.endsWith(".yml")) {
        const parsed = YAML.parse(code);
        return {
          code: `export default ${JSON.stringify(parsed)};`,
          map: null,
        };
      }
    },

    configureServer(server) {
      // Serve template logos directly from templates/<slug>/assets/ in dev
      server.middlewares.use("/template-logos", (req, res, next) => {
        const urlPath = (req.url || "").split("?")[0].replace(/^\/+/, "");
        const parts = urlPath.split("/");
        if (parts.length !== 2) return next();

        const [slug, filename] = parts;
        if (
          slug.includes("..") ||
          (filename !== "logo.svg" && filename !== "logo.png")
        ) {
          return next();
        }

        const filePath = path.join(TEMPLATES_DIR, slug, "assets", filename);
        if (!fs.existsSync(filePath)) return next();

        res.setHeader(
          "Content-Type",
          filename.endsWith(".svg") ? "image/svg+xml" : "image/png"
        );
        res.setHeader("Cache-Control", "public, max-age=3600");
        fs.createReadStream(filePath).pipe(res);
      });

      // Hot-reload catalog when any meta.yaml changes
      server.watcher.on("change", (file) => {
        if (file.endsWith("meta.yaml")) {
          const mod = server.moduleGraph.getModuleById(
            RESOLVED_VIRTUAL_CATALOG_ID
          );
          if (mod) {
            server.moduleGraph.invalidateModule(mod);
          }
        }
      });
    },

    async writeBundle(options) {
      const outDir = options.dir || path.resolve(ROOT_DIR, "dist");
      const logosOutDir = path.join(outDir, "template-logos");
      const slugs = fs.readdirSync(TEMPLATES_DIR);

      await Promise.all(
        slugs.map(async (slug) => {
          const logoFile = findLogoFile(slug);
          if (!logoFile) return;
          const src = path.join(TEMPLATES_DIR, slug, "assets", logoFile);
          const destDir = path.join(logosOutDir, slug);
          await fsp.mkdir(destDir, { recursive: true });
          await fsp.copyFile(src, path.join(destDir, logoFile));
        })
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), easypanelTemplatesPlugin()],
  resolve: {
    alias: {
      "~templates-utils": path.resolve(ROOT_DIR, "utils/index.ts"),
      crypto: path.resolve(ROOT_DIR, "src/shims/crypto.ts"),
      "node:crypto": path.resolve(ROOT_DIR, "src/shims/crypto.ts"),
    },
  },
  build: {
    outDir: "dist",
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Group template modules by first character of slug (~27 chunks instead of ~1,800)
          const match = id.match(/\/templates\/([^/]+)\/(index\.ts|meta\.yaml)$/);
          if (match) {
            const firstChar = match[1][0]?.toLowerCase() || "0";
            const bucket = /[a-z]/.test(firstChar) ? firstChar : "0-9";
            return `templates-${bucket}`;
          }
        },
      },
    },
  },
});
