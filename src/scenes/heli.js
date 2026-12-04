// MISSION 3 — ОТХОД: helicopter over the sea at night. Missile hit, doors blown off,
// helicopter banks hard: tap A/D to stay in the seat, then mash F to fasten the belt. Then blackout → USA.
import * as THREE from 'three';
import { createSeaScene, createCoast } from '../art/maritime.js';
import { createCharacter, setMoving } from '../art/character.js';
import { Effects } from '../art/effects.js';
import { el, $, letterbox, keyCap } from '../core/ui.js';
import { score, sfx, setAmbience, stopAmbience, onAudioReady } from '../core/audio.js';
import { makeTapPad } from '../game/hud.js';
import { clamp, lerp, rand, smoothstep, easeOutCubic } from '../core/utils.js';
import { tapper } from '../core/input.js';

export class HeliScene {
  constructor(game) {
    this.game = game;
    this.name = 'heli';
    this.scene = createSeaScene();
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 6000);
    this.ui = el('div', 'scene-ui heli-ui');
    game.uiRoot.appendChild(this.ui);
    this.time = 0;
    this.phase = 'intro';
    this.wantsPointerLock = false;
    this.allowUnlocked = true;
    this.pauseSub = 'Глава 3 · Отход';
    this.taps = 0;
    this.misses = 0;
    this.belt = 0;
    this.beltNeed = 14;
    this.progress = 0;
    this.bank = 0;
    this.bankVel = 0;
    this.needle = 0;
    this.hits = 0;
    this.shake = 0;
    this.doorsOff = false;
    this.subtitles = [];
    this.buildHeli();
    this.buildUI();
    this.unsubTap = tapper.onTap((code) => this.onTap(code));
  }

  buildHeli() {
    const s = this.scene;
    // Cabin: cockpit at -Z, rear bulkhead at +Z, big open door on the +X side.
    this.rig = new THREE.Group();
    s.add(this.rig);
    const paintM = new THREE.MeshStandardMaterial({ color: 0x33414d, roughness: 0.62, metalness: 0.28 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x20262b, roughness: 0.8, metalness: 0.2 });
    const seatM = new THREE.MeshStandardMaterial({ color: 0x2f2b23, roughness: 0.95 });
    const metalM = new THREE.MeshStandardMaterial({ color: 0x7d868f, roughness: 0.3, metalness: 0.9 });
    const glassM = new THREE.MeshStandardMaterial({ color: 0x0c1a22, roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.18 });
    const trimM = new THREE.MeshStandardMaterial({ color: 0x22282e, roughness: 0.9 });
    const B = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); this.rig.add(b); return b; };
    const W = 2.4; // cabin width
    const HW = W / 2;

    // shell
    B(W, 0.07, 3.3, darkM, 0, -0.55, -0.3);                                   // floor
    for (let i = 0; i < 5; i++) B(W - 0.15, 0.02, 0.05, trimM, 0, -0.51, -1.62 + i * 0.66);
    B(W, 0.07, 3.3, paintM, 0, 0.94, -0.3);                                    // ceiling
    for (let i = 0; i < 4; i++) B(W - 0.15, 0.05, 0.05, trimM, 0, 0.89, -1.6 + i * 0.9);
    B(0.08, 1.5, 3.3, paintM, -HW, 0.2, -0.3);                                 // left wall
    B(W, 1.5, 0.08, darkM, 0, 0.2, 1.35);                                      // rear bulkhead
    B(0.8, 0.6, 0.36, trimM, -0.4, -0.1, 1.1);                                 // rear gear box
    B(0.5, 0.34, 0.22, metalM, 0.4, -0.18, 1.12);
    // cockpit front
    B(W, 0.22, 0.09, paintM, 0, 0.82, -1.86);
    B(W, 0.3, 0.09, paintM, 0, -0.36, -1.86);
    B(0.1, 1.2, 0.1, paintM, -HW, 0.2, -1.86);
    B(0.1, 1.2, 0.1, paintM, HW, 0.2, -1.86);
    B(0.06, 1.0, 0.06, paintM, -0.06, 0.2, -1.87);
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.15, 1.05), glassM);
    windshield.position.set(0, 0.23, -1.88);
    windshield.rotation.y = Math.PI;
    this.rig.add(windshield);
    // left side windows
    const winL = new THREE.Mesh(new THREE.CircleGeometry(0.32, 22), glassM);
    winL.scale.set(1.5, 0.78, 1);
    winL.rotation.y = Math.PI / 2;
    winL.position.set(-HW + 0.02, 0.22, -0.85);
    this.rig.add(winL);
    const winL2 = winL.clone();
    winL2.position.z = 0.5;
    this.rig.add(winL2);
    // door frame (+X): big opening 1.7 long, 1.15 tall
    B(0.12, 0.14, 1.75, paintM, HW, 0.8, -0.4);
    B(0.12, 0.11, 1.75, paintM, HW, -0.4, -0.4);
    B(0.1, 1.25, 0.1, paintM, HW, 0.2, -1.28);
    B(0.1, 1.25, 0.1, paintM, HW, 0.2, 0.48);
    // sliding door panel (removed after the hit)
    this.doorMesh = B(0.06, 1.12, 1.7, paintM, HW + 0.07, 0.19, -0.4);
    this.doorMesh.castShadow = true;
    // small door window in the panel
    const dwin = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), glassM);
    dwin.scale.set(1.4, 0.8, 1);
    dwin.rotation.y = Math.PI / 2;
    dwin.position.set(HW + 0.11, 0.3, -0.7);
    this.doorMesh.add(dwin);
    dwin.position.sub(this.doorMesh.position);

    // dashboard
    B(W - 0.3, 0.24, 0.44, darkM, 0, 0.01, -1.6);
    const lampCols = [0x66ff88, 0xffb040, 0x40a0ff, 0xff4040, 0x66ff88, 0x40a0ff];
    lampCols.forEach((c, i) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.012),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 3.2 }));
      lamp.position.set(-0.66 + i * 0.26, 0.14, -1.37);
      this.rig.add(lamp);
    });
    const dashGlow = new THREE.PointLight(0x9fc4ff, 1.5, 2.4, 2);
    dashGlow.position.set(0, 0.12, -1.3);
    this.rig.add(dashGlow);
    const cyclic = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.55, 6), metalM);
    cyclic.position.set(-0.4, 0.18, -1.2);
    cyclic.rotation.x = 0.2;
    this.rig.add(cyclic);

    // seats
    const mkSeat = (x, z) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.56), seatM); base.position.set(0, -0.32, 0); g.add(base);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.74, 0.12), seatM); back.position.set(0, 0.04, 0.28); back.rotation.x = 0.15; g.add(back);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.12), seatM); head.position.set(0, 0.46, 0.32); g.add(head);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.52, 6), metalM);
      bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.58, 0.32); g.add(bar);
      // shoulder straps hanging forward (safety harness) — loose belt on the player's seat
      const strapM = new THREE.MeshStandardMaterial({ color: 0x6a6758, roughness: 0.95 });
      [-0.17, 0.17].forEach((sx) => {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.6, 0.012), strapM);
        strap.position.set(sx, 0.2, 0.18);
        strap.rotation.z = sx > 0 ? -0.1 : 0.1;
        g.add(strap);
      });
      g.position.set(x, 0, z);
      this.rig.add(g);
      return g;
    };
    this.seatL = mkSeat(-0.78, -0.5);
    this.seatPilot = mkSeat(-0.62, -1.2);
    // (the player's own seat is not modeled — the camera occupies it)

    // crew: pilot up front-left, friend beside the player on the left
    const pilot = createCharacter('pilot', { weaponStyle: 'm4' });
    pilot.userData.anim.sitting = true;
    pilot.position.set(-0.56, -0.42, -1.3);
    pilot.rotation.y = Math.PI;
    pilot.userData.anim.aim = true;
    pilot.userData.anim.aimPitch = -0.3;
    pilot.scale.setScalar(0.8);
    this.rig.add(pilot);
    this.pilot = pilot;
    const friend = createCharacter('friend', { weaponStyle: 'm4' });
    friend.position.set(-0.72, -0.42, -0.62);
    friend.scale.setScalar(0.78);
    friend.rotation.y = Math.PI * 0.9;
    friend.rotation.y = Math.PI * 0.92;
    friend.userData.anim.crouchTarget = 1;
    friend.userData.anim.crouch = 1;
    friend.userData.anim.lookYaw = -0.2;
    friend.userData.anim.aim = true;
    friend.userData.anim.aimPitch = -0.12;
    this.rig.add(friend);
    this.friend = friend;
    // the loose belt the player is grabbing for (visible over the right shoulder)
    const beltGrp = new THREE.Group();
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x6f6c5c, roughness: 0.95 });
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.52, 0.018), beltMat);
    strap.position.set(0, -0.2, 0);
    beltGrp.add(strap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xffc46b, roughness: 0.22, metalness: 0.95, emissive: 0x6a3a08, emissiveIntensity: 0.6 }));
    buckle.position.set(0.02, 0.04, 0.01);
    beltGrp.add(buckle);
    // hangs off the seat frame, down in the lower-right of the hero's view (he has to reach behind himself)
    beltGrp.position.set(0.5, -0.16, -0.62);
    beltGrp.rotation.set(0.62, -0.55, 0.7);
    beltGrp.scale.setScalar(0.66);
    this.rig.add(beltGrp);
    this.beltGrp = beltGrp;
    // a small brass glint so the eye finds it during the panic
    const beltGlow = new THREE.PointLight(0xffd9a0, 0.7, 1.1, 2);
    beltGlow.position.set(0.5, 0.0, -0.42);
    this.rig.add(beltGlow);
    this.beltGlow = beltGlow;
    // hero knees (bottom of frame)
    const heroM = new THREE.MeshStandardMaterial({ color: 0x2c332a, roughness: 0.92 });
    const knee1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.4), heroM);
    knee1.position.set(0.32, -0.46, 0.28);
    this.rig.add(knee1);
    const knee2 = knee1.clone(); knee2.position.x = 0.06; this.rig.add(knee2);

    // lighting
    const redLight = new THREE.PointLight(0xff2a10, 1.6, 3.2, 2);
    redLight.position.set(0.15, 0.72, 0.95);
    this.rig.add(redLight);
    this.redLight = redLight;
    const fill = new THREE.PointLight(0xb8d4ff, 1.7, 7, 2);
    fill.position.set(-0.2, 0.66, 0.5);
    this.rig.add(fill);
    this.fill = fill;
    const ext = new THREE.DirectionalLight(0xaac8ff, 0.35);
    ext.position.set(9, 3.5, -4);
    ext.target.position.set(-1.4, 0.2, 0.2);
    this.rig.add(ext, ext.target);
    this.extLight = ext;
    // soft seat-area glows so the cabin reads like a lit interior
    const seatGlow = new THREE.PointLight(0xffd9b0, 1.6, 2.8, 2);
    seatGlow.position.set(-0.5, 0.5, -0.45);
    this.rig.add(seatGlow);
    const floorGlow = new THREE.PointLight(0x8fb0d8, 2.0, 3, 2);
    floorGlow.position.set(0.1, -0.1, 0.2);
    this.rig.add(floorGlow);
    const cockGlow = new THREE.PointLight(0x8aa8ff, 1.8, 3.6, 2);
    cockGlow.position.set(0, 0.35, -1.68);
    this.rig.add(cockGlow);
    const ceilLamp = new THREE.PointLight(0x9fb4d0, 0.85, 3, 2);
    ceilLamp.position.set(0, 0.86, -0.5);
    this.rig.add(ceilLamp);

    // cabin key light (cinematic interior fill so the cabin reads)
    const key = new THREE.SpotLight(0xdfe8ff, 18, 9, 0.95, 0.75, 1.4);
    key.position.set(0.1, 1.05, 0.35);
    key.target.position.set(-0.1, 0.1, -1.0);
    this.rig.add(key, key.target);
    const rimL = new THREE.PointLight(0x6e8fbf, 2.2, 4.5, 2);
    rimL.position.set(-0.9, 0.1, -1.2);
    this.rig.add(rimL);

    // camera: hero sits in the right rear seat looking forward
    this.camera.position.set(0.42, 0.19, 0.5);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(-0.01, 0.12, 0.012);
    this.rig.add(this.camera);

    // exterior hints visible through the opening
    const shellM = new THREE.MeshStandardMaterial({ color: 0x2e3d49, roughness: 0.5, metalness: 0.4 });
    const roofSkin = new THREE.Mesh(new THREE.BoxGeometry(W + 0.25, 0.1, 3.5), shellM);
    roofSkin.position.set(0, 1.02, -0.3);
    this.rig.add(roofSkin);
    const bellySkin = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.1, 3.5), shellM);
    bellySkin.position.set(0, -0.63, -0.3);
    this.rig.add(bellySkin);
    // skids
    [-HW - 0.12, HW + 0.12].forEach(x => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8), metalM);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(x, -1.0, -0.4);
      this.rig.add(skid);
      [-1.0, 0.7].forEach(z => {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.52, 6), metalM);
        strut.position.set(x * 0.9, -0.78, z);
        strut.rotation.z = x > 0 ? -0.45 : 0.45;
        this.rig.add(strut);
      });
    });
    // tail boom behind
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.36, 3.2, 8), shellM);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.25, 3.0);
    this.rig.add(tail);
    // rotor
    const rotor = new THREE.Group();
    rotor.position.set(0, 1.85, -0.4);
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 7.0),
        new THREE.MeshStandardMaterial({ color: 0x0d0f11, roughness: 0.9 }));
      b.rotation.y = i * Math.PI / 2;
      rotor.add(b);
    }
    this.rig.add(rotor);
    this.rotor = rotor;
    const rotorBlur = new THREE.Mesh(new THREE.CircleGeometry(3.5, 40),
      new THREE.MeshBasicMaterial({ color: 0x9aacbf, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
    rotorBlur.rotation.x = -Math.PI / 2;
    rotorBlur.position.y = 0.04;
    rotor.add(rotorBlur);

    const amb = new THREE.HemisphereLight(0x7a94b4, 0x2a2018, 1.15);
    this.rig.add(amb);
    // world outside
    this.coast = createCoast(-900);
    s.add(this.coast);
    const moon = new THREE.DirectionalLight(0xb4ccff, 0.5);
    moon.position.set(-3, 1.4, -6);
    s.add(moon);
    // wind streaks
    const windGeo = new THREE.BufferGeometry();
    const WN = 320;
    const wp = new Float32Array(WN * 3);
    for (let i = 0; i < WN; i++) {
      wp[i * 3] = 1.4 + Math.random() * 6;
      wp[i * 3 + 1] = (Math.random() - 0.5) * 7;
      wp[i * 3 + 2] = (Math.random() - 0.5) * 22;
    }
    windGeo.setAttribute('position', new THREE.BufferAttribute(wp, 3));
    this.wind = new THREE.Points(windGeo, new THREE.PointsMaterial({
      color: 0xd8e8ff, size: 0.05, transparent: true, opacity: 0.6,
      depthWrite: false, blending: THREE.AdditiveBlending
    }));
    this.rig.add(this.wind);

    // damage: floor hole + smoke
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.16, 10), new THREE.MeshBasicMaterial({ color: 0x050505 }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(0.7, -0.51, 0.5);
    this.rig.add(hole);
    const smokeM = new THREE.SpriteMaterial({ color: 0x9aa0a8, transparent: true, opacity: 0.18, depthWrite: false });
    this.smoke = new THREE.Sprite(smokeM);
    this.smoke.position.set(0.7, -0.32, 0.55);
    this.smoke.scale.setScalar(0.45);
    this.rig.add(this.smoke);

    this.effects = new Effects(this.rig);
    this.exposure = 1.5;
  }

  buildUI() {
    this.ui.innerHTML = `
      <div class="heli-warn"></div>
      <div class="heli-tilt" style="display:none"><div class="heli-needle"></div></div>
      <div class="cine-sub"><small></small><span></span></div>
      <div class="heli-hud" style="position:absolute;inset:0;pointer-events:none"></div>
    `;
    this.warnEl = $('.heli-warn', this.ui);
    this.tiltEl = $('.heli-tilt', this.ui);
    this.needleEl = $('.heli-needle', this.ui);
    this.subEl = $('.cine-sub', this.ui);
    this.subSmall = $('.cine-sub small', this.ui);
    this.subSpan = $('.cine-sub span', this.ui);
    this.hudHost = $('.heli-hud', this.ui);
    // objective-ish bar
    this.meter = el('div', 'heli-meter');
    this.meter.innerHTML = `
      <div class="hm-label">УДЕРЖАТЬСЯ В КАБИНЕ</div>
      <div class="hm-bar"><div class="hm-fill"></div></div>
      <div class="hm-sub">Нажимай <b>A</b>, когда кренит влево · <b>D</b>, когда вправо</div>`;
    this.meter.style.display = 'none';
    this.hudHost.appendChild(this.meter);
    this.meterFill = $('.hm-fill', this.meter);
    this.meterSub = $('.hm-sub', this.meter);
    // belt meter
    this.beltEl = el('div', 'heli-meter belt');
    this.beltEl.innerHTML = `
      <div class="hm-label">НАЙТИ И ЗАСТЕГНУТЬ РЕМЕНЬ</div>
      <div class="belt-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="belt-bg"/><circle cx="60" cy="60" r="52" class="belt-fg"/></svg><div class="belt-pct">0%</div></div>
      <div class="hm-sub">Жми <b>F</b> так быстро, как можешь</div>`;
    this.beltEl.style.display = 'none';
    this.hudHost.appendChild(this.beltEl);
    this.beltFg = $('.belt-fg', this.beltEl);
    this.beltPct = $('.belt-pct', this.beltEl);
    this.beltFg.style.strokeDasharray = '326.7';
    this.beltFg.style.strokeDashoffset = '326.7';
    // tap pads for touch
    this.padAD = makeTapPad(this.hudHost, ['KeyA', 'KeyD'], (k) => this.onTap(k), { KeyA: 'влево', KeyD: 'вправо' });
    this.padF = makeTapPad(this.hudHost, ['KeyF'], (k) => this.onTap(k), { KeyF: 'ремень' });
    this.padAD.style.display = 'none';
    this.padF.style.display = 'none';
    // friend countdown prompt
    this.promptEl = el('div', 'freeze-stamp', 'ТЫ ВЫЖИЛ');
    this.hudHost.appendChild(this.promptEl);
  }

  enter() {
    this.game.renderer.toneMappingExposure = 1.5;
    onAudioReady(() => { score.startTheme('heli'); setAmbience('heli'); });
    sfx.rotor(0);
    this.showSubtitle('БОРТ 2 · НАД КАЛИФОРНИЙСКИМ ЗАЛИВОМ', 'Ремень! Где ремень?!', 2200);
    this.phase = 'intro';
    this.phaseT = 0;
    letterbox(this.ui, true);
    setTimeout(() => this.dialogue1(), 1200);
    setTimeout(() => this.missile(), 11000);
  }

  dialogue1() {
    this.showSubtitle('ДРУГ · СЕРЖАНТ «ГУС»', 'Держись, мы почти дома. Внизу только море.', 3600);
    setTimeout(() => this.showSubtitle('ПИЛОТ', 'Борт 2 — на радаре чужой след! Уходим влево!', 2600), 3800);
  }

  missile() {
    if (this.phase !== 'intro') return;
    this.phase = 'impact';
    this.phaseT = 0;
    this.game.renderer.toneMappingExposure = 1.9;
    this.shake = 1.6;
    // white flash + explosion inside the cabin
    const flash = el('div', 'fade-solid impact-flash', '');
    this.ui.appendChild(flash);
    setTimeout(() => flash.remove(), 1700);
    sfx.missile();
    sfx.explosion(0);
    sfx.crash();
    this.effects.explosion(new THREE.Vector3(0.4, 0.1, 0.9), 0.7);
    this.beltEl.style.display = 'none';
    letterbox(this.ui, false);
    // doors off
    setTimeout(() => this.blowDoors(), 500);
    this.showSubtitle('ДВИГАТЕЛЬ', 'ПОТЕРЯ ТЯГИ · АВАРИЙНЫЙ РЕЖИМ', 1600);
    setTimeout(() => this.beginLean(), 2600);
  }

  blowDoors() {
    this.doorsOff = true;
    if (this.doorMesh) {
      this.doorMesh.visible = false;
      const d = this.doorMesh.clone();
      d.position.copy(this.doorMesh.position);
      this.scene.add(d);
      const dir = new THREE.Vector3(-1, 0.4, 0.2).normalize();
      let t = 0;
      const tick = () => {
        t += 0.016;
        d.position.addScaledVector(dir, 0.055);
        d.position.y -= 0.01;
        d.rotation.x += 0.03; d.rotation.z += 0.05;
        if (t < 4) requestAnimationFrame(tick); else this.scene.remove(d);
      };
      tick();
    }
    this.redLight.intensity = 6;
    this.showSubtitle('', 'Дверь! Двери сорвало!', 1800);
    this.playerLostDoor = true;
  }

  beginLean() {
    this.beltEl.style.display = 'none';
    this.meter.style.display = '';
    this.phase = 'lean';
    this.phaseT = 0;
    this.progress = 0;
    this.targetProgress = 0.999;
    this.bankPhase = 0;
    this.bankDir = 0;
    this.swingT = 0;
    this.swingDur = 2.2;
    this.meter.style.display = '';
    this.padAD.style.display = '';
    this.tiltEl.style.display = '';
    this.meterSub.innerHTML = `Нажимай <b>A</b>, когда кренит влево · <b>D</b>, когда вправо`;
    this.showSubtitle('', 'Ремень сзади! Не могу достать!', 2000);
    sfx.alarm(0);
  }

  beginBuckle() {
    if (this.phase === 'buckle') return;
    this.phase = 'buckle';
    this.meterFill.style.width = '100%';
    this.padAD.style.display = 'none';
    this.padF.style.display = '';
    this.beltEl.style.display = '';
    this.meter.style.display = 'none';
    this.belt = 0;
    this.tiltEl.style.display = 'none';
    this.showSubtitle('', 'Есть! Ремень! Застёгиваю!', 1800);
    this.decay = 0.06;
  }

  finish() {
    if (this.phase === 'done') return;
    this.phase = 'done';
    this.padF.style.display = 'none';
    this.beltEl.style.display = 'none';
    this.meter.style.display = 'none';
    this.showSubtitle('', 'ЩЁЛК. Застёгнут.', 1600);
    letterbox(this.ui, true);
    score.stop(1.2);
    setTimeout(() => {
      const f = el('div', 'fade-solid');
      this.ui.appendChild(f);
      requestAnimationFrame(() => f.classList.add('in'));
      setTimeout(() => this.game.setScene('usa'), 2200);
    }, 1400);
  }

  onTap(code) {
    const now = performance.now();
    if (this.phase === 'lean') {
      if (code === 'KeyA' || code === 'KeyD') {
        const side = this.bankDir; // -1 left, +1 right
        const pos = (this.swingT / this.swingDur); // 0..1
        // correct at the extreme of the swing (when the needle is up)
        const inWindow = pos > 0.25 && pos < 0.8;
        const matches = (code === 'KeyA' && side < 0) || (code === 'KeyD' && side > 0);
        if (matches) {
          this.progress = Math.min(1, this.progress + (inWindow ? 0.11 : 0.05));
          this.hits++;
          this.bankVel -= side * 1.4;
          this.meterFill.style.width = `${this.progress * 100}%`;
          sfx.click(1200 + Math.random() * 900, 0.13);
          this.flashMeter();
        } else {
          this.progress = Math.max(0, this.progress - 0.035);
          this.misses++;
          sfx.click(260, 0.14);
          this.shake = Math.max(this.shake, 0.35);
          this.meterFill.style.width = `${this.progress * 100}%`;
        }
        if (this.progress >= 0.995) this.beginBuckle();
      }
    } else if (this.phase === 'buckle') {
      if (code === 'KeyF') {
        this.belt = Math.min(1, this.belt + 0.075);
        this.beltFg.style.strokeDashoffset = String(326.7 * (1 - this.belt));
        this.beltPct.textContent = `${Math.round(this.belt * 100)}%`;
        sfx.click(2200 + Math.random() * 1800, 0.09);
        if (this.belt >= 1) this.finish();
      }
    }
  }
  flashMeter() {
    this.meter.classList.remove('ok');
    void this.meter.offsetWidth;
    this.meter.classList.add('ok');
  }

  showSubtitle(small, text, dur = 3000) {
    this.subSmall.textContent = small || '';
    this.subSpan.textContent = text || '';
    this.subEl.classList.add('in');
    clearTimeout(this._subT);
    if (dur > 0) this._subT = setTimeout(() => this.subEl.classList.remove('in'), dur);
  }

  update(dt) {
    this.time += dt;
    const g = this.game;
    this.scene.userData.update(dt, this.time);
    this.effects.update(dt);
    this.rotor.rotation.y += 26 * dt;
    this.shake = Math.max(0, this.shake - dt * 2.2);

    // helicopter motion: drifting forward, bobbing, banking
    const t = this.time;
    this.rig.position.y = Math.sin(t * 0.8) * 0.08 + (this.phase === 'intro' ? Math.sin(t * 0.4) * 0.04 : 0);
    this.rig.rotation.z = Math.sin(t * 0.35) * 0.02;
    this.rig.rotation.x = Math.sin(t * 0.6) * 0.012;
    this.camera.rotation.z = Math.sin(t * 47) * 0.002 + (this.shake * 0.02 * Math.sin(t * 90));
    this.camera.rotation.x = -0.02 + Math.sin(t * 0.5) * 0.01 + this.shake * 0.03 * Math.sin(t * 71);
    // wind
    const wpos = this.wind.geometry.attributes.position;
    for (let i = 0; i < wpos.count; i++) {
      wpos.array[i * 3] += dt * (this.doorsOff ? 26 : 9);
      if (wpos.array[i * 3] > 1.2) { wpos.array[i * 3] = -8; wpos.array[i * 3 + 1] = (Math.random() - 0.5) * 6; }
    }
    wpos.needsUpdate = true;
    // sparks from the hole
    if (this.doorsOff && Math.random() < dt * 16) {
      this.effects.impact(new THREE.Vector3(0.2, -0.34, -0.35), new THREE.Vector3(0.5, 0.6, 0.2), { sparks: 2, decal: false });
    }
    // red alarm light blink
    this.redLight.intensity = 2 + Math.abs(Math.sin(this.time * (this.doorsOff ? 9 : 3))) * 4;

    // ---- lean mini-game ----
    if (this.phase === 'lean') {
      this.phaseT += dt;
      this.swingT += dt;
      if (this.swingT > this.swingDur) {
        // swing completed without enough taps -> big penalty, flip side
        this.swingT = 0;
        this.bankDir *= -1;
        if (this.bankDir === 0) this.bankDir = Math.random() < 0.5 ? -1 : 1;
        this.swingDur = rand(1.9, 2.6);
        this.progress = Math.max(0, this.progress - 0.03);
        sfx.whistle();
      }
      if (this.bankDir === 0) this.bankDir = -1;
      const k = this.swingT / this.swingDur;
      const bell = Math.sin(k * Math.PI); // 0 -> 1 -> 0
      this.needle = this.bankDir * bell;
      this.bank = this.needle * 0.55;
      this.needleEl.style.transform = `rotate(${this.needle * 38}deg)`;
      this.rig.rotation.z = this.bank * 0.32 + Math.sin(t * 1.6) * 0.02;
      // danger vignette when the player is not keeping up
      this.warnEl.style.boxShadow = `inset 0 0 ${80 + Math.abs(this.needle) * 180}px rgba(255,70,20,${0.08 + Math.abs(this.needle) * 0.20})`;
      if (this.progress >= 0.995) this.beginBuckle();
    } else if (this.phase === 'buckle') {
      this.phaseT += dt;
      // belt progress decays slowly + violent shaking
      this.belt = Math.max(0, this.belt - this.decay * dt);
      this.beltFg.style.strokeDashoffset = String(326.7 * (1 - this.belt));
      this.beltPct.textContent = `${Math.round(this.belt * 100)}%`;
      this.rig.rotation.z = Math.sin(t * 3.4) * 0.22;
      this.rig.rotation.x = Math.sin(t * 2.1) * 0.06;
      this.warnEl.style.boxShadow = `inset 0 0 ${120 + Math.abs(Math.sin(t * 4)) * 200}px rgba(255,60,20,${0.12 + Math.abs(Math.sin(t * 4)) * 0.2})`;
      this.shake = Math.max(this.shake, 0.35 + Math.sin(t * 6) * 0.2);
      // danger siren
      if (!this._siren || this.time - this._siren > 2.6) { this._siren = this.time; sfx.alarm(0); }
    } else if (this.phase === 'intro') {
      this.phaseT += dt;
      this.warnEl.style.boxShadow = `inset 0 0 120px rgba(0,0,0,0.0)`;
    } else if (this.phase === 'done' || this.phase === 'impact') {
      this.warnEl.style.boxShadow = `inset 0 0 140px rgba(255,50,10,${0.1 + Math.sin(t * 2) * 0.05})`;
      this.rig.rotation.z = Math.sin(t * 1.4) * 0.06;
    }
    // the loose belt swings around during the lean mini-game
    if (this.beltGrp) {
      const sway = this.phase === 'lean' ? Math.sin(this.time * 2.6) * 0.5 + this.needle * 0.5
        : this.phase === 'buckle' ? Math.sin(this.time * 5.4) * 0.7
        : Math.sin(this.time * 1.2) * 0.08;
      this.beltGrp.rotation.z = 0.24 + sway * 0.5;
      this.beltGrp.rotation.x = 0.35 + sway * 0.25;
      if (this.phase === 'done') {
        this.beltGrp.position.lerp(new THREE.Vector3(0.24, -0.44, -0.16), 1 - Math.exp(-6 * dt));
        this.beltGrp.rotation.z = 0.05; this.beltGrp.rotation.x = 0.1;
      }
      if (this.beltGlow) {
        const on = this.phase === 'buckle' || this.phase === 'lean';
        this.beltGlow.intensity = on ? 0.55 + Math.abs(Math.sin(this.time * 5)) * 1.1 : 0.12;
      }
    }
    // friend animations
    if (this.friend) this.friend.userData.anim.update(dt);
    if (this.pilot) this.pilot.userData.anim.update(dt);

    // render
    if (g.lowFx && g.renderEnabled) g.renderer.render(this.scene, this.camera);
    const fx = g.fx;
    if (fx && g.renderEnabled && !g.lowFx) {
      fx.setScene(this.scene, this.camera);
      fx.u.uHeat.value = 0.12;
      fx.u.uGrain.value = 0.08;
      fx.u.uSat.value = this.phase === 'impact' ? 0.2 : 1;
      fx.u.uAberration.value = this.phase === 'lean' || this.phase === 'buckle' ? 0.0035 : 0.0016;
      fx.u.uZoomBlur.value = this.doorsOff ? 0.4 : 0;
      fx.render(dt);
    }
  }

  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  exit() {
    this.ui.remove();
    if (this.unsubTap) this.unsubTap();
    stopAmbience(0.5);
  }
}
