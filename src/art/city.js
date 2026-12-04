// Nighttime Mexican border town: street canyon, plaza, lots of light sources, palms, telephone wires.
import * as THREE from 'three';
import { mulberry32, rand } from '../core/utils.js';
import { asphaltTex, concreteTex, stuccoTex, tileWallTex, posterTex, frondTex, glowTex, sandTex, bulletHoleTex, bloodTex } from './textures.js';

const flickers = [];
export function updateFlickers(t) {
  for (const f of flickers) {
    const n = Math.sin(t * f.spd + f.ph) * Math.sin(t * f.spd * 2.7 + f.ph * 1.3);
    f.mat.emissiveIntensity = f.base * (0.55 + 0.45 * Math.abs(n));
    if (f.light) f.light.intensity = f.baseLight * (0.6 + 0.4 * Math.abs(n));
  }
}

function lampPost(x, z, rot = 0, color = 0xffb861, broken = false) {
  const g = new THREE.Group();
  const poleM = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.6, metalness: 0.6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.10, 6.4, 8), poleM);
  pole.position.y = 3.2; pole.castShadow = true; g.add(pole);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), poleM);
  arm.rotation.z = Math.PI / 2; arm.position.set(-0.62, 6.3, 0); g.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.28), poleM);
  head.position.set(-1.2, 6.25, 0); g.add(head);
  const bulbM = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 4.5 });
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.2), bulbM);
  bulb.position.set(-1.2, 6.16, 0); g.add(bulb);
  const light = new THREE.PointLight(color, broken ? 40 : 110, 26, 1.6);
  light.position.set(-1.2, 5.9, 0);
  g.add(light);
  // glow billboard
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(`rgba(255,220,160,1)`, 'rgba(255,120,30,0)'), color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  spr.scale.set(2.2, 2.2, 1); spr.position.set(-1.2, 6.1, 0); g.add(spr);
  g.rotation.y = rot;
  if (!broken) {
    flickers.push({ mat: bulbM, base: 4.0, spd: 6 + Math.random() * 14, ph: Math.random() * 9, light, baseLight: 110 });
  }
  g.userData.light = light;
  return g;
}

function palmTree(x, z, h = 8, seed = 1) {
  const rnd = mulberry32(seed);
  const g = new THREE.Group();
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.95 });
  let py = 0;
  let lean = (rnd() - 0.5) * 0.3;
  const segs = 7;
  for (let i = 0; i < segs; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.012, 0.20 - i * 0.012, h / segs, 7), trunkM);
    seg.position.set(lean * i * 0.6, py + h / segs / 2, 0);
    seg.rotation.z = lean * 0.35;
    seg.castShadow = true;
    g.add(seg);
    py += h / segs;
  }
  const crown = new THREE.Group();
  crown.position.set(lean * segs * 0.6, h, 0);
  const frondM = new THREE.MeshStandardMaterial({ map: frondTex(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0x8fb480, roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.6), frondM);
    const a = (i / 9) * Math.PI * 2 + rnd();
    f.position.set(Math.cos(a) * 0.9, -0.3 - rnd() * 0.4, Math.sin(a) * 0.9);
    f.rotation.set(-0.9 + rnd() * 0.5, a, 0);
    crown.add(f);
  }
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.6), frondM);
    const a = rnd() * Math.PI * 2;
    f.position.set(Math.cos(a) * 0.4, 0.4, Math.sin(a) * 0.4);
    f.rotation.set(-0.2 + rnd() * 0.4, a, 0);
    crown.add(f);
  }
  g.add(crown);
  g.position.set(x, 0, z);
  return g;
}

function acUnit() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x9a9a92, roughness: 0.7, metalness: 0.3 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.45), m); b.castShadow = true; g.add(b);
  const fan = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14), new THREE.MeshStandardMaterial({ color: 0x2a2a2a }));
  fan.position.z = 0.23; g.add(fan);
  return g;
}

function wires(scene, points) {
  const mat = new THREE.LineBasicMaterial({ color: 0x0a0a0c, transparent: true, opacity: 0.85 });
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const sag = 0.6 + Math.random() * 0.4;
    const seg = 12;
    const geo = new THREE.BufferGeometry();
    const pos = [];
    for (let s = 0; s <= seg; s++) {
      const t = s / seg;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag;
      pos.push(x, y, z);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    scene.add(new THREE.Line(geo, mat));
  }
}

function building(scene, x, z, w, d, h, style, rnd) {
  const g = new THREE.Group();
  const colors = ['#b9a07c', '#a8825f', '#9c8b72', '#b58f6a', '#8a7f6e', '#c2a888', '#97806a'];
  const col = colors[Math.floor(rnd() * colors.length)];
  const useTile = rnd() < 0.18;
  const wallMat = new THREE.MeshStandardMaterial({ map: useTile ? tileWallTex() : stuccoTex(col, Math.floor(rnd() * 5) + 1), roughness: 0.95 });
  const wm = wallMat.clone();
  wm.map = wm.map.clone(); wm.map.needsUpdate = true;
  wm.map.repeat.set(Math.max(1, w / 4), Math.max(1, h / 4));
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm);
  body.position.y = h / 2;
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  // windows
  const winMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.2, metalness: 0.5 });
  const litColors = [0xffd591, 0xffc46b, 0x9fd0ff, 0xff9a4a];
  const floors = Math.max(1, Math.floor(h / 3.2));
  const cols = Math.max(1, Math.floor(w / 3.4));
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const lit = rnd() < 0.22;
      const lc = litColors[Math.floor(rnd() * litColors.length)];
      const m = lit ? new THREE.MeshStandardMaterial({ color: lc, emissive: lc, emissiveIntensity: 1.4, roughness: 0.3 }) : winMat;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.25, 0.08), m);
      const wx = -w / 2 + (c + 0.5) * (w / cols);
      const wy = 1.8 + f * 3.2;
      if (wy > h - 1) continue;
      win.position.set(wx, wy, d / 2 + 0.01);
      g.add(win);
      // shutters
      if (rnd() < 0.5) {
        const sm = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 });
        [-1, 1].forEach(s => {
          const sh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.3, 0.06), sm);
          sh.position.set(wx + s * 0.72, wy, d / 2 + 0.02);
          g.add(sh);
        });
      }
    }
  }
  // storefront
  if (h > 3) {
    const shopM = new THREE.MeshStandardMaterial({ color: 0xffdca8, emissive: 0xffb060, emissiveIntensity: 0.9, roughness: 0.4 });
    const shop = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 2.0, 0.08), shopM);
    shop.position.set(0, 1.2, d / 2 + 0.02);
    g.add(shop);
    if (rnd() < 0.6) {
      const light = new THREE.PointLight(0xffb060, 18, 9, 1.9);
      light.position.set(0, 2.6, d / 2 + 1.2);
      g.add(light);
    }
  }
  // awning
  if (rnd() < 0.55) {
    const awM = new THREE.MeshStandardMaterial({ color: [0x8a2020, 0x1e4a6a, 0x2a5a2a, 0x7a5a10][Math.floor(rnd() * 4)], roughness: 0.95, side: THREE.DoubleSide });
    const aw = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.08, 1.1), awM);
    aw.position.set(0, 2.7, d / 2 + 0.55);
    aw.rotation.x = 0.12;
    g.add(aw);
  }
  // posters
  if (rnd() < 0.5) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.5), new THREE.MeshStandardMaterial({ map: posterTex(Math.floor(rnd() * 3)), roughness: 0.95 }));
    p.position.set(-w / 2 + 1.2 + rnd() * (w - 2.4), 1.4 + rnd() * 1.5, d / 2 + 0.03);
    g.add(p);
  }
  // AC on roof or wall
  if (rnd() < 0.6) {
    const ac = acUnit();
    ac.position.set((rnd() - 0.5) * w * 0.6, h * 0.55, d / 2 + 0.28);
    g.add(ac);
  }
  // roof parapet
  const pm = new THREE.MeshStandardMaterial({ color: 0x6a6055, roughness: 1 });
  const par = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.5, d + 0.1), pm);
  par.position.y = h + 0.25; g.add(par);
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}

export function buildStreetScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080c16);
  scene.fog = new THREE.FogExp2(0x111a28, 0.012);

  // ---- ground ----
  const groundMat = new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: 0.95 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 220), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  // sidewalk strips
  const sideMat = new THREE.MeshStandardMaterial({ map: concreteTex('#6d6a60'), roughness: 0.95 });
  [-9.2, 9.2].forEach(x => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(5, 0.18, 200), sideMat);
    sw.position.set(x, 0.09, 0);
    sw.receiveShadow = true;
    scene.add(sw);
  });
  // road center wear
  const road = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 200), new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: 0.9, color: 0x9aa0a8 }));
  road.rotation.x = -Math.PI / 2; road.position.y = 0.005; scene.add(road);

  const rnd = mulberry32(1997);

  // ---- buildings both sides ----
  for (let side = -1; side <= 1; side += 2) {
    let z = 92;
    while (z > -105) {
      const w = 7 + rnd() * 8;
      const d = 8 + rnd() * 7;
      const h = 4 + rnd() * 9 + (rnd() < 0.2 ? 6 : 0);
      const zc = z - w / 2;
      building(scene, side * (12.8 + d / 2), zc, w, d, h, rnd, rnd);
      // occasional alley
      z -= w + (rnd() < 0.18 ? 4 : 0.6);
    }
  }
  // end of street: big plaza wall / church front
  building(scene, 0, -118, 34, 12, 12, 0, rnd);
  building(scene, 0, 100, 30, 10, 9, 0, rnd);

  // ---- sidewalks, lamps, palms, wires ----
  const lampPositions = [];
  for (let z = 85; z > -95; z -= 17) {
    const s = (Math.round(z / 17) % 2 === 0) ? 1 : -1;
    const x = s * 8.4;
    const lamp = lampPost(x, z, s > 0 ? Math.PI : 0, 0xffb861, rnd() < 0.1);
    scene.add(lamp);
    lampPositions.push({ x, z });
  }
  for (let z = 70; z > -90; z -= 24) {
    scene.add(palmTree(-11 + rnd() * 2, z + rnd() * 6, 7 + rnd() * 4, Math.floor(rnd() * 100)));
    scene.add(palmTree(11 - rnd() * 2, z - 8 + rnd() * 6, 7 + rnd() * 4, Math.floor(rnd() * 100)));
  }
  wires(scene, lampPositions.filter((p, i) => i % 2 === 0).map(p => ({ x: p.x, y: 6.2, z: p.z })));
  wires(scene, lampPositions.filter((p, i) => i % 2 === 1).map(p => ({ x: p.x, y: 6.0, z: p.z })));

  // ---- street props ----
  const propRnd = mulberry32(555);
  // barricades and sandbags near the meeting point
  function barricade(x, z, rotY = 0) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.9, metalness: 0.4 });
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), m); legL.position.set(-0.75, 0.5, 0);
    const legR = legL.clone(); legR.position.x = 0.75;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.28, 0.06), new THREE.MeshStandardMaterial({ color: 0xc9a13b, roughness: 0.8 }));
    bar.position.y = 0.85;
    const bar2 = bar.clone(); bar2.position.y = 0.45;
    g.add(legL, legR, bar, bar2);
    // hazard stripes
    for (let i = -2; i <= 2; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.29, 0.062), new THREE.MeshStandardMaterial({ color: 0x1a1a1a }));
      s.position.set(i * 0.32, 0.85, 0.005); s.rotation.z = 0.4; g.add(s);
    }
    // blinking light
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshStandardMaterial({ color: 0xff4000, emissive: 0xff2000, emissiveIntensity: 3 }));
    bl.position.set(0.7, 1.05, 0); g.add(bl);
    const l = new THREE.PointLight(0xff3010, 22, 7, 1.8); l.position.copy(bl.position); g.add(l);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    return g;
  }
  function sandbagWall(x, z, len, rotY = 0) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0x6b5c42, roughness: 1 });
    const n = Math.max(1, Math.round(len / 0.7));
    for (let i = 0; i < n; i++) {
      for (let r = 0; r < 2; r++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.36, 7, 5), m);
        s.scale.set(1, 0.55, 0.7);
        s.position.set(-len / 2 + (i + 0.5) * (len / n) + (r ? 0.18 : 0), 0.2 + r * 0.32, 0);
        s.castShadow = true;
        g.add(s);
      }
    }
    g.position.set(x, 0, z); g.rotation.y = rotY;
    scene.add(g);
    return g;
  }
  // Police perimeter around the protest corner
  const barricades = [];
  barricades.push(barricade(-6, 8, 0));
  barricades.push(barricade(-2, 9.2, -0.2));
  barricades.push(barricade(3, 9.0, 0.2));
  barricades.push(barricade(7, 8.2, 0));
  barricades.push(barricade(-8.5, 2, Math.PI / 2));
  barricades.push(barricade(8.5, 2, Math.PI / 2));
  sandbagWall(-9.2, 6, 3.4, Math.PI / 2);
  sandbagWall(9.2, 5.5, 3.4, Math.PI / 2);
  sandbagWall(0, -14, 4.5, 0);

  // crashed police car
  const policeCarRef = { crashed: null };
  // (vehicle added by scene script — keeps city decoupled)

  // trash / debris clusters
  function dumpster(x, z, rot = 0) {
    const m = new THREE.MeshStandardMaterial({ color: 0x2a4a34, roughness: 0.9, metalness: 0.3 });
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.3, 1.1), m); b.position.y = 0.75; b.castShadow = true; g.add(b);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.1, 1.15), new THREE.MeshStandardMaterial({ color: 0x1e3626, metalness: 0.4, roughness: 0.7 }));
    lid.position.y = 1.44; lid.rotation.z = 0.06; g.add(lid);
    g.position.set(x, 0, z); g.rotation.y = rot;
    scene.add(g);
  }
  dumpster(-10.2, -6, 0.1);
  dumpster(10.4, 14, -0.2);
  function trashPile(x, z) {
    for (let i = 0; i < 7; i++) {
      const s = 0.12 + propRnd() * 0.2;
      const m = new THREE.MeshStandardMaterial({ color: [0x8a8070, 0x5a5040, 0x3a4a5a][Math.floor(propRnd() * 3)], roughness: 1 });
      const p = new THREE.Mesh(new THREE.BoxGeometry(s * 1.6, s, s * 1.3), m);
      p.position.set(x + (propRnd() - 0.5) * 1.2, s / 2, z + (propRnd() - 0.5) * 1.2);
      p.rotation.y = propRnd() * 3;
      p.castShadow = true;
      scene.add(p);
    }
  }
  for (let i = 0; i < 8; i++) trashPile(-8 + propRnd() * 16, -70 + propRnd() * 140);

  // protest props: banners, candles, tires
  function banner(x, z, rotY, text = 'FUERA') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const cx = c.getContext('2d');
    cx.fillStyle = '#c9bda0'; cx.fillRect(0, 0, 256, 96);
    cx.fillStyle = '#7a1a14'; cx.font = 'bold 60px Oswald, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(text, 128, 50);
    cx.strokeStyle = 'rgba(60,40,20,0.5)'; cx.lineWidth = 3; cx.strokeRect(2, 2, 252, 92);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 1 }));
    m.position.set(x, 1.1, z); m.rotation.y = rotY;
    scene.add(m);
    // sticks
    const stickM = new THREE.MeshStandardMaterial({ color: 0x5a4228 });
    [-1.1, 1.1].forEach(dx => {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.8, 5), stickM);
      s.position.set(x + Math.cos(rotY) * dx, 1.0, z - Math.sin(rotY) * dx);
      s.rotation.z = 0.08;
      scene.add(s);
    });
  }
  banner(-1.5, -8, -0.12, 'FUERA');
  banner(2.2, -7.5, 0.18, 'JUSTICIA');
  banner(-4.5, -12, 0.05, 'NO MAS');
  // candles cluster (small emissive dots)
  const candleM = new THREE.MeshBasicMaterial({ color: 0xffc060 });
  for (let i = 0; i < 26; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.12 + Math.random() * 0.08, 5), candleM);
    c.position.set(-3.5 + Math.random() * 7, 0.08, -10 + Math.random() * 4);
    scene.add(c);
  }
  const candleLight = new THREE.PointLight(0xffa040, 40, 10, 1.7);
  candleLight.position.set(0, 0.6, -8);
  scene.add(candleLight);

  // bonfire in a barrel near the perimeter
  {
    const bx = -7.2, bz = -2.4;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.9, metalness: 0.4 }));
    barrel.position.set(bx, 0.45, bz); barrel.castShadow = true; scene.add(barrel);
    const fireM = new THREE.MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 7), fireM);
    fire.position.set(bx, 1.15, bz); scene.add(fire);
    const fl = new THREE.PointLight(0xff8020, 60, 14, 1.8);
    fl.position.set(bx, 1.4, bz); scene.add(fl);
    scene.userData.fire = { fire, fl, bx, bz };
  }

  // ---- blood pool (cartel boss murder site) ----
  const blood = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshStandardMaterial({ map: bloodTex(), transparent: true, depthWrite: false, roughness: 0.4 }));
  blood.rotation.x = -Math.PI / 2; blood.position.set(3.2, 0.012, -11.5);
  scene.add(blood);

  // ---- lighting: moon + strong atmosphere ----
  const hemi = new THREE.HemisphereLight(0x50688c, 0x241a12, 0.6);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0x9ab4ff, 0.6);
  moon.position.set(-30, 60, 40);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -40; moon.shadow.camera.right = 40;
  moon.shadow.camera.top = 40; moon.shadow.camera.bottom = -40;
  moon.shadow.camera.far = 160;
  moon.shadow.bias = -0.0006;
  scene.add(moon);
  // warm bounce from street lamps
  const warm = new THREE.DirectionalLight(0xff9a4a, 0.35);
  warm.position.set(10, 8, -10);
  scene.add(warm);

  // ---- sky dome with stars + moon ----
  const skyGeo = new THREE.SphereGeometry(300, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vP; uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec3 d = normalize(vP);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 top = vec3(0.015,0.03,0.09);
        vec3 mid = vec3(0.05,0.09,0.18);
        vec3 hor = vec3(0.32,0.16,0.10);
        vec3 col = mix(hor, mid, smoothstep(0.0,0.35,h));
        col = mix(col, top, smoothstep(0.3,0.9,h));
        // horizon glow (city lights)
        col += vec3(0.28,0.12,0.05) * pow(1.0 - abs(d.y), 12.0) * 0.7;
        // stars
        vec2 uv = vec2(atan(d.z,d.x)*3.0, d.y*7.0);
        vec2 gid = floor(uv*40.0);
        float r = hash(gid);
        if (r > 0.996 && d.y > 0.12) {
          float tw = 0.6 + 0.4*sin(uTime*2.0 + r*100.0);
          col += vec3(1.0,0.95,0.85) * tw * smoothstep(0.35,0.0,length(fract(uv*40.0)-0.5)) * (d.y*1.5);
        }
        // moon
        vec3 moonDir = normalize(vec3(-0.4, 0.7, 0.5));
        float md = dot(d, moonDir);
        if (md > 0.995) col += vec3(1.0,0.95,0.85)*2.0;
        col += vec3(0.4,0.45,0.6) * pow(max(md,0.0), 60.0) * 0.5;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);
  scene.userData.sky = skyMat;

  // distant hills
  const hillMat = new THREE.MeshBasicMaterial({ color: 0x0a0f18 });
  for (let i = 0; i < 3; i++) {
    const hill = new THREE.Mesh(new THREE.PlaneGeometry(400, 60), hillMat);
    hill.position.set(0, 20, -200 - i * 30);
    hill.rotation.y = 0;
    scene.add(hill);
  }

  // dust motes in the air
  const moteCount = 240;
  const moteGeo = new THREE.BufferGeometry();
  const mp = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    mp[i * 3] = (Math.random() - 0.5) * 40;
    mp[i * 3 + 1] = Math.random() * 8;
    mp[i * 3 + 2] = (Math.random() - 0.5) * 120;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const moteMat = new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.035, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  scene.userData.updateEnv = (dt, t) => {
    updateFlickers(t);
    if (skyMat) skyMat.uniforms.uTime.value = t;
    const fire = scene.userData.fire;
    if (fire) {
      const ff = 1 + Math.sin(t * 13) * 0.25 + Math.sin(t * 23.7) * 0.15;
      fire.fire.scale.set(1 + Math.sin(t * 9) * 0.1, ff, 1);
      fire.fl.intensity = 58 * ff;
    }
    const pos = moteGeo.attributes.position;
    for (let i = 0; i < moteCount; i++) {
      pos.array[i * 3 + 1] += dt * (0.05 + (i % 5) * 0.02);
      pos.array[i * 3] += Math.sin(t * 0.4 + i) * dt * 0.08;
      if (pos.array[i * 3 + 1] > 8.5) pos.array[i * 3 + 1] = 0.2;
    }
    pos.needsUpdate = true;
    // street lamp light culling by distance to camera
    if (scene.userData.camera) {
      const cp = scene.userData.camera.position;
      scene.traverse(o => { if (o.userData.light && o.userData.light.isPointLight) { const l = o.userData.light; const wp = new THREE.Vector3(); l.getWorldPosition(wp); l.visible = wp.distanceTo(cp) < 60; } });
    }
  };
  return scene;
}

// Add bullet decals helper
const decalGeo = new THREE.PlaneGeometry(0.16, 0.16);
export function addBulletHole(scene, point, normal, size = 1) {
  const m = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ map: bulletHoleTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.position.copy(point).addScaledVector(normal, 0.012);
  m.lookAt(point.clone().add(normal));
  m.scale.setScalar(size * (0.8 + Math.random() * 0.5));
  m.rotateZ(Math.random() * 6.28);
  scene.add(m);
  setTimeout(() => { scene.remove(m); m.material.dispose(); }, 20000);
}

// Plaza used for the Testudo defense — a wider open square with cover
export function buildPlazaScene() {
  const scene = buildStreetScene();
  // clear some space: add a raised plaza platform at position, plus planter walls for cover
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 0.25, 40), new THREE.MeshStandardMaterial({ map: concreteTex('#7a7264'), roughness: 0.95 }));
  platform.position.set(0, 0.12, -58);
  platform.receiveShadow = true;
  scene.add(platform);
  return scene;
}
