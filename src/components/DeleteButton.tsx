"use client";
import { useRouter } from "next/navigation";
import { deleteArticle } from "@/lib/storage";

export default function DeleteButton({ id }: { id: number }) {
  const router = useRouter();
  return (
    <button
      className="btn danger"
      onClick={() => {
        if (!confirm("Delete this article permanently?")) return;
        deleteArticle(id);
        router.push("/");
      }}
    >
      Delete
    </button>
  );
}
