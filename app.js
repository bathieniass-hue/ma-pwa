// ===== Initialisation =====
const { SUPABASE_URL, SUPABASE_KEY } = window.APP_CONFIG || {};
const configOk =
  SUPABASE_URL && SUPABASE_KEY &&
  !SUPABASE_URL.includes("VOTRE-PROJET") && !SUPABASE_KEY.includes("VOTRE_CLE");

const $ = (sel) => document.querySelector(sel);
const ecrans = ["#ecran-config", "#ecran-auth", "#ecran-app", "#ecran-nouveau-mdp"];

function afficherEcran(id) {
  ecrans.forEach((e) => ($(e).hidden = e !== id));
  $("#btn-deconnexion").hidden = id !== "#ecran-app";
}

let timerMessage;
function message(texte, type = "info") {
  const el = $("#message");
  el.textContent = texte;
  el.className = `message ${type}`;
  el.hidden = false;
  clearTimeout(timerMessage);
  timerMessage = setTimeout(() => (el.hidden = true), 5000);
}

function traduireErreur(err) {
  const m = (err && err.message) || String(err);
  if (/Invalid login credentials/i.test(m)) return "Email ou mot de passe incorrect.";
  if (/Email not confirmed/i.test(m)) return "Confirmez d'abord votre email (vérifiez votre boîte de réception).";
  if (/already registered/i.test(m)) return "Un compte existe déjà avec cet email.";
  if (/Password should be/i.test(m)) return "Mot de passe trop court (6 caractères minimum).";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Connexion internet impossible.";
  return m;
}

function bloquer(form, etat) {
  form.querySelectorAll("button, input, textarea").forEach((el) => (el.disabled = etat));
}

if (!configOk) {
  afficherEcran("#ecran-config");
} else {
  demarrer();
}

function demarrer() {
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  // ===== Session =====
  sb.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") return afficherEcran("#ecran-nouveau-mdp");
    // setTimeout évite d'appeler Supabase à l'intérieur du callback (recommandation officielle)
    setTimeout(() => (session ? ouvrirApp(session.user) : afficherEcran("#ecran-auth")), 0);
  });

  // ===== Onglets =====
  document.querySelectorAll(".onglet").forEach((btn) =>
    btn.addEventListener("click", () => {
      document.querySelectorAll(".onglet").forEach((b) => b.classList.toggle("actif", b === btn));
      $("#form-connexion").hidden = btn.dataset.onglet !== "connexion";
      $("#form-inscription").hidden = btn.dataset.onglet !== "inscription";
    })
  );

  // ===== Inscription =====
  $("#form-inscription").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const d = Object.fromEntries(new FormData(f));
    bloquer(f, true);
    const { data, error } = await sb.auth.signUp({
      email: d.email.trim(),
      password: d.password,
      options: {
        data: { nom: d.nom.trim() },
        emailRedirectTo: location.origin + location.pathname,
      },
    });
    bloquer(f, false);
    if (error) return message(traduireErreur(error), "erreur");
    f.reset();
    if (!data.session) {
      message("Compte créé. Ouvrez l'email de confirmation pour activer votre compte.", "succes");
    }
  });

  // ===== Connexion =====
  $("#form-connexion").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const d = Object.fromEntries(new FormData(f));
    bloquer(f, true);
    const { error } = await sb.auth.signInWithPassword({ email: d.email.trim(), password: d.password });
    bloquer(f, false);
    if (error) return message(traduireErreur(error), "erreur");
    f.reset();
  });

  // ===== Mot de passe oublié =====
  $("#btn-oubli").addEventListener("click", async () => {
    const email = $("#form-connexion").email.value.trim();
    if (!email) return message("Saisissez d'abord votre email.", "erreur");
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: location.origin + location.pathname,
    });
    if (error) return message(traduireErreur(error), "erreur");
    message("Si ce compte existe, un email de réinitialisation a été envoyé.", "succes");
  });

  $("#form-nouveau-mdp").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    bloquer(f, true);
    const { error } = await sb.auth.updateUser({ password: f.password.value });
    bloquer(f, false);
    if (error) return message(traduireErreur(error), "erreur");
    f.reset();
    message("Mot de passe modifié.", "succes");
    const { data } = await sb.auth.getSession();
    data.session ? ouvrirApp(data.session.user) : afficherEcran("#ecran-auth");
  });

  // ===== Déconnexion =====
  $("#btn-deconnexion").addEventListener("click", async () => {
    await sb.auth.signOut();
    $("#liste-notes").innerHTML = "";
  });

  // ===== Application : notes =====
  function ouvrirApp(user) {
    $("#nom-utilisateur").textContent = user.user_metadata?.nom || user.email;
    afficherEcran("#ecran-app");
    chargerNotes();
  }

  async function chargerNotes() {
    const { data, error } = await sb
      .from("notes")
      .select("id, titre, contenu, created_at")
      .order("created_at", { ascending: false });
    if (error) return message(traduireErreur(error), "erreur");
    afficherNotes(data);
  }

  function afficherNotes(notes) {
    const ul = $("#liste-notes");
    ul.innerHTML = "";
    $("#liste-vide").hidden = notes.length > 0;
    for (const n of notes) {
      const li = document.createElement("li");
      li.className = "note";
      const h3 = document.createElement("h3");
      h3.textContent = n.titre;
      const p = document.createElement("p");
      p.textContent = n.contenu || "";
      const date = document.createElement("small");
      date.textContent = new Date(n.created_at).toLocaleString("fr-FR");
      const suppr = document.createElement("button");
      suppr.className = "btn btn-danger";
      suppr.textContent = "Supprimer";
      suppr.addEventListener("click", () => supprimerNote(n.id));
      li.append(h3, p, date, suppr);
      ul.append(li);
    }
  }

  $("#form-note").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const d = Object.fromEntries(new FormData(f));
    bloquer(f, true);
    // user_id est rempli automatiquement par la base (default auth.uid())
    const { error } = await sb.from("notes").insert({ titre: d.titre.trim(), contenu: d.contenu.trim() });
    bloquer(f, false);
    if (error) return message(traduireErreur(error), "erreur");
    f.reset();
    message("Note ajoutée.", "succes");
    chargerNotes();
  });

  async function supprimerNote(id) {
    if (!confirm("Supprimer cette note ?")) return;
    const { error } = await sb.from("notes").delete().eq("id", id);
    if (error) return message(traduireErreur(error), "erreur");
    chargerNotes();
  }
}

// ===== PWA : service worker, installation, hors ligne =====
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js"));
}

let promptInstallation;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptInstallation = e;
  $("#btn-installer").hidden = false;
});
$("#btn-installer").addEventListener("click", async () => {
  if (!promptInstallation) return;
  promptInstallation.prompt();
  await promptInstallation.userChoice;
  promptInstallation = null;
  $("#btn-installer").hidden = true;
});
window.addEventListener("appinstalled", () => ($("#btn-installer").hidden = true));

function majHorsLigne() {
  $("#bandeau-horsligne").hidden = navigator.onLine;
}
window.addEventListener("online", majHorsLigne);
window.addEventListener("offline", majHorsLigne);
majHorsLigne();
