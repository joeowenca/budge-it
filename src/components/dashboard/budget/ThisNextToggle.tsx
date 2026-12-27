"use client";

import { cn } from "@/lib/utils";

export type ThisNextView = "this" | "next";

interface ThisNextToggleProps {
  value: ThisNextView;
  onChange: (value: ThisNextView) => void;
  className?: string;
}

const OPTIONS: { value: ThisNextView; label: string }[] = [
  { value: "this", label: "This" },
  { value: "next", label: "Next" },
];

/**
 * Small right-aligned "This | Next" segmented control used next to the
 * "Period" and "Month" headings to preview the next period / next month.
 */
export function ThisNextToggle({ value, onChange, className }: ThisNextToggleProps) {
  return (
    <div className={cn("flex items-center gap-0.5 rounded-full bg-muted p-0.5", className)}>
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-semibold tracking-wide transition-colors cursor-pointer",
            value === option.value
              ? "bg-card text-action-blue shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
