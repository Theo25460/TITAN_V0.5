/* AUD-48 : « Mes chapitres », les périodes nommées d'une vie sportive, chacune en chiffres (jours, temps, séances). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { Format } from "../core";
import * as api from "../data/api";
import { useOwner } from "../data/auth";
import { formatDate, t, useLocale } from "../i18n";
import { errorMessage } from "../lib/errors";
import { useOnline } from "../lib/network";
import { Button } from "../ui/Button";
import { TextField } from "../ui/Controls";
import { useMessage } from "../ui/Message";
import { ListRow, Section } from "../ui/Rows";
import { Txt } from "../ui/Txt";

const jour = (iso: string) => formatDate(new Date(`${iso.slice(0, 10)}T12:00:00`), { day: "numeric", month: "short", year: "numeric" });

export function LifeChapters() {
  const owner = useOwner();
  useLocale();
  const qc = useQueryClient();
  const dire = useMessage();
  const online = useOnline();
  const [titre, setTitre] = useState("");
  const q = useQuery({ queryKey: ["chapters", owner], queryFn: () => api.fetchChapters(owner).catch(() => null), staleTime: 5 * 60_000 });
  const agir = useMutation({
    mutationFn: async ({ fn }: { fn: () => Promise<unknown>; ok: string }) => {
      if (!online) throw new Error(t("progres.sansConnexion"));
      return fn();
    },
    onSuccess: (_r, v) => {
      dire({ text: v.ok });
      setTitre("");
      qc.invalidateQueries({ queryKey: ["chapters", owner] });
    },
    onError: (e) => dire({ text: errorMessage(e) }),
  });
  if (q.data === null) return null;
  return (
    <Section title={t("progres.chapitres")}>
      <View testID="life-chapters" style={{ gap: 16 }}>
        <Txt as="secondary">{t("progres.chapitresQuoi")}</Txt>
        {(q.data ?? []).map((c) => (
          <View key={c.id} testID={`chapter-${c.id}`} style={{ alignItems: "flex-start" }}>
            <ListRow title={c.title} detail={`${c.open ? t("progres.chapitreOuvert", { de: jour(c.startsOn) }) : t("progres.chapitreDates", { de: jour(c.startsOn), a: jour(c.endsOn!) })}\n${[t("common.sessions", { count: c.sessions }), t("progress.recap.activeDays", { count: c.days }), Format.duration(c.minutes)].join(", ")}`} last />
            {c.open ? <Button kind="text" label={t("progres.chapitreFermer")} onPress={() => agir.mutate({ fn: () => api.chapterClose(owner, c.id), ok: t("progres.chapitreFerme") })} /> : null}
          </View>
        ))}
        <TextField label={t("progres.chapitreNom")} value={titre} onChangeText={setTitre} maxLength={60} placeholder={t("progres.chapitreExemple")} testID="chapter-title" />
        <Button kind="secondary" label={t("progres.chapitreCommencer")} disabled={titre.trim().length < 2 || !online} loading={agir.isPending} onPress={() => agir.mutate({ fn: () => api.chapterStart(owner, titre.trim()), ok: t("progres.chapitreCommence") })} testID="chapter-start" />
      </View>
    </Section>
  );
}
