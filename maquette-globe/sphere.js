// The same orthographic projection drives the cork, the pins and picking a place.
const radians = Math.PI / 180;
const homeView = {lon: -12, lat: 29, zoom: 1};
const textureURL = './assets/liege.webp';

function shaderRenderer(canvas, gl, image) {
  function compile(kind, code) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = position;
      gl_Position = vec4(position, 0., 1.);
    }`));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D atlas;
    uniform vec3 rotation;
    const float pi = 3.14159265359;
    void main() {
      float r2 = dot(uv, uv);
      if (r2 > 1.) { gl_FragColor = vec4(0.); return; }
      float z = sqrt(max(0., 1. - r2));
      float lat = asin(clamp(uv.y * rotation.y + z * rotation.z, -1., 1.));
      float lon = atan(uv.x, z * rotation.y - uv.y * rotation.z) + rotation.x;
      vec2 location = vec2(fract(.5 + lon / (2. * pi)), .5 - lat / pi);
      gl_FragColor = texture2D(atlas, location);
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  const rotation = gl.getUniformLocation(program, 'rotation');
  return (view, size) => {
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    gl.uniform3f(rotation, view.lon * radians, Math.cos(view.lat * radians), Math.sin(view.lat * radians));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// A software projection keeps the globe draggable when hardware acceleration is off.
function softwareRenderer(canvas, image) {
  const atlas = document.createElement('canvas');
  atlas.width = image.width;
  atlas.height = image.height;
  const source = atlas.getContext('2d');
  source.drawImage(image, 0, 0);
  const pixels = new Uint32Array(source.getImageData(0, 0, atlas.width, atlas.height).data.buffer);
  const context = canvas.getContext('2d');
  let frame;
  return (view, requested, moving) => {
    const size = Math.min(requested, moving ? 420 : 1320);
    if (!frame || frame.width !== size) {
      canvas.width = canvas.height = size;
      frame = context.createImageData(size, size);
    }
    const result = new Uint32Array(frame.data.buffer);
    const sin = Math.sin(view.lat * radians);
    const cos = Math.cos(view.lat * radians);
    const origin = view.lon / 360 + 0.5;
    for (let row = 0; row < size; row++) {
      const y = 1 - (row + 0.5) * 2 / size;
      for (let col = 0; col < size; col++) {
        const x = (col + 0.5) * 2 / size - 1;
        const zSquared = 1 - x * x - y * y;
        if (zSquared < 0) continue;
        const z = Math.sqrt(zSquared);
        const u = origin + Math.atan2(x, z * cos - y * sin) / (Math.PI * 2);
        const v = 0.5 - Math.asin(clamp(y * cos + z * sin, -1, 1)) / Math.PI;
        const sx = Math.floor((u - Math.floor(u)) * atlas.width);
        const sy = Math.min(Math.floor(v * atlas.height), atlas.height - 1);
        result[row * size + col] = pixels[sy * atlas.width + sx];
      }
    }
    context.putImageData(frame, 0, 0);
  };
}

function CorkSphere({view, diameter, moving}) {
  const canvas = useRef(null);
  const renderer = useRef(null);
  const [software, setSoftware] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = canvas.current;
    const image = new Image();
    const switchRenderer = () => setSoftware(true);
    function prepare() {
      const gl = !software && element.getContext('webgl', {antialias: false, alpha: true, depth: false});
      try {
        renderer.current = gl ? shaderRenderer(element, gl, image) : softwareRenderer(element, image);
        setLoaded(true);
      } catch {
        if (gl) switchRenderer();
        else setFailed(true);
      }
    }
    element.addEventListener('webglcontextlost', switchRenderer);
    image.onload = prepare;
    image.onerror = () => setFailed(true);
    image.src = textureURL;
    return () => {
      image.onload = image.onerror = null;
      renderer.current = null;
      element.removeEventListener('webglcontextlost', switchRenderer);
      setLoaded(false);
    };
  }, [software]);
  useLayoutEffect(() => {
    if (!loaded || !diameter) return;
    const resolution = Math.min(2560, Math.round(diameter * Math.min(devicePixelRatio || 1, 2)));
    renderer.current?.(view, resolution, moving);
  }, [loaded, diameter, view, moving]);
  return h('div', {className: 'sphere', 'aria-hidden': true},
    h('canvas', {key: String(software), ref: canvas, width: 1, height: 1}),
    failed && h('span', {className: 'texture-error'}, 'Impossible de charger le liège. Rechargez la page.'));
}
