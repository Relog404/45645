// Low-poly vehicles with wheels that turn, lights, and the Bell 206 helicopter (procedural + rotors).
import * as THREE from 'three';
import { rand } from '../core/utils.js';

const dark = () => new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.9 });
const glass = () => new THREE.MeshStandardMaterial({ color: 0x0a1418, roughness: 0.12, metalness: 0.85, envMapIntensity: 1.4 });
const chrome = () => new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.25, metalness: 0.9 });

function box(w, h, d, m) { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.castShadow = true; x.receiveShadow = true; return x; }
function wheel(r, w, m) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), m);
  t.rotation.z = Math.PI / 2; t.castShadow = true;
  g.add(t);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 10), chrome());
  hub.rotation.z = Math.PI / 2; g.add(hub);
  return g;
}

// Cartel pickup truck (taco / valkiri vibe, 2000s pickup)
export function createPickup(color = 0x3a3f38) {
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.35 });
  const bodyY = 0.78;
  const frame = box(2.0, 0.35, 5.2, dark()); frame.position.y = bodyY - 0.25; root.add(frame);
  const cab = box(1.95, 0.72, 2.2, paint); cab.position.set(0, bodyY + 0.32, -0.55); root.add(cab);
  const hood = box(1.9, 0.42, 1.7, paint); hood.position.set(0, bodyY + 0.05, 1.55); root.add(hood);
  const bed = box(1.9, 0.55, 2.3, paint); bed.position.set(0, bodyY + 0.20, -2.2); root.add(bed);
  // bed walls
  const wallL = box(0.08, 0.5, 2.3, paint); wallL.position.set(-0.91, bodyY + 0.42, -2.2); root.add(wallL);
  const wallR = wallL.clone(); wallR.position.x = 0.91; root.add(wallR);
  const tail = box(1.9, 0.5, 0.08, paint); tail.position.set(0, bodyY + 0.42, -3.32); root.add(tail);
  // windows
  const ws = box(1.72, 0.5, 0.06, glass()); ws.position.set(0, bodyY + 0.5, 0.55); ws.rotation.x = -0.28; root.add(ws);
  const sideL = box(0.05, 0.42, 1.7, glass()); sideL.position.set(-0.95, bodyY + 0.5, -0.5); root.add(sideL);
  const sideR = sideL.clone(); sideR.position.x = 0.95; root.add(sideR);
  // grille & lights
  const grille = box(1.7, 0.22, 0.06, chrome()); grille.position.set(0, bodyY + 0.06, 2.42); root.add(grille);
  const hlM = new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffd9a0, emissiveIntensity: 2.2 });
  [-0.7, 0.7].forEach(x => { const hl = box(0.28, 0.16, 0.05, hlM); hl.position.set(x, bodyY + 0.10, 2.43); root.add(hl); });
  const tlM = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a08, emissiveIntensity: 2.4 });
  [-0.75, 0.75].forEach(x => { const tl = box(0.26, 0.3, 0.05, tlM); tl.position.set(x, bodyY + 0.35, -3.37); root.add(tl); });
  // bull bar
  const bar = box(1.8, 0.08, 0.08, chrome()); bar.position.set(0, bodyY - 0.12, 2.55); root.add(bar);
  [-0.8, 0.8].forEach(x => { const v = box(0.08, 0.42, 0.08, chrome()); v.position.set(x, bodyY + 0.05, 2.55); root.add(v); });
  // wheels
  const wheelM = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.95 });
  const ws4 = [];
  [[-0.95, 1.7], [0.95, 1.7], [-0.95, -1.9], [0.95, -1.9]].forEach(([x, z]) => {
    const w = wheel(0.46, 0.34, wheelM); w.position.set(x, 0.46, z); root.add(w); ws4.push(w);
  });
  // roof lights for cartel look
  const barLight = box(1.4, 0.1, 0.12, dark()); barLight.position.set(0, bodyY + 0.74, -0.1); root.add(barLight);
  [0xffffff, 0xffcc66, 0xffffff, 0xff8844].forEach((c, i) => {
    const l = box(0.16, 0.1, 0.1, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.8 }));
    l.position.set(-0.5 + i * 0.33, bodyY + 0.84, -0.1); root.add(l);
  });
  root.userData.wheels = ws4;
  root.userData.roll = (dist) => { ws4.forEach(w => w.rotation.x -= dist / 0.46); };
  return root;
}

// Police interceptor (for Mexicali PD patrols, dead in the street)
export function createPoliceCar() {
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xe6e8ea, roughness: 0.35, metalness: 0.3 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x11284a, roughness: 0.4, metalness: 0.3 });
  const bodyM = box(1.95, 0.55, 4.6, paint); bodyM.position.y = 0.72; root.add(bodyM);
  const cab = box(1.8, 0.55, 2.2, blue); cab.position.set(0, 1.2, -0.2); root.add(cab);
  const stripe = box(1.97, 0.18, 4.6, blue); stripe.position.y = 0.72; root.add(stripe);
  const ws = box(1.66, 0.46, 0.06, glass()); ws.position.set(0, 1.24, 0.92); ws.rotation.x = -0.35; root.add(ws);
  const lightbar = box(1.2, 0.12, 0.3, dark()); lightbar.position.set(0, 1.54, -0.15); root.add(lightbar);
  const redM = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 0.4 });
  const blueM = new THREE.MeshStandardMaterial({ color: 0x2040ff, emissive: 0x2040ff, emissiveIntensity: 0.4 });
  const rl = box(0.5, 0.12, 0.26, redM); rl.position.set(-0.3, 1.56, -0.15); root.add(rl);
  const bl = box(0.5, 0.12, 0.26, blueM); bl.position.set(0.3, 1.56, -0.15); root.add(bl);
  const wheelM = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.95 });
  [[-0.92, 1.5], [0.92, 1.5], [-0.92, -1.5], [0.92, -1.5]].forEach(([x, z]) => {
    const w = wheel(0.4, 0.3, wheelM); w.position.set(x, 0.4, z); root.add(w);
  });
  root.userData.lights = { redM, blueM };
  return root;
}

// Bell 206 Jet Ranger style helicopter. Rotor spins via userData.update(dt)
export function createHelicopter(opts = {}) {
  const root = new THREE.Group();
  const paintC = opts.color ?? 0x233447;
  const paint = new THREE.MeshStandardMaterial({ color: paintC, roughness: 0.38, metalness: 0.42 });
  const accent = new THREE.MeshStandardMaterial({ color: opts.accent ?? 0xd8d4c8, roughness: 0.4, metalness: 0.3 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2c3b4c, roughness: 0.35, metalness: 0.5 });
  const body = new THREE.Group();
  root.add(body);
  // main cabin: rounded capsule
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 16), bodyMat);
  cabin.scale.set(1.0, 0.92, 1.75);
  cabin.position.set(0, 0.15, 0.2);
  cabin.castShadow = true;
  body.add(cabin);
  // glass bubble front
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), glass());
  bubble.scale.set(0.98, 0.85, 1.1);
  bubble.position.set(0, 0.34, 1.0);
  bubble.rotation.x = 0.25;
  body.add(bubble);
  // side door frames (open door on one side for the epic "no doors" scene)
  const doorL = box(0.05, 0.95, 1.0, accent); doorL.position.set(-1.19, 0.10, 0.35); body.add(doorL);
  if (!opts.noDoors) {
    const doorR = box(0.05, 0.95, 1.0, accent); doorR.position.set(1.19, 0.10, 0.35); body.add(doorR);
  }
  // tail boom
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, 3.6, 10), paint);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 0.22, -2.6);
  boom.castShadow = true;
  body.add(boom);
  // tail fin
  const fin = box(0.08, 1.1, 0.55, paint); fin.position.set(0, 0.65, -4.25); fin.rotation.x = -0.25; body.add(fin);
  const stab = box(1.0, 0.06, 0.3, paint); stab.position.set(0, 0.22, -4.05); body.add(stab);
  // skids
  const skidM = chrome();
  [-0.75, 0.75].forEach(x => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.6, 8), skidM);
    skid.rotation.x = Math.PI / 2; skid.position.set(x, -1.05, 0.2); body.add(skid);
    [-0.7, 0.7].forEach(z => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6), skidM);
      strut.position.set(x * 0.8, -0.8, z + 0.2); strut.rotation.z = x > 0 ? -0.5 : 0.5; body.add(strut);
    });
  });
  // rotor mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 8), chrome());
  mast.position.set(0, 1.25, 0.15); body.add(mast);
  // main rotor
  const rotor = new THREE.Group();
  rotor.position.set(0, 1.55, 0.15);
  for (let i = 0; i < 2; i++) {
    const blade = box(0.22, 0.035, 5.2, dark());
    blade.rotation.y = i * Math.PI / 2;
    rotor.add(blade);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 8), chrome());
  rotor.add(hub);
  body.add(rotor);
  // blur disc
  const discMat = new THREE.MeshBasicMaterial({ color: 0x8899aa, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.RingGeometry(0.4, 2.6, 32), discMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(0, 1.6, 0.15);
  body.add(disc);
  // tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.1, 0.62, -4.25);
  for (let i = 0; i < 2; i++) {
    const b = box(0.03, 0.9, 0.12, dark());
    b.rotation.x = i * Math.PI / 2;
    tailRotor.add(b);
  }
  body.add(tailRotor);
  // nav lights + spotlight
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: 4 }));
  navR.position.set(-1.25, 0.2, 0.3); body.add(navR);
  const navG = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshStandardMaterial({ color: 0x20ff40, emissive: 0x20ff40, emissiveIntensity: 4 }));
  navG.position.set(1.25, 0.2, 0.3); body.add(navG);
  const spot = new THREE.SpotLight(0xfff2cc, 60, 60, 0.5, 0.4, 1.2);
  spot.position.set(0, -0.3, 1.5);
  spot.target.position.set(0, -12, 14);
  body.add(spot, spot.target);

  let rotorSpeed = 22;
  root.userData = {
    body, rotor, tailRotor, disc, rotorSpeed, spin: 0,
    setNoDoors(v) { if (doorL) doorL.visible = !v; },
    update(dt) {
      rotor.rotation.y += rotorSpeed * dt;
      tailRotor.rotation.x += rotorSpeed * 1.6 * dt;
      const blur = Math.min(1, rotor.rotation.y * 4);
      discMat.opacity = 0.18 * blur;
      rotor.children[0].visible = true;
    },
    setRotor(v) { rotorSpeed = v; discMat.opacity = v > 8 ? 0.16 : 0; },
  };
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return root;
}

// Cartel technical: pickup + mounted gunner
export function createTechnical() {
  const root = createPickup(0x4a4438);
  const gunBase = new THREE.Group();
  gunBase.position.set(0, 1.4, -2.2);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 8), dark());
  gunBase.add(post);
  const gunBody = box(0.18, 0.18, 1.2, new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: 0.7, roughness: 0.4 }));
  gunBody.position.set(0, 0.3, -0.4);
  gunBase.add(gunBody);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 8), chrome());
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.3, -1.3);
  gunBase.add(barrel);
  root.add(gunBase);
  root.userData.gunMount = gunBase;
  return root;
}

// Small army truck for evac
export function createEvacTruck() {
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0x3b4432, roughness: 0.7, metalness: 0.2 });
  const cab = box(2.4, 1.5, 2.2, paint); cab.position.set(0, 1.35, 2.6); root.add(cab);
  const bed = box(2.5, 0.9, 4.6, paint); bed.position.set(0, 1.0, -1.2); root.add(bed);
  const canvasM = new THREE.MeshStandardMaterial({ color: 0x4a4f3a, roughness: 0.95 });
  const canvas = box(2.45, 1.3, 4.4, canvasM); canvas.position.set(0, 2.0, -1.2); root.add(canvas);
  const wheelM = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.95 });
  [[-1.1, 2.4], [1.1, 2.4], [-1.1, -1.6], [1.1, -1.6], [-1.1, -2.9], [1.1, -2.9]].forEach(([x, z]) => {
    const w = wheel(0.52, 0.36, wheelM); w.position.set(x, 0.52, z); root.add(w);
  });
  return root;
}
