# Duo Aventure

Jeu libre sous [licence MIT](LICENSE).

Prototype coopératif de plateforme pour deux enfants : l'un déplace le héros,
l'autre déclenche sa magie avec un mouvement de bras devant une webcam.

## Lancer

```sh
npm install
npm run dev
```

Ouvrir l'adresse locale affichée (habituellement http://127.0.0.1:5173) dans Chrome.
La webcam exige localhost ou HTTPS ; ne pas ouvrir directement index.html.

```sh
npm run build
npm run preview
```

## Commandes

- Flèches gauche/droite ou A/D : déplacement.
- Espace, haut ou W : saut (maintenir pour sauter plus haut).
- F : attaque magique devant le héros, même sans webcam.
- G : attaque des deux bras en même temps (gauche + droite).
- R ou « Rejouer » : recommencer le niveau courant ; après la victoire finale,
  recommencer les trois niveaux depuis le début.
- Manette standard : stick gauche / croix, bouton du bas pour sauter,
  bouton de gauche pour la magie, bouton du haut pour une double attaque.
  Brancher en USB et appuyer sur un bouton pour
  permettre au navigateur de la détecter. Le mapping Stadia reste à vérifier
  sur le matériel réel.

## Webcam

Cliquer « Activer la webcam » et accepter la permission. Pour la Brio,
activer une première fois pour obtenir les noms des caméras, arrêter,
sélectionner la Brio, puis réactiver.

Un seul joueur doit être dans le cadre. Épaules et au moins une main doivent être visibles,
avec un peu d'espace libre autour de lui. Après une première mesure de position,
un déplacement d'une main par rapport aux épaules peut déclencher une attaque,
uniquement si la main s'éloigne du torse. Le centre du torse est estimé sous
le milieu des épaules ; les distances sont normalisées par leur largeur.
Le retour vers le corps coupe la trajectoire analysée et ne déclenche jamais
de coup, même si le délai entre deux attaques est déjà écoulé.
Le mode par défaut « Toutes les directions » accepte les coups latéraux,
vers le haut, vers le bas et en diagonale, comme dans l'aperçu miroir.
L'option « Gauche / droite » produit uniquement des coups horizontaux :
les mouvements surtout verticaux sont ignorés, les légères diagonales sont
ramenées à gauche ou droite.
Le héros tend le bras, s'oriente et émet un arc magique dans ce sens.
Le côté anatomique détecté (gauche/droit) est transmis séparément de la direction
du geste. Le bras animé conserve son point d'attache même si le héros se retourne
ou si le geste traverse le corps. Convention miroir : le bras droit de l'enfant
correspond au bras à droite de l'écran (jaune, D) ; le gauche est à gauche (bleu,
G). Les deux bras peuvent attaquer simultanément, chacun dans sa propre
direction. En mode rapide, ils ont des délais indépendants : le second bras
peut frapper juste après le premier, sans attendre son délai.
Seul le calibrage guidé demande un geste non ambigu d'un bras à la fois.
Par défaut, le rythme « Enchaînements rapides » n'impose aucun retour au repos.
Un court délai anti-doublon de 180 ms autorise jusqu'à environ cinq coups par
seconde si la fréquence d'analyse le permet. Partir avec les mains près du
torse, tendre le bras, puis le ramener prépare le coup suivant sans imposer
de pause. Le retour et un poing maintenu immobile ne répètent pas l'attaque.
Les animations sont plus courtes et le délai côté
jeu utilise le temps réel pour rester cohérent avec celui de la caméra.

Le rythme optionnel « Un coup, puis retour au repos » accepte lui aussi un coup
double et conserve la protection
contre les retours du bras : environ 250 ms de stabilité
permettent de réarmer après le délai minimal de 800 ms. Le verrou se libère
au plus tard après 1,8 s dès qu'un bras est visible, même si le suivi tremble.
Il n'y a pas de verrou au démarrage : aucun calibrage n'est requis pour frapper.
La fenêtre de mouvement couvre jusqu'à une seconde pour tolérer les analyses
lentes. Les seuils de vitesse et d'amplitude sont volontairement permissifs.
Le pied de page indique quand le prochain coup est prêt, panneau caméra masqué
ou non. Les coordonnées de pose sont corrigées du ratio largeur/hauteur vidéo.

### Calibrage guidé

Après activation de la caméra, cliquer « Calibrer mes gestes ». Suivre les
consignes : trois coups latéraux vers la droite puis trois vers la gauche,
avec un retour lent et une pause entre les coups. Les mouvements ne déclenchent
pas d'attaque caméra pendant ce parcours (le jeu continue à tourner).
La trajectoire moyenne des exemples définit l'axe horizontal personnel ; les
exemples verticaux, inversés ou incohérents sont refusés. Ce réglage apprend
l'inclinaison habituelle du geste, pas un modèle d'IA ni une reconnaissance 3D.
Le curseur de sensibilité reste séparé pour régler la force nécessaire.
Le calibrage est conservé uniquement en mémoire pour cette session de page.
Le refaire après un changement de caméra ou de position du joueur.
Ce calibrage n'est utile qu'au mode gauche/droite ; il ne désactive pas les
coups verticaux du mode libre et ne modifie pas le rythme choisi.

Les monstres doivent être proches et dans la direction de l'attaque
(avec une tolérance à très courte distance).
Les repères verts montrent les bras détectés, la jauge montre
le mouvement, et un compteur confirme les gestes reconnus. Le curseur vers
la droite augmente la sensibilité. `npm test` vérifie la logique des gestes
sur des positions synthétiques, sans webcam (Node 22.6+). Ce n'est
pas une reconnaissance sémantique du « coup de poing » ; tout geste assez
rapide peut déclencher une attaque. Aucun contact avec un objet n'est requis.

Les images sont traitées localement, sans enregistrement ni envoi vidéo.
Le premier démarrage de la détection nécessite Internet : modèle Google et
WASM sur jsDelivr. Les polices sont téléchargées depuis Google Fonts, avec
polices système de secours. La détection utilise actuellement le thread
principal, avec accélération GPU si disponible et repli CPU sinon :
il faudra mesurer les performances sur le Mac avant de décider
d'un passage en Web Worker. La caméra ne démarre jamais automatiquement.

### Dépanner une attaque qui ne part pas

1. Cliquer « Tester l'attaque sans geste » (cela annule un calibrage en cours).
   Une réponse confirme que le jeu a effectivement déclenché l'attaque, ou
   indique un délai / une partie terminée / une absence de réponse.
2. Activer la webcam et essayer sans refaire le calibrage.
3. Le « Diagnostic des gestes » indique le nombre de bras suffisamment visibles,
   les scores d'amplitude et de vitesse (100 % = seuil atteint), la fréquence
   d'analyse, sa durée, et la raison précise d'un refus.

Un squelette affiché prouve uniquement le suivi de pose, pas la validation d'un
geste ni la réception de l'attaque côté jeu.

## Les trois niveaux

| Niveau | Longueur | Monstres | Nouveautés |
| --- | ---: | ---: | --- |
| Le jardin des étoiles | 5 600 px | 8 | Blobs roses, étoiles d'invincibilité |
| Les collines du crépuscule | 5 880 px | 10 | Croâ-sauteurs qui bondissent, bouclier bleu |
| La forêt des lucioles | 6 174 px | 12 | Papilunes qui volent en oscillant, aimant vert |

Chaque niveau est exactement 5 % plus long que le précédent et conserve les
types de monstres et de bonus déjà introduits. Les ambiances passent du jour
au crépuscule puis à une forêt nocturne avec arbres, lune et lucioles.

L'arrivée des deux premiers niveaux déclenche automatiquement une courte
transition vers le suivant. Le score et les copains libérés sont cumulés pour
la victoire finale ; le compteur en haut montre la collecte du niveau courant.
La webcam, le calibrage et les réglages ne sont pas redémarrés lors des passages.
Les checkpoints et pouvoirs sont propres au niveau courant ; ils sont remis
à zéro au changement ou au redémarrage de ce niveau.
`src/campaign.ts` gère la progression et les scores des niveaux terminés.

## Modifier les niveaux

Le premier niveau fait 5 600 pixels de long (contre 3 600 initialement), avec 8 monstres,
2 checkpoints, 10 briques et 45 étoiles possibles au score (36 dans le décor
et 9 données par les briques ordinaires). La densité de monstres augmente
d'environ 29 % par rapport au prototype initial.

### Briques et pouvoirs

- Casser une brique avec une attaque proche dans sa direction, ou en sautant
  pour la frapper par dessous.
- Les 7 briques dorées ★ libèrent une étoile de pouvoir avec un visage.
  Elle avance à 42 px/s (héros : 245 px/s), rebondit doucement et reste dans
  sa portion de terrain, sans disparaître dans les trous.
- Il faut toucher l'étoile pour obtenir 8 secondes d'invincibilité contre les
  monstres : ils sont alors libérés au simple contact. Le héros brille et le
  temps restant est indiqué au compteur. Les chutes reviennent toujours au
  checkpoint ; le pouvoir ne permet pas de voler.
- Les 3 briques ordinaires donnent chacune 3 étoiles au score.
- Une nouvelle étoile de pouvoir renouvelle les 8 secondes, sans cumul infini.
- Dès le niveau 2, les briques bleues libèrent un bouclier mobile à attraper :
  il absorbe les 3 prochains contacts avec les monstres, sans les éliminer.
  Chaque absorption donne 1,5 seconde de protection contre les contacts répétés.
- Dès le niveau 3, les briques vertes libèrent un aimant mobile à attraper :
  pendant 12 secondes, les étoiles de score dans un rayon de 220 px viennent
  vers le héros. Il ne récupère pas automatiquement les autres pouvoirs.
- Les bulles de bouclier et les aimants se déplacent aussi lentement que les
  étoiles magiques. Reprendre le même bonus le renouvelle, sans cumul infini.

`src/level.ts` exporte les trois cartes et leurs palettes : plateformes `[gauche, haut, largeur]`, étoiles,
les briques, les checkpoints, l'arrivée et les monstres avec leurs limites de
patrouille. Le sol est à y=480. `src/bonuses.ts` définit la durée et la vitesse
du pouvoir, ainsi que les limites de terrain sûres pour les étoiles mobiles.
Pour l'instant la carte est définie en code ; l'import Tiled est une prochaine
étape, pas une fonctionnalité déjà intégrée.

Le jeu occupe toute la fenêtre et adapte son zoom à la hauteur disponible.
Le bouton « Caméra » replie les réglages sans arrêter la détection.
« Plein écran » masque aussi l'interface du navigateur, si celui-ci le permet.

`src/scene.ts` : jeu Phaser, collisions, checkpoints,
saut avec tolérance, magie et arrivée. `src/vision.ts` : webcam et MediaPipe.
`src/art.ts` : sprites vectoriels originaux du héros et des monstres. Le héros
dispose de poses de repos, marche, saut et attaque. Les SVG sont rasterisés en
haute résolution au chargement ; les bras d'attaque sont dessinés séparément
pour suivre l'angle du geste. Ce n'est pas encore un rig d'animation complet.
`src/combat.ts` : portée et direction des attaques.

## Améliorer les sprites

Privilégier un pack cohérent (Kenney, boutiques itch.io / GameArt2D, en vérifiant
la licence de chaque pack), ou un illustrateur pour une identité sur mesure.
Pour du dessin HD, prévoir des frames PNG transparentes de 256×256 ou 512×512,
un pivot / point d'appui constant, et des animations idle/run/jump/attack.
Un atlas exporté depuis Aseprite, Krita ou TexturePacker s'intègre dans Phaser.
Pour orienter librement les bras, préférer des éléments séparés et un rig
(par exemple Spine, avec son runtime et sa licence propres) à une simple
planche d'images. Agrandir un petit sprite ne crée pas de nouveaux détails.
Une image générée peut servir de concept mais doit souvent être détourée,
alignée et retouchée pour obtenir des frames cohérentes.

## Limites du prototype

- Trois niveaux enchaînés, un avatar partagé, pas de sauvegarde après fermeture.
- Pas de reconstruction 3D ni de deuxième caméra simultanée.
- Pas d'audio ni de commandes tactiles.
- Vérification matérielle nécessaire pour la manette et les gestes.
- Les noms des boutons peuvent varier selon le mapping navigateur/manette.
- Checkpoint de session seulement ; aucune donnée enfant conservée.
