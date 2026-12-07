import Link from "next/link";
export default function NotFound() {
  return <div className="container narrow"><h1>Not found</h1><p><Link href="/">Back to search</Link></p></div>;
}
