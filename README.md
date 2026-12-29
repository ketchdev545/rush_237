# RUSH 237

Jeu de course arcade 3D Next.js et Three.js, sans compte joueur et sans base de données. Le pseudo, la peinture et les records solo sont conservés dans le navigateur. Les salons vivent en mémoire.

## Démarrage sous Windows, macOS ou Linux

Le rendu exige WebGL 2 avec accélération graphique. Sur téléphone, joue de préférence en paysage. Utilise Node.js 22 ou 24 avec npm. Décompresse le ZIP puis ouvre le dossier qui contient package.json dans VS Code. Dans le terminal, exécute ces deux commandes.

```sh
npm install
npm run dev
```

Ouvre http://localhost:3000. Le terminal indique le port réel si le port 3000 est occupé. Le serveur des salons écoute sur le port 8787. Aucun fichier .env requis. Ctrl+C arrête le jeu.

Pour vérifier le multijoueur, ouvre un deuxième navigateur en navigation privée. Dans le premier, sélectionne Multijoueur, choisis un mode et crée un salon. Dans le second, entre son code de six caractères, puis clique sur Rejoindre. L’hôte donne le départ. Le circuit et le mode de l’hôte s’appliquent à tous.

Sur le même Wi-Fi, utilise l’adresse IPv4 du PC à la place de localhost sur le téléphone. Autorise si nécessaire Node.js sur ton réseau privé pour les deux ports. Un lien localhost ne permet pas de jouer via Internet.

## Pilotage

- Accélération automatique. Maintiens les flèches gauche et droite ou Q/D (A/D aussi). Freine avec flèche bas ou S. Espace ou Maj gauche active le nitro. Échap met en pause en solo. Sur mobile, maintiens les boutons tactiles.
- Le bouton de son active le moteur. Le jeu démarre en silence.
- Sprint de deux tours de 1,6 km avec 35 secondes pour terminer après la première arrivée. À zéro de résistance, la voiture repart au ralenti. En survie la vitesse augmente et les éliminations sont définitives.
- Freine avant les épingles et braque pendant le freinage pour déraper et recharger le nitro. Les glissières ralentissent la voiture. Les chocs latéraux déportent les adversaires et un choc arrière transfère de la vitesse.
- Évite les rochers, barricades, pneus mobiles et flaques d’huile. Les trois circuits ont des tracés différents. La carte montre la position de chaque voiture. Les obstacles et pouvoirs changent à chaque départ.
- Le serveur calcule la course en ligne. En solo, cinq adversaires automatiques roulent avec toi et utilisent les mêmes pouvoirs.

## Pouvoirs

Traverse une balise pour remplir une case libre. Au maximum trois pouvoirs, doublons autorisés. Les balises peuvent être ramassées par chaque voiture. Presse 1, 2 ou 3 (rangée supérieure ou pavé numérique) ou touche directement une case. Les cases restantes se décalent vers la gauche après utilisation. Le délai entre deux activations est de 0,45 seconde.

| Pouvoir | Effet |
|---|---|
| Fusée | Poursuit le premier concurrent devant toi à moins de 135 m. Un impact inflige 24 points de dégâts. |
| Mine | Laisse un piège actif 16 secondes, pour 24 points de dégâts. |
| Onde | Repousse les adversaires à moins de 23 m et inflige 18 points de dégâts. |
| Bouclier | Neutralise les dégâts pendant 4 secondes. Les contacts physiques restent actifs. |
| Turbo | Fournit 2,6 secondes de poussée sans utiliser la jauge de nitro. |

## Mise en ligne

Importe sur Vercel le dépôt contenant le projet, avec package.json à la racine. Garde le preset Next.js et la commande de compilation npm run build. Le solo fonctionne directement. Pour le jeu entre amis, choisis un seul des deux serveurs ci-dessous. Le client WebSocket ajoute automatiquement /CODE à l’adresse fournie. N’ajoute pas le code dans la variable.

### Option A — Serveur Node.js sur ton VPS

1. Copie ce dossier sur ton VPS, installe les dépendances avec npm ci et lance npm run server. Ce processus ne lance pas Next.js. Garde une seule instance en fonctionnement avec ton gestionnaire de processus. Le port par défaut est 8787, modifiable via PORT. Pour restreindre les clients web, définis GAME_ORIGIN sur l’origine exacte de ton jeu, par exemple https://mon-jeu.vercel.app sans barre finale.
2. Relie un sous-domaine avec certificat TLS à ce port. Si tu utilises Nginx, voici le bloc à placer dans le serveur HTTPS dédié au jeu.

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

3. Sur Vercel, dans Settings → Environment Variables, ajoute NEXT_PUBLIC_GAME_URL avec la valeur wss://jeu.exemple.com en remplaçant le domaine. Redéploie le projet après chaque changement de cette variable.

### Option B — PartyKit, sans VPS personnel

Un adaptateur séparé est fourni dans party.mjs. Cette option nécessite un compte auprès du fournisseur. Vérifie ses conditions et quotas. Depuis le dossier du jeu, choisis un nom de projet unique dans partykit.json puis exécute les commandes suivantes.

```sh
npx partykit@0.0.115 login
npx partykit@0.0.115 deploy
```

À partir du domaine obtenu, ajoute sur Vercel la variable NEXT_PUBLIC_GAME_URL avec une adresse de la forme wss://nom-du-projet.compte.partykit.dev/party (conserve /party). Redéploie ensuite Next.js. Cet adaptateur n’a pas été vérifié sur un compte distant.

## Vérifications et limites

- npm test lance les tests du moteur et des salons. npm run build compile Next.js. npm start sert la version compilée. Pour tester la production localement, renseigne NEXT_PUBLIC_GAME_URL=ws://localhost:8787 dans .env.local avant la compilation et lance npm run server dans un autre terminal.
- Le serveur local n’est pas lancé par Vercel. Le partage de mémoire entre instances Vercel n’est pas garanti. Le service de salons séparé évite cette dépendance.
- Une déconnexion retire le joueur de la course. Le premier pilote restant devient hôte. Un salon vide est effacé. Un redémarrage du serveur interrompt les parties. Pas de reprise en cours, de classement global ni de comptes.
- Projet prévu pour des parties privées entre amis. Avant une ouverture à grande échelle, prévoir des limites de connexions et des tests de charge. Les codes servent à rejoindre les salons et ne constituent pas une authentification.
