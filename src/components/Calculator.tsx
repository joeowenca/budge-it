"use client";

import * as React from "react";
import { Check, Copy, Delete } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Operator = "+" | "-" | "*" | "/";

type Action =
  | { type: "digit"; digit: string }
  | { type: "dot" }
  | { type: "operator"; op: Operator }
  | { type: "equals" }
  | { type: "backspace" }
  | { type: "toggle-sign" }
  | { type: "percent" }
  | { type: "clear" };

interface CalcState {
  display: string;
  accumulator: number | null;
  pendingOp: Operator | null;
  overwrite: boolean;
}

const ERROR = "Error";

const initialState: CalcState = {
  display: "0",
  accumulator: null,
  pendingOp: null,
  overwrite: true,
};

const opSymbol: Record<Operator, string> = {
  "+": "+",
  "-": "−",
  "*": "×",
  "/": "÷",
};

function apply(a: number, b: number, op: Operator): number {
  switch (op) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "*":
      return a * b;
    case "/":
      return a / b;
  }
}

function toDisplayString(n: number): string {
  if (!Number.isFinite(n)) return ERROR;
  // Trim floating-point noise (e.g. 0.1 + 0.2) to 12 significant digits.
  return String(parseFloat(n.toPrecision(12)));
}

function calcReducer(state: CalcState, action: Action): CalcState {
  // Recover from an error by treating the display as "0".
  if (state.display === ERROR && action.type !== "clear") {
    state = { ...state, display: "0", accumulator: null, pendingOp: null, overwrite: true };
  }

  switch (action.type) {
    case "digit": {
      if (state.overwrite || state.display === "0") {
        return { ...state, display: action.digit, overwrite: false };
      }
      if (state.display.replace(/[.-]/g, "").length >= 12) return state;
      return { ...state, display: state.display + action.digit };
    }
    case "dot": {
      if (state.overwrite) return { ...state, display: "0.", overwrite: false };
      if (state.display.includes(".")) return state;
      return { ...state, display: state.display + "." };
    }
    case "operator": {
      const current = parseFloat(state.display);
      if (state.pendingOp !== null && !state.overwrite) {
        const result = apply(state.accumulator as number, current, state.pendingOp);
        if (!Number.isFinite(result)) return { ...initialState, display: ERROR };
        return {
          display: toDisplayString(result),
          accumulator: result,
          pendingOp: action.op,
          overwrite: true,
        };
      }
      return { ...state, accumulator: current, pendingOp: action.op, overwrite: true };
    }
    case "equals": {
      if (state.pendingOp === null || state.accumulator === null) return state;
      const current = parseFloat(state.display);
      const result = apply(state.accumulator, current, state.pendingOp);
      if (!Number.isFinite(result)) return { ...initialState, display: ERROR };
      return { display: toDisplayString(result), accumulator: null, pendingOp: null, overwrite: true };
    }
    case "backspace": {
      if (state.overwrite) return state;
      const next = state.display.slice(0, -1);
      return { ...state, display: next === "" || next === "-" ? "0" : next };
    }
    case "toggle-sign": {
      if (state.display === "0") return state;
      const display = state.display.startsWith("-")
        ? state.display.slice(1)
        : "-" + state.display;
      return { ...state, display };
    }
    case "percent": {
      const current = parseFloat(state.display) / 100;
      return { ...state, display: toDisplayString(current), overwrite: true };
    }
    case "clear":
      return initialState;
  }
}

interface CalculatorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function Calculator({ open, onOpenChange }: CalculatorProps) {
  const [state, dispatch] = React.useReducer(calcReducer, initialState);
  const [copied, setCopied] = React.useState(false);
  const copyTimer = React.useRef<number | null>(null);

  // Reset the calculator each time the modal is opened.
  React.useEffect(() => {
    if (open) dispatch({ type: "clear" });
    setCopied(false);
  }, [open]);

  React.useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  const copyDisplay = async () => {
    if (state.display === ERROR) return;
    try {
      await navigator.clipboard.writeText(state.display);
    } catch {
      // Clipboard unavailable (e.g. insecure context); still show feedback-free no-op.
      return;
    }
    setCopied(true);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1500);
  };

  // Physical keyboard support while the modal is open.
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      let handled = true;
      if (/^[0-9]$/.test(e.key)) {
        dispatch({ type: "digit", digit: e.key });
      } else if (e.key === ".") {
        dispatch({ type: "dot" });
      } else if (e.key === "+") {
        dispatch({ type: "operator", op: "+" });
      } else if (e.key === "-") {
        dispatch({ type: "operator", op: "-" });
      } else if (e.key === "*" || e.key.toLowerCase() === "x") {
        dispatch({ type: "operator", op: "*" });
      } else if (e.key === "/") {
        dispatch({ type: "operator", op: "/" });
      } else if (e.key === "Enter" || e.key === "=") {
        dispatch({ type: "equals" });
      } else if (e.key === "Backspace") {
        dispatch({ type: "backspace" });
      } else if (e.key === "%") {
        dispatch({ type: "percent" });
      } else {
        // Escape is handled by the dialog itself (closes the modal).
        handled = false;
      }

      if (handled) e.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const pendingLabel =
    state.pendingOp !== null && state.accumulator !== null
      ? `${state.accumulator} ${opSymbol[state.pendingOp]}`
      : "\u00A0";

  const press = (action: Action) => () => dispatch(action);

  const keys: {
    label: React.ReactNode;
    onPress: () => void;
    ariaLabel?: string;
    variant?: "default" | "primary" | "destructive";
    className?: string;
    op?: Operator;
  }[] = [
    { label: "C", onPress: press({ type: "clear" }), variant: "destructive" },
    { label: <Delete className="size-5" aria-hidden />, onPress: press({ type: "backspace" }), ariaLabel: "Backspace" },
    { label: "%", onPress: press({ type: "percent" }) },
    { label: "÷", onPress: press({ type: "operator", op: "/" }), op: "/" },
    { label: "7", onPress: press({ type: "digit", digit: "7" }) },
    { label: "8", onPress: press({ type: "digit", digit: "8" }) },
    { label: "9", onPress: press({ type: "digit", digit: "9" }) },
    { label: "×", onPress: press({ type: "operator", op: "*" }), op: "*" },
    { label: "4", onPress: press({ type: "digit", digit: "4" }) },
    { label: "5", onPress: press({ type: "digit", digit: "5" }) },
    { label: "6", onPress: press({ type: "digit", digit: "6" }) },
    { label: "−", onPress: press({ type: "operator", op: "-" }), op: "-" },
    { label: "1", onPress: press({ type: "digit", digit: "1" }) },
    { label: "2", onPress: press({ type: "digit", digit: "2" }) },
    { label: "3", onPress: press({ type: "digit", digit: "3" }) },
    { label: "+", onPress: press({ type: "operator", op: "+" }), op: "+" },
    { label: "±", onPress: press({ type: "toggle-sign" }), ariaLabel: "Toggle sign" },
    { label: "0", onPress: press({ type: "digit", digit: "0" }) },
    { label: ".", onPress: press({ type: "dot" }), ariaLabel: "Decimal point" },
    {
      label: "=",
      onPress: press({ type: "equals" }),
      variant: "primary",
      className: "font-bold bg-primary/12",
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-xs max-sm:w-[17.5rem] max-sm:p-4 [&_[data-slot=dialog-close]]:top-4 [&_[data-slot=dialog-close]]:right-4"
        aria-describedby={undefined}
      >
        <DialogTitle className="sm:-mt-2 text-primary font-black text-2xl">Calculate-it!</DialogTitle>
        <DialogDescription className="sr-only">
          A basic calculator. Type numbers and operators with the keyboard, or use
          the on-screen buttons.
        </DialogDescription>

        <div className="flex items-center gap-2 rounded-xl bg-muted px-4 py-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
            onClick={copyDisplay}
            aria-label="Copy result"
            title="Copy result"
          >
            {copied ? (
              <Check className="size-3.5 text-primary" aria-hidden />
            ) : (
              <Copy className="size-3.5" aria-hidden />
            )}
          </Button>
          <div className="flex-1 text-right">
            <div className="text-xs text-muted-foreground tabular-nums truncate">
              {pendingLabel}
            </div>
            <div className="text-3xl font-semibold tabular-nums break-all leading-tight">
              {state.display}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-4">
          {keys.map((key, i) => (
            <Button
              key={i}
              type="button"
              variant={key.variant ?? "default"}
              aria-label={key.ariaLabel}
              className={cn(
                "h-auto w-full aspect-square text-2xl max-sm:text-xl font-semibold",
                key.op === state.pendingOp && "bg-primary text-primary-foreground",
                key.className
              )}
              onClick={key.onPress}
            >
              {key.label}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}