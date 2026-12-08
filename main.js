// Point d'entrée : session, appareil autorisé, navigation.
import { sb, configOk, cleRefusee } from "./supabase.js";
import { $, afficherEcran, toast, traduireErreur } from "./ui.js";
import { state, reinitialiser } from "./state.js";
import { chargerProfils } from "./profiles.js";
import { enregistrerAppareil, statutAppareilActuel } from "./devices.js";
import * as auth from "./auth.js";
import * as home from "./home.js";
import * as chat from "./chat.js";
import * as profil from "./profile.js";
import { initPWA } from "./pwa.js";

initPWA();

const VUES = { accueil: home, discussion: chat, profil };
let vueCourante = "accueil";
let entre = null;          // id de l'utilisateur dont l'application est ouverte
let enCours = false;       // entrée en cours
let recuperation = /type=recovery/.test(location.hash); // lien « mot de passe oublié »
let appInitialisee = false;
let dernierControle = 0;

if (cleRefusee) {
  afficherEcran("config");
  $("#ecran-config").querySelector("p").textContent =
    "Clé refusée : il s'agit d'une clé SECRÈTE (service_role). Utilisez uniquement la clé publique (anon / publishable).";
} else if (!configOk) {
  afficherEcran("config");
} else {
  demarrer();
}

function demarrer() {
  afficherEcran("chargement");

  auth.init({
    onMotDePasseChange: (user) => { recuperation = false; user ? entrer(user) : afficherEcran("auth"); },
  });
  $("#btn-appareil-verifier").addEventListener("click", () => state.user && entrer(state.user, true));
  $("#btn-appareil-quitter").addEventListener("click", () => sb.auth.signOut());
  $("#btn-erreur-reessayer").addEventListener("click", async () => {
    const { data } = await sb.auth.getSession();
    data.session ? entrer(data.session.user, true) : afficherEcran("auth");
  });
  $("#btn-erreur-quitter").addEventListener("click", () => sb.auth.signOut());
  window.addEventListener("hashchange", route);
  chat.onIncoming(() => { if (vueCourante !== "discussion") $("#pastille-chat").hidden = false; });
  document.addEventListener("visibilitychange", verifierAppareil);

  sb.auth.onAuthStateChange((evenement, session) => {
    if (evenement === "PASSWORD_RECOVERY") { recuperation = true; return afficherEcran("nouveau-mdp"); }
    if (evenement === "SIGNED_OUT") return setTimeout(sortir, 0);
    if (evenement === "INITIAL_SESSION" || evenement === "SIGNED_IN") {
      if (!session) return afficherEcran("auth");
      if (recuperation) return afficherEcran("nouveau-mdp");
      // setTimeout : évite d'appeler Supabase à l'intérieur du callback (recommandation officielle)
      setTimeout(() => entrer(session.user), 0);
    }
  });
}

async function entrer(user, forcer = false) {
  if (enCours || (entre === user.id && !forcer)) return;
  enCours = true;
  try {
    afficherEcran("chargement");
    state.user = user;
    const moi = await chargerProfils();
    if (!moi) {
      toast("Ce compte n'est pas autorisé à utiliser OnlyUs.", "erreur");
      return await sb.auth.signOut();
    }
    state.device = await enregistrerAppareil();
    if (state.device.status !== "approved") return barriere(state.device.status);
    ouvrirApp(user);
  } catch (e) {
    $("#erreur-texte").textContent = traduireErreur(e);
    afficherEcran("erreur");
  } finally {
    enCours = false;
  }
}

function barriere(statut) {
  entre = null;
  chat.stop();
  $("#appareil-titre").textContent = statut === "revoked" ? "Appareil révoqué" : "Appareil en attente d'approbation";
  $("#appareil-texte").textContent = statut === "revoked"
    ? "Cet appareil n'est plus autorisé. Contactez le propriétaire."
    : "C'est la première connexion depuis cet appareil. Le propriétaire doit l'autoriser (menu Profil > Appareils, depuis un appareil déjà autorisé).";
  afficherEcran("appareil");
}

function ouvrirApp(user) {
  entre = user.id;
  if (!appInitialisee) {
    home.init($("#vue-accueil"));
    chat.init($("#vue-discussion"));
    profil.init($("#vue-profil"));
    appInitialisee = true;
  }
  chat.start();
  afficherEcran("app");
  route();
}

function route() {
  if (entre === null) return;
  const nom = location.hash.replace(/^#\/?/, "");
  vueCourante = VUES[nom] ? nom : "accueil";
  for (const n of Object.keys(VUES)) $(`#vue-${n}`).hidden = n !== vueCourante;
  document.querySelectorAll("#nav a").forEach((a) => {
    const actif = a.dataset.vue === vueCourante;
    a.classList.toggle("actif", actif);
    actif ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
  if (vueCourante === "discussion") $("#pastille-chat").hidden = true;
  VUES[vueCourante].show();
}

function sortir() {
  entre = null;
  chat.stop();
  reinitialiser();
  $("#pastille-chat").hidden = true;
  if (!recuperation) afficherEcran("auth");
}

// Si le propriétaire révoque cet appareil pendant que l'app est ouverte
async function verifierAppareil() {
  if (document.visibilityState !== "visible" || entre === null) return;
  if (Date.now() - dernierControle < 60000) return;
  dernierControle = Date.now();
  try {
    const statut = await statutAppareilActuel();
    if (statut !== "approved") barriere(statut);
  } catch { /* hors ligne : on ne bloque pas */ }
}
