import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, dir, ...props }, ref) => {
  return (
    <input
      type={type}
      dir={dir}
      className={cn(
        "fd-control flex h-10 w-full border border-[var(--border-hairline)] bg-[var(--bg-recessed)] px-3.5 py-2 text-[13px] leading-normal font-medium text-[var(--text-primary)] text-start transition-colors placeholder:text-[var(--text-muted)] placeholder:text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]/65 focus-visible:border-[var(--focus-ring)]/50 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
