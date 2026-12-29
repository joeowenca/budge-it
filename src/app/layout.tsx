import type { Metadata, Viewport } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import ThemeSync from "@/components/ThemeSync";
import { InlineScript } from "@/components/InlineScript";
import { UpdateFailedToast } from "@/components/UpdateFailedToast";
import { RetroFooter, StarTrail } from "@/components/RetroDecor";

export const metadata: Metadata = {
  title: "Budge-it! ~ The RADICAL Budget Tracker ~",
  description:
    "~*~ A simple budget tracker ~*~ Best viewed in Netscape Navigator 4.0 at 800x600. 100% Y2K compliant!",
  appleWebApp: {
    capable: true,
    // No statusBarStyle: "black-translucent". iOS 26+ deprecated that mode and
    // paints a frosted gradient/scrim (Liquid Glass "scroll pocket") over the
    // top of installed home-screen web apps instead of a transparent status bar.
    // Removing the tag alone is not enough: WebKit also requires a fixed/sticky,
    // full-width, opaque element at the top-centre of the viewport to sample as
    // the status-bar fill colour — see the sticky <nav> in Navbar.tsx. Note the
    // status-bar style is captured when the home-screen icon is added, so users
    // must delete and re-add the icon for this change to take effect.
    title: "Budge-it",
  },
};

export const viewport: Viewport = {
  themeColor: "#000080",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Apply saved (or system) theme before paint to avoid a flash of the wrong theme. */}
        <InlineScript
          html={`(function(){try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}})()`}
        />
        {/* Older iOS Safari only honors the apple- prefixed capable meta. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="h-screen flex flex-col overflow-hidden">
        <Navbar />
        {/* Pushes the logged-in user's DB theme into the browser on login. */}
        <ThemeSync />
        {/* Bottom-left failure toast for every optimistic/mutation flow (all pages). */}
        <UpdateFailedToast />
        <main className="flex-1 min-h-0 overflow-hidden">
            {children}
        </main>
        <RetroFooter />
        <StarTrail />
      </body>
    </html>
  );
}