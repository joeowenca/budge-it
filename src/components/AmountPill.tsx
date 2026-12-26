export type AmountPillColorTypes = "blue" | "green" | "red" | "yellow" | "gray" | undefined;

interface AmountPillProps {
    amount: string,
    color: AmountPillColorTypes,
    className?: string
}

export function AmountPill({ amount, color, className }: AmountPillProps) {
    // Colours are defined as CSS variables in globals.css: --pill-x-text
    // (text colour) and --pill-x-bg (background base), per mode.
    // The bg utilities get an opacity modifier for the tint.
    const colors: Record<string, string> = {
        blue: "text-pill-blue bg-pill-blue-bg/10 dark:bg-pill-blue-bg/15",
        green: "text-pill-green bg-pill-green-bg/10 dark:bg-pill-green-bg/15",
        red: "text-pill-red bg-pill-red-bg/10 dark:bg-pill-red-bg/15",
        yellow: "text-pill-yellow bg-pill-yellow-bg/15 dark:bg-pill-yellow-bg/20",
        gray: "text-pill-gray bg-pill-gray-bg/10 dark:bg-pill-gray-bg/15"
    };

    const colorClasses = color && colors[color] ? colors[color] : colors.gray;

    return (
        <span className={`font-medium text-sm tracking-wider px-2.5 py-1 ${colorClasses} rounded-full ${className}`}>
            {amount}
        </span>
    );
}