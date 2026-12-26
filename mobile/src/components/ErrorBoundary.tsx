import { Component, useState, type ErrorInfo, type ReactNode } from "react";
import { View } from "react-native";
import { type AppErrorReport, describe, mail, send } from "../lib/appErrors";
import { colors, space } from "../theme/tokens";
import { Button } from "./Button";
import { T } from "./Text";
import { t } from "../i18n";

/** Last line of defence: a rendering error shows a recoverable screen instead of a blank app. Data is not touched
    (sessions stay in the device queue). `screen` names the one that was open, for the report the person may send. */
export class ErrorBoundary extends Component<{ children: ReactNode; screen?: () => string | undefined }, { error: Error | null; report: AppErrorReport | null }> {
  state = { error: null as Error | null, report: null as AppErrorReport | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info?: ErrorInfo) {
    console.error("[TITAN] render error", error?.message);
    let screen: string | undefined;
    try { screen = this.props.screen?.(); } catch { /* the report says « Unknown » */ }
    this.setState({ report: describe(error, screen, info?.componentStack) });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: "center", padding: space.s6, gap: space.s4 }} accessibilityRole="alert">
        <T variant="h2">{t("common.crash.title")}</T>
        <T tone="muted">{t("common.crash.text")}</T>
        <Button label={t("common.retry")} onPress={() => this.setState({ error: null, report: null })} />
        {this.state.report ? <Report report={this.state.report} /> : null}
      </View>
    );
  }
}

/** One sentence at a time: what the button sends, then that it left, or the other way when it did not. */
function Report({ report }: { report: AppErrorReport }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  return (
    <>
      {state === "sent" ? null : state === "failed"
        ? <Button kind="secondary" label={t("common.crash.mail")} onPress={() => void mail(report).catch(() => {})} testID="crash-mail" />
        : <Button kind="secondary" label={t("common.crash.report")} loading={state === "sending"} testID="crash-report"
            onPress={() => { setState("sending"); void send(report).then((left) => setState(left ? "sent" : "failed")); }} />}
      <T variant="small" tone="muted" accessibilityLiveRegion="polite">
        {t(state === "sent" ? "common.crash.sent" : state === "failed" ? "common.crash.failed" : "common.crash.reportNote")}
      </T>
    </>
  );
}
