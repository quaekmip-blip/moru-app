import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Moru — Explore Morang",
  description: "A mobile-first travel companion for Morang, Nepal.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
