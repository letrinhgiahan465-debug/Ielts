import type { Metadata, Viewport } from "next";
import { Noto_Sans, Nunito, Nunito_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { themeInitScript } from "@/components/theme/theme";
import { Providers } from "./providers";
import "./globals.css";

const nunito = Nunito({ subsets: ["latin", "latin-ext", "vietnamese"], weight: ["600", "700", "800", "900"], variable: "--font-nunito" });
const nunitoSans = Nunito_Sans({ subsets: ["latin", "latin-ext", "vietnamese"], variable: "--font-nunito-sans" });
// IPA symbols (ə ʃ θ ŋ ˈ ː) live in the latin-ext range of Noto Sans.
const notoSans = Noto_Sans({ subsets: ["latin", "latin-ext", "vietnamese"], weight: ["400", "600", "700"], variable: "--font-noto" });

export const metadata: Metadata = {
  title: { default: "Shino IELTS", template: "%s · Shino IELTS" },
  description: "Practise all four IELTS Academic skills with original tests, instant Listening and Reading scores, AI feedback on Writing and Speaking, and an IPA pronunciation course.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8fc" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1a26" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${nunito.variable} ${nunitoSans.variable} ${notoSans.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
