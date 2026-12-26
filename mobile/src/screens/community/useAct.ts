/* One gesture of Communauté: it needs the network, a second tap is not a second gesture, a refusal is said in words, and what the server
   changed is read again. A gesture made in a sheet says its refusal in the sheet (`notice`): a message would stay hidden under it. */
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { useNomAvant } from "../../components/ChoisirNom";
import { keys } from "../../data/hooks";
import { t } from "../../i18n";
import { useOnline } from "../../lib/network";
import { useMessage, type Message } from "../../ui/Message";
import { refusal } from "./reads";

type Options = {
  /** Said when it is done. */ done?: string; undo?: Message["action"]; /** Read again, besides friends, feed and challenges. */ read?: QueryKey[];
  /** false: what Communauté shows does not change. */ social?: boolean; /** It shows my name to somebody: a name nobody chose is asked for first (ENT-02). */ named?: boolean; /** The gesture is made in a sheet that stays open on a refusal. */ sheet?: boolean;
};
export type Act = <V>(id: string, fn: () => Promise<V>, options?: Options) => Promise<{ ok: boolean; value?: V }>;

export function useAct(owner: string, words: (e: unknown) => string = refusal) {
  const qc = useQueryClient();
  const online = useOnline();
  const say = useMessage();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const running = useRef(false);
  const nommer = useNomAvant(owner);
  const said = useRef(words);
  said.current = words;
  const act: Act = useCallback(async (id, fn, { done, undo, read = [], social = true, sheet = false, named = false } = {}) => {
    if (running.current) return { ok: false };
    const refuse = (text: string) => { if (sheet) setNotice(text); else say({ text }); return { ok: false }; };
    setNotice("");
    if (!online) return refuse(t("community.offline"));
    running.current = true;
    const nomme = named ? nommer() : true;
    if (nomme !== true && !(await nomme)) { running.current = false; return { ok: false }; }
    setBusy(id);
    const again = () => Promise.all([...(social ? [keys.social(owner) as QueryKey] : []), ...read].map((queryKey) => qc.invalidateQueries({ queryKey }))).catch(() => {});
    try {
      const value = await fn();
      if (done) say({ text: done, action: undo });
      await again();
      return { ok: true, value };
    } catch (e) {
      // A refusal often means that somebody else moved first: the screen shows where things are now.
      void again();
      return refuse(said.current(e));
    } finally {
      running.current = false;
      setBusy(null);
    }
  }, [online, owner, qc, say, nommer]);
  const forget = useCallback(() => setNotice(""), []);
  return { act, busy, online, notice, forget };
}
