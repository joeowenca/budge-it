"use client";

import React from "react";
import Link from "next/link";
import SignOutButton from "@/components/SignOutButton";
import Calculator from "@/components/Calculator";
import ThemeToggle from "@/components/ThemeToggle";
import { Calculator as CalculatorIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Navbar() {
  const [calcOpen, setCalcOpen] = React.useState(false);

  return (
    <nav className="border-b bg-background h-16 flex items-center lg:px-8 px-6 justify-between">
      <div className="flex items-center gap-4">
        <Link href="/" className="font-black text-4xl tracking-tight text-primary">
          Budge-it!
        </Link>
        <div className="bg-pill-green-bg/10 dark:bg-success/15 text-pill-green text-xs px-3 py-1 rounded-full">
          Alpha Build
        </div>
      </div>

      <div className="flex items-center gap-4">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Toggle calculator"
          aria-pressed={calcOpen}
          onClick={() => setCalcOpen((v) => !v)}
        >
          <CalculatorIcon className="size-4" />
        </Button>
        <ThemeToggle />
        <SignOutButton />
      </div>
      <Calculator open={calcOpen} onOpenChange={setCalcOpen} />
    </nav>
  );
}
