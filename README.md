# RUSH 237

Jeu de course et de combat 3D sur cinq circuits : Kribi, Douala, Yaoundé, le fond de l’océan et la Voie lactée. Next.js et Three.js, sans compte joueur ni base de données. Le pseudo, la voiture, la peinture, les réglages, les records et les médailles sont conservés dans le navigateur. Les salons vivent en mémoire.

## Démarrage

Il faut Node.js 22 ou 24. Décompresse le ZIP, ouvre le dossier qui contient `package.json` dans VS Code, puis dans le terminal :

```sh
npm install
npm run dev
```

Ouvre http://localhost:3000. Le serveur des salons écoute sur le port 8787. Aucun fichier `.env` n’est requis. Ctrl+C arrête le jeu.

Navigateurs : WebGL 2 et requêtes de conteneur CSS, soit Chrome 105, Safari 16 (iOS 16) ou Firefox 110 au minimum.

### Tester sur ton téléphone

Sur le même Wi-Fi, lance `npm run dev` puis ouvre `http://ADRESSE-IPv4-DU-PC:3000` sur le téléphone. Autorise Node.js sur ton réseau privé pour les ports 3000 et 8787 si Windows le demande.

Le plein écran et le verrouillage en paysage demandent une page en HTTPS. En HTTP local, c’est la rotation par CSS qui prend le relais : teste donc aussi la version en ligne.

## Paysage forcé

- Le jeu est toujours affiché en paysage. Si le téléphone est tenu en portrait, toute la scène pivote d’un quart de tour (`app/style.css`, bloc `orientation: portrait`).
- Sur Android, « Prendre le départ » passe en plus en plein écran et verrouille l’orientation (`immerse()` dans `game/client.mjs`).
- Safari sur iPhone ne permet ni l’un ni l’autre : la rotation CSS suffit. Ajouté à l’écran d’accueil, le jeu s’ouvre sans barre d’adresse.

## Commandes

| Action | Téléphone | Clavier |
|---|---|---|
| Tourner | ‹ sous le pouce gauche, › sous le pouce droit | ← → ou Q/D (A/D) |
| Freiner | Frein, à côté de ‹ | ↓ ou S |
| Déraper | ‹ et › ensemble : la voiture garde le premier côté pressé | Frein en tournant |
| Nitro | Nitro, à côté de › | Espace ou Maj gauche |
| Pouvoirs | Toucher une case au centre | 1, 2, 3 |
| Pause (solo) | Bouton en haut à droite | Échap |

L’accélération est automatique. Le doigt peut glisser d’une commande à l’autre sans être levé. Presser le nitro dans la dernière demi-seconde avant GO donne un départ canon ; le tenir plus tôt fait patiner.

## Conduite

Deux réglages, dans Réglages et dans la pause :

| Réglage | Choix | Effet |
|---|---|---|
| Aide à la conduite | **Assistée**, Normale, Libre | Assistée : la voiture suit la route, se redresse près du bord et s’écarte du séparateur ; tu choisis ta trajectoire et ta voie. Libre : tu tiens chaque virage. |
| Direction | **Douce**, Normale, Vive | Vitesse à laquelle les roues tournent quand tu appuies. |

Les choix en gras sont ceux du premier lancement. Pour les changer ou modifier leur force : `aids` et `feels`, en haut de `game/physics.mjs`.

## Garage

| Voiture | Type | Caractère |
|---|---|---|
| Panthère | Coupé | Équilibrée |
| Taxi 237 | Berline | Maniable, reprend vite |
| Lion | 4x4 | Solide, bouscule les autres |
| Flèche | Prototype | La plus rapide, fragile |
| Clando | Minibus | Lent, presque indestructible |
| Baroudeur | Buggy | Léger, démarre fort |

Vitesse, reprise, direction, solidité et masse se règlent dans `garage` (`game/physics.mjs`). Les formes 3D sont dans `game/car.mjs`.

## Circuits et routes qui se divisent

Chaque circuit se sépare trois fois en deux voies, puis elles se rejoignent. Un portique et un rappel à l’écran annoncent le choix : il suffit d’être du bon côté de la route au moment de la séparation.

| Circuit | 1re division | 2e division | 3e division |
|---|---|---|---|
| Kribi Sunset | Plage ou Corniche | Village ou Cocotiers | Pont ou Déviation |
| Douala Neon | Viaduc ou Docks | Tunnel ou Marché | Déviation ou Rocade |
| Yaoundé Gold | Crête ou Vallée | Quartier ou Échangeur | Piste rouge ou Déviation |
| Grand Bleu | Récif ou Épave | Grotte ou Méduses | Abysse ou Lagon |
| Voie Lactée | Anneaux ou Astéroïdes | Nébuleuse ou Station | Comète ou Trou noir |

Chaque voie a un atout : **Turbo** (accélérateurs au sol), **Pouvoirs** (plus de cases à ramasser) ou **Sans obstacle**. Les tracés sont dans `shapes`, les divisions dans `plans` (`game/track.mjs`).

## Règles

- **Sprint** : deux tours de 1,6 km. Une voiture détruite repart au ralenti après réparation. Les retardataires ont 35 secondes après la première arrivée.
- **Survie** : la vitesse augmente, les dégâts sont définitifs, le dernier en piste gagne. Après 45 secondes, les moteurs surchauffent : chaque pouvoir ramassé rend un peu d’état.
- **Difficulté** en solo : Facile, Normal, Difficile. Réglages dans `levels`, en haut de `game/race.mjs`.
- **Chocs** : les dégâts dépendent de la violence et de l’angle. Un contact décalé fait pivoter la voiture, et une voiture lourde pousse une légère. La tôle se plie, les débris volent, une voiture abîmée fume puis brûle.
- **Obstacles** : barrières, piles de pneus et cônes sont projetés ; les rochers arrêtent net ; les flaques d’huile font glisser ; les nids-de-poule secouent, sauf si on les prend entre les roues.
- **Aspiration** : rouler juste derrière un rival donne de la vitesse.

| Pouvoir | Effet |
|---|---|
| Fusée | Poursuit le premier concurrent devant toi à moins de 135 m. |
| Mine | Laisse un piège actif 16 secondes. |
| Onde | Repousse les adversaires à moins de 23 m. |
| Bouclier | Neutralise les dégâts pendant 4 secondes. |
| Turbo | 2,6 secondes de poussée sans utiliser la jauge. |

## Organisation du code

| Fichier | Rôle |
|---|---|
| `game/track.mjs` | Tracé, divisions et géométrie des circuits |
| `game/physics.mjs` | Voitures, aides, adhérence, chocs, glissières, obstacles |
| `game/race.mjs` | Règles, pouvoirs, dégâts, adversaires, difficulté |
| `game/client.mjs` | Boucle du navigateur, commandes, records, vibrations |
| `game/online.mjs`, `net.mjs`, `room.mjs` | Connexion, format des messages, salons |
| `game/draw.mjs` | Caméra, objets, qualité adaptative |
| `game/car.mjs`, `effects.mjs` | Les six voitures, les effets |
| `game/scenery.mjs`, `moods.mjs` | Route, terrain et mobilier ; ciel, lumière et couleurs de chaque circuit |
| `game/worlds/` | Décor propre à chaque circuit |
| `game/art.mjs`, `kit.mjs`, `icons.mjs` | Textures, assemblage de géométrie, icônes |
| `game/audio.mjs` | Sons et musiques synthétisés, sans fichier audio |
| `components/` | Interface React |

## Mise en ligne

Importe le dépôt sur Vercel avec `package.json` à la racine et garde le preset Next.js. Le solo fonctionne directement. Pour le jeu entre amis, choisis un des deux serveurs ci-dessous. Le client ajoute lui-même `/CODE` à l’adresse.

### Option A : serveur Node.js sur ton VPS

1. Copie ce dossier sur le VPS, lance `npm ci` puis `npm run server` avec ton gestionnaire de processus, en une seule instance. Port 8787 par défaut, modifiable avec `PORT`. Pour n’accepter que ton site, définis `GAME_ORIGIN`, par exemple `https://mon-jeu.vercel.app` sans barre finale.
2. Relie un sous-domaine avec certificat TLS à ce port. Bloc Nginx :

```nginx
location / {
    proxy_pass http://127.0.0.1:8787;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 90s;
}
```

3. Sur Vercel, dans Settings → Environment Variables, ajoute `NEXT_PUBLIC_GAME_URL` avec `wss://jeu.exemple.com`. Redéploie après chaque changement.

Mets à jour le site et le serveur ensemble : le format des messages a changé avec la version 4.

### Option B : PartyKit, sans VPS

```sh
npx partykit@0.0.115 login
npx partykit@0.0.115 deploy
```

Choisis d’abord un nom unique dans `partykit.json`. Ajoute ensuite sur Vercel `NEXT_PUBLIC_GAME_URL` avec `wss://nom-du-projet.compte.partykit.dev/party`. Cet adaptateur n’a pas été vérifié sur un compte distant.

## Multijoueur

- Le serveur calcule la course. Chaque navigateur prédit les voitures avec la même physique, pour que la direction réponde sans attendre le réseau.
- Après une coupure, le joueur a 20 secondes pour revenir : la voiture roule seule en attendant et le navigateur se reconnecte de lui-même.
- L’hôte peut changer de circuit et de mode dans le salon entre deux courses.

## Vérifications et limites

- `npm test` lance les tests du moteur, des messages et des salons. `npm run build` compile, `npm start` sert la version compilée.
- Pour tester la production en local, mets `NEXT_PUBLIC_GAME_URL=ws://localhost:8787` dans `.env.local` avant la compilation et lance `npm run server` dans un autre terminal.
- Un redémarrage du serveur interrompt les parties. Pas de classement global ni de comptes.
- Prévu pour des parties privées entre amis. Avant une ouverture à grande échelle, prévois des tests de charge. Les codes de salon ne sont pas une authentification.
- Les records des versions précédentes ne sont pas repris : les tracés et la physique ont changé.
