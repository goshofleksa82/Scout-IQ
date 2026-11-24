import type { Metadata } from "next";
import "./globals.css";
import "./clubs.css";
import { Shell } from "../components/shell";
import { AuthProvider } from "../components/auth";
import { env } from "cloudflare:workers";
import { MotionProvider } from "../components/motion";

export const metadata: Metadata = {
  title: "ScoutIQ — The scouting workspace",
  description:
    "Player and club intelligence, transparent football analytics and professional scouting workflows.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <MotionProvider>
          <AuthProvider>
            <Shell
              datasetLabel={env.SCOUTIQ_DATASET_LABEL}
              apiConnected={!!env.SCOUTIQ_API_ORIGIN}
            >
              {children}
            </Shell>
          </AuthProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
