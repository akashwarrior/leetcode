import { atom } from "jotai";

export type BottomPanelTab = "testcase" | "result";
export type MobileTab =
  "description" | "editor" | "cases" | "result" | "submissions" | "hints";

export const bottomPanelTabAtom = atom<BottomPanelTab>("testcase");
export const mobileTabAtom = atom<MobileTab>("description");

export const openResultTabAtom = atom(null, (_get, set) => {
  set(bottomPanelTabAtom, "result");
  set(mobileTabAtom, "result");
});
