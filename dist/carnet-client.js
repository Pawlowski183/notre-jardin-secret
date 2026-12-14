async function carnetRequest(path = '', input, signal) {
  const headers = {Accept: 'application/json'};
  const request = {headers, signal, cache: 'no-store', credentials: 'same-origin'};
  if (input !== undefined) {
    request.method = 'POST';
    if (input instanceof FormData) request.body = input;
    else {
      headers['Content-Type'] = 'application/json';
      request.body = JSON.stringify(input);
    }
  }
  const response = await fetch('/api/carnet' + path, request);
  const data = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
  if (data && response.ok) return data;
  const error = new Error(data?.error || 'Le carnet est indisponible pour le moment.');
  error.status = response.status;
  throw error;
}

function useCarnet(enabled) {
  const [data, setData] = useState(null);
  const [problem, setProblem] = useState('');
  const readId = useRef(0);
  const active = useRef(enabled);

  const refresh = React.useCallback(async signal => {
    if (!active.current) return;
    const id = ++readId.current;
    try {
      const state = await carnetRequest('', undefined, signal);
      if (id === readId.current) {
        setData(state);
        setProblem('');
      }
    } catch (error) {
      if (id !== readId.current || signal?.aborted) return;
      if ([401, 403].includes(error.status)) setData(null);
      setProblem(error.message);
    }
  }, []);

  useEffect(() => {
    if (!coupleOnly) return;
    active.current = enabled;
    if (!enabled) {
      readId.current++;
      setData(null);
      setProblem('');
      return;
    }
    const controller = new AbortController();
    const readVisible = () => {
      if (document.visibilityState === 'visible') refresh(controller.signal);
    };
    const reopen = event => {
      if (!event.persisted) return;
      setData(null);
      refresh(controller.signal);
    };
    refresh(controller.signal);
    const timer = setInterval(readVisible, 25000);
    window.addEventListener('focus', readVisible);
    window.addEventListener('pageshow', reopen);
    document.addEventListener('visibilitychange', readVisible);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener('focus', readVisible);
      window.removeEventListener('pageshow', reopen);
      document.removeEventListener('visibilitychange', readVisible);
    };
  }, [enabled, refresh]);

  async function mutate(path, input = {}) {
    const result = await carnetRequest(path, input);
    await refresh();
    return result;
  }

  return {data, problem, refresh, mutate};
}

function invitationToken() {
  return /^#invitation\/([a-z0-9_-]{20,128})$/i.exec(location.hash)?.[1] || '';
}

function CarnetSetup({token, mutate, onJoined}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await mutate(token ? '/join' : '/start', token ? {token} : {});
      if (token) onJoined();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  }
  return h('form', {className: 'carnet-setup', onSubmit: submit},
    h('div', null,
      h('strong', null, token ? 'Une invitation à partager ce carnet' : 'Commencez votre carnet à deux'),
      h('p', {className: 'meta'}, token ? 'Rejoignez-le avec le compte invité.' : 'Créez votre carnet pour enregistrer vos souvenirs et inviter votre partenaire.')),
    h(Button, {type: 'submit', icon: 'Heart', disabled: pending}, pending ? 'Ouverture…' : token ? 'Rejoindre le carnet' : 'Créer le carnet'),
    error && h('p', {className: 'form-error', role: 'alert'}, error));
}

function CarnetPartner({member, mutate}) {
  const [email, setEmail] = useState('');
  const [link, setLink] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function createInvite(event) {
    event.preventDefault();
    setPending(true);
    setLink('');
    setError('');
    setMessage('');
    try {
      const invite = await mutate('/invite', {email: email.trim()});
      if (!invite.token) throw new Error('Le lien d’invitation est indisponible.');
      const url = new URL('/', location.origin);
      url.hash = 'invitation/' + invite.token;
      setLink(url.href);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setMessage('Lien copié.');
    } catch {
      document.getElementById('carnet-invite-link')?.select();
      setMessage('Le lien est sélectionné. Vous pouvez le copier.');
    }
  }

  return h('section', {className: 'entry-form carnet-partner', 'aria-labelledby': 'carnet-partner-title'},
    h('h2', {id: 'carnet-partner-title'}, 'Notre espace à deux'),
    member.role === 'partner' || member.partnerJoined
      ? h('p', null, 'Vous êtes tous les deux dans ce carnet.')
      : h(React.Fragment, null,
        h('p', {className: 'meta'}, 'Accordez à votre partenaire l’accès au site privé dans Sites. Créez ensuite un lien pour l’adresse de son compte ChatGPT.'),
        h('form', {className: 'carnet-invite', onSubmit: createInvite},
          h('label', {htmlFor: 'carnet-invite-email'}, 'Adresse du compte invité'),
          h('input', {id: 'carnet-invite-email', type: 'email', autoComplete: 'email', required: true, maxLength: 254,
            value: email, onChange: event => setEmail(event.target.value)}),
          h(Button, {type: 'submit', icon: 'Users', disabled: pending}, pending ? 'Création…' : 'Créer un lien d’invitation')),
        error && h('p', {className: 'form-error', role: 'alert'}, error),
        link && h('div', {className: 'carnet-invite'},
          h('label', {htmlFor: 'carnet-invite-link'}, 'Lien à transmettre à votre partenaire'),
          h('input', {id: 'carnet-invite-link', type: 'url', readOnly: true, value: link}),
          h(Button, {variant: 'secondary', onClick: copy}, 'Copier le lien'),
          h('p', {className: 'meta', role: 'status'}, message))));
}
