"use client";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/AuthProvider";
import { SHOPIFY_CATEGORIES, listCategories } from "@/lib/storage";
import Editor from "@/components/Editor";

export default function NewArticle() {
  const [categories, setCategories] = useState<string[]>(SHOPIFY_CATEGORIES);
  useEffect(() => {
    void listCategories().then(setCategories).catch(() => {});
  }, []);
  return (
    <RequireAuth>
      <Editor categories={categories} />
    </RequireAuth>
  );
}
