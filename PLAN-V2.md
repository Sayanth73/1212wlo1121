# Boisbrume V2 • parties entre amis

Point de départ : la sauvegarde V1 du 15 décembre reste indépendante. Référence de règles : [LoupGarou, révision 8af24d1](https://github.com/leomelki/LoupGarou/tree/8af24d1be5ae912a33c4508a68acf2b10d46928d). L’objectif porte sur les fonctionnalités de partie du plugin dans notre jeu web original. Les commandes Spigot deviennent des contrôles de salon. Les ressources, le serveur Minecraft et les extensions tierces restent propres à leur plateforme.

## Inventaire et séquence de livraison

1. **Contrats partagés.** Conserver le protocole V1 de vue individuelle et de reconnexion. Ajouter un catalogue commun pour les règles, les actions et les préréglages. Séparer l’identité privée, la composition publique et les gagnants.
2. **Moteur.** Corriger les 5 rôles de base (Villageois, Loup-Garou, Voyante, Sorcière, Chasseur), les égalités, durées, phases vides, élection, succession, majorités et les effets différés. Suivre RoleSort. Ajouter les 24 rôles enregistrés qui manquent.
   - Choix initiaux et liens — Chien-Loup, Enfant Sauvage, Cupidon.
   - Information, protection et pouvoirs du village — Garde, Médium, Dictateur, Petite Fille, Chaperon Rouge, Détective, Corbeau, Pirate, Prêtre, Faucheur, Montreur d’Ours.
   - Meute — Loup-Garou Noir, Grand Méchant Loup, Loup-Garou Blanc.
   - Autres objectifs — Bouffon, Ange, Survivant, Assassin, Pyromane, Vampire, Chasseur de Vampires.
   - Vérifier les interactions de conversion, immunité, résurrection, amoureux, mort en chaîne et victoires concurrentes.
3. **Salons et communications.** Remplacer les six places fixes par une composition de 4 à 20 places, effectifs par rôle, cartes et positions, validation côté serveur, répartition aléatoire, démarrage, fin forcée, reconfiguration, nouvelle partie. Priorité aux humains, aucun remplissage automatique imposé. Préserver le solo existant sans approfondir les bots. Mettre en place les droits de communication de jour et de nuit, canaux privés, morts, espionnage et pouvoirs spéciaux. Restreindre aussi le micro et les signaux WebRTC.
4. **Interface et monde.** Présenter la configuration et les aides en français, animation de distribution, compteurs de rôles, votes en pourcentage et en nombre, alertes, pouvoirs à étapes et résultats, sièges 3D et portraits variables, plusieurs décors, repli 2D et petits écrans. Conserver l’identité visuelle de la V1.
5. **Recette.** Tester les rôles, les conflits de pouvoirs et les fins de partie, plusieurs clients WebSocket sans bots, les fuites de secrets, les transitions de phase, le retour au salon et la reconnexion. Vérifier l’interface réelle sur ordinateur et mobile. Corriger les régressions avant livraison.
6. **Livraison.** Documenter les règles et limites, conserver un lancement local simple et une archive V2 séparée. Enregistrer une visite guidée du jeu réel avec scénarios reproductibles, clairement identifiés comme démonstration.

## Recette du 15 décembre 2026

| Lot | Livraison | Vérification |
| --- | --- | --- |
| Rôles et déroulement | Moteur commun à tous les salons, 29 rôles, tours privés, réactions, conversions et objectifs de victoire | Tests ciblés dans `tests/engine*.test.js` et `tests/interactions.test.js` |
| Salons | 4 à 20 places, 3 préréglages par taille, composition sur mesure, invitation et transfert d’hôte, arrêt, rappel local des réglages, lancement manuel ou automatique | Sessions WebSocket distinctes à 8 et 20, avec tentative d’écriture hors canal et déconnexion |
| Confidentialité | Journaux filtrés dès l’envoi, canaux des amoureux, loups, vampires, défunts, Médium et Petite Fille | Tests de non-divulgation, accès après conversion, signaux WebRTC et micros simulés |
| Monde et interface | Trois cartes, avatars, couronne, signes de faction, cibles défilantes, vote en pourcentage, alerte, animation des cartes, carnet et verdict | Quatre navigateurs sans automate, dont deux en repli 2D, sur tailles ordinateur et téléphone |
| Robustesse | 56 tests et 1 500 parties simulées avec actions choisies depuis les vues des joueurs | Toutes les simulations ont atteint un verdict. Les 29 rôles et les 9 types de fin ont été rencontrés. Ces essais ne constituent pas une preuve d’équivalence pour toutes les combinaisons. |
| Présentation | Guide vidéo français de 3 min 09 avec carnet des 29 rôles et chapitres | Scénarios de 12, 8 et 20 connexions pilotées dans `scripts/recette/sequence.js` |

### Adaptations web

Les trois décors originaux et le placement automatique du cercle remplacent la configuration manuelle de blocs dans une carte Minecraft. Le choix du nombre de rôles détermine la capacité. Enregistrer la composition et en reprendre une précédente remplacent la relecture du fichier Spigot. Les options du salon sont réservées à l’hôte. La reconnexion dispose d’un délai de grâce. Les conversations anonymes passent par le texte pour ne pas dévoiler les voix.

Le périmètre testé est local. Le fonctionnement sur vingt appareils physiques, la qualité d’un appel audio à vingt, l’hébergement public et l’intégration Steam ne font pas partie des résultats vérifiés.
