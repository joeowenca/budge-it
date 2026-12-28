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
      <h1 className={`font-black tracking-tight text-primary leading-none ${className}`}>
        Budge-it!
      </h1>
      {/* Company motto / tagline */}
      <p className="absolute left-10 text-warning rotate-358 text-center font-bold italic animate-motto-pulse text-xs sm:text-lg">
        {motto ?? "\u00A0"}
      </p>
    </div>
  )
}
