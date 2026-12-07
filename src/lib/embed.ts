import type { FeatureExtractionPipeline } from "@huggingface/transformers";

// Quality-first local embedding model (no API key, runs on this machine).
const MODEL = process.env.KC_EMBED_MODEL || "Xenova/bge-base-en-v1.5";
const QUERY_PREFIX = "Represent this sentence for searching relevant passages: ";

const g = globalThis as unknown as { __kcPipe?: Promise<FeatureExtractionPipeline> };

function pipe() {
  if (!g.__kcPipe) {
    g.__kcPipe = import("@huggingface/transformers").then(
      (m) => m.pipeline("feature-extraction", MODEL, { dtype: "fp32" }) as Promise<FeatureExtractionPipeline>,
    );
  }
  return g.__kcPipe;
}

async function embed(texts: string[]): Promise<Float32Array[]> {
  const p = await pipe();
  const out: Float32Array[] = [];
  for (const t of texts) {
    const r = await p(t, { pooling: "cls", normalize: true });
    out.push(Float32Array.from(r.data as Float32Array));
  }
  return out;
}

export const embedDocuments = (texts: string[]) => embed(texts);
export const embedQuery = async (q: string) => (await embed([QUERY_PREFIX + q]))[0];

export const toBlob = (v: Float32Array) => Buffer.from(v.buffer, v.byteOffset, v.byteLength);
export const fromBlob = (b: Buffer) =>
  new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
export const dot = (a: Float32Array, b: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
