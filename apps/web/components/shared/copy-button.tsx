"use client";

import { useEffect, useRef, useState } from "react";
import type { ButtonProps } from "@base-ui/react/button";
import type { VariantProps } from "class-variance-authority";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button, type buttonVariants } from "@/components/ui/button";

type CopyButtonProps = ButtonProps &
  VariantProps<typeof buttonVariants> & {
    value: string;
  };

export function CopyButton({ value, ...buttonProps }: CopyButtonProps) {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const copyToClipboard = async () => {
    try {
      if (!isCopied) {
        await navigator.clipboard.writeText(value);
        setIsCopied(true);
        timeoutRef.current = setTimeout(() => setIsCopied(false), 1500);
      }
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  };

  useEffect(
    () => () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    },
    [],
  );

  return (
    <Button
      {...buttonProps}
      type="button"
      size={buttonProps.size || "icon-sm"}
      aria-label={isCopied ? "Copied" : "Copy to clipboard"}
      onClick={(e) => {
        void copyToClipboard();
        buttonProps.onClick?.(e);
      }}
      className={cn("relative", buttonProps.className)}
    >
      <CheckIcon
        className={cn(
          "absolute size-3.5 scale-0 transition-transform duration-100",
          isCopied && "scale-100 text-success",
        )}
      />
      <CopyIcon
        className={cn(
          "size-3.5 scale-0 transition-transform duration-100",
          !isCopied && "scale-100",
        )}
      />
    </Button>
  );
}
