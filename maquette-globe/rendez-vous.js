const couple = [
  {id: 'alice', name: 'Alice'},
  {id: 'sam', name: 'Sam'}
];
const activityKinds = {
  balade: 'Balade', nature: 'Plein air', photo: 'Photo', culture: 'Culture',
  gourmand: 'Cuisine et bonnes tables', creatif: 'Créatif', detente: 'Au calme'
};
const activityHints = {
  balade: /\b(balad\w*|promen\w*|marcher|quais|velo|pieton\w*|randon\w*)\b/,
  nature: /\b(nature|parc|jardin|foret|lac|plage|montagne|aurores|randon\w*)\b/,
  photo: /\b(photo\w*|pellicule|cliche\w*|portrait\w*)\b/,
  culture: /\b(musee|expo\w*|film\w*|cinema|livre\w*|librairie|theatre)\b/,
  gourmand: /\b(cuisine|cuisiner|recette|diner|restaurant|gouter|pique[ -]nique|cafe|ramen|glace)\b/,
  creatif: /\b(dessin\w*|ecrire|peinture|poterie|atelier|collage)\b/,
  detente: /\b(detente|repos|lecture|salon|bougie\w*)\b/
};

function activityClues(text) {
  const words = normalizeText(text);
  return Object.entries(activityHints).filter(([, pattern]) => pattern.test(words)).map(([kind]) => kind);
}

function reactionsFor(memory, reactions) {
  return reactions.find(reaction => reaction.id === memory.id)?.people ?? memory.likedBy ?? [];
}

function memoryActivities(memory) {
  if (memory.activity) return [memory.activity];
  if (memory.activities?.length) return memory.activities;
  const clues = activityClues([memory.title, memory.note].join(' '));
  return clues.length ? clues : memory.photos.length ? ['photo'] : [];
}

const dateIdeas = [
  {
    id: 'balade-photo', title: 'Une balade, deux regards', themes: ['balade', 'photo'], cost: 0,
    hours: [8, 23], stops: [
      ['Explorer un nouveau quartier', 'Retrouvez-vous près d’un arrêt et faites un premier tour des rues avant de choisir vos sujets.'],
      ['Échanger des défis photo', 'Chacun choisit trois sujets pour l’autre. Essayez une couleur, un reflet et un détail qui vous rappelle votre partenaire.'],
      ['Choisir la photo du soir', 'Montrez-vous vos clichés et ajoutez votre préféré au carnet.']
    ]
  },
  {
    id: 'atelier', title: 'Deux cartes postales à la maison', themes: ['creatif', 'photo'], cost: 0,
    stops: [
      ['Choisir une photo chacun', 'Prenez deux souvenirs différents et sortez du papier ou de vieux magazines.'],
      ['Composer une carte', 'Collez, dessinez ou écrivez autour de la photo, en gardant la carte cachée jusqu’à la fin.'],
      ['S’échanger les cartes', 'Racontez le détail du souvenir que vous avez choisi de mettre en avant.']
    ]
  },
  {
    id: 'cine', title: 'Un ciné dans le salon', themes: ['culture', 'detente'], cost: 0, schedule: [0, 0.12, 0.88],
    stops: [
      ['Choisir votre séance', 'Chacun propose un court-métrage ou un film que vous avez déjà à disposition. Tirez au sort si vous hésitez.'],
      ['Lancer la projection', 'Prenez ce que vous avez pour grignoter et lancez la séance. Choisissez un format qui tient dans votre créneau.'],
      ['Faire votre critique à deux', 'Racontez votre scène préférée et mettez une idée de film de côté pour la prochaine fois.']
    ]
  },
  {
    id: 'sons', title: 'Une balade à l’oreille', themes: ['nature', 'balade'], cost: 0,
    hours: [8, 20], stops: [
      ['Se retrouver près d’un espace vert', 'Repérez un parc ou une promenade à proximité.'],
      ['Écouter à tour de rôle', 'Faites une boucle tranquille. Chacun fait remarquer trois sons à l’autre.'],
      ['Garder un petit enregistrement', 'Asseyez-vous et enregistrez trente secondes d’ambiance pour le carnet.']
    ]
  },
  {
    id: 'musique', title: 'Un rendez-vous en musique', themes: ['detente', 'creatif'], cost: 0,
    stops: [
      ['Préparer cinq chansons chacun', 'Mélangez des chansons qui vous rappellent un souvenir et des titres que l’autre ne connaît pas.'],
      ['Lancer l’écoute à tour de rôle', 'À chaque chanson, devinez pourquoi l’autre l’a choisie.'],
      ['Composer une playlist commune', 'Gardez les titres que vous avez aimés tous les deux.']
    ]
  },
  {
    id: 'gouter', title: 'Un goûter dehors', themes: ['nature', 'gourmand'], cost: 1,
    hours: [9, 20], stops: [
      ['Préparer une surprise chacun', 'Glissez une boisson et quelque chose à partager dans un sac.'],
      ['Marcher jusqu’à un endroit calme', 'Choisissez un parc, un quai ou une place où vous pouvez vous asseoir ensemble.'],
      ['Goûter et prendre une photo', 'Faites goûter votre surprise à l’autre et choisissez un lieu à explorer la prochaine fois.']
    ]
  },
  {
    id: 'livres', title: 'Deux livres et un café', themes: ['culture', 'detente'], cost: 1,
    hours: [9, 20], stops: [
      ['Faire un tour en librairie', 'Choisissez une librairie ouverte sur votre créneau et cherchez un livre l’un pour l’autre.'],
      ['Se retrouver autour d’un café', 'Montrez vos trouvailles et expliquez votre choix. Vous pouvez aussi noter les titres pour les emprunter.'],
      ['S’échanger la première phrase', 'Lisez chacun un passage qui vous plaît et gardez le titre dans vos envies.']
    ]
  },
  {
    id: 'recette', title: 'Défi recette à deux', themes: ['gourmand', 'creatif'], cost: 1,
    stops: [
      ['Choisir un ingrédient chacun', 'Prenez ce que vous avez déjà chez vous ou prévoyez les ingrédients avant le rendez-vous.'],
      ['Cuisiner une assiette à partager', 'Mélangez les deux ingrédients dans une recette que vous n’avez encore jamais faite ensemble.'],
      ['Dresser et déguster', 'Prenez une photo de l’assiette et notez ce que vous voudriez refaire.']
    ]
  },
  {
    id: 'expo', title: 'Une expo, deux coups de cœur', themes: ['culture', 'photo'], cost: 2, schedule: [0, 0.15, 0.82],
    hours: [9, 20], stops: [
      ['Choisir une exposition', 'Repérez une exposition ouverte près de votre lieu de rendez-vous et vérifiez les billets.'],
      ['Parcourir les salles à deux', 'Choisissez chacun une œuvre que vous aimeriez montrer à l’autre.'],
      ['Se raconter vos choix', 'Prenez un moment pour comparer vos deux œuvres et notez le détail qui vous est resté.']
    ]
  },
  {
    id: 'petites-assiettes', title: 'Petites assiettes à partager', themes: ['gourmand', 'balade'], cost: 2,
    hours: [11, 23], stops: [
      ['Repérer deux adresses ouvertes', 'Choisissez deux endroits accessibles à pied, dans un quartier où vous sortez peu.'],
      ['Partager une entrée au premier arrêt', 'Chacun choisit quelque chose que vous n’avez encore jamais goûté ensemble.'],
      ['Garder le dessert pour le deuxième arrêt', 'Comparez vos découvertes et notez celle que vous voudriez revoir au menu.']
    ]
  }
];

const budgetChoices = ['Gratuit', 'Petit budget', 'Budget flexible'];
const ideaCost = ['Gratuit', 'Petit budget', 'Sortie payante'];
const durationChoices = [[90, '1 h 30'], [150, '2 h 30'], [210, '3 h 30']];
const dateMinutes = time => time.split(':').reduce((total, part) => total * 60 + Number(part), 0);

function clockLabel(minutes) {
  const hour = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
  const minute = String(minutes % 60).padStart(2, '0');
  return hour + ' h ' + minute + (minutes >= 1440 ? ' le lendemain' : '');
}

function suggestDates({memories, wishes, reactions, plans, request}) {
  const taken = new Set(plans.map(plan => plan.ideaId));
  const start = dateMinutes(request.time);
  const end = start + request.duration;
  const previous = memories.map(item => ({item, themes: memoryActivities(item), liked: reactionsFor(item, reactions)}));
  const wishlist = wishes.filter(wish => !wish.done).map(wish => ({wish, themes: activityClues(wish.title)}));
  return dateIdeas.filter(idea => !taken.has(idea.id) && idea.cost <= request.budget &&
    (!idea.hours || (start >= idea.hours[0] * 60 && end <= idea.hours[1] * 60))).map(idea => {
    const matches = previous.map(row => ({...row, overlap: row.themes.filter(theme => idea.themes.includes(theme)).length}))
      .filter(row => row.overlap);
    const strengths = couple.map(person => matches.reduce((total, row) =>
      total + row.overlap * (row.liked.includes(person.id) ? 4 : 0.6) + (row.item.photos.length ? 0.4 : 0), 0));
    const shared = matches.filter(row => row.liked.length === couple.length).length;
    const wish = wishlist.find(row => row.themes.some(theme => idea.themes.includes(theme)))?.wish;
    const score = Math.min(...strengths) * 2 + shared * 3 + Math.max(...strengths) * 0.25 + (wish ? 3 : 0);
    // Choose a memory to show next to the plan, with shared reactions first.
    matches.sort((a, b) => b.liked.length - a.liked.length || b.overlap - a.overlap ||
      Number(Boolean(b.item.photos.length)) - Number(Boolean(a.item.photos.length)));
    return {idea, score, evidence: matches[0], wish};
  }).sort((a, b) => b.score - a.score);
}

function DateTimeline({stops, time, duration, schedule = [0, 0.45, 0.78]}) {
  const start = dateMinutes(time);
  const offsets = schedule.map(ratio => Math.round(duration * ratio / 5) * 5);
  return h('ol', {className: 'date-timeline'}, stops.map(([title, detail], index) =>
    h('li', {key: title},
      h('span', {className: 'date-hour'}, clockLabel(start + offsets[index])),
      h('div', null, h('strong', null, title), h('p', null, detail)))));
}

function DateEvidence({evidence, wish, onOpen}) {
  if (!evidence && !wish) {
    return h('p', {className: 'date-reason'}, 'Vous pouvez indiquer ce que chacun a aimé dans les fiches souvenirs pour affiner les prochaines idées.');
  }
  const liked = evidence && couple.filter(person => evidence.liked.includes(person.id)).map(person => person.name);
  const description = liked?.length === 2 ? 'Vous avez aimé ce souvenir tous les deux' :
    liked?.length === 1 ? liked[0] + ' a aimé ce souvenir' : 'Dans votre carnet';
  return h('div', {className: 'date-reason'},
    evidence && h('button', {className: 'date-evidence', type: 'button', onClick: () => onOpen(evidence.item)},
      evidence.item.photos.length > 0 && h('img', {src: photoURL(evidence.item.photos[0], true), alt: '', width: 52, height: 52}),
      h('span', null, h('small', null, description), h('strong', null, evidence.item.title)),
      h(Icon, {name: 'chevron-right', size: 16})),
    wish && h('p', {className: 'date-wish'}, 'Dans vos envies · ' + wish.title));
}

function SavedDates({plans, onChange, newPlanId}) {
  const newest = useRef(null);
  useEffect(() => {
    if (newPlanId) newest.current?.focus();
  }, [newPlanId]);
  if (!plans.length) return null;
  const sorted = [...plans].sort((a, b) => Number(a.done) - Number(b.done) ||
    (a.date + a.time).localeCompare(b.date + b.time));
  return h('section', {className: 'saved-dates', 'aria-label': 'Nos dates'},
    h('h2', null, 'Nos dates'),
    sorted.map(plan => h('details', {className: 'date-card saved-date', key: plan.id},
      h('summary', {ref: plan.id === newPlanId ? newest : undefined},
        h('span', null, h('strong', null, plan.title),
          h('small', null, dateLabel(plan.date) + ' · ' + clockLabel(dateMinutes(plan.time)) + ' · ' + plan.place)),
        h('span', {className: 'date-status'}, plan.done ? 'Fait' : 'À venir'),
        h(Icon, {name: 'chevron-down', size: 18})),
      h('div', {className: 'saved-date-body'},
        h(DateTimeline, {stops: plan.stops, time: plan.time, duration: plan.duration, schedule: plan.schedule}),
        h('p', {className: 'date-end'}, 'Fin vers ' + clockLabel(dateMinutes(plan.time) + plan.duration)),
        h('div', {className: 'date-actions'},
          h('button', {className: 'quiet', type: 'button', onClick: () =>
            onChange(plans.map(other => other.id === plan.id ? {...plan, done: !plan.done} : other))},
            h(Icon, {name: plan.done ? 'rotate-ccw' : 'check', size: 17}), plan.done ? 'Remettre à venir' : 'On l’a fait'),
          h('button', {className: 'quiet', type: 'button',
            onClick: () => onChange(plans.filter(other => other.id !== plan.id))}, 'Retirer de la liste'))))));
}

function DatePlanner({memories, wishes, reactions, plans, onSave, onChange, onOpen}) {
  const [request, setRequest] = useState(null);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState('');
  const [newPlanId, setNewPlanId] = useState(null);
  const resultRef = useRef(null);
  const today = localDay();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const cities = [...new Set(memories.map(item => item.place))];
  const ideas = request ? suggestDates({memories, wishes, reactions, plans, request}) : [];
  const suggestion = ideas[index] ?? ideas[0];
  useEffect(() => {
    if (request) resultRef.current?.focus();
  }, [request]);

  function propose(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const place = data.get('place').trim();
    if (!place) {
      setError('Indiquez une ville ou un quartier.');
      return;
    }
    const date = data.get('date');
    const time = data.get('time');
    if (new Date(date + 'T' + time) <= new Date()) {
      setError('Choisissez une date et une heure à venir.');
      return;
    }
    setError('');
    setIndex(0);
    setRequest({place, date, time, duration: Number(data.get('duration')), budget: Number(data.get('budget'))});
  }

  function save() {
    const {idea} = suggestion;
    const id = crypto.randomUUID();
    onSave({id, ideaId: idea.id, title: idea.title,
      stops: idea.stops, place: request.place, date: request.date, time: request.time,
      duration: request.duration, schedule: idea.schedule, done: false});
    setRequest(null);
    setIndex(0);
    setNewPlanId(id);
  }

  return h('section', {className: 'notebook planner', 'aria-labelledby': 'planner-title'},
    h('div', {className: 'notebook-inner'},
      h('a', {className: 'planner-back', href: route('envies')}, h(Icon, {name: 'arrow-left', size: 18}), 'Nos envies'),
      h('div', {className: 'book-top'}, h('h1', {id: 'planner-title'}, 'Organiser un date')),
      h('form', {className: 'date-card date-form', onSubmit: propose, onChange: () => {
        setRequest(null);
        setError('');
      }},
      h('label', {className: 'date-place'}, 'Ville ou quartier',
        h('input', {name: 'place', list: 'places-du-carnet', placeholder: 'Votre lieu de rendez-vous',
          defaultValue: cities[0], maxLength: 80, required: true}),
        h('datalist', {id: 'places-du-carnet'}, cities.map(place => h('option', {key: place, value: place})))),
      h('label', {className: 'date-day'}, 'Jour', h('input', {name: 'date', type: 'date', defaultValue: localDay(tomorrow), min: today, required: true})),
      h('label', null, 'Heure', h('input', {name: 'time', type: 'time', defaultValue: '19:00', required: true})),
      h('label', null, 'Durée', h('select', {name: 'duration', defaultValue: '150'},
        durationChoices.map(([value, name]) => h('option', {key: value, value}, name)))),
      h('label', {className: 'date-budget'}, 'Budget', h('select', {name: 'budget', defaultValue: '1'},
        budgetChoices.map((name, value) => h('option', {key: name, value}, name)))),
      error && h('p', {className: 'date-place danger', role: 'alert'}, error),
      h('button', {type: 'submit', className: 'btn btn--primary date-submit'}, h(Icon, {name: 'sparkles', size: 18}), 'Proposer un date')),
      request && h('div', {className: 'date-card date-result', tabIndex: -1, ref: resultRef},
        suggestion ? h(React.Fragment, null,
          h('div', {className: 'date-result-head', 'aria-live': 'polite'},
            h('h2', null, suggestion.idea.title),
            h('p', null, request.place + ' · ' + dateLabel(request.date) + ' · ' + ideaCost[suggestion.idea.cost])),
          h(DateEvidence, {evidence: suggestion.evidence, wish: suggestion.wish, onOpen}),
          h(DateTimeline, {stops: suggestion.idea.stops, time: request.time, duration: request.duration, schedule: suggestion.idea.schedule}),
          h('p', {className: 'date-end'}, 'Fin vers ' + clockLabel(dateMinutes(request.time) + request.duration)),
          h('div', {className: 'date-actions'},
            ideas.length > 1 && h('button', {className: 'quiet', type: 'button',
              onClick: () => setIndex(current => ((current < ideas.length ? current : 0) + 1) % ideas.length)},
              h(Icon, {name: 'shuffle', size: 16}), 'Autre idée'),
            h('button', {className: 'btn btn--primary', type: 'button', onClick: save},
              h(Icon, {name: 'calendar-days', size: 18}), 'Garder ce date'))) :
          h('p', {role: 'status'}, 'Toutes les idées pour ce créneau sont déjà dans vos dates. Essayez une autre heure ou un autre budget.')),
      h(SavedDates, {plans, onChange, newPlanId})));
}
