/* Les Devoirs Magiques — phrases gentilles et drôles affichées à l'ouverture d'une récompense.
   Elles saluent l'effort (finir l'épreuve), jamais « l'intelligence » ni la vitesse.
   Pas de nom de personnage ni de marque officielle.
   Un mot-clé terminé par « = » doit être un mot entier (avec ou sans s/x). */
window.PHRASES_MAGIQUES = [
  { theme: "espace", mots: ["espace", "fusee", "planete", "astronaut", "etoile", "galax", "lune=", "cosmos", "spatial"], phrases: [
    "Houston, on n'a pas de problème : tu as tout géré ! 🚀",
    "Même les extraterrestres applaudissent… avec leurs trois mains ! 👽",
    "La Lune est un peu jalouse : ce soir, c'est toi qui brilles ! 🌙",
    "Alerte à bord : niveau d'effort hors de l'atmosphère ! 🛰️",
    "Un petit pas pour toi, un grand bond pour ton cartable ! 🌕",
    "Un astéroïde a essayé de te déconcentrer… raté ! ☄️",
    "Les étoiles ont voté : tu es l'astronaute de la soirée ! ⭐",
    "Ton cerveau vient de passer en vitesse lumière ! ✨"
  ]},
  { theme: "dinos", mots: ["dino", "t-rex", "trex", "prehistor", "fossile", "jurassi"], phrases: [
    "ROAAAR ! En langage dino, ça veut dire « bravo » ! 🦖",
    "Même le T-Rex et ses petits bras t'applaudissent… comme ils peuvent ! 🦖",
    "Les volcans font la ola pour toi ! 🌋",
    "Un œuf vient d'éclore… de fierté ! 🥚",
    "Le tricératops te fait un câlin. Doucement, avec les cornes ! 💚",
    "Dans 65 millions d'années, on parlera encore de cette épreuve ! 🦴",
    "Le diplodocus tend son long cou pour mieux te voir ! 🦕"
  ]},
  { theme: "minecraft", mots: ["minecraft", "craft", "bloc=", "pixel", "voxel", "creeper"], phrases: [
    "Succès débloqué : épreuve terminée ! 🏆",
    "Tu viens de crafter une réussite en diamant ! 💎",
    "Les cochons de la ferme font une danse de joie ! 🐷",
    "Attention, grosse explosion… de bravos ! 💥",
    "Un bloc de plus dans ta tour de champion ! 🧱",
    "Les villageois disent « Hmm ! »… ça veut dire bravo ! 🙂",
    "Ta pioche brille de fierté ! ⛏️"
  ]},
  { theme: "foot", mots: ["foot", "ballon", "but=", "stade", "match=", "sport"], phrases: [
    "GOOOOAL ! Tout le stade chante ton nom ! ⚽",
    "Pleine lucarne ! Le gardien n'a rien vu venir ! 🥅",
    "Carton jaune… pour excès de talent ! 🟨",
    "Les supporters font la ola rien que pour toi ! 🙌",
    "Le commentateur en perd sa voix : quel match ! 🎙️",
    "Tu as dribblé cette épreuve comme un pro ! ⚽",
    "Le trophée prépare déjà sa place sur ton étagère ! 🏆"
  ]},
  { theme: "sorciers", mots: ["sorci", "magie", "magique", "potter", "poudlard", "baguette", "grimoire", "chateau"], phrases: [
    "Abracadabra… et hop, épreuve terminée ! 🪄",
    "Même le hibou messager est venu te féliciter ! 🦉",
    "Ta baguette fait des étincelles de fierté ! ✨",
    "Le chaudron bouillonne : ta potion de réussite est prête ! 🧪",
    "Les tableaux du château applaudissent dans leurs cadres ! 🖼️",
    "Dix points pour ta maison… non, cent ! 🏰",
    "Le grimoire a rougi : il n'avait jamais vu autant d'efforts ! 📖"
  ]},
  { theme: "pokemon", mots: ["pokemon", "dresseur", "arene"], phrases: [
    "Super efficace ! L'épreuve est K.O. ! 💥",
    "Ton équipe gagne de l'expérience… et toi aussi ! ⚡",
    "Ton compagnon est si fier qu'il en évolue presque ! ✨",
    "Un nouveau badge brille dans ta poche ! 🏅",
    "Une créature sauvage apparaît… pour te féliciter ! 🌿",
    "Même les créatures légendaires sont impressionnées ! 🌟"
  ]},
  { theme: "licornes", mots: ["licorne", "arc-en-ciel", "fee=", "paillette"], phrases: [
    "Une licorne vient de dessiner un arc-en-ciel rien que pour toi ! 🌈",
    "Paillettes partout : c'est la fête au royaume ! ✨",
    "Ta corne magique brille de mille feux ! 🦄",
    "Les nuages rebondissent de joie, comme des guimauves ! ☁️",
    "Même les fées font la ola avec leurs ailes ! 🧚",
    "Tu viens de gagner un galop sur un arc-en-ciel ! 🌈"
  ]},
  { theme: "animaux", mots: ["animaux", "animal", "chat=", "chien=", "cheval", "lapin", "ferme=", "zoo"], phrases: [
    "Le chat ronronne si fort que le canapé tremble ! 🐱",
    "Ouaf ouaf ! Traduction : tu assures ! 🐶",
    "La girafe te fait un bisou… de tout là-haut ! 🦒",
    "Le lapin saute de joie, trois fois de suite ! 🐰",
    "Même la tortue a couru pour venir te féliciter ! 🐢",
    "Le perroquet répète partout : « Bravo ! Bravo ! » 🦜",
    "Le hérisson a sorti ses piquants de fête ! 🦔"
  ]},
  { theme: "mangas", mots: ["manga", "anime", "ninja", "samoura"], phrases: [
    "Fin de l'épisode : victoire totale ! 📚",
    "Ton aura brille tellement qu'il faut des lunettes de soleil ! 😎",
    "Nouvelle technique apprise : ton maître pleure de joie ! 😭✨",
    "Le grand méchant transpire : il a peur de toi ! 💦",
    "Ton niveau monte : la saison 2 s'annonce épique ! ⚡",
    "Gros plan sur ton sourire de héros ! 🎬"
  ]},
  { theme: "kpop", mots: ["k-pop", "kpop", "chant=", "chanteu", "concert", "musique"], phrases: [
    "Les bâtons lumineux s'allument dans tout le stade ! 🎤",
    "Ton fan-club vient de tripler ! 💜",
    "Première place du classement : c'est toi ! 🥇",
    "Les fans crient : « Encore ! Encore ! » 🎶",
    "Cœur avec les doigts, rien que pour toi ! 🫰",
    "Chorégraphie parfaite, pas un pas de travers ! 💃"
  ]},
  { theme: "danse", mots: ["danse", "ballet", "danseu"], phrases: [
    "Le public se lève : standing ovation ! 👏",
    "Même le miroir du studio est fier de toi ! 🪞",
    "Pirouette réussie, épreuve terminée ! 💃",
    "La musique monte le son rien que pour toi ! 🎶",
    "Tes chaussons font des claquettes de joie ! 🩰",
    "Petit saut pour toi, grand bravo pour toi aussi ! ✨"
  ]}
];
window.PHRASES_GENERALES = [
  "Waouh ! Même ta trousse est fière de toi ! ✏️",
  "Tes neurones font la fête, et tout le monde est invité ! 🎉",
  "Tu n'as rien lâché : bravo ! 🌟",
  "Ton cahier fait une danse de la joie ! 📓",
  "Une épreuve de plus dans ta collection de victoires ! 🏅",
  "Clap clap clap ! Ça, c'était du sérieux ! 👏"
];

/* Phrases gentilles 💛 : elles valorisent l'effort et la stratégie (en alternance avec les drôles). */
window.PHRASES_GENTILLES = [
  "Tu n'as pas lâché, même quand c'était dur : ça, c'est un vrai pouvoir !",
  "Tu as pris ton temps pour bien faire. C'est comme ça qu'on devient fort !",
  "Ton cerveau a travaillé dur : il a bien gagné une petite pause.",
  "Tu as utilisé ta technique secrète : bravo, c'est la bonne méthode !",
  "Chaque essai te fait grandir, même ceux qui ne marchent pas du premier coup.",
  "Tu as tenu jusqu'au bout de l'épreuve. Quelle fierté !",
  "Tu as cherché, tu as réfléchi, tu as avancé : bravo pour tes efforts !",
  "Tu progresses un peu plus à chaque épreuve. Continue comme ça !",
  "Quelle belle concentration ! Ça demande beaucoup de courage.",
  "Une épreuve de plus de terminée : ton travail compte, et il se voit !"
];
