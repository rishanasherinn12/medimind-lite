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
};

module.exports = nextConfig;
