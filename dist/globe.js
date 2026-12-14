const nationNames = new Intl.DisplayNames('fr', {type: 'region', fallback: 'none'});
function destinationName(code) {
  return nationNames.of(new Intl.Locale('und-' + code).region);
}

const globeCountries = topojson.feature(worldTopology, worldTopology.objects.countries).features.map(feature => {
  const code = feature.id ?? feature.properties.name;
  const name = feature.id && destinationName(code);
  return {code, feature, name: name || feature.properties.name, point: d3.geoCentroid(feature)};
});
const globeDestinationByCode = new Map(globeCountries.map(country => [country.code, country]));
for (const [code, longitude, latitude] of globeSmallDestinations) {
  const name = destinationName(code);
  if (name && !globeDestinationByCode.has(code)) {
    globeDestinationByCode.set(code, {code, name, point: [longitude, latitude]});
  }
}
const globeDestinations = [...globeDestinationByCode.values()]
  .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
const globeGrid = d3.geoGraticule().step([20, 20])();
const globeHome = {longitude: -8, latitude: -43, zoom: 1};
const limit = (value, min, max) => Math.min(max, Math.max(min, value));

function paintGlobeMarker(context, x, y, color, photo, selected, palette) {
  context.beginPath();
  context.arc(x, y, photo ? 11 : 6, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = selected ? palette.selection : palette.symbol;
  context.lineWidth = selected ? 2.5 : 1.25;
  context.stroke();
  if (!photo) return;
  context.beginPath();
  context.moveTo(x - 6, y - 3);
  context.lineTo(x - 3, y - 3);
  context.lineTo(x - 2, y - 5);
  context.lineTo(x + 2, y - 5);
  context.lineTo(x + 3, y - 3);
  context.lineTo(x + 6, y - 3);
  context.lineTo(x + 6, y + 4);
  context.lineTo(x - 6, y + 4);
  context.closePath();
  context.moveTo(x + 2, y);
  context.arc(x, y, 2, 0, 2 * Math.PI);
  context.strokeStyle = palette.symbol;
  context.lineWidth = 1.1;
  context.stroke();
}

function GlobeCanvas({selected, center, photosOnly, onSelect, visited}) {
  const canvasRef = useRef(null);
  const drag = useRef(null);
  const animation = useRef(0);
  const pending = useRef(null);
  const [dimensions, setDimensions] = useState({width: 0, height: 0});
  const [view, setView] = useState(globeHome);
  const [dragging, setDragging] = useState(false);
  const {width, height} = dimensions;
  const density = Math.min(window.devicePixelRatio || 1, 2);
  const radius = Math.max(1, Math.min(width, height) * 0.465 * view.zoom);
  const projection = React.useMemo(() => d3.geoOrthographic()
    .translate([width / 2, height / 2])
    .rotate([view.longitude, view.latitude])
    .scale(radius)
    .clipAngle(90)
    .precision(0.55), [width, height, radius, view.latitude, view.longitude]);

  const markers = React.useMemo(() => {
    const midpoint = projection.invert([width / 2, height / 2]);
    return [...visited.values()].filter(trip => (!photosOnly || trip.cover) &&
      d3.geoDistance(midpoint, trip.point) < Math.PI / 2 - 0.045)
      .map(trip => ({trip, at: projection(trip.point)}));
  }, [projection, width, height, photosOnly, visited]);

  React.useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const resize = new ResizeObserver(entries => {
      const {width, height} = entries[0].contentRect;
      setDimensions({width, height});
    });
    resize.observe(canvas.parentElement);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(animation.current);
    };
  }, []);

  useEffect(() => {
    if (!center) return;
    setView(current => ({...current, longitude: -center.point[0], latitude: -center.point[1]}));
  }, [center]);

  React.useLayoutEffect(() => {
    if (!width || !height) return;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    const css = getComputedStyle(canvas);
    const palette = Object.fromEntries(['sea', 'rim', 'land', 'edge', 'grid', 'visited', 'photo', 'selection', 'symbol']
      .map(key => [key, css.getPropertyValue('--globe-' + key).trim()]));
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    const path = d3.geoPath(projection, context);

    context.beginPath();
    path({type: 'Sphere'});
    const ocean = context.createRadialGradient(width / 2 - radius * 0.28, height / 2 - radius * 0.4,
      radius * 0.1, width / 2, height / 2, radius);
    ocean.addColorStop(0, palette.sea);
    ocean.addColorStop(1, palette.rim);
    context.fillStyle = ocean;
    context.fill();
    context.strokeStyle = palette.edge;
    context.lineWidth = 1;
    context.stroke();

    context.beginPath();
    path(globeGrid);
    context.strokeStyle = palette.grid;
    context.lineWidth = 0.7;
    context.stroke();

    for (const country of globeCountries) {
      const trip = visited.get(country.code);
      context.beginPath();
      path(country.feature);
      context.fillStyle = trip?.cover ? palette.photo
        : trip && !photosOnly ? palette.visited : palette.land;
      context.fill();
      context.lineWidth = 0.55;
      context.strokeStyle = palette.edge;
      context.stroke();
    }

    const selectedCountry = globeDestinationByCode.get(selected);
    if (selectedCountry?.feature) {
      context.beginPath();
      path(selectedCountry.feature);
      context.lineWidth = 1.6;
      context.strokeStyle = palette.selection;
      context.stroke();
    }

    for (const {trip, at: [x, y]} of markers) {
      paintGlobeMarker(context, x, y, trip.cover ? palette.photo : palette.visited,
        Boolean(trip.cover), selected === trip.code, palette);
    }
  }, [width, height, radius, density, projection, markers, selected, photosOnly, visited]);

  function changeZoom(amount) {
    setView(current => ({...current, zoom: limit(current.zoom + amount, 1, 2)}));
  }

  function handleKeys(event) {
    if (event.key === '+' || event.key === '=') changeZoom(0.25);
    else if (event.key === '-') changeZoom(-0.25);
    else if (event.key === 'Home') setView(globeHome);
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      const x = event.key === 'ArrowLeft' ? -12 : event.key === 'ArrowRight' ? 12 : 0;
      const y = event.key === 'ArrowUp' ? 12 : event.key === 'ArrowDown' ? -12 : 0;
      setView(current => ({...current, longitude: current.longitude + x, latitude: limit(current.latitude + y, -85, 85)}));
    } else return;
    event.preventDefault();
  }

  function onPointerDown(event) {
    if (drag.current || event.button !== 0) return;
    drag.current = {id: event.pointerId, x: event.clientX, y: event.clientY, longitude: view.longitude, latitude: view.latitude, moved: false};
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (!start.moved && Math.hypot(x, y) < 5) return;
    if (!start.moved) setDragging(true);
    start.moved = true;
    const speed = 180 / (Math.PI * radius);
    pending.current = {zoom: view.zoom, longitude: start.longitude + x * speed,
      latitude: limit(start.latitude - y * speed, -85, 85)};
    if (animation.current) return;
    animation.current = requestAnimationFrame(() => {
      animation.current = 0;
      setView(pending.current);
    });
  }

  function endPointer(event) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (start.moved || event.type !== 'pointerup') return;

    const box = event.currentTarget.getBoundingClientRect();
    const cursor = [event.clientX - box.left, event.clientY - box.top];
    let closest = 16;
    let nearest = null;
    for (const {trip, at} of markers) {
      const distance = Math.hypot(cursor[0] - at[0], cursor[1] - at[1]);
      if (distance < closest) {
        closest = distance;
        nearest = trip;
      }
    }
    if (nearest) {
      onSelect(nearest.code);
      return;
    }
    if (Math.hypot(cursor[0] - width / 2, cursor[1] - height / 2) > radius) return;
    const point = projection.invert(cursor);
    const country = globeCountries.find(item => d3.geoContains(item.feature, point));
    if (country) onSelect(country.code);
  }

  return h('div', {className: 'globe-stage'},
    h('canvas', {
      ref: canvasRef, className: 'globe-canvas' + (dragging ? ' globe-canvas--dragging' : ''),
      width: Math.round(width * density), height: Math.round(height * density), tabIndex: 0,
      'aria-label': 'Globe terrestre interactif. Les flèches du clavier font tourner le globe.',
      onPointerDown, onPointerMove, onPointerUp: endPointer, onPointerCancel: endPointer,
      onLostPointerCapture: endPointer, onKeyDown: handleKeys
    }, 'Choisissez un pays dans la liste pour consulter sa progression.'),
    h('div', {className: 'globe-tools', role: 'group', 'aria-label': 'Commandes du globe'},
      h('button', {type: 'button', 'aria-label': 'Agrandir le globe', disabled: view.zoom >= 2, onClick: () => changeZoom(0.25)}, '+'),
      h('button', {type: 'button', 'aria-label': 'Réduire le globe', disabled: view.zoom <= 1, onClick: () => changeZoom(-0.25)}, '−'),
      h('button', {type: 'button', 'aria-label': 'Revenir à la vue de départ', onClick: () => setView(globeHome)},
        h(Icon, {name: 'Compass', size: 20}))));
}

function GlobeView({escapades, onOpen, onAdd}) {
  const visited = React.useMemo(() => {
    const destinations = new Map();
    for (const item of escapades) {
      const destination = globeDestinationByCode.get(item.countryCode);
      if (!destination) continue;
      const trip = destinations.get(destination.code) ?? {...destination, entries: [], cover: null};
      trip.entries.push(item);
      trip.cover ??= coverOf(item);
      destinations.set(destination.code, trip);
    }
    return destinations;
  }, [escapades]);
  const [selected, setSelected] = useState(() => visited.keys().next().value ?? '');
  const [center, setCenter] = useState(() => {
    const point = visited.get(selected)?.point;
    const home = [-globeHome.longitude, -globeHome.latitude];
    return point && d3.geoDistance(home, point) > Math.PI / 3 ? {point} : null;
  });
  const [photosOnly, setPhotosOnly] = useState(false);
  const detail = useRef(null);
  const trip = visited.get(selected);
  const selectedCountry = globeDestinationByCode.get(selected);
  const photoDestinations = [...visited.values()].filter(item => item.cover).length;

  function jump(code) {
    setSelected(code);
    const location = globeDestinationByCode.get(code);
    if (location) setCenter({point: location.point});
  }

  function showDestination(code) {
    setSelected(code);
    if (matchMedia('(max-width: 820px)').matches) {
      requestAnimationFrame(() => detail.current?.scrollIntoView({block: 'nearest'}));
    }
  }

  return h('div', {className: 'globe-layout'},
      h('section', {className: 'globe-map', 'aria-label': 'Globe des escapades'},
        h(GlobeCanvas, {selected, center, photosOnly, onSelect: showDestination, visited}),
        h('div', {className: 'globe-legend'},
          h('span', null, h('span', {className: 'legend-visited', 'aria-hidden': true}), 'Visité'),
          h('span', null, h('span', {className: 'legend-photo', 'aria-hidden': true}, h(Icon, {name: 'Images', size: 13})), 'Avec photos'),
          h('button', {type: 'button', 'aria-pressed': photosOnly, onClick: () => setPhotosOnly(!photosOnly)}, 'Photos uniquement'))),
      h('aside', {className: 'globe-aside'},
        h('div', {className: 'globe-progress'},
          h('p', null, h('strong', null, visited.size), visited.size === 1 ? 'Destination visitée' : 'Destinations visitées'),
          h('p', null, h('strong', null, photoDestinations), 'Avec des photos')),
        h('div', {className: 'globe-picker'},
          h('label', {htmlFor: 'globe-country'}, 'Choisir un pays ou territoire'),
          h('select', {id: 'globe-country', value: selected, onChange: event => jump(event.target.value)},
            h('option', {value: '', disabled: true}, 'Choisir une destination'),
            visited.size > 0 && h('optgroup', {label: 'Nos destinations'}, globeDestinations.filter(item => visited.has(item.code)).map(item =>
              h('option', {key: item.code, value: item.code}, item.name))),
            h('optgroup', {label: 'Ailleurs dans le monde'}, globeDestinations.filter(item => !visited.has(item.code)).map(item =>
              h('option', {key: item.code, value: item.code}, item.name))))),
        selectedCountry && h('section', {ref: detail, className: 'globe-detail', 'aria-live': 'polite', 'aria-label': 'Destination sélectionnée'},
          trip?.cover && h(Image, {item: trip.cover, className: 'globe-detail-photo'}),
          h('div', {className: 'globe-detail-copy'},
            h('h2', null, selectedCountry.name),
            trip ? h('ul', {className: 'globe-entries'}, trip.entries.map(item =>
              h('li', {key: item.id}, h(Button, {variant: 'text', icon: coverOf(item) ? 'Images' : 'BookOpen',
                onClick: () => onOpen(item)}, item.title))))
              : h('p', {className: 'meta'}, 'Aucune escapade enregistrée ici.'))),
        h('a', {className: 'text-link globe-add', href: onAdd},
          h(Icon, {name: 'MapPin', size: 18}), 'Gérer nos escapades')));
}
