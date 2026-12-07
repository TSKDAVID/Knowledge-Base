"use client";
import { useRouter } from "next/navigation";

export default function DeleteButton({ id }: { id: number }) {
  const router = useRouter();
  return (
    <button className="btn danger" onClick={async () => {
      if (!confirm("Delete this article permanently?")) return;
      await fetch(`/api/articles/${id}`, { method: "DELETE" });
      router.push("/"); router.refresh();
    }}>Delete</button>
  );
}
