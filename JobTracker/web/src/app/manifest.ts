import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Job Tracker By Madhavi",
    short_name: "Job Tracker",
    description: "Track every job application end to end, with follow-up reminders and insights.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF6F2",
    theme_color: "#683B2B",
    icons: [
      { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
