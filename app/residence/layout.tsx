import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import "./residence.css";

const interTight = Inter_Tight({ subsets: ["latin"], variable: "--font-r-display", display: "swap" });

export const metadata: Metadata = {
  title: "Residence preview",
  description: "Work orders for private homes, by Precision Handy Repairs.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/residence" },
  openGraph: null,
};

export const viewport: Viewport = { themeColor: "#FAF6EC" };

export default function ResidenceLayout({ children }: { children: React.ReactNode }) {
  return <div className={`residence ${interTight.variable}`}>{children}</div>;
}
