/** @type {import('next').NextConfig} */
const nextConfig = {
  // Tell Next.js not to bundle these server-only packages —
  // they are required as-is from node_modules at runtime.
  experimental: {
    serverComponentsExternalPackages: [
      "firebase-admin",
      "pdf-parse",
    ],
  },

  // Silence the known pdf-parse warning about a missing test fixture
  webpack(config, { isServer }) {
    if (isServer) {
      // pdf-parse tries to require a test PDF at module load; ignore it
      config.externals = [
        ...(Array.isArray(config.externals) ? config.externals : [config.externals]),
        "pdf-parse",
      ];
    }
    return config;
  },
};

module.exports = nextConfig;
