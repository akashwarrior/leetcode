import { atomWithStorage } from "jotai/utils";

export type EditorThemePreference = "system" | "light" | "dark";

export const editorThemeAtom = atomWithStorage<EditorThemePreference>(
  "bitwise:editor-theme",
  "system",
);

export const editorFontSizeAtom = atomWithStorage<number>(
  "bitwise:editor-font-size",
  13,
);

export const codeDraftsAtom = atomWithStorage<Record<string, string>>(
  "bitwise:code-drafts",
  {},
);

export const testcaseDraftsAtom = atomWithStorage<
  Record<string, Record<string, string>>
>("bitwise:testcase-drafts", {});

export function codeDraftKey(problemId: string, languageId: string): string {
  return `${problemId}:${languageId}`;
}
