"use client";

// React warns in development when rendering produces <script> tags, because
// scripts inside components are never executed on the client. The documented
// workaround: render type="text/javascript" on the server (so the script runs
// while the HTML is parsed) and type="text/plain" on the client (so React
// ignores it), with suppressHydrationWarning absorbing the mismatch.
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}