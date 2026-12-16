# Boisbrume · Du personnage à la soirée à vingt

Plan de développement proposé le 16 décembre 2026 à partir de la V2.3.3. Les versions indiquent un ordre de livraison. Les cases décrivent du travail à faire.

**Première démonstration visée.** Deux amis créent leur personnage, changent de place et se reconnectent. On reconnaît chacun sans son pseudo, dans le salon, autour du feu et pendant le vote. Quand l’un parle, l’autre voit son regard et ses gestes. Aucune animation ne révèle son rôle.

## Ordre de réalisation

| Étape | Résultat à montrer | Dépend de |
| --- | --- | --- |
| Préparation | Une partie témoin reproductible et une vérification des secrets | V2.3.3 archivée |
| V2.4 · Personnages | L’identité visuelle de chaque ami le suit dans le jeu | Préparation |
| V2.5 · Nuit | Un même orage vu depuis plusieurs places, visages lisibles | Horloge et mesures de référence |
| V2.6 · Pouvoirs | Huit scènes prioritaires puis une identité pour chacun des 29 rôles | Événements filtrés et avatars |
| V2.6 · Éliminations | Tombes, retour à la vie et observation sans fuite d’information | Événements publics et avatars |
| V2.7 · Voix | On situe les personnes qui parlent et les échanges privés restent privés | Positions fiables et contrôle des canaux |
| V2.8 · Interface | Du salon à la victoire, sur ordinateur et téléphone | Portraits, illustrations et historique public |
| V2.9 · Multijoueur | Une partie complète à 10 puis 20 personnes sur plusieurs réseaux | Intégration des six autres chantiers |

**À commencer en parallèle.** La reprise de session et les mesures de performance démarrent dès la préparation. Le prototype vocal peut avancer pendant le travail graphique. Tester à quatre après chaque livraison, puis à dix dès qu’un salon distant est stable. La V2.9 rassemble les validations finales.

**À préserver.** Le style cubique, les trois décors, le choix Astres fixes, le rendu 2D, la réduction des mouvements, le ciblage à la souris et au toucher, l’auto-vote du loup et la caméra sans recentrage imposé. Conserver les 29 règles de rôle et les durées des tours. La priorité reste le jeu entre amis.

## 0 · Préparer les essais et les données partagées

- [ ] 0.1 — Garder l’archive V2.3.3 intacte. Démarrer une copie sur un port séparé. Capturer l’accueil, le salon, le vote, une nuit et la victoire à 4 et 20 places. Relever les temps d’image, la mémoire, les appels de rendu et le débit par client, avec la machine et le navigateur utilisés.
- [ ] 0.2 — Définir trois données indépendantes. L’apparence publique appartient au membre. La météo commune dépend de la partie et du temps serveur. Un effet de pouvoir appartient uniquement aux destinataires autorisés. Aucune donnée cosmétique ne modifie les règles.
- [ ] 0.3 — Ajouter un scénario déterministe avec un acteur, un allié, un tiers et un mort. Comparer les messages reçus, le son, les portraits et le rendu de chaque client. Répéter après reconnexion et après un changement de phase.
- [ ] 0.4 — Préparer le suivi d’une soirée distante avec le lot 7.1. Pour chaque anomalie, noter la phase, le type de client, la procédure et le résultat. Ne conserver ni voix, ni conversation privée, ni jeton de reprise dans les mesures.

**Validation.** Rejouer une partie à quatre sans automate et retrouver les résultats de référence. Une information privée absente de la vue d’un joueur doit rester absente de ses paquets, de son interface et de son audio.

**Fichiers concernés.** `engine-v2.js`, `server.js`, `communications.js`, `voice-router.js`, `scripts/recette/salon.js`, `scripts/recette/horloge.js`.

## 1 · Personnages et identité — V2.4

**Déjà en jeu.** Les personnages clignent des yeux, bougent la bouche selon la voix et animent légèrement la tête et les bras. Sept familles de coiffures et les palettes actuelles dépendent du siège. Le profil enregistre le pseudo.

- [ ] 1.1 — Définir une fiche d’apparence versionnée avec coiffure, couleur des cheveux, teint, tenue, couleur du tissu et accessoire. Le serveur valide des valeurs du catalogue, garde la fiche sur le membre et la restitue après reconnexion. Conserver un modèle par défaut pour les anciens profils.
- [ ] 1.2 — Ajouter « Mon personnage » à l’accueil et un accès avant de rejoindre un salon. Montrer un aperçu orientable de jour et de nuit, le portrait, les choix, un bouton aléatoire, Annuler et Enregistrer. Mémoriser localement le dernier choix. Ne jamais obliger un invité à passer par l’éditeur.
- [ ] 1.3 — Utiliser la même fiche dans le modèle 3D, le portrait du salon, le vote, les voix, les mains du joueur, la victoire et le rendu 2D. Conserver un repère distinctif pour les sosies. Les accessoires publics restent distincts de la couronne du capitaine et des signes privés des factions.
- [ ] 1.4 — Séparer sourcils, pupilles et paupières. Lever légèrement les sourcils à l’attaque d’une phrase et relâcher au silence. Tourner les yeux avant la tête vers le locuteur public. Limiter les angles et éviter les allers-retours si plusieurs personnes parlent.
- [ ] 1.5 — Ajouter une respiration décalée par personnage, un transfert de poids, des changements de posture et des gestes courts de la main liés aux accents de la voix. Ne jamais pointer une cible privée. Réduire les mouvements sur demande et garder les zones de clic stables.

**Validation.** Deux appareils et une vue 2D retrouvent les mêmes traits après permutation des places, coupure et revanche. Faire reconnaître les joueurs sans étiquette pendant un essai, puis remettre les pseudos. Vérifier à 20 que les coiffures ne couvrent ni le viseur ni les noms. Une voix masquée n’anime aucune personne identifiable.

**Fichiers concernés.** `public/characters.js`, `public/art.js`, `public/world.js`, `public/fallback.js`, `public/app.js`, `public/voice-panel.js`, `server.js`, `tests/expressions.test.js`.

## 2 · Immersion nocturne — V2.5

**Déjà en jeu.** Brume de fond, halos, fumée, lucioles, nuages, étoiles, feu animé, vent léger et trajectoires célestes. Le réglage graphique distingue Éco, Équilibré et Élevé.

- [ ] 2.1 — Créer une météo commune au salon. Le serveur choisit un identifiant de scénario, une graine et une heure de départ. Tous les clients retrouvent le même épisode après reprise. Prévoir un ciel calme et un choix aléatoire. Les variations restent indépendantes des pouvoirs.
- [ ] 2.2 — En Élevé, intégrer un volume de brume limité aux arbres et des rayons de lune occultés par les feuillages. En Équilibré, utiliser quelques couches de brume avec profondeur. En Éco et 2D, préserver le contraste avec un voile léger. Garder le cercle de vote dégagé.
- [ ] 2.3 — Faire plier les branches avec une rafale commune dont l’effet diminue vers le tronc. Ajouter des nuages à plusieurs altitudes, de rares étoiles filantes et des paires d’yeux qui s’éteignent dans les bois. Éviter les positions de joueurs et les rythmes associés à un tour.
- [ ] 2.4 — Ajouter pluie, orages et tonnerre décalé avec transitions progressives. Prévoir des éclaircies, une intensité réduite sur téléphone, une option sans éclairs et une variante sans flash pour les mouvements réduits. Distinguer clairement un orage de l’annonce d’une mort.
- [ ] 2.5 — Réutiliser le scintillement du foyer pour éclairer joues, mains et tissus tournés vers la flamme. Partager le calcul entre avatars. Éviter une lumière dynamique supplémentaire par personne.

**Validation.** Comparer deux sièges et une reconnexion au même instant, sur les trois cartes. Lire les pseudos et viser un voisin dans la brume et sous la pluie. Vérifier le silence quand le son est coupé, les astres fixes et le retour au beau temps. Comparer les mesures au lot 0.1.

**Fichiers concernés.** `public/daylight.js`, `public/orbit.js`, `public/horizon.js`, `public/radiance.js`, `public/forest.js`, `public/hearth.js`, `public/world.js`, `public/audio.js`, `public/fallback.js`.

## 3 · Pouvoirs et secrets — V2.6

**Déjà en jeu.** Le moteur calcule les choix, les votes et leurs résultats par joueur. La Voyante a un résultat structuré. Des événements privés restent décrits en texte. Le serveur limite certains signes de faction aux personnes autorisées.

- [ ] 3.1 — Produire les effets depuis la résolution du moteur. Donner à chacun un identifiant unique, une phase, une date et le minimum de données utiles. Filtrer avant envoi à chaque destinataire. Ne pas analyser le texte du journal pour décider du résultat.
- [ ] 3.2 — Distinguer la prévisualisation locale, le choix accepté et la résolution. Un clic annulé retire le marquage. Une tentative protégée ne montre aucune mort anticipée. Ignorer les doublons, les effets périmés et les événements d’une ancienne partie.
- [ ] 3.3 — Réaliser une première scène complète avec la Voyante puis la Sorcière et le loup. Tester ensemble l’auto-vote, l’annulation et la potion de vie. Ajouter ensuite Cupidon, Garde, Vampire, Médium et Assassin.
- [ ] 3.4 — Donner aux 21 autres rôles un motif animé lié à une information déjà permise. Utiliser l’illustration personnelle pour les rôles passifs. Livrer une variante courte en 2D et une version immobile accompagnée de texte. Ne jamais immobiliser le viseur.

### Huit scènes prioritaires

| Rôle | Effet et déclencheur | Qui peut le voir |
| --- | --- | --- |
| Loup-garou | Griffes aux bords de la vue, teinte rouge douce et marque de vote révocable | Meute autorisée pendant son tour. La Petite Fille ne reçoit aucun lien visuel vers un loup. |
| Voyante | La brume d’une boule de cristal se dissipe sur le rôle confirmé | Voyante concernée uniquement, après son résultat. |
| Sorcière | Deux fioles animées. Une dose s’éteint après consommation confirmée. | Sorcière concernée. Montrer seulement la victime et les informations autorisées. |
| Cupidon | Une flèche relie les deux choix acceptés, puis un fil apparaît pour le couple | Cupidon pendant son choix, puis chaque amoureux sur sa propre vue. Aucune indication supplémentaire sur Cupidon. |
| Garde | Une aura protège la silhouette choisie | Garde uniquement. La personne visée ne découvre pas sa protection. |
| Vampire | Brume rouge au vote. Transformation après confirmation du changement. | Clan selon sa vue autorisée et personne convertie au moment permis. Aucune transformation publique. |
| Médium | Des esprits apparaissent pendant l’accès au canal des défunts | Médium. Les morts conservent le masque du Médium et ne voient ni son siège ni son visage. |
| Assassin | Une ombre se dessine derrière la cible après confirmation | Assassin uniquement. L’ombre indique un choix, sans garantir l’issue. |

### Identité des 21 autres rôles

Les motifs suivants restent sur la carte personnelle tant qu’une action ou une annonce publique ne les autorise pas. Ils ne confèrent aucun pouvoir supplémentaire.

| Rôle | Motif proposé | Moment permis |
| --- | --- | --- |
| Villageois | Fenêtre allumée dans une chaumière | Carte personnelle |
| Chasseur | Dernière braise au bord du portrait | Droit de riposte confirmé |
| Chien-loup | Deux silhouettes, patte et empreinte | Choix de camp privé |
| Enfant sauvage | Médaillon à l’effigie du modèle | Choix puis changement de camp privé |
| Dictateur | Sceau de cire qui se fend | Décision privée puis annonce publique existante |
| Petite fille | Rideau entrouvert | Écoute permise, sans direction ni nom |
| Chaperon rouge | Capuche qui se replie | Carte, sans indicateur d’immunité |
| Détective | Deux empreintes rapprochées | Comparaison reçue, sans afficher les rôles |
| Corbeau | Plume noire | Marquage privé puis décompte public autorisé |
| Pirate | Nœud de corde | Otage choisi en secret puis révélation permise |
| Prêtre | Bougie qui se rallume | Choix privé puis retour public du joueur |
| Faucheur | Épis courbés dans le vent | Carte puis conséquences annoncées publiquement |
| Montreur d’ours | Onde du grognement | Signal du moteur sans désigner le voisin |
| Loup-garou noir | Croissant sombre autour du portrait | Choix privé et infection confirmée selon la vue |
| Grand méchant loup | Deux empreintes successives | Second choix autorisé |
| Loup-garou blanc | Givre sur les bords de la carte | Tour personnel autorisé |
| Bouffon | Masque qui pivote | Victoire personnelle ou choix de vengeance permis |
| Ange | Plume qui se dissout | Résultat personnel du premier vote |
| Survivant | Deux coutures lumineuses | Ressources propres, mises à jour après usage |
| Pyromane | Gouttes ambrées puis étincelles | Marques connues de l’acteur puis action confirmée |
| Chasseur de vampires | Reflet dans une lentille | Résultat privé reçu |

**Validation.** Pour chaque rôle, comparer le client autorisé et un client exclu. Vérifier les messages, le rendu, l’audio et le journal. Une reconnexion ne rejoue pas les choix secrets. Le vote reste possible pendant les animations et la durée des phases reste identique.

**Fichiers concernés.** `engine-v2.js` avec `view`, `_choices` et `_actorAction`, `server.js` avec `broadcast`, `public/catalog.js`, `public/app.js`, `public/world.js`, `public/fallback.js`, `tests/power-interactions.test.js`, `tests/wolf-vote.test.js`.

## 4 · Conversations et espace sonore — V2.7

**Déjà en jeu.** Le vocal fonctionne en direct et par relais. Les joueurs ont un volume individuel, une sourdine et la touche V. Le jeu demande déjà au navigateur de réduire le bruit et l’écho et baisse l’ambiance pendant les discussions.

- [ ] 4.1 — Construire un traitement commun du son reçu en direct et par relais. Pour le village, calculer la direction à partir du siège et de l’orientation du joueur qui écoute. Faire varier doucement le volume avec la distance. Prévoir un niveau minimal audible, une écoute mono et une désactivation locale.
- [ ] 4.2 — Réserver une courte réverbération aux échanges entre morts. Donner au duo privé un son proche, centré et discret. Garder les voix masquées au centre, sans variation par siège, sans mouvement de bouche et sans repère de position.
- [ ] 4.3 — Couper immédiatement les anciennes pistes, les retards et les échos lors d’une mort, d’un changement de canal ou d’une reconnexion. Ne jamais ouvrir un micro pour permettre l’écoute. Conserver la sourdine et le mode de parole choisi.
- [ ] 4.4 — Ajouter un essai local du micro, un indicateur de saturation et un limiteur. Mesurer les effets des filtres du navigateur avant d’en empiler d’autres. Adoucir la remontée de l’ambiance entre deux phrases et distinguer le traitement du micro de celui de la musique.

**Validation.** Au casque, tourner la tête et vérifier que la même personne passe de gauche à droite. Comparer deux voix simultanées, un clavier bruyant et une voix faible. En direct puis en relais, tester V, la sourdine, deux couples, les morts, le Médium et la Petite Fille. Un client exclu ne reçoit ni piste ni queue d’écho.

**Fichiers concernés.** `public/voice.js`, `public/voice-capture.js`, `public/voice-panel.js`, `public/relay.js`, `public/audio.js`, `communications.js`, `voice-router.js`, `tests/voice-routing.test.js`, `scripts/recette/voix.js`.

## 5 · Éliminations et défunts — V2.6

**Déjà en jeu.** L’avatar disparaît, un éclair accompagne certaines annonces et le jeu révèle les morts publics. Les défunts ont déjà un espace de discussion.

- [ ] 5.1 — À la confirmation publique, désactiver le ciblage ordinaire du joueur éliminé, conserver un double visuel le temps d’une disparition en particules, puis installer une tombe à sa place. Prévoir une disparition sobre en 2D ou avec mouvements réduits.
- [ ] 5.2 — Retourner une carte portant le rôle effectivement révélé. Pour plusieurs morts, grouper les annonces sans masquer les décisions encore possibles. Ne révéler ni cause privée ni auteur d’une attaque. Conserver la riposte du Chasseur et la succession du capitaine.
- [ ] 5.3 — Ajouter un réglage de salon pour autoriser l’observation libre des défunts. Par défaut, conserver la vue actuelle. Limiter les déplacements au village et séparer la caméra de la sélection. Maintenir les mêmes droits d’information sous tous les angles.
- [ ] 5.4 — Donner aux morts une brume plus froide, des sons feutrés et des repères discrets. Au retour à la vie, enlever la tombe, restaurer le personnage et ses commandes, arrêter l’observation et recalculer les droits vocaux. La sélection du Prêtre fonctionne toujours.

**Validation.** Tester potion de vie réussie, double mort des amoureux, riposte, victime substituée du Pirate, succession, résurrection et retour au salon. Chaque mort publique donne une seule tombe même après reprise. Vérifier qu’un spectateur ne repère aucune action nocturne secrète.

**Fichiers concernés.** `engine-v2.js` avec `_kill` et `view`, `public/world.js` avec `update`, `strike` et `aimTarget`, `public/fallback.js`, `public/app.js`, `config.js`, `communications.js`.

## 6 · De l’accueil à la victoire — V2.8

**Déjà en jeu.** L’accueil montre le village en 3D. Le salon propose places, rôles et décors. Il existe une distribution animée, une interface de vote, un journal et une liste des gagnants avec les rôles de fin.

- [ ] 6.1 — Donner à l’accueil une mise en scène lente autour du feu, avec le personnage créé visible et une entrée directe vers Créer ou Rejoindre. Intégrer les places du salon au village. Réserver les réglages avancés à un panneau que l’hôte peut fermer. Préserver la liste accessible au clavier.
- [ ] 6.2 — Illustrer individuellement les 29 cartes dans la même direction artistique que les motifs du lot 3. Montrer une distribution en 3D avec verso commun et révélation uniquement sur l’écran de la personne concernée. Prévoir une version immédiate et lisible sur téléphone.
- [ ] 6.3 — En partie, privilégier le temps, la phase, le viseur, la cible et l’action en cours. Rendre le journal et la composition repliables. Garder accessibles les potions, le vote sur soi, l’annulation, les cibles mortes autorisées et les portraits tactiles.
- [ ] 6.4 — Dès le lot 0, prévoir une chronologie publique par partie. Conserver les événements nécessaires aux statistiques au-delà des derniers messages du journal. Afficher au dénouement les survivants dans le village et distinguer tous les gagnants, y compris les gagnants morts et les victoires personnelles.
- [ ] 6.5 — Fournir un historique local effaçable avec durée, nombre de jours, scrutins, résultats publics et rôle final du joueur. Rendre la revanche accessible depuis le résumé. Exclure les voix, le texte privé, les intentions abandonnées, les secrets de connexion et les votes secrets individuels.

**Validation.** Parcourir accueil, salon, distribution, action, résultat puis revanche au clavier, à la souris et au toucher, à 390 px et sur ordinateur. Vérifier chaque carte, un cas de victoire multiple, une partie sans survivant, une chronologie longue et une reconnexion sans doublons.

**Fichiers concernés.** `public/index.html`, `public/style.css`, `public/app.js` avec `lobby`, `hud` et `ending`, `public/art.js`, `public/catalog.js`, `engine-v2.js`, `scripts/recette/pointage.js`.

## 7 · Multijoueur et stabilité — V2.9

**Déjà en jeu.** Le navigateur tente une reconnexion avec un jeton de session. Le serveur réassigne les commandes à un membre connecté, propose un lien renouvelable et garde les salons en mémoire. Le navigateur retrouve la dernière configuration. Les essais existants incluent 20 connexions locales automatisées, quatre navigateurs pour une partie et deux pour la voix.

- [ ] 7.1 — Dès la préparation, simuler une coupure de 5 puis 30 secondes, le passage du Wi-Fi au réseau mobile, un onglet suspendu et deux onglets concurrents. Afficher l’état de reprise, espacer progressivement les tentatives et recharger l’état autorisé sans doubler le joueur ni rejouer une action.
- [ ] 7.2 — Vérifier le transfert des commandes si l’hôte quitte, se déconnecte ou revient. Un seul hôte à la fois. Tester le départ pendant le compte à rebours, le vote et la revanche. Distinguer une coupure temporaire d’un départ volontaire pouvant entraîner un forfait.
- [ ] 7.3 — Pour continuer même si le Mac qui héberge s’éteint, prévoir un serveur indépendant avec adresse stable. Si une reprise après panne du serveur est requise, enregistrer des instantanés protégés avec rôles, décisions, échéances et identifiants, puis tester une restauration sans double résolution. Ne jamais confier l’intégralité des secrets au navigateur du nouvel hôte.
- [ ] 7.4 — Rassembler copie, partage et renouvellement dans une invitation unique. Expliquer clairement un lien périmé, une partie commencée ou un salon complet. Vérifier l’ouverture depuis un autre réseau et le rejet d’un ancien lien après renouvellement. Ne jamais partager le lien d’administration.
- [ ] 7.5 — Proposer plusieurs compositions nommées et modifiables, avec duplication, suppression et import/export versionné. Reprendre la dernière composition existante et valider les données via le serveur. Refuser les rôles inconnus et les tailles incompatibles. Garder les secrets hors des fichiers exportés.
- [ ] 7.6 — Mesurer à 4, 10 et 20 places. Réutiliser les géométries, limiter les ombres et les effets hors champ, libérer les ressources entre les parties. Préserver les contrôles et le vocal lorsque la qualité baisse. Comparer le coût du son direct et du relais.
- [ ] 7.7 — Organiser deux soirées distinctes avec 10 puis 20 personnes, sur plusieurs réseaux, sans automate. Utiliser des ordinateurs et des téléphones, avec et sans casque. Faire parler plusieurs joueurs, créer un duo privé, couper une connexion, faire partir l’hôte, finir et relancer une partie.

**Validation.** Consigner pour chaque essai le nombre réel de personnes, les appareils, les réseaux, la qualité, le mode vocal, le débit, les pertes, le délai de reprise et les anomalies. Ne déclarer la validation à vingt acquise qu’après la soirée réelle. La fermeture d’un navigateur hôte et l’arrêt de la machine serveur sont deux essais distincts.

**Fichiers concernés.** `server.js` avec `bind`, `unbind`, `assignHost` et `broadcast`, `config.js`, `public/app.js`, `scripts/internet.js`, `tests/network.test.js`, `tests/salons-v2.test.js`, `tests/internet.test.js`.

## Organisation du travail

| Responsable proposé | Périmètre | Livraison à l’intégration |
| --- | --- | --- |
| Personnages | Apparence, éditeur et expressions | Portrait et modèle d’un même ami sur deux clients |
| Ambiance | Forêt, éclairage, météo, qualité | Scène identique depuis deux sièges et mesures comparées |
| Règles et effets | Données d’effets, 29 motifs, morts et résurrections | Tableau des destinataires et tests d’absence de fuite |
| Audio et réseau | Reprise, transfert des commandes, canaux, traitements audio | Partie interrompue puis reprise avec contrôle des canaux |
| Interface | Salon intégré, cartes, commandes, victoire, historique | Parcours complet mobile et ordinateur |
| Intégration | Fichiers communs, revue croisée et recette | Archive par version, démonstration et écarts documentés |

Coordonner les modifications de `public/app.js`, `public/world.js` et `server.js` avec un seul responsable d’intégration. Isoler d’abord les modules de chaque chantier. Une deuxième personne contrôle les destinataires des effets et des conversations.

## Contrôles avant chaque livraison

- [ ] Q1 — Exécuter `npm test` et `npm run test:simulations`. Rejouer les cas affectés par le changement. Le résultat de référence de la V2.3.3 est de 88 tests unitaires et d’intégration réussis.
- [ ] Q2 — Exécuter `npm run test:amis`, `npm run test:graphismes` et, avec le serveur local lancé, `npm run test:visee`. Vérifier le mode 2D, les trois qualités, les astres fixes, la caméra, le clavier, la souris et le tactile.
- [ ] Q3 — Vérifier les deux parcours avec `npm run test:voix` puis `DIRECT=1 npm run test:voix`. Contrôler aussi l’absence de pistes chez les personnes exclues.
- [ ] Q4 — Comparer aux relevés initiaux. Cibles proposées à confirmer sur le matériel de référence, 30 images par seconde en Éco à 20 places, aucune action validée deux fois, aucune donnée privée reçue hors canal et aucune croissance continue de mémoire sur trois revanches.
- [ ] Q5 — Archiver séparément la version, démarrer depuis la copie, conserver la version précédente et produire une courte vidéo en jeu. Indiquer les essais encore simulés ou non réalisés.

## Feuille de soirée

| Essai prévu | Participants et matériel | Scénario à valider | État |
| --- | --- | --- | --- |
| Référence locale V2.3.3 | 4 navigateurs, 20 sessions locales et test vocal à 2 | Relever les mesures avant travaux et conserver les captures | Mesures à compléter |
| Première soirée distante | 10 personnes sur plusieurs réseaux | Invitation, deux voix simultanées, nuit privée, reprise et revanche | À organiser |
| Soirée complète | 20 personnes sur plusieurs réseaux | Coupure, transfert des commandes, météo, vote, résurrection et fin de partie | À organiser |
| Continuité du serveur | Instance de test indépendante | Départ de l’hôte puis arrêt et restauration du serveur si cette option est retenue | Infrastructure à choisir |

Pour chaque ligne, conserver un relevé daté, les anomalies reproductibles et leur résultat après correction. Le passage à une application distribuée et la publication sur Steam restent hors de ce plan consacré au jeu entre amis.
