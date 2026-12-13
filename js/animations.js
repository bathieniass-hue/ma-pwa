// Animations d'interface : ouverture, changements d'écran, apparitions en cascade.
// Ce module ne touche à aucune donnée : il ne fait que du mouvement.

const REDUIT = "(prefers-reduced-motion: reduce)";

export const mouvementReduit = () => window.matchMedia(REDUIT).matches;

// Retire l'écran d'ouverture une fois son animation jouée.
// Le CSS le fait aussi disparaître seul : ce minuteur ne fait que libérer le nœud.
export function initOuverture() {
  const splash = document.getElementById("splash");
  if (!splash) return;
  const duree = mouvementReduit() ? 700 : 2400;
  setTimeout(() => splash.remove(), duree);
}

// Décalle l'apparition des éléments d'une liste (--i est lu par le CSS).
export function cascade(racine, selecteur = ".apparait") {
  if (!racine) return;
  [...racine.querySelectorAll(selecteur)].forEach((n, i) => {
    n.style.setProperty("--i", String(Math.min(i, 8)));
  });
}

// Révèle les éléments d'une liste au fur et à mesure du défilement.
// Renvoie null si le navigateur ne sait pas le faire ou si l'utilisateur
// préfère moins de mouvement : dans ce cas les éléments restent visibles.
export function revelerAuDefilement(conteneur, { classe = "est-revele", surRevelation } = {}) {
  if (!conteneur || mouvementReduit() || !("IntersectionObserver" in window)) return null;
  let observateur = null;
  observateur = new IntersectionObserver((entrees) => {
    for (const e of entrees) {
      if (!e.isIntersecting) continue;
      e.target.classList.add(classe);
      if (observateur) observateur.unobserve(e.target);
      if (surRevelation) surRevelation(e.target);
    }
  }, { root: conteneur, threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  return observateur;
}

// Rejoue l'animation d'entrée d'une vue (accueil, discussion, profil).
export function animerVue(element) {
  if (!element || mouvementReduit()) return;
  element.classList.remove("vue--entree");
  void element.offsetWidth; // force le redémarrage de l'animation
  element.classList.add("vue--entree");
}
