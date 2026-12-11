import type { Metadata } from "next";
import { AuthProvider, TopBar } from "@/components/AuthProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Knowledge Center",
  description: "Shopify development and store setup playbooks",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <TopBar />
          <main>{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
