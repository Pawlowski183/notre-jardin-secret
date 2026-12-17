const h = React.createElement;
const {useState, useMemo, useRef, useEffect, useLayoutEffect} = React;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const regionNames = new Intl.DisplayNames('fr', {type: 'region', fallback: 'none'});
const normalizeText = value => String(value ?? '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr').trim();

function localDay(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function countryName(code) {
  return code ? regionNames.of(new Intl.Locale('und-' + code).region) : '';
}

const countries = topojson.feature(worldTopology, worldTopology.objects.countries).features;
const destinationByCode = new Map(countries.filter(country => country.id).map(country => [
  country.id, {code: country.id, name: countryName(country.id), point: d3.geoCentroid(country)}
]));
for (const [code, longitude, latitude] of globeSmallDestinations) {
  if (!destinationByCode.has(code)) {
    destinationByCode.set(code, {code, name: countryName(code), point: [longitude, latitude]});
  }
}
const destinations = [...destinationByCode.values()].filter(item => item.name)
  .sort((a, b) => a.name.localeCompare(b.name, 'fr'));

const exampleMemories = [
  {
    id: 'paris', place: 'Paris', code: '250', point: [2.35, 48.86], date: '2026-11-22',
    title: 'Un dimanche sur les quais', photos: ['paris', 'couple8'], color: 'rouge', angle: 5,
    activities: ['balade', 'photo'], likedBy: ['alice', 'sam'],
    note: 'On voulait juste traverser le pont. On a fini par marcher jusqu’à la tour Eiffel, avec un seul parapluie pour deux.'
  },
  {
    id: 'ny', place: 'New York', code: '840', point: [-74.006, 40.713], date: '2026-10-12',
    title: 'Tout en haut de Manhattan', photos: ['newyork'], color: 'rouge', angle: -9,
    activities: ['culture', 'photo'], likedBy: ['alice'],
    note: 'On est montés juste avant que le soleil se couche. Tu as attendu que les premières fenêtres s’allument pour prendre cette photo.'
  },
  {
    id: 'grece', place: 'Santorin', code: '300', point: [25.43, 36.4], date: '2026-08-08',
    title: 'Les marches d’Oia', photos: ['santorin'], color: 'bleu',
    activities: ['balade', 'gourmand'],
    note: 'On a compté les marches à la descente. Au retour, on s’est arrêtés à mi-chemin pour une glace au citron.'
  },
  {
    id: 'couple', place: 'Annecy', code: '250', point: [6.13, 45.9], date: '2026-06-21',
    title: 'Le premier train du matin', photos: ['couple8'], color: 'miel',
    activities: ['nature', 'balade'], likedBy: ['alice', 'sam'],
    note: 'On a laissé les vélos à la gare et on est partis à pied au bord du lac. C’est le monsieur du kiosque qui nous a pris en photo.'
  },
  {
    id: 'brazil', place: 'Rio', code: '076', point: [-43.17, -22.91], date: '2026-04-04',
    title: 'Au-dessus de la baie', photos: ['rio'], color: 'bleu', angle: 8,
    activities: ['balade', 'nature'],
    note: 'Après la montée, on a partagé une mangue en regardant les bateaux passer au pied du Pain de Sucre.'
  },
  {
    id: 'maroc', place: 'Merzouga', code: '504', point: [-4.01, 31.1], date: '2026-03-16',
    title: 'Pieds nus sur les dunes', photos: ['marrakech'], color: 'miel',
    activities: ['nature'],
    note: 'Du sable dans toutes les poches et cette lumière orange pendant tout le chemin du retour.'
  },
  {
    id: 'islande', place: 'Islande', code: '352', point: [-20.3, 64.7], date: '2026-02-14',
    title: 'La nuit des aurores', photos: ['aurora'], color: 'miel', angle: -5,
    activities: ['photo', 'nature'], likedBy: ['sam'],
    note: 'On avait presque renoncé. Tu m’as tiré par la manche et une bande de lumière verte a traversé tout le ciel.'
  },
  {
    id: 'kenya', place: 'Masaï Mara', shortName: 'Kenya', code: '404', point: [35.05, -1.49], date: '2025-12-03',
    title: 'Le dernier rayon de soleil', photos: ['kenya'], color: 'rouge', angle: -7,
    activities: ['nature', 'detente'],
    note: 'On a coupé le moteur pour écouter les oiseaux. J’ai encore le petit enregistrement sur mon téléphone.'
  },
  {
    id: 'turquie', place: 'Cappadoce', code: '792', point: [34.83, 38.64], date: '2025-10-19',
    title: 'Les premiers ballons', photos: ['balloons'], color: 'rouge', angle: 9,
    activities: ['photo'],
    note: 'On a posé le réveil à quatre heures pour voir les montgolfières décoller. Sur le toit, le thé était encore brûlant.'
  },
  {
    id: 'plage', place: 'Sainte-Anne', code: '312', point: [-61.39, 16.23], date: '2025-08-21',
    title: 'Notre coin de plage', photos: ['couple1', 'plage'], color: 'miel',
    activities: ['detente', 'photo'],
    note: 'On a essayé douze fois de faire rentrer le soleil entre nos mains. Celle-ci, on la garde.'
  },
  {
    id: 'italie', place: 'Manarola', code: '380', point: [9.73, 44.11], date: '2025-05-01',
    title: 'Le train suivant', photos: ['italie'], color: 'rouge',
    activities: ['gourmand', 'balade'], likedBy: ['sam'],
    note: 'Le sentier nous a pris deux heures de plus que prévu. On a raté le train et découvert la petite trattoria du port.'
  },
  {
    id: 'asie', place: 'Tokyo', code: '392', point: [139.69, 35.68], date: '2025-03-22',
    title: 'Sous les néons', photos: ['tokyo'], color: 'bleu', angle: -8,
    activities: ['gourmand', 'culture'], likedBy: ['alice', 'sam'],
    note: 'On a suivi les lanternes au hasard jusqu’à un comptoir de six places. Le meilleur bol de ramen du voyage.'
  },
  {
    id: 'tanzanie', place: 'Zanzibar', code: '834', point: [39.2, -6.16], date: '2024-12-31',
    title: 'Minuit sur la plage', photos: ['zanzibar'], color: 'bleu',
    activities: ['detente', 'balade'],
    note: 'On a laissé nos chaussures devant le bungalow et marché jusqu’aux petites barques bleues.'
  }
];

const exampleWishes = [
  {id: 'train', title: 'Prendre un train de nuit pour Vienne', done: false},
  {id: 'film', title: 'Faire développer notre pellicule de l’été', done: false},
  {id: 'album', title: 'Regarder les aurores boréales à deux', done: true}
];

const threadPaths = [
  ['ny', 'islande', 'paris', 'turquie'],
  ['ny', 'plage', 'brazil'],
  ['maroc', 'kenya']
];

const dateFormat = new Intl.DateTimeFormat('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
function dateLabel(date) {
  return dateFormat.format(new Date(date + 'T12:00:00'));
}

function photoURL(photo, thumbnail = false) {
  if (photo.startsWith('data:image/')) return photo;
  return './assets/' + photo + (thumbnail ? '-pin' : '') + '.webp';
}

function Icon({name, size = 20}) {
  return h('svg', {className: 'icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false},
    iconPaths[name].map(([tag, attrs], index) => h(tag, {...attrs, key: index})));
}
