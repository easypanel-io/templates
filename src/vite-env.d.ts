/// <reference types="vite/client" />

declare module "virtual:templates-catalog" {
  export interface CatalogEntry {
    slug: string;
    name: string;
    description: string;
    tags: string[];
    logo: string | null;
  }

  export const catalog: CatalogEntry[];
  export default catalog;
}
