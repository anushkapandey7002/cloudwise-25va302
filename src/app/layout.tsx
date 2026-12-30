import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import Navbar from "@/components/Navbar";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "CloudWise — ABES Cloud Service-Model & Cost Advisor",
  description:
    "Recommend IaaS, PaaS, or SaaS and deployment models, compare monthly ABES Cloud costs, and simulate 24-hour elastic scaling.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body>
        <div className="page-shell">
          <Navbar />
          <main className="main-container">{children}</main>
          <footer className="footer">
            <div className="footer-inner">
              <span>
                <strong>CloudWise</strong> · Anushka Pandey (<span className="mono">2500320100264</span>, CSE 1) · 25VA302 Problem 2
              </span>
              <span>
                Simulated ABES Cloud pricing only — no real cloud charges incurred.
              </span>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
