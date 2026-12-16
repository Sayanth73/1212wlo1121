# Protocole réseau de Boisbrume V3

Le serveur HTTP ou HTTPS écoute sur le port 4175 par défaut, ou 4174 dans le conteneur Docker. Le navigateur ouvre une connexion WebSocket de même origine à `/ws`. Les commandes sont au format JSON et le relais vocal accepte des trames binaires. Chaque connexion possède une identité et un seul salon à la fois.

## Accès et administration

- `{type:"create",name,appearance?,solo?:boolean}`, `{type:"join",name,code,appearance?}` et `{type:"resume",code,token}` ouvrent ou reprennent une session. Seul le propriétaire reçoit `{type:"session",code,token,id}`. Le jeton reste dans sessionStorage.
- Chaque mise à jour `state` inclut `code, matchId, host, me, players, game, config, countdown, inviteUrl, now, chat, channels, listening, voiceChannel, voicePeers, voiceLabel, fast, solo`. Les joueurs du salon sont des humains. La partie éventuelle contient sa propre liste publique et une vue individuelle. `connection` est un identifiant éphémère pour renouveler les connexions vocales après rechargement.
- L’hôte envoie `{type:"configure",config:{counts,map,placement,autoStart,fill,fast,relay,maskedVoices,weather,freeSpectate}}`. Les identifiants figurent dans [catalog.js](public/catalog.js). Les cartes sont `bois`, `neige` et `automne`. Le placement vaut `random` ou `ordered`. Tous les réglages sont validés côté serveur.
- Les messages d’administration sont `start`, `stop`, `rematch` et `{type:"kick",id}` en salon. Les erreurs utilisent `{type:"error",message}`. `leave` termine la session et renvoie `left`.

La fiche publique du membre est validée dans `public/appearance.js`. La météo accepte `auto`, `clear`, `rain` ou `storm`. Elle utilise l’heure et l’identifiant public de partie. Le booléen `freeSpectate` autorise le déplacement diurne des défunts. Les clients ne reçoivent aucune information de rôle supplémentaire pour ce déplacement.

Le client V3 associe à chaque action l’identifiant de partie et un identifiant de requête. Le serveur garde les 128 derniers identifiants acceptés par membre durant la partie. Un second clic volontaire dispose de son propre identifiant. Les clients plus anciens sans ces identifiants conservent le contrôle de phase et de tour.

Le bilan `game.summary` est envoyé à la fin. Il contient la durée en millisecondes, le nombre de scrutins et jusqu’à 300 annonces publiques. Les événements privés avec `effect` restent dans la vue de leur destinataire.

## Partie et communication

Les commandes `{type:"act",phase,turn,matchId?,actionId?,action:{type,target?}}` sont vérifiées contre les choix disponibles dans [le moteur](ENGINE.md). Le serveur arbitre les délais. `{type:"look",yaw}` dirige la tête de l’avatar pendant les votes de jour.

`{type:"chat",channel,text}` choisit un canal autorisé. Le serveur calcule les droits au moment de l’envoi et écrit un historique séparé pour chaque destinataire. Le canal des amoureux exige un lien réciproque. Aucun identifiant du locuteur ne figure dans une ligne anonymisée. Le préfixe `!` force le canal des amoureux. Les historiques sont effacés entre les parties.

## Voix

- En liaison directe, les signaux `{type:"voice",channel,to,signal}` sont transmis seulement dans le même salon et groupe autorisé. Le son passe entre navigateurs. `ICE_SERVERS` accepte une liste JSON de serveurs ICE, qui sera visible par les clients WebRTC. Évite les identifiants durables.
- Le relais devient obligatoire en mode Internet, au-delà de huit participants, avec les voix masquées ou en partie avec Cupidon. Les groupes sont calculés dans [voice-router.js](voice-router.js). Les messages `{type:"whisper",enabled:true}` activent le duo pour un amoureux. Seuls deux partenaires vivants, réciproques et volontaires peuvent s’entendre. Seul le partenaire voit `partnerWaiting`.
- Les états incluent `voiceRelay`, `voiceKey`, `canRelaySpeak`, `voiceChannel`, `voicePeers`, `maskedListen` et `maskedSpeaker`. La trame montante commence par la clé du canal courant sur 4 octets non signés en ordre réseau. Suivent 640 échantillons mono μ-law à 16 kHz, soit 40 ms. En descente, le serveur écrit la clé du destinataire et insère les 16 octets ASCII de l’identifiant du locuteur avant les échantillons. La clé évite les trames périmées. Les autorisations reposent sur la session et les règles du jeu.
- En écoute masquée, le serveur change la hauteur de la voix et envoie un pseudonyme technique. Le timbre et la diction peuvent permettre une identification. Les trames audio passent en mémoire, sans enregistrement sur disque par le jeu. Une transmission via un fournisseur externe passe par son infrastructure. L’hôte contrôle le serveur.
- Lors d’un changement de groupe, le client coupe le micro, vide ses tampons et ferme les liaisons obsolètes. Voir [voice.js](public/voice.js) et [relay.js](public/relay.js).

## Accès Internet

Le lanceur `npm run internet` crée un serveur temporaire indépendant, lié à 127.0.0.1. La page de jeu est publique. L’hôte ouvre localement `/#hote=…` et transmet sa clé par le champ `hostSecret` de `create`. Le bouton de copie fournit une URL HTTPS sous la forme `/?salon=ABCDE#invitation=…`. Le navigateur retire le fragment de la barre d’adresse et transmet uniquement la clé d’invitation lors de `join`. L’hôte peut envoyer `renewInvite` au salon. Les sièges déjà ouverts restent valides et leur reprise dépend d’un jeton distinct.

Pour utiliser un domaine que tu administres, configure un proxy HTTPS sur ce domaine vers 127.0.0.1:4174, avec prise en charge de WebSocket sur `/ws`. Laisse le serveur HTTP local inaccessible depuis Internet. Lance le jeu sur la machine du proxy en remplaçant le domaine d’exemple et en choisissant un port disponible.

```sh
export PUBLIC_ORIGIN=https://jeu.example.org
export HOST_SECRET="$(node -p 'require("node:crypto").randomBytes(24).toString("hex")')"
printf '%s/#hote=%s\n' "$PUBLIC_ORIGIN" "$HOST_SECRET"
HOST=127.0.0.1 PORT=4174 npm start
```

Conserve ce lien privé. En l’absence de `PUBLIC_ORIGIN`, le serveur fonctionne en mode réseau local avec création libre et code court. Ne publie jamais cette instance directement. Les salons résident en mémoire sur un seul processus et ne survivent pas au redémarrage. Le projet vise les parties privées entre amis.

Le dossier public et les quelques bibliothèques et polices autorisées constituent les seuls fichiers servis. Les tests d’intégration lancent un processus local séparé avec une horloge ajustable par le processus parent. Le serveur de jeu normal ne propose aucune commande pour accélérer cette horloge ou imposer des rôles individuels.

## Hébergement privé sur Railway

Sur Mac, ouvre [Boisbrume - Railway.command](Boisbrume%20-%20Railway.command) avec Node.js 22 ou supérieur, Git et la CLI Railway installés. Au premier lancement, connecte-toi et choisis ton espace gratuit ou d’essai. Le lanceur crée un projet dédié, déploie la dernière version enregistrée dans Git et ouvre le lien privé de l’hôte. Les lancements suivants rouvrent le jeu sans le redéployer. Pour publier une nouvelle version entre deux parties, lance `node scripts/railway.js --deploy` depuis le dépôt. Les identifiants du projet sont conservés dans `~/Library/Application Support/Boisbrume/Railway/`. La clé hôte reste dans les variables du service.

### Configuration manuelle

Déploie la racine du dépôt avec le `Dockerfile` existant et une seule instance du service. Le fichier `railway.json` définit le contrôle de santé sur `/health`. Le serveur utilise le port fourni par Railway.

1. Crée un service vide et génère un domaine HTTPS dans les réglages réseau de Railway.
2. Définis `HOST_SECRET` dans les variables du service avec une valeur aléatoire privée, par exemple la sortie de `openssl rand -hex 32`. Ne la mets jamais dans Git. Le serveur utilise `RAILWAY_PUBLIC_DOMAIN` automatiquement. Pour imposer ton propre domaine, définis `PUBLIC_ORIGIN` avec son adresse HTTPS sans chemin.
3. Déploie le service. Vérifie que `/health` répond `Boisbrume`. Ouvre `https://<domaine>/#hote=<clé>` pour créer un salon. Partage uniquement le lien d’invitation généré dans le salon.

Le mode Internet active le relais vocal. Une mise en veille, un redémarrage ou un déploiement efface les salons en mémoire. Programme les mises à jour entre les parties. Si la clé hôte est divulguée, remplace-la dans Railway puis redéploie.

## Hébergement sur ton propre serveur avec Docker Compose

Sur une machine que tu administres, fais pointer ton nom de domaine vers le serveur. Prévois Docker avec Compose, les ports publics 80 et 443 disponibles et le dossier du jeu. Cette variante utilise [Caddy pour HTTPS](https://caddyserver.com/docs/automatic-https). Le conteneur du jeu reste sur le réseau interne de Compose. Le seul service publié est le proxy.

Depuis le dossier du jeu, en remplaçant le domaine d’exemple, exécute ces commandes dans une session privée. La commande `openssl` génère la clé de création des salons. Conserve le lien hôte en lieu sûr.

```sh
export BOISBRUME_DOMAIN=jeu.example.org
export HOST_SECRET="$(openssl rand -hex 32)"
docker compose config --quiet
docker compose up --build -d
printf 'https://%s/#hote=%s\n' "$BOISBRUME_DOMAIN" "$HOST_SECRET"
```

Attends que `https://ton-domaine/health` renvoie `Boisbrume` et ouvre le lien privé dans ton navigateur. Crée le salon puis partage le lien obtenu dans le jeu. Pour arrêter, utilise `docker compose down` depuis la même session. Une relance avec une nouvelle clé change le lien hôte. Les certificats sont conservés dans des volumes Docker. Les salons restent temporaires.
