const voyages = [
  {
    id: 'lofoten', name: 'Lofoten', country: 'Norvège', date: 'Août 2026', year: '2026',
    image: 'lofoten', alt: 'Montagnes et fleurs au bord du Sløverfjord',
    title: 'Un été aux Lofoten',
    body: 'On a suivi la côte jusqu’au Sløverfjord. Au bord de l’eau, les montagnes se reflétaient entre les fleurs. C’est là qu’on s’est arrêtés pour le goûter.',
  },
  {
    id: 'feroe', name: 'Îles Féroé', country: 'Atlantique Nord', date: 'Octobre 2025', year: '2025',
    image: 'feroe', alt: 'Averse au-dessus du fjord de Funningsfjørður aux îles Féroé',
    title: 'Une éclaircie aux Féroé',
    body: 'On a attendu dans la voiture que la pluie s’éloigne. Un trou dans les nuages a éclairé le versant juste en face.',
  },
  {
    id: 'islande', name: 'Islande', country: 'Fjords de l’Ouest', date: 'Septembre 2025', year: '2025',
    image: 'islande', alt: 'Vallée dans les fjords de l’Ouest en Islande sous les nuages',
    title: 'Dans les fjords de l’Ouest',
    body: 'Le brouillard a fini par se lever au-dessus du fjord. On a repris la route à travers les versants couverts de mousse.',
  }
];

const journalExemple = [
  {
    id: 'soir', title: 'Un soir juste à nous', date: '22 novembre 2026', image: 'cabane', extension: 'jpg',
    alt: 'Deux tasses sur un plaid près de la fenêtre d’une cabane',
    body: 'Deux tasses, un plaid et le temps de parler.',
  },
  {
    id: 'road', title: 'Encore une photo de la route', date: '12 octobre 2025', image: 'rive',
    alt: 'Rayons de soleil sur une route au bord de l’eau à Viðareiði',
    body: 'Il pleuvait au départ. Quand le soleil est passé sous les nuages, on a fait demi-tour pour revoir la côte.',
  },
  {
    id: 'gravel', title: 'Le détour sans réseau', date: '21 septembre 2025', image: 'route',
    alt: 'Une route de gravier longe un versant en Islande',
    body: 'On a sorti la carte papier du sac et choisi la route qui avait le plus de virages. Au bout, le vent couvrait tout.',
  }
];

const escapadesExemple = [{
  id: 'weekend', title: 'Deux nuits loin du bruit', date: '19 septembre 2025', location: 'Fjords de l’Ouest',
  kind: 'escapades', countryCode: '352', image: 'route', alt: 'Route sinueuse dans les fjords de l’Ouest',
  body: 'On avait gardé le week-end pour nous. On est rentrés tard, les chaussures pleines de sable et sans avoir regardé l’heure.'
}, {
  id: 'gare', title: 'Un dimanche sans programme', date: '16 novembre 2025', location: 'Annecy',
  kind: 'escapades', countryCode: '250', body: 'On a pris le premier train du matin et on s’est promenés au bord du lac.'
}];

const enviesExemple = [
  {id: 'train', title: 'Partir un week-end en train', done: false},
  {id: 'film', title: 'Faire développer la pellicule', done: false},
  {id: 'album', title: 'Choisir les photos de l’été', done: true}
];

const rendezVous = [
  {day: '19', month: 'déc.', title: 'Feuilleter les photos de l’été', time: 'Samedi à 18 h'},
  {day: '09', month: 'janv.', title: 'Choisir notre prochain voyage', time: 'Samedi à 11 h'}
];
