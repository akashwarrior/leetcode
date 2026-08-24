import { brandName } from "@/lib/brand";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cn } from "cn";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const sans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BASE_URL ?? "http://localhost:3000"),
  title: {
    default: `${brandName} — Coding interview practice`,
    template: `%s · ${brandName}`,
  },
  description:
    "A competitive programming platform with a sandboxed judge, rated contests, and progress tracking. Solve algorithms in C++, Python, and JavaScript.",
  openGraph: {
    type: "website",
    siteName: brandName,
    title: `${brandName} — Coding interview practice`,
    description:
      "A competitive programming platform with a sandboxed judge, rated contests, and progress tracking.",
  },
  twitter: {
    card: "summary",
    title: `${brandName} — Coding interview practice`,
    description:
      "A competitive programming platform with a sandboxed judge, rated contests, and progress tracking.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn("font-sans antialiased", sans.variable, mono.variable)}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster position="bottom-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
