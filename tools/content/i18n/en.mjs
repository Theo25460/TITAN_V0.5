// English texts of the translated public pages (tools/build-public-i18n.mjs). MACHINE TRANSLATION of the French pages, not reviewed by a
// person. Sources: tools/build-public-site.mjs (landing, getting started), tools/content/service-main.tpl and tools/build-public-docs.mjs
// (support, account deletion, privacy policy). Keep the meaning, figures and data categories of the French text; never add a fact.
// Glossary (mobile/src/i18n/glossary.ts): session, log, HQ, XP, level, credits, adventure, world, guardian, quest, chronicle, guild,
// rope team, record, goal, offline, sync, account deletion, workshop, recap. British spelling. Informal "you".
import { ETAT } from "../../lib/etat-commercial.mjs";
import { prixPlus } from "../../lib/prix.mjs";

const PLUS_PRICE = prixPlus("en");

export default function en({ icon, cards, faq, E, C, typical, monthsTo, R, SUPPORT, layouts, table, frLink }) {
  const nb = (n) => n.toLocaleString("en-GB");
  const months = (m) => (m < 1.5 ? "a few weeks" : m < 12 ? `${Math.round(m)} months` : ((y) => `${String(y)} ${y < 2 ? "year" : "years"}`)(Math.round((m / 12) * 2) / 2));
  const chrome = {
    skip: "Skip to content",
    brandHome: "TITAN, home",
    mainNav: "Main navigation",
    menu: "Menu",
    login: "Sign in",
    open: "Open TITAN",
    start: "Get started",
    nav: { start: "Getting started", support: "Support", privacy: "Privacy", deletion: "Delete your account" },
    foot: { help: "Help", trust: "Trust", terms: "Terms of use (in French)", notice: "Legal notice (in French)", rules: "Community rules (in French)", hub: "Trust centre (in French)", french: "In French", features: "Features", levels: "Levels and XP", changelog: "What’s new" },
    play: "Get it on Google Play",
    machine: "The English pages of this website are a machine translation of the French pages, not yet reviewed by a person. The French version prevails.",
    copyright: "© 2026 TITAN. Ad-free website. Screenshots with sample data.",
    settingsLink: "My privacy settings (in French)",
    onThisPage: "On this page",
    inFrench: "in French",
    final: { h2: "Try it without an account.", lead: "Choose your sport and log your first session. No credit card needed.", start: "Get started", login: "I have an account" },
  };
  const t = { ...chrome, chrome };
  const { docLayout, guideLayout, homeLayout } = layouts(t);
  const inFrench = "The TITAN web app and the other pages of this website are in French for now.";
  const legalNotice = (fr) => `<p class="pub-note" data-i18n-notice><strong>Translation notice.</strong> This page is a machine translation of the <a href="${fr}" hreflang="fr" lang="fr">French original</a>, not yet reviewed by a person. In case of any discrepancy, the French version prevails.</p>`;
  const legalNav = `<nav class="pub-toc" aria-label="Documents"><a href="${R["/legal_privacy"]}">Privacy</a><a href="/legal_cgu" hreflang="fr">Terms of use (in French)</a><a href="/legal_mentions" hreflang="fr">Legal notice (in French)</a><a href="/legal_hub" hreflang="fr">Trust centre (in French)</a><a href="/regles-communaute" hreflang="fr">Community rules (in French)</a><a href="${R["/supprimer-mon-compte"]}">Delete your account</a></nav>`;
  const mail = `<a href="mailto:${SUPPORT}">${SUPPORT}</a>`;

  /* ------------------------------------------------------------------ Landing */
  const RANKS = { "Éclaireur": "Scout", "Légende": "Legend", "Sentinelle": "Sentinel", "Gardien": "Guardian", "Titan": "Titan" };
  const WORLDS = {
    aube: ["The Valley of Dawn", "Find your momentum again", "The Stone Watcher"],
    marees: ["The Archipelago of Tides", "Explore your own way", "The Guardian of Currents"],
    forge: ["The Obsidian Forges", "Sharpen your markers", "The Ember Artisan"],
    aurores: ["The Citadel of Auroras", "Build for the long run", "The Sentinel of the Sky"],
  };
  const homeFaq = faq([
    ["Is it a training log or a game?", "A log first: your sessions, your measures, your records, with their source. The progression (rank, mastery, adventure) feeds on these real sessions. The game gives you a thread; it never replaces the data."],
    ["How is XP calculated?", `From effort: the minutes of the session, counted in full up to 90 and then at half, multiplied by the perceived intensity. A typical 45-minute session earns about ${typical.xp} XP. The caps are the same for everyone: ${nb(E.DAILY_XP_CAP)} XP per day and ${nb(E.WEEKLY_XP_CAP)} per week. ${frLink("/niveaux-et-xp", "All the rules", t)}.`],
    ["What happens if I take a break?", "Nothing is lost: not your level, not your mastery, not your badges. You choose your cadence (1 to 7 active days per week) and you can declare a week as paused. No streak that collapses, no guilt."],
    ["Is my data public?", "No. Everything is private by default. Friends ask for your consent, Moments are shared one at a time, and the public profile stays off until you turn it on. Never any health data, weight, GPS or notes in the Community or on the public profile."],
    ["Does it work offline?", "Yes. A session saved without a network stays on your phone and is sent on its own when the connection returns. The app can be installed on the home screen."],
    ["Can you cheat?", "It earns nothing. Rewards are calculated by the server and capped, and a session logged more than 30 days after its date joins your history without XP. Your log stays yours; the progression stays fair."],
  ], "The questions people ask us");
  const FREE = [
    "Complete multisport log: 260 sports, list, calendar, editing, CSV and JSON export",
    "Records with their source session, dated goals, weekly recap",
    "Simple monthly and yearly review, with an image to share",
    "Your last 4 weeks compared with the 4 before, all sports or one sport",
    "Ranks, level by sport, active days to aim for, collection",
    "Four complete campaigns: 36 chapters, 4 guardians",
    "Community: friends by consent, feed, no-stakes challenges, shared challenges, team",
    "Customisation: frames, card themes and cards earned with your credits",
    "5 routines, being followed by a coach, public profile (optional)",
  ];
  const PLUS = [
    "All of Classic, with exactly the same XP and credit rules",
    "Comparisons over 12 or 26 weeks, all sports or one sport",
    "Detailed monthly and yearly reviews by sport, with a calendar and an aggregated CSV",
    "10 comparisons or reviews kept with their settings, ready to reopen; only you can see them",
    "20 named routines instead of 5",
    "Four more styles for your profile and images while the subscription runs; you can also earn them for free by doing sport",
    "No ads in the Android app",
  ];
  const check = (items) => `<ul>${items.map((x) => `<li>${icon("check")}<span>${x}</span></li>`).join("")}</ul>`;
  const offers = `<div class="pub-grid cols-2">
  <article class="pub-card" data-availability="now"><h3>To start now</h3><p>Try it without an account: your multisport log and your first markers stay on this device. Then create an account for free to find your sessions elsewhere. The log and its exports do not require TITAN+.</p></article>
  <article class="pub-card" data-availability="android"><h3>Subscriptions</h3><p>TITAN+ and the Coach offers can only be bought in the Android app, with Google Play: the website sells nothing and shows no ads. Everything listed under “Classic” is available now.</p></article>
</div><div class="pub-grid cols-2">
  <article class="pub-card" data-plan="coach"><p class="pub-eyebrow">Coach</p><h3>Support 5 athletes.</h3><p class="pub-price">Price shown by Google Play</p>${check(["You + 5 athletes with TITAN+ included as long as they are linked to you", "The whole Coach suite: followed athletes, calendar, suggested sessions, messages, check-ins, reviews", "TITAN+ for you"])}</article>
  <article class="pub-card" data-plan="coach"><p class="pub-eyebrow">Coach Ultra</p><h3>Support 15 athletes.</h3><p class="pub-price">Price shown by Google Play</p>${check(["You + 15 athletes with TITAN+ included as long as they are linked to you", "Exactly the same suite as Coach: you pay for capacity, not for features", "TITAN+ for you"])}</article>
</div><p class="pub-fine">A TITAN+ seat is active only while the athlete accepts being followed and the coach’s offer is active; after that, the athlete gets their personal rights back, without losing any of their history. Following athletes requires a Coach offer: 5 with Coach, 15 with Coach Ultra; TITAN+ alone does not include it. Being followed by a coach stays free. A coach sees no private data without the athlete’s consent, for each piece of data shared. The price that applies to your account is shown by Google Play before any purchase.</p><div class="pub-grid cols-2">
  <article class="pub-card"><p class="pub-eyebrow">Classic</p><h3>Everything that helps you progress.</h3><p class="pub-price">€0 <small>with no time limit</small></p>${check(FREE)}<a class="asc-btn asc-btn-secondary" href="/onboarding">Start for free</a></article>
  <article class="pub-card is-plus"><p class="pub-eyebrow">TITAN+</p><h3>Perspective on your practice.</h3><p class="pub-price">${PLUS_PRICE.prix}</p>${check(PLUS)}<p class="pub-fine">${PLUS_PRICE.regle} The subscription can only be taken out in the Android app, with Google Play, which shows the price before any purchase.</p></article>
</div>
<div class="pub-card"><p class="pub-eyebrow">What TITAN+ never changes</p><p>No extra XP, no extra credits, no raised cap, no head start on guardians, rankings or shared challenges. We don’t sell progression.</p></div>`;
  const home = {
    title: "TITAN — Free multisport training log and sports tracker",
    description: "A free sports tracking app: a log for 260 sports, your stats, your records and an RPG-style progression. Private by default.",
    schema: [homeFaq.schema],
    gabarit: "vitrine accueil",
    body: homeLayout({
      h1: "Your sport.<br>Your ascent.",
      lead: "TITAN Ascent is a free multisport training log. Note a run, a climb or a strength session in seconds. See what improves.",
      cta: "Log my first session",
      free: `Free, no account needed to try. ${inFrench}`,
      atouts: ["260 sports, each with its own measures", "Works offline", "Private by default", "No progression for sale"],
      sports: { id: "sports", h2: "Each sport keeps<br>its own measures.", lead: "A missing value stays missing: TITAN invents nothing to fill a chart.", body: cards([
      ["weight", "Strength training", "Exercises, sets, loads, reps, RIR. Reusable routines, progression per exercise and per variant."],
      ["run", "Running", "Distance, duration to the second, pace and GPX import. Records over 1, 5, 10, 21.1 and 42.2 km with the source session."],
      ["mountain", "Climbing", "Bouldering or routes, French grades, Fontainebleau and V-scale kept separate. Attempts and sends."],
      ["wave", "And 250 more", "Swimming, padel, yoga, combat sports, skiing… Each sport has its family, its fields and its measures."],
    ], 4) },
      adventure: { h2: "Four worlds.<br>Your sport lights them up again.", lead: "Start a campaign before your next session: your active days can then move its beacons forward. New chapters follow your recent active days. The guardian asks for at least two separate days and the effort set at the start, 90 minutes at most per day." },
      faq: homeFaq,
      details: [
        { id: "offers", summary: "Free and TITAN+: compare the plans", body: `<h3>The core is free. For good.</h3><p>TITAN+ supports the project with more routines, detailed reviews and more customisation. The four worlds are part of the free offer; no subscription buys progression.</p>${offers}` },
        { id: "loop", summary: "Everything TITAN does", body: `<h3>Plan. Move. Understand. And come back keen.</h3><p>Every session turns the same loop, with no needless screen between you and your training.</p><ol class="pub-loop"><li><div><strong>I plan</strong><span>Your week, sport by sport. Home tells you what is planned for today.</span></div></li><li><div><strong>I move</strong><span>The sport you love, at your own pace. TITAN imposes neither pace nor load.</span></div></li><li><div><strong>I log</strong><span>In a few seconds, even without a network. The fields adapt to the sport.</span></div></li><li><div><strong>I understand</strong><span>The weekly recap answers real questions, with the source sessions.</span></div></li><li><div><strong>I progress</strong><span>Ranks, level by sport, dated records. A long progression, never bought.</span></div></li><li><div><strong>The world responds</strong><span>A beacon lights up, a guardian falls back, a shared challenge moves forward with the others.</span></div></li></ol>
    <h3>Not charts. Answers.</h3><p>Every week, TITAN answers the questions you actually ask yourself, and says what the answer is based on.</p><div class="pub-grid cols-2">${[
      ["Am I making progress?", "“5 h 20 over the last 4 weeks, 40 min more than the 4 before.”"],
      ["Where does my time go?", "“Endurance takes 62% of your time over 12 weeks, then strength (24%).”"],
      ["Is my week heavy?", "“Load comparable to your average: nothing unusual.”"],
      ["Is my pace improving?", "“On your 8 to 12 km runs, 5:02 /km against 5:14 two months ago.”"],
      ["Is my strength improving?", "“Barbell squat: best set at 85 kg × 5, against 80 kg × 5 in August.”"],
      ["Am I keeping my sport days?", "“3 active days out of 3 aimed for, 6 weeks kept out of the last 8.”"],
    ].map(([q, a]) => `<div class="pub-q"><strong>${q}</strong><span>${a}</span></div>`).join("")}</div><p class="pub-fine">Examples of wording, with fictitious values.</p>
    <h3>Five layers. None can be bought.</h3>${cards([
      ["crown", "Ranks", `Seven ranks, from ${RANKS["Éclaireur"]} to ${RANKS["Légende"]}. At three 45-minute sessions a week: ${RANKS.Sentinelle} in ${months(monthsTo(6))}, ${RANKS.Gardien} in ${months(monthsTo(10))}, ${RANKS.Titan} in ${months(monthsTo(25))}.`],
      ["target", "Level by sport", "Ten tiers per sport, which take hours <strong>and</strong> weeks of practice. Reference: 160 hours over 90 weeks."],
      ["calendar", "Active days", "You choose how many active days to aim for. A paused week counts neither for nor against you. No toxic streak."],
      ["compass", "Adventure", "Four worlds, thirty-six beacons, four guardians who ask for consistency rather than a feat."],
      ["star", "Collection", "Badges, milestones, records, season titles, rank frames: your journey, told without inflating anything."],
      ["shield", "Fairness", "The same caps for everyone, subscribers included. A session logged more than 30 days after its date enters the log without XP."],
    ], 2)}
    <h3>The adventure</h3><div class="pub-grid cols-4">${C.worlds.map((w) => `<article class="pub-world"><img src="/assets/renaissance/${w.image}-xs.webp" width="480" height="270" alt="" loading="lazy" decoding="async"><span class="pub-tier${w.tier === "plus" ? " plus" : ""}">${w.tier === "plus" ? "TITAN+" : "Free"}</span><h3>${WORLDS[w.id][0]}</h3><p>${WORLDS[w.id][1]}</p><p class="pub-fine">${WORLDS[w.id][2]}</p></article>`).join("")}</div>
    <h3>Move forward with others. Without showing everything.</h3>${cards([
      ["send", "Feed", "A record, a beacon, a great week: you choose what your friends see, one post at a time. They can cheer you on."],
      ["flag", "No-stakes challenges", "Between friends, in minutes of effort or in active days. No credits at stake, 90 minutes counted at most per day."],
      ["mountain", "Shared challenges", "One season, one guardian, the whole community. Every minute of effort counts the same, whatever the sport."],
      ["group", "Team", "A shared weekly effort goal and a discussion thread, with no entry cost."],
      ["shield", "My coach", "The athlete chooses the period, the sport and the details shared. The coach suggests, and never edits the log."],
      ["lock", "Private by default", "Friends on accepted request, public profile off, usage statistics linked to your account only with your consent."],
    ], 2)}` },
      ],
    }),
  };

  /* ------------------------------------------------------------------ Getting started */
  const start = guideLayout("/debuter-titan", {
    h1: "Your first day,<br>in two minutes",
    lead: "No need to set everything up. One sport, one session, and TITAN can already help you.",
    note: `<p class="pub-note">${inFrench} On titan-app.fr, Home is called “Accueil”, Progress “Progrès” and Profile “Profil”.</p>`,
    sections: [
      ["welcome", "1. Two steps", "<p>Your sport, then your first session. That is all TITAN asks for at the start. Your other sports, your sport days per week and your privacy are set later, whenever you like, in the settings. You can try without an account: everything stays on your device, clearly marked as a discovery.</p>"],
      ["session", "2. Log what you really did", `<p>Choose the sport, the date, then the useful fields: distance and duration for a run, exercises and sets for strength training, grades for climbing. A real duration is worth more than an invented distance.</p><p class="pub-note">No network? Save anyway: the session is sent on its own when the connection returns.</p>`],
      ["hq", "3. Read your Home", "<p>Home shows one important thing at a time: the next useful action, your week compared with the days you aim for, and what has changed since your last visit. Each recommendation says why it is suggested to you.</p>"],
      ["week", "4. Understand your week", "<p>In Progress, the recap answers concrete questions: am I making progress, where does my time go, is my week heavy. Each answer cites the sessions it is based on.</p>"],
      ["account", "5. Keep your sessions", "<p>Create an account whenever you like: your discovery sessions can join it. The account syncs your devices and makes your progression official. You can export or delete your data at any time from Profile.</p>"],
    ],
    faqTitle: "Frequently asked questions",
    faqItems: [
      ["How much does the first try cost?", "Nothing. The trial, the log, the analyses, the progression and four complete campaigns are free, with no credit card."],
      ["Can I install TITAN on my phone?", "Yes. On Android, the TITAN Ascent app is on Google Play. On iPhone, open the site in Safari, then “Share” and “Add to Home Screen”. Both work offline."],
    ],
  });

  /* ------------------------------------------------------------------ Support (help centre, without the support form) */
  const subject = (topic) => `mailto:${SUPPORT}?subject=${encodeURIComponent(`TITAN — Support — ${topic}`)}`;
  const topic = (id, title, lead, items, extra, actions) => `<section class="pub-section help-topic" aria-labelledby="help-${id}"><div class="pub-wrap">
        <div class="pub-head"><h2 id="help-${id}" tabindex="-1">${title}</h2><p class="pub-lead">${lead}</p></div>
        ${items.length ? `<div class="pub-faq">${items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>` : ""}${extra}
        ${actions ? `<div class="pub-cta">${actions}</div>` : ""}
        <div class="pub-cta help-contact-row"><a class="asc-btn asc-btn-secondary" href="${subject(title)}">Email the team</a><a class="asc-btn asc-btn-ghost" href="#help-categories">Back to the categories</a></div>
      </div></section>`;
  const HELP = {
    bug: ["Bug or technical problem", "A session waiting to be sent, installation or a measure to correct.", [
      ["My session says “waiting to be sent”: is it lost?", "No. It is saved on your device and will be sent on its own when the network returns. You will find it at the top of Progress. Don’t enter it a second time."],
      ["Why did this session give no XP?", "Three possible reasons: the daily or weekly cap was reached, the session was logged more than 30 days after its date (it then counts as history), or it is still waiting for confirmation by the server."],
      ["How do I correct or delete a session?", "Progress, then the session: “Edit” or “Archive”. The analyses and records update; the XP is not given back."],
      ["How do I install TITAN on my phone?", "Android: install the TITAN Ascent app from Google Play. Prefer the website? In Chrome, menu ⋮ then “Install app”. iPhone (Safari): Share button then “Add to Home Screen”."],
    ]],
    account: ["Account and sign-in", "Confirmation, password or access to your account.", [
      ["I didn’t receive the confirmation email.", "Check your spam folder, then use “Resend the email” on the sign-in screen. The link takes you straight to the rest of the sign-up."],
      ["I forgot my password.", "On the sign-in screen, “Forgot password” sends you a reset link."],
    ]],
    plus: ["TITAN+ and refunds", "Subscription, payment or refund request.", [
      ["How do I stop TITAN+?", "The subscription is managed in Google Play, with the Google account used for the purchase: stop the renewal in your Google Play subscriptions; access stays active until the end of the paid period."],
    ]],
    data: ["Data and privacy", "Export, deletion and personal information.", [
      ["How do I export or delete my data?", "Settings, My data: full JSON export, CSV export of the log, permanent deletion of the account."],
    ]],
    community: ["Community and reporting", "Blocking, problematic behaviour or reporting.", [
      ["Someone is harassing me.", "Block the person from Community (the friend’s menu), then write to us with the display name and what happened."],
      ["One of my sessions was excluded, or my account was suspended, by mistake.", `You can appeal: sign in, then open the ${frLink("/recours", "Appeals page", t)}. Explain what happened; a member of the team reads your request and replies with a note.`],
    ]],
  };
  const helpItems = Object.values(HELP).flatMap(([, , items]) => items);
  const helpSchema = faq(helpItems.map(([q, a]) => [q, a]), "").schema;
  const support = {
    title: "TITAN support: sign-in, help and contact for the sports app",
    description: "Help for TITAN, the sports tracking app: sign-in, sessions waiting to be sent, XP, TITAN+, data, reporting. Find your answer or write to the team.",
    schema: [helpSchema],
    body: `<header class="pub-page-head"><div class="pub-wrap"><h1>Support</h1><p class="pub-lead">Support for TITAN, the sports tracking app. Choose the topic that concerns you: you’ll find the answers and the available actions, then you can write to the team if you still need help.</p>
      <div class="pub-cta"><a class="asc-btn asc-btn-primary" href="#help-categories">Choose a category</a><a class="asc-btn asc-btn-secondary" href="#help-contact">Contact us</a></div><p class="pub-fine">${inFrench}</p></div></header>
      <section class="pub-section" aria-labelledby="help-categories"><div class="pub-wrap"><div class="pub-head"><h2 id="help-categories" tabindex="-1">What do you need?</h2></div><nav class="pub-grid cols-3 help-topics" aria-label="Choose a category">${Object.entries(HELP).map(([id, [title, lead]]) => `<a class="pub-card" href="#help-${id}"><h3>${title}</h3><p>${lead}</p></a>`).join("")}<a class="pub-card" href="#help-other"><h3>Other question</h3><p>Understand a feature or ask another question.</p></a></nav></div></section>
      ${topic("bug", ...HELP.bug, "", `<a class="asc-btn asc-btn-secondary" href="${R["/debuter-titan"]}">Installation and first steps</a>`)}
      ${topic("account", ...HELP.account, "", `<a class="asc-btn asc-btn-secondary" href="/login" hreflang="fr">Open sign-in</a>`)}
      ${topic("plus", ...HELP.plus, `<p class="pub-lead">For a Google Play purchase, a refund request first follows the Google Play procedure (see the ${frLink("/legal_cgu", "terms of use", t)}, § 4.4). For access that was paid for but not opened, or any other payment problem, write to the team. A refund is not automatic: each request is examined.</p>`, "")}
      ${topic("data", ...HELP.data, "", `<a class="asc-btn asc-btn-secondary" href="${R["/supprimer-mon-compte"]}">Delete your account</a><a class="asc-btn asc-btn-secondary" href="${R["/legal_privacy"]}">Read the privacy policy</a>`)}
      ${topic("community", ...HELP.community, "", "")}
      ${topic("other", "Other question", "Understand a feature or ask another question.", [], `<p class="pub-lead">The guides can help you find a feature. If your question remains unanswered, describe it to the team by email.</p>`, `<a class="asc-btn asc-btn-secondary" href="${R["/debuter-titan"]}">Getting started</a>`)}
      <section class="pub-section" aria-labelledby="help-contact"><div class="pub-wrap"><div class="pub-head"><h2 id="help-contact" tabindex="-1">Write to the team</h2></div><div class="help-contact-copy">
        <p class="pub-lead">The link opens your email app with the chosen subject. Nothing is sent before you send the email yourself. If no app opens, copy the address below into your email.</p>
        <p>${mail}</p>
        <p class="pub-fine">Describe the problem and what you were trying to do. Never send a card number, password, token or secret key. If you add a screenshot, hide any personal information.</p>
      </div></div></section>`,
  };

  /* ------------------------------------------------------------------ Account deletion */
  const deletion = {
    gabarit: "legal",
    title: "Delete your TITAN account and your data | TITAN",
    description: "How to delete your TITAN account and your data from the app or by email, what is erased straight away, what is kept and for how long.",
    body: docLayout("/supprimer-mon-compte", {
      nav: legalNav,
      h1: "Delete your TITAN account",
      ref: "Version 15 of the French text · updated on 29 December 2026",
      body: `${legalNotice("/supprimer-mon-compte")}
<h2>From the app or the website</h2>
<ol><li>Sign in to TITAN (Android app or <a href="/login" hreflang="fr">titan-app.fr</a>).</li><li>Open <strong>Profile</strong>, then the <strong>Account and data</strong> section (“Profil”, “Compte et données” in French).</li><li>If you want to keep a copy, first choose <strong>Export all my data</strong>.</li><li>Choose <strong>Delete my account</strong>, type the confirmation word shown on screen (<strong>SUPPRIMER</strong> in the French version) to confirm, then validate.</li></ol>
<p>Deletion is immediate and permanent: it cannot be undone.</p>
<h2>If you can no longer sign in</h2>
<p>Write to ${mail} <strong>from the account’s email address</strong>, with the subject “Suppression de compte” (account deletion). We delete the account and confirm by email, within one month at the latest.</p>
<h2>If you subscribe to TITAN+</h2>
<p>Deleting the account does not cancel the subscription. If you subscribed in the Android app, first cancel it in <a href="https://play.google.com/store/account/subscriptions" rel="noopener">your Google Play subscriptions</a> so that you are no longer charged. For an older subscription taken out on the website, cancel it with the provider named on your receipt. If you are a coach, your athletes’ TITAN+ seats end with your account.</p>
<h2>What is erased straight away</h2>
<ul><li>Your profile, your sessions, your session templates and the exercises you created, your laboratory settings and the figures taken from your tracks, your goals, your progression, your Workshop items and your collection.</li><li>Your letters to yourself, your life chapters, your claimed kept weeks, the optional ads you watched and your TITAN LIVE world (resources, buildings, finds).</li><li>Your Atlas game: your character, your choices, your objects, your marks, your Momentum and the log of your moves.</li><li>Your GPS routes, your personal places, your private zones and your followed stretches, the technical key of the tracks you share, your steps stored on the server, your Health Connect and Garmin links (the Garmin tokens are erased) and the record of their syncs, your history imports and their reports, the number of your logbooks.</li><li>Your friendships, your invitation links, your challenges, your rope teams and your route titles, your answers to offers to set off again, your participation in private club seasons and their pauses, your participation in matches between clubs and your opinions, your answers to club meet-ups, your declared attendance and the sessions you linked to them, your messages, your coaching links and your membership of a guild (if you were its leader, it passes to the longest-standing member).</li><li>Your place in a Crew and your invitations to a Crew, the outings you suggested, your answers to outings and the sessions you linked to them, your replies under shared sessions, the sessions you suggested, your results in shared challenges and your sport profile.</li><li>The measures you chose for a cairn, the days you noted them and the people you showed your figure to.</li><li>The tracks shown to your friends with your shares.</li><li>The sending identifier of your phone, your alert choices and the alerts being prepared.</li><li>Your support requests, your appeals, your bug reports and your contact messages.</li><li>The technical copies of your messages in the audit log.</li><li>Your account data stored on your device.</li></ul>
<h2>What is kept, without your identity, and for how long</h2>
${table("Table", ["Data", "What remains", "Period"], [
  ["Usage statistics", "anonymous events", "13 months"],
  ["Technical copy of billing events", "technical identifiers; the content of the event is emptied when the account is deleted", "13 months"],
  ["Moderation decisions", "type and date of the decision and the reason written by the administrator, without your identity", "24 months"],
  ["Administration logs, anti-cheat signals, processed reports", "traces without identity", "12 months"],
  ["Marker of the deleted account", "a fingerprint of its identifier, the date and the way it was deleted, without a name or an email, so that a backup does not bring it back", "45 days"],
  ["Texts written for a club or a guild (name, description, events, seasons, trophies)", "the text, with no link to your account. Your announcements are erased", "kept with the group"],
  ["Referrals and prize draws", "a code, a date and numbers", "kept, without your identity"],
  ["Stones laid on what a Crew builds", "a total, without a name, a date or an inscription", "as long as the build exists"],
  ["Game balance ledger (amounts, types of operation)", "without identity or text", "kept: it guarantees the fairness of the game for the other players"],
])}
<p>These periods are applied automatically every day. Encrypted backup copies, made every night and stored in the European Union, still contain your account for a while: they are erased after about 31 days. They are only used to repair a failure or a loss of data. The technical backups of the database provider expire on its own schedule. Payment for a subscription is handled by Google Play (or, for an older subscription, by the provider named on your receipt), which keeps its data according to its own legal obligations. In the free version of the Android app, your advertising choice and the advertising ID are handled by Google and the Android settings: deleting your TITAN account does not erase them. You can reset or delete this ID in the Android settings.</p>
<h2>Your other rights</h2>
<p>Access, export, rectification, objection: see the <a href="${R["/legal_privacy"]}">privacy policy</a>. You can also lodge a complaint with the CNIL (cnil.fr), the French data protection authority.</p>`,
    }),
  };

  /* ------------------------------------------------------------------ Privacy policy */
  const privacy = {
    gabarit: "legal",
    title: "Privacy policy | TITAN",
    description: "What data TITAN processes, why, for how long, who can see it and how to exercise your rights: private by default, no ads on the website.",
    body: docLayout("/legal_privacy", {
      nav: legalNav,
      h1: "Privacy policy",
      ref: "Version 35 of the French text · updated on 29 December 2026",
      body: `${legalNotice("/legal_privacy")}
<h2>1. In short</h2>
<ul><li>TITAN is <strong>private by default</strong>: your log, your notes and your statistics are visible only to you until you decide otherwise.</li><li>We sell no data. <strong>No ads are loaded on the website</strong>, but the free version of the Android app shows Google AdMob ads: only after you have answered Google’s consent form, never during a session, and never with TITAN+ or a Coach offer.</li><li>Usage statistics are linked to your account only with your consent; you can refuse them entirely.</li><li>You can <strong>export</strong> or <strong>delete</strong> all your data from Profile, at any time.</li></ul>
<h2>2. Data controller</h2>
<p>The TITAN team, an independent project run by Théo and his co-founder. Contact for any question or request about your data: ${mail}.</p>
<h2>3. Data processed and purposes</h2>
${table("Table", ["Category", "Data", "Why", "Legal basis"], [
  ["Account", "Email, identifier, display name, chosen character; if you sign in with Google, the name and email address that Google passes on; the age group you declare (13 or 14, or 15 or older), the version of the terms you accept, and their dates", "Create the account, sign you in, display you, respect the minimum age", "Performance of the service"],
  ["Sports log", "Sport, date, measures (distance, duration, sets, loads, grades), how it felt, notes, statistics of an imported watch file, GPX, TCX or FIT (its track is kept only if you ask for it). If you import your history into the Android app from the activities.csv file of a Strava export: for each past session, the date, the sport, the duration, the distance and the activity identifier, which avoids importing it twice (the file is read on your phone and is not sent)", "Log, records, analyses, progression", "Performance of the service, at your initiative"],
  ["Health data (optional)", "The heart rate, as the average of a session or for each point of a track you keep, the discomfort noted before and after, the weekly check-in (fatigue, energy, sleep, motivation); your consent or refusal, with its date", "Show them to you in your log; show your coach the check-in you choose", "Explicit consent, asked for separately, which can be withdrawn at any time"],
  ["Phone steps (Android, iPhone)", "The TITAN step counter reads your phone’s sensor (Android: “physical activity” permission; iPhone: “Motion & Fitness” access, without Apple Health). The step counts per day stay on your phone; no step from the TITAN counter is sent to our servers", "Show your steps and your history on your phone", "Consent (you turn the counter on, you can turn it off)"],
  ["Health Connect (Android)", "If you connect it: a number of steps per day and, for the exercise sessions you choose to import (one by one over the last seven days, or all those of a period of 30 days at most when you ask for a catch-up and confirm it), the type of exercise, the start and the end; the title is shown on your phone without being sent. TITAN reads neither heart rate, nor sleep, nor calories, nor weight, nor location, and writes nothing to Health Connect", "Show your steps on all your devices (they give neither XP nor credits) and add the sessions you chose to your log", "Consent, which can be withdrawn at any time"],
  ["Garmin", "If you connect Garmin: the Garmin identifier linked to your account, encrypted access tokens, summaries of your activities (sport, date, duration, distance). If you separately allow Garmin steps when they are available, TITAN also receives the daily total and the period of the reading. No heart rate, sleep or continuous health data is kept", "Add your Garmin activities to your log only once and, if you choose, move the Titan Trails forward from your verified steps", "Consent, which can be withdrawn at any time (TITAN also removes itself at Garmin)"],
  ["Location (GPS)", "During a GPS session that you start: in the Android app, precise location in the foreground, with a visible notification; on the website (GPS outing page), the browser’s location, only while the page is open, kept in that browser until you save the session. The recorded track is kept in your route library, strictly private: never shared, can be deleted route by route, exported and deleted with your account (3,000 points and 200 routes at most). A route can carry the name you give it, its origin (recorded, imported or planned) and the figures summarising the outing. If the feature is on, a track also keeps your pauses, and you can ask to keep the one of a watch file with what it holds for each point: elevation, cadence, power, laps and, only with your consent to health data, heart rate. Personal places: the name, the category, the position and the note you enter to find a place again (water point, shelter, bike workshop…), 300 personal places at most, strictly private: never shared, can be deleted one by one, exported and deleted with your account. If the outing map is turned on. Private zones: the name, the position and the radius of the places you want to hide, five at most; TITAN removes them from every track you share, and takes back the route you had already placed in a proposed outing or a challenge if a new zone crosses it. A technical key that belongs to your account is used to prepare the tracks you share, always in the same way. Followed stretches: the name, the sport and the line, thirty at most, to compare your passages. Only you see them; they can be deleted one by one, and are exported and deleted with your account", "Distance, duration and elevation gain of the session, and seeing your route on the map again", "Consent (location permission), at your initiative"],
  ["Progression", "XP, level, credits, mastery, cadence, campaigns, badges, collection, equipped appearance", "Run the progression and keep it fair", "Performance of the service; legitimate interest (anti-cheat)"],
  ["Memory of your practice (Android app)", "Letters to yourself: the message (500 characters at most), the chosen delay (3, 6 or 12 months), the delivery date and a snapshot of your practice at the time of writing (minutes of effort and active days over 30 days). Life chapters: the title you give a period (60 characters at most) and its dates. Claimed kept weeks: the week, your active days, your cadence and the credits received", "Deliver your letter on the chosen date, tell your periods in figures, credit a kept week only once", "Performance of the service, at your initiative"],
  ["Session templates and your own exercises (if the feature is turned on)", "Session templates you keep: their name, their sports, their exercises and what you plan (sets, repetitions, loads, durations, distances, rest). What you had planned also stays in the recorded session. Exercises you create: their name, the muscle, the equipment and your note (200 characters at most)", "Prepare your sessions and find them on each of your devices", "Performance of the service, at your initiative"],
  ["Performance laboratory (if the feature is turned on)", "Laboratory settings: the order of your analyses, the analyses you build and the words you write for your report (600 characters at most). Figures taken from your tracks: distances, durations, slopes, power and, only with your consent to health data, heart rate; no position. The PDF report is written on your device and is not sent", "Answer your questions about your training and find your settings on each of your devices", "Performance of the service, at your initiative; explicit consent for heart rate"],
  ["Optional ad in the Workshop (iPhone app, if the feature is turned on)", "For each video watched to the end: the identifier of the view and the placement passed on by Google, the date, the result and the credits received", "Credit a view only once, three a day at most", "Performance of the service, at your initiative"],
  ["Sync tracking", "For Health Connect and Garmin: the date of each reading or of each delivery received, the period read, its result (successful, no new session, interrupted, failed or refused, with its code), the number of sessions read, imported, linked, already present or set aside with their reason, and who removed the access (you or the provider). No session value beyond those of the log. The last 60 readings of each source are kept", "Show you in the Sources centre where a source stopped, resume the missing period without importing anything twice", "Performance of the service, at your initiative"],
  ["Error report (app, only if you tap “Send a report”)", "The system (Android or iPhone), the TITAN version, the name of the screen and the kind of error. TITAN counts how many times a day the same error is reported. No account, message or session is recorded in it", "Find and fix a screen that is not displayed", "Consent (you tap the button)"],
  ["History imports", "History imports: the name and fingerprint of the imported file, its format, its number of lines, the result of each line (added, matched with a session already in the log, already imported or ignored with its reason), the end date and, if you remove it, what the removal did. The file itself is not kept", "Resume an interrupted import, show you its report on every device, remove a batch without touching your other sessions or your corrections", "Performance of the service, at your initiative"],
  ["My logbook (when the feature is open)", "My logbook: a random number specific to your account and its date, written in the logbooks TITAN seals for you. To seal one, TITAN reads your sessions and their corrections, your notes, your display name, your level and your adventure, writes the file, signs it and keeps no copy. Your health measures go in only if you ask for it", "Give you a file that can be read without TITAN, show whether it was changed, recognise a logbook of your account when you import it again", "Performance of the service, at your initiative"],
  ["Live session (TITAN LIVE, only if it is open for your account)", "The log of the session lived live, attached to the session: sport and Path, chosen intention, active minutes, markers entered during the session (sport-specific counters; discomfort noted before and after, if you fill it in), missions completed, distance and elevation gain if the session is tracked by GPS. Your world: resources, Base Camp buildings and finds", "Move a cosmetic world forward from your sessions, without XP or credits", "Performance of the service, at your initiative"],
  ["Atlas (if the feature is turned on)", "Your game: the look of your character (cape, drawn walking aid, name if you write one), your choices, the places opened, the objects found, the marks you leave and the log of your moves. Your Momentum: the active days counted each week, taken from your sessions. The walking aid is a choice of drawing: TITAN infers nothing about you from it", "Let you play the adventure and find it on each of your devices", "Performance of the service, at your initiative"],
  ["Community", "Friend code, requests, friendships, blocks, shared Moments, encouragements, challenges (including a challenge opened through a link you send: the person who accepts it takes part without becoming your friend), TITAN Duo and its result, personal invitation links you create (dates and status, never the link itself), rope teams of the Great Rope Team and route titles earned, offers to set off again after a rope team and your answers (accept or decline), participation in expeditions, seasons and shared quests, guild and messages, clubs and announcements, private club seasons (your chosen participation, your pauses, your departure and your counted active days; the seasons you organise if you administer the club; the other members only read totals, from 3 participants), matches between clubs (your chosen participation, your departure, your active days counted up to your share and your opinion on the score; the matches you propose, accept or decline if you administer the club; your club only reads its totals and the other club only the name of your club, its number of participants and its rate, from 3 participants and settled every night), club meet-ups (your answers, the place you are waiting for when it is full, your reminders if you ask for them, your declared attendance and, only if you choose to, the session from your log that you link to the review; the meet-ups you organise if you administer the club; members only read numbers of answers, only administrators see who answered what, the exact place is shown only to those who are coming, hesitating or waiting for a place, and the review only gives totals from 3 linked sessions), faction, goal of the day, votes", "Social features and moderation", "Performance of the service; legitimate interest (safety)"],
  ["Crew (if the feature is turned on)", "Your place in a Crew of 2 to 10 people: your active days of the week, your stones laid on what you build together, your weeks of pause, the inscription or decoration you choose, the invitations to a Crew that you send or receive. The members see your days, never your durations or distances. During a pause they read “At the hut”: only you see until when. The word you choose to leave your contacts on a cairn of the Atlas", "Build something together", "Performance of the service, at your initiative"],
  ["Cairn and chosen measure (if the feature is turned on)", "The sport and the measure you choose to note for four weeks, the days you noted it and one word: noted, equalled or improved. The members of your Crew read your sport, your measure and that word. Your figure is stored here and shown only to the people you choose, one by one; it is erased as soon as you take it back. No weight, no calories, no body measurement", "Move forward together in different sports", "Performance of the service, at your initiative"],
  ["Track shown to your friends (if the feature is turned on)", "Only if you turn on “Montrer le tracé” (show the track), which is off for every new share and reserved for accounts that declare 15 or over: a drawing that our server prepares from the recorded track. It has no place, no scale, no time and no altitude, and your private zones are always removed from it. “Cacher le point de départ” (hide the starting point) is ticked in advance: at least 300 m around the start, the finish and any stop of five minutes or more are removed too, and your shares of that outing tell the distance, duration and pace of the visible part. Your start is hidden on the drawing, it is not impossible to find: your group and your challenges read your real distances and durations, so does your public profile if you show your totals there, and over time a very attentive person could guess where you start. If you untick it, your friends see the track with its start and finish. The recorded track is never sent to your friends. You can take the drawing back at any time. Someone who knows the area well may recognise a path by its shape", "Show an outing to your friends", "Performance of the service, at your initiative"],
  ["Outings (if the feature is turned on)", "Outings you suggest: the sport, the area, the day, the time, the duration, the pace and the number of places, read by the people invited. The exact place, your note and the route are shown only to those who are coming. Your answer to an outing and the session you choose to link to it", "Organise an outing between people who know each other", "Performance of the service, at your initiative"],
  ["Replies and shared challenges (if the feature is turned on)", "Replies you write under a shared session (280 characters at most), sessions you suggest to a contact and their answer, shared challenges: their sport, their length, your result and the session it comes from. For a challenge on the same route, your time is shown only if you ask for it", "Encourage and challenge each other", "Performance of the service, at your initiative"],
  ["Sport profile (optional, if the feature is turned on)", "Sport profile: up to six sports, your rhythm, what you are looking for and a region you write, never a position. It is private to begin with: you choose to make it visible to your contacts. Another choice, also off to begin with, compares your regularity with theirs, at five days a week at most", "Find people to move with among your contacts", "Consent, which you can withdraw at any time"],
  ["Alerts on your phone (app, if you allow them)", "A sending identifier specific to your phone, its system and your language; the reasons chosen and the number of alerts per day; for each alert, its reason and its date. The alert contains no name, no message and no session", "Tell you about a reply, an invitation or an outing", "Consent, which you can withdraw in TITAN or on your phone"],
  ["Coaching", "Invitations (fingerprint of the code), links, chosen scope, suggestions and their status, follow-up messages, the coach’s session templates, the athlete’s weekly check-ins (fatigue, energy, sleep and motivation rated from 1 to 5, short note), passed on to the coach only if the athlete chooses to", "Follow-up between an athlete and their coach", "Performance of the service, with the athlete’s explicit consent"],
  ["Public profile", "Only the blocks you turn on (name, level, totals, sports, distinctions)", "Athlete card reachable through a link", "Consent (off by default)"],
  ["TITAN+", "Subscription identifiers and purchase token (Google Play; historical provider for existing rights), product, status, test or verified purchase, renewal or end dates", "Verify the purchase on the server side, activate, restore and manage access rights", "Performance of the contract"],
  ["Support", "Category, message, reply email address and, if you attach them, technical information (system, browser, type of device, network state)", "Answer your request and follow up on it", "Performance of the service; legal obligation for the exercise of your rights"],
  ["Advertising (Android app, free version, since version 2.0)", "Your choice in Google’s consent form and, depending on that choice, the phone’s advertising ID, the IP address (from which Google can infer an approximate location), technical data about the device and your interactions with the ads, processed by Google AdMob. TITAN does not read this identifier and requests no ad for an account that has not declared 15 or older", "Show the ads of the free offer and limit their number", "Consent, collected through Google’s form"],
  ["Usage statistics", "Product events (list in §6), page, date", "Improve TITAN", "Consent, or anonymous measurement without an identifier"],
  ["Security", "Technical logs, IP address at our providers, reports (reason, detail you write, copy of the reported content)", "Protect accounts, prevent fraud", "Legitimate interest"],
])}
<h2>4. Who sees what</h2>
${table("Table", ["Data", "You", "Your accepted friends", "Coach (if you allow it)", "Public profile (if turned on)"], [
  ["Sessions and measures", "Yes", "No", "Depending on your scope", "No (totals only, if chosen)"],
  ["Session notes", "Yes", "No", "Only if you allow it", "Never"],
  ["Level, activity of the week", "Yes", "Depending on your privacy settings", "—", "If you turn it on"],
  ["Moments", "Yes", "Those you share", "—", "No"],
  ["Effort rating (from 1 to 10)", "Yes", "No", "Only if you allow it, coach by coach", "Never"],
  ["Weekly check-in (fatigue, energy, sleep, motivation)", "Yes", "No", "Only the check-in you choose to share", "Never"],
  ["Heart rate, discomfort, weight, GPS", "Yes (if entered)", "Never", "Never", "Never"],
  ["Session templates and your own exercises", "Yes", "Never", "Never", "Never"],
  ["Performance laboratory", "Yes", "Never", "Never", "Never"],
  ["Active days and stones of your Crew", "Yes", "Only the members of your Crew", "No", "Never"],
  ["Figure of the measure chosen for the cairn", "Yes", "Only the people you choose, one by one", "No", "Never"],
  ["Drawing of an outing, without place or scale", "Yes", "Only with a share where you chose it", "No", "Never"],
  ["Exact place and route of an outing you suggest", "Yes", "Only those who are coming", "No", "Never"],
  ["Sport profile, regularity", "Yes", "If you turn it on", "No", "Never"],
  ["Letters to yourself, life chapters, TITAN LIVE world, Atlas", "Yes", "Never", "Never", "Never"],
])}
<p>The settings are in Profile &gt; Settings and Profile &gt; Public profile. Changing a setting applies to the following reads; it cannot erase what a person has already seen.</p>
<h2 id="sante">5. Sports and health data</h2>
<p>Your log can reveal information about your physical condition. It is used only for your log, your analyses and your progression. It is never used for advertising, never sold, and never shown in the social spaces. Avoid entering diagnoses, treatments or medical documents in the notes. TITAN is not a medical device.</p>
<p><strong>Three optional pieces of information are health data</strong>: the heart rate, noted by you or read in a watch file, the discomfort noted before and after a session, and the weekly check-in. TITAN asks for your consent separately, before the first one. If you refuse, they are not sent and everything else works. You can change your mind in Settings &gt; Privacy, and at the same time erase the values already noted in your sessions and in your tracks. When a session is corrected, TITAN also keeps its previous version: to erase a value there, or a past check-in, write to us. An older version of the Android app does not ask this question yet: update it.</p>
<p>The weekly check-in of a follow-up (fatigue, energy, sleep and motivation, rated from 1 to 5, with a short note) is an optional self-assessment. It is passed on to your coach only if you choose to, check-in by check-in, and you can withdraw this sharing.</p>
<p>The effort you rate after a session, from 1 to 10, is not passed on to your coach. When the feature opens, you will be able to share it, coach by coach: this choice is off to begin with. It includes the sessions already rated since the start date of your sharing. You can withdraw it at any time, and the effort is then no longer passed on.</p>
<p>“My sports career” is calculated from your own log: it sends nothing more. TITAN neither records nor estimates your calories. Steps are never sessions nor session kilometres, and a session is counted only once, whatever its source.</p>
<h2>6. Usage statistics</h2>
<p>These statistics concern the website and the web app; the Android app sends none. Three situations. Signing up by email starts from a refusal; you can change this choice at any time in Profile &gt; Settings:</p>
<ul><li><strong>Consent</strong>: events are linked to your account to understand journeys (for example, how many people log a second session), with the source written in the link you opened (utm_source), if it has one.</li><li><strong>No answer yet</strong>: anonymous counting, with no account or device identifier, and no referrer.</li><li><strong>Refusal</strong>: nothing is sent.</li></ul>
<p>Possible events: sign-up, onboarding completed, first and second session, goal created, record broken, campaign started or advanced, challenge joined, weekly recap viewed, TITAN+ payment opened, TITAN+ activated, search or filter in the sports catalogue, comparison or review viewed, review exported, analysis view created, renamed, opened or deleted, information page opened, support opened, support category chosen and result of sending, Progress page opened (once a day at most), first session without an account, share preview opened, share image created or not, share sheet opened. The only properties accepted are categories (sport family, sport identifier, step, source, offer, world, chapter, type of view or share, number, category and result of a support request). Never health, weight, GPS, notes or free text. If you answer the optional question “Comment as-tu connu TITAN&nbsp;?” (How did you hear about TITAN?), your answer, one out of six, goes with the “onboarding completed” event; it is neither kept on your device nor added to your profile. After a refusal, the question is not asked. Retention: 13 months at most.</p>
<p><strong>Google Analytics 4 (GA4)</strong>: optional audience measurement, separate from TITAN’s internal statistics, only after explicit consent through the banner or the “Gérer la mesure d’audience” (manage audience measurement) button. Public measurement ID: G-WYXQPP00H2. Before consent or in case of refusal, no Google Analytics tag is loaded. If you accept, Google receives a visit and the page address without URL parameters or fragment. Google also receives where the visit comes from: on public pages, only the domain of the site you come from, without search terms or the full address; and, if the link you opened carries them, the campaign name, its source and its medium (utm_campaign, utm_source, utm_medium), 40 characters at most each. Consent given before version 24 of this text does not cover this origin: the question is asked again. We do not send your TITAN identifier, your training, your Garmin data, your health condition or your notes to GA4. You can withdraw your consent at any time with “Gérer la mesure d’audience”; the browser erases the identifiable GA cookies and reloads the page to stop the tag. With consent, we also measure clicks to start or sign up, the start of registration form entry and interactions with examples and calculators, without sending entered values. A local account creation marker is used for up to 24 hours to recognise confirmation. Three events with no associated data may also be sent, only once per browser: sign-up, first confirmed session, second confirmed session. Google may process the data outside the EU under its own terms. Data linked to a cookie identifier is kept there for the period set in Google Analytics 4 by the publisher, then erased by Google; aggregated reports do not contain this identifier.</p>
<h2>7. Providers and transfers</h2>
<ul><li><strong>Supabase</strong>: database, authentication and server functions.</li><li><strong>Netlify</strong>: hosting of the website and the functions.</li><li><strong>Resend</strong>: sending support reply emails.</li><li><strong>GitHub (United States)</strong>: every night, and before a change to the database, a temporary GitHub machine reads the database, makes a backup copy, checks that it can be restored, then encrypts it. The machine is erased afterwards and GitHub does not keep the copy.</li><li><strong>Cloudflare (backups)</strong>: keeps these encrypted copies in the European Union. Cloudflare does not have the key and cannot read them. They are only used to repair a failure or a loss of data.</li><li><strong>Google (sign in with Google)</strong>: only if you choose this way of signing in; Google passes your name and email address to TITAN.</li><li><strong>Google Analytics 4</strong>: optional visit measurement after separate consent; Google scripts loaded only after acceptance, cookies managed through the “Gérer la mesure d’audience” button.</li><li><strong>Google Play</strong>: payment for TITAN+ in the Android app; TITAN never sees your bank details. A test, gifted or manual access does not prove a payment.</li><li><strong>Historical payment provider</strong>: processing of events and rights of former subscriptions; no new web purchase is currently offered.</li><li><strong>Route calculation</strong> (if the feature is turned on): the start, finish and waypoints you enter, or the start and length of a loop, are passed on by our servers to the route calculation provider named on screen, without your identity: neither your account, nor your email address, nor your device’s address. TITAN does not keep these points; you then choose whether or not to save the route obtained.</li><li><strong>Useful places</strong> (if the feature is turned on): the requested area (a place and a radius, or the surroundings of a route) is passed on by our servers to the OpenStreetMap data service named on screen, without your identity. The places shown (water, toilets, shelters, bike repair…) come from OpenStreetMap, with the date of their last change; TITAN does not keep your search.</li><li><strong>Base map</strong> (if the outing map is turned on): TITAN makes its own map and hosts it with Cloudflare. Your device asks it for the pieces of map to display: Cloudflare receives your device’s address and the pieces requested, which give an idea of the place displayed. Your track, your account and your private zones are never passed on to it.</li><li><strong>Expo</strong> (650 Industries, United States; app, only if you allow alerts): passes the alert on to Google or Apple, which shows it on your phone. Expo receives the sending identifier and a general text, without your identity or your activity.</li><li><strong>Google AdMob</strong> (Android app, free version): shows the ads. With your consent (Google’s European form), Google and the advertising partners named in that form may use your phone’s advertising ID and technical data (IP address, device model). If you refuse, the app works in the same way and the ads shown, if any, are not personalised. TITAN sends Google neither your log, nor your sessions, nor your location. You can change your choice at any time in Profile &gt; Privacy, or reset or delete the advertising ID in the Android settings.</li></ul>
<p>Some providers may process data outside the European Union, under their contractual commitments (standard contractual clauses) and their security guarantees. No data is passed on to brokers or social networks. The only advertising network used is Google AdMob, in the free version of the Android app, as described above.</p>
<p>Health Connect and Garmin are not TITAN providers: they are sources you choose to connect. TITAN reads there what you have allowed and sends them no data from your log. If the Android app offers you a base map under your routes (off by default), turning it on sends the area displayed and your IP address to the map provider named on screen.</p>
<h2>8. Retention periods</h2>
${table("Table", ["Data", "Period"], [
  ["Account, log, progression", "As long as the account exists. Immediate deletion at your request; encrypted backups already made expire after about 31 days."],
  ["Declared age, accepted terms, consent or refusal for health data", "As long as the account exists"],
  ["Sign-up never confirmed and empty", "30 days"],
  ["Account with no activity at all (sign-in, app session, training session)", "3 years, unless a TITAN+ subscription is running"],
  ["Discussion messages", "48 to 72 hours depending on the space"],
  ["Messages of a follow-up between a coach and an athlete, check-ins, session templates", "As long as the account exists (500 messages at most per follow-up); a thread can no longer be read once the follow-up ends"],
  ["Usage statistics", "13 months"],
  ["Support requests", "6 months; 13 months for a payment or a refund; 12 months for the exercise of your rights"],
  ["Technical copy of billing events (the payment itself is with Google Play or the historical provider)", "13 months; the content of the event is emptied if you delete your account"],
  ["Administration and audit logs, anti-cheat signals, processed reports", "12 months"],
  ["Moderation decisions and settled appeals", "24 months; if you have deleted your account, your identity and the details of the reports are removed (the reason written by the team is kept)"],
  ["Verification requests and your answers", "12 months"],
  ["Settled reward holds", "3 months"],
  ["GPS routes, personal places, steps, Garmin link and activities", "As long as the account exists; a route or a personal place can be deleted individually, a source can be disconnected in Profile"],
  ["Private zones and followed stretches", "As long as the account exists; each can be deleted individually"],
  ["Session templates and your own exercises", "As long as the account exists; each can be deleted individually. Of a deleted template or exercise, its identifier and the date remain for 90 days, without its content, so that another device does not bring it back"],
  ["Performance laboratory", "As long as the account exists; the figures of a track are deleted with it, and its heart rate as soon as you withdraw your consent"],
  ["Letters to yourself, life chapters, claimed kept weeks, optional ads watched, TITAN LIVE world, Atlas", "As long as the account exists; a life chapter can be deleted individually"],
  ["Crew, outings, replies, suggested sessions, shared challenges and sport profile", "As long as the account exists. You can delete a reply, cancel an outing and empty your sport profile whenever you want. After the account is deleted, only the total number of stones of a build stays, with nothing that points to you"],
  ["Cairn: chosen measure, days noted, word and figure shown", "Four months after your choice. Then, or as soon as you delete your account, only a number of stones stays, with nothing that points to you"],
  ["Track shown to your friends with a share", "90 days at most. Before that, it disappears as soon as you take it back, delete the share or your account, or add a private zone that changes it. It is no longer shown if you declare that you are 13 or 14, and it never comes back by itself: you show it again, session by session"],
  ["Alerts on your phone: reason and date", "30 days at most"],
  ["Sending identifier of your phone", "Until you sign out or delete the account"],
  ["Game balance ledger (amounts, types of operation)", "Kept without identity or text after the account is deleted"],
  ["Log of social actions (friendships, blocks)", "90 days"],
  ["Technical sync reports between your device and your account", "90 days"],
  ["Error reports of the app (a count without an account)", "90 days"],
  ["Marker of a deleted account", "45 days, then erased automatically: a fingerprint of its identifier, the date and the way it was deleted, without a name or an email, so that a backup does not bring it back"],
  ["Texts written for a club or a guild (name, description, events, seasons, trophies)", "Kept with the group. If you delete your account, they are no longer linked to you"],
  ["Referrals and prize draws", "Kept. If you delete your account, a code, a date and numbers remain, without your identity"],
  ["Encrypted backup copies", "About 31 days. What you delete, including your account, disappears from them within this time"],
  ["Technical backups", "With the database provider, on its own schedule"],
])}
<p>These periods are applied automatically every day. When you delete your account, what you produced (sessions, goals, messages, bug reports, requests) is erased and what must remain for security no longer keeps your identity. Details and steps: <a href="${R["/supprimer-mon-compte"]}">Delete your account</a>.</p>
<h2>9. Storage on your device</h2>
<p>TITAN keeps on your device: your session (sign-in), the sessions waiting to be sent (for offline mode), your drafts, your Atlas game, your preferences, your privacy choices (including your consent for health data), the page or invitation opened before creating your account (7 days at most, erased once it has been used) and, if you turn on the TITAN step counter, your step history. In the Android app, voice announcements (GPS outing, live session) use the phone’s text-to-speech, without recording anything; the image of a session to share is created on your phone and TITAN sends it nowhere, you choose the app that receives it; a history import in progress keeps the sessions that remain to be sent on the phone. The website and the web app use no advertising tracker; with your consent, Google Analytics sets its measurement cookies (§6). In the free version of the Android app, the Google AdMob kit stores your consent choice and may, depending on that choice, use the phone’s advertising ID (§7). Clearing the website’s data deletes this local copy, not your account data; sessions not yet sent would be lost.</p>
<h2>10. Your rights</h2>
<ul><li><strong>Access and portability</strong>: Profile &gt; Export all my data (JSON) and Export my log (CSV).</li><li><strong>Rectification</strong>: edit a session, your name or your settings in the app.</li><li><strong>Erasure</strong>: Profile &gt; Delete my account. Permanent deletion of the account data.</li><li><strong>Objection, restriction, withdrawal of consent</strong>: in the settings (health data, usage statistics, “Gérer la mesure d’audience” button for Google Analytics, “Manage my advertising choices” in Profile &gt; Privacy of the Android app, disconnecting Health Connect or Garmin), or by writing to ${mail}.</li></ul>
<p>We answer within one month. You can lodge a complaint with the CNIL (cnil.fr), the French data protection authority.</p>
<h2>11. Minors</h2>
<p>TITAN is open from the age of ${ETAT.age.minimum}. When you create the account, you declare your age group: 13 or 14, or 15 or older. If you are younger, you cannot create an account. Under 15, ask a parent for their agreement. Minors use TITAN with the agreement of an adult who is their legal representative, in particular for the social features. Profiles stay private by default for everyone.</p>
<p>No ad is requested for an account that has not declared 15 or older. An older version of the Android app does not ask for the age yet: update it.</p>
<h2>12. Security</h2>
<p>Each account’s data is isolated by access rules in the database. Rewards, purchases and sharing are validated by the server. No secret key is present in the app. If you suspect a breach, write to us immediately.</p>
<h2>13. Changes</h2>
<p>This policy evolves with the product. Important changes are announced in the app and in the ${frLink("/changelog", "What’s new page", t)}.</p>`,
    }),
  };

  return {
    chrome,
    ogImageAlt: "TITAN — Your real sport. Progress that lasts.",
    pages: {
      "/": { ...home },
      "/debuter-titan": { title: "Getting started with TITAN: 2 minutes and a first session", description: "Choose your sports and your cadence, log a first session, read your HQ and your week: the first-day guide to TITAN.", ...start },
      "/service": { ...support },
      "/supprimer-mon-compte": { ...deletion },
      "/legal_privacy": { ...privacy },
    },
  };
}
