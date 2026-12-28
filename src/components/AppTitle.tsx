"use client"

import * as React from "react"
import { randomMotto } from "@/lib/mottos"

export default function AppTitle({ className = "" }: { className?: string }) {
  // Random motto is picked client-side only (avoids SSR hydration mismatch)
  const [motto, setMotto] = React.useState<string | null>(null)

  React.useEffect(() => {
    setMotto(randomMotto())
  }, [])

  return (
    <div className="relative">
      <div className="flex items-start justify-center gap-2">
        <h1 className={`font-black tracking-tight text-primary leading-none ${className}`}>
          Budge-it!
        </h1>
        <div className="absolute left-0 -top-6 bg-pill-green-bg/10 dark:bg-success/15 text-pill-green text-xs px-2 sm:px-3 py-1 rounded-full whitespace-nowrap">
          Alpha Build
        </div>
      </div>
      {/* Company motto / tagline */}
      <p className="text-warning rotate-355 text-center font-bold italic animate-motto-pulse text-xs sm:text-lg">
        {motto ?? "\u00A0"}
      </p>
    </div>
  )
}
