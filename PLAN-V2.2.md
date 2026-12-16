# Boisbrume V2.2 · Soirées à distance

La V2.1 et les archives antérieures restent disponibles. Le travail se répartit en cinq lots, puis une recette commune.

1. **Règles du jeu.** Comparer les immunités, les conversions et les messages de rôle à la révision 8af24d1 du plugin. Reproduire les écarts avec des tests et préserver le bluff du loup.
2. **Vocal.** Ajouter un choix de micro, la touche pour parler, le volume de chaque personne, des indicateurs d’activité et de connexion, les conversations du couple et une option pour les voix masquées. Vérifier les droits à chaque changement de canal.
3. **Jeu à distance.** Proposer un lien HTTPS temporaire pour une soirée, validé par le serveur, avec accès au salon sur invitation. Prévoir un relais vocal sur la connexion du jeu pour les réseaux qui empêchent les liaisons directes. Garder le lancement local indépendant.
4. **Immersion.** Rendre le village plus vivant, soigner la nuit et l’aube, animer les personnages qui parlent, distinguer les moments de jeu par le son. Respecter le réglage de réduction des mouvements.
5. **Contrôles et livraison.** Essayer les règles, le vocal et les invitations sur plusieurs clients. Tester le lien distant sans publier de salon permanent. Rejouer les simulations, vérifier le tactile et la visée, documenter les limites puis archiver la V2.2.

## Bilan des contrôles

| Secteur | Modifications et essais |
| --- | --- |
| Pouvoirs | Sept cas de régression dans `tests/power-interactions.test.js`. Deux Assassins, immunité avant protection, retour privé des Vampires, Garde, Survivant, Chaperon, riposte du Chasseur de vampires et vote sans voix. |
| Voix | Deux clients Chromium avec microphones simulés. Amplitude mesurée en direct et par relais, écoute sans micro, touche V, réglage individuel et départ du salon. |
| Confidentialité | Dix sessions dont deux couples simultanés, invitation au duo, fermeture du micro en attente, Petite Fille, Médium, anciennes clés, paquets invalides et limitation du débit. |
| Soirée | Quatre joueurs pilotés en navigateur, sans automate, de la création au retour au salon. Visée souris, clavier, tactile, auto-vote et sauvetage du loup par la Sorcière vérifiés séparément. |
| Immersion | Éclairage du village, fumée et lucioles, avatars qui parlent, vent, feu, faune et atténuation de l’ambiance pendant les conversations. Prise en compte des mouvements réduits. |
| Invitations | Création réservée, contrôle de l’origine, lien complet obligatoire, renouvellement et refus du lien précédent. Parcours du navigateur invité et transmission audio validés sur une instance HTTPS de test locale. |

Les tests sont pilotés sur un seul Mac. Les 1 500 simulations contrôlent l’achèvement des parties. La qualité d’un appel à vingt appareils et la fidélité de chaque combinaison possible de pouvoirs restent à évaluer en conditions réelles. Le serveur traite le son relayé. Les voix transformées peuvent rester reconnaissables.

## Accès à distance au 15 décembre 2026

Le lanceur crée une instance séparée et demande une URL temporaire à Cloudflare. Le tunnel de test s’est connecté mais le domaine fourni ne se résolvait pas lors des essais. L’ouverture depuis un autre réseau reste à valider. Les sessions distantes de diagnostic ont été arrêtées. La configuration alternative pour un domaine personnel passe `docker compose config --quiet`. Le moteur Docker était arrêté sur ce Mac, les conteneurs n’ont donc pas été lancés.
