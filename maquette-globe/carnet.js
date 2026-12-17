const tabs = [
  {id: 'globe', title: 'Globe', icon: 'globe'},
  {id: 'journal', title: 'Journal', icon: 'book-open'},
  {id: 'albums', title: 'Photos', icon: 'images'},
  {id: 'escapades', title: 'Escapades', icon: 'map-pin'},
  {id: 'envies', title: 'Envies', icon: 'heart'}
];
const route = id => '#carnet/couple/' + (id === 'dates' ? 'envies/date' : id);
function currentTab() {
  if (location.hash === route('dates')) return 'dates';
  const section = location.hash.split('/').pop();
  return tabs.some(tab => tab.id === section) ? section : 'globe';
}

function ToolButton({icon, label, onClick, disabled, extra = ''}) {
  return h('button', {className: 'tool ' + extra, type: 'button', title: label, 'aria-label': label,
    onClick, disabled}, h(Icon, {name: icon, size: 21}));
}

function InkHeart({className = ''}) {
  return h('svg', {className: 'ink-heart ' + className, viewBox: '0 0 52 49', 'aria-hidden': true,
    stroke: 'currentColor', strokeWidth: 3.3, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none'},
    h('path', {d: 'M26 43C21 35 3 22 4 12C5 1 19 5 24 16C30 0 47 0 47 12C47 23 32 37 25 44C23 46 21 43 20 42'}),
    h('path', {d: 'M8 18C7 8 11 6 16 10M36 9Q42 5 43 12', strokeWidth: 1.6}));
}

function People() {
  return h('span', {className: 'people', 'aria-hidden': true}, ['alice', 'sam'].map(person =>
    h('img', {key: person, height: 44, width: 44, alt: '', src: './assets/' + person + '.webp',
      'data-source': 'stand-in', 'data-subject': person})));
}

function Header({onLock, onProfile, onHome}) {
  return h('header', {className: 'app-header'},
    h('a', {className: 'skip-link', href: '#contenu', onClick: event => {
      event.preventDefault();
      document.getElementById('contenu').focus();
    }}, 'Aller au contenu'),
    h('a', {href: route('globe'), className: 'brand', onClick: onHome}, h(InkHeart), 'Notre jardin secret'),
    h('div', {className: 'personal'},
      h(ToolButton, {icon: 'lock-keyhole', label: 'Masquer le carnet', onClick: onLock}),
      h('button', {className: 'profile-link', type: 'button', onClick: onProfile, 'aria-label': 'Notre espace, Alice et Sam'},
        h(People), h('span', null, 'Alice & Sam'), h(Icon, {name: 'chevron-down', size: 17}))));
}

function Navigation({section, onChange}) {
  return h('nav', {className: 'dock', 'aria-label': 'Espace couple'}, tabs.map(tab =>
    h('a', {key: tab.id, href: route(tab.id), 'aria-current': section === tab.id ? 'page' : undefined,
      onClick: () => onChange(tab.id)},
      h(Icon, {name: tab.icon, size: 23}), h('span', null, tab.title))));
}

function FlightSketch() {
  return h('svg', {className: 'flight-sketch', viewBox: '0 0 306 140', fill: 'none',
    'aria-hidden': true, stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round'},
    h('path', {d: 'M-12 77C56 48 68 123 126 116C187 108 176 50 144 64C107 81 164 148 248 50', strokeDasharray: '6 7'}),
    h('g', {transform: 'translate(239 19) rotate(-12 33 28)', strokeWidth: 2.2},
      h('path', {d: 'M3 16L64 1L41 49L28 28L3 16ZM28 28L62 3M20 24L19 40L30 33M19 39L25 26L60 4'}),
      h('path', {d: 'M5 16L26 27M38 43L59 11M19 36L24 25', strokeWidth: 0.9})));
}

function MapIntro({memories, placing, onPlace, onCancel, onSearch}) {
  const count = new Set(memories.map(item => item.code).filter(Boolean)).size;
  if (placing) return h('div', {className: 'map-intro choose-location'},
    h('h1', null, 'Où étiez-vous ?'),
    h('p', {className: 'instruction'}, 'Touchez un endroit sur le globe ou choisissez un pays.'),
    h('div', {className: 'intro-actions'},
      h('button', {type: 'button', className: 'btn btn--primary', onClick: onSearch}, h(Icon, {name: 'search'}), 'Choisir un pays'),
      h('button', {type: 'button', className: 'quiet', onClick: onCancel}, 'Annuler')));
  return h('div', {className: 'map-intro'},
    h('h1', null, 'Notre monde', h('span', {className: 'script'}, 'à deux',
      h(InkHeart, {className: 'title-heart'}),
      h('svg', {className: 'underline', viewBox: '0 0 215 24', 'aria-hidden': true},
        h('path', {d: 'M4 17Q87 -2 206 7Q114 4 54 20', stroke: 'currentColor', fill: 'none',
          strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round'})))),
    h('div', {className: 'counts'},
      h('a', {href: route('escapades'), title: 'Voir les paliers par pays'}, h(Icon, {name: 'earth', size: 18}), count + ' pays'),
      h('span', {className: 'divider', 'aria-hidden': true}),
      h('a', {href: route('journal')}, h(Icon, {name: 'book-heart', size: 18}), memories.length + ' souvenirs')),
    h('div', {className: 'intro-actions'},
      h('button', {type: 'button', className: 'btn btn--primary', onClick: onPlace},
        h(Icon, {name: 'pin', size: 20}), 'Épingler un souvenir')));
}

function Dialog({label, children, onClose, extra = ''}) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const node = ref.current;
    const opener = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (opener?.isConnected) opener.focus({preventScroll: true});
    };
  }, []);
  return h('dialog', {className: 'sheet ' + extra, ref, 'aria-label': label,
    onCancel: event => {event.preventDefault(); onClose();},
    onClick: event => {if (event.target === event.currentTarget) onClose();}},
    h('div', {className: 'sheet-content'},
      h(ToolButton, {icon: 'x', label: 'Fermer', onClick: onClose, extra: 'close'}),
      children));
}

function Memory({item, initialPhoto, liked, onReact, onClose, onLocate, onRemove}) {
  const [index, setIndex] = useState(initialPhoto || 0);
  const [removing, setRemoving] = useState(false);
  const photo = item.photos[index];
  return h(Dialog, {label: item.title, extra: 'memory', onClose},
    photo && h('div', {className: 'print-detail'},
      h('img', {className: 'detail-photo', src: photoURL(photo), alt: item.title, width: 900, height: 740}),
      item.photos.length > 1 && h('div', {className: 'photo-switch'},
        h(ToolButton, {icon: 'chevron-left', label: 'Photo précédente', onClick: () => setIndex((index + item.photos.length - 1) % item.photos.length)}),
        h('span', {'aria-live': 'polite'}, (index + 1) + ' / ' + item.photos.length),
        h(ToolButton, {icon: 'chevron-right', label: 'Photo suivante', onClick: () => setIndex((index + 1) % item.photos.length)}))),
    h('div', {className: 'memory-text'},
      h('p', {className: 'hand-place'}, item.place),
      h('h2', null, item.title),
      h('p', {className: 'date'}, dateLabel(item.date)),
      item.note && h('p', {className: 'story'}, item.note),
      h('fieldset', {className: 'memory-reactions'},
        h('legend', null, 'Qui a aimé ce moment ?'),
        couple.map(person => h('button', {key: person.id, className: 'quiet', type: 'button',
          'aria-pressed': liked.includes(person.id), 'aria-label': person.name + ' a aimé ce souvenir',
          onClick: () => onReact(item, person.id)}, h(Icon, {name: 'heart', size: 16}), person.name))),
      h('div', {className: 'button-row'},
        h('button', {type: 'button', className: 'btn btn--primary', onClick: () => onLocate(item)},
          h(Icon, {name: 'globe'}), 'Voir sur le globe'),
        item.custom && !removing && h(ToolButton, {icon: 'trash-2', label: 'Retirer cette épingle', onClick: () => setRemoving(true)})),
      removing && h('div', {className: 'confirm'},
        h('p', null, 'Retirer ce souvenir de la maquette sur cet appareil ?'),
        h('button', {type: 'button', className: 'quiet', onClick: () => setRemoving(false)}, 'Annuler'),
        h('button', {type: 'button', className: 'quiet danger', onClick: () => onRemove(item)}, 'Retirer'))));
}

function PinForm({point, onClose, onSave}) {
  const country = useMemo(() => point && countries.find(item => d3.geoContains(item, point)), [point]);
  const [code, setCode] = useState(country?.id || '');
  const [color, setColor] = useState('rouge');
  const [image, setImage] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const today = localDay();
  async function attach(event) {
    const file = event.target.files[0];
    if (!file) return;
    setError('');
    setProcessing(true);
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      setImage(canvas.toDataURL('image/jpeg', 0.84));
    } catch {
      setError('Impossible de lire la photo. Essayez un fichier JPG ou PNG.');
    } finally {setProcessing(false);}
  }
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const destination = destinationByCode.get(code);
    const coordinates = point && (!destination || code === country?.id) ? point : destination?.point;
    const place = data.get('place').trim() || destination?.name;
    if (!coordinates) return setError('Choisissez un pays pour placer l’épingle.');
    if (!place) return setError('Donnez un nom à ce lieu pour le retrouver.');
    const title = data.get('title').trim() || 'Un souvenir à ' + place;
    onSave({id: crypto.randomUUID(), code, place, title, note: data.get('note').trim(), custom: true,
      activity: data.get('activity'), photos: image ? [image] : [], date: data.get('date'), color, angle: -5, point: coordinates});
  }
  return h(Dialog, {label: 'Épingler un souvenir', onClose, extra: 'editor'},
    h('h2', null, 'Nouvelle épingle'),
    h('form', {onSubmit: submit},
      h('label', null, 'Pays',
        h('select', {name: 'country', value: code, onChange: event => {setCode(event.target.value); setError('');}, required: !point},
          h('option', {value: ''}, point ? 'Point choisi sur le globe' : 'Choisir un pays'),
          destinations.map(item => h('option', {key: item.code, value: item.code}, item.name)))),
      h('div', {className: 'form-row'},
        h('label', null, 'Lieu', h('input', {name: 'place', maxLength: 48, placeholder: countryName(code) || 'Ville ou lieu'})),
        h('label', null, 'Date', h('input', {type: 'date', name: 'date', defaultValue: today, required: true}))),
      h('label', null, 'Titre', h('input', {name: 'title', maxLength: 90, placeholder: 'Notre premier week-end'})),
      h('label', null, 'Type d’activité',
        h('select', {name: 'activity'},
          h('option', {value: ''}, 'Facultatif'),
          Object.entries(activityKinds).map(([id, name]) => h('option', {key: id, value: id}, name)))),
      h('label', null, 'Quelques mots', h('textarea', {name: 'note', rows: 2, maxLength: 1800})),
      h('div', {className: 'upload-line'},
        h('label', {className: 'upload'},
          image ? h('img', {src: image, width: 48, height: 48, alt: 'Photo choisie'}) : h(Icon, {name: 'image-plus'}),
          processing ? 'Préparation…' : image ? 'Remplacer la photo' : 'Ajouter une photo',
          h('input', {type: 'file', accept: 'image/*', disabled: processing, onChange: attach})),
        image && h(ToolButton, {icon: 'x', label: 'Enlever la photo', onClick: () => setImage('')})),
      h('fieldset', {className: 'colors'}, h('legend', null, 'Couleur de la punaise'),
        ['rouge', 'bleu', 'miel'].map(name => h('button', {key: name, type: 'button',
          'aria-label': 'Couleur ' + name, 'aria-pressed': color === name, onClick: () => setColor(name)}, h(Tack, {color: name})))),
      h('p', {className: 'micro'}, 'Cette maquette garde vos ajouts dans ce navigateur.'),
      error && h('p', {role: 'alert', className: 'danger'}, error),
      h('button', {type: 'submit', className: 'btn btn--primary', disabled: processing}, h(Icon, {name: 'pin'}), 'Épingler le souvenir')));
}

function Profile({onClose, count}) {
  return h(Dialog, {label: 'Notre espace à deux', extra: 'profile', onClose},
    h(People), h('h2', null, 'Alice & Sam'),
    h('p', null, count + ' souvenirs dans notre carnet.'),
    h('p', {className: 'micro'}, 'Les photos et les voyages de départ sont des exemples. Vos épingles, vos réactions et vos dates restent sur cet appareil.'),
    h('details', null, h('summary', null, 'Crédits photos et carte'),
      h('p', null, 'Photos de voyage et portraits sur ', h('a', {href: 'https://unsplash.com/', target: '_blank', rel: 'noreferrer'}, 'Unsplash'), '.'),
      h('p', null, 'Carte ', h('a', {href: 'https://www.naturalearthdata.com/', target: '_blank', rel: 'noreferrer'}, 'Natural Earth'),
        ' via World Atlas. Texture de liège ', h('a', {href: 'https://ambientcg.com/view?id=Cork004', target: '_blank', rel: 'noreferrer'}, 'ambientCG'), '.'),
      h('p', null, 'Icônes Lucide. Polices Instrument Serif, Caveat et Rethink Sans.')));
}

function Wishes({wishes, onChange}) {
  function add(event) {
    event.preventDefault();
    const field = event.currentTarget.elements.idea;
    const title = field.value.trim();
    if (!title) return field.focus();
    onChange([{id: crypto.randomUUID(), title, done: false}, ...wishes]);
    event.currentTarget.reset();
  }
  return h(React.Fragment, null,
    h('form', {className: 'wish-add', onSubmit: add},
      h('input', {name: 'idea', maxLength: 140, required: true, 'aria-label': 'Nouvelle envie', placeholder: 'Une idée à deux…'}),
      h('button', {className: 'btn btn--primary', type: 'submit'}, h(Icon, {name: 'plus'}), 'Ajouter')),
    h('div', {className: 'wishes'}, wishes.map(wish => h('label', {key: wish.id},
      h('input', {type: 'checkbox', checked: wish.done, onChange: () => onChange(wishes.map(w =>
        w.id === wish.id ? {...w, done: !w.done} : w))}), h('span', null, wish.title)))));
}

function MemoryRows({entries, places, onOpen, onLocate}) {
  return h('div', {className: 'book-rows'},
    entries.length === 0 && h('p', {role: 'status'}, 'Aucun souvenir pour cette recherche.'),
    entries.map(item => {
      const location = [...new Set([item.place, countryName(item.code)].filter(Boolean))].join(', ');
      return h('div', {className: 'book-row', key: item.id},
        h('button', {type: 'button', className: 'row-main', onClick: () => onOpen(item)},
          item.photos.length ? h('img', {src: photoURL(item.photos[0], true), width: 70, height: 62, alt: ''}) :
            h('span', {className: 'blank-print'}, h(Tack, {color: item.color})),
          h('span', null, h('strong', null, places ? location : item.title),
            h('small', null, (places ? '' : item.place + ' · ') + dateLabel(item.date))),
          !places && h(Icon, {name: 'chevron-right'})),
        places && h(ToolButton, {icon: 'locate-fixed', label: 'Centrer le globe sur ' + item.place, onClick: () => onLocate(item)}));
    }));
}

function Notebook({section, memories, onOpen, onLocate, wishes, onWishes, onAdd}) {
  const [query, setQuery] = useState('');
  const [byCountry, setByCountry] = useState(true);
  const title = {journal: 'Notre journal', albums: 'Nos photos', escapades: 'Nos escapades', envies: 'Nos envies'}[section];
  const places = section === 'escapades';
  const needle = normalizeText(query);
  const entries = memories.filter(memory => !needle ||
    normalizeText([memory.place, countryName(memory.code), memory.title].join(' ')).includes(needle));
  const photos = new Map();
  if (section === 'albums') {
    for (const item of entries) item.photos.forEach((photo, index) => {
      if (!photos.has(photo)) photos.set(photo, {item, index});
    });
  }
  return h('section', {className: 'notebook', 'aria-label': title},
    h('div', {className: 'notebook-inner'},
      h('div', {className: 'book-top'}, h('h1', null, title),
        section !== 'envies' && h('button', {type: 'button', className: 'btn btn--primary', onClick: onAdd},
          h(Icon, {name: 'pin', size: 19}), 'Épingler')),
      places && h(React.Fragment, null,
        h('div', {className: 'place-views', role: 'group', 'aria-label': 'Affichage des escapades'},
          h('button', {type: 'button', 'aria-pressed': byCountry, onClick: () => setByCountry(true)}, 'Paliers par pays'),
          h('button', {type: 'button', 'aria-pressed': !byCountry, onClick: () => setByCountry(false)}, 'Tous les lieux')),
        h('label', {className: 'find-place'}, h(Icon, {name: 'search'}),
          h('input', {type: 'search', 'aria-label': 'Rechercher une escapade', placeholder: 'Rechercher une ville, un pays…',
            value: query, onChange: event => setQuery(event.target.value)}))),
      section === 'envies' ? h(React.Fragment, null,
        h('a', {className: 'planner-entry', href: route('dates')},
          h('span', {className: 'planner-entry-icon'}, h(Icon, {name: 'calendar-days', size: 23})),
          h('span', null, h('strong', null, 'Organiser un date'),
            h('small', null, 'Un programme inspiré de vos souvenirs et de vos envies.')),
          h(Icon, {name: 'chevron-right', size: 19})),
        h(Wishes, {wishes, onChange: onWishes})) :
      section === 'albums' ? h('div', {className: 'photo-grid'}, [...photos.entries()].map(([photo, {item, index}]) =>
        h('button', {className: 'album-print', type: 'button', key: item.id + index, onClick: () => onOpen(item, index),
          'aria-label': 'Photo à ' + item.place + ', ' + dateLabel(item.date)},
          h('span', {className: 'album-photo'},
            h('img', {src: photoURL(photo), width: 340, height: 300, loading: 'lazy', alt: ''})),
          h('span', {className: 'album-place'}, item.shortName || item.place),
          h(Tack, {color: item.color})))) :
      places && byCountry ? h(CountryProgress, {memories, entries, query, onOpen, onLocate}) :
      h(MemoryRows, {entries, places, onOpen, onLocate})));
}

function loadLocal(key, fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem('jardin-liege-' + key));
    return Array.isArray(saved) ? saved : fallback;
  } catch {return fallback;}
}

function Garden() {
  const [section, setSection] = useState(currentTab);
  const [saved, setSaved] = useState(() => loadLocal('pins', []));
  const [wishes, setWishes] = useState(() => loadLocal('envies', exampleWishes));
  const [plans, setPlans] = useState(() => loadLocal('dates', []));
  const [reactions, setReactions] = useState(() => loadLocal('reactions', []));
  const [modal, setModal] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [showPins, setShowPins] = useState(true);
  const [hidden, setHidden] = useState(() => {
    try {return sessionStorage.getItem('jardin-liege-hidden') === '1';} catch {return false;}
  });
  const [target, setTarget] = useState(null);
  const [message, setMessage] = useState('');
  const timeout = useRef(0);
  const lastRandom = useRef('');
  const memories = useMemo(() => [...saved, ...exampleMemories].sort((a, b) => b.date.localeCompare(a.date)), [saved]);
  const pins = useMemo(() => [...saved, ...exampleMemories], [saved]);
  const onGlobe = section === 'globe';

  function notify(text) {
    clearTimeout(timeout.current);
    setMessage(text);
    timeout.current = setTimeout(() => setMessage(''), 3500);
  }
  function changePage(id) {
    setSection(id);
    setPlacing(false);
    setModal(null);
    setMessage('');
  }
  function toGlobe() {
    changePage('globe');
    if (location.hash !== route('globe')) history.pushState(null, '', route('globe'));
  }
  useEffect(() => {
    const read = () => changePage(currentTab());
    window.addEventListener('hashchange', read);
    return () => {
      window.removeEventListener('hashchange', read);
      clearTimeout(timeout.current);
    };
  }, []);
  useEffect(() => {
    const title = section === 'dates' ? 'Organiser un date' : tabs.find(tab => tab.id === section).title;
    document.title = hidden ? 'Accès privé' : 'Notre jardin secret · ' + title;
  }, [hidden, section]);
  useEffect(() => {
    function closePicker(event) {
      if (event.key === 'Escape' && !modal) setPlacing(false);
    }
    window.addEventListener('keydown', closePicker);
    return () => window.removeEventListener('keydown', closePicker);
  }, [modal]);
  function lock(value) {
    setHidden(value);
    setModal(null);
    setPlacing(false);
    try {sessionStorage.setItem('jardin-liege-hidden', value ? '1' : '0');} catch { /* This session only. */ }
  }
  function storeLocal(key, rows, setRows) {
    setRows(rows);
    try {
      localStorage.setItem('jardin-liege-' + key, JSON.stringify(rows));
      return true;
    } catch {
      notify('Stockage indisponible. Modification temporaire dans cet onglet.');
      return false;
    }
  }
  function startPin() {
    toGlobe();
    setPlacing(true);
  }
  function locate(item) {
    toGlobe();
    setShowPins(true);
    setTarget({point: item.point, id: item.id});
  }
  function openMemory(item, index = 0) {
    lastRandom.current = item.id;
    setModal({kind: 'memory', item, index});
  }
  function surprise() {
    const choices = memories.filter(item => item.id !== lastRandom.current);
    openMemory(choices[Math.floor(Math.random() * choices.length)]);
  }
  function save(item) {
    const updated = [item, ...saved];
    const before = item.code && countryProgress(memories).find(group => group.code === item.code)?.places;
    const after = item.code && countryProgress([item, ...memories]).find(group => group.code === item.code);
    locate(item);
    if (storeLocal('pins', updated, setSaved)) {
      const reached = after && after.places > (before ?? 0) && countryMilestones.includes(after.places);
      notify(reached ? after.name + ' · Palier ' + after.places + ' atteint !' : 'Souvenir épinglé à ' + item.place);
    }
  }
  function remove(item) {
    setModal(null);
    if (storeLocal('pins', saved.filter(entry => entry.id !== item.id), setSaved)) notify('Épingle retirée');
  }
  function react(item, person) {
    const liked = reactionsFor(item, reactions);
    const people = liked.includes(person) ? liked.filter(id => id !== person) : [...liked, person];
    storeLocal('reactions', [...reactions.filter(row => row.id !== item.id), {id: item.id, people}], setReactions);
  }
  function saveDate(plan) {
    if (plans.some(other => other.ideaId === plan.ideaId)) return;
    if (storeLocal('dates', [...plans, plan], setPlans)) notify('Date gardé dans vos envies');
  }
  function home() {
    changePage('globe');
    setTarget({});
    setShowPins(true);
  }
  if (hidden) return h('main', {className: 'private-screen'},
    h('div', {className: 'private-note'},
      h(Icon, {name: 'lock-keyhole', size: 30}),
      h('h1', null, 'Accès privé'),
      h('button', {type: 'button', className: 'btn btn--primary', onClick: () => lock(false)}, 'Ouvrir')));
  const close = () => setModal(null);
  return h(React.Fragment, null,
    h(Header, {onLock: () => lock(true), onProfile: () => setModal({kind: 'profile'}), onHome: home}),
    h('main', {id: 'contenu', tabIndex: -1},
      onGlobe ? h('section', {className: 'hero globe-home', 'data-enter': '', 'aria-label': 'Globe des souvenirs'},
        h(FlightSketch),
        h(Globe, {memories: pins, target, placing, onLocation: point => setModal({kind: 'editor', point}),
          onOpen: openMemory, onMoved: () => setTarget(null), showPins, onTogglePins: () => setShowPins(!showPins)}),
        h(MapIntro, {memories, placing, onPlace: startPin, onCancel: () => setPlacing(false),
          onSearch: () => setModal({kind: 'editor'})}),
        !placing && h('button', {type: 'button', className: 'surprise', onClick: surprise, 'aria-label': 'Un souvenir au hasard'},
          h(Icon, {name: 'shuffle', size: 19}), h('span', null, 'Souvenir au hasard'))) :
        section === 'dates' ? h(DatePlanner, {memories, wishes, reactions, plans, onSave: saveDate,
          onChange: next => storeLocal('dates', next, setPlans), onOpen: openMemory}) :
        h(Notebook, {key: section, section, memories, onOpen: openMemory, onLocate: locate, wishes,
          onWishes: next => storeLocal('envies', next, setWishes), onAdd: startPin})),
    h(Navigation, {section: section === 'dates' ? 'envies' : section, onChange: id => id === 'globe' ? home() : changePage(id)}),
    message && h('div', {role: 'status', className: 'toast'}, message),
    modal?.kind === 'profile' && h(Profile, {onClose: close, count: memories.length}),
    modal?.kind === 'memory' && h(Memory, {item: modal.item, initialPhoto: modal.index, liked: reactionsFor(modal.item, reactions),
      onReact: react, onClose: close, onLocate: locate, onRemove: remove}),
    modal?.kind === 'editor' && h(PinForm, {point: modal.point, onSave: save, onClose: close}));
}

ReactDOM.createRoot(document.getElementById('maquette')).render(h(Garden));
