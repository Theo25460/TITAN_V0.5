/* One screen of the stack, alone, for the tests: its title and the tools it puts in its header are drawn above it, as React Navigation
   does, and what it asks of the navigation is recorded. */
import { type ComponentType, type ReactNode, useRef, useState } from "react";
import { Text, View } from "react-native";

/** A text as it is read: the non-breaking spaces and the joiners that keep a figure and its unit together are plain spaces, or nothing. */
export const plain = (v: unknown): string => (Array.isArray(v) ? v.map(plain).join("") : String(v ?? "")).replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");

type Options = { title?: string; headerRight?: (props: object) => ReactNode };
export function Alone({ screen: Screen, params, navigate = () => {}, popTo = () => {} }: { screen: ComponentType<never>; params?: object; navigate?: (name: string, params?: object) => void; popTo?: (name: string) => void }) {
  const [options, setOptions] = useState<Options>({});
  const [given, setGiven] = useState<object | undefined>(params);
  const go = useRef(navigate), back = useRef(popTo);
  go.current = navigate; back.current = popTo;
  const navigation = useRef({
    navigate: (name: string, to?: object) => go.current(name, to),
    popTo: (name: string) => back.current(name),
    setOptions: (o: Options) => setOptions((before) => ({ ...before, ...o })),
    setParams: (p: object) => setGiven((before) => ({ ...before, ...p })),
  }).current;
  const Any = Screen as unknown as ComponentType<{ route: object; navigation: object }>;
  return (
    <>
      <View testID="header"><Text testID="header-title">{options.title ?? ""}</Text>{options.headerRight?.({})}</View>
      <Any route={{ params: given }} navigation={navigation} />
    </>
  );
}
