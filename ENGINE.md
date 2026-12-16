# Moteur de partie Boisbrume V2

Le moteur est une implémentation originale en JavaScript des règles documentées dans le dépôt public [leomelki/LoupGarou](https://github.com/leomelki/LoupGarou/tree/8af24d1be5ae912a33c4508a68acf2b10d46928d). Le fichier `engine.js` exporte la classe `Game`. La logique complète se trouve dans `engine-v2.js`. Il n’y a aucune dépendance pour exécuter le moteur.

## Création et cycle

```js
import { Game } from './engine.js';

const joueurs = [
  { id: 'a', name: 'Aline', seat: 0, bot: false },
  { id: 'b', name: 'Benoît', seat: 1, bot: false },
  { id: 'c', name: 'Cléo', seat: 2, bot: false },
  { id: 'd', name: 'Damien', seat: 3, bot: false },
];
const partie = new Game(joueurs, {
  deck: ['wolf', 'seer', 'witch', 'villager'],
  fast: false,
  now: Date.now(),
});
partie.tick(Date.now());
const erreur = partie.act('a', { type: 'vote', target: 'b' }, Date.now());
const vue = partie.view('a');
```

Le tableau `deck` contient un identifiant de rôle par joueur. Il est mélangé avant attribution. L’objet `roles` associe directement les identifiants de joueurs aux rôles et sert aux parties reproductibles. Sans composition explicite, une partie de six joueurs conserve les deux loups et les quatre rôles de la V1. Les parties de quatre à vingt joueurs reçoivent une composition minimale. Le serveur devrait fournir la composition validée par le salon.

Appeler `tick(now)` toutes les 250 à 500 ms. La méthode traite les minuteries, les phases et les bots. `act(id, action, now)` renvoie `null` si l’action est acceptée ou un message d’erreur court en français. `forfeit(id, now)` élimine un joueur qui abandonne et vérifie aussitôt la victoire. La déconnexion technique relève du délai de grâce du serveur.

Les horodatages sont en millisecondes Unix. Les tests peuvent contrôler le hasard et les durées avec `rng` et `timings`. Les durées normales des rôles suivent la référence. Elles sont de 15 secondes, sauf meute, Vampires, Sorcière, Prêtre et Pyromane à 30 secondes. L’élection et le vote de jour durent 180 secondes. Le départage et la succession durent 30 secondes. La décision finale du Dictateur dure 60 secondes. `fast` raccourcit les phases pour les essais et le solo.

## Vue individuelle

`view(id)` est sérialisable en JSON. Elle contient les informations communes suivantes.

- `phase`, `phaseLabel`, `phaseStartedAt`, `phaseEndsAt`, `remaining`, `day`, `turn` et `night`
- `players` avec identifiant, nom, place, statut vivant, capitaine, rôle révélé et votes visibles
- `roleCounts` avec les effectifs publics encore en jeu
- `events`, `lastDeaths`, `lastVote`, `captain`, `winner`, `winnerLabel` et `winners`

La partie privée comprend `me` avec rôle, camp actuel, détails de pouvoirs et ressources. `choices` décrit les boutons possibles avec `type`, `label`, `needsTarget` et `eligible`. `eligible` au niveau principal reprend les cibles de l’action prioritaire. `canAct`, `awake` et `hint` pilotent l’interface. `selected` conserve le vote personnel uniquement pendant la phase correspondante.

`wolfMates` et `wolfVotes` sont visibles uniquement aux membres vivants de la meute. `vampireMates` et `vampireVotes` sont réservés aux Vampires vivants, y compris un Vampire infecté par le Loup noir qui garde son pouvoir. La victime de la meute est visible uniquement par la Sorcière pendant son tour et par le Loup noir pendant le sien. Les `visions` de la Voyante persistent d’une nuit à l’autre et ne sont incluses que dans sa vue. Les événements propres à un rôle sont ajoutés uniquement à la vue de leur destinataire.

`game.players` est interne et contient les rôles secrets. Chaque joueur possède `role`, `team`, `wolfPack`, `lover`, `alive`, `id`, `name`, `seat` et `bot`. Le serveur peut utiliser ces propriétés pour les canaux vocaux et textuels, mais ne doit jamais sérialiser directement `game.players`. Les équipes de victoire possibles sont `village`, `wolves`, `vampires`, `solo` et `none`. Le Loup blanc appartient à la meute par `wolfPack` tout en gagnant seul. Les conversions actualisent `team` et les pouvoirs selon leur règle.

Les effectifs publics retirent les morts et reflètent les transformations annoncées. Les conversions secrètes ne sont pas détaillées dans `roleCounts` afin de préserver l’ancien rôle du joueur vivant. En fin de partie, `players[].publicTeam` révèle le camp réel et `players[].publicRole` révèle le rôle courant.

## Phases et pouvoirs

La file nocturne suit `RoleSort` de la référence. Les tours sans acteur ou sans cible pertinente sont sautés. Les rôles passifs agissent lors de la résolution du jour ou de la mort. Le premier réveil distribue les rôles et la première nuit précède l’élection du capitaine. Si deux joueurs ou moins survivent, l’élection est omise. Le capitaine départage une égalité au vote du village, puis désigne son successeur s’il meurt.

Les 29 identifiants acceptés sont `villager`, `wolf`, `seer`, `witch`, `hunter`, `dog`, `wild`, `cupid`, `guard`, `medium`, `dictator`, `girl`, `red`, `detective`, `raven`, `pirate`, `priest`, `reaper`, `bear`, `black`, `big`, `white`, `jester`, `angel`, `survivor`, `assassin`, `pyro`, `vampire` et `slayer`.

Le moteur gère notamment les choix de camp du Chien-loup et de l’Enfant sauvage, le couple de Cupidon, les protections du Garde et du Survivant, les enquêtes de la Voyante et du Détective, les deux voix de chaque Corbeau, les potions indépendantes de plusieurs Sorcières et la résurrection du Prêtre. Il gère aussi la seconde chasse du Grand méchant loup, l’infection par le Loup noir, la chasse alternée du Loup blanc, les conversions et le repos des Vampires, la riposte du Chasseur de vampires, le carburant du Pyromane, le coup d’État du Dictateur, l’otage du Pirate, le voisinage du Faucheur et du Montreur d’ours, le Bouffon et l’Ange. Les communications du Médium, de la Petite fille, des morts, du couple et des meutes sont appliquées par le serveur.

L’Assassin résiste aux attaques de la meute et du Grand méchant loup, mais pas à celles d’un autre Assassin. Le Chaperon protégé par un Chasseur évite ces attaques avant que le Garde ait à consommer sa protection. Le Chasseur de vampires riposte même si le Garde le protège. En cas d’échec de conversion, les Vampires apprennent seulement que leur cible était immunisée ou protégée. Ce retour reste dans leur journal privé ; les autres joueurs ne voient ni le vote ni la cause de l’échec.

Chaque membre vivant de la meute peut voter pour tout joueur vivant, y compris lui-même ou un autre loup. Un second vote sur la même cible annule son choix. Voter ailleurs le remplace. La cible arrivée seule en tête est attaquée même si elle appartient à la meute. En cas d’égalité, le tirage se fait seulement parmi les cibles ex æquo qui ne sont pas des loups. Si toutes sont des loups, la meute ne fait aucune victime. La Sorcière peut voir et sauver une victime de la meute qui est elle-même un loup. Les votes de nuit et leurs changements restent privés aux membres vivants de la meute.

Tous les votes de la meute ou des Vampires raccourcissent le tour à 10 secondes en durée normale. Tous les votes de jour le raccourcissent à 20 secondes. Les votes de jour et les votes internes aux camps produisent des événements avec la visibilité appropriée. Une attaque nocturne peut avoir plusieurs causes. Sauver la victime des loups ne supprime pas une autre attaque contre cette même personne.

La fin de partie compare les camps encore présents et traite les victoires personnelles du Bouffon et du Survivant. Les amoureux de camps opposés peuvent gagner ensemble lorsqu’ils sont les derniers concurrents. L’Ange gagne immédiatement s’il est exécuté au premier vote de jour. Une mort simultanée des derniers concurrents donne une égalité. Le Dictateur qui se trompe est condamné pour l’aube suivante, selon la surcharge de mort différée du dépôt officiel.

## Vérification

`npm test` exécute les tests de compatibilité V1 et les tests ciblés V2. `node scripts/recette/simulations.js 1500` parcourt 1 500 compositions et des actions légales sans intervention des bots. Les tests V2 vérifient notamment les conversions, les pouvoirs en plusieurs étapes, les ressources multiples, les morts en chaîne, les camps de victoire et la séparation des informations privées. `tests/wolf-vote.test.js` couvre l’auto-vote et le vote entre loups, leurs égalités, l’annulation, le changement de cible, la potion de vie et la confidentialité du scrutin nocturne. `tests/power-interactions.test.js` couvre les immunités, les protections, la confidentialité des échecs de conversion et un vote sans voix.
