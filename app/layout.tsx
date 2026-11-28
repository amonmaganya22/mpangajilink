import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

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
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
