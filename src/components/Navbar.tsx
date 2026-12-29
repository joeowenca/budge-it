"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SignOutButton from "@/components/SignOutButton";
import Calculator from "@/components/Calculator";
import ThemeToggle from "@/components/ThemeToggle";
import { WinIcon } from "@/components/WinIcon";
import { Calculator as CalculatorIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

const MENU_ITEMS = ["File", "Edit", "View", "Insert", "Favorites", "Tools", "Help"];

export default function Navbar() {
  const [calcOpen, setCalcOpen] = React.useState(false);
  const pathname = usePathname();
  const isAuthPage = pathname === "/sign-in" || pathname === "/sign-up";

  // Auth pages have no header at all — just the theme toggle pinned top-right.
  if (isAuthPage) {
    return (
      <>
        {/* Invisible qualifying box for iOS 26+ Liquid Glass edge sampling:
            WebKit only hides the status-bar scroll-pocket blur when a fixed,
            full-width, opaque box sits at the top-centre of the viewport. Same
            colour as the page background, so visually a no-op. */}
        <div aria-hidden className="fixed inset-x-0 top-0 z-40 h-4 bg-background" />
        <div className="fixed top-4 right-4 z-50">
          <ThemeToggle />
        </div>
      </>
    );
  }

  return (
    // sticky + full-width + opaque is deliberate: iOS 26+ WebKit only hides the
    // Liquid Glass scroll-pocket blur over the status bar when it can sample a
    // fixed/sticky, full-width, opaque box at the top-centre of the viewport
    // (WebKit bug 317153 / rexdotsh/ios-pwa-top-blur). A static header never
    // qualifies, so the frosted blue band stays. Do not add backdrop-filter here.
    <nav className="sticky top-0 z-40 w-full shrink-0">
      {/* ── Win95 title bar ─────────────────────────────────────────────── */}
      <div className="win-titlebar flex items-center gap-2 h-8 px-2">
        <WinIcon name="floppy" size={16} />
        <Link
          href="/"
          className="text-sm sm:text-base font-bold text-white whitespace-nowrap overflow-hidden text-ellipsis"
          style={{ textShadow: "1px 1px 0 #000" }}
        >
          Budge-it! - [Budget Manager]
        </Link>
        <div className="ml-auto flex items-center gap-0.5">
          <button type="button" className="win-ctrl" aria-hidden tabIndex={-1}>
            _
          </button>
          <button type="button" className="win-ctrl" aria-hidden tabIndex={-1}>
            □
          </button>
          <button
            type="button"
            className="win-ctrl"
            aria-label="Close (does nothing, as is tradition)"
            onClick={() =>
              window.alert(
                "It is now safe to close Budge-it!.\n\n(Just kidding. You can't close Windows 95 from inside Windows 95.)"
              )
            }
          >
            ✕
          </button>
        </div>
      </div>

      {/* ── Menu bar + app controls ─────────────────────────────────────── */}
      <div
        className="flex items-center gap-0.5 h-9 px-1 text-sm"
        style={{
          background: "var(--card)",
          borderBottom: "2px solid var(--bevel-mid-dark)",
          boxShadow: "inset 0 1px 0 0 var(--bevel-light)",
          color: "var(--card-foreground)",
        }}
      >
        {MENU_ITEMS.map((item) => (
          <span key={item} className="menu-item hidden sm:inline-block">
            <span className="underline">{item[0]}</span>
            {item.slice(1)}
          </span>
        ))}
        <span className="menu-item sm:hidden">
          <span className="underline">F</span>ile
        </span>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <span className="blink text-xs font-bold text-[#cc0000] whitespace-nowrap hidden sm:inline">
            ★ Alpha Build ★
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Toggle calculator"
            aria-pressed={calcOpen}
            onClick={() => setCalcOpen((v) => !v)}
            className="bg-muted"
          >
            <CalculatorIcon className="size-4" />
          </Button>
          <ThemeToggle />
          <SignOutButton />
        </div>
      </div>
      <Calculator open={calcOpen} onOpenChange={setCalcOpen} />
    </nav>
  );
}