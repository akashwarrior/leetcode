import type { ReactNode } from "react";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";

export function FormSection({
  index,
  title,
  description,
  children,
}: {
  index: number;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <FieldSet className="grid gap-5 border-t py-6.5 md:grid-cols-[24%_minmax(0,1fr)] md:py-8">
      <div>
        <FieldLegend className="text-[clamp(24px,2vw,28px)] font-[555] tracking-[-0.055em] data-[variant=legend]:text-[clamp(24px,2vw,28px)]">
          <span className="mr-2.5 font-mono text-sm tracking-normal text-primary md:mr-0 md:mb-2 md:block">
            {String(index).padStart(2, "0")}
          </span>
          {title}
        </FieldLegend>
        {description && <FieldDescription>{description}</FieldDescription>}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </FieldSet>
  );
}

export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-5 flex items-center justify-end gap-2 border-t bg-background py-4.5">
      {children}
    </div>
  );
}
