/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: [
      "pdf-parse",
      "@xenova/transformers",
      "@huggingface/transformers",
      "chromadb",
      "onnxruntime-node",
      "firebase-admin",
    ],
  },
};

module.exports = nextConfig;
