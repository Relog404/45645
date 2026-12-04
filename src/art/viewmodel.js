// Procedural FPS arms + weapons for the protagonist, with ADS, sway, bob, reload, recoil animation.
import * as THREE from 'three';
import { clamp, lerp } from '../core/utils.js';

function sleeveMat(color) { return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.02 }); }

function glovedHand(skin = 0x0d0f12) {
  const g = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.075, 0.11), new THREE.MeshStandardMaterial({ color: skin, roughness: 0.8 }));
  g.add(palm);
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.06), new THREE.MeshStandardMaterial({ color: skin, roughness: 0.8 }));
  thumb.position.set(0.02, 0.03, 0.03);
  thumb.rotation.z = -0.4;
  g.add(thumb);
  const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.03, 0.05), new THREE.MeshStandardMaterial({ color: skin, roughness: 0.8 }));
  fingers.position.set(0, -0.03, -0.02);
  g.add(fingers);
  return g;
}

function forearm(len = 0.34, mat) {
  const g = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, len, 10), mat);
  arm.rotation.x = Math.PI / 2;
  arm.position.z = len / 2;
  g.add(arm);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.07, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0x171c16, roughness: 0.95 }));
  cuff.rotation.x = Math.PI / 2; cuff.position.z = 0.03;
  g.add(cuff);
  return g;
}

// ---------------- AK-74M (hero weapon) ----------------
function buildAK() {
  const root = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.55, metalness: 0.45 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.5, metalness: 0.5 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a1c, roughness: 0.55, metalness: 0.05 });
  const poly = new THREE.MeshStandardMaterial({ color: 0x343a2d, roughness: 0.75 });

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.44), metal);
  receiver.position.set(0, 0, 0.12); root.add(receiver);
  const dust = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.075, 0.2), metal);
  dust.position.set(0, 0.015, 0.42); root.add(dust);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.62, 10), darkM);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.02, 0.78); root.add(barrel);
  const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.1), metal);
  gasBlock.position.set(0, 0.06, 0.56); root.add(gasBlock);
  const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), darkM);
  gasTube.rotation.x = Math.PI / 2; gasTube.position.set(0, 0.062, 0.42); root.add(gasTube);
  // muzzle brake
  const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.09, 10), darkM);
  brake.rotation.x = Math.PI / 2; brake.position.set(0, 0.02, 1.06); root.add(brake);
  const sightBase = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.1), metal);
  sightBase.position.set(0, 0.10, 0.34); root.add(sightBase);
  // rear sight notch
  const rs = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.03), darkM);
  rs.position.set(0, 0.115, 0.26); root.add(rs);
  const fs = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), darkM);
  fs.position.set(0, 0.115, 0.9); root.add(fs);
  // handguard (wood)
  const hg = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.26), wood);
  hg.position.set(0, 0.005, 0.56); root.add(hg);
  const hgUpper = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 0.22), wood);
  hgUpper.position.set(0, 0.065, 0.56); root.add(hgUpper);
  // magazine — curved, with ribs
  const magG = new THREE.Group();
  const magM = new THREE.MeshStandardMaterial({ color: 0x1e2a1a, roughness: 0.6, metalness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.085), magM);
    seg.position.set(0, -0.035 - i * 0.042, 0.03 + i * 0.018);
    seg.rotation.x = -0.22 - i * 0.06;
    magG.add(seg);
  }
  magG.position.set(0, -0.04, 0.08);
  root.add(magG);
  // pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.07), poly);
  grip.position.set(0, -0.11, -0.02); grip.rotation.x = -0.32; root.add(grip);
  // folding stock (folded to the side for compact feel)
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.3), poly);
  stock.position.set(0.06, -0.01, -0.22); root.add(stock);
  const stockBar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.26, 6), metal);
  stockBar.rotation.x = Math.PI / 2; stockBar.position.set(0.02, 0.0, -0.18); root.add(stockBar);
  // optic: micro red dot (holo) — helps the "no crosshair" mechanic read clearly
  const optic = new THREE.Group();
  const om = new THREE.MeshStandardMaterial({ color: 0x171a1d, roughness: 0.45, metalness: 0.7 });
  // open holo frame: base plate, two posts, top bar (so we can actually see through it in ADS)
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.014, 0.11), om);
  optic.add(base);
  [-0.032, 0.032].forEach((sx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.062, 0.014), om);
    post.position.set(sx, 0.036, 0.038);
    optic.add(post);
  });
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.011, 0.016), om);
  top.position.set(0, 0.068, 0.038);
  optic.add(top);
  const glassM = new THREE.MeshStandardMaterial({
    color: 0x123040, metalness: 0.2, roughness: 0.08, transparent: true, opacity: 0.22,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const og = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.058), glassM);
  og.position.set(0, 0.036, 0.039); optic.add(og);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3a24 }));
  dot.position.set(0, 0.036, 0.041); optic.add(dot);
  // faint glow around the dot
  const dotGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.02), new THREE.MeshBasicMaterial({
    color: 0xff4a20, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  dotGlow.position.set(0, 0.036, 0.0405); optic.add(dotGlow);
  optic.position.set(0, 0.108, 0.2);
  root.add(optic);

  // rails / details
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.24), darkM);
  rail.position.set(0, 0.098, 0.44); root.add(rail);

  // muzzle flash sprite
  const flashTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,250,220,1)');
    gr.addColorStop(0.25, 'rgba(255,190,80,0.9)');
    gr.addColorStop(1, 'rgba(255,80,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); return t;
  })();
  const flashMat = new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), flashMat);
  flash.position.set(0, 0.02, 1.13);
  flash.visible = false;
  root.add(flash);
  const flash2 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.18), flashMat.clone());
  flash2.position.set(0, 0.02, 1.12);
  flash2.visible = false;
  root.add(flash2);

  root.userData = { magG, flash, flash2 };
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 2; } });
  return root;
}

// ---------------- M1911 sidearm ----------------
function buildPistol() {
  const root = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.35, metalness: 0.9 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.6 });
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.05, 0.21), metal);
  slide.position.set(0, 0, 0); root.add(slide);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 8), metal);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0, 0.11); root.add(barrel);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.035, 0.13), metal);
  frame.position.set(0, -0.03, 0.01); root.add(frame);
  const gr = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.055), grip);
  gr.position.set(0, -0.09, -0.05); gr.rotation.x = -0.25; root.add(gr);
  const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.03, 0.03), metal);
  hammer.position.set(0, 0.03, -0.11); root.add(hammer);
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ color: 0xffcc66, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  flash.position.set(0, 0, 0.14); flash.visible = false; root.add(flash);
  root.userData = { flash };
  return root;
}

// Flashlight beam + point light
function buildLight() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.4, metalness: 0.8 }));
  body.rotation.x = Math.PI / 2; g.add(body);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 12), new THREE.MeshBasicMaterial({ color: 0xfff6dd }));
  lens.position.z = 0.071; g.add(lens);
  const spot = new THREE.SpotLight(0xfff0d0, 55, 40, 0.42, 0.45, 1.4);
  spot.position.set(0, 0, 0.08);
  spot.target.position.set(0, 0, 8);
  g.add(spot, spot.target);
  g.userData.spot = spot;
  return g;
}

export class ViewModel {
  constructor(camera, scene) {
    this.camera = camera;
    this.scene = scene;
    this.root = new THREE.Group();
    // the view model must always render on top of the world: separate scene & camera
    this.scene.add(this.root);
    this.ak = buildAK();
    this.pistol = buildPistol();
    this.light = buildLight();
    // guns are authored with barrels along +Z; wrap each in a pivot turned 180° so they face -Z (forward)
    const pivot = (o) => { const g = new THREE.Group(); g.add(o); o.rotation.y = Math.PI; this.root.add(g); return g; };
    this.akPivot = pivot(this.ak);
    this.pistolPivot = pivot(this.pistol);
    this.lightPivot = pivot(this.light);
    [this.akPivot, this.pistolPivot, this.lightPivot].forEach(p => p.scale.setScalar(0.66));
    this.pistolPivot.visible = false;
    this.lightPivot.visible = false;

    this.sleeveM = sleeveMat(0x222a20);
    this.skinM = new THREE.MeshStandardMaterial({ color: 0x8a5a3e, roughness: 0.8 });

    // right arm group (holds grip)
    this.armR = new THREE.Group();
    this.armR.add(forearm(0.36, this.sleeveM));
    const handR = glovedHand(0x181b18);
    handR.position.set(0, 0.0, 0.0);
    this.armR.add(handR);
    // left arm (support, on handguard)
    this.armL = new THREE.Group();
    this.armL.add(forearm(0.40, this.sleeveM));
    const handL = glovedHand(0x181b18);
    this.armL.add(handL);

    this.armR.scale.setScalar(0.7);
    this.armL.scale.setScalar(0.7);
    this.root.add(this.armR, this.armL);

    // positions
    this.hipPos = new THREE.Vector3(0.215, -0.215, -0.40);
    this.adsPos = new THREE.Vector3(0.0, -0.062, -0.3);
    // our guns are authored with the barrel along +Z; rotate them to face -Z (away from the camera)

    this.pistolHip = new THREE.Vector3(0.16, -0.175, -0.34);
    this.pistolAds = new THREE.Vector3(0, -0.115, -0.26);

    this.swayX = 0; this.swayY = 0;
    this.bobT = 0;
    this.recoilZ = 0; this.recoilRot = 0;
    this.reloadT = 0; this.reloadDur = 1.45;
    this.switchT = 0;
    this.weapon = 'ak';
    this.hideT = 0;
    this.sprint = 0;
    this.lowerT = 0;   // cinematic lowering
    this.flashT = 0;
    this.ads = 0;
    this.enabled = true;
  }
  setWeapon(w) {
    if (this.weapon === w) return;
    this.weapon = w;
    this.reloadT = 0;
    this.switchT = 0.55;
    this.akPivot.visible = w === 'ak';
    this.pistolPivot.visible = w === 'pistol';
    this.lightPivot.visible = w === 'light';
  }
  fire() {
    const w = this.weapon;
    const f = w === 'ak' ? this.ak : this.pistol;
    const u = f.userData;
    if (u.flash) {
      u.flash.visible = true;
      if (u.flash2) u.flash2.visible = true;
      this.flashT = 0.06;
      if (w === 'ak') {
        u.flash.rotation.z = Math.random() * Math.PI;
        if (u.flash2) u.flash2.rotation.z = Math.random() * Math.PI;
        u.flash.scale.setScalar(0.8 + Math.random() * 0.7);
      }
    }
    this.recoilZ = w === 'ak' ? 0.055 : 0.04;
    this.recoilRot = w === 'ak' ? 0.085 : 0.12;
    // align the weapon in the view space: barrel pointing away (-Z)
    x.position.set(0, 0, 0);
  }
  reload(dur = 1.45) { this.reloadT = dur; this.reloadDur = dur; }
  get isReloading() { return this.reloadT > 0; }
  update(dt, st) {
    if (!this.enabled) { this.root.visible = false; return; }
    this.root.visible = this.hideT < 0.5;
    const targetAds = st.ads ? 1 : 0;
    this.ads = lerp(this.ads, targetAds, 1 - Math.exp(-12 * dt));
    this.sprint = lerp(this.sprint, st.sprint ? 1 : 0, 1 - Math.exp(-8 * dt));
    this.lowerT = lerp(this.lowerT, st.lower ? 1 : 0, 1 - Math.exp(-6 * dt));
    // sway from look delta
    this.swayX = lerp(this.swayX, clamp(-(st.lookDX || 0) * 2.2, -0.05, 0.05), 1 - Math.exp(-8 * dt));
    this.swayY = lerp(this.swayY, clamp((st.lookDY || 0) * 2.2, -0.05, 0.05), 1 - Math.exp(-8 * dt));
    // bob
    const spd = st.speed || 0;
    this.bobT += dt * (6 + spd * 1.6);
    const bobAmp = st.grounded ? Math.min(1, spd / 5) * 0.014 : 0;
    const bobX = Math.sin(this.bobT) * bobAmp;
    const bobY = Math.abs(Math.cos(this.bobT)) * bobAmp * 0.9;
    // breathing idle
    const breath = Math.sin(performance.now() * 0.0016) * 0.0035 * (1 - this.ads * 0.8);

    // recoil spring
    this.recoilZ = lerp(this.recoilZ, 0, 1 - Math.exp(-18 * dt));
    this.recoilRot = lerp(this.recoilRot, 0, 1 - Math.exp(-14 * dt));
    // flash timer
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) {
        if (this.ak.userData.flash) this.ak.userData.flash.visible = false;
        if (this.ak.userData.flash2) this.ak.userData.flash2.visible = false;
        if (this.pistol.userData.flash) this.pistol.userData.flash.visible = false;
      }
    }
    // reload animation
    let rl = 0;
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      const p = 1 - clamp(this.reloadT / this.reloadDur, 0, 1);
      rl = Math.sin(p * Math.PI);
    }
    const switchDip = this.switchT > 0 ? (this.switchT -= dt, Math.sin(clamp(this.switchT / 0.55, 0, 1) * Math.PI)) : 0;

    const hip = this.weapon === 'pistol' ? this.pistolHip : this.hipPos;
    const ads = this.weapon === 'pistol' ? this.pistolAds : this.adsPos;
    const t = this.ads;
    const px = lerp(hip.x, ads.x, t) + this.swayX * (1 - t * 0.85) + bobX;
    const py = lerp(hip.y, ads.y, t) + this.swayY * (1 - t * 0.85) - bobY + breath - rl * 0.10 - switchDip * 0.18 - this.lowerT * 0.30;
    const pz = lerp(hip.z, ads.z, t) + this.recoilZ + rl * 0.03 + this.sprint * 0.02;
    const target = this.weapon === 'pistol' ? this.pistolPivot : this.weapon === 'light' ? this.lightPivot : this.akPivot;
    target.position.set(px, py, pz);
    target.rotation.set(
      this.recoilRot + rl * 0.55 + switchDip * 0.6 + this.lowerT * 0.7 - this.sprint * 0.12,
      lerp(-0.075, 0, t) + this.swayX * 0.6 - rl * 0.25 - this.sprint * 0.30,
      lerp(0.02, 0, t) + this.swayY * 0.8 + rl * 0.35 + switchDip * 0.3 + this.sprint * 0.2
    );
    if (this.weapon === 'light') {
      target.position.set(lerp(0.17, 0.05, t), lerp(-0.16, -0.12, t) - bobY, lerp(-0.3, -0.26, t));
      target.rotation.set(rl * 0.5, lerp(-0.06, 0, t), 0);
    }
    // arms follow the weapon
    const wm = this.weapon === 'pistol' ? this.pistolPivot : this.akPivot;
    this.armR.position.copy(wm.position);
    this.armR.position.y -= 0.06;
    this.armR.position.z += 0.16;
    this.armR.rotation.copy(wm.rotation);
    this.armR.rotation.x -= 0.18;
    if (this.weapon === 'ak') {
      this.armL.visible = true;
      this.armL.position.copy(wm.position);
      this.armL.position.x -= 0.02;
      this.armL.position.y -= 0.055 + rl * 0.05;
      this.armL.position.z += 0.36 + rl * 0.06;
      this.armL.rotation.copy(wm.rotation);
      this.armL.rotation.x += 0.15;
      this.armL.rotation.y += 0.55 - rl * 0.4;
    } else if (this.weapon === 'pistol') {
      this.armL.visible = true;
      this.armL.position.copy(wm.position);
      this.armL.position.x -= 0.02;
      this.armL.position.y -= 0.09;
      this.armL.position.z += 0.12;
      this.armL.rotation.copy(wm.rotation);
      this.armL.rotation.x += 0.25;
      this.armL.rotation.y += 0.85;
    } else {
      this.armL.visible = false;
    }
    // muzzle direction for world bullets
    if (this._wpos === undefined) this._wpos = new THREE.Vector3();
    if (this._wquat === undefined) this._wquat = new THREE.Quaternion();
    wm.getWorldPosition(this._wpos);
    wm.getWorldQuaternion(this._wquat);
  }
  muzzleWorld(out, camera) {
    const wm = this.weapon === 'pistol' ? this.pistolPivot : this.akPivot;
    // approximate: a bit forward/down from the camera
    out.copy(camera.position);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    out.addScaledVector(dir, 1.0);
    out.y -= 0.12;
    return out;
  }
}

// Separate scene for the view model so it never clips into walls
export function createViewModelScene(camera) {
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x30281f, 2.4);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffe3b0, 4.0);
  dir.position.set(-1, 2, 1.5);
  scene.add(dir);
  const rim = new THREE.DirectionalLight(0x6080ff, 2.4);
  rim.position.set(2, -1, -1);
  scene.add(rim);
  return scene;
}
