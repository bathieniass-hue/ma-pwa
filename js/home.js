// Écran d'accueil : salutation, la personne en face, dernier message, raccourcis.
// Aucune donnée n'est inventée ici : tout vient de l'état de session (profils + chat).
import { state } from "./state.js";
import { chargerProfils } from "./profiles.js";
import { dernierMessage, onChange } from "./chat.js";
import { el, dateLongue, depuis, initiale } from "./ui.js";
import { cascade } from "./animations.js";

let racine;

const SVG = "http://www.w3.org/2000/svg";

// Icônes dessinées en SVG (pas de HTML injecté, compatible avec la CSP).
function icone(...traits) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "icone");
  for (const d of traits) {
    const p = document.createElementNS(SVG, "path");
    p.setAttribute("d", d);
    svg.append(p);
  }
  return svg;
}

const iconeDiscussion = () => icone("M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z");
const iconeProfil = () => icone("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4 21a8 8 0 0 1 16 0z");

export function init(r) {
  racine = r;
  onChange(() => { if (racine && !racine.hidden) rendre(); });
  rendre();
}

export async function show() {
  try { await chargerProfils(); } catch { /* on affiche l'état déjà connu */ }
  rendre();
}

function salutation() {
  const h = new Date().getHours();
  return h >= 5 && h < 18 ? "Bonjour," : "Bonsoir,";
}

function tuile(href, titre, sousTitre, ico) {
  return el("a", { class: "tuile", href }, ico, el("strong", { text: titre }), el("small", { text: sousTitre }));
}

function rendre() {
  if (!racine || !state.me) return;
  const moi = state.me;
  const p = state.partner;
  const dernier = dernierMessage();

  const entete = el("header", { class: "accueil-entete apparait" },
    el("div", {},
      el("p", { class: "salut", text: salutation() }),
      el("h2", { class: "grand", text: moi.display_name }),
      el("p", { class: "date-jour", text: dateLongue() })),
    el("div", { class: "avatar grand-avatar", "aria-hidden": "true", text: initiale(moi.display_name) }));

  const carteMoitie = p
    ? el("article", { class: "carte carte-moitie apparait" },
        el("p", { class: "etiquette", text: "Votre moitié" }),
        el("div", { class: "ligne" },
          el("div", { class: "avatar", "aria-hidden": "true", text: initiale(p.display_name) }),
          el("div", { class: "moitie-texte" },
            el("strong", { class: "nom-partenaire", text: p.display_name }),
            el("span", { class: "statut-texte", text: p.status_text || "Pas de statut pour le moment" }))))
    : el("article", { class: "carte carte-moitie attente apparait" },
        el("p", { class: "etiquette", text: "Votre moitié" }),
        el("p", { class: "discret", text:
          "Le second compte n'a pas encore été créé. Cet espace est prêt à l'accueillir." }));

  const corpsDernier = dernier
    ? el("div", { class: "carte-corps" },
        el("p", { class: "apercu-meta" },
          el("strong", { text: dernier.sender_id === moi.id ? "Vous" : (p ? p.display_name : "…") }),
          el("span", { text: "·" }),
          el("span", { text: depuis(dernier.created_at) })),
        el("p", { class: "apercu", text: dernier.body || "(message vide)" }))
    : el("div", { class: "carte-corps" },
        el("p", { class: "discret", text: "Aucun message pour l'instant." }),
        el("p", { class: "discret", text: "Votre première conversation commence ici." }));

  const carteMessage = el("article", { class: "carte carte-message apparait" },
    el("p", { class: "etiquette", text: "Dernier message" }),
    corpsDernier,
    el("div", { class: "actions" },
      el("a", { class: "btn btn-principal", href: "#/discussion",
        text: dernier ? "Ouvrir la discussion" : "Écrire le premier message" })));

  const tuiles = el("div", { class: "tuiles apparait" },
    tuile("#/discussion", "Discussion", "Envoyer un message", iconeDiscussion()),
    tuile("#/profil", "Profil", "Nom, statut, appareils", iconeProfil()));

  const securite = el("article", { class: "carte carte-securite apparait" },
    el("p", {},
      el("strong", { text: "Confidentialité. " }),
      el("span", { text:
        "Les messages sont protégés pendant le transport et réservés à vos deux comptes. " +
        "Le chiffrement de bout en bout n'est pas encore activé (" }),
      el("a", { href: "#/profil", text: "détails" }),
      el("span", { text: ")." })));

  racine.replaceChildren(
    el("div", { class: "page" }, entete, carteMoitie, carteMessage, tuiles, securite));

  cascade(racine);
}
