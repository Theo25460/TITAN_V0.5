/* Shared by the tests of the adventure: a fresh cache for each test, and what an encounter needs around it. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

export const freshClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
export const around = (qc: QueryClient, ui: ReactElement) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><QueryClientProvider client={qc}>{ui}</QueryClientProvider></SafeAreaProvider>
);
/** Like the first opening of the page: nothing is kept from an earlier one. */
export const opened = (ui: ReactElement) => {
  const qc = freshClient(), view = render(around(qc, ui));
  return { ...view, qc, rerender: (next: ReactElement) => view.rerender(around(qc, next)) };
};
/** The way walked in a world, opened from its line. */
export const wayWalked = async () => { fireEvent.press(await screen.findByTestId("encounters-path")); return within(screen.getByTestId("encounters-path-sheet")); };
const flat = (c: unknown): string => typeof c === "string" || typeof c === "number" ? String(c) : Array.isArray(c) ? c.map(flat).join("") : "";
/** Every sentence shown under a node, one after the other, with ordinary spaces. */
export const textIn = (id: string, options?: { includeHiddenElements?: boolean }) => screen.getByTestId(id, options).findAll((n) => (n.type as unknown) === "Text").map((n) => flat(n.props.children)).filter(Boolean).join(" | ").replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
