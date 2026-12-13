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

// Rejoue l'animation d'entrée d'une vue (accueil, discussion, profil).
export function animerVue(element) {
  if (!element || mouvementReduit()) return;
  element.classList.remove("vue--entree");
  void element.offsetWidth; // force le redémarrage de l'animation
  element.classList.add("vue--entree");
}
