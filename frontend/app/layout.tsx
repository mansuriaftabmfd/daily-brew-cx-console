import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Daily Brew CX Console",
  description:
    "Internal customer-support SaaS workspace for Daily Brew CX operations and Brew Buddy AI.",
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ConsoleShell>{children}</ConsoleShell>
      </body>
    </html>
  );
}
