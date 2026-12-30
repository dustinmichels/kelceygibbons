// A glass-and-brass armillary sphere whose rings are engraved with the homeTicker interests.
// Pure decoration: the same interests are listed in the HTML wall label beside it.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const stage = document.querySelector("[data-armillary]");
const canvas = stage?.querySelector("canvas");

if (stage && canvas) init().catch((err) => console.warn("armillary:", err));

async function init() {
  const rings = JSON.parse(stage.dataset.rings || "[]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return; // no WebGL: the CSS still life stays
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const target = new THREE.Vector3(0, -0.05, 0);

  // ---- light: one warm lamp, an oxblood rim, a glow at the heart ----
  const lamp = new THREE.SpotLight(0xffd39a, 60, 20, 0.5, 0.85, 1.6);
  lamp.position.set(-2.6, 5, 3.4);
  lamp.target.position.set(0, -1, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.radius = 6;
  lamp.shadow.bias = -0.0004;
  scene.add(lamp, lamp.target);

  const rim = new THREE.DirectionalLight(0xff7c63, 1.4);
  rim.position.set(3, 1.5, -4);
  scene.add(rim);

  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a15a, metalness: 1, roughness: 0.3 });
  const darkBrass = new THREE.MeshStandardMaterial({ color: 0x8a6430, metalness: 1, roughness: 0.42 });

  // ---- the floor of the case catches a soft shadow; the CSS gradient shows through ----
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.ShadowMaterial({ color: 0x0a0204, opacity: 0.55 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.92;
  floor.receiveShadow = true;
  scene.add(floor);

  const shadowed = (m) => ((m.castShadow = true), m);
  const ringFrame = (r, tube = 0.016, mat = brass) =>
    shadowed(new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 160), mat));

  // ---- pedestal: a turned brass foot and column ----
  const profile = [
    [0, -1.92], [0.62, -1.92], [0.62, -1.86], [0.5, -1.82], [0.46, -1.74],
    [0.3, -1.68], [0.14, -1.6], [0.09, -1.5], [0.075, -1.42], [0.11, -1.38], [0.07, -1.33], [0, -1.33],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  scene.add(shadowed(new THREE.Mesh(new THREE.LatheGeometry(profile, 64), darkBrass)));

  const sphere = new THREE.Group();
  scene.add(sphere);

  // fixed meridian (vertical) and broad horizon ring
  const meridian = ringFrame(1.3, 0.028);
  sphere.add(meridian);
  const horizon = shadowed(new THREE.Mesh(new THREE.RingGeometry(1.36, 1.5, 160, 1), darkBrass));
  horizon.material = darkBrass.clone();
  horizon.material.side = THREE.DoubleSide;
  horizon.material.map = degreeTexture();
  horizon.rotation.x = -Math.PI / 2;
  sphere.add(horizon, flatRing(1.36), flatRing(1.5));

  function flatRing(r) {
    const m = ringFrame(r, 0.01);
    m.rotation.x = Math.PI / 2;
    return m;
  }

  // the turning world: tilted like the earth's axis
  const world = new THREE.Group();
  world.rotation.z = THREE.MathUtils.degToRad(23.4);
  sphere.add(world);

  const axis = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.75, 12), brass));
  world.add(axis);
  for (const s of [1, -1]) {
    const finial = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 16), brass));
    finial.position.y = 1.39 * s;
    world.add(finial);
  }

  // glass globe with a lamp inside
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 64, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0xfff1dc, metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.4, ior: 1.45,
      clearcoat: 1, clearcoatRoughness: 0.05, attenuationColor: 0xd9a066, attenuationDistance: 3,
    })
  );
  world.add(glass);
  const ember = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 32, 16),
    new THREE.MeshStandardMaterial({ color: 0xffc070, emissive: 0xffa040, emissiveIntensity: 2.2 })
  );
  world.add(ember);
  const glow = new THREE.PointLight(0xffb566, 2.2, 3.5, 2);
  world.add(glow);

  // engraved bands, one per interest, nested so they never touch
  await document.fonts.load('600 40px "Cormorant Garamond"').catch(() => {});
  const tilts = [
    [0.0, 0, 0.0],
    [Math.PI / 2, 0, 0.42],
    [1.1, 0.5, -0.6],
    [0.35, -0.9, 1.1],
  ];
  const bands = rings.slice(0, 6).map((label, i) => {
    const r = 1.12 - i * 0.15;
    const g = new THREE.Group();
    const [x, y, z] = tilts[i % tilts.length];
    g.rotation.set(x, y, z);
    const spin = new THREE.Group();
    spin.add(band(label, r, 0.1));
    g.add(spin);
    world.add(g);
    return { spin, g, speed: (i % 2 ? -1 : 1) * (0.05 + i * 0.018) };
  });

  function band(label, r, h) {
    const group = new THREE.Group();
    const map = engravedTexture(label, r, h);
    const mat = new THREE.MeshStandardMaterial({
      map, bumpMap: map, bumpScale: 1.6, metalness: 0.95, roughness: 0.34, side: THREE.DoubleSide,
    });
    group.add(shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 192, 1, true), mat)));
    for (const s of [1, -1]) {
      const edge = ringFrame(r, 0.009);
      edge.rotation.x = Math.PI / 2;
      edge.position.y = (h / 2) * s;
      group.add(edge);
    }
    return group;
  }

  function engravedTexture(label, r, h) {
    const W = 4096;
    const H = Math.round((W * h) / (2 * Math.PI * r));
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const x = c.getContext("2d");
    const grad = x.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#9c7538");
    grad.addColorStop(0.5, "#d8b571");
    grad.addColorStop(1, "#9c7538");
    x.fillStyle = grad;
    x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(60,30,10,.55)";
    x.fillRect(0, 3, W, 1.5);
    x.fillRect(0, H - 4.5, W, 1.5);

    const size = H * 0.5;
    x.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`;
    x.textBaseline = "middle";
    if ("letterSpacing" in x) x.letterSpacing = `${size * 0.22}px`;
    const text = label.toUpperCase();
    const textW = x.measureText(text).width;
    const unit = textW + size * 2.4;
    const n = Math.max(1, Math.floor(W / unit));
    const step = W / n;
    for (let i = 0; i < n; i++) {
      const tx = i * step + size * 1.2;
      x.fillStyle = "rgba(255,236,190,.45)"; // highlight on the lower lip of the cut
      x.fillText(text, tx, H / 2 + 1.5);
      x.fillStyle = "#3b2312";
      x.fillText(text, tx, H / 2);
      // a small lozenge between repetitions
      const dx = tx - (step - textW) / 2;
      x.save();
      x.translate(dx, H / 2);
      x.rotate(Math.PI / 4);
      x.fillRect(-size * 0.11, -size * 0.11, size * 0.22, size * 0.22);
      x.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }

  function degreeTexture() {
    // RingGeometry UVs are planar, so draw the ticks radially on a square canvas
    const S = 1024;
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const x = c.getContext("2d");
    x.fillStyle = "#b8914f";
    x.fillRect(0, 0, S, S);
    x.translate(S / 2, S / 2);
    x.strokeStyle = "rgba(50,25,8,.7)";
    const k = S / 2 / 1.5; // canvas px per world unit
    for (let d = 0; d < 360; d += 2) {
      const long = d % 10 === 0;
      x.lineWidth = long ? 2 : 1;
      x.beginPath();
      x.moveTo(1.5 * k - 2, 0);
      x.lineTo((long ? 1.42 : 1.46) * k, 0);
      x.stroke();
      x.rotate(THREE.MathUtils.degToRad(2));
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // ---- dust in the lamp beam ----
  const DUST = 220;
  const pos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 4.5;
    pos[i * 3 + 1] = Math.random() * 4 - 2;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 3;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      size: 0.022, map: softDot(), color: 0xffd9a0, transparent: true, opacity: 0.55,
      depthWrite: false, blending: THREE.AdditiveBlending,
    })
  );
  scene.add(dust);

  function softDot() {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }

  // ---- framing ----
  let dist = 8;
  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // fit a ~1.75 radius around the object on the narrower axis
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    dist = 2.05 / Math.sin(Math.min(vfov, hfov) / 2);
    camera.updateProjectionMatrix();
    if (!running) frame(lastT);
  }

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  stage.addEventListener("pointermove", (e) => {
    const b = stage.getBoundingClientRect();
    pointer.tx = ((e.clientX - b.left) / b.width - 0.5) * 2;
    pointer.ty = ((e.clientY - b.top) / b.height - 0.5) * 2;
  });
  stage.addEventListener("pointerleave", () => (pointer.tx = pointer.ty = 0));

  let lastT = 18; // a composed resting pose for the still frame
  function frame(t) {
    lastT = t;
    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;
    const a = 0.55 + Math.sin(t * 0.045) * 0.32 + pointer.x * 0.12;
    const elev = 0.32 + Math.sin(t * 0.031) * 0.06 - pointer.y * 0.06;
    camera.position.set(Math.sin(a) * dist * Math.cos(elev), Math.sin(elev) * dist, Math.cos(a) * dist * Math.cos(elev));
    camera.lookAt(target);

    world.rotation.y = t * 0.06;
    for (const b of bands) b.spin.rotation.y = t * b.speed;
    glow.intensity = 2.2 + Math.sin(t * 0.7) * 0.25;

    const p = dustGeo.attributes.position.array;
    for (let i = 0; i < DUST; i++) {
      p[i * 3 + 1] += 0.0016;
      p[i * 3] += Math.sin(t * 0.3 + i) * 0.0006;
      if (p[i * 3 + 1] > 2) p[i * 3 + 1] = -2;
    }
    dustGeo.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);
  }

  // ---- run only while visible, and not at all under reduced motion ----
  let running = false;
  let visible = true;
  let raf = 0;
  const clock = new THREE.Clock(false);
  let elapsed = lastT;

  function loop() {
    elapsed += Math.min(clock.getDelta(), 0.05);
    frame(elapsed);
    raf = requestAnimationFrame(loop);
  }
  function update() {
    const should = visible && !document.hidden && !reduce.matches;
    if (should && !running) {
      running = true;
      clock.start();
      clock.getDelta();
      raf = requestAnimationFrame(loop);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    update();
  }).observe(stage);
  document.addEventListener("visibilitychange", update);
  reduce.addEventListener("change", () => {
    update();
    if (!running) frame(lastT);
  });

  resize();
  frame(lastT);
  stage.classList.add("is-live");
  update();
}
