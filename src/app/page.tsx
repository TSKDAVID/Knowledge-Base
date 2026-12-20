"use client";
import { RequireAuth } from "@/components/AuthProvider";
import { useMode } from "@/components/ModeProvider";
import SearchBox from "@/components/SearchBox";

export default function Home() {
  const { mode, sub } = useMode();
  const hero =
    mode === "all"
      ? ["Search everything", "Client playbooks, dev guides and code snippets in one place."]
      : mode === "client"
        ? ["What are you trying to solve?", "Describe the client request or setup problem in your own words, like “client wants a different font on product pages”."]
      : sub === "snippets"
        ? ["Find the code you need", "Search your snippets, then copy straight from the result."]
        : ["Fix it, set it up, ship it", "Bug fixes, errors, setups and developer how-tos."];
  return (
    <RequireAuth>
      <div className="container">
        <section className="hero">
          <h1>{hero[0]}</h1>
          <p>{hero[1]}</p>
        </section>
        <SearchBox />
      </div>
    </RequireAuth>
  );
}
