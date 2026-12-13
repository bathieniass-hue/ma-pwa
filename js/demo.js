// Mode aperçu (?demo=1) : affiche l'interface complète avec des données fictives,
// SANS backend. Purement visuel : aucune requête réseau, aucun envoi réel.
// Permet de juger l'animation et l'écran d'accueil avant même d'avoir configuré Supabase.
import { state } from "./state.js";
import { el } from "./ui.js";
import { activerDemo } from "./chat.js";

export const estDemo = () => new URLSearchParams(location.search).get("demo") === "1";

const ilYA = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();

const MOI = { id: "demo-1", role: "owner", display_name: "Awa", status_text: "En route pour le bureau" };
const AUTRE = { id: "demo-2", role: "member", display_name: "Moussa", status_text: "Disponible vers 18 h" };

export function preparerDemo() {
  state.demo = true;
  state.user = { id: MOI.id, email: "apercu@onlyus.example" };
  state.me = MOI;
  state.partner = AUTRE;
  state.device = { device_id: "demo-appareil-1", status: "approved", email_verified: true, first_device: true };

  state.appareilsDemo = [
    { id: "demo-appareil-1", label: "Android · Chrome", status: "approved", created_at: ilYA(60 * 24 * 12), last_seen_at: ilYA(1) },
    { id: "demo-appareil-2", label: "Mac · Safari", status: "approved", created_at: ilYA(60 * 24 * 3), last_seen_at: ilYA(180) },
    { id: "demo-appareil-3", label: "Windows · Edge", status: "pending", created_at: ilYA(8), last_seen_at: ilYA(8) },
  ];

  activerDemo([
    { id: "demo-m1", sender_id: AUTRE.id, body: "Bien arrivé au bureau ?", created_at: ilYA(140) },
    { id: "demo-m2", sender_id: MOI.id, body: "Oui, à l'instant. Le trajet était calme ce matin.", created_at: ilYA(133), statut: "distribue" },
    { id: "demo-m3", sender_id: AUTRE.id, body: "Tant mieux. On mange ensemble ce soir ?", created_at: ilYA(96) },
    { id: "demo-m4", sender_id: MOI.id, body: "Avec plaisir, je rentre vers 19 h.", created_at: ilYA(88), statut: "lu" },
    { id: "demo-m5", sender_id: AUTRE.id, body: "Je m'occupe du dîner alors 🍲", created_at: ilYA(21) },
    { id: "demo-m6", sender_id: MOI.id, body: "Cc", created_at: ilYA(14), statut: "envoye" },
  ]);

  afficherBandeau();
}

// Bandeau discret sous la barre du haut + sortie du mode aperçu.
function afficherBandeau() {
  const barre = document.querySelector(".topbar");
  if (!barre) return;
  const bandeau = el("div", { class: "demo-bandeau" },
    el("span", { text: "Mode aperçu · données de démonstration, aucun envoi réel." }),
    el("a", { href: location.pathname + location.hash, text: "Quitter" }));
  barre.insertAdjacentElement("afterend", bandeau);
}
