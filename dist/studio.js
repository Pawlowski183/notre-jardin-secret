const h = React.createElement;
const {useEffect, useRef, useState} = React;
const coupleOnly = document.documentElement.dataset.entry === 'couple';

const directions = [
  {id: 'atlas', label: 'Atlas'},
  {id: 'carnet', label: 'Carnet'},
  {id: 'chronologie', label: 'Chronologie'}
];
const coupleTabs = [
  {id: 'journal', label: 'Journal', icon: 'BookOpen'},
  {id: 'albums', label: 'Photos', icon: 'Images'},
  {id: 'escapades', label: 'Escapades', icon: 'MapPin'},
  {id: 'globe', label: 'Globe', icon: 'Compass'},
  {id: 'envies', label: 'Envies', icon: 'Heart'}
];

const couplePages = {
  journal: {
    title: 'Entre nous', intro: 'Les histoires, les photos et les moments qu’on garde à deux.',
    action: 'Ajouter un souvenir', formTitle: 'Nouveau souvenir', titleLabel: 'Titre (facultatif)', noteLabel: 'Quelques mots (facultatif)',
    confirmation: 'Souvenir ajouté.'
  },
  albums: {
    title: 'Nos photos', intro: 'Les images que l’on garde à deux.',
    action: 'Ajouter des photos', formTitle: 'Nouvelles photos', titleLabel: 'Titre (facultatif)', noteLabel: 'Un mot avec les photos (facultatif)',
    confirmation: 'Photos ajoutées.'
  },
  escapades: {
    title: 'Nos escapades', intro: 'Un week-end, une nuit ou un voyage qui n’appartient qu’à vous.',
    action: 'Ajouter une escapade', formTitle: 'Nouvelle escapade', titleLabel: 'Nom de l’escapade', noteLabel: 'Votre récit (facultatif)',
    confirmation: 'Escapade ajoutée.'
  },
  envies: {
    title: 'Nos envies', action: 'Ajouter une envie', formTitle: 'Nouvelle envie', titleLabel: 'Votre idée',
    confirmation: 'Envie ajoutée.'
  },
  calendrier: {title: 'Notre calendrier'},
  compte: {title: 'Notre espace à deux'},
  globe: {title: 'Notre globe', intro: 'Vos escapades, pays par pays.'}
};

function familyTabs(variant) {
  const map = {id: 'carte', label: 'Globe', icon: 'Compass'};
  if (variant === 'atlas') return [map, {id: 'voyages', label: 'Voyages', icon: 'Images'}];
  return [
    {id: 'voyages', label: variant === 'carnet' ? 'Albums' : 'Chronologie', icon: variant === 'carnet' ? 'Images' : 'List'},
    map
  ];
}

function readRoute() {
  const [id, role, view] = location.hash.slice(1).split('/');
  const variant = directions.some(direction => direction.id === id) ? id : 'carnet';
  const audience = !coupleOnly && role === 'famille' ? 'famille' : 'couple';
  if (audience === 'couple') {
    return {variant, audience, section: Object.hasOwn(couplePages, view) ? view : 'journal'};
  }
  const tabs = familyTabs(variant);
  return {variant, audience, section: tabs.some(tab => tab.id === view) ? view : tabs[0].id};
}

function route(variant, audience, section) {
  return '#' + [variant, audience, section].filter(Boolean).join('/');
}

function Icon({name, size = 20}) {
  const nodes = iconPaths[name];
  return h('svg', {
    className: 'icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false
  }, nodes.map(([tag, attrs], index) => h(tag, {...attrs, key: index})));
}

function Image({item, className = '', lazy = false}) {
  if (item.file) return h(LocalPhoto, {file: item.file, className, alt: item.alt, lazy});
  return h('img', {
    className: 'photo ' + className, src: item.url || './assets/' + item.image + '.' + (item.extension || 'webp'), alt: item.alt,
    loading: lazy ? 'lazy' : undefined, decoding: 'async'
  });
}

function LocalPhoto({file, className, alt, lazy}) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setFailed(false);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  if (!url || failed) return h('span', {className: 'photo photo-placeholder ' + className, role: 'img',
    'aria-label': failed ? 'Aperçu de la photo indisponible' : alt}, h(Icon, {name: 'Images'}));
  return h('img', {className: 'photo ' + className, src: url, alt,
    loading: lazy ? 'lazy' : undefined, decoding: 'async', onError: () => setFailed(true)});
}

function coverOf(item) {
  if (item.photos?.length) return item.photos[0];
  return item.files?.length ? {file: item.files[0], alt: 'Photo de ' + item.title} : item.image ? item : null;
}

function photosOf(item) {
  return item.photos || item.files?.map((file, index) => ({file, alt: 'Photo ' + (index + 1)})) || (item.image ? [item] : []);
}

function dateLabel(date) {
  const value = date ? new Date(date + 'T12:00:00') : new Date();
  return new Intl.DateTimeFormat('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}).format(value);
}

function Button({children, onClick, icon, variant = 'primary', type = 'button', disabled}) {
  return h('button', {className: 'button button--' + variant, type, onClick, disabled},
    icon && h(Icon, {name: icon, size: 18}), children);
}

function Comparison({variant, audience, section}) {
  return h('aside', {className: 'comparison', 'aria-label': 'Comparateur des maquettes'},
    h('div', {className: 'comparison-inner'},
      h('div', {className: 'comparison-mobile'},
        h('select', {
          className: 'comparison-select', value: variant, 'aria-label': 'Proposition de maquette',
          onChange: event => {location.hash = route(event.target.value, audience);}
        }, directions.map(item => h('option', {key: item.id, value: item.id}, item.label))),
        h(AudienceSwitch, {variant, audience, compact: true})),
      h('div', {className: 'comparison-desktop'},
        h('span', {className: 'comparison-title'}, 'Maquettes'),
        h(ComparisonControls, {variant, audience, section}))));
}

function ComparisonControls({variant, audience, section}) {
  return h(React.Fragment, null,
    h('nav', {className: 'comparison-switch', 'aria-label': 'Proposition'},
      directions.map(item => h('a', {
        key: item.id, href: route(item.id, audience), 'aria-current': variant === item.id ? 'page' : undefined
      }, item.label))),
    h(AudienceSwitch, {variant, audience}),
    h('a', {
      className: 'comparison-open', href: '?seul=1' + route(variant, audience, section),
      target: '_blank', rel: 'noopener', 'aria-label': 'Ouvrir cette vue seule dans un nouvel onglet'
    }, h(Icon, {name: 'ExternalLink', size: 17}), h('span', null, 'Vue seule')));
}

function AudienceSwitch({variant, audience, compact = false}) {
  return h('nav', {className: 'comparison-switch comparison-switch--audience', 'aria-label': 'Vue de la maquette'},
    [['famille','Famille','Users'], ['couple','Couple','LockKeyhole']].map(([id,label,icon]) => h('a', {
      key: id, href: route(variant, id), 'aria-current': audience === id ? 'page' : undefined
    }, !compact && h(Icon, {name: icon, size: 16}), label)));
}

function ProductHeader({audience, variant, section, onLock}) {
  const couple = audience === 'couple';
  const tabs = couple ? coupleTabs : familyTabs(variant);
  return h('header', {className: 'product-header'},
    h('div', {className: 'product-bar wrap'},
      h('a', {className: 'brand', href: route(variant, audience)},
        h('span', {className: 'brand-icon'}, h(Icon, {name: couple ? 'Heart' : 'Compass', size: 19})),
        h('span', null, couple ? 'Notre jardin secret' : 'Notre carte')),
      h('nav', {className: 'product-nav', 'aria-label': couple ? 'Espace couple' : 'Albums de famille'},
        h('div', {className: 'product-nav-inner'},
          tabs.map(tab => h('a', {
            key: tab.id, href: route(variant, audience, tab.id), 'aria-current': section === tab.id ? 'page' : undefined
          }, h(Icon, {name: tab.icon, size: 18}), h('span', null, tab.label))))),
      couple && h('button', {type: 'button', className: 'lock', 'aria-label': 'Masquer le carnet', onClick: onLock},
        h(Icon, {name: 'LockKeyhole', size: 17}), h('span', null, 'Masquer'))));
}

function Credits({images, withMap = false}) {
  return h('footer', {className: 'credits wrap'},
    h('details', null,
      h('summary', null, 'Crédits photos', withMap ? ' et carte' : ''),
      h('ul', null, [...new Set(images)].map(image => {
        const credit = photoCredits[image];
        if (credit.label) return h('li', {key: image}, credit.label);
        return h('li', {key: image},
          h('a', {href: credit.page, target: '_blank', rel: 'noreferrer'}, credit.creator), ' — ',
          h('a', {href: credit.licenceUrl, target: '_blank', rel: 'noreferrer'}, credit.licence));
      }), withMap && h('li', null, h('a', {href: 'https://www.naturalearthdata.com/downloads/110m-cultural-vectors/',
        target: '_blank', rel: 'noreferrer'}, 'Fond cartographique Natural Earth')))));
}

function Detail({item, onClose, family = false, onVoice, onEdit, onDelete}) {
  const dialog = useRef(null);
  const titleId = React.useId();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const node = dialog.current;
    const opener = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  const photos = photosOf(item);

  async function remove() {
    setDeleting(true);
    setError('');
    try { await onDelete(item.id); }
    catch (failure) { setError(failure.message); setDeleting(false); }
  }

  return h('dialog', {
    ref: dialog, className: 'detail-dialog', 'aria-labelledby': titleId,
    onCancel: event => {event.preventDefault(); onClose();},
    onClick: event => {if (event.target === event.currentTarget) onClose();}
  }, h('article', {className: 'detail-inner'},
    h('div', {className: 'detail-head'},
      h('p', {className: 'meta'}, family ? item.country : item.kind === 'escapades' ? 'Escapade à deux' : 'Entre nous'),
      h('button', {type: 'button', className: 'icon-button', onClick: onClose, 'aria-label': 'Fermer'},
        h(Icon, {name: 'X'}))),
    h('h2', {id: titleId}, item.title),
    h('p', {className: 'meta'}, [item.location, item.date].filter(Boolean).join(' / ')),
    photos.length > 1 || item.files?.length || item.photos?.length
      ? h('ul', {className: 'detail-photos', 'aria-label': 'Photos du souvenir'},
        photos.map((photo, index) => h('li', {key: photo.id ?? index}, h(Image, {item: photo, className: 'detail-image'}))))
      : item.image && h(Image, {item, className: 'detail-image'}),
    editing
      ? h(EntryForm, {section: item.kind, editItem: item, onCancel: () => setEditing(false), onSave: async draft => {
        await onEdit(item.id, draft);
        setEditing(false);
      }})
      : h(React.Fragment, null,
        item.body && h('p', {className: 'detail-body'}, item.body),
        onEdit && item.mine && h(Button, {variant: 'text', icon: 'BookOpen', onClick: () => setEditing(true)}, 'Compléter le souvenir'),
        onVoice && h(VoicePanel, {item, onSave: onVoice}),
        !family && photos.length > 0 && h(FamilyExport, {item}),
        onDelete && item.mine && (confirmDelete
          ? h('div', {className: 'carnet-delete'},
            h('p', null, 'Supprimer ce souvenir et ses photos du carnet à deux ?'),
            h('div', {className: 'form-actions'},
              h(Button, {variant: 'secondary', disabled: deleting, onClick: () => setConfirmDelete(false)}, 'Annuler'),
              h(Button, {variant: 'secondary', disabled: deleting, onClick: remove}, deleting ? 'Suppression…' : 'Supprimer définitivement')),
            error && h('p', {className: 'form-error', role: 'alert'}, error))
          : h(Button, {variant: 'text', onClick: () => setConfirmDelete(true)}, 'Supprimer le souvenir')))));
}

function TripLink({item, onOpen}) {
  return h('button', {className: 'trip-link', type: 'button', onClick: () => onOpen(item)},
    h(Image, {item, lazy: true, className: 'trip-link-photo'}),
    h('span', {className: 'trip-link-copy'},
      h('span', {className: 'meta'}, item.date),
      h('strong', null, item.name),
      h('span', {className: 'trip-country'}, item.country)),
    h(Icon, {name: 'ChevronRight', size: 18}));
}

function Family({variant, section, onOpen}) {
  const latest = voyages[0];
  let content;
  if (section === 'carte') {
    content = h(GlobeView, {onOpen});
  } else if (variant === 'carnet') {
    content = h(React.Fragment, null,
      h('div', {className: 'section-intro'},
        h('h1', {id: 'album-title'}, 'Nos carnets de voyage'),
        h('p', null, 'Quelques photos à feuilleter en famille.')),
      h('section', {className: 'album-shelf', 'aria-labelledby': 'album-title'},
        h('button', {className: 'album-cover', type: 'button', onClick: () => onOpen(latest)},
          h(Image, {item: latest, className: 'album-cover-photo'}),
          h('span', {className: 'album-cover-label'},
            h('span', null, h('strong', null, latest.title), h('span', {className: 'meta'}, latest.country + ' / ' + latest.date)),
            h(Icon, {name: 'ChevronRight', size: 20}))),
        h('div', {className: 'album-spine'},
          voyages.slice(1).map(item => h(TripLink, {key: item.id, item, onOpen})))));
  } else if (variant === 'chronologie') {
    const years = [...new Set(voyages.map(voyage => voyage.year))];
    content = h(React.Fragment, null,
      h('div', {className: 'section-intro'},
        h('h1', null, 'Voyage après voyage'),
        h('p', null, 'Les carnets de famille, du plus récent au plus ancien.')),
      h('div', {className: 'timeline-layout'},
        h('div', {className: 'years'}, years.map(year => h('section', {className: 'year', key: year},
          h('h2', null, year),
          h('div', {className: 'year-trips'}, voyages.filter(item => item.year === year).map(item =>
            h(TripLink, {key: item.id, item, onOpen})))))),
        h('div', {className: 'timeline-cover'},
          h(Image, {item: latest, className: 'timeline-cover-photo'}),
          h('span', {className: 'meta'}, latest.country + ' / ' + latest.date),
          h('h2', null, latest.title))));
  } else {
    content = h(React.Fragment, null,
      h('div', {className: 'section-intro'}, h('h1', null, 'Les carnets de voyage')),
      h('div', {className: 'trip-grid'}, voyages.map(item => h(TripLink, {key: item.id, item, onOpen}))));
  }
  return h(React.Fragment, null,
    h('main', {id: 'contenu', className: 'product-main wrap', tabIndex: -1}, content),
    h(Credits, {images: voyages.map(voyage => voyage.image), withMap: section === 'carte'}));
}

function JournalRow({item, onOpen}) {
  const photo = coverOf(item);
  return h('button', {className: 'journal-row', type: 'button', onClick: () => onOpen(item)},
    photo
      ? h(Image, {item: photo, className: 'journal-thumb', lazy: true})
      : h('span', {className: 'journal-thumb journal-thumb--note'}, h(Icon, {name: 'BookOpen'})),
    h('span', {className: 'journal-row-copy'},
      h('strong', null, item.title), h('span', {className: 'meta'}, [item.location, item.date].filter(Boolean).join(' / '))),
    h(Icon, {name: 'ChevronRight', size: 18}));
}

function Wishlist({wishes, onToggle, compact = false}) {
  return h('ul', {className: 'wishlist'},
    wishes.slice(0, compact ? 3 : wishes.length).map(wish => h('li', {key: wish.id},
      h('label', {className: 'wish'},
        h('input', {type: 'checkbox', checked: wish.done, onChange: () => onToggle(wish.id)}),
        h('span', null, wish.title)))));
}

function EntryForm({section, onCancel, onSave, editItem}) {
  const page = couplePages[section];
  const photosFirst = section === 'albums';
  const isWish = section === 'envies';
  const isTrip = section === 'escapades';
  const hasPhotos = !isWish && !editItem;
  const [title, setTitle] = useState(editItem?.title || '');
  const [note, setNote] = useState(editItem?.body || '');
  const [location, setLocation] = useState(editItem?.location || '');
  const [countryCode, setCountryCode] = useState(editItem?.countryCode || '');
  const [date, setDate] = useState('');
  const [files, setFiles] = useState([]);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const titleField = useRef(null);
  const filesField = useRef(null);
  const draftId = useRef(null);
  useEffect(() => {
    (photosFirst && !editItem ? filesField : titleField).current?.focus();
  }, [photosFirst, editItem?.id]);

  function addFiles(event) {
    const selected = Array.from(event.target.files);
    if (!selected.length) return;
    event.target.value = '';
    const images = [...files, ...selected];
    const size = images.reduce((total, file) => total + file.size, 0);
    if (images.length > 6 || size > 24 * 1024 ** 2 || images.some(file => file.size > 8 * 1024 ** 2)) {
      setError({field: 'photos', text: 'Ajoutez jusqu’à 6 photos, 8 Mo chacune et 24 Mo au total.'});
      return;
    }
    setFiles(images);
    setError(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const value = title.trim();
    const body = note.trim();
    if (photosFirst && !editItem && !files.length) {
      setError({field: 'photos', text: 'Choisissez au moins une photo.'});
      filesField.current.focus();
      return;
    }
    if (!value && (isWish || isTrip || editItem || (!body && !files.length))) {
      setError({field: 'title', text: isWish ? 'Écrivez une envie.' : 'Ajoutez un titre, quelques mots ou une photo.'});
      titleField.current.focus();
      return;
    }
    draftId.current ??= crypto.randomUUID();
    setPending(true);
    setError(null);
    try {
      await onSave({id: draftId.current,
      title: value || (files.length > 1 ? 'Photos à deux' : files.length ? 'Photo à deux' : 'Souvenir à deux'),
        body, location: location.trim(), countryCode, date: date ? dateLabel(date) : editItem?.date ?? (isTrip ? '' : dateLabel()), files});
    } catch (failure) {
      setError({field: 'submit', text: failure.message});
    } finally {
      setPending(false);
    }
  }

  const uploadField = hasPhotos && h('div', {className: 'entry-upload'},
    h('span', {className: 'entry-label'}, photosFirst ? 'Photos' : 'Photos (facultatif)'),
    h('div', {className: 'carnet-photo-controls'},
      h('input', {
        id: 'entry-files', className: 'entry-native-file', ref: filesField, type: 'file', accept: 'image/*,.heic,.heif', multiple: true, onChange: addFiles,
        'aria-invalid': error?.field === 'photos' || undefined, 'aria-describedby': error?.field === 'photos' ? 'entry-error' : undefined
      }),
      h('label', {htmlFor: 'entry-files', className: 'button button--secondary entry-photo-picker'},
        h(Icon, {name: 'Images', size: 18}), files.length ? 'Ajouter des photos' : 'Choisir les photos'),
      h('input', {id: 'entry-camera', className: 'entry-native-file', type: 'file', accept: 'image/*', capture: 'environment', onChange: addFiles}),
      h('label', {htmlFor: 'entry-camera', className: 'button button--secondary entry-photo-picker'}, 'Prendre une photo')),
    error?.field === 'photos' && h('p', {id: 'entry-error', role: 'alert', className: 'form-error'}, error.text),
    files.length > 0 && h('ul', {className: 'entry-previews', 'aria-label': 'Photos sélectionnées'},
      files.map((file, index) => h('li', {key: file.name + ':' + file.lastModified + ':' + index},
        h(Image, {item: {file, alt: 'Photo sélectionnée ' + (index + 1)}, className: 'entry-photo'}),
        h('button', {
          type: 'button', className: 'icon-button entry-photo-remove', 'aria-label': 'Retirer la photo ' + (index + 1),
          onClick: () => setFiles(current => current.filter((_, position) => position !== index))
        }, h(Icon, {name: 'X', size: 18}))))));

  const formTitle = editItem ? 'Compléter le souvenir' : page.formTitle;
  const placeFields = !isWish && h('div', {className: 'entry-trip-fields'},
    h('div', {className: 'entry-country'}, h('label', {htmlFor: 'entry-country'}, 'Pays ou territoire (facultatif)'),
      h('select', {id: 'entry-country', value: countryCode, onChange: event => setCountryCode(event.target.value)},
        h('option', {value: ''}, 'Choisir pour l’ajouter au globe'), globeDestinations.map(country =>
          h('option', {key: country.code, value: country.code}, country.name)))),
    h('div', null, h('label', {htmlFor: 'entry-location'}, 'Lieu (facultatif)'),
      h('input', {id: 'entry-location', value: location, maxLength: 100, onChange: event => setLocation(event.target.value)})),
    h('div', null, h('label', {htmlFor: 'entry-date'}, 'Date (facultative)'),
      h('input', {id: 'entry-date', type: 'date', value: date, onChange: event => setDate(event.target.value)})));

  return h('form', {className: 'entry-form' + (editItem ? ' carnet-edit' : ''), onSubmit: submit, 'aria-label': formTitle},
    h('h2', null, formTitle),
    (photosFirst || section === 'journal') && uploadField,
    h('label', {htmlFor: 'entry-title'}, editItem ? 'Titre' : page.titleLabel),
    h('input', {
      id: 'entry-title', ref: titleField, value: title, onChange: event => {setTitle(event.target.value); if (error?.field === 'title') setError(null);},
      maxLength: 100, 'aria-invalid': error?.field === 'title' || undefined, 'aria-describedby': error?.field === 'title' ? 'entry-error' : undefined
    }),
    error?.field === 'title' && h('p', {id: 'entry-error', role: 'alert', className: 'form-error'}, error.text),
    page.noteLabel && h(React.Fragment, null,
      h('label', {htmlFor: 'entry-note'}, page.noteLabel),
      h('textarea', {id: 'entry-note', rows: 4, maxLength: 1200, value: note, onChange: event => setNote(event.target.value)})),
    (isTrip || editItem) ? placeFields : placeFields && h('details', {className: 'carnet-place'}, h('summary', null, 'Ajouter un lieu ou une date'), placeFields),
    isTrip && uploadField,
    error?.field === 'submit' && h('p', {role: 'alert', className: 'form-error'}, error.text),
    h('div', {className: 'form-actions'},
      h(Button, {variant: 'secondary', disabled: pending, onClick: onCancel}, 'Annuler'),
      h(Button, {type: 'submit', icon: 'Check', disabled: pending}, pending ? 'Enregistrement…' : 'Enregistrer')));
}

function CouplePhotoGrid({items, onOpen}) {
  return h('div', {className: 'private-albums'}, items.map(item =>
    h('button', {key: item.id, type: 'button', className: 'private-album', onClick: () => onOpen(item)},
      h(Image, {item: coverOf(item), className: 'private-album-photo', lazy: true}),
      h('span', {className: 'private-album-caption'},
        h('span', null,
          h('strong', null, item.title),
          h('span', {className: 'meta'}, photosOf(item).length > 1 ? photosOf(item).length + ' photos' : item.date)),
        h(Icon, {name: 'ChevronRight', size: 18})))));
}

function Couple({variant, section, notes, wishes, onAdd, onToggle, onOpen, member, mutate}) {
  const [form, setForm] = useState(false);
  const [message, setMessage] = useState('');
  const addControl = useRef(null);
  const examples = !member;
  const journal = examples ? [...notes, ...journalExemple] : notes;
  const current = examples ? journalExemple[0] : journal.find(item => coverOf(item));
  const page = couplePages[section];
  const escapades = [...notes.filter(item => item.kind === 'escapades' || item.countryCode), ...(examples ? escapadesExemple : [])];
  function closeForm() {
    setForm(false);
    requestAnimationFrame(() => {
      const control = addControl.current;
      if (control?.getAttribute('aria-expanded') === 'false') control.focus();
    });
  }
  async function save(draft) {
    await onAdd(section, draft);
    closeForm();
    setMessage(page.confirmation);
  }

  let content;
  if (section === 'globe') {
    content = h(GlobeView, {escapades, onOpen, onAdd: route(variant, 'couple', 'escapades')});
  } else if (section === 'compte') {
    content = member && h(CarnetPartner, {member, mutate});
  } else if (section === 'envies') {
    content = member ? h(CarnetWishes, {wishes,
      onAdd: draft => mutate('/wishes', draft),
      onToggle: (id, done) => mutate('/wishes/' + encodeURIComponent(id) + '/toggle', {done}),
      onDelete: id => mutate('/wishes/' + encodeURIComponent(id) + '/delete')
    }) : h(Wishlist, {wishes, onToggle});
  } else if (section === 'calendrier') {
    content = h('ul', {className: 'appointments'}, rendezVous.map(item => h('li', {key: item.title},
      h('span', {className: 'appointment-date'}, h('strong', null, item.day), h('span', null, item.month)),
      h('div', null, h('strong', null, item.title), h('p', {className: 'meta'}, item.time)))));
  } else if (section === 'albums') {
    const albums = journal.filter(item => coverOf(item));
    content = albums.length ? h(CouplePhotoGrid, {items: albums, onOpen}) : h('p', {className: 'meta'}, 'Les photos que vous ajoutez à vos souvenirs apparaîtront ici.');
  } else if (section === 'escapades') {
    content = escapades.length ? h('div', {className: 'escapades-list'},
      escapades.map(item => h(JournalRow, {key: item.id, item, onOpen}))) : h('p', {className: 'meta'}, 'Ajoutez une escapade pour la retrouver ici. Choisissez un pays pour la voir sur le globe.');
  } else if (variant === 'chronologie') {
    content = h('div', {className: 'couple-board'},
      journal.length > 0 && h('section', {className: 'journal-list', 'aria-labelledby': 'recent-title'},
        h('h2', {id: 'recent-title'}, 'Nos derniers souvenirs'),
        journal.map(item => h(JournalRow, {key: item.id, item, onOpen}))),
      h('section', {className: 'wish-panel', 'aria-labelledby': 'wishlist-title'},
        h('h2', {id: 'wishlist-title'}, 'À faire ensemble'),
        h(Wishlist, {wishes: member ? wishes.filter(wish => wish.mine && wish.visibility !== 'match') : wishes, onToggle, compact: true}),
        h('a', {href: route(variant, 'couple', 'envies'), className: 'text-link'}, 'Toutes nos envies', h(Icon, {name: 'ChevronRight', size: 16}))));
  } else if (journal.length) {
    content = h(React.Fragment, null,
      current && h('section', {className: 'memory-lead', 'aria-labelledby': 'memory-title'},
        h(Image, {item: coverOf(current), className: 'memory-photo'}),
        h('div', {className: 'memory-copy'},
          h('p', {className: 'meta'}, current.date),
          h('h2', {id: 'memory-title'}, current.title),
          h('p', null, current.body),
          h(Button, {variant: 'text', onClick: () => onOpen(current), icon: 'BookOpen'}, 'Relire ce souvenir'))),
      journal.some(item => item !== current) && h('section', {className: 'journal-list', 'aria-labelledby': 'recent-title'},
        h('h2', {id: 'recent-title'}, 'Dans le journal'),
        journal.filter(item => item !== current).map(item => h(JournalRow, {key: item.id, item, onOpen}))));
  } else {
    content = h('p', {className: 'meta'}, 'Une photo ou quelques mots suffisent pour garder votre premier souvenir.');
  }
  return h(React.Fragment, null,
    h('main', {id: 'contenu', className: 'product-main wrap', tabIndex: -1},
      section !== 'compte' && h('div', {className: 'section-intro section-intro--couple'},
        h('div', null, h('h1', null, page.title),
          page.intro && h('p', null, page.intro)),
        page.action && !(member && section === 'envies') && h('button', {
          ref: addControl, className: 'button button--primary add-button', type: 'button',
          'aria-expanded': form, onClick: () => {setMessage(''); setForm(!form);}
        }, h(Icon, {name: 'Plus', size: 20}), page.action)),
      form && h(EntryForm, {section, onCancel: closeForm, onSave: save}),
      h('p', {className: 'confirmation', role: 'status'}, message),
      content,
      section === 'journal' && h('a', {className: 'text-link couple-calendar', href: route(variant, 'couple', 'calendrier')},
        h(Icon, {name: 'CalendarDays', size: 18}), 'Notre calendrier')),
    (examples || section === 'globe') && h(Credits, {images: examples ? [...journalExemple, ...escapadesExemple].map(entry => entry.image).filter(Boolean) : [], withMap: section === 'globe'}));
}

function Studio() {
  const [current, setCurrent] = useState(readRoute);
  const [standalone] = useState(() => coupleOnly || new URLSearchParams(location.search).get('seul') === '1');
  const [demoNotes, setDemoNotes] = useState([]);
  const [demoWishes, setDemoWishes] = useState(enviesExemple);
  const [detail, setDetail] = useState(null);
  const [locked, setLocked] = useState(() => {
    try { return sessionStorage.getItem('jardin.screen') === 'hidden'; }
    catch { return false; }
  });
  const {variant, audience, section} = current;
  const couple = audience === 'couple';
  const isLocked = couple && locked;
  const carnet = useCarnet(!isLocked);
  const member = carnet.data?.member;
  const notes = member ? carnet.data.memories : demoNotes;
  const wishes = member ? carnet.data.wishes : demoWishes;
  const token = coupleOnly && invitationToken();
  const activeDetail = member && detail ? notes.find(item => item.id === detail.id) : detail;

  useEffect(() => {
    document.title = isLocked ? 'Accès privé' : 'Notre jardin secret';
  }, [isLocked]);

  useEffect(() => {
    function updateRoute() {
      setCurrent(readRoute());
      setDetail(null);
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', updateRoute);
    return () => window.removeEventListener('hashchange', updateRoute);
  }, []);

  function add(section, draft) {
    if (member) {
      const upload = new FormData();
      for (const field of ['id', 'title', 'body', 'location', 'countryCode', 'date']) upload.append(field, draft[field]);
      upload.append('kind', section);
      for (const file of draft.files) upload.append('photos', file);
      return carnet.mutate('/memories', upload);
    }
    if (section === 'envies') {
      setDemoWishes(previous => [{id: draft.id, title: draft.title, done: false}, ...previous]);
      return;
    }
    setDemoNotes(previous => [{kind: section, ...draft}, ...previous]);
  }
  function toggleWish(id) {
    if (member) return carnet.mutate('/wishes/' + encodeURIComponent(id) + '/toggle');
    setDemoWishes(previous => previous.map(wish => wish.id === id ? {...wish, done: !wish.done} : wish));
  }
  function editMemory(id, {title, body, location, countryCode, date}) {
    return carnet.mutate('/memories/' + encodeURIComponent(id) + '/edit', {title, body, location, countryCode, date});
  }
  async function deleteMemory(id) {
    await carnet.mutate('/memories/' + encodeURIComponent(id) + '/delete');
    setDetail(null);
  }

  function setScreenHidden(hidden) {
    setLocked(hidden);
    setDetail(null);
    try {
      if (hidden) sessionStorage.setItem('jardin.screen', 'hidden');
      else sessionStorage.removeItem('jardin.screen');
    } catch { /* The screen can still be hidden in this page. */ }
  }

  return h(React.Fragment, null,
    h('a', {className: 'skip-link', href: '#contenu', onClick: event => {
      event.preventDefault();
      const main = document.getElementById('contenu');
      main?.focus();
      main?.scrollIntoView();
    }}, 'Aller au contenu'),
    !standalone && !isLocked && h(Comparison, current),
    h('div', {className: 'product', 'data-theme': variant, 'data-audience': audience, 'data-couple-app': coupleOnly || undefined,
      'data-screen-hidden': isLocked || undefined},
      isLocked
        ? h('main', {id: 'contenu', className: 'wrap lock-screen', tabIndex: -1, 'aria-labelledby': 'private-screen-title'},
          h('div', {className: 'lock-screen-actions'},
            h('span', {className: 'lock-emblem'}, h(Icon, {name: 'LockKeyhole', size: 18})),
            h('h1', {id: 'private-screen-title'}, 'Accès privé'),
            h(Button, {variant: 'secondary', onClick: () => setScreenHidden(false)}, 'Ouvrir'),
            coupleOnly && h('a', {className: 'lock-signout', href: '/signout-with-chatgpt?return_to=%2F', target: '_top'}, 'Se déconnecter')))
        : h(React.Fragment, null,
          h(ProductHeader, {audience, variant, section, onLock: () => setScreenHidden(true)}),
          coupleOnly && carnet.problem && h('div', {className: 'wrap carnet-sync', role: 'status'},
            h('p', null, carnet.problem), h(Button, {variant: 'text', onClick: () => carnet.refresh()}, 'Réessayer')),
          coupleOnly && !carnet.data
            ? h('main', {id: 'contenu', className: 'wrap product-main', tabIndex: -1},
              !carnet.problem && h('p', {role: 'status'}, 'Ouverture du carnet…'))
            : token
              ? h('main', {id: 'contenu', className: 'wrap product-main', tabIndex: -1},
                h(CarnetSetup, {key: token, token, mutate: carnet.mutate, onJoined: () => {location.replace(route(variant, 'couple', 'journal'));}}))
              : h(React.Fragment, null,
                coupleOnly && (member ? h('div', {className: 'wrap carnet-menu'},
                  h('a', {className: 'text-link', href: route(variant, 'couple', 'compte')},
                    h(Icon, {name: 'Users', size: 17}), member.partnerJoined ? 'Notre espace à deux' : 'Inviter mon partenaire'))
                  : h('div', {className: 'wrap carnet-menu'},
                    h(CarnetSetup, {mutate: carnet.mutate}),
                    h('p', {className: 'app-demo'}, 'Aperçu du carnet. Les ajouts ici sont temporaires.'))),
                couple
                  ? h(Couple, {key: section + Boolean(member), variant, section, notes, wishes, onAdd: add, onToggle: toggleWish,
                    onOpen: setDetail, member, mutate: carnet.mutate})
                  : h(Family, {variant, section, onOpen: setDetail}),
                activeDetail && h(Detail, {key: activeDetail.id, item: activeDetail, family: !couple, onClose: () => setDetail(null),
                  onVoice: member && (draft => carnet.mutate('/voices', draft)), onEdit: member && editMemory, onDelete: member && deleteMemory})))));
}

ReactDOM.createRoot(document.getElementById('maquettes')).render(h(Studio));
