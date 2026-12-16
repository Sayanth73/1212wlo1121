# Boisbrume V3 · Le village et le Chasseur

Jeu de déduction sociale en français pour **4 à 20 amis**. Chaque personne joue dans son navigateur sur ordinateur ou téléphone. Seul l’hôte lance le serveur. Les règles, les cartes, les sons et les personnages sont intégrés au jeu.

[Télécharger la version Mac](Boisbrume%20V3%20-%20Chasseur%20et%20village%20-%20Mac.zip) · [Consulter les 29 rôles](AUDIT-ROLES-V3.md) · [Voir le salon](apercus/place-v3.jpg) · [Ouvrir le livre en image](apercus/livre-v3.jpg) · [Historique de la bêta 1](V3.md)

## Autour du feu

Crée un salon et clique sur **Inviter** pour copier le lien. Quand un ami rejoint le village, il monte sur son socle. Chacun peut ouvrir **Mon personnage** pour choisir sa silhouette et sa tenue. Le bouton **Je suis prêt** allume une lanterne au pied du personnage et ajoute une coche près du nom. Ce signal reste facultatif, l’hôte garde la main sur le départ.

Dans le salon 3D, glisse pour faire le tour du feu. Utilise la molette ou pince avec deux doigts pour zoomer. Clique sur un ami pour le voir de près. Au clavier, utilise les flèches, **+**, **−**, **P** pour parcourir les joueurs et **R** pour revenir à la vue d’ensemble.

Dans le **Livre du village**, l’hôte choisit les rôles et les options. Ajouter une place à une composition personnalisée ajoute un villageois. Pour enlever une place lorsqu’il ne reste que des rôles spéciaux, retire directement le rôle de ton choix.

Pendant les votes publics, tourne la vue à la souris, au doigt ou avec les flèches. Tes amis encore en vie voient ton personnage tourner la tête, acquiescer ou faire signe que non. La touche **R** recentre la vue. Les actions nocturnes restent privées. Le village s’assombrit progressivement après les éliminations annoncées.

### Essais locaux de la refonte

Après `npm ci`, lance `npm test` puis, avec Chromium installé pour Playwright, `npm run test:regards`, `npm run test:reunion` et `npm run test:amis`. La commande `npm run test:mesures` mesure le rendu avec 4, 10 et 20 personnages sur les trois niveaux graphiques. Ces essais locaux ne reproduisent pas une soirée entre amis sur plusieurs réseaux.

Pour refaire la courte démonstration des mouvements avec des signaux simulés, installe FFmpeg et lance `npm run demo:regards`.

## Première partie

Ouvre **Jouer.command**, puis choisis **Mon personnage** pour créer ton apparence avant la partie. Le salon propose la météo, l’observation des défunts et la bibliothèque de compositions. Le bouton en forme d’horloge ouvre tes bilans.

![La place du village sous la pleine lune](apercus/foret-v2.3.jpg)

## La course des astres

Sur l’accueil, passe de **Forêt nocturne** à **Boisbrume** avec la flèche droite pour observer l’aube. Après environ six secondes, utilise la flèche gauche pour voir le soir. Chaque passage complet au jour ou à la nuit fait avancer le ciel d’un demi-tour. Les deux astres suivent un arc incliné dans le même sens et se lèvent du côté opposé à leur coucher. Selon ta place, les branches et les toits peuvent les masquer.

Le cycle est accéléré pour accompagner les tours du village. La lune reste pleine et décalée d’un demi-tour par rapport au soleil. Les nuages, les couleurs et les lanternes suivent le passage du jour à la nuit.

Pour garder les astres immobiles, ouvre **Qualité graphique** avec le bouton en forme d’écran sur l’accueil et coche **Astres fixes**. Le soleil et la lune apparaissent et s’effacent au même endroit. Le choix reste local à ton navigateur, en 3D et en 2D. La préférence système de réduction des animations rend le changement immédiat.

Le soleil se couche pendant la distribution des rôles et à l’annonce du résultat du vote du village. L’élection du capitaine reste en plein jour.

## Caméra et voix en V2.3.1

La caméra garde son orientation quand ton tour commence ou se termine, y compris à l’aube et pendant les votes. Appuie sur **R** pour recentrer la vue. À l’ouverture d’un vote public, ton regard de nuit reste privé jusqu’à ce que tu tournes la tête.

La bouche suit l’intensité et les fréquences de la voix. Elle se referme entre les syllabes, même si le témoin de parole reste allumé. Le navigateur calcule ces mouvements à partir du son reçu, sans transmettre de données d’animation. Une voix anonyme n’anime aucun visage. La préférence de réduction des animations désactive les mouvements de bouche.

## Explorer les nouveaux décors

Utilise les flèches en bas à droite de l’accueil pour passer de la forêt nocturne au village de jour, puis à l’[automne](apercus/automne-v2.3.jpg) et à l’hiver. Cet aperçu est personnel. En partie, l’hôte choisit la carte dans le [salon](apercus/salon-v2.3.jpg) et le cycle jour et nuit suit les phases de jeu.

Les [visages en 3D](apercus/visage-v2.3.jpg) clignent des yeux et la bouche s’anime quand le joueur parle. Chaque place a un portrait assorti qui facilite le repérage pendant [le vote](apercus/election-v2.3.jpg).

Sur l’accueil, clique sur l’écran en haut à droite pour choisir **Éco**, **Équilibré** ou **Élevé**. Ton navigateur garde ce choix. Si WebGL est indisponible, le jeu utilise le rendu 2D.

## Inviter des amis par Internet

1. Sur le Mac qui héberge la soirée, lance **Jouer par Internet.command**. Laisse le Terminal ouvert et le Mac éveillé. Node.js 22 ou ultérieur est nécessaire. Sur Mac Apple Silicon, le lanceur peut télécharger le client officiel cloudflared et vérifier son empreinte. Sur les autres machines, installe cloudflared puis lance `npm run internet` depuis le dossier du jeu.
2. Attends l’ouverture du navigateur. Tu peux préparer la partie pendant que le lanceur vérifie le lien temporaire. **Garde l’adresse d’hôte pour toi.** Crée un salon, choisis les places et les rôles, puis enregistre les réglages.
3. Lis le statut Internet sous les places. Attends que le salon indique « Lien Internet vérifié ». Si Cloudflare ne répond pas au démarrage, le lanceur effectue jusqu’à trois tentatives. Si le service limite les demandes, attends quelques minutes avant de relancer. Clique sur le code du salon et envoie **le lien complet** à tes amis. Le lien contient une clé d’invitation. Le code seul ne fonctionne pas à distance. Les invités choisissent leur pseudo dans le navigateur. Ils peuvent écouter sans activer de micro.
4. Si quelqu’un a reçu le lien par erreur, exclus-le du salon s’il est déjà là, puis utilise **Renouveler le lien**. Les joueurs présents restent connectés. Toute personne qui possède l’invitation valide peut la transmettre.
5. À la fin de la soirée, fais **Ctrl+C** dans le Terminal. Le lien et la partie disparaissent. La prochaine soirée aura sa propre adresse.

Cette option lance une instance séparée du serveur local. Le site du jeu est accessible publiquement via un [tunnel temporaire Cloudflare](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/). L’entrée dans la partie exige une invitation. Le service est destiné aux essais et dépend du réseau et du fournisseur. Une interruption peut mettre fin à la soirée. Le [guide réseau](NETWORK.md) explique aussi comment configurer ton propre domaine HTTPS.

## Organiser une soirée sur le même réseau

1. Sur le Mac de l’hôte, ouvre **Jouer.command** et laisse le Terminal ouvert. Le jeu s’ouvre à [cette adresse locale](http://localhost:4175). Node.js 22 ou ultérieur et npm sont nécessaires. Lors du premier lancement depuis les sources, le script installe les dépendances si elles manquent.
2. Choisis **Créer un salon** et ton pseudo. Ajuste le nombre de places, puis choisis **Classique**, **Pouvoirs** ou **Chaos**. Modifie les quantités individuelles si tu veux une autre composition. Sélectionne le décor et enregistre les réglages. Le bouton **Reprendre mes derniers réglages** permet de retrouver ta composition dans un nouveau salon sur le même navigateur.
3. Clique sur le code pour copier le lien d’invitation. Sur le même réseau privé, tes amis ouvrent ce lien dans leur navigateur. Ils peuvent aussi ouvrir l’adresse réseau affichée dans le Terminal et saisir le code à cinq caractères. L’adresse localhost fonctionne uniquement sur le Mac qui héberge la partie.
4. Lance la partie quand tout le monde est présent. Le démarrage automatique, facultatif, attend cinq secondes après l’arrivée du dernier joueur. Le décompte s’annule si quelqu’un quitte le salon.
5. Après le verdict, l’hôte peut revenir au salon pour modifier les rôles et relancer une partie. Le bouton d’arrêt en cours de partie ramène le groupe au salon sans dévoiler les rôles.

Les places libres restent réservées aux humains. L’option de remplissage automatique et le solo à six places restent disponibles pour un essai. Les participants automatiques jouent des actions simples. Ils ne suivent pas les conversations.

## Choisir les rôles

Le livre des règles donne les pouvoirs des **29 rôles**. Le nombre de cartes doit correspondre aux places et la composition doit permettre à au moins deux camps de s’affronter. Les compositions personnalisées ne sont pas nécessairement équilibrées.

- Pour une première partie à six, **Classique** propose deux Loups-Garous, une Voyante, une Sorcière, un Chasseur et un Villageois.
- Pour découvrir les communications privées, essaie deux Loups-Garous, une Petite Fille, un Médium, Cupidon, un Garde, un Détective et un Villageois à huit.
- Pour varier les conditions de victoire, ajoute un Ange, un Bouffon ou un camp de Vampires avec son Chasseur. Le carnet et ta fiche personnelle expliquent les objectifs.

Les sièges sont mélangés au lancement ou distribués dans l’ordre d’arrivée. Les voisins comptent pour le Montreur d’ours et le Faucheur. Les cartes Boisbrume, Hiver et Automne proposent chacune une place circulaire dont les emplacements suivent le nombre de joueurs.

## Jouer

- **Ordinateur.** Clique dans le décor ou sur **Activer la visée**. Ce premier clic ne vote pas. Déplace la souris sans maintenir de bouton. Quand la croix devient dorée, vérifie le nom et clique pour choisir. **Échap** rend le pointeur pour les menus et les pouvoirs. **R** recentre la vue. Si le navigateur refuse de capturer la souris, sa position dans la fenêtre dirige la caméra. Ramène-la au centre pour regarder devant toi.
- **Se choisir.** Regarde tes pieds et clique quand **Moi** apparaît. Chaque pouvoir conserve ses restrictions. Un loup peut voter contre lui-même ou un autre loup. Si la meute le désigne, la Sorcière peut utiliser sa potion de vie sans découvrir son rôle.
- **Écran tactile.** Fais glisser pour regarder, puis touche un personnage ou un portrait. Le bandeau peut défiler. Il reste également disponible sur ordinateur pour les défunts que le Prêtre peut ressusciter.
- **Modifier un vote.** Clique sur une autre cible pour déplacer ta voix ou sur la même pour annuler. Les choix individuels peuvent être définitifs. Avec Cupidon ou le Détective, reclique sur ta première cible pour l’effacer. Avec le Pyromane, **Annuler le premier choix** permet de recommencer. Pour empoisonner, choisis d’abord **Potion de mort**. Tu peux annuler la visée avant le clic.
- Le premier scrutin de jour désigne le capitaine. Vient ensuite le vote d’élimination. En cas d’égalité, le capitaine départage les suspects. À sa mort, il choisit son successeur. La nuit, la meute tire au sort parmi les non-loups à égalité en tête. Si seuls des loups sont à égalité en tête, la meute ne fait aucune victime.
- En rythme normal, le débat peut durer trois minutes. Une fois tous les suffrages exprimés, le temps restant est limité à vingt secondes de jour et dix secondes pour la meute ou les vampires. Le mode rapide raccourcit les tours.
- L’emblème personnel ouvre ta fiche privée. **Composition** montre les rôles en vie selon les informations publiques. Les conversions secrètes ne révèlent pas le rôle d’origine au reste du salon. La partie continue quand tu consultes un panneau.
- Les flèches orientent la caméra. Les chiffres de 1 à 9 sélectionnent les premières cibles. **Espace** sélectionne la personne au centre et **Entrée** ouvre la discussion. En cas d’indisponibilité de WebGL, la vue 2D garde les mêmes choix.

## Qui peut communiquer ?

| Moment ou groupe | Discussion écrite | Micro |
| --- | --- | --- |
| Salon | Participants du salon | Même groupe |
| Village de jour | Vivants, avec lecture pour les défunts | Vivants |
| Tour des loups | Meute, avec lecture sous pseudonymes pour la Petite Fille | Meute, avec écoute seule de la Petite Fille si les voix masquées sont activées |
| Tour des vampires | Clan des vampires | Clan des vampires |
| Défunts | Entre eux, avec le Médium la nuit sous le nom de son rôle | Défunts, avec le Médium la nuit si les voix masquées sont activées |
| Amoureux vivants | Canal du couple ou préfixe `!` suivi du message | Duo privé quand les deux partenaires le rejoignent |

**Changer le canal de texte ne change pas le micro.** Le micro part coupé et se coupe quand le groupe vocal change. Pour parler en privé, choisis **Parler en duo**. Ton partenaire voit alors **Rejoindre le duo**. Tous les deux, réactivez votre micro une fois dans le duo. Pendant ce temps, vous n’entendez plus le groupe principal. **Quitter le duo** te rend le canal de jeu.

Ouvre le **casque** pour sélectionner le microphone, régler le volume de chaque personne ou couper une voix. Avec **Maintenir V pour parler**, active le micro puis maintiens V ou le bouton tactile. Le jeu affiche qui parle et baisse le son d’ambiance pendant la conversation. Utilise des écouteurs pour réduire l’écho.

![Réglages du micro et du volume](apercus/voix-v2.2.jpg)

**Voix masquées la nuit** est désactivé par défaut. Quand cette option est activée, le serveur transforme les voix des loups pour la Petite Fille, et celle du Médium pour les défunts. On peut encore reconnaître un proche à sa façon de parler. Laisse cette option désactivée pour limiter ces échanges au texte anonyme.

Le micro nécessite localhost ou HTTPS sur chaque appareil. L’adresse réseau en HTTP permet de jouer et d’écrire. Le jeu utilise WebRTC en direct pour les petits groupes locaux et un relais intégré pour Internet, les grands groupes, les voix masquées et les parties avec Cupidon. L’hôte peut aussi forcer ce relais au salon. Le son relayé traverse le serveur de l’hôte et, le cas échéant, le fournisseur du tunnel. Le jeu ne l’enregistre pas et cette transmission ne fournit pas de chiffrement de bout en bout entre les joueurs.

## La riposte du Chasseur

Si tu es le Chasseur, tu as **15 secondes** dès que ta mort est confirmée, même en solo. Clique directement sur le personnage ou son nom, ou utilise la visée. Le premier choix valide est définitif. Si tu laisses le temps s’écouler, personne ne t’accompagne. Ton personnage reste debout jusque-là et personne dans le canal des morts ne peut influencer ta décision.

Les Chasseurs éliminés ensemble jouent à tour de rôle avant la succession du capitaine ou l’annonce de la victoire. Une attaque encore annulable par la Sorcière ne déclenche aucune riposte. Un forfait direct n’en accorde pas non plus.

[Voir les règles et les différences avec le plugin, rôle par rôle](AUDIT-ROLES-V3.md)

## Pouvoirs et interactions

- Deux Assassins peuvent s’éliminer. La meute et le Grand Méchant Loup échouent contre eux.
- L’immunité du Chaperon rouge avec un Chasseur vivant s’applique avant la protection du Garde.
- Une conversion ratée donne une indication privée aux Vampires. Le Chasseur de vampires riposte même si le Garde le protège.
- Un scrutin sans aucune voix ne déclenche plus de départage par le capitaine.

## Reprendre une partie

Un rechargement du même onglet retrouve le siège grâce à un jeton privé. Sans remplissage, une absence de plus de 60 secondes en partie entraîne un forfait. Quitter volontairement entraîne un forfait immédiat. Avec le remplissage actif, un automate peut prendre la place après 30 secondes. L’hôte passe la main au prochain joueur connecté lorsqu’il part. Un salon vide expire et arrêter le serveur efface toutes les parties.

## Développement et vérification

```sh
npm ci
npm start
```

La V3 écoute sur le port 4175. La V2 peut rester sur le port 4174. Utilise `HOST=127.0.0.1 npm start` pour rester sur ce Mac, ou `PORT=4180 npm start` pour changer le port. Pour tes propres certificats, utilise `HTTPS_KEY=/chemin/cle.pem HTTPS_CERT=/chemin/certificat.pem npm start`.

```sh
npx playwright install chromium
npm test
npm run test:atelier
npm run test:reprise
npm run test:mesures
npm run test:amis
npm run test:graphismes
npm run test:chasseur
npm run test:voix
DIRECT=1 npm run test:voix
npm run test:visee
npm run test:simulations
```

Les tests utilisent des clients pilotés sur le même ordinateur. Le test graphique vérifie les trois réglages de qualité, les décors, la nuit, l’aube et la visée 3D dans un salon de vingt joueurs. Les deux tests vocaux transmettent un signal de microphone simulé entre deux navigateurs en relais puis en direct. Le scénario à quatre navigateurs vérifie une partie complète sans automate, avec les deux rendus et plusieurs tailles d’écran. Le test de visée demande un serveur local déjà ouvert et vérifie les commandes puis le sauvetage d’un loup dans une partie isolée à six joueurs. Voir le [plan de visée](PLAN-VISEE.md) et la [recette navigateur](scripts/recette/POINTAGE.md). Les simulations enchaînent 1 500 compositions avec des actions légales tirées depuis les vues individuelles. Pour un parcours avec les chronomètres réels, utilise `npm run smoke` avec le serveur déjà ouvert.

## Références et limites

Cette adaptation web originale prend pour référence les [règles du dépôt public de Leomelki et Shytoos](https://github.com/leomelki/LoupGarou/tree/8af24d1be5ae912a33c4508a68acf2b10d46928d) et la [vidéo de référence](https://www.youtube.com/watch?v=mgBlmSIZwMU). La version exacte du tournage reste inconnue. Les 29 rôles enregistrés ont un équivalent jouable. Les commandes d’administration du plugin deviennent des options de salon et les emplacements sont générés pour les trois cartes. Les mondes Minecraft arbitraires, le pack de ressources, les commandes Spigot, les extensions Java et le serveur public d’origine restent spécifiques à Minecraft. Le jeu utilise Three.js, ws, Jersey 10 et Nunito.

Voir [le plan V2.2](PLAN-V2.2.md), [le plan V2](PLAN-V2.md), [le moteur](ENGINE.md) et [le protocole réseau](NETWORK.md).

La vidéo « La forêt nocturne », diffusée séparément, montre des scènes réalisées dans le moteur 3D du jeu avec une caméra scénarisée et des voix de synthèse.
