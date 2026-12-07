import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";
import "./globals.css";

export const metadata: Metadata = { title: "Knowledge Center", description: "Shopify development and store setup playbooks" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link href="/" className="brand" title="Back to search"><Logo /><span>Knowledge Center<small>Shopify playbooks</small></span></Link>
          <nav>
            <Link href="/">Search</Link>
            <Link href="/new" className="btn primary">+ New article</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
