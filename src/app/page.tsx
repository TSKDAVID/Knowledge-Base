import { SHOPIFY_CATEGORIES, listCategories, listArticles } from "@/lib/db";
import SearchBox from "@/components/SearchBox";

export const dynamic = "force-dynamic";

export default async function Home() {
  const recent = (await listArticles(8)).map((a) => ({
    slug: a.slug, title: a.title, summary: a.summary, category: a.category, tags: a.tags, updated_at: a.updated_at, snippet: a.summary, score: 0,
  }));
  return (
    <div className="container">
      <section className="hero">
        <h1>What are you trying to solve?</h1>
        <p>Describe the client request or setup problem in your own words, like “client wants a different font on product pages”.</p>
      </section>
      <SearchBox categories={[...new Set([...SHOPIFY_CATEGORIES, ...(await listCategories())])]} recent={recent} />
    </div>
  );
}
