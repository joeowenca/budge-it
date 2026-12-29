/* ---------------------------------------------------------------------------
   WinIcon — old Windows desktop icons (from oldwindowsicons.tumblr.com) that
   stand in for modern colour emojis. Artwork lives in /public/icons.
   -------------------------------------------------------------------------- */

export type WinIconName =
  | "floppy"
  | "lock"
  | "calendar"
  | "chart"
  | "money"
  | "construction";

interface WinIconProps {
  name: WinIconName;
  /** Pixel size of the square icon. 16 is the classic Win95 icon size. */
  size?: number;
  className?: string;
}

export function WinIcon({ name, size = 16, className }: WinIconProps) {
  return (
    <span
      aria-hidden
      className={className ? `win-icon ${className}` : "win-icon"}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(/icons/${name}.png)`,
      }}
    />
  );
}