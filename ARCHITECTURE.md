# OnlyUs : architecture technique (V0.1)

## 1. Audit du projet de départ (`ma-pwa-main.zip`)

| Fichier | Constat | Décision |
|--|--|--|
| `index.html` | Inscription publique, formulaire de notes, Supabase chargé en `@2` flottant | Réécrit : connexion seule, 3 vues, CSP, module ES |
| `app.js` (monolithe) | Inscription, notes, session, PWA mélangés | Découpé en modules `js/*.js` |
| `style.css` | Thème vert, mobile correct | Remplacé par thème bleu ciel, bonnes pratiques conservées (safe-area, cibles 44px) |
| `sw.js` | Réseau d'abord + secours cache, exclut Supabase (**bon**) ; `addAll` fragile ; réponses HTTP potentiellement périmées | Conservé dans l'esprit ; `allSettled`, `no-cache`, cache versionné |
| `manifest.json` | Valide, nom/couleurs génériques | Renommé, couleurs ciel, `id` ajouté |
| `schema.sql` | Table `notes`, RLS par utilisateur (bon modèle) | Remplacé (voir §3) ; **non exécuté** : la base n'était pas configurée |
| `config.js` | Placeholders, avertissement `service_role` | Conservé ; l'app refuse en plus une clé secrète |
| `README.md`, icônes | Générique ; icônes vertes | Réécrit ; icônes bleu ciel régénérées |

Le système de notes est entièrement supprimé.

## 2. Principes

1. **Aucun secret dans le frontend** : uniquement l'URL et la clé publique.
2. **La base décide**, pas le client : limite de 2 comptes, rôles, statut des appareils, expéditeur des messages sont imposés par triggers, RLS et droits par colonne.
3. **Moindre privilège** : `anon` n'a aucun droit ; `authenticated` n'a que les colonnes nécessaires.
4. **Pas de `innerHTML` avec des données** : tout texte passe par `textContent`.
5. **Pas de build** : HTML/CSS/JS natifs, modules ES, version de supabase-js épinglée (`2.111.0`).

## 3. Modèle de données

| Table | Colonnes clés | Écriture par le client |
|--|--|--|
| `profiles` | `id` (= auth.users), `role` (owner/member), `display_name`, `status_text` | Uniquement `display_name`, `status_text`, de **son** profil |
| `devices` | `user_id`, `device_key`, `label`, `status` (pending/approved/revoked) | Insertion (statut forcé par trigger), `label`/`last_seen_at` ; statut via RPC propriétaire |
| `messages` | `id` (fourni par le client), `sender_id`, `body`, `kind`, `enc_version`, `reply_to`, `created_at` | Insertion de `id` + `body` seulement ; **ni modification ni suppression** |

Une seule conversation implicite : « les deux membres ». Pas de table `conversations` tant qu'il n'y a que deux personnes.

### Politiques RLS (7)

| Table | Politique | Règle |
|--|--|--|
| profiles | `profiles_select_members` | lecture si `is_member()` |
| profiles | `profiles_update_own` | `id = auth.uid()` |
| devices | `devices_select` | ses appareils, ou tous si propriétaire |
| devices | `devices_insert_own` | `user_id = auth.uid()` |
| devices | `devices_update_own` | ses appareils non révoqués |
| messages | `messages_select_members` | `is_member()` |
| messages | `messages_insert_own` | `is_member()` et `sender_id = auth.uid()` |

Un compte « anonyme » Supabase a aussi le rôle `authenticated`, mais n'a pas de profil : `is_member()` le bloque.

### Verrous
- **2 comptes max** : trigger `BEFORE INSERT` sur `profiles` (verrou consultatif contre la concurrence) ; échoue aussi la création du compte dans Authentication.
- **Rôle** : le premier profil devient `owner`, index unique partiel pour un seul propriétaire.
- **Appareils** : le 1er appareil d'un compte est approuvé automatiquement ; les suivants sont `pending` ; maximum 10 par compte.

## 4. Flux d'exécution

```
Chargement -> session ? -> profil existe ? -> appareil enregistré/approuvé ? -> App
                 non: Connexion   non: déconnexion     non: écran « Appareil en attente »
App: charge 40 derniers messages -> abonnement temps réel -> rattrapage (retour au premier plan, reconnexion)
Envoi: message affiché tout de suite (« Envoi… ») -> INSERT -> écho temps réel dédupliqué par id -> « ok » / « échec, réessayer »
```

## 5. Limites connues de la V0.1 (à connaître)

1. **Pas de chiffrement de bout en bout.** Les messages sont en clair en base. La colonne `enc_version = 0` (clair) réserve la place du futur format.
2. **Appareils : contrôle côté application.** La base empêche de se choisir un statut, mais elle ne bloque pas la lecture des messages depuis un appareil non approuvé, car le temps réel ne transmet pas d'identifiant d'appareil. Quelqu'un qui possède le mot de passe peut donc lire via l'API. La vraie protection serveur viendra avec un **second facteur (TOTP/MFA)** appliqué dans les politiques RLS, et/ou un *Auth Hook* qui lie la session à l'appareil.
3. **Hors ligne** : l'interface s'ouvre, mais les messages ne sont ni lisibles ni envoyables sans réseau.
4. Messages immuables (pas d'édition ni de suppression).
5. Pas de notifications (nécessite Web Push + fonction serveur).
6. Le SQL n'a pas pu être exécuté dans l'environnement de préparation (pas de PostgreSQL). Il est écrit selon les pratiques Supabase documentées, mais **la première exécution est un test réel** : d'où `02_verification.sql`.

## 6. Feuille de route

| Étape | Contenu | Impact schéma |
|--|--|--|
| V0.2 | MFA TOTP imposé (aal2 dans RLS), indicateur « lu », suppression douce | `messages.deleted_at`, politique UPDATE ciblée |
| V0.3 | Réponses et réactions, messages importants | table `reactions`, colonne `important` ; `reply_to` existe déjà |
| V0.4 | Photos et documents (Storage privé, URL signées, transfert temporaire avec expiration) | bucket + table `files` avec `expires_at` |
| V0.5 | Galerie et albums | tables `albums`, `album_items` |
| V0.6 | Notifications (Web Push + Edge Function) | table `push_subscriptions` |
| V0.7 | Mode hors ligne (file d'envoi IndexedDB, cache local) | aucun |
| V1.0 | **E2EE** | voir ci-dessous |
| Parallèle | Sauvegardes chiffrées (export chiffré côté client) | aucun |

### Plan E2EE (non implémenté)
Chaque appareil génère une paire de clés (WebCrypto, non exportable) ; clés publiques publiées dans `devices` ; message chiffré par une clé de conversation enveloppée pour chaque appareil approuvé ; `body` remplacé par `ciphertext` + `nonce` + `enc_version = 1`. Points durs à résoudre **avant** de l'annoncer : perte d'appareil, ajout d'un appareil (historique), sauvegarde des clés, vérification des empreintes. L'interface n'affichera « chiffré de bout en bout » qu'après implémentation **et** tests.

## 7. Modifications fichier par fichier

- **index.html** : suppression des onglets Inscription et du formulaire de notes ; ajout des écrans appareil/erreur, de la navigation basse, de la CSP, de `interactive-widget=resizes-content` (clavier Android) ; script en `type="module"`.
- **css/style.css** (ex `style.css`) : palette ciel, bulles de discussion, navigation basse, `100dvh`, safe-areas.
- **js/main.js** : remplace la logique de session de `app.js` ; ajoute contrôle du profil, de l'appareil et routeur à hash.
- **js/auth.js** : conserve connexion / mot de passe oublié / nouveau mot de passe ; **supprime l'inscription**.
- **js/chat.js, home.js, profile.js, devices.js** : nouveaux.
- **js/pwa.js** : extrait de `app.js` (installation, hors ligne).
- **sw.js** : cache versionné, `allSettled`, revalidation `no-cache`, liste de fichiers mise à jour ; Supabase toujours exclu.
- **manifest.json** : nom OnlyUs, couleurs, `id`.
- **supabase/01_schema.sql** : remplace `schema.sql` (notes supprimées).
