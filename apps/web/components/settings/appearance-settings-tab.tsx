"use client";

import { useSyncExternalStore } from "react";
import { useAtom } from "jotai";
import { useTheme } from "next-themes";
import { BrandMark } from "@/components/shared/brand";
import {
  editorFontSizeAtom,
  editorThemeAtom,
  type EditorThemePreference,
} from "@/lib/stores/editor-preferences";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupText } from "@/components/ui/button-group";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const THEME_OPTIONS = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "System" },
] as const;

const EDITOR_THEME_ITEMS = [
  { value: "system", label: "System" },
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
];

function ThemeSample({ mode }: { mode: string }) {
  return (
    <svg className="w-[84%] max-w-30" viewBox="0 0 130 78" aria-hidden="true">
      <rect x="2" y="4" width="126" height="73" rx="7" fill="#171717" />
      <rect
        x="2"
        y="1"
        width="126"
        height="73"
        rx="7"
        fill={mode === "dark" ? "#202020" : "#fff"}
        stroke="#202020"
        strokeWidth="1.5"
      />
      {mode === "system" && (
        <path d="M65 1H121q7 0 7 7v59q0 7-7 7H65Z" fill="#202020" />
      )}
      <g transform="translate(10 7)" color="var(--primary)">
        <BrandMark size={11} />
      </g>
      <path d="M3 24h124" stroke="#929292" opacity=".4" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${11 + 28 * i} 37)`}>
          <rect
            width="22"
            height="22"
            rx="4"
            fill={
              i === 1
                ? "var(--primary)"
                : mode === "dark" || (mode === "system" && i >= 2)
                  ? "#444"
                  : "#ededed"
            }
          />
          <text
            x="11"
            y="15"
            fontWeight="600"
            fontSize="12"
            textAnchor="middle"
            fill={
              mode === "dark" || (mode === "system" && i >= 2)
                ? "#fff"
                : "#202020"
            }
          >
            {[6, 1, 4, 2][i]}
          </text>
        </g>
      ))}
    </svg>
  );
}
const subscribeNoop = () => () => {};

export function AppearanceSettingsTab() {
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const { theme, setTheme } = useTheme();
  const [editorTheme, setEditorTheme] = useAtom(editorThemeAtom);
  const [fontSize, setFontSize] = useAtom(editorFontSizeAtom);

  return (
    <FieldGroup className="gap-8">
      <FieldSet>
        <FieldLegend variant="label">Theme</FieldLegend>
        <ToggleGroup
          value={mounted && theme ? [theme] : []}
          onValueChange={([value]) => value && setTheme(value)}
          variant="outline"
          spacing={2}
          className="w-full"
        >
          {THEME_OPTIONS.map((option) => (
            <ToggleGroupItem
              key={option.id}
              value={option.id}
              className="h-auto flex-1 flex-col gap-2 py-5 data-pressed:border-primary data-pressed:bg-accent"
            >
              <ThemeSample mode={option.id} />
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FieldSet>

      <FieldSeparator />

      <FieldSet>
        <FieldLegend variant="label">Editor preferences</FieldLegend>
        <FieldGroup>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel>Font size</FieldLabel>
              <FieldDescription>Editor code font scale</FieldDescription>
            </FieldContent>
            <ButtonGroup aria-label="Font size">
              <Button
                variant="outline"
                size="icon"
                onClick={() =>
                  setFontSize((size) => Math.max(10, Number(size) - 1))
                }
                aria-label="Decrease font size"
              >
                <MinusIcon />
              </Button>
              <ButtonGroupText className="w-10 justify-center font-mono tabular-nums">
                {fontSize}
              </ButtonGroupText>
              <Button
                variant="outline"
                size="icon"
                onClick={() =>
                  setFontSize((size) => Math.min(24, Number(size) + 1))
                }
                aria-label="Increase font size"
              >
                <PlusIcon />
              </Button>
            </ButtonGroup>
          </Field>

          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel>Editor theme</FieldLabel>
              <FieldDescription>Syntax highlighting theme</FieldDescription>
            </FieldContent>
            <Select
              value={editorTheme}
              items={EDITOR_THEME_ITEMS}
              onValueChange={(value) =>
                setEditorTheme(value as EditorThemePreference)
              }
            >
              <SelectTrigger aria-label="Editor theme" className="w-34">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EDITOR_THEME_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
      </FieldSet>
    </FieldGroup>
  );
}
