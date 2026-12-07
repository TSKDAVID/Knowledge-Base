import { listArticles } from "../src/lib/db";
import { reindex } from "../src/lib/articles";

(async () => {
  const all = await listArticles(100000);
  for (const a of all) { process.stdout.write(`Indexing ${a.title}\n`); await reindex(a.id); }
  console.log(`Done (${all.length} articles).`);
  process.exit(0);
})();
