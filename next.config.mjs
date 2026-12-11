import path from "node:path";

const nextConfig = {
  outputFileTracingRoot: path.resolve("."),
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node", "sharp"],
};
export default nextConfig;
