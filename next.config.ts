import type { NextConfig } from "next";

// Local-only app: data lives in JSON files and is read on every request,
// so we keep the default (non-cached) rendering model.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
