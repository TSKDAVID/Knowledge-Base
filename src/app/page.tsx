import { listCategories, listArticles } from "@/lib/db";
import SearchBox from "@/components/SearchBox";

export const dynamic = "force-dynamic";

export default function Home() {
  const recent = listArticles(8).map((a) => ({
    slug: a.slug, title: a.title, summary: a.summary, category: a.category, tags: a.tags, updated_at: a.updated_at, snippet: a.summary, score: 0,
  }));
  return (
    <div className="container">
      <section className="hero">
        <h1>What are you trying to solve?</h1>
        <p>Describe the issue in your own words. Search understands meaning, not just exact wording.</p>
      </section>
      <SearchBox categories={listCategories()} recent={recent} />
    </div>
  );
}
