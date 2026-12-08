// Profil, appareils autorisés, informations de sécurité, déconnexion.
import { sb } from "./supabase.js";
import { state } from "./state.js";
import { chargerProfils } from "./profiles.js";
import { listerAppareils, definirStatut, estCetAppareil } from "./devices.js";
import { el, toast, bloquer, traduireErreur, dateCourte, initiale, VERSION } from "./ui.js";

let racine;
let zoneAppareils;

export function init(r) {
  racine = r;
  rendre();
}

export async function show() {
  try { await chargerProfils(); } catch { /* garde l'état courant */ }
  rendre();
  chargerAppareils();
}

const LIBELLES = { approved: "Autorisé", pending: "En attente", revoked: "Révoqué" };

function rendre() {
  if (!racine || !state.me) return;
  const me = state.me;

  const form = el("form", { class: "formulaire", onsubmit: enregistrer },
    el("label", {}, "Prénom ou pseudo",
      el("input", { name: "display_name", type: "text", required: true, maxlength: "40", value: me.display_name })),
    el("label", {}, "Statut (visible par votre moitié)",
      el("input", { name: "status_text", type: "text", maxlength: "80", value: me.status_text || "", placeholder: "Ex. : en route pour le travail" })),
    el("button", { class: "btn btn-principal", type: "submit", text: "Enregistrer" }));

  zoneAppareils = el("ul", { class: "liste" }, el("li", { class: "discret", text: "Chargement…" }));

  racine.replaceChildren(
    el("div", { class: "page" },
      el("article", { class: "carte" },
        el("div", { class: "ligne" },
          el("div", { class: "avatar", text: initiale(me.display_name) }),
          el("div", {}, el("strong", { text: me.display_name }),
            el("span", { class: "discret", text: state.user.email + (me.role === "owner" ? " · propriétaire" : "") }))),
        form),
      el("article", { class: "carte" },
        el("h2", { text: "Appareils" }),
        el("p", { class: "discret", text: me.role === "owner"
          ? "Vous pouvez autoriser ou révoquer les appareils des deux comptes."
          : "Un nouvel appareil doit être approuvé par le propriétaire." }),
        zoneAppareils),
      el("article", { class: "carte" },
        el("h2", { text: "Sécurité" }),
        el("div", { class: "note-securite", text:
          "Vos messages sont protégés pendant le transport (HTTPS) et réservés aux deux comptes par des règles d'accès. " +
          "Le chiffrement de bout en bout n'est PAS encore activé : le service d'hébergement technique peut techniquement lire les messages." })),
      el("article", { class: "carte" },
        el("button", { class: "btn btn-secondaire", type: "button", text: "Se déconnecter", onclick: () => sb.auth.signOut() }),
        el("p", { class: "discret", text: `OnlyUs v${VERSION}` }))));
}

async function enregistrer(e) {
  e.preventDefault();
  const f = e.target;
  const nom = f.display_name.value.trim();
  if (!nom) return toast("Le nom ne peut pas être vide.", "erreur");
  bloquer(f, true);
  const { error } = await sb.from("profiles")
    .update({ display_name: nom, status_text: f.status_text.value.trim() || null })
    .eq("id", state.user.id);
  bloquer(f, false);
  if (error) return toast(traduireErreur(error), "erreur");
  try { await chargerProfils(); } catch { /* ignore */ }
  rendre();
  chargerAppareils();
  toast("Profil mis à jour.", "succes");
}

async function chargerAppareils() {
  if (!zoneAppareils) return;
  try {
    const liste = await listerAppareils();
    zoneAppareils.replaceChildren(...liste.map(ligneAppareil));
  } catch (e) {
    zoneAppareils.replaceChildren(el("li", { class: "discret", text: traduireErreur(e) }));
  }
}

function ligneAppareil(a) {
  const proprietaire = a.profiles && a.profiles.display_name ? a.profiles.display_name : "";
  const moi = estCetAppareil(a.id);
  const boutons = [];
  if (state.me.role === "owner") {
    if (a.status !== "approved") boutons.push(el("button", { class: "btn btn-secondaire btn-petit", type: "button", text: "Autoriser", onclick: () => changer(a, "approved") }));
    if (a.status !== "revoked") boutons.push(el("button", { class: "btn btn-danger btn-petit", type: "button", text: "Révoquer", onclick: () => changer(a, "revoked") }));
  }
  return el("li", { class: "appareil" },
    el("div", { class: "haut" }, el("strong", { text: a.label + (moi ? " (cet appareil)" : "") }),
      el("span", { class: `badge ${a.status}`, text: LIBELLES[a.status] || a.status })),
    el("span", { class: "discret", text: `${proprietaire ? proprietaire + " · " : ""}vu ${dateCourte(a.last_seen_at)}` }),
    boutons.length ? el("div", { class: "actions" }, ...boutons) : null);
}

async function changer(a, statut) {
  const moi = estCetAppareil(a.id);
  if (statut === "revoked" && !confirm(moi ? "Révoquer CET appareil ? Vous serez déconnecté·e." : "Révoquer cet appareil ?")) return;
  try {
    await definirStatut(a.id, statut);
    if (statut === "revoked" && moi) return sb.auth.signOut();
    toast(statut === "approved" ? "Appareil autorisé." : "Appareil révoqué.", "succes");
    chargerAppareils();
  } catch (e) {
    toast(traduireErreur(e), "erreur");
  }
}
