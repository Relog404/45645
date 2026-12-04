// Procedural low-poly humanoids with a small animation library (idle, walk, run, crouch, aim, reload,
// death, wave, hurt, throw). "agents" use these as the cartel members / SWAT / friendly NPCs.
import * as THREE from 'three';
import { clamp, lerp, angleLerp, rand } from '../core/utils.js';

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color: color ?? 0x808080, roughness: 0.86, metalness: 0.04, ...opts });

function limb(w, h, d, material) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  return m;
}

// Character factory. kind: 'cartel' | 'swat' | 'police' | 'pilot' | 'friend' | 'medic'
export function createCharacter(kind = 'cartel', opts = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group(); // pivots at feet
  root.add(body);

  const palette = {
    cartel: { shirt: 0x2a2f24, pants: 0x23261e, skin: 0x8d5a3b, vest: 0x353b2b, hat: 0x1a1c17 },
    swat: { shirt: 0x20262e, pants: 0x1c2228, skin: 0x8a5a3e, vest: 0x151a20, helmet: 0x12161a },
    police: { shirt: 0x1e2a44, pants: 0x121a2c, skin: 0x9c6a48, vest: 0x111826 },
    pilot: { shirt: 0x2d3a2a, pants: 0x3c4632, skin: 0x9c6a48, helmet: 0x0d0f12, vest: 0x232a20, hat: 0x0d0f12 },
    friend: { shirt: 0x3a3f36, pants: 0x2d3028, skin: 0x8a5a3e, vest: 0x252a24 },
    medic: { shirt: 0xcfd3cc, pants: 0x3c4038, skin: 0x9c6a48, vest: 0x2a2e28 },
  }[kind];

  const shirtM = mat(palette.shirt);
  const pantsM = mat(palette.pants);
  const skinM = mat(palette.skin);
  const vestM = mat(palette.vest, { roughness: 0.7 });
  const metalM = new THREE.MeshStandardMaterial({ color: 0x0e0f10, roughness: 0.4, metalness: 0.7 });

  // torso
  const torso = new THREE.Group();
  torso.position.y = 0.92;
  body.add(torso);
  const chest = limb(0.46, 0.58, 0.28, shirtM);
  chest.position.y = 0.28;
  torso.add(chest);
  if (kind === 'swat' || kind === 'friend' || kind === 'cartel' || kind === 'police') {
    const vest = limb(0.50, 0.42, 0.33, vestM);
    vest.position.y = 0.34;
    torso.add(vest);
    // pouches
    for (let i = -1; i <= 1; i++) {
      const p = limb(0.12, 0.14, 0.08, mat(0x161a14));
      p.position.set(i * 0.15, 0.30, 0.19);
      torso.add(p);
    }
  }
  const head = new THREE.Group();
  head.position.y = 0.66;
  torso.add(head);
  const neck = limb(0.12, 0.08, 0.12, skinM); neck.position.y = -0.03; head.add(neck);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), skinM);
  skull.scale.set(1, 1.1, 1.02);
  skull.position.y = 0.10;
  skull.castShadow = true;
  head.add(skull);
  // face plate (helmet / balaclava)
  if (kind === 'swat') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(0x11151a, { roughness: 0.5 }));
    helm.position.y = 0.12;
    head.add(helm);
    const visor = limb(0.20, 0.06, 0.06, new THREE.MeshStandardMaterial({ color: 0x101820, roughness: 0.15, metalness: 0.6, transparent: true, opacity: 0.85 }));
    visor.position.set(0, 0.10, 0.13);
    head.add(visor);
    const mask = limb(0.12, 0.08, 0.05, mat(0x0c0f12));
    mask.position.set(0, 0.02, 0.13);
    head.add(mask);
  } else if (kind === 'cartel') {
    const bal = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72), mat(palette.hat));
    bal.position.y = 0.11; bal.scale.set(1.0, 1.06, 1.0);
    head.add(bal);
    // sunglasses
    const gl = limb(0.19, 0.04, 0.03, new THREE.MeshStandardMaterial({ color: 0x050608, metalness: 0.9, roughness: 0.15 }));
    gl.position.set(0, 0.10, 0.125);
    head.add(gl);
  } else if (kind === 'pilot') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(0x14181c, { roughness: 0.4 }));
    helm.position.y = 0.12; head.add(helm);
    const vis = limb(0.2, 0.07, 0.05, new THREE.MeshStandardMaterial({ color: 0x1a2a30, roughness: 0.1, metalness: 0.8 }));
    vis.position.set(0, 0.09, 0.125); head.add(vis);
  } else if (kind === 'police') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.155, 0.09, 12), mat(0x141a2a));
    cap.position.y = 0.215; head.add(cap);
    const brim = limb(0.22, 0.02, 0.10, mat(0x0c1018));
    brim.position.set(0, 0.18, 0.10); head.add(brim);
  } else {
    // bare head hair
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.142, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(0x1a1512));
    hair.position.y = 0.12; head.add(hair);
  }

  // arms: pivot at shoulder
  function makeArm(side) {
    const g = new THREE.Group();
    g.position.set(side * 0.30, 0.52, 0);
    const upper = limb(0.13, 0.34, 0.14, shirtM);
    upper.position.y = -0.16;
    g.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.32;
    g.add(elbow);
    const fore = limb(0.115, 0.30, 0.12, kind === 'swat' ? vestM : shirtM);
    fore.position.y = -0.15;
    elbow.add(fore);
    const hand = limb(0.10, 0.10, 0.10, skinM);
    hand.position.y = -0.32;
    elbow.add(hand);
    if (kind === 'swat' || kind === 'friend') {
      const pad = limb(0.15, 0.10, 0.16, mat(0x14181c));
      pad.position.y = 0.02; g.add(pad);
    }
    g.userData = { elbow };
    torso.add(g);
    return g;
  }
  const armL = makeArm(-1), armR = makeArm(1);

  // legs: pivot at hip
  function makeLeg(side) {
    const g = new THREE.Group();
    g.position.set(side * 0.13, 0.88, 0);
    const thigh = limb(0.16, 0.44, 0.17, pantsM);
    thigh.position.y = -0.22; g.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.44; g.add(knee);
    const shin = limb(0.14, 0.40, 0.15, pantsM);
    shin.position.y = -0.20; knee.add(shin);
    const boot = limb(0.16, 0.12, 0.26, mat(0x121110, { roughness: 0.8 }));
    boot.position.set(0, -0.40, 0.04); knee.add(boot);
    body.add(g);
    g.userData = { knee };
    return g;
  }
  const legL = makeLeg(-1), legR = makeLeg(1);

  // weapon anchor
  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0.28, 1.12, 0.18);
  body.add(weaponAnchor);

  // rifle model, low-poly but reads well
  function makeRifle(style = 'ak') {
    const g = new THREE.Group();
    const bodyM = mat(style === 'ak' ? 0x2a1d12 : 0x15171a, { roughness: 0.55, metalness: 0.3 });
    const metalB = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.35, metalness: 0.85 });
    const recv = limb(0.06, 0.09, 0.42, metalB); recv.position.z = 0.02; g.add(recv);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.46, 8), metalB);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.015, -0.40); g.add(barrel);
    const mag = limb(0.05, 0.16, 0.10, bodyM); mag.position.set(0, -0.11, -0.05); mag.rotation.x = 0.28; g.add(mag);
    const grip = limb(0.05, 0.13, 0.07, bodyM); grip.position.set(0, -0.10, 0.14); grip.rotation.x = -0.35; g.add(grip);
    const stock = limb(0.045, 0.08, 0.26, bodyM); stock.position.set(0, -0.01, 0.30); g.add(stock);
    if (style === 'shotgun') { const pump = limb(0.06, 0.06, 0.14, bodyM); pump.position.set(0, -0.02, -0.28); g.add(pump); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  const rifle = makeRifle(opts.weaponStyle || (kind === 'cartel' ? 'ak' : 'm4'));
  weaponAnchor.add(rifle);

  // ---- animation state ----
  const st = {
    t: rand(0, 10), speed: 0, moving: false, dead: false, deathT: 0,
    aim: false, crouch: 0, crouchTarget: 0, reloadT: 0, hurtT: 0, waveT: 0, throwT: 0,
    aimPitch: 0, lookYaw: 0, kind, root, body, torso, head, armL, armR, legL, legR, rifle, weaponAnchor,
    vel: new THREE.Vector3(), thud: false,
  };

  root.userData.anim = st;
  st.update = (dt) => updateChar(st, dt);
  return root;
}

function updateChar(s, dt) {
  s.t += dt;
  // smooth crouch
  s.crouch = lerp(s.crouch, s.crouchTarget, clamp(dt * 8, 0, 1));
  const crouchY = -s.crouch * 0.42;
  s.body.position.y = crouchY;
  const spd = s.speed;

  if (s.sitting) {
    // seated: thighs forward, shins down, torso upright
    s.body.position.y = crouchY;
    s.torso.position.y = 0.92;
    s.torso.rotation.x = 0.04;
    s.legL.rotation.x = -1.5; s.legR.rotation.x = -1.5;
    s.legL.rotation.z = 0.06; s.legR.rotation.z = -0.06;
    s.legL.userData.knee.rotation.x = 1.45;
    s.legR.userData.knee.rotation.x = 1.45;
    if (s.aim) {
      s.armR.rotation.x = -1.15 + s.aimPitch; s.armR.rotation.y = 0.18;
      s.armR.userData.elbow.rotation.x = -0.6;
      s.armL.rotation.x = -1.05 + s.aimPitch; s.armL.rotation.y = -0.5;
      s.armL.userData.elbow.rotation.x = -0.8;
      s.weaponAnchor.position.set(0.24, 1.02, 0.3);
    } else {
      s.armL.rotation.x = -0.55; s.armL.rotation.z = 0.2; s.armL.userData.elbow.rotation.x = -0.9;
      s.armR.rotation.x = -0.55; s.armR.rotation.z = -0.2; s.armR.userData.elbow.rotation.x = -0.9;
      s.weaponAnchor.position.set(0.3, 0.9, 0.05);
      s.weaponAnchor.rotation.x = 0.9;
    }
    s.head.rotation.y = s.lookYaw;
    return;
  }
  // legs
  const stride = s.moving ? clamp(spd * 0.9, 0.15, 1.4) : 0;
  const cycle = s.t * (5.2 + spd * 0.9);
  const legAmp = stride * 0.75;
  const kneeBend = stride * 0.55 + s.crouch * 0.9;
  s.legL.rotation.x = Math.sin(cycle) * legAmp - s.crouch * 0.5;
  s.legR.rotation.x = -Math.sin(cycle) * legAmp - s.crouch * 0.5;
  s.legL.userData.knee.rotation.x = Math.max(0, -Math.sin(cycle + 0.6)) * kneeBend + s.crouch * 1.0;
  s.legR.userData.knee.rotation.x = Math.max(0, Math.sin(cycle + 0.6)) * kneeBend + s.crouch * 1.0;

  // torso bob & lean
  const bob = Math.abs(Math.sin(cycle)) * stride * 0.035;
  s.torso.position.y = 0.92 + bob;
  s.torso.rotation.x = s.aim ? 0.06 : (s.moving ? spd * 0.012 : Math.sin(s.t * 1.3) * 0.012);
  s.torso.rotation.z = s.moving ? Math.sin(cycle) * 0.03 * stride : 0;
  // idle breathing
  if (!s.moving) s.torso.position.y += Math.sin(s.t * 1.7) * 0.008;

  // arms
  if (s.dead) {
    s.deathT += dt;
    const k = clamp(s.deathT * 2.4, 0, 1);
    const fall = k * k * 1.55;
    s.root.rotation.x = fall;
    s.root.position.y = s.root.userData.groundY !== undefined ? s.root.userData.groundY : 0;
    s.torso.rotation.x = 0;
    s.armL.rotation.x = lerp(s.armL.rotation.x, -2.4, k);
    s.armR.rotation.x = lerp(s.armR.rotation.x, -2.2, k);
    s.legL.rotation.x = lerp(s.legL.rotation.x, 0.2, k);
    s.legR.rotation.x = lerp(s.legR.rotation.x, -0.1, k);
    s.rifle.visible = s.deathT < 0.4;
    if (k > 0.9 && !s.thud) { s.thud = true; s.onThud && s.onThud(); }
    return;
  }

  if (s.aim) {
    // rifle raised – both hands on weapon
    s.armR.rotation.x = -1.35 + s.aimPitch;
    s.armR.rotation.y = 0.15;
    s.armR.rotation.z = 0.1;
    s.armR.userData.elbow.rotation.x = -0.55;
    s.armL.rotation.x = -1.25 + s.aimPitch;
    s.armL.rotation.y = -0.55;
    s.armL.rotation.z = -0.15;
    s.armL.userData.elbow.rotation.x = -0.75;
    s.head.rotation.x = s.aimPitch * 0.8;
    s.weaponAnchor.rotation.x = -s.aimPitch;
    s.weaponAnchor.position.set(0.22, 1.05 + bob, 0.26);
  } else if (s.reloadT > 0) {
    s.reloadT -= dt;
    const p = 1 - s.reloadT / 1.6;
    s.armL.rotation.x = -1.2 - Math.sin(p * Math.PI) * 0.9;
    s.armL.userData.elbow.rotation.x = -1.0 - Math.sin(p * Math.PI) * 0.5;
    s.armR.rotation.x = -1.0;
    s.armR.userData.elbow.rotation.x = -0.6;
    s.weaponAnchor.rotation.z = Math.sin(p * Math.PI) * 0.35;
  } else if (s.waveT > 0) {
    s.waveT -= dt;
    s.armR.rotation.x = -2.6 + Math.sin(s.t * 12) * 0.25;
    s.armR.rotation.z = -0.3;
    s.armR.userData.elbow.rotation.x = -0.4;
    s.armL.rotation.x = s.moving ? Math.sin(cycle) * legAmp * 0.7 : -0.1;
  } else if (s.throwT > 0) {
    s.throwT -= dt;
    const p = 1 - clamp(s.throwT / 0.6, 0, 1);
    s.armR.rotation.x = -2.2 + p * 2.6;
    s.armR.userData.elbow.rotation.x = -0.3;
    s.armL.rotation.x = -0.6;
  } else if (s.hurtT > 0) {
    s.hurtT -= dt;
    s.torso.rotation.x = -0.25;
    s.armL.rotation.x = -0.4; s.armR.rotation.x = -0.2;
    s.head.rotation.x = -0.3;
  } else if (s.moving) {
    const a = legAmp * 0.85;
    s.armL.rotation.x = -Math.sin(cycle) * a - 0.1;
    s.armR.rotation.x = Math.sin(cycle) * a - 0.1;
    s.armL.rotation.z = 0.12; s.armR.rotation.z = -0.12;
    s.armL.userData.elbow.rotation.x = -0.5 - a * 0.4;
    s.armR.userData.elbow.rotation.x = -0.5 - a * 0.4;
    s.weaponAnchor.position.set(0.3, 0.95 + bob, 0.05);
    s.weaponAnchor.rotation.x = 0.9; // rifle slung low
    s.head.rotation.x = 0;
  } else {
    // idle
    const br = Math.sin(s.t * 1.4) * 0.03;
    s.armL.rotation.x = -0.05 + br;
    s.armR.rotation.x = -0.05 - br;
    s.armL.rotation.z = 0.18; s.armR.rotation.z = -0.18;
    s.armL.userData.elbow.rotation.x = -0.22;
    s.armR.userData.elbow.rotation.x = -0.22;
    s.weaponAnchor.position.set(0.3, 0.95 + bob, 0.05);
    s.weaponAnchor.rotation.x = 0.9;
    s.head.rotation.x = 0;
  }
  if (!s.aim && !s.dead) s.weaponAnchor.rotation.z = 0;
  s.head.rotation.y = s.lookYaw;
}

export function killCharacter(root) {
  const s = root.userData.anim;
  if (!s || s.dead) return;
  s.dead = true;
  s.deathT = 0;
  s.aim = false;
  s.moving = false;
  s.speed = 0;
}

export function aimCharacter(root, on, pitch = 0) {
  const s = root.userData.anim;
  if (!s) return;
  s.aim = on; s.aimPitch = pitch;
}
export function reloadCharacter(root) { const s = root.userData.anim; if (s) s.reloadT = 1.6; }
export function hurtCharacter(root) { const s = root.userData.anim; if (s) s.hurtT = 0.45; }
export function setCrouch(root, v) { const s = root.userData.anim; if (s) s.crouchTarget = v ? 1 : 0; }
export function waveCharacter(root) { const s = root.userData.anim; if (s) s.waveT = 1.2; }
export function throwCharacter(root) { const s = root.userData.anim; if (s) s.throwT = 0.6; }
export function setMoving(root, speed) {
  const s = root.userData.anim;
  if (!s) return;
  s.moving = speed > 0.05;
  s.speed = speed;
}
