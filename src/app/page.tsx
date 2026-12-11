import { RequireAuth } from "@/components/AuthProvider";
import SearchBox from "@/components/SearchBox";

export default function Home() {
  return (
    <RequireAuth>
      <div className="container">
        <section className="hero">
          <h1>What are you trying to solve?</h1>
          <p>Describe the client request or setup problem in your own words, like “client wants a different font on product pages”.</p>
        </section>
        <SearchBox />
      </div>
    </RequireAuth>
  );
}
