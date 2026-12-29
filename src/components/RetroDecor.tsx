"use client";

import * as React from "react";
import { WinIcon } from "@/components/WinIcon";

/* ---------------------------------------------------------------------------
   StarTrail — the obligatory Geocities cursor trail. Sparkles follow the
   mouse pointer and fade out. Respects prefers-reduced-motion.
   -------------------------------------------------------------------------- */
export function StarTrail() {
  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const chars = ["✦", "★", "✧", "·", "✶"];
    const colors = ["#ffff00", "#ff00ff", "#00ffff", "#ffffff", "#ff8000"];
    let last = 0;
    let count = 0;

    const onMove = (e: MouseEvent) => {
      const now = performance.now();
      if (now - last < 40 || count > 60) return; // throttle + cap
      last = now;
      count++;

      const star = document.createElement("span");
      star.className = "trail-star";
      star.textContent = chars[Math.floor(Math.random() * chars.length)];
      star.style.color = colors[Math.floor(Math.random() * colors.length)];
      star.style.left = `${e.clientX + (Math.random() * 12 - 6)}px`;
      star.style.top = `${e.clientY + (Math.random() * 12 - 6)}px`;
      star.style.setProperty("--dx", `${Math.random() * 20 - 10}px`);
      document.body.appendChild(star);

      window.setTimeout(() => {
        star.remove();
        count--;
      }, 800);
    };

    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  return null;
}

/* ---------------------------------------------------------------------------
   HitCounter — a proudly fake visitor counter, incrementing forever.
   -------------------------------------------------------------------------- */
export function HitCounter() {
  const [hits, setHits] = React.useState<number | null>(null);

  React.useEffect(() => {
    try {
      const KEY = "budge-it-retro-hits";
      const stored = parseInt(localStorage.getItem(KEY) ?? "133742", 10);
      const next = Number.isNaN(stored) ? 133742 : stored + 1;
      localStorage.setItem(KEY, String(next));
      setHits(next);
    } catch {
      setHits(133742); // private mode: still 133,742 hits, obviously
    }
  }, []);

  const digits = (hits ?? 0).toString().padStart(7, "0").split("");

  return (
    <span className="inline-flex items-center gap-2 align-middle">
      <span className="text-xs font-bold" style={{ fontFamily: "Arial, sans-serif" }}>
        You are visitor number
      </span>
      <span className="hit-counter" aria-label={`${hits ?? 0} visitors`}>
        {digits.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </span>
    </span>
  );
}

/* ---------------------------------------------------------------------------
   WebringLink — dead link, very alive energy.
   -------------------------------------------------------------------------- */
function WebringLink({ label }: { label: string }) {
  return (
    <a
      href="#"
      onClick={(e) => {
        e.preventDefault();
        window.alert("The Budge-it! Webring is under construction!");
      }}
      className="text-[#0000ee] underline hover:text-[#ff0000] hover:bg-[#ffff00] px-0.5"
      style={{ fontFamily: "Arial, sans-serif" }}
    >
      {label}
    </a>
  );
}

/* ---------------------------------------------------------------------------
   RetroFooter — marquee, counter, badges, webring, construction zone,
   and a copyright notice that legally cannot be older than 2003.
   -------------------------------------------------------------------------- */
export function RetroFooter() {
  return (
    <footer
      className="w-full border-t-2 shrink-0"
      style={{
        borderColor: "#ffffff",
        background: "#c0c0c0",
        boxShadow: "inset 0 2px 0 0 #dfdfdf",
      }}
    >
      {/* Scrolling marquee */}
      <div
        className="border-b py-0.5"
        style={{ borderColor: "#808080", background: "#000080" }}
      >
        <div className="marquee">
          <span
            className="marquee-inner text-xs font-bold"
            style={{ color: "#ffff00", fontFamily: "Arial, sans-serif" }}
          >
            ★ WELCOME TO BUDGE-IT!!! ★ The RADICAL way to track your budget!!! ★
            This page is 100% Y2K COMPLIANT ★ Sign my guestbook!!! ★ Best viewed
            in Netscape Navigator 4.0 at 800x600 ★ NO frames were harmed in the
            making of this site ★
          </span>
        </div>
      </div>

      {/* Badge row + counter */}
      <div className="flex flex-wrap items-center justify-center gap-3 px-3 py-2">
        <span
          className="web-badge"
          style={{ background: "linear-gradient(180deg,#000080,#0000cd)", color: "#ffff00" }}
        >
          BEST VIEWED WITH
          <span style={{ color: "#00ffff" }}>NETSCAPE NOW!</span>
        </span>
        <span
          className="web-badge"
          style={{ background: "linear-gradient(180deg,#ff0000,#800000)", color: "#ffffff" }}
        >
          HTML 3.2
          <span style={{ color: "#ffff00" }}>COMPLIANT!</span>
        </span>
        <span
          className="web-badge"
          style={{ background: "linear-gradient(180deg,#008000,#004000)", color: "#ffff00" }}
        >
          GET
          <span style={{ color: "#ffffff" }}>MIDI FILES!</span>
        </span>
        <HitCounter />
      </div>

      {/* Webring + construction */}
      <div
        className="flex flex-wrap items-center justify-center gap-2 px-3 pb-1 text-xs"
        style={{ fontFamily: "Arial, sans-serif" }}
      >
        <WinIcon name="construction" size={16} className="wobble" />
        <span className="font-bold" style={{ color: "#cc0000" }}>
          This page is ALWAYS under construction!
        </span>
        <WinIcon name="construction" size={16} className="wobble" />
      </div>
      <div
        className="flex flex-wrap items-center justify-center gap-2 px-3 pb-2 text-xs"
        style={{ fontFamily: "Arial, sans-serif" }}
      >
        <span className="font-bold">[</span>
        <WebringLink label={"< Prev"} />
        <span className="font-bold text-[#000080]">Budge-it! WebRing</span>
        <WebringLink label={"Next >"} />
        <span className="font-bold">]</span>
        <span className="mx-1" aria-hidden>
          •
        </span>
        <WebringLink label="Sign my guestbook!" />
        <span className="mx-1" aria-hidden>
          •
        </span>
        <WebringLink label="Email the webmaster!" />
      </div>

      {/* Copyright */}
      <div
        className="border-t py-1 text-center text-[10px]"
        style={{ borderColor: "#808080", fontFamily: "Arial, sans-serif" }}
      >
        <span className="blink font-bold" style={{ color: "#cc0000" }}>
          ★
        </span>{" "}
        © 1997–2003 Budge-it! Enterprises. All rights reserved. This site is
        best viewed on a 14&quot; monitor.{" "}
        <span className="blink font-bold" style={{ color: "#cc0000" }}>
          ★
        </span>
      </div>
    </footer>
  );
}