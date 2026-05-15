import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Zoho CRM AI Agent",
    short_name: "Zoho Agent",
    description:
      "AI-powered Zoho CRM implementation agent. Automate modules, workflows, blueprints, and functions via MCP.",
    start_url: "/",
    display: "standalone",
    background_color: "#09090f",
    theme_color: "#6366f1",
    orientation: "portrait-primary",
    categories: ["productivity", "business"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
