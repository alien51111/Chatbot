import { cn } from "@/lib/utils";
import type { InputHTMLAttributes } from "react";

export function Input({ className, type = "text", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type={type}
      className={cn(
        "h-10 w-full rounded-lg border border-content-border bg-content-elevated px-3 text-sm text-text-primary outline-none transition-colors placeholder:text-text-tertiary focus-visible:border-brand-primary focus-visible:ring-2 focus-visible:ring-brand-primary/20 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
