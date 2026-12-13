# OnlyUs : V0.2

Application web progressive (PWA) **privée pour deux personnes** : connexion, profils, accueil personnalisé, discussion en temps réel. Thème bleu ciel, installable sur Android.

> **État de la sécurité**
> - Accès réservé à 2 comptes (limite appliquée par la base), RLS sur toutes les tables.
> - **Le chiffrement de bout en bout n'est PAS implémenté.** Les messages sont protégés en transit (HTTPS) et par RLS, mais lisibles côté serveur. Voir `ARCHITECTURE.md`.
> - La clé `service_role` n'est nulle part dans ce projet.

## Contenu

| Fichier / dossier | Rôle |
|--|--|
| `index.html` | Écrans, navigation, politique CSP |
| `css/style.css` | Thème bleu ciel |
| `js/main.js` | Session, appareil autorisé, navigation |
| `js/auth.js` | Connexion, mot de passe oublié (aucune inscription) |
| `js/chat.js` | Discussion : envoi, temps réel, rattrapage |
| `js/home.js`, `js/profile.js` | Accueil, profil, appareils |
| `js/devices.js`, `js/profiles.js`, `js/supabase.js`, `js/state.js`, `js/ui.js`, `js/pwa.js` | Modules de support |
| `js/animations.js` | Écran d'ouverture, transitions, apparitions en cascade |
| `js/demo.js` | Mode aperçu `?demo=1` : interface complète, données fictives, sans backend |
| `config.js` | URL + clé **publique** Supabase (à remplir) |
| `sw.js`, `manifest.json`, `icons/` | PWA |
| `supabase/01_schema.sql` | Tables, RLS, triggers, temps réel |
| `supabase/02_verification.sql` | Contrôles et tests RLS |

## Statuts des messages

Dans la discussion, l'heure et la coche tiennent sur la **même ligne que le texte** quand le message est court ; elles passent en bas à droite quand il est long.

| Indicateur | Sens |
|--|--|
| horloge | en attente d'envoi |
| 1 coche | envoyé (enregistré par le serveur) |
| 2 coches | distribué |
| 2 coches bleues | lu |

« Distribué » et « lu » ne sont pas encore alimentés par la base : `js/chat.js` lit déjà les colonnes
`delivered_at` / `read_at` (fonction `statutLigne`), il suffira donc de les ajouter au schéma.
En attendant, seul « envoyé » est réel ; `?demo=1` fait défiler les quatre états pour les voir.

Les boutons **photo** et **micro** sont visibles mais désactivés : l'envoi de médias dépend de
Supabase Storage, qui n'est pas encore configuré.

## Voir le résultat tout de suite

Aucun backend n'est nécessaire pour juger l'interface et les animations.

- **En ligne** : ajoutez `?demo=1` à l'adresse du site, par exemple
  `https://VOTRE-NOM.github.io/onlyus/?demo=1`.
  L'accueil, la discussion et le profil s'affichent avec des données fictives, et un bandeau
  « Mode aperçu » rappelle qu'aucun message n'est réellement envoyé. Le lien **Quitter** revient au site normal.
- **En local** : les modules ES ne fonctionnent pas en `file://`, il faut un petit serveur.

  ```bash
  python3 -m http.server 5173
  # puis ouvrir http://localhost:5173/?demo=1
  ```

## Déploiement pas à pas

### 1. Projet Supabase dédié
1. supabase.com > **New project**, nommé `onlyus`, région Europe. Projet indépendant de NioHub.
2. **Avant** d'exécuter quoi que ce soit : relisez `supabase/01_schema.sql`.

### 2. Verrouiller l'authentification
Dans **Authentication** (les libellés peuvent varier légèrement) :
1. **Sign In / Providers** : désactivez **Allow new users to sign up** (aucune inscription publique).
2. Laissez **Anonymous sign-ins** désactivé.
3. Réglez la longueur minimale du mot de passe à **12** si l'option est proposée.

### 3. Créer les deux comptes (manuellement)
**Authentication > Users > Add user > Create new user** : email + mot de passe, cochez **Auto Confirm User**.
Créez **d'abord le compte propriétaire** : le premier profil créé devient `owner`.
Un troisième compte sera refusé par la base.

### 4. Exécuter le SQL
**SQL Editor > New query** : collez `supabase/01_schema.sql` > **Run**. Puis exécutez `02_verification.sql` bloc par bloc et comparez avec les résultats attendus indiqués en commentaire.

### 5. Brancher le frontend
1. **Project Settings > API** : copiez l'URL du projet et la clé **publique** (`anon` ou `publishable`).
2. Collez-les dans `config.js`. Si vous collez une clé secrète par erreur, l'app la refuse.

### 6. Redirections email
**Authentication > URL Configuration** : Site URL = l'adresse de votre site (ex. `https://VOTRE-NOM.github.io/onlyus/`), et ajoutez-la aux Redirect URLs. Nécessaire pour « mot de passe oublié ».
Le serveur d'email par défaut de Supabase est très limité : prévoyez un SMTP personnalisé si vous comptez sur cette fonction.

### 7. Hébergement GitHub Pages
1. Créez un dépôt (privé ou public ; la clé publique peut y figurer, la `service_role` jamais) et envoyez-y **le contenu** de ce dossier à la racine.
2. **Settings > Pages** > Deploy from a branch > `main` / `/ (root)`.
3. Attendez l'URL HTTPS (HTTPS est obligatoire pour une PWA).

### 8. Installer sur Android
Ouvrez l'URL dans Chrome, connectez-vous, puis bouton **Installer** (en haut) ou menu ⋮ > **Ajouter à l'écran d'accueil**.

### 9. Mise à jour
Changez la version à **deux endroits** à chaque modification, sinon les téléphones peuvent
garder l'ancienne version, ou le Profil affiche un numéro périmé :

- `sw.js` → `VERSION` : nom du cache (ex. `onlyus-v0.2.1`) ;
- `js/ui.js` → `VERSION` : numéro affiché dans le Profil (ex. `0.2.1`).

## Liste de contrôle des tests

- [ ] Connexion du compte 1, puis du compte 2 (autre navigateur ou téléphone).
- [ ] Le profil de chacun se modifie ; l'autre voit le nouveau nom et statut sur l'Accueil.
- [ ] Un message envoyé par l'un apparaît chez l'autre **sans recharger**.
- [ ] Écran verrouillé 1 minute, puis retour : les messages manqués réapparaissent.
- [ ] Mode avion : bandeau hors ligne ; l'interface s'ouvre ; l'envoi échoue proprement et se relance au toucher.
- [ ] Animation d'ouverture jouée une fois, puis l'écran de connexion apparaît.
- [ ] Une carte de l'accueil glisse en apparaissant ; un nouveau message rebondit ; rien ne bouge si le téléphone est réglé sur « réduire les animations ».
- [ ] `?demo=1` : l'interface est complète, le bandeau « Mode aperçu » est visible, aucun envoi ne part.
- [ ] Un message court affiche heure + coche sur la même ligne ; un message long les laisse en bas à droite.
- [ ] En aperçu, un message envoyé passe par horloge → 1 coche → 2 coches → 2 coches bleues.
- [ ] Envoi : la bulle part du côté de son auteur, la coche se dessine, l'icône d'envoi fait une onde.
- [ ] Défilement : les anciens messages se posent en apparaissant et l'en-tête prend une ombre.
- [ ] Avec « réduire les animations » activé : aucun mouvement, tout reste lisible.
- [ ] Un 3e compte est refusé (Authentication > Users).
- [ ] `02_verification.sql` : blocs A à F conformes ; tests simulés G conformes.
- [ ] Sans connexion : `/#/discussion` renvoie à l'écran de connexion.
- [ ] Le 2e appareil du même compte apparaît « En attente » jusqu'à approbation.

## Dépannage

- **Écran blanc** : ouvrez la console (Chrome distant). La balise CSP de `index.html` peut être incriminée ; retirez-la temporairement pour diagnostiquer, puis corrigez et remettez-la.
- **« Configuration requise »** : `config.js` non rempli.
- **Messages non temps réel** : vérifiez le bloc F de `02_verification.sql`.
- **« Appareil en attente »** après réinstallation ou effacement des données : l'identifiant d'appareil est stocké dans le navigateur ; un nouvel identifiant = nouvel appareil à approuver.
- **Ancienne version affichée après une mise à jour** : le service worker sert le cache. Rechargez deux fois, ou videz les données du site (Chrome > Paramètres > Stockage).
- **Offre gratuite Supabase** : le projet est mis en pause après une période d'inactivité ; réactivez-le depuis le tableau de bord.
