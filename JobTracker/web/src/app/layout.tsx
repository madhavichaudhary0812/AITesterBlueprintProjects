import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const head = Cormorant_Garamond({ variable: "--font-head", subsets: ["latin"], weight: ["600", "700"] });
const body = Manrope({ variable: "--font-body", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "Job Tracker By Madhavi",
  description: "Track every job application end to end, with follow-up reminders and insights.",
  applicationName: "Job Tracker By Madhavi",
  appleWebApp: { capable: true, title: "Job Tracker", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#683B2B",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${head.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
