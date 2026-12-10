import catalog, { type CatalogEntry } from "virtual:templates-catalog";

export type { CatalogEntry };

export interface SchemaProperty {
  type?: "string" | "boolean" | "number" | "integer";
  title?: string;
  description?: string;
  default?: any;
  enum?: any[];
  enumNames?: string[];
  oneOf?: Array<{ enum: [any]; title?: string }>;
  format?: string;
  minLength?: number;
  minimum?: number;
  maximum?: number;
  pattern?: string;
  secret?: boolean;
  sensitive?: boolean;
  showIf?: {
    field: string;
    is?: any;
    not?: any;
  };
}

export interface TemplateSchema {
  type?: string;
  required?: string[];
  properties?: Record<string, SchemaProperty>;
  if?: {
    properties?: Record<string, { const?: any }>;
    required?: string[];
  };
  then?: {
    required?: string[];
  };
}

export interface TemplateMeta {
  name: string;
  description?: string;
  instructions?: string | null;
  changeLog?: Array<{ date: string; description: string }>;
  links?: Array<{ label: string; url: string }>;
  tags?: string[];
  schema?: TemplateSchema;
}

export interface LoadedTemplate {
  slug: string;
  entry: CatalogEntry;
  meta: TemplateMeta;
  generate: (input: Record<string, any>) => any;
}

const metaLoaders = import.meta.glob<TemplateMeta>(
  "../../templates/*/meta.yaml",
  { import: "default" }
);

const generatorLoaders = import.meta.glob<{
  generate: (input: Record<string, any>) => any;
}>("../../templates/*/index.ts");

const cache = new Map<string, LoadedTemplate>();

export const templatesCatalog: CatalogEntry[] = catalog;

export function getCatalogEntry(slug: string): CatalogEntry | undefined {
  return templatesCatalog.find((item) => item.slug === slug);
}

export async function loadTemplate(slug: string): Promise<LoadedTemplate> {
  const cached = cache.get(slug);
  if (cached) return cached;

  const entry = getCatalogEntry(slug);
  if (!entry) {
    throw new Error(`Template "${slug}" not found`);
  }

  const metaLoader = metaLoaders[`../../templates/${slug}/meta.yaml`];
  const genLoader = generatorLoaders[`../../templates/${slug}/index.ts`];

  if (!metaLoader || !genLoader) {
    throw new Error(`Missing files for template "${slug}"`);
  }

  const [meta, mod] = await Promise.all([metaLoader(), genLoader()]);

  const loaded: LoadedTemplate = {
    slug,
    entry,
    meta,
    generate: mod.generate,
  };

  cache.set(slug, loaded);
  return loaded;
}

export function getDefaultFormData(schema?: TemplateSchema): Record<string, any> {
  const data: Record<string, any> = {};
  if (!schema?.properties) return data;

  for (const [key, prop] of Object.entries(schema.properties)) {
    if (!prop || typeof prop !== "object") continue;
    if (prop.default !== undefined) {
      data[key] = prop.default;
    } else if (prop.type === "boolean") {
      data[key] = false;
    } else if (prop.oneOf && prop.oneOf.length > 0) {
      data[key] = prop.oneOf[0].enum?.[0] ?? "";
    } else if (prop.enum && prop.enum.length > 0) {
      data[key] = prop.enum[0];
    } else if (prop.type === "number" || prop.type === "integer") {
      data[key] = prop.minimum ?? 0;
    } else {
      data[key] = "";
    }
  }

  return data;
}
