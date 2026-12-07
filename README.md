# Knowledge Center

Playbooks for Shopify development and store-setup work done for clients (Upwork): write how-to/SOP articles and find them again with semantic search.

## Run
```
npm install
./start.sh         # Mac/Linux (Windows: double-click start.bat), then open http://localhost:3000
npm run dev        # development mode
```
- Rich editor (headings, lists, checklists, tables, links, images via paste/drop, callouts, code).
- Search uses a local embedding model (`bge-base-en-v1.5`, downloaded on first use, no API key) blended with keyword matching.
- Data lives in `data/` (SQLite + uploaded images; git-ignored). Back it up. `npm run reindex` rebuilds embeddings.
