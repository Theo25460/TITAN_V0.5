# TITAN — « Grand air », the visual system

For current web app conventions see [§11](#11-web-app-conventions--18-december-2026).

One TITAN on Android, iPhone and the web. Sections 1 to 4 describe the charter chosen by the owner on 28 December 2026 (mission F39):
« Grand air » by day, « Relief » by night. Every value lives in `design/jetons.json`; `node tools/build-jetons.mjs` writes
`css/titan/jetons.css` and `mobile/src/theme/tokens.ts`. Nobody edits those two files. Product intent lives in `PRODUCT.md`; the screens
already redrawn are ticked in `docs/human-design-iii/ALLURE.md`.

The idea in one sentence: **a clear ground where the outing of the person is the picture, ink for the words and the actions, and one accent
for the trace**. Cards are not the structure of a page.

## 1. Colour

Two modes, the same names. The phone or the browser decides; Réglages, Apparence forces one (`data-theme` on `<html>`, key `titan_theme_v1`;
`mobile/src/theme/apparence.ts`). The game keeps its night: `data-theme-fixe` on a page, `.nuit` on a block.

| Token (web / native) | Light | Dark | Use |
|---|---|---|---|
| `--fond` / `bg` | `#FFFFFF` | `#0F2A31` | The ground of every page |
| `--creux` / `bg2` | `#EEF2EF` | `#173841` | What is touched or filled |
| `--creux-2` / `bg4` | `#DDE4E1` | `#234A55` | Pressed, the track of a bar |
| `--encre` / `tx` | `#13242A` | `#F0F5F1` | Text, filled buttons, the active entry |
| `--encre-2` / `tx2` | `#3E4E54` | `#C8D8D7` | Every secondary text: 6.5:1 at least on every ground |
| `--cyan` / `cy` | magenta `#B8107A` | lime `#D7F25A` | The accent: the trace, the current week, what moves on, what waits |
| `--citron` / `signal` | ink | lime | « I record », the plus of the navigation |
| `--ambre`, `--ambre-creux` / `am`, `amBg` | `#835300` on `#F9F0DE` | `#F4C25E` on `#2B3A34` | A record: a veil, never a flat block |

`cyan` and `citron` keep the names of the former charter: their value changed, not the files that read them.

- **The accent is a line, never a surface.** One thing at a time wears it. No row of red peaks, no large red or coral area.
- Four spaces share the ink; only Aventure keeps its moss (`--e-aventure`).
- The colours of the sport families are for data only: an icon, a bar, a cell.
- Text on a colour is that colour's ink. `tests/jetons.test.mjs` measures every pair in both modes.

## 2. Type

Archivo only (OFL): a variable font on the web, four static cuts in the application (`design/jetons.json`, `polices`).

| Voice | Width | Weight | Use |
|---|---|---|---|
| Text | 100 | 400, 500, 600 | everything that is read, titles included |
| Number | 92 | 560 | times, distances, levels, counts, in tabular figures |

A screen title is 24 px, a section 20, a row 16, a detail 14, an axis 12. A figure is 24, 28, 44 or 72. No heavier weight, no narrow title,
no uppercase label above a heading.

## 3. Shapes and surfaces

Radii are 6, 12 and 16 px. Portraits and the plus of the navigation are round. Content sits on the ground; a hairline separates two rows; a
filled block says « this is the priority » or « this is a record », two at most on a screen. No shadow, no gradient, no block in a block.
The past is a row of thin bars, the current week in the accent, an empty week as a dot (`crete` on the web, `Ridge` in the application).

## 4. Navigation

- **Phone**: the portrait, the title, the bell; the five entries at the bottom. The views of a tab are words on a line, the open one underlined.
- **Computer**: one column, as high as the window. The new session, then the pages in four groups (Accueil, Progrès, Communauté, Toi), and the
  account at the bottom. The rows breathe with the height; from 1,040 px high, the last twelve weeks take the room that is left.

## 5. « Le programme »

TITAN's signature figure: the practice laid out like the schedule of a sports meeting. One line per sport, one column per
day (a week) or per week (a period).

- Data: `js/core/program-grid.js` (`TitanProgram.week`, `.span`, `.describe`), shared unchanged by both clients. Minutes
  come from the journal's own function, family and label from the sports catalogue.
- Renderers: `js/app/program.js` (`TitanProgramView.week/span/html/legend`, an HTML string) and
  `mobile/src/components/ProgramGrid.tsx`.
- A cell is inked in the colour of the sport's family at four strengths (opacity 0.34, 0.56, 0.78, 1): for a day, under
  20 min, 45 min, 75 min, beyond; for a week, under 1 h, 2 h, 4 h, beyond.
- A day still to come in the usual week is a dashed frame. A past day without a session is a small dot. Today's column
  (or the current week) is marked in the space colour. Rest is never drawn as a fault.
- Beyond the maximum number of lines the rest folds into « n autres sports ».
- The figure is one accessible element (`role="img"`, Android `accessibilityRole="image"`) whose name is a sentence from
  `describe`. Colour is never the only carrier: each line is named, with its sessions and time.

Where it is shown: QG (this week, last week under it when the week is still empty), Progrès (the week of the recap; 12
weeks on a phone and 26 on a wide screen), Profil (« Mes sports », 8 weeks).

## 6. Layout

4 px grid. On a phone: one column, 20 px at the sides. On the web from 1,000 px: the column of the navigation (`--rail`, 236 px), then the page
(`--cadre`, 1,240 px at most). A wide page is composed, never a phone stretched: Accueil and Communauté keep the friends or the week on the right,
Séances opens the chosen session beside the list, the form shows the session as it will read. A page has no dead half.

A session at its start and at its end is one coloured panel: the pale ground of its sport (`teinte-*`), its sign at 96 px, one figure. A record
alone is amber, with the largest figure (104).

A screen with nothing to show gets a drawing, never a pale icon in a circle: contour lines and a starting point, paths that meet, or the lake
(`.vue-lac`, `Lac`). The lake without its route is the only one used on a public card or a picture that is sent: a route there would pass for the
person's own.

## 7. Motion and browser surfaces

Short transitions, no entrance replayed on a data refresh. `prefers-reduced-motion` and TITAN's own « animations réduites » setting cut animations
and transitions. Selection, caret, scrollbars and the focus ring come from the palette.

## 8. Accessibility floor

Text contrast at least 4.5:1 in both modes, controls at 3:1, visible focus, 44 px targets (48 dp on Android), headings in order, no information by
colour alone, text at 200 % and 320 px without overlap.

## 9. Do / Don't

Do

- Put what people did first: the track, the drawing of the measures, the figures. One strong action per screen.
- Set words at width 100 and figures at width 92, both from `design/jetons.json`. The pictures that are shared use the same two (`js/core/share-story.js`).
- Keep the accent (magenta by day, lime by night) for the track and the current thing, amber for a record.

Don't

- No bordered card as the unit of a page, no card in a card, no thick rule above a heading, no grey icon in a disc.
- No large field of magenta or red, no row of peaks. No uppercase tracked label, no gradient text, no glow.
- No word set on a photograph or a view.
- No colour, size or radius written by hand: the tests refuse it.

## 10. How it is checked, and what is still open (17 November 2026, evening)

A page is judged in the state people really get, not in the state a network-cut test sees. Three things made the first preview
look broken while every test was green, and each has a guard now:

- **Stale styles.** `/css` and `/js` are cached seven days and the pages addressed stylesheets by hand-written `?v=` keys; nine
  deployments changed two sheets under the same keys. The build stamps every stylesheet and script with a digest of its bytes
  (`tools/build-public.mjs`, `tests/asset-cache-keys.test.mjs`).
- **Production flags.** The server answers 21 flags on; journeys with the network cut see none. The capture bench answers the
  production set by default (`tools/visual/capture.mjs`, `tools/visual/flags-production.json`).
- **A signed-in account.** `--state connected` installs an established account whose server blocks are answered from fixtures
  (`tools/visual/fixture-connected.mjs`); `tests/e2e/real-account.e2e.mjs` holds thirteen pages at 320, 390 and 1440 px in that
  state.

What changed in the composition that day: the Séance page opens on the sport question whatever the flags, with import on a
switch in the field; optional blocks fold into one list of rows that say where they stand in a line (`.asc-fold`: « Autour de ta
pratique » on the QG, « Plus loin » on the Communauté); a row of actions is `.asc-actions` (it wraps), `.asc-row` is a list row
only; folding sections carry one chevron; public pages open on a flat field of the space colour like the application, with
panels one tone above the ground and no outline.

Reference captures: `docs/design/captures/titan-one/` (manifest with page, width, state, flags and commit; before/after pairs).
They are headless Chromium captures of the built site, not phones.

Still open:

- No screen has been seen on a physical phone, in Firefox or in Safari. A real signed-in account on the real server has not
  been looked at either: creating a test account in production was refused to the agent, so the signed-in state is simulated.
- Most of the app sets its type in px: a root font-size of 200 % enlarges the profile's rem text only, the rest follows the
  browser's zoom (checked at 200 % zoom: no page scrolls sideways).
- Public pages keep uppercase tracked labels above their titles and their own section rhythm; only their head and panels were
  brought to the system.
- The first-visit consent banner covers the lower fifth of a phone until answered.
- Crests for the three highest ranks and the background paintings of TITAN LIVE do not exist yet (see `docs/TITAN_ONE.md`).

## 11. Mission 1 « masterclass » — what was added on the web (17 November 2026, night)

Nothing here adds a token. These are compositions built from the system above; the Android side of each is listed in
`docs/MISSION_2_RELAIS_ANDROID.md`.

- **The status band of the QG** (`.qg-status`). Under the greeting, before the slab: the week on one line (`.qg-pulse`,
  `TitanProgramView.days`) — seven days in the grammar of the programme, each inked in the family that took most of that day,
  then « 2/4 jours actifs » as a figure — and the rank as one row. On a wide screen the two share a row aligned with the two
  columns. A new account has no pulse (« 0/3 » is an empty figure): the band holds the rank alone. The painting of the QG is
  shorter on a phone (236 px) so greeting, week, rank and the action of the day share the first screen.
- **What changed is a sentence** (`.qg-week-change`): under the three figures of the week, « 1 h 33 de plus que d'habitude à ce
  stade de la semaine. », the figure in cyan when it is a gain.
- **The moment after a session** (`.moment-sheet`). The sheet takes the Séance space wherever it opens. Its head and
  `.moment-field` are one flat lime field: the figure that says the session set large in the ink (`.moment-lead`: distance,
  else volume, else time), the other measures on one line under a hairline of ink. A record that fell leads instead and the
  field turns amber (`[data-record]`), with the mark it replaced. Under the field, on the panel tone and under hairlines: the
  confirmed gain as a light cyan figure that counts up over the level bar of the QG (`.moment-climb-bar`: a quieter tone where
  the level stood, the fill where it stands), the week, the mastery, the chapter, one sentence about what comes next. No ring,
  no particles, no box inside the sheet.
- **A beacon lit** (`.av-celebrate-sheet`). The painting of the world edge to edge at the top of the sheet (the guardian's
  portrait for the ninth), the trail of the nine beacons across its foot (`.av-celebrate-trail`: lit in moss, the one just lit
  in amber with its number, the ones ahead as outlines, the guardian as a diamond), the name of the badge in amber.
- **The mission in four lines** (`.av-mission`): what to do, how far, the action, the line of story. What the chapter brings
  and how it is counted opens on a labelled line (`.av-more`); « Détails du chapitre » stays a visible quiet button. The map of
  the world is drawn at nearly the light of its painting (brightness 0.86, a vignette at the edges only).
- **The circle** (`.cm-circle`): on the coral field of the Communauté, the faces of the friends who agreed, their count and
  how many moved today; the line's height is reserved from the first paint.
- **Journal on a phone**: the four totals share one line of row figures (bold, 23–30 px) so the list starts on the first screen.
- **Carrière**: a career figure is a fact and is set in the text colour; cyan and amber keep their meaning.

Motion added: one count-up and one bar on the moment, one beacon settling on the trail. Each has its final state at once under
`prefers-reduced-motion` and TITAN's own setting.

## 11. Web app conventions · 18 December 2026

These conventions replace earlier web guidance on large header fields, metallic surfaces and decorative motion.
They apply from the QG onwards. Keep public layouts, including the index, independent.

- **Hierarchy.** Give the page one short title and one primary action. Put the sport, date and result first.
  Use Archivo, tabular figures, the ground of the charter and thin rules between groups. Reserve the three radii
  for controls, bounded surfaces and dialogs. No decorative corner cuts, contours or entry animations.
- **Colour and art.** Colours follow §1. Let landscapes frame identity and
  carry the story in Aventure. Keep avatars, crests and earned objects. Avoid illustrations behind small figures.
- **Navigation.** Keep first paint and live account updates in `js/app/shell-nav.js`. From 1,100 px the column shows every page (§4). Hide local fallbacks only when it has mounted. Below that, keep the same five
  primary tabs, one secondary panel and contextual shortcuts. Preserve focus return, flag checks and pending counts.
- **QG.** Respect the existing action priority, especially resuming an activity. Show the current week, progression
  and recent sessions before the longer programme. Adapt empty states to the athlete's actual history.
- **Journal.** Keep search, filters and calendar together above the chronological list. Group adjacent dates while
  retaining each row's accessible date. Separate the selected week from rolling totals and pending from confirmed data.
- **Checks.** Review populated and empty screens at 390, 820 and 1440 px, check narrow widths and keyboard focus.
  Preserve larger touch targets during GPS and LIVE sessions. Put common app rules in `css/signature.css` and
  change feature rules in their owning sheet. Check the index independently after shared changes.

The sheets of the spaces, each linked after `signature.css` on its own pages only:
`one-seance-progres.css` (Séance, Prévoir, Journal, Progrès, Records, Carrière, Objectifs), `one-aventure-live.css` (Aventure,
TITAN LIVE). The public pages load only `css/titan/jetons.css` and `css/titan/public.css`, plus their own sheet: `offre.css`
(/titan-plus), `aide.css` (/service), `css/sports-tools.css` (the tools).

Illustrations (see `design/titan-visual-library/global-v2/registry/fusion-20261117.json` for each decision): the four approved
crests are untouched; three true-alpha objects from the owner's Drive are in use (`assets/objects/`: the chest is the reserve
of credits in the Atelier, the relic belongs to Records, the seal to the exploration notebook); the Champion, Titan and
Légende candidates of PR #147 are kept ready and inactive until approved (`BADGES` in `js/app/crest.js`).


## 12. Sport icons (18 November 2026)

Each of the 260 sports has its own glyph (254 drawings of their own, three shared for a stated reason), built from shared parts by
`tools/sport-icons/` into `js/app/sport-icons.js` and copied to Android with the other icons. Same 24 grid and 1.65 stroke as the
interface icons, a 1.1 stroke for texture, at most one mass tinted at 22 %, the athlete placed from joint angles with fixed proportions,
context in the lower band. A glyph takes `currentColor`: the family colour in a list, the ink on a selected chip. The five families have
their own marks (`family-*`). Rules, naming, fallback, how to add a sport and the weakest glyphs: `docs/design/SPORT_ICONS.md`.
