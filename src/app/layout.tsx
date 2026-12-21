import type { Metadata } from "next";
import { AuthProvider, TopBar } from "@/components/AuthProvider";
import { MODE_BOOT_SCRIPT, ModeProvider } from "@/components/ModeProvider";
import { THEME_BOOT_SCRIPT, ThemeProvider } from "@/components/ThemeProvider";
import { SizeBoot } from "@/components/SizeControls";
import { SUPABASE_URL } from "@/lib/supabase";
import "./globals.css";

export const metadata: Metadata = {
  title: "Knowledge Center",
  description: "Client work playbooks, developer guides and code snippets",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="client" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href={SUPABASE_URL} crossOrigin="" />
        <script dangerouslySetInnerHTML={{ __html: MODE_BOOT_SCRIPT + THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>
          <SizeBoot />
          <AuthProvider>
            <ModeProvider>
              <TopBar />
              <main>{children}</main>
            </ModeProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
