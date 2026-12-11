"use client";
import { useRouter } from "next/navigation";
import { deleteArticle } from "@/lib/storage";

export default function DeleteButton({ id }: { id: number }) {
  const router = useRouter();
  return (
    <button
      className="btn danger"
      onClick={async () => {
        if (!confirm("Delete this article permanently?")) return;
        try {
          await deleteArticle(id);
          router.push("/");
        } catch (err) {
          alert(err instanceof Error ? err.message : "Delete failed");
        }
      }}
    >
      Delete
    </button>
  );
}
