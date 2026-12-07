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

## Cloud database (shared between devices and people)
By default data is stored locally in `data/`. To store everything in the cloud instead, use any Postgres (Supabase free tier works well):
1. Create a project at supabase.com. In Project Settings > Database copy the **Session pooler** connection string (URI) and put your password in it.
2. `cp .env.example .env.local` and paste it as `DATABASE_URL=...`
3. `npm run migrate-to-cloud` (optional, copies your existing local articles and images up)
4. Start the app as usual. Tables are created automatically. Articles, search index and images now live in the cloud; the AI model still runs on the machine running the app.
