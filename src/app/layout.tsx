import type { Metadata } from "next";
import "./globals.css";
import "./reading-workspace.css";
import { DocumentLanguage } from "@/components/AppLanguageText";
import { SITE_ORIGIN } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: "DiffEvidence",
  description: "Understand a pull request’s purpose and key changes in a concise report with code references, related tests and GitHub CI results.",
  // Link previews cannot follow the reader's language, so the shared text carries both.
  openGraph: {
    type: "website",
    siteName: "DiffEvidence",
    title: "DiffEvidence",
    description: "PR의 목적과 핵심 변경을 한눈에. Understand a pull request’s purpose and key changes."
  },
  twitter: { card: "summary_large_image" }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body><DocumentLanguage />{children}</body>
    </html>
  );
}
