import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { t } from "@/lib/i18n";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: t.app.title,
  description: t.app.description,
};

type RootLayoutProps = {
  children: React.ReactNode;
};

// Next.js requires default export for layout files (App Router convention)
export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="nl" className={inter.variable}>
      <body>
        {children}
        <Toaster richColors closeButton />
      </body>
    </html>
  );
}
