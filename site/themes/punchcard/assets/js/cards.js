// A stream of 80-column cards, each punched in Hollerith code with a line from the site,
// falling through tungsten light in a dark machine room. Decoration only: the page reads without it.
import * as THREE from "three";

const canvas = document.querySelector(".hero-canvas");
const hero = canvas && canvas.closest(".hero");
if (hero && supportsWebGL()) start();

function supportsWebGL() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

// Card geometry in hundredths of an inch, matching the SVG partial.
const CW = 737.5;
const CH = 325;
const colX = (i) => 25.1 + i * 8.7;
const rowY = (p) => (p === 12 ? 25 : p === 11 ? 50 : 75 + p * 25);

function outline(ctx) {
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(CW, 0);
  ctx.lineTo(CW, CH);
  ctx.lineTo(0, CH);
  ctx.lineTo(0, 18);
  ctx.closePath();
}

function cardCanvases(line, code, scale) {
  const make = () => {
    const c = document.createElement("canvas");
    c.width = Math.round(CW * scale);
    c.height = Math.round(CH * scale);
    const ctx = c.getContext("2d");
    ctx.scale(scale, scale);
    return [c, ctx];
  };
  const chars = [...line];
  const holes = [];
  chars.forEach((ch, i) => {
    for (const p of code[ch.toLowerCase()] || []) holes.push([colX(i) - 2.75, rowY(p) - 6.25]);
  });

  // front: stock, printed digit field, interpreter line, then the holes cut clean through
  const [front, f] = make();
  outline(f);
  const g = f.createLinearGradient(0, 0, CW, CH);
  g.addColorStop(0, "#f3e4bb");
  g.addColorStop(1, "#e8d4a0");
  f.fillStyle = g;
  f.fill();
  f.textAlign = "center";
  f.textBaseline = "alphabetic";
  f.fillStyle = "rgba(123, 92, 59, 0.6)";
  f.font = '500 9.2px "IBM Plex Mono", monospace';
  for (let r = 0; r <= 9; r++) for (let i = 0; i < 80; i++) f.fillText(r, colX(i), 78.4 + r * 25);
  f.fillStyle = "#2a2118";
  f.font = '600 10.5px "IBM Plex Mono", monospace';
  chars.forEach((ch, i) => ch !== " " && f.fillText(ch, colX(i), 11.5));
  for (const [x, y] of holes) f.clearRect(x, y, 5.5, 12.5);

  // back: plain stock, mirrored so the holes line up through the card
  const [back, b] = make();
  b.translate(CW, 0);
  b.scale(-1, 1);
  outline(b);
  b.fillStyle = "#e6d3a2";
  b.fill();
  for (const [x, y] of holes) b.clearRect(x, y, 5.5, 12.5);
  return [front, back];
}

function lampSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  // an out-of-focus lamp: a soft disc with a slightly brighter rim
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,0.55)");
  g.addColorStop(0.55, "rgba(255,255,255,0.6)");
  g.addColorStop(0.7, "rgba(255,255,255,0.4)");
  g.addColorStop(0.85, "rgba(255,255,255,0.1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tapeReel(metal, tape) {
  const reel = new THREE.Group();
  const shape = new THREE.Shape().absarc(0, 0, 1, 0, Math.PI * 2);
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3;
    const w = new THREE.Path().absarc(Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0.27, 0, Math.PI * 2, true);
    shape.holes.push(w);
  }
  shape.holes.push(new THREE.Path().absarc(0, 0, 0.12, 0, Math.PI * 2, true));
  const flange = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 40 });
  const a = new THREE.Mesh(flange, metal);
  const bk = new THREE.Mesh(flange, metal);
  a.position.z = 0.1;
  bk.position.z = -0.13;
  const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.22, 48), tape);
  pack.rotation.x = Math.PI / 2;
  reel.add(a, bk, pack);
  return reel;
}

async function start() {
  const code = JSON.parse(canvas.dataset.code);
  const lines = JSON.parse(canvas.dataset.lines)
    .map((s) => String(s).toUpperCase())
    .filter(Boolean);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  try {
    await Promise.all([document.fonts.load('500 9px "IBM Plex Mono"'), document.fonts.load('600 10px "IBM Plex Mono"')]);
  } catch {
    /* fall back to the system monospace */
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const ROOM = new THREE.Color(0x17120d);
  const scene = new THREE.Scene();
  scene.background = ROOM;
  scene.fog = new THREE.Fog(ROOM, 11, 26);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  const look = new THREE.Vector3(1.2, 0.3, 0);

  // tungsten key light from high front-left; holes throw pinpricks of light onto the floor
  const key = new THREE.SpotLight(0xffc27a, 520, 40, Math.PI / 6.5, 0.55, 2);
  key.position.set(-5, 10, 7);
  key.target.position.set(1.5, -1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 4;
  key.shadow.camera.far = 30;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0x6d8f8b, 0x2a1a0c, 0.55));
  const rim = new THREE.PointLight(0xff8f3a, 60, 22, 2);
  rim.position.set(6, 3, -4);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: 0x3a3128, roughness: 0.92 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.6;
  floor.receiveShadow = true;
  scene.add(floor);

  // the far wall of consoles: out-of-focus lamps, one draw call
  const LAMPS = [];
  const lampPos = [];
  const lampCol = [];
  const panels = [
    [-9, 1.6, 10, 5],
    [-1.6, 2.4, 9, 4],
    [5.2, 1.2, 11, 6],
  ];
  const amber = new THREE.Color(0xffa22e);
  const red = new THREE.Color(0xff3b22);
  const white = new THREE.Color(0xfff0d0);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [x0, y0, cols, rows] of panels) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rand() < 0.18) continue;
        lampPos.push(x0 + c * 0.46, y0 + r * 0.46, -11);
        const hue = rand();
        const base = hue < 0.12 ? red : hue < 0.2 ? white : amber;
        const on = rand() < 0.55;
        LAMPS.push({ base, on, blink: rand() < 0.22, phase: rand() * 10, rate: 0.6 + rand() * 1.6 });
        lampCol.push(0, 0, 0);
      }
    }
  }
  const lampGeo = new THREE.BufferGeometry();
  lampGeo.setAttribute("position", new THREE.Float32BufferAttribute(lampPos, 3));
  const colAttr = new THREE.Float32BufferAttribute(lampCol, 3);
  lampGeo.setAttribute("color", colAttr);
  const lamps = new THREE.Points(
    lampGeo,
    new THREE.PointsMaterial({
      size: 0.85,
      map: lampSprite(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
  );
  scene.add(lamps);

  // tape drives on the far wall, turning in opposite directions
  const metal = new THREE.MeshStandardMaterial({ color: 0x8b8f8a, metalness: 0.7, roughness: 0.35 });
  const tape = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.6 });
  const reels = [tapeReel(metal, tape), tapeReel(metal, tape)];
  reels[0].position.set(-6.4, 3.4, -8.5);
  reels[1].position.set(-3.9, 3.4, -8.5);
  scene.add(...reels);
  const reelLight = new THREE.PointLight(0xffd29a, 14, 9, 2);
  reelLight.position.set(-4.6, 5.2, -5.5);
  scene.add(reelLight);

  // cards: a few distinct punched lines, reused round the stream
  const anis = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const mats = lines.slice(0, 10).map((text, i) => {
    const seq = "KG" + String((i + 1) * 100).padStart(6, "0");
    const line = text.padEnd(72).slice(0, 72) + seq;
    return cardCanvases(line, code, 2).map((c) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = anis;
      return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.82, side: THREE.FrontSide });
    });
  });
  const W = 3.2;
  const plane = new THREE.PlaneGeometry(W, (W * CH) / CW);
  const N = 26;
  const cards = [];
  for (let i = 0; i < N; i++) {
    const [front, back] = mats[i % mats.length];
    const card = new THREE.Group();
    const a = new THREE.Mesh(plane, front);
    const b = new THREE.Mesh(plane, back);
    b.rotation.y = Math.PI;
    a.castShadow = b.castShadow = true;
    a.receiveShadow = b.receiveShadow = true;
    card.add(a, b);
    card.userData = {
      u: i / N + (rand() - 0.5) * 0.02,
      wob: rand() * Math.PI * 2,
      dx: (rand() - 0.5) * 1.1,
      dy: (rand() - 0.5) * 0.7,
      dz: (rand() - 0.5) * 1.4,
    };
    scene.add(card);
    cards.push(card);
  }

  // the cascade: out of the dark upper left, sweeping down and forward past the light
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-7, 7.5, -9),
    new THREE.Vector3(-2.5, 4.2, -5),
    new THREE.Vector3(1.2, 2.0, -2),
    new THREE.Vector3(2.8, 0.4, 0.8),
    new THREE.Vector3(3.6, -0.9, 3.8),
    new THREE.Vector3(4.6, -2.2, 8.5),
  ]);
  const p = new THREE.Vector3();

  function place(t) {
    for (const card of cards) {
      const { u: u0, wob, dx, dy, dz } = card.userData;
      const u = (((u0 + t * 0.012) % 1) + 1) % 1;
      path.getPointAt(u, p);
      // spread widens as cards fall, so the deck loosens out of the hopper
      const s = 0.3 + u;
      card.position.set(p.x + dx * s, p.y + dy * s + Math.sin(t * 0.8 + wob) * 0.08, p.z + dz * s);
      // each card turns over a little more as it falls, with a slow flutter
      card.rotation.set(
        -1.25 + u * 1.55 + Math.sin(t * 0.7 + wob) * 0.22,
        0.75 - u * 1.25 + Math.sin(t * 0.5 + wob * 1.7) * 0.18,
        0.25 - u * 0.5 + Math.sin(t * 0.6 + wob * 0.6) * 0.14
      );
    }
    LAMPS.forEach((l, i) => {
      const lit = l.blink ? Math.sin(t * l.rate * 3 + l.phase) > 0.1 : l.on;
      const k = lit ? 1 : 0.07;
      colAttr.setXYZ(i, l.base.r * k, l.base.g * k, l.base.b * k);
    });
    colAttr.needsUpdate = true;
    reels[0].rotation.z = -t * 0.9;
    reels[1].rotation.z = t * 0.6;
  }

  // gentle parallax on pointer
  const aim = { x: 0, y: 0 };
  const cur = { x: 0, y: 0 };
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    aim.x = (e.clientX - r.left) / r.width - 0.5;
    aim.y = (e.clientY - r.top) / r.height - 0.5;
  });

  let base = new THREE.Vector3(0, 0.6, 13);
  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // narrow screens: pull back and centre the stream above the headline
    if (camera.aspect < 0.9) {
      base = new THREE.Vector3(1.4, 0.2, 20);
      look.set(1.4, -1.9, 0);
    } else {
      base = new THREE.Vector3(0, 0.6, 13);
      look.set(1.2, 0.3, 0);
    }
    camera.updateProjectionMatrix();
  }

  function aimCamera() {
    cur.x += (aim.x - cur.x) * 0.04;
    cur.y += (aim.y - cur.y) * 0.04;
    camera.position.set(base.x + cur.x * 1.2, base.y - cur.y * 0.7, base.z);
    camera.lookAt(look);
  }

  let t = 22;
  let last = 0;
  let raf = 0;
  let running = false;
  let onscreen = true;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    t += Math.min((now - last) / 1000, 0.05);
    last = now;
    place(t);
    aimCamera();
    renderer.render(scene, camera);
  }

  function still() {
    place(t);
    aimCamera();
    renderer.render(scene, camera);
  }

  function sync() {
    const go = !motion.matches && onscreen && !document.hidden;
    if (go && !running) {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!go && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
    if (!running) still();
  }

  new ResizeObserver(() => {
    resize();
    if (!running) still();
  }).observe(canvas);
  new IntersectionObserver(([e]) => {
    onscreen = e.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);

  resize();
  still();
  hero.classList.add("is-live");
  sync();
}
