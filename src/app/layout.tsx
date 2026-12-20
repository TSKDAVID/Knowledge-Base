import type { Metadata } from "next";
import { AuthProvider, TopBar } from "@/components/AuthProvider";
import { MODE_BOOT_SCRIPT, ModeProvider } from "@/components/ModeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Knowledge Center",
  description: "Client work playbooks, developer guides and code snippets",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="client" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: MODE_BOOT_SCRIPT }} />
      </head>
      <body>
        <AuthProvider>
          <ModeProvider>
            <TopBar />
            <main>{children}</main>
          </ModeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
