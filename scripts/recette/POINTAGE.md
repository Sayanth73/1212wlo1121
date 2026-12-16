# Recette de la visée

`node scripts/recette/pointage.js` ouvre trois contextes Chromium et injecte
une élection de douze joueurs fixée dans `pointage-state.json`. Le scénario
contrôle les commandes sans attendre les minuteries d’une partie complète.
Le scénario simule l’API de verrouillage pour tester les commandes du jeu,
puis ouvre un second navigateur avec l’API Chromium réelle pour vérifier le
mode de secours quand le navigateur refuse le verrouillage.

Sur ordinateur, il vérifie que le bandeau de portraits disparaît, que le
premier clic sur la scène verrouille le pointeur sans voter, que le mouvement
de souris change la cible centrale, et qu’un second clic vote pour elle. Il
vérifie aussi qu’Échap libère le pointeur sans ouvrir le menu, puis essaie le
chiffre 1, un nom cliquable, les flèches et Espace en repli.

En mode de secours PC, il teste l’activation par premier clic, la cible sur
soi en regardant tout en bas, le vote par clic, Échap, puis l’ouverture du
journal avec Entrée et sa fermeture avec Échap.

Sur écran tactile simulé, il vérifie que le bandeau reste visible, qu’un appui
sur un portrait vote pour ce joueur et qu’aucun verrouillage du pointeur n’a
lieu. Les messages `act` envoyés par le client et les erreurs JavaScript sont
examinés dans les trois contextes.

Pour utiliser une autre instance locale, définir `GAME_URL`, par exemple
`GAME_URL=http://127.0.0.1:4174 node scripts/recette/pointage.js`.

Le 15 décembre 2026, la recette complète passe sur Chromium headless. Le
verrouillage natif est refusé par Chromium sur ce Mac, y compris en mode
headed. Le test distingue ce refus du comportement applicatif en simulant
l’API pour le chemin verrouillé et en testant le repli avec l’API réelle.
