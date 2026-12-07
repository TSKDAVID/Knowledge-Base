import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = { title: "Knowledge Center", description: "Shopify development and store setup playbooks" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link href="/" className="brand"><span className="logo">KC</span> Knowledge Center</Link>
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
