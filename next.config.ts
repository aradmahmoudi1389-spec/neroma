import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Prisma ships a native query engine. Keeping it external avoids bundling it into every route
  // and reduces the memory used by parallel build workers.
  serverExternalPackages: ["@prisma/client", "prisma"],
};

export default nextConfig;
