import { SHOPIFY_CATEGORIES, listCategories } from "@/lib/db";
import Editor from "@/components/Editor";

export const dynamic = "force-dynamic";

export default async function NewArticle() {
  return <Editor categories={[...new Set([...SHOPIFY_CATEGORIES, ...(await listCategories())])]} />;
}
