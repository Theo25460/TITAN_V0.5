/* « Partager » (before V2) — the 9:16 story card of a session or a success, drawn on the device at 1080 × 1920.
   What the card shows and where everything sits comes from js/core/share-story.js (shared unchanged with Android): this file
   only gathers the inputs the page already holds, draws the operations on a canvas, and runs the preview sheet. The athlete
   picks a style (Champ, Feuille, Carnet) and what the picture shows (route, week, date, name), then shares the file where the
   browser really supports it, or downloads it. Nothing is uploaded or published by TITAN; no session, reward, visibility or
   profile setting changes here. The route is a shape without map or coordinates. Its ends are hidden (300 m at least) unless the
   athlete asks for the whole trace; the picture then tells the figures of the part it shows. */
(function () {
  "use strict";
  const UI = () => window.TitanUI;
  const T = (cle, v) => window.titanTexte(`profil.image.${cle}`, v);
  const S = () => window.TitanShareStory;

  /* ---------- Inputs: only what the page already holds ---------- */
  const userName = () => {
    const u = window.titanShell?.user?.();
    return u && !u.guest ? u.name || "" : "";
  };
  const confirmedLogs = () => (window.state?.history || []).filter((l) => l && !l.archived_at && (l.syncStatus === "confirmed" || !l.syncStatus));

  /** The week of the session as « le programme » draws it (js/core/program-grid.js), its day and line marked. */
  function weekOf(log) {
    const P = window.TitanProgram, Pr = window.TitanProgress, Sp = window.TitanSports;
    if (!P?.week || !log?.date) return null;
    try {
      const pool = confirmedLogs();
      if (!pool.some((l) => l === log || (l.id && l.id === log.id))) pool.push(log);
      const grid = P.week(pool, {
        start: root.TitanTraining.at(log), now: new Date(), maxRows: 3,
        minutesOf: (l) => (Pr?.minutesOf ? Pr.minutesOf(l).minutes || 0 : Number(l?.details?.duration) || 0),
        familyOf: (s) => (Sp?.familyOf ? Sp.familyOf(s) : "endurance"),
        labelOf: (s) => (Sp?.label ? Sp.label(s) : String(s)),
      });
      const d = root.TitanTraining.at(log);
      return { rows: grid.rows, mark: (d.getDay() + 6) % 7, markRow: grid.rows.findIndex((r) => r.sport === log.sport) };
    } catch { return null; }
  }

  /** The discipline's own measures: the catalogue fields still asked for this sport, and the values of the session. */
  function extrasOf(log) {
    const values = log?.details?.extras;
    if (!values || typeof values !== "object") return null;
    const catalog = window.SPORTS_CONFIG?.[log.sport]?.extraFields || [];
    const fields = window.TitanSportContracts?.entryFields ? window.TitanSportContracts.entryFields(log.sport, catalog, { values }) : catalog;
    // Le nom qui part sur l'image a ses accents ; le champ, lui, garde son nom dans le catalogue.
    return { fields: fields.map((f) => ({ ...f, label: window.TITAN_TEXTES?.accents[f.label] || f.label })), values };
  }

  /** What the sessions before a record were worth, for the summits under the new one. Read once their drawing is there. */
  const marques = (rec) => window.TitanSommets?.marques(rec, window.state?.history || []) || [];
  let demande = null;
  /** The summits of a beaten record (F7), asked for only when an image shows one; without them the card keeps its contour lines. */
  const sommets = () => (window.TitanSommets ? Promise.resolve() : (demande ||= new Promise((ok) => {
    const s = document.createElement("script");
    s.src = "/js/core/sommets.js?v=1"; s.onload = ok; s.onerror = () => { demande = null; s.remove(); ok(); };
    document.head.append(s);
  })));

  /** A session as the moment and the journal sheet show it: the client's own measures and a record it set. */
  function sessionInput(log) {
    const F = window.TitanFormat;
    const M = window.TitanMoment, rec = M?.recordBattu?.(log), dit = rec && M.chiffreDuRecord(rec);
    return {
      sport: window.TitanSports?.label?.(log.sport) || log.sport,
      sportId: log.sport,
      metrics: window.TitanMoment?.metrics?.(log) || [],
      extras: extrasOf(log),
      record: rec ? { label: rec.label, value: F.recordValue(rec.unit, rec.value), previous: F.recordValue(rec.unit, rec.previous.value), hero: [dit.nom, [dit.valeur, dit.unite].filter(Boolean).join(" ")], kind: rec.kind, rec } : null,
      week: weekOf(log),
      date: log.date,
      name: userName(),
      historical: window.TitanEffort?.isHistorical?.(log.date) || Boolean(log.details?.historical),
    };
  }

  /** The route of a session, when the account has one, as the card takes it: { segs, metrics?, whole? }, planar offsets in metres, its
      ends hidden (300 m at least), with the figures of the part shown; `whole`, the same with its start. Null otherwise. */
  async function routeOf(log) {
    try {
      const forme = await window.TitanRoutes?.shapeForSession?.(log);
      const vue = (v) => ({ segs: v.segs, ...(v.partie ? { metrics: window.TitanMoment?.metrics?.(log, v.partie) || [] } : {}) });
      return forme ? { ...vue(forme), ...(forme.entier ? { whole: vue(forme.entier) } : {}) } : null;
    } catch { return null; }
  }

  /* ---------- Drawing the operations of TitanShareStory.layout ---------- */
  const CUTS = {
    display: [800, "condensed"], figure: [300, "extra-condensed"], figureBold: [700, "extra-condensed"],
    text: [400, "normal"], semi: [600, "normal"], bold: [700, "normal"],
  };
  async function fonts() {
    try {
      await Promise.all(['800 condensed 100px "Archivo"', '300 extra-condensed 100px "Archivo"', '700 extra-condensed 100px "Archivo"', '400 40px "Archivo"', '600 40px "Archivo"', '700 40px "Archivo"'].map((f) => document.fonts.load(f)));
    } catch {}
  }
  function setFont(ctx, font, size, tracking = 0) {
    const [weight, stretch] = CUTS[font] || CUTS.text;
    ctx.font = `${weight} ${size}px "Archivo", system-ui, sans-serif`;
    if ("fontStretch" in ctx) ctx.fontStretch = stretch;
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${tracking}px`;
  }
  function ellipsis(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
    return `${t.replace(/[\s,.;:·–-]+$/, "")}…`;
  }
  /** A one-line box: shrunk if the real width is wider than the layout's estimate, then cut. Vertically centred in its line
      height like a line of text in a box (CSS / React Native). */
  function textOp(ctx, op) {
    let size = op.size;
    setFont(ctx, op.font, size, op.tracking || 0);
    while (size > op.size * 0.7 && ctx.measureText(op.text).width > op.w) setFont(ctx, op.font, (size -= 2), op.tracking || 0);
    const t = ellipsis(ctx, op.text, op.w);
    const m = ctx.measureText("Hg");
    const asc = m.fontBoundingBoxAscent ?? size * 0.88, desc = m.fontBoundingBoxDescent ?? size * 0.21;
    ctx.fillStyle = op.color;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = op.align === "right" ? "right" : op.align === "center" ? "center" : "left";
    const x = op.align === "right" ? op.x + op.w : op.align === "center" ? op.x + op.w / 2 : op.x;
    ctx.fillText(t, x, op.y + op.lh / 2 + (asc - desc) / 2);
    ctx.textAlign = "left";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }
  function rectPath(ctx, op) {
    const { x, y, w, h } = op, r = Math.min(op.radius || 0, w / 2, h / 2), cut = op.cut || 0;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    if (r) ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - (cut || r));
    if (cut) ctx.lineTo(x + w - cut, y + h);
    else if (r) ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    if (r) ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    if (r) ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function mark(ctx, op) {
    const k = op.size / 32;
    ctx.save();
    ctx.translate(op.x, op.y);
    ctx.fillStyle = op.bg;
    rectPath(ctx, { x: 0, y: 0, w: op.size, h: op.size, radius: 7 * k });
    ctx.fill();
    ctx.strokeStyle = op.fg;
    ctx.lineWidth = 3.2 * k;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const [dy, a] of [[0, 1], [8, 0.5]]) {
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.moveTo(9 * k, (15.5 + dy) * k);
      ctx.lineTo(16 * k, (8.5 + dy) * k);
      ctx.lineTo(23 * k, (15.5 + dy) * k);
      ctx.stroke();
    }
    ctx.restore();
  }
  const images = new Map();
  /** An SVG image, loaded once; null when it cannot be loaded (the card is drawn without it). */
  function image(src) {
    if (!images.has(src)) images.set(src, new Promise((ok) => {
      const img = new Image();
      const timer = setTimeout(() => ok(null), 2500);
      img.onload = () => { clearTimeout(timer); ok(img); };
      img.onerror = () => { clearTimeout(timer); images.delete(src); ok(null); };
      img.src = src;
    }));
    return images.get(src);
  }
  const glyph = (name, color) => {
    if (!window.titanIcon || !name) return Promise.resolve(null);
    const svg = window.titanIcon(name).replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" style="color:${color}" `);
    return image(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  };
  /** The brand's contour lines (assets/ascension/contours.svg) inked in `color`. */
  async function relief(ctx, op) {
    const img = await image("/assets/ascension/contours.svg");
    if (!img) return;
    const off = document.createElement("canvas");
    off.width = Math.round(op.w); off.height = Math.round(op.h);
    const o = off.getContext("2d");
    o.drawImage(img, 0, 0, off.width, off.height);
    o.globalCompositeOperation = "source-in";
    o.fillStyle = op.color;
    o.fillRect(0, 0, off.width, off.height);
    ctx.save();
    const c = op.clip;
    if (c) { ctx.beginPath(); ctx.rect(c.x, c.y, c.w, c.h); ctx.clip(); }
    ctx.globalAlpha = op.opacity ?? 1;
    // The asset's strokes are faint on purpose (7 to 34 %): drawn twice they read on a bright field without competing with it.
    ctx.drawImage(off, op.x, op.y);
    ctx.drawImage(off, op.x, op.y);
    ctx.restore();
  }

  /** Draws a model in a style and returns the 1080 × 1920 canvas. */
  async function draw(model, style) {
    await fonts();
    const plan = S().layout(model, style);
    const c = document.createElement("canvas");
    c.width = plan.width;
    c.height = plan.height;
    const ctx = c.getContext("2d");
    for (const op of plan.ops) {
      if (op.t === "fill") { ctx.fillStyle = op.color; ctx.fillRect(0, 0, c.width, c.height); }
      else if (op.t === "rect") {
        ctx.save();
        ctx.globalAlpha = op.opacity ?? 1;
        rectPath(ctx, op);
        if (op.color && op.color !== "transparent") { ctx.fillStyle = op.color; ctx.fill(); }
        if (op.stroke) { ctx.strokeStyle = op.stroke; ctx.lineWidth = op.strokeWidth || 2; ctx.stroke(); }
        ctx.restore();
      } else if (op.t === "line") {
        ctx.strokeStyle = op.color; ctx.lineWidth = op.width || 2;
        ctx.beginPath(); ctx.moveTo(op.x1, op.y1); ctx.lineTo(op.x2, op.y2); ctx.stroke();
      } else if (op.t === "route") {
        ctx.save();
        ctx.strokeStyle = op.color; ctx.lineWidth = op.width; ctx.lineCap = "round"; ctx.lineJoin = "round";
        for (const seg of op.segs) {
          ctx.beginPath();
          seg.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.stroke();
        }
        ctx.restore();
      } else if (op.t === "mark") mark(ctx, op);
      else if (op.t === "relief") await relief(ctx, op);
      else if (op.t === "summit") {
        ctx.save();
        ctx.translate(op.x, op.y); ctx.scale(op.sx, op.sy);
        for (const [d, color] of op.faces) { ctx.fillStyle = color; ctx.fill(new Path2D(d)); }
        ctx.restore();
      }
      else if (op.t === "icon") { const img = await glyph(op.name, op.color); if (img) ctx.drawImage(img, op.x, op.y, op.size, op.size); }
      else if (op.t === "text") textOp(ctx, op);
    }
    return c;
  }

  const blobOf = (canvas) => new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("PNG unavailable"))), "image/png"));

  /** Product analytics of the flow: consent is applied by TitanAnalytics; only `kind` leaves the page, never a sport or a value. */
  const track = (event, kind) => { try { void window.TitanAnalytics?.track?.(S().EVENTS[event], { kind }); } catch {} };

  /* ---------- Preview sheet ---------- */
  /** `request`: { kind: "session" | "achievement", input }. `route`: an optional promise of the session's route shape, drawn as
      soon as it arrives. `isCurrent`: false once the account or the source changed. */
  async function open(request, { isCurrent = () => true, route = null } = {}) {
    if (!S() || !UI()?.feuille) return null;
    const job = { owner: window.state?.user?.id, epoch: window.titanAccountTransition?.epoch };
    let closed = false;
    const current = () => !closed && isCurrent() && job.owner === window.state?.user?.id && job.epoch === window.titanAccountTransition?.epoch && !window.titanAccountTransition?.active;
    const kind = request.kind === "achievement" ? "achievement" : "session";
    const input = { ...request.input };
    const choice = { ...S().DEFAULTS };
    const build = () => (kind === "achievement" ? S().achievement(input, choice) : S().session(input, choice));
    const body = document.createElement("div");
    const { bouton, ecrire, esc } = UI();
    body.className = "cd-sheet";
    body.innerHTML = `<div class="cd-preview st-preview"><img alt="${esc(T("seance.apercu"))}" width="1080" height="1920"></div>
      <div class="seg" role="group" aria-label="${esc(T("seance.style"))}">${S().STYLES.map((id) => `<button type="button" data-style="${id}" aria-pressed="${choice.style === id}">${ecrire(S().STYLE_LABELS[id])}</button>`).join("")}</div>
      <section data-story-options></section>
      <p class="t-secondaire">${ecrire(T("seance.prive"))}</p>
      <p class="t-secondaire" data-story-help></p>
      <section><h3 class="t-section">${ecrire(T("seance.decouvrir"))}</h3>
        <p class="t-secondaire">${ecrire(T("seance.lien"))}</p>
        <div class="cd-liens">${bouton({ libelle: T("seance.copier"), genre: "second", icone: "copy", attrs: { "data-story-link": true } })}${bouton({ libelle: T("seance.inviter"), genre: "texte", icone: "userPlus", href: "/social#amis", attrs: { "data-story-invite": true } })}</div></section>`;
    // Ce qui se passe se lit juste au-dessus des boutons : un message flottant les couvrirait.
    const foot = document.createElement("div");
    foot.className = "cd-pied";
    foot.innerHTML = `<p class="t-secondaire" role="status" data-story-status></p>
      <p class="t-texte" role="alert" data-story-error hidden></p>
      ${bouton({ libelle: window.titanTexte("commun.reessayer"), genre: "texte", attrs: { "data-story-retry": true, hidden: true } })}
      <div data-story-actions aria-busy="false">${bouton({ libelle: T("seance.telecharger"), genre: "second", icone: "download", attrs: { "data-story-save": true } })}${bouton({ libelle: T("partager"), icone: "share", attrs: { "data-story-share": true } })}</div>`;
    const sheet = UI().feuille({ titre: T("partager"), contenu: body, pied: foot, surFermeture: () => { closed = true; } });
    const $ = (sel) => sheet.querySelector(sel);
    const img = $(".st-preview img"), status = $("[data-story-status]"), error = $("[data-story-error]"), retry = $("[data-story-retry]"), optionsBox = $("[data-story-options]");
    const shareBtn = $("[data-story-share]"), saveBtn = $("[data-story-save]"), actions = $("[data-story-actions]"), help = $("[data-story-help]");
    let canvas = null, file = null, painting = false, pending = false, sequence = 0, failedAction = "paint";
    const live = () => { if (!current()) { if (sheet.open) sheet.close(); return false; } return sheet.isConnected && sheet.open; };
    const sync = () => {
      actions.setAttribute("aria-busy", String(pending || painting));
      shareBtn.disabled = saveBtn.disabled = pending || painting || !canvas;
      body.querySelectorAll("[data-option], [data-style]").forEach((el) => { el.disabled = pending; });
      retry.hidden = pending || painting || !error.textContent;
    };
    const renderOptions = () => {
      const available = S().availableOptions(input, choice.style, choice);
      optionsBox.hidden = !available.length;
optionsBox.innerHTML = available.length ? `<h3 class="t-section">${ecrire(T("seance.montre"))}</h3>${available.map((id) => UI().interrupteur({ libelle: S().OPTION_LABELS[id], detail: S().OPTION_HINTS[S().hintOf(id, choice)] || "", coche: choice[id], attrs: { "data-option": id } })).join("")}` : "";
    };
    const fail = (message, action) => { failedAction = action; error.textContent = message; error.hidden = false; sync(); };
    const canShareFiles = (f) => Boolean(navigator.share && navigator.canShare && navigator.canShare({ files: [f] }));
    help.innerHTML = ecrire(T(navigator.share && navigator.canShare ? "seance.choix" : "seance.sansPartage"));

    /** The marks before a beaten record: read once, when the drawing of the summits is there. */
    async function completer() {
      const porte = [input, input.record].find((x) => x?.rec);
      if (!porte) return;
      await sommets();
      porte.marks ||= marques(porte.rec);
    }
    async function paint() {
      if (pending || !live()) return;
      const seq = ++sequence;
      painting = true; canvas = null; file = null;
      error.textContent = ""; error.hidden = true;
      status.textContent = T("creation");
      sync();
      try {
        await completer();
        const next = await draw(build(), choice.style);
        if (seq !== sequence || !live()) return;
        canvas = next;
        img.src = next.toDataURL("image/png");
      } catch {
        if (seq === sequence && live()) fail(T("rate"), "paint");
      } finally {
        if (seq === sequence) { painting = false; status.textContent = ""; sync(); }
      }
    }
    function download(f) {
      const url = URL.createObjectURL(f);
      const a = document.createElement("a");
      a.href = url; a.download = f.name;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
    async function act(action) {
      if (pending || painting || !canvas || !live()) return;
      pending = true;
      let dit = "";
      error.textContent = ""; error.hidden = true;
      status.textContent = T("preparation");
      sync();
      try {
        try {
          file ||= new File([await blobOf(canvas)], S().fileName(kind), { type: "image/png" });
        } catch (e) {
          track("failed", kind);
          throw e;
        }
        track("exported", kind);
        if (!live()) return;
        if (action === "share" && canShareFiles(file)) {
          status.textContent = T("partage");
          track("sheet", kind);
          try {
            await navigator.share({ files: [file], title: "TITAN" });
          } catch (e) {
            if (e?.name !== "AbortError") throw e; // closing the share sheet is not an error
          }
        } else { download(file); dit = T("seance.telechargee"); }
      } catch {
        if (live()) fail(T("seance.rate"), action);
      } finally {
        pending = false;
        status.textContent = dit;
        sync();
      }
    }
    body.addEventListener("change", (e) => {
      const box = e.target.closest?.("[data-option]");
      if (!box) return;
      const id = box.dataset.option;
      choice[id] = box.checked;
      // The start follows the route, and its sentence follows the choice; the focus stays on the switch.
      if (id === "route" || id === "start") { renderOptions(); optionsBox.querySelector(`[data-option="${id}"]`)?.focus(); }
      void paint();
    });
    body.addEventListener("click", (e) => {
      const button = e.target.closest?.("[data-style]");
      if (!button || pending || button.dataset.style === choice.style) return;
      choice.style = button.dataset.style;
      body.querySelectorAll("[data-style]").forEach((el) => el.setAttribute("aria-pressed", String(el === button)));
      renderOptions();
      void paint();
    });
    shareBtn.addEventListener("click", () => act("share"));
    saveBtn.addEventListener("click", () => act("save"));
    retry.addEventListener("click", () => (failedAction === "paint" ? paint() : act(failedAction)));
    $("[data-story-link]").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText("https://titan-app.fr");
        status.textContent = T("seance.copie");
      } catch {
        status.textContent = T("seance.copieRatee");
      }
    });
    renderOptions();
    track("preview", kind);
    // The route arrives from the server after the sheet opens: the card is drawn at once, then again with its route.
    if (route) Promise.resolve(route).then((shape) => {
      if (!shape || !live()) return;
      input.route = shape;
      renderOptions();
      void paint();
    }).catch(() => {});
    await paint();
    return live() ? sheet : null;
  }

  window.TitanStory = { draw, open, sessionInput, routeOf, sommets, marques };
})();
