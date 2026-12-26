// E1 — the account e-mails TITAN's sign-in service sends (Supabase Auth), built from one shared layout so they stay one system.
// `node tools/build-email-templates.mjs` writes supabase/templates/*.html and manifest.json; `--check` fails when the files on disk
// differ from what this script builds. Nothing here talks to Supabase: the owner pastes the files in the dashboard (see README.md there).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "supabase", "templates");
export const SITE = "https://titan-app.fr";
export const SUPPORT = "titanteam.app@gmail.com";

// Colours of the confirmation e-mail already live in production (received on 08/12/2026), kept so every e-mail looks the same.
// Each text colour is paired with the background it sits on; the test checks the contrast of every pair.
export const C = {
  page: "#05070a", card: "#0c1117", line: "#253039", rule: "#26343d",
  title: "#f7fafc", lead: "#edf4f7", body: "#aabac3", small: "#93a5af", link: "#79cbd5",
  cyan: "#39d5e1", cyanText: "#67cbd3", onCyan: "#061015", amber: "#f2b84b",
};
export const PAIRS = [
  ["title", "card"], ["lead", "card"], ["body", "card"], ["small", "card"], ["cyanText", "card"], ["amber", "card"], ["link", "card"],
  ["title", "page"], ["small", "page"], ["link", "page"], ["onCyan", "cyan"],
];

const FONT = "Arial,Helvetica,sans-serif";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * One e-mail. `link` is the address of the button (a template variable or an address built from one); `linkText` is the same address
 * as it is printed under the button for the mail apps that hide buttons. An e-mail without a link is a notice (no button).
 */
function layout({ title, preheader, eyebrow, eyebrowColor = C.cyanText, dot = C.cyan, heading, lead, body, button, link, linkText, hint, asideTitle, aside, foot }) {
  const cta = link ? `
                <tr>
                  <td class="email-pad" style="padding:34px 47px 0;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:separate;">
                      <tr>
                        <td bgcolor="${C.cyan}" align="center" style="border-radius:9px;background-color:${C.cyan};">
                          <a href="${link}" class="email-button" style="display:block;padding:19px 14px;font-family:${FONT};font-size:15px;font-weight:800;line-height:1.2;text-align:center;text-decoration:none;color:${C.onCyan};letter-spacing:.1px;">${esc(button)} &nbsp; &#8594;</a>
                        </td>
                      </tr>
                    </table>
                    <p style="margin:17px 0 0;font-size:12px;line-height:1.7;text-align:center;color:${C.small};">${hint}</p>
                    <p style="margin:14px 0 0;font-size:12px;line-height:1.7;color:${C.small};">Le bouton ne s'ouvre pas ? Copie cette adresse dans ton navigateur :<br><a href="${link}" style="color:${C.link};text-decoration:underline;word-break:break-all;">${linkText}</a></p>
                  </td>
                </tr>` : "";
  return `<!DOCTYPE html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>${esc(title)} · TITAN</title>
  <style>
    @media only screen and (max-width: 620px) {
      .email-shell { width: 100% !important; }
      .email-pad { padding-left: 26px !important; padding-right: 26px !important; }
      .hero-title { font-size: 34px !important; line-height: 1.12 !important; }
      .email-outer { padding: 14px 8px !important; }
      .email-button { display: block !important; text-align: center !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${C.page};color:${C.title};font-family:${FONT};-webkit-text-size-adjust:100%;">
  <div style="display:none;font-size:1px;color:${C.page};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${esc(preheader)}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${C.page}" style="width:100%;background-color:${C.page};border-collapse:collapse;">
    <tr>
      <td align="center" class="email-outer" style="padding:44px 14px 54px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560" class="email-shell" style="width:560px;max-width:560px;border-collapse:separate;border-spacing:0;">
          <tr>
            <td class="email-pad" style="padding:0 36px 27px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
                <tr>
                  <td valign="middle" width="78" style="width:78px;"><img src="${SITE}/.netlify/images?url=%2Fimage%2Fapple-touch-icon.png" alt="TITAN" width="66" height="66" style="width:66px;height:66px;display:block;border:0;border-radius:12px;background-color:${C.page};color:${C.title};font-family:${FONT};font-size:12px;"></td>
                  <td valign="middle" style="font-family:${FONT};font-size:23px;font-weight:800;letter-spacing:3px;color:${C.title};">TITAN</td>
                  <td valign="middle" align="right" style="font-family:${FONT};font-size:10px;font-weight:700;letter-spacing:1.8px;color:${C.small};">TON ESPACE SPORTIF</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td bgcolor="${C.card}" style="border:1px solid ${C.line};border-radius:18px;background-color:${C.card};overflow:hidden;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
                <tr>
                  <td style="height:3px;font-size:0;line-height:0;background-color:${dot};">&nbsp;</td>
                </tr>
                <tr>
                  <td class="email-pad" style="padding:43px 47px 0;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                      <tr>
                        <td style="width:8px;height:8px;border-radius:50%;background-color:${dot};font-size:0;line-height:0;">&nbsp;</td>
                        <td style="padding-left:10px;font-family:${FONT};font-size:10px;font-weight:700;letter-spacing:2.2px;color:${eyebrowColor};">${esc(eyebrow)}</td>
                      </tr>
                    </table>
                    <h1 class="hero-title" style="margin:30px 0 16px;font-family:${FONT};font-size:40px;line-height:1.12;letter-spacing:-1.4px;font-weight:800;color:${C.title};">${heading}</h1>
                    <p style="margin:0 0 12px;font-size:17px;line-height:1.55;font-weight:700;color:${C.lead};">${lead}</p>
                    <p style="margin:0;font-size:15px;line-height:1.85;color:${C.body};">${body}</p>
                  </td>
                </tr>${cta}
                <tr>
                  <td class="email-pad" style="padding:37px 47px 43px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;border-top:1px solid ${C.rule};">
                      <tr>
                        <td style="padding-top:28px;">
                          <p style="margin:0 0 10px;font-size:10px;font-weight:700;letter-spacing:2px;color:${C.amber};">${esc(asideTitle)}</p>
                          <p style="margin:0;font-size:13px;line-height:1.8;color:${C.body};">${aside}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="email-pad" style="padding:25px 36px 0;">
              <p style="margin:0;font-size:12px;line-height:1.8;text-align:center;color:${C.small};">${foot}</p>
              <p style="margin:10px 0 0;font-size:12px;line-height:1.8;text-align:center;color:${C.small};">© 2026 TITAN &nbsp;·&nbsp; <a href="${SITE}/service" style="color:${C.link};text-decoration:underline;">Aide et contact</a> &nbsp;·&nbsp; <a href="mailto:${SUPPORT}" style="color:${C.link};text-decoration:underline;">${SUPPORT}</a> &nbsp;·&nbsp; <a href="${SITE}/legal_privacy" style="color:${C.link};text-decoration:underline;">Confidentialité</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;
}

const cyan = (s) => `<span style="color:${C.cyan};">${s}</span>`;
const strong = (s) => `<strong style="color:${C.lead};">${s}</strong>`;
const a = (href, text) => `<a href="${href}" style="color:${C.link};text-decoration:underline;">${text}</a>`;
// The new-password link carries the token to the page, which only sends it to the server when the reader presses the button there.
// A mail scanner that opens the link therefore does not use it up (js/app/update-password.js).
export const RECOVERY_LINK = `${SITE}/update-password?token_hash={{ .TokenHash }}&amp;type=recovery`;

// The confirmation link follows the same rule, and works in any browser: the sign-up may come from the app (js/app/onboarding.js).
export const CONFIRMATION_LINK = `${SITE}/onboarding?token_hash={{ .TokenHash }}&amp;type=email`;

/** key = the Supabase template name; `subjectField`/`contentField` = the fields of the project's Auth configuration. */
export const TEMPLATES = [
  {
    key: "confirmation", dashboard: "Confirm sign up", subjectField: "mailer_subjects_confirmation", contentField: "mailer_templates_confirmation_content",
    subject: "Bienvenue sur TITAN — Confirme ton adresse e-mail", variables: ["TokenHash"],
    sentWhen: "création de compte par e-mail (Web et application), et « Renvoyer l’e-mail »",
    html: () => layout({
      title: "Confirme ton adresse e-mail", preheader: "Plus qu'une étape : confirme ton adresse e-mail pour activer ton compte TITAN.",
      eyebrow: "ACTIVATION DU COMPTE", heading: `Bienvenue<br>sur ${cyan("TITAN.")}`, lead: "Ta progression commence ici.",
      body: "Ton compte est presque prêt. Il ne reste qu'à confirmer ton adresse e-mail pour l'activer et commencer à enregistrer tes séances.",
      button: "Confirmer mon adresse", link: CONFIRMATION_LINK, linkText: CONFIRMATION_LINK,
      hint: "Ouvre-le sur l'appareil de ton choix, puis touche « Confirmer mon adresse ». Il ne sert qu'une fois.",
      asideTitle: "UN VRAI CARNET. UNE PROGRESSION DURABLE.",
      aside: "Enregistre tes séances, retrouve tes records et vois tes progrès prendre forme, sport après sport. Ici, seul l'effort fait avancer.",
      foot: "Tu n'as pas créé de compte TITAN ? Ignore simplement cet e-mail.",
    }),
  },
  {
    key: "recovery", dashboard: "Reset password", subjectField: "mailer_subjects_recovery", contentField: "mailer_templates_recovery_content",
    subject: "TITAN — Choisis ton nouveau mot de passe", variables: ["TokenHash", "Email"],
    sentWhen: "« Mot de passe oublié ? » (Web et application) pour une adresse qui a un compte",
    html: () => layout({
      title: "Choisis ton nouveau mot de passe", preheader: "Tu as demandé un nouveau mot de passe TITAN. Le lien ne sert qu'une fois.",
      eyebrow: "MOT DE PASSE OUBLIÉ", heading: `Un nouveau<br>${cyan("mot de passe.")}`, lead: "Tu reprends où tu en étais.",
      body: `Une demande de nouveau mot de passe vient d'être faite pour le compte ${strong("{{ .Email }}")}. Ouvre le lien ci-dessous pour en choisir un : tes séances, ta progression et ton abonnement ne changent pas.`,
      button: "Choisir mon nouveau mot de passe", link: RECOVERY_LINK, linkText: RECOVERY_LINK,
      hint: "Ce lien ne sert qu'une fois et n'est valable qu'un temps limité. Si tu en as demandé plusieurs, seul le plus récent fonctionne.",
      asideTitle: "TU N'AS RIEN DEMANDÉ ?",
      aside: `Ignore cet e-mail : ton mot de passe reste le même et personne n'accède à ton compte. Si ces e-mails se répètent, écris-nous à ${a(`mailto:${SUPPORT}`, SUPPORT)}.`,
      foot: "E-mail de sécurité envoyé à la suite d'une demande faite sur TITAN. Nous ne te demanderons jamais ton mot de passe par e-mail.",
    }),
  },
  {
    key: "email_change", dashboard: "Change email address", subjectField: "mailer_subjects_email_change", contentField: "mailer_templates_email_change_content",
    subject: "TITAN — Confirme ta nouvelle adresse e-mail", variables: ["ConfirmationURL", "NewEmail"],
    sentWhen: "ajout ou changement d’adresse sur un compte (application : passage du mode découverte à un compte)",
    html: () => layout({
      title: "Confirme ta nouvelle adresse e-mail", preheader: "Confirme cette adresse pour l'utiliser avec ton compte TITAN.",
      eyebrow: "ADRESSE E-MAIL", heading: `Confirme<br>${cyan("ton adresse.")}`, lead: "Une étape, et c'est réglé.",
      body: `Tu as demandé à utiliser ${strong("{{ .NewEmail }}")} pour ton compte TITAN. Confirme que cette adresse est bien la tienne : tes séances et ta progression restent attachées à ton compte.`,
      button: "Confirmer cette adresse", link: "{{ .ConfirmationURL }}", linkText: "{{ .ConfirmationURL }}",
      hint: "Ce lien ne sert qu'une fois et n'est valable qu'un temps limité.",
      asideTitle: "TU N'AS RIEN DEMANDÉ ?",
      aside: `Ignore cet e-mail : rien ne change sur ton compte. En cas de doute, écris-nous à ${a(`mailto:${SUPPORT}`, SUPPORT)}.`,
      foot: "E-mail de sécurité envoyé à la suite d'une demande faite sur TITAN.",
    }),
  },
  {
    key: "password_changed_notification", dashboard: "Password changed (notification de sécurité)", subjectField: "mailer_subjects_password_changed_notification", contentField: "mailer_templates_password_changed_notification_content",
    subject: "TITAN — Ton mot de passe a été modifié", variables: ["Email"],
    sentWhen: "après chaque changement de mot de passe réussi (reçu en production le 08/12/2026 avec le texte anglais par défaut)",
    html: () => layout({
      title: "Ton mot de passe a été modifié", preheader: "Le mot de passe de ton compte TITAN vient d'être modifié.",
      eyebrow: "SÉCURITÉ DU COMPTE", eyebrowColor: C.amber, dot: C.amber, heading: `Mot de passe<br>${cyan("modifié.")}`, lead: "C'est toi ? Alors tout est en ordre.",
      body: `Le mot de passe du compte ${strong("{{ .Email }}")} vient d'être modifié. Tu peux te connecter avec le nouveau dès maintenant, sur le site comme dans l'application.`,
      asideTitle: "CE N'EST PAS TOI ?",
      aside: `Demande tout de suite un nouveau mot de passe depuis ${a(`${SITE}/login?forgot=1`, "la page de connexion")}, puis écris-nous à ${a(`mailto:${SUPPORT}`, SUPPORT)} pour que nous vérifiions ton compte.`,
      foot: "E-mail de sécurité envoyé automatiquement. Nous ne te demanderons jamais ton mot de passe par e-mail.",
    }),
  },
  {
    key: "email_changed_notification", dashboard: "Email address changed (notification de sécurité)", subjectField: "mailer_subjects_email_changed_notification", contentField: "mailer_templates_email_changed_notification_content",
    subject: "TITAN — L’adresse e-mail de ton compte a changé", variables: ["Email", "OldEmail"],
    sentWhen: "après un changement d’adresse confirmé, si cette notification est activée dans le projet (non observé en production)",
    html: () => layout({
      title: "L'adresse e-mail de ton compte a changé", preheader: "L'adresse e-mail de ton compte TITAN vient de changer.",
      eyebrow: "SÉCURITÉ DU COMPTE", eyebrowColor: C.amber, dot: C.amber, heading: `Adresse e-mail<br>${cyan("modifiée.")}`, lead: "C'est toi ? Alors tout est en ordre.",
      body: `L'adresse de ton compte TITAN est passée de ${strong("{{ .OldEmail }}")} à ${strong("{{ .Email }}")}. Tu te connectes désormais avec la nouvelle adresse.`,
      asideTitle: "CE N'EST PAS TOI ?",
      aside: `Écris-nous sans attendre à ${a(`mailto:${SUPPORT}`, SUPPORT)} depuis ton ancienne adresse : nous vérifierons ton compte avec toi.`,
      foot: "E-mail de sécurité envoyé automatiquement à l'ancienne adresse du compte.",
    }),
  },
];

export function build() {
  const files = new Map();
  for (const t of TEMPLATES) files.set(`${t.key}.html`, t.html());
  files.set("manifest.json", JSON.stringify({
    note: "Built by tools/build-email-templates.mjs. Subjects and files to paste in the Supabase dashboard (Authentication > Emails); see README.md.",
    sender: { name: "TITAN", address: "officielle.team@titan-app.fr" },
    templates: TEMPLATES.map(({ key, dashboard, subject, subjectField, contentField, variables, sentWhen }) => ({ key, dashboard, file: `${key}.html`, subject, subjectField, contentField, variables, sentWhen })),
  }, null, 2) + "\n");
  return files;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes("--check");
  let stale = 0;
  mkdirSync(OUT, { recursive: true });
  for (const [name, text] of build()) {
    const path = join(OUT, name);
    if (check) {
      let current = null;
      try { current = readFileSync(path, "utf8"); } catch {}
      if (current !== text) { stale++; console.error(`supabase/templates/${name} n'est pas à jour : lance node tools/build-email-templates.mjs`); }
    } else writeFileSync(path, text);
  }
  if (check && stale) process.exit(1);
  console.log(check ? "Modèles e-mail : à jour" : `Modèles e-mail écrits dans supabase/templates (${TEMPLATES.length})`);
}
