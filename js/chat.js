// Discussion privée : envoi optimiste, temps réel, rattrapage après coupure.
// Rappel : les messages sont en CLAIR côté serveur (pas de chiffrement de bout en bout en V0.1).
import { sb } from "./supabase.js";
import { state } from "./state.js";
import { el, toast, traduireErreur, heure, jour, initiale } from "./ui.js";
import { revelerAuDefilement, mouvementReduit } from "./animations.js";

const PAGE = 40;
const COLONNES = "id, sender_id, body, created_at";
const msgs = new Map(); // id -> { id, sender_id, body, created_at, statut: 'envoi'|'ok'|'echec' }
const ecouteurs = { change: new Set(), entrant: new Set() };
let ui = {};
let canal = null;
let demarre = false;
let plusAnciens = true;
let initDone = false;
let renduUneFois = false;
let demo = false;              // mode aperçu : aucune requête réseau
const vus = new Set();         // messages déjà affichés (pour n'animer que les nouveaux)
const statutsVus = new Map();  // dernier statut affiché, pour animer les changements
const reveles = new Set();     // messages déjà révélés au défilement
let observateur = null;        // observateur de défilement de la discussion

// Mode aperçu : alimente la conversation avec des messages fictifs.
export function activerDemo(messages) {
  demo = true;
  plusAnciens = false; // rien de plus ancien à charger : pas de requête en aperçu
  for (const m of messages) msgs.set(m.id, { ...m, statut: m.statut || ENVOYE });
}

export const onChange = (fn) => ecouteurs.change.add(fn);
export const onIncoming = (fn) => ecouteurs.entrant.add(fn);
const notifier = () => ecouteurs.change.forEach((f) => f());

// Cycle de vie d'un message :
//   envoi (horloge) → envoye (1 coche) → distribue (2 coches) → lu (2 coches bleues)
// « echec » reste possible à tout moment (toucher la bulle pour réessayer).
const ENVOI = "envoi", ENVOYE = "envoye", DISTRIBUE = "distribue", LU = "lu", ECHEC = "echec";
const confirme = (m) => m.statut !== ENVOI && m.statut !== ECHEC;

// Statut déduit d'une ligne serveur. « Distribué » et « lu » deviendront réels
// d'eux-mêmes le jour où la base exposera delivered_at / read_at : rien à changer ici.
function statutLigne(row) {
  if (row.read_at) return LU;
  if (row.delivered_at) return DISTRIBUE;
  return ENVOYE;
}

const ms = (m) => Date.parse(m.created_at);
const triees = () => [...msgs.values()].sort((a, b) => ms(a) - ms(b) || (a.id < b.id ? -1 : 1));
export function dernierMessage() {
  const l = triees();
  return l.length ? l[l.length - 1] : null;
}

// Fusionne une ligne serveur ; renvoie true si le message était inconnu.
function fusionner(row) {
  const inconnu = !msgs.has(row.id);
  msgs.set(row.id, { id: row.id, sender_id: row.sender_id, body: row.body, created_at: row.created_at, statut: statutLigne(row) });
  return inconnu;
}

function signalerEntrants(rows) {
  for (const r of rows) {
    if (r.sender_id !== state.me.id) ecouteurs.entrant.forEach((f) => f(r));
  }
}

// ---------- Icônes de statut (SVG, aucun innerHTML) ----------
const NS = "http://www.w3.org/2000/svg";
function svg(traits) {
  const racine = document.createElementNS(NS, "svg");
  racine.setAttribute("viewBox", "0 0 24 24");
  racine.setAttribute("aria-hidden", "true");
  for (const [tag, attrs] of traits) {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    racine.append(n);
  }
  return racine;
}
const CHEMIN = (d) => ["path", { d }];
const COCHE_SIMPLE = [CHEMIN("M4.6 12.7 9.5 17.5 19.6 6.9")];
const COCHE_DOUBLE = [CHEMIN("M1.7 12.6 6 16.8 15.3 7.1"), CHEMIN("M8.9 16.8 10.6 18.5 20.9 7.6")];
const HORLOGE = [["circle", { cx: 12, cy: 12, r: 8.6 }], CHEMIN("M12 7.3V12l3.4 2.1")];
const ICONE_PHOTO = [["rect", { x: 3, y: 5, width: 18, height: 14, rx: 3 }],
  CHEMIN("M3.6 15.4 8.6 10.4 12.6 14.4 15.6 11.4 20.4 16.2"),
  ["circle", { cx: 8.4, cy: 9.2, r: 1.5 }]];
const ICONE_MICRO = [["rect", { x: 9, y: 3, width: 6, height: 11, rx: 3 }],
  CHEMIN("M5.6 11.4a6.4 6.4 0 0 0 12.8 0"), CHEMIN("M12 17.8V21")];

// ---------- Interface ----------
export function init(racine) {
  if (initDone) return;
  initDone = true;

  ui.avatar = el("div", { class: "avatar petit" });
  ui.nom = el("strong");
  ui.point = el("span", { class: "point" });
  ui.statut = el("span", { text: "Connexion…" });
  ui.plus = el("button", { class: "lien plus", type: "button", text: "Messages précédents", onclick: chargerAnciens });
  ui.liste = el("ul", { class: "msgs" });
  ui.vide = el("p", { class: "vide", text: "Pas encore de message. Dites bonjour 👋" });
  ui.fil = el("div", { class: "chat-fil", role: "log", "aria-live": "polite" }, ui.plus, ui.liste, ui.vide);

  ui.saisie = el("textarea", {
    rows: "1", maxlength: "4000", placeholder: "Écrire un message…", "aria-label": "Message",
    enterkeyhint: "send", autocomplete: "off",
  });
  ui.bouton = el("button", { class: "envoyer", type: "submit", "aria-label": "Envoyer" });
  ui.bouton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6l-.01 6.5L15 12 3.39 13.9z"/></svg>';
  // Photos et messages vocaux : le dessin est en place, l'envoi viendra avec
  // le stockage Supabase. Les boutons restent donc désactivés et expliqués.
  const outil = (libelle, icone) => el("button", {
    class: "outil", type: "button", disabled: true,
    "aria-label": `${libelle} (bientôt disponible)`,
    title: "Bientôt disponible : l'envoi de photos et de messages vocaux arrive avec le stockage Supabase.",
  }, svg(icone));
  ui.photo = outil("Ajouter une photo", ICONE_PHOTO);
  ui.micro = outil("Enregistrer un message vocal", ICONE_MICRO);

  ui.form = el("form", { class: "composer", autocomplete: "off" }, ui.photo, ui.saisie, ui.micro, ui.bouton);

  ui.entete = el("div", { class: "chat-entete" },
    ui.avatar, el("div", {}, ui.nom, el("small", {}, ui.point, ui.statut)));

  racine.append(el("div", { class: "chat" }, ui.entete, ui.fil, ui.form));

  // L'en-tête se détache doucement dès que le fil commence à défiler.
  ui.fil.addEventListener("scroll", () => {
    ui.entete.classList.toggle("ombre", ui.fil.scrollTop > 4);
  }, { passive: true });

  // Les messages apparaissent au fur et à mesure du défilement.
  observateur = revelerAuDefilement(ui.fil, {
    surRevelation: (n) => { if (n.dataset.id) reveles.add(n.dataset.id); },
  });

  const ajuster = () => {
    ui.saisie.style.height = "auto";
    ui.saisie.style.height = Math.min(ui.saisie.scrollHeight, 140) + "px";
  };
  ui.saisie.addEventListener("input", ajuster);
  ui.saisie.addEventListener("keydown", (e) => {
    // Entrée envoie sur ordinateur ; sur mobile, Entrée = saut de ligne
    if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      ui.form.requestSubmit();
    }
  });
  ui.saisie.addEventListener("focus", () => document.body.classList.add("clavier"));
  ui.saisie.addEventListener("blur", () => document.body.classList.remove("clavier"));
  ui.bouton.addEventListener("pointerdown", (e) => e.preventDefault()); // garde le clavier ouvert
  ui.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const texte = ui.saisie.value;
    if (!texte.trim()) return;
    ui.saisie.value = "";
    ajuster();
    // Petit rebond de l'icône d'envoi (une seule fois, pas d'accumulation de classes).
    if (!mouvementReduit()) {
      ui.bouton.classList.remove("envoyer--envoi");
      void ui.bouton.offsetWidth;
      ui.bouton.classList.add("envoyer--envoi");
    }
    envoyer(texte);
  });

  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && rattraper());
  window.addEventListener("online", rattraper);
}

function majEntete() {
  const nom = state.partner ? state.partner.display_name : "Votre moitié";
  ui.nom.textContent = nom;
  ui.avatar.textContent = initiale(nom);
}

function statutConnexion(ok) {
  ui.point.className = ok ? "point ok" : "point";
  ui.statut.textContent = ok ? "Synchronisé" : "Reconnexion…";
}

const LIBELLE_STATUT = { [ENVOYE]: "Envoyé", [DISTRIBUE]: "Distribué", [LU]: "Lu" };

// Le bloc heure + coches : sur la même ligne que le texte pour un message court,
// aligné en bas à droite pour un message long (grille CSS, pas de mesure en JS).
function metaMessage(m, moi) {
  const precedent = statutsVus.get(m.id);
  const change = precedent !== undefined && precedent !== m.statut;
  statutsVus.set(m.id, m.statut);

  if (m.statut === ECHEC) {
    return el("span", { class: "meta echec" }, el("span", { text: "Échec · toucher pour réessayer" }));
  }
  const meta = el("span", { class: "meta" });
  if (m.statut === ENVOI) {
    meta.append(el("span", { class: "ticks attente", role: "img", title: "En attente d'envoi", "aria-label": "En attente d'envoi" }, svg(HORLOGE)));
  }
  meta.append(el("time", { datetime: m.created_at, text: heure(m.created_at) }));
  if (moi && m.statut !== ENVOI) {
    const lu = m.statut === LU;
    const double = m.statut === DISTRIBUE || lu;
    const libelle = LIBELLE_STATUT[m.statut] || LIBELLE_STATUT[ENVOYE];
    const classes = "ticks" + (lu ? " lu" : "") + (change ? " ticks--change" : "");
    meta.append(el("span", { class: classes, role: "img", title: libelle, "aria-label": libelle },
      svg(double ? COCHE_DOUBLE : COCHE_SIMPLE)));
  }
  return meta;
}

function elementMessage(m, anime) {
  const moi = m.sender_id === state.me.id;
  const bulle = el("div", { class: "bulle" },
    el("p", { class: "texte", text: m.body }), metaMessage(m, moi));
  const classes = ["msg", moi ? "moi" : "autre"];
  if (!confirme(m)) classes.push(m.statut);
  const li = el("li", { class: classes.join(" "), "data-id": m.id }, bulle);
  if (anime && !vus.has(m.id)) li.classList.add("msg--nouveau");
  vus.add(m.id);
  if (m.statut === "echec") {
    li.setAttribute("role", "button");
    li.tabIndex = 0;
    li.addEventListener("click", () => transmettre(m.id));
  }
  return li;
}

function rendre({ versBas = false, conserverPosition = false } = {}) {
  if (!ui.liste) return;
  const fil = ui.fil;
  const proche = fil.scrollHeight - fil.scrollTop - fil.clientHeight < 80;
  const ancienneHauteur = fil.scrollHeight;
  const ancienTop = fil.scrollTop;

  const liste = triees();
  const premierRendu = !renduUneFois;
  const frag = document.createDocumentFragment();
  let jourPrec = "";
  for (const m of liste) {
    const j = jour(m.created_at);
    if (j !== jourPrec) { frag.append(el("li", { class: "jour", text: j })); jourPrec = j; }
    frag.append(elementMessage(m, !premierRendu));
  }
  ui.liste.replaceChildren(frag);
  preparerRevelation();
  ui.vide.hidden = liste.length > 0;
  ui.plus.hidden = !plusAnciens || liste.length === 0;
  majEntete();
  renduUneFois = true;

  if (conserverPosition) fil.scrollTop = ancienTop + (fil.scrollHeight - ancienneHauteur);
  else if (versBas || proche) fil.scrollTop = fil.scrollHeight;
}

// Ajoute la classe de révélation aux messages : ceux déjà vus restent affichés,
// les autres apparaissent quand le défilement les atteint.
function preparerRevelation() {
  if (!observateur || !ui.liste) return;
  [...ui.liste.children].forEach((li, i) => {
    if (!li.classList.contains("msg")) return;
    const id = li.dataset.id;
    const dejaVu = (id && reveles.has(id)) || li.classList.contains("msg--nouveau");
    if (dejaVu) {
      li.classList.add("revele", "est-revele");
      if (id) reveles.add(id);
    } else {
      li.classList.add("revele");
      li.style.setProperty("--i", String(Math.min(i, 6)));
      observateur.observe(li);
    }
  });
}

export function show() {
  rendre();
  requestAnimationFrame(() => { ui.fil.scrollTop = ui.fil.scrollHeight; });
}

// ---------- Données ----------
async function chargerRecents() {
  const { data, error } = await sb.from("messages").select(COLONNES)
    .order("created_at", { ascending: false }).limit(PAGE);
  if (error) throw error;
  data.forEach(fusionner);
  plusAnciens = data.length === PAGE;
  rendre({ versBas: true });
  notifier();
}

async function chargerAnciens() {
  const plusVieux = triees().find(confirme);
  if (!plusVieux) return;
  ui.plus.disabled = true;
  const { data, error } = await sb.from("messages").select(COLONNES)
    .lt("created_at", plusVieux.created_at).order("created_at", { ascending: false }).limit(PAGE);
  ui.plus.disabled = false;
  if (error) return toast(traduireErreur(error), "erreur");
  data.forEach(fusionner);
  plusAnciens = data.length === PAGE;
  rendre({ conserverPosition: true });
}

// Récupère ce qui a pu être manqué (écran verrouillé, coupure réseau…)
async function rattraper() {
  if (!demarre) return;
  const confirmes = [...msgs.values()].filter(confirme);
  try {
    if (!confirmes.length) return await chargerRecents();
    const dernier = confirmes.reduce((a, b) => (ms(b) > ms(a) ? b : a));
    const { data, error } = await sb.from("messages").select(COLONNES)
      .gt("created_at", dernier.created_at).order("created_at", { ascending: true }).limit(200);
    if (error) throw error;
    const nouveaux = data.filter(fusionner);
    if (nouveaux.length) { rendre(); notifier(); signalerEntrants(nouveaux); }
  } catch { /* hors ligne : on réessaiera au prochain événement */ }
}

export async function start() {
  if (demarre) return;
  demarre = true;
  statutConnexion(false);
  if (demo) { statutConnexion(true); rendre({ versBas: true }); notifier(); return; }
  try { await chargerRecents(); }
  catch (e) { toast(traduireErreur(e), "erreur"); }

  canal = sb.channel("onlyus-messages")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (p) => {
      const nouveau = fusionner(p.new);
      rendre();
      notifier();
      if (nouveau) signalerEntrants([p.new]);
    })
    .subscribe((statut) => {
      statutConnexion(statut === "SUBSCRIBED");
      if (statut === "SUBSCRIBED") rattraper();
    });
}

export function stop() {
  demarre = false;
  if (canal) { sb.removeChannel(canal); canal = null; }
  msgs.clear();
  vus.clear();
  statutsVus.clear();
  reveles.clear();
  renduUneFois = false;
  plusAnciens = true;
  if (ui.liste) rendre();
  notifier();
}

// ---------- Envoi ----------
async function envoyer(texte) {
  const body = texte.trim();
  if (!body) return;
  if (body.length > 4000) return toast("Message trop long (4000 caractères maximum).", "erreur");
  const id = crypto.randomUUID(); // id fixé par le client : pas de doublon avec l'écho temps réel
  // En mode aperçu, le message est immédiatement « envoyé » : aucun rendu supplémentaire,
  // sinon l'animation d'apparition serait remplacée par un second rendu.
  msgs.set(id, {
    id, sender_id: state.me.id, body, created_at: new Date().toISOString(),
    statut: ENVOI,
  });
  rendre({ versBas: true });
  notifier();
  if (demo) {
    // En aperçu, on simule la progression pour montrer les quatre états.
    const avancer = (statut, delai) => setTimeout(() => {
      const m = msgs.get(id);
      if (!m) return;
      m.statut = statut;
      rendre();
      notifier();
    }, delai);
    avancer(ENVOYE, 600);
    avancer(DISTRIBUE, 1500);
    avancer(LU, 2800);
    return;
  }
  await transmettre(id);
}

async function transmettre(id) {
  const m = msgs.get(id);
  if (!m) return;
  if (m.statut === "echec") { m.statut = "envoi"; rendre(); }
  const { error } = await sb.from("messages").insert({ id, body: m.body });
  const actuel = msgs.get(id);
  if (!actuel) return;
  if (error && error.code !== "23505") { // 23505 = déjà enregistré : succès
    actuel.statut = "echec";
    toast(traduireErreur(error), "erreur");
  } else {
    actuel.statut = ENVOYE;
  }
  rendre();
  notifier();
}
