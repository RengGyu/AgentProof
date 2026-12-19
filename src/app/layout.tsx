import type { Metadata } from "next";
import "./globals.css";
import "./reading-workspace.css";
import { DocumentLanguage } from "@/components/AppLanguageText";

export const metadata: Metadata = {
  title: "DiffEvidence",
  description: "Evidence-based verification reports for AI-generated pull requests"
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
