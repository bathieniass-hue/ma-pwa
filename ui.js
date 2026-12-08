// Utilitaires d'interface : sélection, création d'éléments, messages, dates.
export const VERSION = "0.1.0";
export const $ = (sel) => document.querySelector(sel);

// Création d'éléments SANS innerHTML : tout texte passe par textContent (anti-XSS).
export function el(tag, attrs = {}, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...enfants.flat().filter((c) => c != null && c !== false));
  return n;
}

const ECRANS = ["config", "chargement", "auth", "nouveau-mdp", "appareil", "erreur", "app"];
export function afficherEcran(nom) {
  for (const e of ECRANS) $(`#ecran-${e}`).hidden = e !== nom;
  $("#nav").hidden = nom !== "app";
  document.body.dataset.ecran = nom;
}

let minuteur;
export function toast(texte, type = "info") {
  const t = $("#toast");
  t.textContent = texte;
  t.className = `toast ${type}`;
  t.hidden = false;
  clearTimeout(minuteur);
  minuteur = setTimeout(() => (t.hidden = true), 5000);
}

export function bloquer(form, etat) {
  form.querySelectorAll("button, input, textarea").forEach((x) => (x.disabled = etat));
}

export function traduireErreur(err) {
  const m = (err && (err.message || err.error_description)) || String(err);
  if (/Invalid login credentials/i.test(m)) return "Email ou mot de passe incorrect.";
  if (/Email not confirmed/i.test(m)) return "Ce compte n'est pas confirmé. Contactez le propriétaire.";
  if (/rate limit|too many requests|over_.*_rate_limit/i.test(m)) return "Trop de tentatives. Patientez quelques minutes.";
  if (/Password should be|weak_password/i.test(m)) return "Mot de passe trop faible (12 caractères minimum).";
  if (/same password/i.test(m)) return "Le nouveau mot de passe doit être différent de l'ancien.";
  if (/row-level security|permission denied|42501/i.test(m)) return "Action non autorisée.";
  if (/limite de 2 comptes/i.test(m)) return "Limite de deux comptes atteinte.";
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Connexion internet impossible.";
  return m;
}

const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const cleJour = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export const heure = (iso) => fmtHeure.format(new Date(iso));

export function jour(iso) {
  const d = new Date(iso);
  const auj = new Date();
  const hier = new Date(); hier.setDate(auj.getDate() - 1);
  if (cleJour(d) === cleJour(auj)) return "Aujourd'hui";
  if (cleJour(d) === cleJour(hier)) return "Hier";
  return fmtJour.format(d);
}

export function dateCourte(iso) {
  const d = new Date(iso);
  return cleJour(d) === cleJour(new Date()) ? heure(iso) : jour(iso);
}

export const initiale = (nom) => (nom || "?").trim().charAt(0).toUpperCase() || "?";
