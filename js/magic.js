/* One WebGL2 canvas, moved between the meadow and the picture buttons.
   HTML stays in charge of input, speech, and the fallback pictures. */
'use strict';
const Magic = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer, scene, camera, host, frame, last = 0, letter = 0;
  let pieces = [];
  const geometry = new Map(), paints = new Map();
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'magic-canvas';
  canvas.addEventListener('webglcontextlost', () => clear());

  function init() {
    if (renderer) return !renderer.getContext().isContextLost();
    if (typeof THREE === 'undefined') return false;
    try {
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
      if (!context) return false;
      renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
      camera.position.z = 1000;
      const light = new THREE.DirectionalLight(0xfff9ef, 2.4);
      light.position.set(-3, 5, 6);
      const rim = new THREE.DirectionalLight(0xffefbd, 2);
      rim.position.set(1, 2, -2);
      scene.add(light, rim, new THREE.HemisphereLight(0xffffff, 0xffd5cc, 1.65));
      return true;
    } catch (e) {
      renderer = null;
      return false;
    }
  }

  function buildShape(kind) {
    if (kind === 'ball') return new THREE.SphereGeometry(.48, 32, 24);
    const path = new THREE.Shape();
    if (kind === 'heart') {
      path.moveTo(0, -.38);
      path.bezierCurveTo(-.95,.32,-.27,.64,0,.26);
      path.bezierCurveTo(.27,.64,.95,.32,0,-.38);
    } else {
      const sides = { star:10, triangle:3, square:4, diamond:4, circle:48 }[kind];
      for (let i = 0; i < sides; i++) {
        const a = i * 2 * Math.PI / sides + (kind === 'square' ? Math.PI/4 : 0);
        const r = kind === 'star' && i%2 ? .24 : kind === 'square' ? .51 : .43;
        const x = r * Math.sin(a), y = r * Math.cos(a);
        if (!i) path.moveTo(x, y); else path.lineTo(x, y);
      }
      path.closePath();
    }
    const mesh = new THREE.ExtrudeGeometry(path, {
      depth:.12, bevelThickness:.075, bevelSize:.045, bevelSegments:5, curveSegments:24
    });
    return mesh.center();
  }

  function add(kind, color, size, x, y, tilt, button) {
    if (!geometry.has(kind)) geometry.set(kind, buildShape(kind));
    if (!paints.has(color)) paints.set(color, new THREE.MeshStandardMaterial({ color, roughness:.34 }));
    const item = new THREE.Mesh(geometry.get(kind), paints.get(color));
    item.position.set(x, y, 0);
    item.scale.setScalar(size);
    item.rotation.z = tilt;
    scene.add(item);
    pieces.push({item, size, y, button});
  }

  function draw(now) {
    if (!host) return;
    if (pieces.length && !reduced.matches && !document.hidden) frame = requestAnimationFrame(draw);
    if (now && now - last < 48) return;
    last = now;
    const t = reduced.matches ? 0 : now * .001;
    pieces.forEach(({item, size, y, button}, i) => {
      const hot = button && button.matches(':hover, :focus-visible');
      const phase = i * 1.4 + t * 1.7;
      item.rotation.x = .13 * Math.cos(phase);
      item.rotation.y = Math.sin(phase) * (hot ? .56 : .28);
      item.position.y = y + size * .055 * Math.sin(phase);
      item.scale.setScalar(size * (hot ? 1.1 : 1));
    });
    renderer.render(scene, camera);
  }

  function layout() {
    if (!host) return;
    cancelAnimationFrame(frame);
    pieces.forEach(p => scene.remove(p.item));
    pieces = [];
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    Object.assign(camera, { left:0, right:w, top:h, bottom:0 });
    camera.updateProjectionMatrix();
    if (host.id === 'magic') {
      const stars = matchMedia('(max-width:860px)').matches
        ? [[.13,.19,.09,.3],[.54,.12,.065,-.25]]
        : [[.235,.093,.117,.32],[.78,.057,.105,-.27],[.12,.51,.077,.31],[.92,.4,.06,-.2]];
      stars.forEach(([x,y,s,a]) => add('star', 0xffbd08, s*w, x*w, (1-y)*h, a));
    } else {
      host.querySelectorAll('[data-shape]').forEach(button => {
        if (button.classList.contains('covered')) return;
        const slot = button.querySelector('.toy');
        const n = Number(button.dataset.count);
        const size = Math.min(slot.clientWidth, slot.clientHeight) * (n === 1 ? .84 : n <= 3 ? .39 : .29);
        const x = button.offsetLeft + button.clientLeft + slot.offsetLeft + slot.clientWidth / 2;
        const y = h - button.offsetTop - button.clientTop - slot.offsetTop - slot.clientHeight / 2;
        for (let i = 0; i < n; i++) {
          const a = n === 4 ? Math.PI / 4 : 0;
          const angle = a + i * 2 * Math.PI / n;
          const radius = n === 1 ? 0 : size * (n > 3 ? 1 : .62);
          add(button.dataset.shape, button.dataset.color, size,
            x + radius * Math.sin(angle), y + radius * Math.cos(angle), 0, button);
        }
      });
    }
    draw(0);
  }

  const observer = new ResizeObserver(layout);
  document.addEventListener('visibilitychange', layout);
  reduced.addEventListener('change', layout);

  function clear() {
    if (!host) return;
    cancelAnimationFrame(frame);
    observer.disconnect();
    host.classList.remove('has-3d');
    canvas.remove();
    pieces.forEach(p => scene.remove(p.item));
    pieces = [];
    host = null;
  }

  function mount(el) {
    if (host === el) return layout();
    clear();
    if (!init()) return;
    host = el;
    host.appendChild(canvas);
    observer.observe(host);
    layout();
    host.classList.add('has-3d');
  }

  function spell() {
    const words = LANG === 'nl' ? ['appel','boek','citroen','draak','eend','fiets'] :
      ['apple','book','cat','dragon','egg','fish'];
    const word = words[letter++ % words.length];
    const message = word[0].toUpperCase() + (LANG === 'nl' ? ' van ' : ' for ') + word;
    Sound.star();
    if (Sound.isOn()) Speech.speak(message, LANG, .8);
    FX.toast(message, 1600);
    if (!reduced.matches) FX.burst(32);
  }

  return { home: () => mount($('magic')), mount, clear, spell };
})();
