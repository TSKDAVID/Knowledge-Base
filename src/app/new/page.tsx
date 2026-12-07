import { listCategories } from "@/lib/db";
import Editor from "@/components/Editor";

export const dynamic = "force-dynamic";

export default function NewArticle() {
  return <Editor categories={listCategories()} />;
}
