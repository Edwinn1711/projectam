import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { cookies } from "next/headers";
import { Toaster } from "@/components/ui/sonner";
import { THEME_COOKIE } from "@/lib/preferences";
import "./globals.css";

const outfit = Outfit({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Projectam", template: "%s | Projectam" },
  description: "Plan projects, assign tasks, and follow the work from To Do to Done.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const isDark = (await cookies()).get(THEME_COOKIE)?.value === "dark";
  return (
    <html lang="en" className={`${outfit.variable} antialiased ${isDark ? "dark" : ""}`}>
      <body className="min-h-dvh">
        {children}
        <Toaster position="bottom-center" />
      </body>
    </html>
  );
}
