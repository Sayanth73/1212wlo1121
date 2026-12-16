# Boisbrume V2.1 · Viser et voter

Objectif de jeu — un loup regarde ses pieds, clique pour voter contre lui-même et peut essayer de convaincre la Sorcière de son innocence après un sauvetage.

1. **Règles.** Comparer le choix sous le viseur, le scrutin collectif et le traitement des égalités à la [révision 8af24d1](https://github.com/leomelki/LoupGarou/tree/8af24d1be5ae912a33c4508a68acf2b10d46928d/src/main/java/fr/leomelki/loupgarou). Autoriser le vote de la meute contre soi et les alliés. Conserver les autres restrictions côté serveur.
2. **Caméra.** Orienter la vue avec la souris, détecter le personnage au centre et permettre de baisser la tête vers ses pieds. Couvrir le village 3D et le rendu 2D.
3. **Commandes.** Un clic active la visée. Les suivants sélectionnent, changent ou annulent le vote. Échap rend la souris, Entrée ouvre le journal. Garder les pouvoirs accessibles et les portraits pour le tactile et les cibles absentes de la scène.
4. **Recette.** Vérifier les votes, les égalités, le secret de la meute, la potion et la mort sans sauvetage. Essayer les commandes en navigateur, y compris le retour du chat et le tactile. Rejouer les tests de partie et les simulations.
5. **Livraison.** Mettre à jour l’aide, les aperçus et le serveur local. Garder les archives précédentes et produire une archive distincte.

## Résultats du 15 décembre 2026

- Les cinq étapes sont livrées. Les 64 tests passent, dont huit sur la meute. Les 1 500 simulations arrivent à un verdict.
- Une partie à quatre navigateurs sur le même ordinateur a atteint le verdict puis le retour au salon. La visée couvre les deux rendus. Les écrans tactiles sont simulés.
- Dans une autre partie à six sessions, le loup se désigne, annule puis confirme. La Sorcière voit son nom, ignore son rôle et consomme sa potion. Le loup est vivant au réveil. Le test sans sauvetage vérifie aussi sa mort.
- Chromium a refusé le verrouillage natif de la souris sur la machine de test. La visée de secours suit les mouvements de la souris dans la fenêtre et a été utilisée pendant la partie à six. Le parcours avec pointeur verrouillé a été contrôlé avec une simulation de l’API.
- Reproduire les essais avec `npm test`, `npm run test:amis`, `npm run test:visee` et `npm run test:simulations`. Le test de visée suppose que le serveur local est démarré.
