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

  // Conversation volontairement longue : de quoi faire défiler et voir les
  // messages se poser, ainsi que les séparateurs de jour.
  activerDemo([
    { id: "demo-a1", sender_id: AUTRE.id, body: "Bonne nuit 🌙", created_at: ilYA(1520) },
    { id: "demo-a2", sender_id: MOI.id, body: "À demain, dors bien.", created_at: ilYA(1512), statut: "lu" },
    { id: "demo-a3", sender_id: AUTRE.id, body: "Tu as pensé au rendez-vous de jeudi ?", created_at: ilYA(1490) },
    { id: "demo-a4", sender_id: MOI.id, body: "Oui, c'est noté dans l'agenda.", created_at: ilYA(1484), statut: "lu" },
    { id: "demo-a5", sender_id: AUTRE.id, body: "Parfait. Je m'occupe du trajet.", created_at: ilYA(1470) },
    { id: "demo-b1", sender_id: AUTRE.id, body: "Réveil difficile ce matin 😅", created_at: ilYA(410) },
    { id: "demo-b2", sender_id: MOI.id, body: "Le café est prêt, courage.", created_at: ilYA(402), statut: "lu" },
    { id: "demo-b3", sender_id: AUTRE.id, body: "Merci ❤️", created_at: ilYA(396) },
    { id: "demo-b4", sender_id: MOI.id, body: "Je prends le bus de 8 h 10.", created_at: ilYA(380), statut: "lu" },
    { id: "demo-b5", sender_id: AUTRE.id, body: "Prends un parapluie, il pleut ici.", created_at: ilYA(360) },
    { id: "demo-b6", sender_id: MOI.id, body: "Bien vu, je l'ai pris.", created_at: ilYA(330), statut: "lu" },
    { id: "demo-c1", sender_id: AUTRE.id, body: "Le dossier est prêt pour ce soir ?", created_at: ilYA(300) },
    { id: "demo-c2", sender_id: MOI.id, body: "Presque, il me reste deux pages.", created_at: ilYA(292), statut: "lu" },
    { id: "demo-c3", sender_id: AUTRE.id, body: "Tu veux que je relise ?", created_at: ilYA(280) },
    { id: "demo-c4", sender_id: MOI.id, body: "Avec plaisir, je te l'envoie ce midi.", created_at: ilYA(272), statut: "lu" },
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
