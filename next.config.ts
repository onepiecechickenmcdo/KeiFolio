import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const here = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  // Pin the root so Next does not adopt the parent app's lockfile.
  turbopack: { root: here },
  // Parallel builders each build into their own folder (ISLAND_DIST=.next-a etc.) so builds never collide.
  distDir: process.env.ISLAND_DIST ?? ".next",
};

export default nextConfig;
