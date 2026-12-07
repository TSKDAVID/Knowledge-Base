import path from "node:path";

const nextConfig = {
  outputFileTracingRoot: path.resolve("."),
  serverExternalPackages: ["better-sqlite3", "@huggingface/transformers", "onnxruntime-node", "sharp"],
};
export default nextConfig;
