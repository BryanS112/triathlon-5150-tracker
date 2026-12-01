import os from "node:os";
import type { NextConfig } from "next";

function getLocalNetworkHosts(): string[] {
  const hosts = new Set<string>(["localhost", "127.0.0.1"]);
  const interfaces = os.networkInterfaces();

  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === "IPv4" && !entry.internal && entry.address) {
        hosts.add(entry.address);
      }
    }
  }

  for (const rawUrl of [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
  ]) {
    if (!rawUrl) continue;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.hostname) hosts.add(parsed.hostname);
      if (parsed.host) hosts.add(parsed.host);
    } catch {
      // Ignorar URLs inválidas en variables de entorno
    }
  }

  return Array.from(hosts);
}

const localHosts = getLocalNetworkHosts();
const activePort = process.env.PORT || "3000";

const allowedDevOrigins = Array.from(
  new Set([
    ...localHosts,
    "192.168.*.*",
    "100.*.*.*",
    "10.*.*.*",
    "*.local",
    "*.ts.net",
  ])
);

const serverActionAllowedOrigins = Array.from(
  new Set([
    ...localHosts.flatMap((host) =>
      host.includes(":")
        ? [host]
        : [host, `${host}:${activePort}`, `${host}:3000`]
    ),
    "*.local",
    "*.local:3000",
    "*.ts.net",
    "*.ts.net:3000",
    "*.vercel.app",
  ])
);

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins,
  experimental: {
    serverActions: {
      allowedOrigins: serverActionAllowedOrigins,
    },
  },
  images: {
    unoptimized: true,
  },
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
