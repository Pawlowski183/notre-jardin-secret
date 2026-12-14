function VoicePanel({item, onSave}) {
  const myVoice = item.voices?.find(voice => voice.mine);
  const theirVoice = item.voices?.find(voice => !voice.mine);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState('');
  const [revealTogether, setRevealTogether] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [fieldError, setFieldError] = useState(false);
  const field = useRef(null);
  const editButton = useRef(null);
  const headingId = React.useId();
  const fieldId = React.useId();
  const errorId = React.useId();

  function openEditor() {
    setBody(myVoice?.body || '');
    setRevealTogether(Boolean(item.revealTogether));
    setError('');
    setMessage('');
    setFieldError(false);
    setEditing(true);
    requestAnimationFrame(() => field.current?.focus());
  }

  function closeEditor() {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  async function submit(event) {
    event.preventDefault();
    const text = body.trim();
    if (!text) {
      setError('Écrivez votre version du souvenir.');
      setFieldError(true);
      field.current?.focus();
      return;
    }

    setBusy(true);
    setError('');
    setFieldError(false);
    try {
      await onSave({memoryId: item.id, body: text, ...(item.mine ? {revealTogether} : {})});
      setMessage('Votre version a été enregistrée.');
      closeEditor();
    } catch (failure) {
      setError(failure.message || 'Impossible d’enregistrer votre version.');
    } finally {
      setBusy(false);
    }
  }

  function voice(label, text) {
    return h('div', {className: 'carnet-voice'},
      h('h4', null, label),
      h('p', {className: 'detail-body'}, text));
  }

  return h('section', {className: 'carnet-extra carnet-voices', 'aria-labelledby': headingId},
    h('h3', {id: headingId}, 'Deux voix, un souvenir'),
    item.revealTogether && h('p', {className: 'meta'},
      'La version de l’autre se dévoile quand vous avez tous les deux écrit.'),
    (myVoice || theirVoice) && h('div', {className: 'carnet-voice-list'},
      myVoice && voice('Votre version', myVoice.body),
      theirVoice && (!item.revealTogether || myVoice) && voice('Sa version', theirVoice.body)),
    item.partnerVoicePending && !myVoice && h('p', {className: 'meta'},
      'Votre partenaire a déjà écrit sa version.'),
    item.revealTogether && myVoice && !theirVoice && h('p', {className: 'meta'},
      'En attente de la version de votre partenaire.'),
    message && h('p', {role: 'status', className: 'meta'}, message),
    editing ? h('form', {className: 'carnet-extra-form', onSubmit: submit},
      h('label', {htmlFor: fieldId}, 'Votre version'),
      h('textarea', {ref: field, id: fieldId, value: body, rows: 4, maxLength: 1200,
        disabled: busy, 'aria-invalid': fieldError || undefined,
        'aria-describedby': fieldError ? errorId : undefined,
        onChange: event => {setBody(event.target.value); setError(''); setFieldError(false);}}),
      item.mine && h('label', {className: 'carnet-check'},
        h('input', {type: 'checkbox', checked: revealTogether, disabled: busy,
          onChange: event => setRevealTogether(event.target.checked)}),
        'Dévoiler les versions après que chacun a écrit'),
      error && h('p', {id: errorId, role: 'alert', className: 'form-error'}, error),
      h('div', {className: 'carnet-actions'},
        h('button', {className: 'button button--secondary', type: 'button', disabled: busy, onClick: closeEditor}, 'Annuler'),
        h('button', {className: 'button button--primary', type: 'submit', disabled: busy},
          busy ? 'Enregistrement…' : 'Enregistrer ma version')))
      : h('button', {ref: editButton, type: 'button', className: 'button button--text', onClick: openEditor},
        h(Icon, {name: 'BookOpen', size: 18}), myVoice ? 'Modifier ma version' : 'Écrire ma version'));
}

const carnetMatchOptions = [
  {id: 'week-end-train', label: 'Partir un week-end en train'},
  {id: 'soir-sans-ecran', label: 'Passer une soirée sans écran'},
  {id: 'balade-au-lever', label: 'Voir le soleil se lever en balade'},
  {id: 'atelier-cuisine', label: 'Prendre un cours de cuisine à deux'},
  {id: 'nuit-cabane', label: 'Dormir une nuit dans une cabane'},
  {id: 'album-imprime', label: 'Imprimer un album de nos voyages'}
];

function CarnetWishes({wishes, onAdd, onToggle, onDelete}) {
  const [showForm, setShowForm] = useState(false);
  const [visibility, setVisibility] = useState('private');
  const [title, setTitle] = useState('');
  const [option, setOption] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingWish, setPendingWish] = useState(null);
  const [fieldError, setFieldError] = useState('');
  const [listError, setListError] = useState('');
  const [message, setMessage] = useState('');
  const field = useRef(null);
  const addButton = useRef(null);
  const requestId = useRef(null);
  const formId = React.useId();
  const fieldId = React.useId();
  const errorId = React.useId();
  const catalogAvailable = carnetMatchOptions.filter(choice =>
    !wishes.some(wish => wish.mine && wish.option === choice.id));
  const privateWishes = wishes.filter(wish => wish.mine && wish.visibility === 'private');
  const sharedWishes = wishes.filter(wish => wish.visibility === 'shared');
  const matches = wishes.filter(wish => wish.mine && wish.visibility === 'match' && wish.matched);
  const secretChoices = wishes.filter(wish => wish.mine && wish.visibility === 'match' && !wish.matched);

  function openForm() {
    setVisibility('private');
    setTitle('');
    setOption('');
    setFieldError('');
    setMessage('');
    setShowForm(true);
    requestAnimationFrame(() => field.current?.focus());
  }

  function closeForm() {
    requestId.current = null;
    setShowForm(false);
    requestAnimationFrame(() => addButton.current?.focus());
  }

  async function submit(event) {
    event.preventDefault();
    const choice = catalogAvailable.find(candidate => candidate.id === option);
    const wishTitle = visibility === 'match' ? choice?.label : title.trim();
    if (!wishTitle) {
      setFieldError(visibility === 'match' ? 'Choisissez une idée dans la liste.' : 'Écrivez votre envie.');
      field.current?.focus();
      return;
    }

    setSaving(true);
    setFieldError('');
    try {
      requestId.current ||= crypto.randomUUID();
      await onAdd({id: requestId.current, title: wishTitle, visibility, ...(choice && visibility === 'match' ? {option} : {})});
      setMessage(visibility === 'shared' ? 'Envie proposée.' : 'Envie enregistrée.');
      closeForm();
    } catch (failure) {
      setFieldError(failure.message || 'Impossible d’enregistrer cette envie.');
    } finally {
      setSaving(false);
    }
  }

  async function changeWish(wish, operation) {
    setPendingWish(wish.id);
    setListError('');
    setMessage('');
    try {
      if (operation === 'toggle') await onToggle(wish.id, !wish.done);
      else {
        await onDelete(wish.id);
        setMessage('Envie retirée.');
      }
    } catch (failure) {
      setListError(failure.message || 'Impossible de modifier cette envie.');
    } finally {
      setPendingWish(null);
    }
  }

  function group(label, entries) {
    if (!entries.length) return null;
    return h('section', {className: 'carnet-wish-group', 'aria-label': label},
      h('h2', null, label),
      h('ul', {className: 'carnet-wish-list'}, entries.map(wish => {
        const canComplete = wish.mine && wish.visibility !== 'match';
        const source = wish.visibility === 'shared'
          ? wish.mine ? 'Proposée à votre partenaire' : 'Proposée par votre partenaire'
          : '';
        return h('li', {className: 'carnet-wish', key: wish.id},
          h('div', {className: 'carnet-wish-copy'},
            canComplete ? h('label', {className: 'carnet-check'},
              h('input', {type: 'checkbox', checked: wish.done, disabled: pendingWish !== null,
                onChange: () => changeWish(wish, 'toggle')}),
              h('span', null, wish.title)) : h('p', null, wish.title),
            source && h('p', {className: 'meta'}, source),
            wish.done && !canComplete && h('p', {className: 'meta'}, 'Faite')),
          wish.mine && h('button', {type: 'button', className: 'button button--text carnet-remove',
            disabled: pendingWish !== null, 'aria-label': 'Retirer « ' + wish.title + ' »',
            onClick: () => changeWish(wish, 'delete')}, 'Retirer'));
      })));
  }

  const modes = [
    {id: 'private', label: 'Pour moi', details: 'Cette envie reste dans votre compte.'},
    {id: 'shared', label: 'À proposer', details: 'Votre partenaire verra l’envie.'},
    {id: 'match', label: 'Choix secret', details: 'L’idée s’affiche pour vous deux si chacun la choisit.'}
  ];

  return h('div', {className: 'carnet-extra carnet-wishes'},
    h('button', {ref: addButton, className: 'button button--primary', type: 'button', disabled: saving,
      'aria-expanded': showForm, 'aria-controls': showForm ? formId : undefined, onClick: showForm ? closeForm : openForm},
      h(Icon, {name: 'Plus', size: 18}), 'Ajouter une envie'),
    showForm && h('form', {id: formId, className: 'carnet-extra-form carnet-extra-surface',
      'aria-label': 'Nouvelle envie', onSubmit: submit},
      h('fieldset', {className: 'carnet-wish-modes', disabled: saving},
        h('legend', null, 'Qui pourra voir cette envie ?'),
        modes.map(mode => h('label', {className: 'carnet-wish-mode', key: mode.id},
          h('input', {type: 'radio', name: formId, value: mode.id, checked: visibility === mode.id,
            onChange: () => {setVisibility(mode.id); setFieldError('');}}),
          h('span', null, h('strong', null, mode.label), h('span', {className: 'meta'}, mode.details))))),
      h('label', {htmlFor: fieldId}, visibility === 'match' ? 'Idée du catalogue' : 'Votre envie'),
      visibility === 'match'
        ? h('select', {ref: field, id: fieldId, value: option, disabled: saving,
          'aria-describedby': fieldError ? errorId : undefined,
          onChange: event => {setOption(event.target.value); setFieldError('');}},
          h('option', {value: ''}, catalogAvailable.length ? 'Choisir une idée' : 'Toutes les idées sont déjà choisies'),
          catalogAvailable.map(choice => h('option', {key: choice.id, value: choice.id}, choice.label)))
        : h('input', {ref: field, id: fieldId, value: title, maxLength: 100, disabled: saving,
          'aria-describedby': fieldError ? errorId : undefined,
          onChange: event => {setTitle(event.target.value); setFieldError('');}}),
      fieldError && h('p', {id: errorId, role: 'alert', className: 'form-error'}, fieldError),
      h('div', {className: 'carnet-actions'},
        h('button', {className: 'button button--secondary', type: 'button', disabled: saving, onClick: closeForm}, 'Annuler'),
        h('button', {className: 'button button--primary', type: 'submit',
          disabled: saving || (visibility === 'match' && !catalogAvailable.length)},
          saving ? 'Enregistrement…' : 'Enregistrer'))),
    message && h('p', {role: 'status', className: 'meta'}, message),
    listError && h('p', {role: 'alert', className: 'form-error'}, listError),
    group('Nos envies communes', matches),
    group('Envies proposées', sharedWishes),
    group('Mes envies privées', privateWishes),
    group('Mes choix secrets', secretChoices));
}

function familyPhotoSource(url) {
  try {
    const source = new URL(url, location.href);
    return source.origin === location.origin && ['https:', 'http:'].includes(source.protocol) ? source.href : '';
  } catch {
    return '';
  }
}

async function familyPhotoAsJpeg(url, signal) {
  const response = await fetch(url, {credentials: 'same-origin', signal, cache: 'no-store', redirect: 'error'});
  const file = await response.blob();
  if (!response.ok || !file.type.startsWith('image/')) throw new Error('Une photo ne peut pas être ouverte.');

  const source = URL.createObjectURL(file);
  const image = document.createElement('img');
  const canvas = document.createElement('canvas');
  try {
    image.src = source;
    await image.decode();
    if (signal.aborted) throw signal.reason;
    const scale = Math.min(1, 2560 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Une photo ne peut pas être convertie.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', 0.9);
    if (!data.startsWith('data:image/jpeg;base64,')) throw new Error('Une photo ne peut pas être convertie.');
    return data;
  } finally {
    URL.revokeObjectURL(source);
    canvas.width = 0;
    canvas.height = 0;
  }
}

function familyAlbumDocument(title, caption, photos) {
  function escapeText(text) {
    return text.replace(/[&<>"']/g, character =>
      ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
  }

  const images = photos.map((photo, index) =>
    '<figure><img src="' + photo + '" alt="Photo ' + (index + 1) + '"></figure>').join('');

  return '<!doctype html><html lang="fr"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'">' +
    '<title>' + escapeText(title) + '</title><style>' +
    'body{margin:0;background:#f8f2ed;color:#3b3033;font:1rem/1.65 system-ui,sans-serif}' +
    'main{width:min(920px,100% - 36px);margin:clamp(28px,6vw,72px) auto}' +
    'h1{font:400 clamp(2.2rem,7vw,4.6rem)/1.07 Georgia,serif;letter-spacing:-.05em;margin:0;overflow-wrap:anywhere}' +
    '.caption{white-space:pre-wrap;overflow-wrap:anywhere;margin:16px 0 0;max-width:65ch}' +
    '.photos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:16px;margin-top:28px;align-items:start}' +
    'figure{margin:0}img{display:block;width:100%;height:auto;border-radius:12px}' +
    '</style></head><body><main><h1>' + escapeText(title) + '</h1>' +
    (caption ? '<p class="caption">' + escapeText(caption) + '</p>' : '') +
    '<div class="photos">' + images + '</div></main></body></html>';
}

function FamilyExport({item}) {
  const [stage, setStage] = useState('closed');
  const [selection, setSelection] = useState([]);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [download, setDownload] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const controller = useRef(null);
  const titleField = useRef(null);
  const previewHeading = useRef(null);
  const firstOption = useRef(null);
  const toggleButton = useRef(null);
  const prepareButton = useRef(null);
  const downloadLink = useRef(null);
  const focusDownload = useRef(false);
  const selectionId = React.useId();
  const titleId = React.useId();
  const captionId = React.useId();
  const previewId = React.useId();
  const photos = (item.photos || []).map(photo => ({...photo, src: familyPhotoSource(photo.url)}))
    .filter(photo => photo.src);
  const approved = photos.filter(photo => selection.includes(photo.id));

  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (download && focusDownload.current) downloadLink.current?.focus();
    return () => {
      if (download) URL.revokeObjectURL(download);
    };
  }, [download]);

  function reset() {
    controller.current?.abort();
    setBusy(false);
    setSelection([]);
    setTitle('');
    setCaption('');
    setDownload(null);
    setError('');
    setStage('closed');
    requestAnimationFrame(() => toggleButton.current?.focus());
  }

  function choose(photoId) {
    setSelection(previous => previous.includes(photoId)
      ? previous.filter(id => id !== photoId) : [...previous, photoId]);
    setError('');
  }

  function review(event) {
    event.preventDefault();
    if (!approved.length) {
      setError('Choisissez au moins une photo.');
      firstOption.current?.focus();
      return;
    }
    if (!title.trim()) {
      setError('Donnez un titre à l’album famille.');
      titleField.current?.focus();
      return;
    }
    setError('');
    setStage('review');
    requestAnimationFrame(() => previewHeading.current?.focus());
  }

  async function prepareDownload() {
    const operation = new AbortController();
    controller.current = operation;
    setBusy(true);
    setError('');
    try {
      const encodedPhotos = [];
      for (const [index, photo] of approved.entries()) {
        try {
          encodedPhotos.push(await familyPhotoAsJpeg(photo.src, operation.signal));
        } catch {
          throw new Error('La photo ' + (index + 1) + ' n’a pas pu être préparée.');
        }
      }
      if (operation.signal.aborted) return;
      const documentContent = familyAlbumDocument(title.trim(), caption.trim(), encodedPhotos);
      focusDownload.current = document.activeElement === prepareButton.current;
      setDownload(URL.createObjectURL(new Blob([documentContent], {type: 'text/html;charset=utf-8'})));
    } catch (failure) {
      if (!operation.signal.aborted) setError(failure.message || 'Impossible de préparer l’album.');
    } finally {
      if (!operation.signal.aborted) setBusy(false);
    }
  }

  if (!photos.length) return null;

  return h('section', {className: 'carnet-extra carnet-export', 'aria-label': 'Album famille'},
    h('button', {ref: toggleButton, type: 'button', className: 'button button--text', 'aria-expanded': stage !== 'closed',
      onClick: () => {
        if (stage === 'closed') {
          setStage('select');
          requestAnimationFrame(() => firstOption.current?.focus());
        } else reset();
      }},
      h(Icon, {name: 'Images', size: 18}), stage === 'closed' ? 'Préparer un album famille' : 'Fermer l’album famille'),
    stage === 'select' && h('form', {className: 'carnet-extra-form', onSubmit: review, 'aria-label': 'Sélection pour l’album famille'},
      h('p', {className: 'meta'}, 'Le fichier contient votre titre, votre légende et les photos que vous choisissez ici.'),
      h('fieldset', {className: 'carnet-export-choices', 'aria-describedby': selectionId},
        h('legend', null, 'Photos de l’album'),
        h('p', {id: selectionId, className: 'meta', role: 'status'},
          approved.length + (approved.length === 1 ? ' photo sélectionnée' : ' photos sélectionnées')),
        h('div', {className: 'carnet-export-grid'}, photos.map((photo, index) => h('label', {className: 'carnet-export-choice', key: photo.id},
          h('img', {src: photo.src, alt: '', loading: 'lazy', decoding: 'async'}),
          h('span', {className: 'carnet-check'},
            h('input', {ref: index === 0 ? firstOption : undefined, type: 'checkbox', checked: selection.includes(photo.id),
              onChange: () => choose(photo.id)}),
            'Photo ' + (index + 1)))))),
      h('label', {htmlFor: titleId}, 'Titre de l’album'),
      h('input', {ref: titleField, id: titleId, value: title, maxLength: 100, onChange: event => {setTitle(event.target.value); setError('');}}),
      h('label', {htmlFor: captionId}, 'Légende pour la famille (facultative)'),
      h('textarea', {id: captionId, value: caption, rows: 3, maxLength: 1200, onChange: event => setCaption(event.target.value)}),
      error && h('p', {className: 'form-error', role: 'alert'}, error),
      h('div', {className: 'carnet-actions'}, h(Button, {type: 'submit', icon: 'ChevronRight'}, 'Vérifier l’album'))),
    stage === 'review' && h('section', {className: 'carnet-extra-form carnet-export-preview', 'aria-labelledby': previewId},
      h('h3', {id: previewId, ref: previewHeading, tabIndex: -1}, title.trim()),
      caption.trim() && h('p', {className: 'detail-body'}, caption.trim()),
      h('div', {className: 'carnet-export-grid'}, approved.map((photo, index) =>
        h('img', {key: photo.id, src: photo.src, alt: 'Photo sélectionnée ' + (index + 1), decoding: 'async'}))),
      h('p', {className: 'meta'}, 'Les photos du fichier sont des copies JPEG sans les métadonnées d’origine.'),
      error && h('p', {className: 'form-error', role: 'alert'}, error),
      h('div', {className: 'carnet-actions'},
        h('button', {type: 'button', className: 'button button--secondary', disabled: busy,
          onClick: () => {
            setDownload(null);
            setStage('select');
            setError('');
            requestAnimationFrame(() => firstOption.current?.focus());
          }}, 'Modifier la sélection'),
        download ? h('a', {ref: downloadLink, className: 'button button--primary', href: download, download: 'album-famille.html'}, 'Télécharger l’album')
          : h('button', {ref: prepareButton, type: 'button', className: 'button button--primary',
            'aria-disabled': busy || undefined, onClick: busy ? undefined : prepareDownload},
            busy ? 'Préparation…' : 'Préparer le fichier')),
      download && h('p', {className: 'meta', role: 'status'}, 'Fichier prêt à télécharger.')));
}
