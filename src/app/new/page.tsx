"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { RequireAuth } from "@/components/AuthProvider";
import { useMode } from "@/components/ModeProvider";
import { categoriesFor, listCategories, type Kind, type Section } from "@/lib/storage";
import Editor from "@/components/Editor";

function NewContent() {
  const params = useSearchParams();
  const section: Section = params.get("section") === "dev" ? "dev" : "client";
  const kind: Kind = section === "dev" && params.get("kind") === "snippet" ? "snippet" : "guide";
  const { showFor } = useMode();
  const [categories, setCategories] = useState<string[]>(categoriesFor(section));
  useEffect(() => {
    showFor(section, kind);
    void listCategories(section).then(setCategories).catch(() => {});
  }, [section, kind, showFor]);
  return <Editor key={`${section}-${kind}`} categories={categories} section={section} kind={kind} />;
}

export default function NewArticle() {
  return (
    <RequireAuth>
      <Suspense fallback={<div className="container narrow"><p className="empty">Loading…</p></div>}>
        <NewContent />
      </Suspense>
    </RequireAuth>
  );
}
