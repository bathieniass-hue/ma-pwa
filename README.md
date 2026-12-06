# Ma PWA : modèle de départ avec Supabase

Une application web progressive (PWA) installable, avec :
- inscription (nom, email, mot de passe) et confirmation par email ;
- connexion, déconnexion et « mot de passe oublié » ;
- enregistrement de données : chaque utilisateur crée, voit et supprime ses propres notes ;
- installation sur l'écran d'accueil et fonctionnement de l'interface hors ligne.

## Fichiers

| Fichier | Rôle |
|--|--|
| `index.html` | Structure des écrans |
| `style.css` | Design adapté au mobile |
| `app.js` | Logique : inscription, connexion, notes, installation |
| `config.js` | Vos clés Supabase (à remplir) |
| `manifest.json` | Nom, couleurs et icônes de la PWA |
| `sw.js` | Service worker (cache et mode hors ligne) |
| `schema.sql` | Création de la table et des règles de sécurité |
| `icons/` | Icônes de l'application |

## Mise en route depuis le téléphone

### 1. Créer le projet Supabase
1. Allez sur supabase.com dans Chrome, créez un compte puis un projet (choisissez une région proche, par exemple en Europe).
2. Ouvrez **SQL Editor** > **New query**, collez le contenu de `schema.sql`, puis touchez **Run**.

### 2. Brancher vos clés
1. Dans Supabase, ouvrez **Project Settings** > **API** (ou **API Keys**).
2. Copiez la **Project URL** et la clé publique (**anon** ou **publishable**).
3. Collez-les dans `config.js` avec Acode.

Ne mettez jamais la clé `service_role` (secrète) dans le site.

### 3. Configurer les redirections email
Dans **Authentication** > **URL Configuration** :
- **Site URL** : l'adresse de votre site en ligne (par exemple `https://votre-nom.github.io/ma-pwa/`) ;
- **Redirect URLs** : ajoutez la même adresse.

Sans ce réglage, les liens des emails de confirmation et de réinitialisation renvoient vers une mauvaise page.

### 4. Mettre en ligne
Envoyez le dossier sur GitHub, puis activez **GitHub Pages** (Settings > Pages > branche `main`). Vous pouvez aussi utiliser Netlify (glisser-déposer du dossier). Une PWA a besoin de HTTPS, et ces hébergeurs le fournissent.

### 5. Installer
Ouvrez le site dans Chrome. Touchez le bouton **Installer** en haut, ou le menu ⋮ > **Ajouter à l'écran d'accueil**.

## Tester en local (facultatif)
Dans Termux ou dans le terminal d'Acode, depuis le dossier du projet :
```
npx serve .
```
Ouvrez ensuite `http://localhost:3000`. Le service worker fonctionne aussi sur `localhost`.

## Personnaliser
- **Nom et couleurs** : `manifest.json`, la balise `theme-color` dans `index.html`, et les variables en haut de `style.css`.
- **Après chaque mise à jour** : changez `ma-pwa-v1` en `ma-pwa-v2` dans `sw.js` pour que les téléphones récupèrent la nouvelle version.
- **Autres données** (produits, commandes...) : copiez le modèle de la table `notes` dans `schema.sql`, avec ses 4 règles de sécurité, puis utilisez `sb.from("ma_table")` dans `app.js`.
- **Pendant les tests** : vous pouvez désactiver la confirmation email dans **Authentication** > **Sign In / Providers** > **Email** > « Confirm email ». Réactivez-la avant la mise en production.

## Bon à savoir
- Sur l'offre gratuite, Supabase met le projet en pause après une semaine d'inactivité. Il suffit de le réactiver depuis le tableau de bord.
- Supabase limite l'envoi d'emails avec son serveur par défaut. Pour un vrai lancement, configurez votre propre serveur SMTP (Brevo, Resend...) dans **Authentication** > **Emails**.
