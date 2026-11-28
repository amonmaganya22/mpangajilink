import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MpangajiLink | Usimamizi wa nyumba",
  description:
    "Dashibodi ya kusimamia nyumba za kupangisha, wapangaji na malipo Tanzania.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="sw">
      <body>{children}</body>
    </html>
  );
}
