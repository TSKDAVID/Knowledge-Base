"use client";
import { useEffect, useState } from "react";
import { SHOPIFY_CATEGORIES, listCategories } from "@/lib/storage";
import Editor from "@/components/Editor";

export default function NewArticle() {
  const [categories, setCategories] = useState<string[]>(SHOPIFY_CATEGORIES);
  useEffect(() => {
    setCategories(listCategories());
  }, []);
  return <Editor categories={categories} />;
}
