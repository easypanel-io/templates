// Generated using "npm run build-templates"

export const meta = {
  name: "BharatBox",
  description:
    "BharatBox is a free, open-source, self-hosted family cloud for photos and files, with Drive, Photos, Vault, Notes, Reminders and Sheets. It turns your own server into a private Google Photos and Drive alternative with no monthly software fee. BharatBox is beta software, so keep an independent second backup of your photos and files.",
  instructions:
    "After deployment, open the app domain and create the first account. Allow a few minutes for the database, storage, API and worker services to start. BharatBox is beta (v3.0.0-beta.1); keep an independent second backup.",
  changeLog: [
    {
      date: "2027-01-01",
      description: "Initial template release (v3.0.0-beta.1)",
    },
  ],
  links: [
    { label: "Website", url: "https://bharatbox.cloud" },
    {
      label: "Documentation",
      url: "https://github.com/itspsr/bharatbox/blob/main/docs/INSTALL.md",
    },
    { label: "GitHub", url: "https://github.com/itspsr/bharatbox" },
  ],
  schema: {
    type: "object",
    required: ["appServiceName", "appServiceImage", "storageServiceImage"],
    properties: {
      appServiceName: {
        type: "string",
        title: "App Service Name",
        default: "bharatbox",
      },
      appServiceImage: {
        type: "string",
        title: "BharatBox App Image",
        default: "ghcr.io/itspsr/bharatbox-app:v3.0.0-beta.1",
      },
      storageServiceImage: {
        type: "string",
        title: "BharatBox Storage Image",
        default: "ghcr.io/itspsr/bharatbox-storage:v3.0.0-beta.1",
      },
    },
  },
  tags: ["Photos", "File Storage", "Backup", "Personal Cloud", "Self-Hosted"],
  logo: "logo.png",
};

export type AppServiceName = string;
export type BharatBoxAppImage = string;
export type BharatBoxStorageImage = string;

export interface Input {
  appServiceName: AppServiceName;
  appServiceImage: BharatBoxAppImage;
  storageServiceImage: BharatBoxStorageImage;
}
