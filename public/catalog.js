// Shared by the server, the guide and the host's composition editor.
export const roles = {
  villager:['Villageois','Écoute les témoignages, repère les contradictions et vote avec le village pour démasquer ses ennemis.'],
  seer:['Voyante','Chaque nuit, découvre en secret le rôle d’une personne. À toi de convaincre le village sans trop en dire.'],
  witch:['Sorcière','Tu disposes de deux potions à usage unique. Sauve une cible des loups ou empoisonne un joueur, toi compris. Tu peux aussi patienter.'],
  hunter:['Chasseur','Dès que ta mort est annoncée, tu as 15 secondes pour désigner un joueur. Si le temps expire, personne ne t’accompagne.'],
  guard:['Garde','Chaque nuit, protège une personne, toi compris. Change de cible chaque nuit.'],
  cupid:['Cupidon','La première nuit, réunis deux amoureux. Ils peuvent s’écrire ou parler en duo en secret. Si l’un meurt, l’autre le suit. Si un seul de vous est loup, survivez ensemble jusqu’au bout.'],
  detective:['Détective','Compare deux personnes chaque nuit. Tu apprendras si elles sont dans le même camp, sans connaître leurs rôles.'],
  girl:['Petite Fille','Pendant le tour de la meute, lis ses messages anonymisés dans le journal. Si les voix masquées sont activées, tu peux aussi écouter les loups sans leur répondre.'],
  medium:['Médium','La nuit, parle aux morts dans le journal. Ils verront seulement le nom de ton rôle. Avec les voix masquées, ils entendent aussi ta voix transformée si tu ouvres ton micro.'],
  raven:['Corbeau','Désigne un suspect la nuit. Il aura deux voix contre lui au prochain vote du village.'],
  bear:['Montreur d’ours','Au matin, ton ours grogne si un ennemi du village est assis à tes côtés. Surveille tes voisins en vie.'],
  red:['Chaperon Rouge','Tant que le Chasseur vit, la meute ne peut pas te dévorer la nuit. Gagne avec le village.'],
  dictator:['Dictateur','Une fois, impose ton choix au village le lendemain. Élimine un ennemi pour devenir capitaine. Une erreur te coûtera la vie la nuit suivante.'],
  pirate:['Pirate','Prends un otage une seule fois. Si le village te condamne, cet otage meurt à ta place et ton rôle est révélé.'],
  priest:['Prêtre','Une seule fois, ramène à la vie un membre du village. La personne revient sans son ancien pouvoir.'],
  reaper:['Faucheur','Dévoré par la meute, tu emportes un loup. Condamné par le vote du village, tu emportes tes deux voisins.'],
  dog:['Chien-Loup','La première nuit, choisis ton camp pour le reste de la partie. Reste au village ou rejoins la meute.'],
  wild:['Enfant Sauvage','Choisis ton modèle au début de la partie. Tu défends le village jusqu’à sa mort, puis tu rejoins les loups.'],
  wolf:['Loup-Garou','La nuit, vote avec la meute. Tu peux même désigner un autre loup ou toi-même. Si la Sorcière ne te sauve pas, tu risques d’y rester.'],
  black:['Loup-Garou Noir','Une fois, transforme la victime de la meute en allié. La personne infectée conserve son pouvoir et gagne avec les loups.'],
  big:['Grand Méchant Loup','Tant que la meute n’a perdu aucun membre, tu peux dévorer une seconde victime après le choix commun.'],
  white:['Loup-Garou Blanc','Vote avec les loups, mais gagne en solitaire. Une nuit sur deux, tu peux éliminer un membre de la meute.'],
  vampire:['Vampire','Choisissez en secret une personne à convertir. Elle perd ses anciens pouvoirs et rejoint votre clan. Après une conversion, reposez-vous une nuit.'],
  slayer:['Chasseur de Vampires','Tant qu’un vampire vit, traque une personne chaque nuit. Si c’est un vampire, tu l’élimines. Si le clan te cible, le plus jeune vampire en paie le prix.'],
  angel:['Ange','Fais-toi condamner au premier vote d’élimination du village pour gagner. Si tu échoues, tu deviens Villageois.'],
  jester:['Bouffon','Si le village te condamne, tu gagnes au début de ta revanche la nuit suivante. Tu peux alors éliminer l’un de tes accusateurs.'],
  survivor:['Survivant','Reste en vie jusqu’à la fin pour gagner, sauf si l’Ange l’emporte. Tu disposes de deux protections nocturnes.'],
  assassin:['Assassin','Gagne en solitaire. La nuit, choisis une victime. La meute ne peut pas te dévorer.'],
  pyro:['Pyromane','Marque jusqu’à deux personnes par nuit ou embrase ensemble toutes tes cibles précédentes. Ton objectif est de gagner seul.']
};
export function preset(n=6,mode='classic') {
  const size=Math.min(20,Math.max(4,Math.trunc(n)||6));
  const pack=Math.max(1,Math.floor((size+1)/3.5));
  const list=Array(pack).fill('wolf');
  let extras=['seer','witch','hunter'];
  if(mode==='powers'){
    if(size>=9)list[0]='black';
    extras=['guard','detective','cupid','raven','seer','medium','bear','hunter','red','priest','girl','witch','dictator','reaper','pirate'];
  } else if(mode==='chaos'){
    if(size>=7)list[0]='white';
    if(size>=10)list[1]='black';
    extras=['witch','wild','jester','guard','vampire','slayer','pirate','survivor','dog','pyro','angel','assassin','priest','dictator'];
  }
  for(const id of extras)if(list.length<size-(mode==='classic'?1:0))list.push(id);
  while(list.length<size)list.push('villager');
  const counts={};
  for(const id of list)counts[id]=(counts[id]||0)+1;
  return counts;
}
