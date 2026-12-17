function useBounds(element) {
  const [size, setSize] = useState({width: innerWidth, height: innerHeight});
  useLayoutEffect(() => {
    const observer = new ResizeObserver(entries => {
      const {width, height} = entries[0].contentRect;
      if (width && height) setSize({width, height});
    });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, []);
  return size;
}

function viewGeometry(width, height) {
  const stacked = width < 850 || height > width * 1.05;
  const landscapePhone = height < 540 && width > height;
  const inline = !stacked || landscapePhone;
  const top = height < 710 ? 145 : height * 0.104 + (width < 600 ? 94 : 120);
  const bottom = height - (width < 600 ? 170 : 192);
  const diameter = inline ? Math.min(width * 0.64, height * 0.82, height - (landscapePhone ? 126 : 174))
    : Math.min(width * 0.99, Math.max(188, bottom - top));
  const cx = inline ? width * 0.615 : width / 2;
  const cy = inline ? Math.min(height * 0.47, height - (landscapePhone ? 77 : 124) - diameter / 2)
    : (top + bottom) / 2;
  const photoSize = clamp(diameter * 0.136, width < 460 ? 51 : 63, 116);
  return {diameter, cx, cy, photoSize, inline};
}

function projectMemories(memories, view, projection, bounds, geometry, focusId) {
  const {width, height} = bounds;
  const {photoSize, cy, inline} = geometry;
  const center = [view.lon, view.lat];
  const taken = [];
  const top = inline ? 62 : height * 0.16;
  const bottom = height - (inline ? (height < 540 ? 71 : 105) : 158);
  const projected = [];
  // A photo has priority over the smaller heads. Nearby pins reappear when zooming in.
  const priority = item => item.id === focusId ? 2 : Number(Boolean(item.angle));
  const sorted = [...memories].sort((a, b) => priority(b) - priority(a));
  for (const item of sorted) {
    if (d3.geoDistance(center, item.point) > Math.PI / 2 - 0.025) continue;
    const [x, y] = projection(item.point);
    if (x < 19 || y < top || x > width - 19 || y > bottom) continue;
    if (inline && x < width * 0.315 && Math.abs(y - cy) < height * 0.235) continue;
    const size = photoSize * (item.id === 'paris' ? 1.06 : item.id === 'brazil' ? .91 : 1);
    const shift = item.id === 'islande' ? -0.22 : item.id === 'paris' ? 0.13 : 0;
    const left = clamp(x - size / 2 + size * shift, 8, width - size - 8);
    const hasPhoto = item.photos.length > 0;
    const photoBounds = {left, top: y - 9, right: left + size, bottom: y + (hasPhoto ? size * 1.10 : 38)};
    const pinBounds = {left: x - 13, right: x + 13, top: y - 21, bottom: y + 10};
    const overlaps = (rect, gap) => taken.some(box => rect.left < box.right + gap &&
      rect.right > box.left - gap && rect.top < box.bottom + gap && rect.bottom > box.top - gap);
    const showPrint = (hasPhoto || item.custom) && (item.angle || view.zoom > 1.35 || item.id === focusId) &&
      photoBounds.bottom < bottom + 3 && !overlaps(photoBounds, 2);
    if (!showPrint && overlaps(pinBounds, 8)) continue;
    if (inline && x > width - 92 && Math.abs(y - height * 0.54) < 112) continue;
    taken.push(showPrint ? photoBounds : pinBounds);
    projected.push({item, x, y, showPrint, hasPhoto, size, offset: left - x});
  }
  return projected;
}

function Threads({markers, bounds}) {
  const points = new Map(markers.map(marker => [marker.item.id, marker]));
  const paths = [];
  for (const journey of threadPaths) {
    for (let i = 1; i < journey.length; i++) {
      const a = points.get(journey[i - 1]);
      const b = points.get(journey[i]);
      if (!a || !b) continue;
      const bend = Math.hypot(a.x - b.x, a.y - b.y) * 0.13;
      const d = 'M ' + a.x + ' ' + a.y + ' Q ' + ((a.x + b.x) / 2) + ' ' +
        ((a.y + b.y) / 2 - bend) + ' ' + b.x + ' ' + b.y;
      paths.push(h('path', {key: a.item.id + b.item.id, d}));
    }
  }
  return h('svg', {className: 'threads', width: bounds.width, height: bounds.height,
    'aria-hidden': true, fill: 'none'}, paths);
}

function Tack({color = 'rouge'}) {
  return h('span', {className: 'tack tack-' + color, 'aria-hidden': true});
}

function MapPin({marker, onOpen}) {
  const {item, x, y, size, offset, showPrint, hasPhoto} = marker;
  const style = {left: x, top: y, '--size': size + 'px', '--offset': offset + 'px',
    '--tilt': (item.angle || -4) + 'deg'};
  return h('div', {className: 'marker' + (showPrint ? ' has-print' : ''), style},
    h('button', {className: 'pin', type: 'button', 'aria-label': 'Ouvrir le souvenir à ' + item.place,
      onClick: () => onOpen(item)},
      showPrint && h('span', {className: hasPhoto ? 'instant' : 'instant instant-note'},
        hasPhoto && h('span', {className: 'instant-picture'},
          h('img', {src: photoURL(item.photos[0], true), alt: '', width: 168, height: 168,
            'data-source': item.custom ? 'client' : 'stand-in', 'data-subject': item.place, draggable: false})),
        h('span', {className: 'instant-name'}, item.shortName || item.place)),
      h(Tack, {color: item.color}),
      !showPrint && h('span', {className: 'pin-label', 'aria-hidden': true}, item.place)));
}

function Globe({memories, target, placing, onLocation, onOpen, onMoved, showPins, onTogglePins}) {
  const root = useRef(null);
  const surface = useRef(null);
  const bounds = useBounds(root);
  const {width, height} = bounds;
  const geometry = viewGeometry(width, height);
  const {cx, cy} = geometry;
  const [view, setView] = useState(homeView);
  const [moving, setMoving] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const state = useRef(homeView);
  const animation = useRef(0);
  const settle = useRef(0);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const diameter = geometry.diameter * view.zoom;
  const radius = diameter / 2;
  const projection = d3.geoOrthographic().rotate([-view.lon, -view.lat])
    .scale(radius).translate([cx, cy]).clipAngle(90);
  const markers = showPins && !placing ? projectMemories(memories, view, projection, bounds, geometry, target?.id) : [];

  function update(next) {
    state.current = next;
    setView(next);
  }
  function stop() {
    cancelAnimationFrame(animation.current);
    clearTimeout(settle.current);
  }
  function flyTo(next) {
    stop();
    const from = state.current;
    const change = ((next.lon - from.lon) % 360 + 540) % 360 - 180;
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 :
      Math.min(850, 330 + Math.abs(change) * 3);
    const start = performance.now();
    function frame(time) {
      const fraction = duration ? clamp((time - start) / duration, 0, 1) : 1;
      const t = fraction * fraction * (3 - 2 * fraction);
      update({
        lon: from.lon + change * t,
        lat: from.lat + (next.lat - from.lat) * t,
        zoom: from.zoom + (next.zoom - from.zoom) * t
      });
      if (fraction < 1) animation.current = requestAnimationFrame(frame);
      else {
        update(next);
        setMoving(false);
      }
    }
    setMoving(true);
    animation.current = requestAnimationFrame(frame);
  }
  useEffect(() => {
    if (!target) return;
    if (target.point) flyTo({lon: target.point[0], lat: target.point[1], zoom: 1.4});
    else flyTo(homeView);
  }, [target]);
  useEffect(() => () => stop(), []);
  useEffect(() => {
    if (placing) surface.current.focus({preventScroll: true});
  }, [placing]);
  function zoomBy(factor) {
    const current = state.current;
    flyTo({...current, zoom: clamp(current.zoom * factor, 0.76, 3.2)});
  }
  useEffect(() => {
    const node = root.current;
    function wheel(event) {
      if (event.ctrlKey || event.metaKey || !event.target.closest('.earth-body, .marker')) return;
      event.preventDefault();
      stop();
      setMoving(true);
      const current = state.current;
      const zoom = clamp(current.zoom * Math.exp(-event.deltaY * 0.0016), 0.76, 3.2);
      update({...current, zoom});
      settle.current = setTimeout(() => setMoving(false), 120);
    }
    node.addEventListener('wheel', wheel, {passive: false});
    return () => node.removeEventListener('wheel', wheel);
  }, []);

  function keyControl(event) {
    if (event.key === '+' || event.key === '=') zoomBy(1.25);
    else if (event.key === '-') zoomBy(0.8);
    else if (event.key === 'Home') flyTo(homeView);
    else if (event.key === 'Enter' || event.key === ' ') onLocation([view.lon, view.lat]);
    else if (event.key.startsWith('Arrow')) {
      const delta = 16 / view.zoom;
      const dx = event.key === 'ArrowLeft' ? -delta : event.key === 'ArrowRight' ? delta : 0;
      const dy = event.key === 'ArrowUp' ? delta : event.key === 'ArrowDown' ? -delta : 0;
      flyTo({...view, lon: view.lon + dx, lat: clamp(view.lat + dy, -89, 89)});
    } else return;
    event.preventDefault();
  }
  function touchCenter() {
    const [a, b = a] = [...pointers.current.values()];
    return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y)};
  }
  function startDrag(event) {
    if (event.button !== 0 || pointers.current.size === 2) return;
    setToolsOpen(false);
    stop();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, {x: event.clientX, y: event.clientY});
    gesture.current = {...touchCenter(), view: state.current, moved: pointers.current.size > 1};
  }
  function drag(event) {
    if (!pointers.current.has(event.pointerId)) return;
    const start = gesture.current;
    pointers.current.set(event.pointerId, {x: event.clientX, y: event.clientY});
    const current = touchCenter();
    const dx = current.x - start.x;
    const dy = current.y - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 4) return;
    start.moved = true;
    const scale = 2 / (geometry.diameter * start.view.zoom * radians);
    const ratio = start.distance ? current.distance / start.distance : 1;
    const next = {
      lon: start.view.lon - dx * scale,
      lat: clamp(start.view.lat + dy * scale, -89, 89),
      zoom: clamp(start.view.zoom * ratio, 0.76, 3.2)
    };
    setMoving(true);
    cancelAnimationFrame(animation.current);
    animation.current = requestAnimationFrame(() => update(next));
  }
  function endDrag(event) {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size) {
      gesture.current = {...touchCenter(), view: state.current, moved: true};
      return;
    }
    setMoving(false);
    if (gesture.current.moved || event.type !== 'pointerup') return;
    const box = root.current.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    if (Math.hypot(x - cx, y - cy) <= radius) onLocation(projection.invert([x, y]));
  }

  return h('div', {ref: root, className: 'world' + (placing ? ' placing' : ''), 'data-zoom': view.zoom > 1.06 || undefined},
    h('div', {className: 'earth-position', style: {left: cx, top: cy, width: diameter, height: diameter}},
      h('div', {className: 'earth-body' + (moving ? ' moving' : ''), ref: surface,
        role: 'group', tabIndex: 0, 'aria-label': 'Globe en liège. Flèches pour tourner, plus ou moins pour zoomer, Entrée pour épingler au centre.',
        onPointerDown: startDrag, onPointerMove: drag, onPointerUp: endDrag,
        onPointerCancel: endDrag, onLostPointerCapture: endDrag, onKeyDown: keyControl},
        h(CorkSphere, {view, diameter, moving}))),
    h(Threads, {markers, bounds}),
    markers.map(marker => h(MapPin, {key: marker.item.id, marker, onOpen})),
    placing && h('span', {className: 'cross-hair', style: {left: cx, top: cy}, 'aria-hidden': true}, h(Icon, {name: 'locate', size: 30})),
    h('div', {className: 'map-actions' + (toolsOpen ? ' expanded' : ''), role: 'group', 'aria-label': 'Commandes du globe',
      onBlur: event => {if (!event.currentTarget.contains(event.relatedTarget)) setToolsOpen(false);},
      onKeyDown: event => {if (event.key === 'Escape') setToolsOpen(false);}},
      h('button', {className: 'tool map-toggle', type: 'button', 'aria-expanded': toolsOpen,
        'aria-label': toolsOpen ? 'Fermer les commandes' : 'Afficher les commandes du globe',
        onClick: () => setToolsOpen(!toolsOpen)}, h(Icon, {name: toolsOpen ? 'x' : 'scan', size: 21})),
      h('div', {className: 'zoom-group'},
        h(ToolButton, {icon: 'plus', label: 'Agrandir le globe', disabled: view.zoom >= 3.2, onClick: () => zoomBy(1.25)}),
        h(ToolButton, {icon: 'minus', label: 'Réduire le globe', disabled: view.zoom <= 0.76, onClick: () => zoomBy(0.8)})),
      h(ToolButton, {icon: 'locate-fixed', label: 'Recentrer le globe', onClick: () => {setToolsOpen(false); onMoved(); flyTo(homeView);}}),
      !placing && h(ToolButton, {icon: showPins ? 'pin-off' : 'pin', label: showPins ? 'Masquer les épingles' : 'Afficher les épingles', onClick: onTogglePins})));
}
