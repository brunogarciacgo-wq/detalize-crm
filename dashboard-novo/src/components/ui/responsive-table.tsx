import * as React from "react";
import { cn } from "@/lib/utils";

interface ResponsiveTableWrapperProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function ResponsiveTableWrapper({ 
  children, 
  className,
  ...props 
}: ResponsiveTableWrapperProps) {
  return (
    <div className={cn("w-full overflow-x-auto", className)} {...props}>
      <div className="inline-block min-w-full align-middle">
        {children}
      </div>
    </div>
  );
}
