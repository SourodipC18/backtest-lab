import type { Metadata } from "next";
import "./globals.css";
import { ThemeSync } from "@/components/layout/ThemeSync";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata: Metadata = {
  title: "BacktestLab — Quantitative Research Workstation",
  description:
    "Design systematic trading strategies, evaluate historical performance, analyze risk and stress-test investment hypotheses in a professional quantitative research workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <ThemeSync />
        <TooltipProvider delayDuration={250}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
