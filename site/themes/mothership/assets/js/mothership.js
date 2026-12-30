// Mothership hero: procedural saucer over a baked nebula + twinkling starfield.
// Pure decoration: the canvas is aria-hidden and every word on the page is plain HTML.
import * as THREE from "three";

const canvas = document.querySelector("[data-mothership]");
const slot = document.querySelector("[data-ship-slot]");
const beam = document.querySelector("[data-beam]");
const hero = canvas && canvas.closest(".hero");

const MAGENTA = new THREE.Color("#ff3fa4");
const GOLD = new THREE.Color("#ffc847");
const CYAN = new THREE.Color("#46e6ff");
const TAU = Math.PI * 2;
const RIM = 3.05; // hull radius in ship units
const EMITTER_Y = -0.62;
const OUTER = 3.8; // outermost ring radius
const TILT = 0.24; // tip the top toward the viewer

if (canvas && slot && beam && hero) init();

function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch {
    return; // no WebGL: the CSS saucer and static sky stay
  }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.setClearColor("#0e0620");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
  camera.position.set(0, 0, 16);
  scene.environment = sunsetEnvironment(renderer);
  scene.environmentIntensity = 1.5;

  const nebula = makeNebula();
  scene.add(nebula.mesh);
  const stars = makeStars();
  scene.add(stars.points);
  const ship = makeShip();
  scene.add(ship.group);

  // ---- layout: anchor the ship's emitter to the top of the HTML beam ----
  const base = new THREE.Vector3();
  let W = 1, H = 1, scale = 1;
  function layout() {
    const h = hero.getBoundingClientRect();
    const s = slot.getBoundingClientRect();
    W = h.width; H = h.height;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const pr = renderer.getPixelRatio();
    const unitsPerPx = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z) / H;
    scale = (s.width * 0.5 * unitsPerPx) / OUTER;
    ship.group.scale.setScalar(scale);
    const tx = s.left - h.left + s.width / 2;
    const ty = s.bottom - h.top;
    const y0 = (H / 2 - ty) * unitsPerPx;
    base.set((tx - W / 2) * unitsPerPx, y0 - EMITTER_Y * Math.cos(TILT + Math.atan2(y0, camera.position.z)) * scale, 0);
    // the CSS cone starts exactly as wide as the emitter disc
    beam.style.setProperty("--beam-top", `${((2 * 0.95 * scale) / unitsPerPx).toFixed(1)}px`);
    const pxPerUnitAtZ = (H * pr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    ship.glow.uniforms.uScale.value = 0.55 * scale * pxPerUnitAtZ;
    stars.material.uniforms.uPR.value = pr;
    nebula.bake(renderer, Math.ceil(W / 2), Math.ceil(H / 2));
  }

  // ---- motion ----
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let scroll = 0;
  window.addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });
  window.addEventListener("scroll", () => {
    scroll = Math.min(window.scrollY / Math.max(H, 1), 1.5);
  }, { passive: true });

  function update(t) {
    pointer.sx += (pointer.x - pointer.sx) * 0.04;
    pointer.sy += (pointer.y - pointer.sy) * 0.04;
    const g = ship.group;
    g.position.set(base.x, base.y + Math.sin(t * 0.9) * 0.035 * scale, 0);
    // keep the same view of the deck wherever the ship sits on screen
    g.rotation.set(TILT + Math.atan2(base.y, camera.position.z) + pointer.sy * 0.04 + scroll * 0.12, 0, -pointer.sx * 0.07);
    ship.spin.rotation.y = t * 0.12;
    ship.ringA.rotation.y = t * 0.32;
    ship.ringB.rotation.set(Math.sin(t * 0.4) * 0.05, -t * 0.2, Math.cos(t * 0.3) * 0.04);
    ship.ringC.rotation.y = -t * 0.5;
    ship.kente.offset.x = -t * 0.015;
    ship.kente2.offset.x = t * 0.02;
    ship.chase(t);
    ship.cone.uniforms.uTime.value = t;
    ship.antenna.material.color.setScalar(0.4 + 0.6 * (Math.sin(t * 3) > 0.6 ? 1 : 0)).multiply(MAGENTA);
    stars.material.uniforms.uTime.value = t;
    stars.points.rotation.set(pointer.sy * 0.03, pointer.sx * 0.05, 0);
    stars.points.position.y = scroll * 6;
    nebula.mesh.material.uniforms.uShift.value.set(pointer.sx * 0.012, -pointer.sy * 0.012 + scroll * 0.03);
  }

  const STILL = 14; // a composed moment for reduced motion
  function still() {
    update(STILL);
    renderer.render(scene, camera);
  }

  let raf = 0, running = false, inView = true, start = performance.now();
  function frame(now) {
    if (!running) return;
    update((now - start) / 1000 + STILL);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  function sync() {
    const go = !reduce.matches && inView && !document.hidden;
    if (go && !running) {
      running = true;
      raf = requestAnimationFrame(frame);
    } else if (!go && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
    if (reduce.matches) still();
  }

  new ResizeObserver(() => {
    layout();
    if (!running) still();
  }).observe(hero);
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener("visibilitychange", sync);
  reduce.addEventListener("change", sync);

  layout();
  // pre-roll the smoothed pointer so the first frame is composed
  pointer.sx = pointer.x;
  pointer.sy = pointer.y;
  still();
  document.documentElement.classList.add("gl");
  sync();
}

// ------------------------------------------------------------------
// Environment: a sunset sky for the chrome to reflect

function sunsetEnvironment(renderer) {
  const envScene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vP;
      void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP;
      void main() {
        float y = vP.y;
        vec3 top = vec3(0.03, 0.01, 0.08);
        vec3 pink = vec3(1.4, 0.30, 0.75);
        vec3 gold = vec3(1.6, 0.85, 0.30);
        vec3 low = vec3(0.04, 0.22, 0.32);
        vec3 steel = vec3(1.1, 1.15, 1.35);
        vec3 c = y > 0.0
          ? mix(mix(pink, top, smoothstep(0.0, 0.22, y)), steel, smoothstep(0.3, 0.85, y))
          : mix(gold, low, smoothstep(0.0, -0.45, y));
        // softboxes give the chrome crisp highlights
        c += vec3(5.0) * smoothstep(0.93, 0.99, dot(vP, normalize(vec3(0.3, 0.8, 0.6))));
        c += vec3(0.6, 2.6, 3.2) * smoothstep(0.96, 0.99, dot(vP, normalize(vec3(-0.8, -0.2, 0.5))));
        c += vec3(1.2) * step(0.985, fract(atan(vP.z, vP.x) * 3.0)) * smoothstep(0.6, 0.2, abs(y));
        // horizontal light bands: the classic airbrushed-chrome streaks
        c += vec3(1.6, 1.4, 1.7) * smoothstep(0.02, 0.0, abs(y - 0.18)) + vec3(1.0) * smoothstep(0.015, 0.0, abs(y - 0.42));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(envScene, 0.015).texture;
  pmrem.dispose();
  return tex;
}

// ------------------------------------------------------------------
// Nebula: an fbm shader baked once per resize at half resolution, then panned for parallax

function makeNebula() {
  const quad = new THREE.PlaneGeometry(2, 2);
  const bakeMat = new THREE.ShaderMaterial({
    uniforms: { uAspect: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uAspect;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }
      void main() {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        float n = fbm(p * 1.7 + vec2(3.1, 1.2));
        float n2 = fbm(p * 3.3 + n * 1.8 + vec2(7.0, 2.0));
        vec3 col = vec3(0.055, 0.024, 0.125);
        col = mix(col, vec3(0.20, 0.07, 0.36), smoothstep(0.38, 0.85, n));
        col += vec3(1.0, 0.25, 0.64) * pow(smoothstep(0.48, 0.95, n2), 2.0) * 0.42 * smoothstep(-0.2, 0.6, vUv.x);
        col += vec3(0.27, 0.9, 1.0) * pow(smoothstep(0.5, 1.0, n * n2 * 1.7), 3.0) * 0.28;
        // sunset glow rising from the horizon
        col += vec3(1.0, 0.42, 0.30) * pow(1.0 - vUv.y, 5.0) * 0.55;
        col += vec3(0.6, 0.15, 0.55) * pow(1.0 - vUv.y, 2.0) * 0.18;
        // dark lane behind the headline so text stays legible
        col *= mix(0.55, 1.0, smoothstep(0.05, 0.55, vUv.x));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const bakeScene = new THREE.Scene();
  const bakeMesh = new THREE.Mesh(quad, bakeMat);
  bakeMesh.frustumCulled = false;
  bakeScene.add(bakeMesh);
  const bakeCam = new THREE.Camera();
  let target = null;

  const mat = new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: { tMap: { value: null }, uShift: { value: new THREE.Vector2() } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uShift;
      void main(){ gl_FragColor = texture2D(tMap, (vUv - 0.5) * 0.92 + 0.5 + uShift); }`,
  });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  function bake(renderer, w, h) {
    if (target) target.dispose();
    target = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
    bakeMat.uniforms.uAspect.value = w / h;
    renderer.setRenderTarget(target);
    renderer.render(bakeScene, bakeCam);
    renderer.setRenderTarget(null);
    mat.uniforms.tMap.value = target.texture;
  }
  return { mesh, bake };
}

// ------------------------------------------------------------------
// Stars: additive points that twinkle on their own phase

function makeStars() {
  const n = 1800;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const phase = new Float32Array(n);
  const tint = [new THREE.Color("#ffffff"), new THREE.Color("#cfe9ff"), GOLD, MAGENTA, CYAN];
  for (let i = 0; i < n; i++) {
    const z = -20 - Math.random() * 70;
    const spread = (-z + 16) * 0.42;
    pos.set([(Math.random() - 0.5) * spread * 2.4, (Math.random() - 0.5) * spread * 1.6, z], i * 3);
    const r = Math.random();
    const c = tint[r < 0.55 ? 0 : r < 0.75 ? 1 : r < 0.86 ? 2 : r < 0.94 ? 3 : 4];
    col.set([c.r, c.g, c.b], i * 3);
    size[i] = Math.random() < 0.03 ? 4 + Math.random() * 3 : 0.8 + Math.random() * 2.2;
    phase[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aSize; attribute float aPhase;
      uniform float uTime; uniform float uPR;
      varying vec3 vColor; varying float vTw;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        vTw = 0.55 + 0.45 * sin(uTime * (0.5 + aPhase * 1.5) + aPhase * 40.0);
        gl_PointSize = aSize * uPR * (40.0 / -mv.z) * 1.6;
        vColor = aColor;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vTw;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        float core = smoothstep(0.5, 0.0, d);
        float cross = max(0.0, 1.0 - abs(c.x) * 14.0) * max(0.0, 1.0 - abs(c.y) * 2.0)
                    + max(0.0, 1.0 - abs(c.y) * 14.0) * max(0.0, 1.0 - abs(c.x) * 2.0);
        float a = core * core + cross * 0.35;
        gl_FragColor = vec4(vColor * vTw * a, 1.0);
      }`,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  return { points, material };
}

// ------------------------------------------------------------------
// Ship

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Kente-like strip: alternating warp blocks, weft checks and zigzags
function drawKente(ctx, w, h) {
  const pal = ["#ffc847", "#ff3fa4", "#46e6ff", "#2bd17e"];
  ctx.fillStyle = "#08030f";
  ctx.fillRect(0, 0, w, h);
  const cell = w / 8;
  for (let k = 0; k < 8; k++) {
    const x = k * cell;
    const type = k % 4;
    if (type === 0) {
      // bold horizontal bars
      const bars = [pal[0], "#08030f", pal[1], "#08030f", pal[0], pal[2], "#08030f", pal[0]];
      bars.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x + 2, (i * h) / bars.length, cell - 4, h / bars.length); });
    } else if (type === 1) {
      // checkerboard weft
      const s = h / 6;
      for (let i = 0; i < cell / s; i++) for (let j = 0; j < 6; j++) {
        ctx.fillStyle = (i + j) % 2 ? pal[0] : "#08030f";
        ctx.fillRect(x + i * s, j * s, s, s);
      }
    } else if (type === 2) {
      // vertical warp stripes
      const cols = [pal[1], pal[0], pal[3], pal[0], pal[1], pal[2]];
      cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x + (i * cell) / cols.length, 0, cell / cols.length - 2, h); });
    } else {
      // zigzag
      ctx.fillStyle = pal[2];
      ctx.fillRect(x, 0, cell, h);
      ctx.fillStyle = pal[0];
      ctx.beginPath();
      const teeth = 4;
      ctx.moveTo(x, h);
      for (let i = 0; i <= teeth; i++) {
        ctx.lineTo(x + (i * cell) / teeth, i % 2 ? h * 0.15 : h * 0.85);
      }
      ctx.lineTo(x + cell, h);
      ctx.fill();
    }
  }
}

function makeShip() {
  const group = new THREE.Group();
  const spin = new THREE.Group(); // body rotates as one; rings counter-rotate
  group.add(spin);

  const chrome = new THREE.MeshStandardMaterial({ color: "#e8ebf4", metalness: 1, roughness: 0.12 });
  const gunmetal = new THREE.MeshStandardMaterial({ color: "#6d6590", metalness: 0.95, roughness: 0.32 });
  const gold = new THREE.MeshStandardMaterial({ color: "#ffc847", metalness: 1, roughness: 0.22 });

  // lower hull with glowing panel seams and windows
  const seams = canvasTexture(1024, 128, (ctx, w, h) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#7a1c5a";
    ctx.lineWidth = 2;
    for (let i = 0; i < 48; i++) {
      ctx.beginPath(); ctx.moveTo((i * w) / 48, 0); ctx.lineTo((i * w) / 48, h); ctx.stroke();
    }
    [0.3, 0.62].forEach((v) => { ctx.beginPath(); ctx.moveTo(0, v * h); ctx.lineTo(w, v * h); ctx.stroke(); });
    for (let i = 0; i < 96; i++) {
      if (i % 5 === 3) continue;
      ctx.fillStyle = i % 3 ? "#ffc847" : "#46e6ff";
      ctx.fillRect((i * w) / 96 + 3, h * 0.72, w / 96 - 6, h * 0.12);
    }
  });
  const lowerMat = gunmetal.clone();
  lowerMat.emissiveMap = seams;
  lowerMat.emissive = new THREE.Color("#ffffff");
  lowerMat.emissiveIntensity = 1.4;
  const lowerPts = [
    [0.95, EMITTER_Y], [1.2, -0.52], [1.6, -0.44], [2.1, -0.33], [2.6, -0.2], [2.9, -0.1], [RIM, -0.04],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  spin.add(new THREE.Mesh(new THREE.LatheGeometry(lowerPts, 128), lowerMat));

  // upper hull: polished chrome sweeping up to the deck
  const upperPts = [
    [RIM, 0.04], [2.95, 0.12], [2.7, 0.22], [2.3, 0.32], [1.9, 0.4], [1.62, 0.44],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  spin.add(new THREE.Mesh(new THREE.LatheGeometry(upperPts, 128), chrome));

  // rim band: woven kente light
  const kente = canvasTexture(512, 64, drawKente);
  kente.repeat.set(9, 1);
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(RIM + 0.015, RIM + 0.015, 0.16, 160, 1, true),
    new THREE.MeshStandardMaterial({ color: "#111", emissive: "#fff", emissiveMap: kente, emissiveIntensity: 1.5, metalness: 0.4, roughness: 0.5 }),
  );
  spin.add(rim);

  // second, narrower kente band on the underside slope
  const kente2 = kente.clone();
  kente2.repeat.set(6, 1);
  kente2.needsUpdate = true;
  const band2 = new THREE.Mesh(
    new THREE.CylinderGeometry(2.37, 2.07, 0.075, 128, 1, true),
    new THREE.MeshStandardMaterial({ color: "#111", emissive: "#fff", emissiveMap: kente2, emissiveIntensity: 1.2 }),
  );
  band2.position.y = -0.285;
  spin.add(band2);

  // inlaid rings on the upper hull
  [[2.45, 0.26, gold, 0.028], [1.95, 0.385, chrome, 0.02], [2.82, 0.17, chrome, 0.016]].forEach(([r, y, mat, tube]) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 160), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    spin.add(ring);
  });

  // command deck with a ring of windows
  const windows = canvasTexture(512, 32, (ctx, w, h) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = i % 4 === 0 ? "#ff3fa4" : "#ffe3a0";
      ctx.beginPath();
      ctx.roundRect((i * w) / 32 + 3, h * 0.3, w / 32 - 6, h * 0.4, 3);
      ctx.fill();
    }
  });
  windows.repeat.set(2, 1);
  const deckMat = gunmetal.clone();
  deckMat.emissiveMap = windows;
  deckMat.emissive = new THREE.Color("#ffffff");
  deckMat.emissiveIntensity = 1.6;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.62, 0.26, 96, 1, true), deckMat);
  deck.position.y = 0.57;
  spin.add(deck);
  const cap = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.41, 96), chrome);
  cap.rotation.x = -Math.PI / 2;
  cap.position.y = 0.7;
  spin.add(cap);

  // glass dome with chrome ribs and a warm core
  const domeGroup = new THREE.Group();
  domeGroup.position.y = 0.7;
  domeGroup.scale.set(1, 0.72, 1);
  spin.add(domeGroup);
  domeGroup.add(new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 64, 24, 0, TAU, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: "#46e6ff", emissive: "#1c4f9a", emissiveIntensity: 0.9, metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.5 }),
  ));
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 32, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb3e0").multiplyScalar(1.3), toneMapped: false }),
  );
  core.position.y = 0.25;
  domeGroup.add(core);
  const ribGeo = new THREE.TorusGeometry(1.125, 0.018, 6, 48, Math.PI);
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(ribGeo, chrome);
    rib.rotation.y = (i * Math.PI) / 6;
    domeGroup.add(rib);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.5, 8), chrome);
  mast.position.y = 0.7 + 1.12 * 0.72 + 0.22;
  spin.add(mast);
  const antenna = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 8), new THREE.MeshBasicMaterial({ color: MAGENTA, toneMapped: false }));
  antenna.position.y = mast.position.y + 0.28;
  spin.add(antenna);

  // light ports: a chasing ring on the rim shoulder, a calm ring underneath
  const portCount = 72;
  const underCount = 36;
  const total = portCount + underCount;
  const ports = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.06, 10, 6),
    new THREE.MeshBasicMaterial({ color: "#fff", toneMapped: false }),
    total,
  );
  const glowPos = new Float32Array(total * 3);
  const glowCol = new Float32Array(total * 3);
  const m = new THREE.Matrix4();
  for (let i = 0; i < total; i++) {
    const under = i >= portCount;
    const a = under ? ((i - portCount) / underCount) * TAU : (i / portCount) * TAU;
    const r = under ? 1.66 : 2.97;
    const y = under ? -0.44 : 0.1;
    m.makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r);
    ports.setMatrixAt(i, m);
    glowPos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
  }
  spin.add(ports);
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute("position", new THREE.BufferAttribute(glowPos, 3));
  const glowColAttr = new THREE.BufferAttribute(glowCol, 3);
  glowGeo.setAttribute("color", glowColAttr);
  const glow = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 1 } },
    vertexShader: `attribute vec3 color; uniform float uScale; varying vec3 vC;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uScale / -mv.z; vC = color; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = pow(smoothstep(0.5, 0.0, d), 2.2); gl_FragColor = vec4(vC * a, 1.0); }`,
  });
  const glowPoints = new THREE.Points(glowGeo, glow);
  glowPoints.frustumCulled = false;
  spin.add(glowPoints);

  const pal = [MAGENTA, GOLD, CYAN];
  const tmp = new THREE.Color();
  const lit = new THREE.Color();
  function chase(t) {
    for (let i = 0; i < total; i++) {
      let k;
      if (i < portCount) {
        const wave = Math.sin((i / portCount) * TAU * 6 - t * 2.4);
        k = 0.2 + 0.8 * Math.pow(Math.max(0, wave), 4);
        tmp.copy(pal[Math.floor(i / 4) % 3]);
      } else {
        k = 0.55 + 0.25 * Math.sin(t * 1.5 + i);
        tmp.copy(CYAN);
      }
      ports.setColorAt(i, lit.copy(tmp).multiplyScalar(0.35 + k));
      tmp.multiplyScalar(k * 0.9);
      glowCol[i * 3] = tmp.r;
      glowCol[i * 3 + 1] = tmp.g;
      glowCol[i * 3 + 2] = tmp.b;
    }
    ports.instanceColor.needsUpdate = true;
    glowColAttr.needsUpdate = true;
  }

  // tractor emitter: glowing disc, chrome collar, short cone of light into the HTML beam
  const emitTex = canvasTexture(128, 128, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.4, "#c9fbff");
    g.addColorStop(0.8, "#46e6ff");
    g.addColorStop(1, "#1d6a99");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), new THREE.MeshBasicMaterial({ map: emitTex, toneMapped: false }));
  disc.rotation.x = Math.PI / 2;
  disc.position.y = EMITTER_Y - 0.005;
  spin.add(disc);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.05, 12, 96), chrome);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = EMITTER_Y;
  spin.add(collar);

  const cone = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      void main(){ float a = pow(vUv.y, 1.6) * (0.75 + 0.25 * sin(vUv.y * 40.0 + uTime * 5.0));
        gl_FragColor = vec4(vec3(0.55, 0.95, 1.0) * a * 0.55, 1.0); }`,
  });
  const coneMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.7, 64, 1, true), cone);
  coneMesh.position.y = EMITTER_Y - 0.35;
  group.add(coneMesh);

  // ring A: chrome halo with fins
  const ringA = new THREE.Group();
  ringA.add(new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.022, 8, 220), chrome).rotateX(Math.PI / 2));
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.1, 0.2), chrome, 24);
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    q.setFromAxisAngle(up, -a);
    m.compose(new THREE.Vector3(Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4), q, new THREE.Vector3(1, 1, 1));
    fins.setMatrixAt(i, m);
  }
  ringA.add(fins);
  group.add(ringA);

  // ring B: thin gold orbit strung with beads
  const ringB = new THREE.Group();
  ringB.add(new THREE.Mesh(new THREE.TorusGeometry(OUTER, 0.012, 6, 240), gold).rotateX(Math.PI / 2));
  const beads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.035, 8, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe3a0").multiplyScalar(1.5), toneMapped: false }),
    60,
  );
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    m.makeTranslation(Math.cos(a) * OUTER, 0, Math.sin(a) * OUTER);
    beads.setMatrixAt(i, m);
  }
  ringB.add(beads);
  ringB.position.y = 0.05;
  group.add(ringB);

  // ring C: small counter-rotating collar of struts above the emitter
  const ringC = new THREE.Group();
  const strutGeo = new THREE.BoxGeometry(0.05, 0.12, 0.05);
  const struts = new THREE.InstancedMesh(strutGeo, chrome, 24);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    m.makeTranslation(Math.cos(a) * 1.25, -0.56, Math.sin(a) * 1.25);
    struts.setMatrixAt(i, m);
  }
  ringC.add(struts);
  group.add(ringC);

  // halo behind the hull so the silhouette reads against the nebula
  const haloTex = canvasTexture(128, 128, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, "rgba(255,120,200,0.55)");
    g.addColorStop(0.45, "rgba(140,50,200,0.22)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(12, 6.5, 1);
  halo.position.set(0, 0.25, -2);
  halo.renderOrder = -5;
  group.add(halo);

  return { group, spin, ringA, ringB, ringC, kente, kente2, chase, cone, glow, antenna };
}
