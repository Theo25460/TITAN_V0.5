import { useEffect, useState } from "react";
import { useOwner } from "../data/auth";
import { recorder } from "./gpsNative";
import type { Recording } from "./gpsRecorder";

/** The account's GPS recording as stored on this phone (running, paused, or stopped and not yet saved), kept current.
    `null` until it has been read for the signed-in account: callers decide what "not known yet" means for them. */
export function useGpsRecording(): { rec: Recording | null } | null {
  const owner = useOwner();
  const [loaded, setLoaded] = useState<{ owner: string; rec: Recording | null } | null>(null);
  useEffect(() => {
    let alive = true;
    recorder.load(owner).then((rec) => alive && setLoaded({ owner, rec })).catch(() => {});
    const off = recorder.subscribe((rec) => {
      if (alive && (rec === null || rec.owner === owner)) setLoaded({ owner, rec });
    });
    return () => {
      alive = false;
      off();
    };
  }, [owner]);
  return loaded && loaded.owner === owner ? { rec: loaded.rec } : null;
}
