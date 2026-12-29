/* F38 — the words of a cordée in English and in German. The website's module (core/web/cordee.js) decides which sentence is said and words it in
   French; as for Format and Sports (localize.ts), the app wraps it: French keeps the website's output, the two other languages have their own
   sentences here. What a person typed, their name, is never translated; « Membre de la cordée » is TITAN's word for somebody unknown. */
import { FAMILY_LABELS } from "./sports";
import { getLocale, type Locale } from "./index";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = Record<string, any>;
type Route = { name: string; world: string; title: string; guardian: string; intro: string; camps: [string, string][] };
type Said = { title: string; message: string };
type RouteId = "aube" | "marees" | "forge" | "aurores";
type Hint = "transmit" | "session" | "own" | "confirm" | "other_day" | "join" | "done" | "closed" | "held" | "holder" | "holder_session" | "paused" | "offered" | "alone";
type SuiteHint = "propose" | "answer" | "mine" | "in" | "full" | "alone" | "closed" | "suspended";
type End = "open" | "started" | "withdrawn" | "merged" | "expired" | "cancelled";
type RelayCode = "RELAY_OWN" | "RELAY_NO_SESSION" | "RELAY_OTHER_DAY" | "RELAY_ALREADY_OPEN" | "RELAY_ALREADY_CONFIRMED" | "RELAY_NOT_OPEN" | "RELAY_UNAVAILABLE" | "RELAY_NOT_ON_ROUTE" | "RELAY_INVALID" | "RELAY_HELD"
  | "RELAY_NOT_HOLDER" | "RELAY_HANDOVER_PENDING" | "RELAY_HANDOVER_TARGET" | "RELAY_HANDOVER_SELF" | "RELAY_HANDOVER_TAKEN" | "RELAY_NO_HANDOVER" | "RELAY_GROUP_TOO_SMALL" | "RELAY_TURN_LIMIT";
type SuiteCode = "SUITE_NOT_FINISHED" | "SUITE_CLOSED" | "SUITE_ALREADY_IN" | "SUITE_PENDING" | "SUITE_LIMIT" | "SUITE_GROUP_TOO_SMALL" | "SUITE_UNAVAILABLE" | "SUITE_NOT_MINE" | "SUITE_OWN" | "SUITE_NOT_FOUND" | "SUITE_FULL" | "SUITE_INVALID";
type Rule = { oneLongueur: number; twoLongueurs: number; holdHours: number; offerHours: number; turnLimit: number; openMax: number };
type Turn = "take" | "handover" | "withdraw" | "accept";

type Words = {
  somebody: string; member: string; aMember: string; you: string; quote(s: string): string; and(list: string, others: number): string; people(n: number): string; pitches(n: number): string;
  routes: Record<RouteId, Route>; paces: Record<"douce" | "reguliere" | "soutenue", [string, string]>;
  goal(target: string, share: number | null): string; braided(n: string): string; part(n: string, share: number, r: Rule): string; join: string; group(total: number, target: number, variety: number): string;
  kept(n: number): string; aloneNow: string; families(list: string, more: boolean): string; noFamily: string; top(camp: string, title: string): string; unlocked(list: string): string; first: string;
  relay: { name: string; intro: string; transmit: string; confirm: string; turns: Record<Turn, string>; leave: string; codes(r: Rule): Record<RelayCode, string>; mine(r: Rule, confirm: string): Record<Hint, string>;
    passed(a: string, b: string): string; openedByMe(family: string): string; openedBy(who: string): string; shut: string; heldByMe(hours: number): string; heldBy(who: string): string;
    toAll: string; toOne(who: string): string; forAll: string; forMe: string; under: string; steps: [string, string]; again: Said; received: Said; opened: Said; took(r: Rule): Record<Turn, Said> };
  same: Said; done: string;
  suite: { title: string; propose: string; accept: string; decline: string; withdraw: string; joinIt: string; codes(r: Rule): Record<SuiteCode, string>; hints(r: Rule): Record<SuiteHint, string>; choice: string;
    itinerary(route: string, pace: string, days: number): string; yes(n: number, of: number): string; no(n: number): string; waiting(n: number): string; accepted(who: string): string;
    mine: string; by(who: string): string; started(n: number): string; ends: Record<Exclude<End, "open" | "started">, string>; inNew: string; canJoin: string; saidNo: string; saidYesMine: string; saidYes: string;
    results: Record<"propose" | "accept" | "decline" | "withdraw", Said>; go: Said; twin: Said };
  story: { formed(n: number, route: string): string; follows(route: string, summited: boolean): string; iOpen: string; opens(who: string): string; iReceive: string; receives(who: string): string; camps(n: number, list: string): string;
    summit(camp: string, pitches: string): string; ended(total: number, target: number): string; ends: Record<End, string>; proposal(who: string, me: boolean, what: string, yes: number, no: number, end: string): string; again(n: number, route: string): string };
  follows(route: string, summited: boolean, total: number, target: number, group: number, by: string): string;
};

const EN: Words = {
  somebody: "Member of the rope team", member: "member", aMember: "a member", you: "you", quote: (s) => `“${s}”`,
  and: (list, n) => `${list} and ${n} other ${n > 1 ? "members" : "member"}`, people: (n) => `${n} ${n > 1 ? "members" : "member"}`, pitches: (n) => `${n} ${n === 1 ? "pitch" : "pitches"}`,
  routes: {
    aube: { name: "The Ridges of Dawn", world: "Dawn", title: "Strand of Dawn", guardian: "the Dew Sentinel", intro: "The first light only crosses the ridges if several ropes pull it together.", camps: [
      ["The First Steps Ford", "The ford is crossed. Everyone got their ankles wet, nobody stayed on the bank."],
      ["The Shepherds’ Terrace", "The shepherds left a fire burning. Your ropes cross for the first time."],
      ["The Sentinels’ Pass", "The Dew Sentinel lets you through: it counted the returns, not the feats."],
      ["The Ridge of Dawn", "The sun clears the ridge. Everyone’s strand is braided into the light."]] },
    marees: { name: "The Tidal Pass", world: "the Tides", title: "Strand of the Tides", guardian: "the Guardian of the Currents", intro: "The pass only opens between two tides, to those who row at the same rhythm.", camps: [
      ["The Quiet Cove", "The boats are in the water. Everyone has found their place in the wake."],
      ["The Reef Lighthouse", "The lighthouse lights up for you: a crew is known by its light."],
      ["The Guardian’s Channel", "The Guardian of the Currents reads your wake: it is steady, she steps aside."],
      ["The Open Pass", "The tide carries you out to sea. Every oar counted."]] },
    forge: { name: "The Obsidian Passes", world: "the Obsidian Forges", title: "Strand of Obsidian", guardian: "the Iron Colossus", intro: "The Obsidian Passes are not crossed by force: they are crossed together, ember after ember.", camps: [
      ["The Bellows Hall", "The first bellows draws. The ember catches because everyone blew on it."],
      ["The Anvil Bridge", "The bridge holds: it was forged by several hammers, of different weights."],
      ["The Colossus Gate", "The Iron Colossus kneels before a rope team that comes back, session after session."],
      ["The Obsidian Pass", "The black rock shines under your feet. The Strand of Obsidian is yours."]] },
    aurores: { name: "The Vault of Auroras", world: "the Auroras", title: "Strand of the Auroras", guardian: "the Ice Astronomer", intro: "Under the vault, the auroras only dance for those who walk together through the night.", camps: [
      ["The Lantern Camp", "Every lantern lit is a member of the rope team. None shines brighter than another."],
      ["The Frozen Lake", "The ice holds under your mingled steps: light and heavy, fast and slow."],
      ["The Observatory", "The Ice Astronomer writes your names in the sky, in no order and with no rank."],
      ["The Vault of Auroras", "The sky catches fire. The rope team has reached the vault."]] },
  },
  paces: {
    douce: ["Easy", "About three pitches a week each: two or three short sessions are enough."],
    reguliere: ["Steady", "About five pitches a week each: three or four sessions."],
    soutenue: ["Brisk", "About eight pitches a week each: for people used to four or five sessions."],
  },
  goal: (target, share) => `Shared goal: ${target} together${share === null ? "" : `, ${share} per roped member`}.`,
  braided: (n) => `Your strand is braided: ${n} brought.`,
  part: (n, share, r) => `Your part: ${n} out of ${share}. A day with ${r.oneLongueur} min of effort brings one, with ${r.twoLongueurs} min two.`,
  join: "Join the rope team to bring your pitches.",
  group: (total, target, variety) => `The rope team: ${total} / ${target}${variety ? ` (${variety} of them thanks to the variety of sports)` : ""}.`,
  kept: (n) => `${n} ${n > 1 ? "pitches stay" : "pitch stays"} acquired thanks to members who left: their part of the goal stops at what they brought.`,
  aloneNow: "You carry on alone: pitches from at least two members are needed, and those of members who left count. Invite by link to build the rope team again.",
  families: (list, more) => `Sport families: ${list}.${more ? " Each new sport family opens 2 pitches." : ""}`,
  noFamily: "Each sport family that contributes opens 2 pitches, beyond the first.",
  top: (camp, title) => `Summit reached: ${camp}. Title “${title}” for every member who brought a pitch.`,
  unlocked: (list) => `Unlocked: ${list}.`, first: "First camp at 25% of the goal.",
  relay: {
    name: "The Sentinel’s Relay",
    intro: "One member opens the way with a confirmed session, another receives the relay on another day with theirs. The relay adds no pitch: it passes the rope from one to the other.",
    transmit: "Pass the relay on", confirm: "Confirm the relay",
    turns: { take: "Take the relay", handover: "Hand over", withdraw: "Withdraw my handover", accept: "Take over the relay" },
    leave: "The pitches you already brought stay with the rope team, and your part of the goal stops at what you brought. You will no longer see the rope team; if you were holding the relay, it is released. Nobody sees why you leave.",
    codes: (r) => ({
      RELAY_OWN: "You opened this way: another member has to receive the relay.",
      RELAY_NO_SESSION: `It takes a session confirmed by TITAN in the rope team, on a day with at least ${r.oneLongueur} minutes of effort. A session waiting to be checked does not count yet.`,
      RELAY_OTHER_DAY: "The relay is received on another day than the session that opened the way.",
      RELAY_ALREADY_OPEN: "Another member has just opened the way.", RELAY_ALREADY_CONFIRMED: "Another member has already received the relay.", RELAY_NOT_OPEN: "The way is not open yet.",
      RELAY_UNAVAILABLE: "This relay is not available to you.", RELAY_NOT_ON_ROUTE: "This route has no relay step.", RELAY_INVALID: "Unknown relay action.",
      RELAY_HELD: "Another member took the relay: it is up to them to receive it, or to hand it over.", RELAY_NOT_HOLDER: "You are not holding this relay.",
      RELAY_HANDOVER_PENDING: "A handover is already under way: withdraw it first.", RELAY_HANDOVER_TARGET: "This member cannot take over the relay. Choose another member or the whole rope team.",
      RELAY_HANDOVER_SELF: "This is your own handover: you can withdraw it.", RELAY_HANDOVER_TAKEN: "Another member has just taken over the relay.", RELAY_NO_HANDOVER: "No handover is offered to you.",
      RELAY_GROUP_TOO_SMALL: "Nobody else in the rope team can take over the relay for now. Invite a friend by link: the way stays open.",
      RELAY_TURN_LIMIT: `The relay has already changed hands ${r.turnLimit} times in this rope team.`,
    }),
    mine: (r, confirm) => ({
      transmit: "Your confirmed session can open the way: pass the relay on to the rope team.",
      session: `A day with ${r.oneLongueur} minutes of confirmed effort in the rope team lets you open the way.`,
      own: "It is another member’s turn: they receive the relay with their own confirmed session, on another day. You keep bringing your pitches.",
      confirm: "Your confirmed session from another day lets you receive the relay.",
      other_day: `To receive the relay: a confirmed session of at least ${r.oneLongueur} minutes of effort, on another day than the opening, then “${confirm}”.`,
      join: "Join the rope team to take part in the relay.",
      done: `Your turn to move the rope team forward: each day with ${r.oneLongueur} minutes of confirmed effort brings one pitch towards the summit.`,
      closed: "The rope team is finished: the relay stays where it is.",
      held: "A member took the relay: they receive it with their own session. If they hand it over, you can take it.",
      holder: "You are holding the relay: your confirmed session from another day lets you receive it. If you need a break, hand it over.",
      holder_session: `You are holding the relay: a confirmed session of at least ${r.oneLongueur} minutes of effort, on another day than the opening, lets you receive it. If you need a break, hand it over.`,
      paused: `You handed over: the relay stays reserved until a member accepts it, ${r.offerHours} h at most. Without an answer, it is free again for the whole rope team.`,
      offered: "You are offered the relay. You then receive it with your own confirmed session from another day: nothing is validated in advance.",
      alone: "Another roped member is needed to receive the relay. Invite a friend by link: the way stays open.",
    }),
    passed: (a, b) => `Relay passed: ${a} → ${b}. The Sentinel lets the rope team through.`,
    openedByMe: (f) => `You opened the way${f}.`, openedBy: (w) => `Way opened by ${w}. The relay is waiting for another member.`, shut: "Way closed: nobody has opened it yet.",
    heldByMe: (h) => `You took the relay (${h} h at most).`, heldBy: (w) => `Relay taken by ${w}.`,
    toAll: "You handed over to the whole rope team: the first member to accept takes over the relay.", toOne: (w) => `You handed over to ${w}: waiting for their answer.`,
    forAll: "The relay is offered to the whole rope team: you can take it over.", forMe: "The relay is offered to you: you can take it over.", under: "Handover under way.",
    steps: ["Way opened", "Relay received by another member"],
    again: { title: "Already done", message: "Nothing more is unlocked: the relay counts only once." },
    received: { title: "Relay received", message: "The rope team has passed the Sentinel’s relay." }, opened: { title: "Way opened", message: "Another member can now receive the relay." },
    took: (r) => ({
      take: { title: "Relay taken", message: `It is reserved for you for ${r.holdHours} h at most. Receive it with a confirmed session from another day.` },
      handover: { title: "Handed over", message: `The relay stays reserved for ${r.offerHours} h at most, until a member accepts it.` },
      withdraw: { title: "Handover withdrawn", message: "You are holding the relay again." },
      accept: { title: "Relay taken over", message: "You still have to receive it with your own confirmed session from another day." },
    }),
  },
  same: { title: "Already done", message: "Nothing changed." }, done: "Done",
  suite: {
    title: "Set off together again", propose: "Suggest a new route", accept: "Accept", decline: "Decline", withdraw: "Withdraw my suggestion", joinIt: "Join",
    codes: (r) => ({
      SUITE_NOT_FINISHED: "The rope team is still under way: what comes next is suggested once it is finished.", SUITE_CLOSED: "This suggestion is no longer open.",
      SUITE_ALREADY_IN: "You already set off again with another suggestion. Leave that rope team to choose another one.", SUITE_PENDING: "You already have an open suggestion for this rope team: withdraw it first to make another.",
      SUITE_LIMIT: `There are already ${r.openMax} open suggestions: choose one of them.`, SUITE_GROUP_TOO_SMALL: "Nobody else from the rope team can set off again with you for now. You can form a rope team and invite by link.",
      SUITE_UNAVAILABLE: "This suggestion is not open to you.", SUITE_NOT_MINE: "Only the person who made this suggestion can withdraw it.", SUITE_OWN: "This is your suggestion: you can withdraw it.",
      SUITE_NOT_FOUND: "This suggestion no longer exists.", SUITE_FULL: "The new rope team already has ten members.", SUITE_INVALID: "Unknown action.",
    }),
    hints: (r) => ({
      propose: "Your rope team is finished. Suggest a new route: only those who accept set off again, with counters at zero.",
      answer: "Your group suggests setting off again. Accept or decline whenever you like: nothing starts without two acceptances.",
      mine: "Your suggestion is waiting for the others. The new rope team starts as soon as another member accepts; the next ones join it by accepting.",
      in: "You set off again with your group. This rope team stays closed and readable.", full: `There are already ${r.openMax} open suggestions: choose one of them.`,
      alone: "Nobody else from this rope team can set off again with you for now.", closed: "This rope team stays readable. The time to suggest what comes next has passed: form a new rope team whenever you like.",
      suspended: "Your account can neither suggest nor answer for now.",
    }),
    choice: "Several routes are suggested: everyone chooses their own, one acceptance at a time. Choosing one withdraws your acceptance of the others.",
    itinerary: (route, pace, days) => `“${route}”, ${pace.toLowerCase()} pace, ${days} days`,
    yes: (n, of) => `${n} of ${of} accepted`, no: (n) => `${n} declined`, waiting: (n) => `${n} ${n > 1 ? "have" : "has"} not answered yet`, accepted: (w) => `Accepted: ${w}.`,
    mine: "Your suggestion", by: (w) => `Suggested by ${w}`, started: (n) => `Set off again with ${n}`,
    ends: { withdrawn: "Withdrawn", merged: "Joined to another suggestion", expired: "No follow-up", cancelled: "Closed" },
    inNew: "You are part of the new rope team.", canJoin: "The rope team has set off: you can still join it or decline.", saidNo: "You declined. You can still change your mind.",
    saidYesMine: "You accepted by suggesting it.", saidYes: "You accepted: you set off again if another member accepts too.",
    results: {
      propose: { title: "Route suggested", message: "Everyone accepts or declines. The rope team starts as soon as another member accepts." }, accept: { title: "You accepted", message: "You set off again as soon as another member accepts too." },
      decline: { title: "You declined", message: "Nobody sees who declined: only how many." }, withdraw: { title: "Suggestion withdrawn", message: "Nobody has to answer it any more." },
    },
    go: { title: "The rope team sets off again", message: "It starts from zero with those who accepted; the others can still join it." }, twin: { title: "Same route", message: "This suggestion already existed: you accepted it." },
  },
  story: {
    formed: (n, route) => `The rope team forms${n > 1 ? ` with ${n} members` : ""} on ${route}.`, follows: (route, s) => `It follows ${route}${s ? ", reached together" : ""}.`,
    iOpen: "You open the Sentinel’s way.", opens: (w) => `${w} opens the Sentinel’s way.`, iReceive: "You receive the relay: the Sentinel lets the rope team through.", receives: (w) => `${w} receives the relay: the Sentinel lets the rope team through.`,
    camps: (n, list) => `${n} ${n > 1 ? "camps" : "camp"} reached: ${list}.`, summit: (camp, p) => `Summit reached: ${camp}, ${p} together.`, ended: (a, b) => `The rope team stops at ${a} / ${b} pitches. What is done stays done.`,
    ends: { open: "waiting", started: "the group sets off again", withdrawn: "withdrawn", merged: "joined to another", expired: "no follow-up", cancelled: "closed" },
    proposal: (w, me, what, yes, no, end) => `${w} ${me ? "suggest" : "suggests"} ${what}: ${yes} accepted${no ? `, ${no} declined` : ""}, ${end}.`,
    again: (n, route) => `The group sets off again with ${n} on ${route}, counters at zero.`,
  },
  follows: (route, s, a, b, n, by) => `Follows ${route} (${s ? "summit reached" : `${a} / ${b} pitches`}, with ${n}). Suggested by ${by}. The counters started again from zero.`,
};

const DE: Words = {
  somebody: "Mitglied der Seilschaft", member: "Mitglied", aMember: "ein Mitglied", you: "du", quote: (s) => `„${s}“`,
  and: (list, n) => `${list} und ${n} ${n > 1 ? "weitere Mitglieder" : "weiteres Mitglied"}`, people: (n) => `${n} ${n > 1 ? "Mitglieder" : "Mitglied"}`, pitches: (n) => `${n} ${n === 1 ? "Seillänge" : "Seillängen"}`,
  routes: {
    aube: { name: "Die Grate der Morgenröte", world: "die Morgenröte", title: "Strang der Morgenröte", guardian: "die Tauwächterin", intro: "Das erste Licht kommt nur über die Grate, wenn mehrere Seile gemeinsam ziehen.", camps: [
      ["Die Furt der ersten Schritte", "Die Furt ist durchquert. Alle haben nasse Knöchel, niemand ist am Ufer geblieben."],
      ["Die Hirtenterrasse", "Die Hirten haben Feuer hinterlassen. Eure Seile kreuzen sich zum ersten Mal."],
      ["Der Pass der Wächterinnen", "Die Tauwächterin lässt euch durch: Sie hat die Rückkehr gezählt, nicht die Heldentaten."],
      ["Der Grat der Morgenröte", "Die Sonne kommt über den Grat. Jeder Strang ist ins Licht geflochten."]] },
    marees: { name: "Die Gezeitenpassage", world: "die Gezeiten", title: "Strang der Gezeiten", guardian: "die Wächterin der Strömungen", intro: "Die Passage öffnet sich nur zwischen zwei Gezeiten, für alle, die im gleichen Takt rudern.", camps: [
      ["Die stille Bucht", "Die Boote sind im Wasser. Alle haben ihren Platz im Kielwasser gefunden."],
      ["Der Leuchtturm der Riffe", "Der Leuchtturm geht für euch an: Eine Crew erkennt man an ihrem Licht."],
      ["Die Fahrrinne der Wächterin", "Die Wächterin der Strömungen liest euer Kielwasser: Es ist gleichmäßig, sie tritt zur Seite."],
      ["Die offene Passage", "Die Flut trägt euch hinaus. Jedes Ruder hat gezählt."]] },
    forge: { name: "Die Obsidianpässe", world: "die Obsidianschmieden", title: "Strang aus Obsidian", guardian: "der Eisenkoloss", intro: "Die Obsidianpässe bezwingt man nicht mit Gewalt: Man überquert sie gemeinsam, Glut um Glut.", camps: [
      ["Die Halle der Blasebälge", "Der erste Blasebalg zieht. Die Glut fängt an, weil alle gepustet haben."],
      ["Die Ambossbrücke", "Die Brücke hält: Viele Hämmer haben sie geschmiedet, jeder anders schwer."],
      ["Das Tor des Kolosses", "Der Eisenkoloss kniet vor einer Seilschaft, die wiederkommt, Einheit um Einheit."],
      ["Der Obsidianpass", "Der schwarze Fels glänzt unter euren Schritten. Der Strang aus Obsidian gehört euch."]] },
    aurores: { name: "Das Gewölbe der Polarlichter", world: "die Polarlichter", title: "Strang der Polarlichter", guardian: "der Astronom des Eises", intro: "Unter dem Gewölbe tanzen die Polarlichter nur für alle, die gemeinsam durch die Nacht gehen.", camps: [
      ["Das Laternenlager", "Jede brennende Laterne ist ein Mitglied der Seilschaft. Keine leuchtet heller als die andere."],
      ["Der gefrorene See", "Das Eis trägt eure vielen Schritte: leichte und schwere, schnelle und langsame."],
      ["Das Observatorium", "Der Astronom des Eises schreibt eure Namen in den Himmel, ohne Reihenfolge und ohne Rang."],
      ["Das Gewölbe der Polarlichter", "Der Himmel fängt Feuer. Die Seilschaft hat das Gewölbe erreicht."]] },
  },
  paces: {
    douce: ["Ruhig", "Etwa drei Seillängen pro Woche und Person: Zwei oder drei kurze Einheiten reichen."],
    reguliere: ["Gleichmäßig", "Etwa fünf Seillängen pro Woche und Person: drei oder vier Einheiten."],
    soutenue: ["Zügig", "Etwa acht Seillängen pro Woche und Person: für alle, die vier bis fünf Einheiten gewohnt sind."],
  },
  goal: (target, share) => `Gemeinsames Ziel: zusammen ${target}${share === null ? "" : `, also ${share} pro Mitglied am Seil`}.`,
  braided: (n) => `Dein Strang ist geflochten: ${n} beigetragen.`,
  part: (n, share, r) => `Dein Anteil: ${n} von ${share}. Ein Tag mit ${r.oneLongueur} Min. Anstrengung bringt eine, mit ${r.twoLongueurs} Min. zwei.`,
  join: "Tritt der Seilschaft bei, um deine Seillängen beizutragen.",
  group: (total, target, variety) => `Die Seilschaft: ${total} / ${target}${variety ? ` (davon ${variety} dank der Vielfalt der Sportarten)` : ""}.`,
  kept: (n) => `${n} ${n > 1 ? "Seillängen bleiben" : "Seillänge bleibt"} dank ehemaliger Mitglieder erhalten: Ihr Anteil am Ziel endet bei dem, was sie beigetragen haben.`,
  aloneNow: "Du machst allein weiter: Es braucht Seillängen von mindestens zwei Mitgliedern, die von ehemaligen zählen mit. Lade per Link ein, um die Seilschaft neu zu bilden.",
  families: (list, more) => `Sportfamilien: ${list}.${more ? " Jede neue Sportfamilie öffnet 2 Seillängen." : ""}`,
  noFamily: "Jede Sportfamilie, die beiträgt, öffnet 2 Seillängen, ab der zweiten.",
  top: (camp, title) => `Gipfel erreicht: ${camp}. Titel „${title}“ für jedes Mitglied, das eine Seillänge beigetragen hat.`,
  unlocked: (list) => `Freigeschaltet: ${list}.`, first: "Erstes Lager bei 25 % des Ziels.",
  relay: {
    name: "Die Staffel der Wächterin",
    intro: "Ein Mitglied öffnet den Durchgang mit einer bestätigten Einheit, ein anderes übernimmt die Staffel an einem anderen Tag mit seiner eigenen. Die Staffel bringt keine zusätzliche Seillänge: Sie gibt das Seil weiter.",
    transmit: "Staffel weitergeben", confirm: "Staffel bestätigen",
    turns: { take: "Staffel nehmen", handover: "Weitergeben", withdraw: "Meine Weitergabe zurückziehen", accept: "Staffel übernehmen" },
    leave: "Die Seillängen, die du schon beigetragen hast, bleiben der Seilschaft erhalten, und dein Anteil am Ziel endet bei dem, was du beigetragen hast. Du siehst die Seilschaft dann nicht mehr; falls du die Staffel hattest, wird sie frei. Niemand sieht, warum du gehst.",
    codes: (r) => ({
      RELAY_OWN: "Du hast diesen Durchgang geöffnet: Ein anderes Mitglied muss die Staffel erhalten.",
      RELAY_NO_SESSION: `Es braucht eine von TITAN bestätigte Einheit in der Seilschaft, an einem Tag mit mindestens ${r.oneLongueur} Minuten Anstrengung. Eine Einheit, die noch geprüft wird, zählt noch nicht.`,
      RELAY_OTHER_DAY: "Die Staffel erhält man an einem anderen Tag als dem der Einheit, die den Durchgang geöffnet hat.",
      RELAY_ALREADY_OPEN: "Ein anderes Mitglied hat den Durchgang gerade geöffnet.", RELAY_ALREADY_CONFIRMED: "Ein anderes Mitglied hat die Staffel schon erhalten.", RELAY_NOT_OPEN: "Der Durchgang ist noch nicht offen.",
      RELAY_UNAVAILABLE: "Diese Staffel ist für dich nicht verfügbar.", RELAY_NOT_ON_ROUTE: "Diese Route hat keine Staffel.", RELAY_INVALID: "Unbekannte Aktion der Staffel.",
      RELAY_HELD: "Ein anderes Mitglied hat die Staffel genommen: Es muss sie erhalten oder weitergeben.", RELAY_NOT_HOLDER: "Du hast diese Staffel nicht.",
      RELAY_HANDOVER_PENDING: "Eine Weitergabe läuft schon: Zieh sie zuerst zurück.", RELAY_HANDOVER_TARGET: "Dieses Mitglied kann die Staffel nicht übernehmen. Wähle ein anderes Mitglied oder die ganze Seilschaft.",
      RELAY_HANDOVER_SELF: "Das ist deine eigene Weitergabe: Du kannst sie zurückziehen.", RELAY_HANDOVER_TAKEN: "Ein anderes Mitglied hat die Staffel gerade übernommen.", RELAY_NO_HANDOVER: "Dir wird keine Weitergabe angeboten.",
      RELAY_GROUP_TOO_SMALL: "Niemand sonst in der Seilschaft kann die Staffel im Moment übernehmen. Lade jemanden per Link ein: Der Durchgang bleibt offen.",
      RELAY_TURN_LIMIT: `Die Staffel hat in dieser Seilschaft schon ${r.turnLimit}-mal gewechselt.`,
    }),
    mine: (r, confirm) => ({
      transmit: "Deine bestätigte Einheit kann den Durchgang öffnen: Gib die Staffel an die Seilschaft weiter.",
      session: `Ein Tag mit ${r.oneLongueur} Minuten bestätigter Anstrengung in der Seilschaft erlaubt dir, den Durchgang zu öffnen.`,
      own: "Ein anderes Mitglied ist dran: Es erhält die Staffel mit seiner eigenen bestätigten Einheit, an einem anderen Tag. Du trägst weiter deine Seillängen bei.",
      confirm: "Deine bestätigte Einheit von einem anderen Tag erlaubt dir, die Staffel zu erhalten.",
      other_day: `Um die Staffel zu erhalten: eine bestätigte Einheit mit mindestens ${r.oneLongueur} Minuten Anstrengung, an einem anderen Tag als der Öffnung, dann „${confirm}“.`,
      join: "Tritt der Seilschaft bei, um an der Staffel teilzunehmen.",
      done: `Jetzt bringst du die Seilschaft voran: Jeder Tag mit ${r.oneLongueur} Minuten bestätigter Anstrengung bringt eine Seillänge Richtung Gipfel.`,
      closed: "Die Seilschaft ist beendet: Die Staffel bleibt, wo sie ist.",
      held: "Ein Mitglied hat die Staffel genommen: Es erhält sie mit seiner eigenen Einheit. Gibt es sie weiter, kannst du sie übernehmen.",
      holder: "Du hast die Staffel: Deine bestätigte Einheit von einem anderen Tag erlaubt dir, sie zu erhalten. Wenn du eine Pause brauchst, gib sie weiter.",
      holder_session: `Du hast die Staffel: Eine bestätigte Einheit mit mindestens ${r.oneLongueur} Minuten Anstrengung, an einem anderen Tag als der Öffnung, erlaubt dir, sie zu erhalten. Wenn du eine Pause brauchst, gib sie weiter.`,
      paused: `Du hast weitergegeben: Die Staffel bleibt reserviert, bis ein Mitglied zusagt, höchstens ${r.offerHours} Std. Ohne Antwort ist sie wieder frei für die ganze Seilschaft.`,
      offered: "Dir wird die Staffel angeboten. Du erhältst sie danach mit deiner eigenen bestätigten Einheit von einem anderen Tag: Nichts gilt im Voraus.",
      alone: "Es braucht ein weiteres Mitglied am Seil, um die Staffel zu erhalten. Lade jemanden per Link ein: Der Durchgang bleibt offen.",
    }),
    passed: (a, b) => `Staffel übergeben: ${a} → ${b}. Die Wächterin lässt die Seilschaft durch.`,
    openedByMe: (f) => `Du hast den Durchgang geöffnet${f}.`, openedBy: (w) => `Durchgang geöffnet: ${w}. Die Staffel wartet auf ein anderes Mitglied.`, shut: "Durchgang geschlossen: Noch hat ihn niemand geöffnet.",
    heldByMe: (h) => `Du hast die Staffel genommen (höchstens ${h} Std.).`, heldBy: (w) => `Wer die Staffel hat: ${w}.`,
    toAll: "Du hast an die ganze Seilschaft weitergegeben: Wer zuerst zusagt, übernimmt die Staffel.", toOne: (w) => `Weitergabe angeboten: ${w}. Die Antwort steht noch aus.`,
    forAll: "Die Staffel wird der ganzen Seilschaft angeboten: Du kannst sie übernehmen.", forMe: "Die Staffel wird dir angeboten: Du kannst sie übernehmen.", under: "Weitergabe läuft.",
    steps: ["Durchgang geöffnet", "Staffel von einem anderen Mitglied erhalten"],
    again: { title: "Schon erledigt", message: "Es wird nichts weiter freigeschaltet: Die Staffel zählt nur einmal." },
    received: { title: "Staffel erhalten", message: "Die Seilschaft hat die Staffel der Wächterin übergeben." }, opened: { title: "Durchgang geöffnet", message: "Ein anderes Mitglied kann die Staffel jetzt erhalten." },
    took: (r) => ({
      take: { title: "Staffel genommen", message: `Sie ist höchstens ${r.holdHours} Std. für dich reserviert. Erhalte sie mit einer bestätigten Einheit von einem anderen Tag.` },
      handover: { title: "Weitergegeben", message: `Die Staffel bleibt höchstens ${r.offerHours} Std. reserviert, bis ein Mitglied zusagt.` },
      withdraw: { title: "Weitergabe zurückgezogen", message: "Du hast die Staffel wieder." },
      accept: { title: "Staffel übernommen", message: "Du musst sie noch mit deiner eigenen bestätigten Einheit von einem anderen Tag erhalten." },
    }),
  },
  same: { title: "Schon erledigt", message: "Nichts hat sich geändert." }, done: "Erledigt",
  suite: {
    title: "Gemeinsam weiterziehen", propose: "Neue Route vorschlagen", accept: "Zusagen", decline: "Ablehnen", withdraw: "Meinen Vorschlag zurückziehen", joinIt: "Beitreten",
    codes: (r) => ({
      SUITE_NOT_FINISHED: "Die Seilschaft läuft noch: Wie es weitergeht, wird vorgeschlagen, sobald sie beendet ist.", SUITE_CLOSED: "Dieser Vorschlag ist nicht mehr offen.",
      SUITE_ALREADY_IN: "Du bist schon mit einem anderen Vorschlag aufgebrochen. Verlass diese Seilschaft, um einen anderen zu wählen.", SUITE_PENDING: "Du hast schon einen offenen Vorschlag für diese Seilschaft: Zieh ihn zuerst zurück, um einen neuen zu machen.",
      SUITE_LIMIT: `Es gibt schon ${r.openMax} offene Vorschläge: Wähle einen davon.`, SUITE_GROUP_TOO_SMALL: "Niemand sonst aus der Seilschaft kann im Moment mit dir weiterziehen. Du kannst eine Seilschaft bilden und per Link einladen.",
      SUITE_UNAVAILABLE: "Dieser Vorschlag ist für dich nicht offen.", SUITE_NOT_MINE: "Nur wer den Vorschlag gemacht hat, kann ihn zurückziehen.", SUITE_OWN: "Das ist dein Vorschlag: Du kannst ihn zurückziehen.",
      SUITE_NOT_FOUND: "Diesen Vorschlag gibt es nicht mehr.", SUITE_FULL: "Die neue Seilschaft hat schon zehn Mitglieder.", SUITE_INVALID: "Unbekannte Aktion.",
    }),
    hints: (r) => ({
      propose: "Eure Seilschaft ist beendet. Schlag eine neue Route vor: Nur wer zusagt, bricht wieder auf, und die Zähler stehen auf null.",
      answer: "Deine Gruppe schlägt vor, weiterzuziehen. Sag zu oder ab, wann du willst: Ohne zwei Zusagen beginnt nichts.",
      mine: "Dein Vorschlag wartet auf die anderen. Die neue Seilschaft startet, sobald ein weiteres Mitglied zusagt; wer danach zusagt, kommt dazu.",
      in: "Du bist mit deiner Gruppe weitergezogen. Diese Seilschaft bleibt beendet und einsehbar.", full: `Es gibt schon ${r.openMax} offene Vorschläge: Wähle einen davon.`,
      alone: "Niemand sonst aus dieser Seilschaft kann im Moment mit dir weiterziehen.", closed: "Diese Seilschaft bleibt einsehbar. Die Zeit für einen neuen Vorschlag ist vorbei: Bilde eine neue Seilschaft, wann du willst.",
      suspended: "Dein Konto kann im Moment weder vorschlagen noch antworten.",
    }),
    choice: "Mehrere Routen sind vorgeschlagen: Alle wählen ihre eigene, eine Zusage auf einmal. Wer eine wählt, zieht die Zusage für die anderen zurück.",
    itinerary: (route, pace, days) => `„${route}“, Pace ${pace.toLowerCase()}, ${days} Tage`,
    yes: (n, of) => `${n} von ${of} ${n > 1 ? "haben" : "hat"} zugesagt`, no: (n) => `${n} ${n > 1 ? "haben" : "hat"} abgelehnt`, waiting: (n) => `${n} ${n > 1 ? "haben" : "hat"} noch nicht geantwortet`, accepted: (w) => `Zugesagt: ${w}.`,
    mine: "Dein Vorschlag", by: (w) => `Vorgeschlagen von: ${w}`, started: (n) => `Zu ${n} wieder aufgebrochen`,
    ends: { withdrawn: "Zurückgezogen", merged: "Mit einem anderen Vorschlag vereint", expired: "Ohne Folge geblieben", cancelled: "Geschlossen" },
    inNew: "Du gehörst zur neuen Seilschaft.", canJoin: "Die Seilschaft ist aufgebrochen: Du kannst noch beitreten oder ablehnen.", saidNo: "Du hast abgelehnt. Du kannst deine Meinung noch ändern.",
    saidYesMine: "Mit deinem Vorschlag hast du zugesagt.", saidYes: "Du hast zugesagt: Du ziehst weiter, wenn ein weiteres Mitglied auch zusagt.",
    results: {
      propose: { title: "Route vorgeschlagen", message: "Alle sagen zu oder ab. Die Seilschaft startet, sobald ein weiteres Mitglied zusagt." }, accept: { title: "Du hast zugesagt", message: "Du ziehst weiter, sobald ein weiteres Mitglied auch zusagt." },
      decline: { title: "Du hast abgelehnt", message: "Niemand sieht, wer abgelehnt hat: nur wie viele." }, withdraw: { title: "Vorschlag zurückgezogen", message: "Niemand muss mehr darauf antworten." },
    },
    go: { title: "Die Seilschaft bricht wieder auf", message: "Sie startet bei null mit allen, die zugesagt haben; die anderen können noch beitreten." }, twin: { title: "Gleiche Route", message: "Diesen Vorschlag gab es schon: Du hast zugesagt." },
  },
  story: {
    formed: (n, route) => `Die Seilschaft bildet sich${n > 1 ? ` zu ${n}` : ""}: ${route}.`, follows: (route, s) => `Sie folgt auf ${route}${s ? ", gemeinsam erreicht" : ""}.`,
    iOpen: "Du öffnest den Durchgang der Wächterin.", opens: (w) => `${w} öffnet den Durchgang der Wächterin.`, iReceive: "Du erhältst die Staffel: Die Wächterin lässt die Seilschaft durch.", receives: (w) => `${w} erhält die Staffel: Die Wächterin lässt die Seilschaft durch.`,
    camps: (n, list) => `${n} Lager erreicht: ${list}.`, summit: (camp, p) => `Gipfel erreicht: ${camp}, zusammen ${p}.`, ended: (a, b) => `Die Seilschaft endet bei ${a} / ${b} Seillängen. Was geschafft ist, bleibt.`,
    ends: { open: "noch offen", started: "die Gruppe bricht wieder auf", withdrawn: "zurückgezogen", merged: "mit einem anderen vereint", expired: "ohne Folge geblieben", cancelled: "geschlossen" },
    proposal: (w, me, what, yes, no, end) => `${w} ${me ? "schlägst" : "schlägt"} ${what} vor: ${yes} ${yes === 1 ? "Zusage" : "Zusagen"}${no ? `, ${no} ${no === 1 ? "Absage" : "Absagen"}` : ""}, ${end}.`,
    again: (n, route) => `Die Gruppe bricht zu ${n} wieder auf: ${route}, die Zähler stehen auf null.`,
  },
  follows: (route, s, a, b, n, by) => `Folgt auf ${route} (${s ? "Gipfel erreicht" : `${a} / ${b} Seillängen`}, zu ${n}). Vorgeschlagen von: ${by}. Die Zähler haben wieder bei null begonnen.`,
};

const WORDS: Record<Exclude<Locale, "fr">, Words> = { en: EN, de: DE };
const NOBODY = "Membre de la cordée";
/** The name of a member, or TITAN's word when the server does not say who it is. */
export const memberName = (name: string | null | undefined, somebody: string) => (name && name !== NOBODY ? name : somebody);

/** Same functions and tables as TitanCordee; French goes to the website's own words. */
export function localizeCordee<C extends Any>(core: C): C {
  const lang = () => getLocale() as Exclude<Locale, "fr">, fr = () => getLocale() === "fr", w = () => WORDS[lang()];
  const int = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const map = (o: Any, f: (v: any, k: string) => unknown): Any => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v, k)]));
  const rule = (): Rule => ({ ...core.RULE, openMax: core.SUITE.openMax });
  const family = (id: string | null | undefined) => (id && core.FAMILIES[id] ? FAMILY_LABELS[lang()][id as "force"] : "");
  const route = (id: unknown): Any => tables.ROUTES()[id as string] ?? tables.ROUTES().aube;
  const titled = (id: unknown) => w().quote(route(id).name);
  const itinerary = (p: Any) => w().suite.itinerary(route(p?.route).name, (tables.PACES()[p?.pace] ?? tables.PACES().reguliere).label, int(p?.days));
  const person = (p: Any | null | undefined) => (!p ? cap(w().aMember) : p.me ? cap(w().you) : memberName(p.name, w().somebody));
  const mid = (p: Any | null | undefined) => (p?.me ? w().you : person(p));
  const who = (p: Any | null | undefined) => { if (!p) return w().aMember; const f = family(p.family); return `${mid(p)}${f ? ` (${f})` : ""}`; };

  const tables: Record<string, () => any> = {
    ROUTES: () => map(core.ROUTES, (r, id) => ({ ...r, ...w().routes[id as RouteId] })),
    PACES: () => map(core.PACES, (p, id) => ({ ...p, label: w().paces[id as "douce"][0], text: w().paces[id as "douce"][1] })),
    FAMILIES: () => map(core.FAMILIES, (f, id) => ({ ...f, label: family(id), text: family(id) })),
    RELAY: () => { const r = w().relay; return { ...core.RELAY, name: r.name, intro: r.intro, labels: { transmit: r.transmit, confirm: r.confirm }, turns: r.turns }; },
    RELAY_MESSAGES: () => w().relay.codes(rule()),
    LEAVE: () => w().relay.leave,
    SUITE: () => { const { propose, accept, decline, withdraw } = w().suite; return { ...core.SUITE, labels: { propose, accept, decline, withdraw } }; },
    SUITE_MESSAGES: () => w().suite.codes(rule()),
  };
  const coded = (error: any, codes: Any) => { const raw = String(error?.message || error || ""), k = Object.keys(codes).find((x) => raw.includes(x)); return k ? codes[k] : null; };

  const explain = (state: Any) => {
    const st = state ?? {}, said = core.explain(st), W = w(), r = route(said.route.id), me = st.me, R = rule(), top = core.RULE.camps - 1;
    const families = ((st.families ?? []) as string[]).map(family).filter(Boolean), reached = said.camps.map((c: Any) => ({ ...c, name: r.camps[c.index - 1][0], text: r.camps[c.index - 1][1] }));
    return {
      ...said, route: r, title: r.title, camps: reached, next: said.next && { ...said.next, name: r.camps[said.next.index - 1][0] },
      goal: W.goal(W.pitches(int(st.target)), int(st.joined) > 1 ? int(st.share) : null),
      mine: !me ? W.join : me.strand ? W.braided(W.pitches(int(me.counted))) : W.part(W.pitches(int(me.counted)), int(st.share), R),
      group: W.group(int(st.total), int(st.target), int(st.variety)), kept: said.kept && W.kept(int(st.kept)), together: said.together && W.aloneNow,
      variety: families.length ? W.families(families.join(", "), families.length < 5) : W.noFamily,
      unlocked: said.summited ? W.top(r.camps[top][0], r.title) : reached.length ? W.unlocked(reached.map((c: Any) => c.name).join(", ")) : W.first,
    };
  };

  const relay = (state: Any | null) => {
    const said = core.relay(state), r = state?.relay;
    if (!said) return null;
    const W = w().relay, R = rule(), mine: Any = W.mine(R, W.confirm), h = r.handover?.pending ? r.handover : null, own = family(r.opener?.family);
    return {
      ...said, name: W.name, intro: W.intro, mine: mine[r.hint] ?? mine.session, label: said.can ? W[said.can as "confirm"] : null,
      shared: cap(said.status === "confirmed" ? W.passed(who(r.opener), who(r.receiver)) : said.status !== "opened" ? W.shut : r.opener?.me ? W.openedByMe(own && ` (${own})`) : W.openedBy(who(r.opener))),
      holder: said.holder && (r.holder.me ? W.heldByMe(R.holdHours) : W.heldBy(who(r.holder))),
      handover: !h ? null : h.mine ? (h.open ? W.toAll : W.toOne(who(h.to))) : h.forMe ? (h.open ? W.forAll : W.forMe) : W.under,
      turns: said.turns.map((x: Any) => ({ ...x, label: W.turns[x.action as Turn] })), choices: said.choices.map((c: Any) => ({ ...c, name: memberName(c.name, w().somebody) })),
      steps: said.steps.map((s: Any, i: number) => ({ ...s, label: W.steps[i] })),
    };
  };

  const suite = (state: Any | null) => {
    const said = core.suite(state), s = state?.suite;
    if (!said) return null;
    const S = w().suite, hints: Any = S.hints(rule()), ends: Any = S.ends;
    return {
      ...said, title: S.title, hint: hints[s.hint] ?? hints.propose, choice: said.choice && S.choice, label: S.propose,
      proposals: said.proposals.map((x: Any, i: number) => {
        const p = s.proposals[i], yes = int(p.yes), no = int(p.no), eligible = Math.max(int(p.eligible), yes + no), waiting = eligible - yes - no, live = p.status === "open" || p.status === "started";
        const named = ((p.accepted ?? []) as Any[]).map(person).join(", "), others = int(p.others);
        return {
          ...x, title: itinerary(p), counts: [S.yes(yes, eligible), no ? S.no(no) : "", waiting && live ? S.waiting(waiting) : ""].filter(Boolean).join(", "),
          by: p.status === "open" ? (p.mine ? S.mine : S.by(mid(p.by))) : p.status === "started" ? S.started(int(p.joined) || yes) : ends[p.status] ?? ends.cancelled,
          accepted: x.accepted && S.accepted(!named ? w().people(others) : others ? w().and(named, others) : named),
          mine: x.mine && (p.status === "started" ? (p.myStatus === "joined" ? S.inNew : p.myStatus === "invited" ? S.canJoin : S.saidNo) : p.mine ? S.saidYesMine : p.myAnswer === "yes" ? S.saidYes : S.saidNo),
          actions: x.actions.map((a: Any) => ({ ...a, label: p.status === "started" && a.action === "accept" ? S.joinIt : S[a.action as "accept"] })),
        };
      }),
    };
  };

  const story = (state: Any | null) => {
    const W = w(), T = W.story, here = route(state?.route), camps = (n: number) => here.camps.slice(0, n).map((c: string[]) => c[0]).join(", "), all = core.RULE.camps;
    const say: Record<string, (e: Any) => string> = {
      formed: (e) => T.formed(int(e.members), titled(state?.route)), follows: (e) => T.follows(titled(e.route), Boolean(e.summited)),
      relay_opened: (e) => (e.who?.me ? T.iOpen : T.opens(cap(who(e.who)))), relay_confirmed: (e) => (e.who?.me ? T.iReceive : T.receives(cap(who(e.who)))),
      camps: (e) => T.camps(Math.min(all, int(e.camps)), camps(Math.min(all, int(e.camps)))), summit: (e) => T.summit(here.camps[all - 1][0], W.pitches(int(e.total))), ended: (e) => T.ended(int(e.total), int(e.target)),
      proposal: (e) => T.proposal(person(e.by), Boolean(e.by?.me), itinerary(e), int(e.yes), int(e.no), T.ends[e.status as End] ?? T.ends.cancelled), suite: (e) => T.again(int(e.joined), titled(e.route)),
    };
    return ((state?.story ?? []) as Any[]).filter((e) => e && say[e.kind]).map((e) => ({ kind: e.kind, at: e.at, text: say[e.kind]!(e) }));
  };

  const words: Any = {
    explain, relay, suite, story, itinerary,
    relayResult: (a: Any | null, action: string) => (a?.changed === false ? w().relay.again : action === "confirm" ? w().relay.received : w().relay.opened),
    turnResult: (a: Any | null, action: Turn) => (a?.changed === false ? w().same : w().relay.took(rule())[action] ?? { title: w().done, message: "" }),
    relayMessage: (e: unknown) => coded(e, tables.RELAY_MESSAGES()), suiteMessage: (e: unknown) => coded(e, tables.SUITE_MESSAGES()),
    suiteResult: (a: Any | null, action: "propose") => {
      const S = w().suite;
      return a?.changed === false ? w().same : a?.started && ["accept", "propose"].includes(action) ? S.go : a?.canonical ? S.twin : S.results[action] ?? { title: w().done, message: "" };
    },
    follows: (state: Any | null) => { const f = state?.follows; return f && typeof f === "object" ? w().follows(titled(f.route), Boolean(f.summited), int(f.total), int(f.target), int(f.group), mid(f.proposedBy)) : null; },
  };
  const wrapped: Any = { ...core };
  for (const [name, say] of Object.entries(words)) wrapped[name] = (...a: unknown[]) => (fr() ? core[name](...a) : (say as (...x: unknown[]) => unknown)(...a));
  for (const [name, table] of Object.entries(tables)) Object.defineProperty(wrapped, name, { enumerable: true, get: () => (fr() ? core[name] : table()) });
  return wrapped as C;
}
