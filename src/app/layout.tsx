/**
 * fonts, page title and base html for the whole app
 */

import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const unbounded = localFont({
  variable: "--font-unbounded",
  src: [
    { path: "../fonts/Unbounded-SemiBold.ttf", weight: "600" },
    { path: "../fonts/Unbounded-Bold.ttf", weight: "700" },
  ],
});
const workSans = localFont({
  variable: "--font-work",
  src: [
    { path: "../fonts/WorkSans-Regular.ttf", weight: "400" },
    { path: "../fonts/WorkSans-Medium.ttf", weight: "500" },
    { path: "../fonts/WorkSans-SemiBold.ttf", weight: "600" },
  ],
});
const spaceMono = localFont({ variable: "--font-space", src: "../fonts/SpaceMono-Regular.ttf" });

export const metadata: Metadata = {
  title: { default: "nth prints", template: "%s · nth prints" },
  description:
    "3D printed keychains, frames, desk upgrades and custom pieces, made layer by layer.",
};

/**
 * root layout, adds the brand fonts to every page
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${unbounded.variable} ${workSans.variable} ${spaceMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
