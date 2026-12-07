# Knowledge Center

Internal knowledge base: write how-to/SOP articles and find them again with semantic search.

## Run
```
npm install
npm run dev        # http://localhost:3000
```
- Rich editor (headings, lists, checklists, tables, links, images via paste/drop, callouts, code).
- Search uses a local embedding model (`bge-base-en-v1.5`, downloaded on first use, no API key) blended with keyword matching.
- Data lives in `data/` (SQLite + uploaded images; git-ignored). Back it up. `npm run reindex` rebuilds embeddings.
