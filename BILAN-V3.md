# Boisbrume V3 · Bilan du 16 décembre 2026

La bêta 1 se joue dans un navigateur. Ce bilan distingue ce qu’on retrouve en ouvrant le jeu principal, les essais graphiques séparés et ce qui attend une vraie soirée entre amis. Les anciennes cases du plan décrivent les objectifs de départ.

La mise à jour **Le village et le Chasseur** ajoute la riposte immédiate, la caméra du salon et des réactions aux votes publics. [Télécharger le jeu Mac](Boisbrume%20V3%20-%20Chasseur%20et%20village%20-%20Mac.zip) · [Voir la riposte](apercus/chasseur-v3.jpg) · [Comparer les 29 rôles](AUDIT-ROLES-V3.md)

## Où lancer le jeu sur Mac

- [Menu local](Boisbrume%20V3%20-%20Menu.command) ouvre le jeu sur ce Mac. Choisis **Mon personnage**, **Créer un salon**, **Rejoindre un salon** ou **Jouer en solo**.
- [Jouer sur le même réseau](Jouer.command) lance un serveur accessible sur le réseau local.
- [Inviter à distance](Jouer%20par%20Internet.command) crée un accès temporaire via Cloudflare. Garde le lien hôte privé. Partage le lien complet du salon. Laisse le Terminal ouvert et le Mac éveillé.

Les trois lanceurs utilisent des adresses distinctes. Les bilans, les compositions et l’apparence sont enregistrés dans le navigateur pour l’adresse utilisée. Pense à exporter les compositions pour les transférer.

![Menu du jeu principal](apercus/menu-principal-v3.jpg)

## Ce que tu peux déjà essayer

| Sujet | Disponible dans la bêta | Limites et points ouverts |
| --- | --- | --- |
| Règles du plugin | 29 rôles, réveils nocturnes, pouvoirs à plusieurs étapes, immunités, conversions, couple, morts en chaîne, résurrection, élections, départage, succession et victoires individuelles ou collectives. | Les tests couvrent de nombreux cas. L’équivalence de toutes les combinaisons avec la révision de référence du plugin reste à vérifier. Les commandes et cartes Minecraft ont leur équivalent dans les menus et les décors web. |
| Ciblage | Visée au centre et clic sur PC, sélection tactile, annulation ou changement d’un vote. Un loup peut se viser en regardant ses pieds et la Sorcière peut le sauver. La caméra conserve son orientation entre les tours. R recentre la vue. | Hors riposte, un premier clic dans le décor active la visée. Le Chasseur peut cliquer directement sur un joueur pendant ses 15 secondes. Certaines actions, comme ramener un mort à la vie, nécessitent encore une liste. |
| Chasseur | La mort confirmée donne immédiatement la main au Chasseur. Son corps reste visible jusqu’au choix ou au délai. Les ripostes se suivent avant la succession et la victoire. | Le Chasseur en attente n’a pas accès aux messages ou aux voix des défunts. Un forfait direct ne donne aucune riposte. |
| Personnages | Atelier avant la partie, rotation, éclairage, teint, sept coiffures, couleurs du manteau et de l’écharpe, accessoires. Les habits ont du relief. Bouche, sourcils, yeux, respiration, posture, gestes et mains réagissent en jeu. Une accusation ou un décès annoncé peut provoquer un regard ou un recul décalé. | Les vêtements partagent une coupe commune. Il reste à tester la reconnaissance des amis sans étiquettes et la synchronisation des visages à plusieurs micros. |
| Nuit et forêt | Trois cartes, lever et coucher des astres, option astres fixes, pluie, orages, vent, brume, rayons, yeux dans les arbres, étoiles filantes, lucioles, fumée et feu. Cinq sentiers, ruines, arbres morts, brouillard bas et ombres passagères. Les fenêtres habitées s’éteignent au fil des morts. | La brume volumétrique est réservée au réglage élevé. Les rayons et le mouvement du feuillage sont stylisés. |
| Pouvoirs et cartes | Cartes illustrées pour les 29 rôles et distribution en 3D. Les effets privés passent surtout par le badge de rôle. Les grandes annonces de tour redondantes, les pictogrammes flottants et les liens lumineux ont été retirés à ta demande. | Il n’y a pas de scène 3D propre à chacun des 29 pouvoirs. Le rôle des morts est annoncé dans les écrits du jeu. |
| Discussion | Texte et voix selon la phase, le camp et le statut. Meute, vampires, amoureux et défunts ont leurs espaces. Voix spatiales le jour, écho des morts, duo privé, volume individuel, sourdine, test du micro, touche V et baisse du fond sonore. | Pour le Médium et la Petite Fille, le vocal spécial demande l’option des voix masquées. Les fonctions anonymes existent aussi par écrit. La qualité en groupe reste à écouter avec de vrais casques. |
| Éliminations | Particules, chute du squelette, Faucheuse ailée sur socle bas, nom gravé et bougies. Résurrection et observation libre de jour si le salon le permet. Ambiance plus sombre pour les spectateurs. | Le mode 2D reprend la pose finale avec une animation simplifiée. |
| Menus et bilan | Dans le salon 3D, la caméra tourne autour du feu et montre les invités de près. Les joueurs prêts allument leur lanterne. Le chrono, les noms, la barre d’outils et le journal occupent moins de place. | Le salon conserve un panneau de réglages. Aucun compte partagé entre appareils. |
| Multijoueur | 4 à 20 places, invitations, reconnexion, transfert des commandes de l’hôte et retour au salon. Le remplissage par des bots est facultatif. | Le serveur garde les salons en mémoire. Si le Mac qui l’héberge s’arrête, la partie s’arrête aussi. Il reste à jouer à 10 puis à 20 sur plusieurs réseaux et à mesurer les performances sur des machines modestes. |
| Distribution | Jeu web et lanceurs Mac. | Aucune application native, publication Steam ou instance permanente en ligne. |

## Quelle statue est dans quelle version ?

Le jeu principal et le ZIP Mac utilisent **Le dernier câlin – Socle bas** par défaut. La cape s’ouvre, les bras se referment autour du squelette et la Faucheuse se redresse sur la pierre. Le socle conserve la dernière réduction de hauteur de 30 %. [Vue 3D en partie](apercus/socle-bas-en-partie.jpg) · [Vue 2D](apercus/socle-bas-en-2d.jpg)

[Voir la dernière animation](Boisbrume%20V3%20-%20Le%20dernier%20câlin%20–%20Socle%20bas.mp4) · [Tourner autour de la statue](Boisbrume%20V3%20-%20Le%20dernier%20câlin%20–%20Socle%20bas%20à%20360°.html)

## Vérifications et priorités

Les 184 tests automatiques ont réussi. Les 1 500 parties simulées ont abouti après 48 461 étapes de jeu. Deux navigateurs ont vérifié la riposte par clic direct, le délai sans choix et le départ du personnage vu par un témoin. Les essais de visée, de graphismes et de l’atelier ont aussi réussi. Depuis le ZIP décompressé, le serveur a servi un salon, une reconnexion puis une partie solo complète avec riposte du Chasseur et revanche.

Une partie complète a été validée avec quatre sessions de navigateur pilotées sur le même Mac. Le vocal a été vérifié à deux avec micros simulés. Des essais locaux à 10 et 20 connexions ont vérifié les reprises et le transfert des commandes. Aucun de ces essais ne mesure une soirée avec vingt personnes à distance.

Je testerais une soirée à quatre depuis deux réseaux avant de passer à dix et à vingt. Le point décisif sera de vérifier le son et la reprise après une coupure quand plusieurs personnes parlent et votent en même temps.

[Catalogue des rôles](public/catalog.js) · [Règles du moteur](ENGINE.md) · [Protocole réseau](NETWORK.md) · [Plan initial](PLAN-V2.4-V2.9.md)
