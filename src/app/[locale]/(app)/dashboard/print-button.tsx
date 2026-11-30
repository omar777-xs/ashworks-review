"use client";

import { Printer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

/** Opens the browser's print dialog; "Save as PDF" there gives the monthly report as a file. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={buttonVariants({ variant: "outline", size: "sm" })}
    >
      <Printer className="size-4" aria-hidden />
      {label}
    </button>
  );
}
