import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Strict mode for catching subtle bugs early
  reactStrictMode: true,

  // Standalone output: bundles the app + node_modules into .next/standalone/
  // so the production Docker image only needs to copy that directory.
  // Required for the production Dockerfile (see apps/web/Dockerfile).
  // Compatible with the @templates webpack alias below.
  output: "standalone",

  // Tell Next.js the monorepo root so it traces files correctly across
  // packages. Required when running in a pnpm monorepo with standalone output.
  // Silences the "multiple lockfiles" warning in the build output.
  outputFileTracingRoot: path.resolve(__dirname, "../../"),

  // Allow Next.js to resolve and bundle templates outside apps/web/.
  // The templates/ directory lives at the monorepo root; the @templates alias
  // maps to it so `import ... from "@templates/email-triage/..."` works at
  // both typecheck time (tsconfig paths) and webpack bundle time.
  webpack(config) {
    const resolveAlias = config.resolve.alias as Record<string, string>;
    resolveAlias["@templates"] = path.resolve(__dirname, "../../templates");
    return config;
  },

  // Security headers
  headers() {
    return Promise.resolve([
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ]);
  },
};

export default nextConfig;
