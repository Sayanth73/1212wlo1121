# Boisbrume • Loup-Garou

## Objectif

Jouer une partie complète à six dans le navigateur, à partir d'une place fixe, seul avec des personnages simulés ou entre amis. Conserver les prises de décision, le doute et la lisibilité des votes observés dans la vidéo et confronter les règles au [plugin de référence](https://github.com/leomelki/LoupGarou). Créer notre propre village et notre propre interface.

## Plan de réalisation

1. **Cadrage** — observer le premier tour de jour, le vote des loups, la fin et la succession. Définir les contrats entre salle, moteur et affichage.
2. **Moteur et serveur** — distribuer les six places, traiter le temps et les choix côté serveur, masquer les rôles, tester les égalités et les fins de partie. Un agent développe le moteur pendant que je développe le serveur.
3. **Village et interface** — un agent construit le village et les villageois. J'intègre le menu, les votes sur les personnages, les pouvoirs privés, la discussion, le son et les commandes tactiles.
4. **Vérification** — un troisième agent éprouve le moteur et le réseau. Je teste les parcours réels sur ordinateur et écran étroit, puis je corrige les problèmes de lisibilité et de jouabilité.
5. **Livraison locale** — documenter le démarrage, le jeu en réseau et les limites, puis vérifier le serveur livré.

## Direction visuelle et contraintes de jeu

Palette • pin #102727, sous-bois #1f4140, ivoire #fff5d8, ambre #ffbf56, braise #df6849, nuit #0c1421.
Le lettrage Jersey 10 rappelle les panneaux en pixels. Nunito facilite la lecture des dialogues. Le loup, les emblèmes des rôles et les contrôles utilisent des pixels dessinés pour le jeu.

    Accueil                            Partie
    ┌──────────────────────────────┐   ┌──────────────────────────────┐
    │                     son aide │   │ rôle      phase    son aide  │
    │    loup       village animé  │   │   noms et voix sur les têtes │
    │  LOUP-GAROU                  │   │              +               │
    │   jouer       cinq habitants │   │ journal                      │
    │   salons                     │   │       choix des cibles       │
    └──────────────────────────────┘   └──────────────────────────────┘

Un menu opaque ou un tableau de six fiches cacherait les regards des personnages. Le menu flotte à gauche et le décor conserve toute la largeur. En partie, la sélection se fait en visant la scène, avec une seconde méthode pour les joueurs hors champ et la navigation clavier. Les indications de rôle relèvent de la vue privée du joueur. Le chat de la partie reste séparé des messages des autres salles.

## Critères de livraison

- Six rôles attribués, nuit privée, jour public et résolution testés jusqu'au résultat.
- Accès en solo immédiat et plusieurs navigateurs réunis par code, reconnexion comprise.
- Pas de fichier vidéo, de secret ni de sources serveur accessibles par le serveur web.
- Contrôles souris, clavier et tactiles, solution de repli sans WebGL.
- Dossier utilisable avec Node et npm, sans compte externe.

## Bilan

Les cinq phases ont été réalisées. Le contrôle en navigateur a permis de corriger l’orientation des avatars, le champ de vision, les détails du sol et la renégociation audio. Les tests incluent une fin où la sorcière et le dernier loup meurent la même nuit, avec victoire du village. Les limites réseau, les choix d’adaptation et le lancement sont décrits dans le [guide](README.md).
