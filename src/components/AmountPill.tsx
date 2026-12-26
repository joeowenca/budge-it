export type AmountPillColorTypes = "blue" | "green" | "red" | "yellow" | "gray" | undefined;

interface AmountPillProps {
    amount: string,
    color: AmountPillColorTypes,
    className?: string
}

export function AmountPill({ amount, color, className }: AmountPillProps) {
    const colors: Record<string, string> = {
        blue: "text-pill-blue bg-pill-blue/10 dark:bg-pill-blue/15",
        green: "text-green-700 bg-green-500/10 dark:text-green-400 dark:bg-green-500/15",
        red: "text-red-600 bg-red-500/10 dark:text-red-400 dark:bg-red-500/15",
        yellow: "text-yellow-800 bg-yellow-500/15 dark:text-yellow-300 dark:bg-yellow-500/20",
        gray: "text-gray-800 bg-gray-600/10 dark:text-gray-300 dark:bg-gray-500/15"
    };

    const colorClasses = color && colors[color] ? colors[color] : colors.gray;

    return (
        <span className={`font-medium text-sm tracking-wider px-2.5 py-1 ${colorClasses} rounded-full ${className}`}>
            {amount}
        </span>
    );
}