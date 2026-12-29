"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SignOutButton from "@/components/SignOutButton";
import Calculator from "@/components/Calculator";
import ThemeToggle from "@/components/ThemeToggle";
import { Calculator as CalculatorIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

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
    <nav className="sticky top-0 z-40 w-full border-b bg-background h-16 flex items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        {!isAuthPage && (
          <Link href="/" className="font-black text-2xl sm:text-4xl tracking-tight text-primary whitespace-nowrap">
            Budge-it!
          </Link>
        )}
        <div className="bg-pill-green-bg/10 dark:bg-success/15 text-pill-green text-xs px-2 sm:px-3 py-1 rounded-full whitespace-nowrap">
          Alpha Build
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
        {!isAuthPage && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Toggle calculator"
            aria-pressed={calcOpen}
            onClick={() => setCalcOpen((v) => !v)}
            className="rounded-full border-0 bg-muted hover:bg-primary hover:text-primary-foreground dark:hover:bg-primary"
          >
            <CalculatorIcon className="size-4" />
          </Button>
        )}
        <ThemeToggle />
        {!isAuthPage && <SignOutButton />}
      </div>
      <Calculator open={calcOpen} onOpenChange={setCalcOpen} />
    </nav>
  );
}
