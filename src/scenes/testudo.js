// Mission 2 — "ЧЕРЕПАХА": SWAT builds a testudo shield wall on the plaza, mortar barrage breaks it.
// Third-person cinematic gameplay: you fight alongside the squad, then the formation is ordered.
import * as THREE from 'three';
import { buildStreetScene } from '../art/city.js';
import { createCharacter, aimCharacter, setMoving, setCrouch, killCharacter, hurtCharacter } from '../art/character.js';
import { createRiotShield, createCoverBlock, createBeacon } from '../art/props.js';
import { createPickup } from '../art/vehicles.js';
import { Effects } from '../art/effects.js';
import { ViewModel, createViewModelScene } from '../art/viewmodel.js';
import { Player } from '../game/player.js';
import { createHelicopter } from '../art/vehicles.js';
import { Enemy } from '../game/enemy.js';
import { FpsHud } from '../game/hud.js';
import { Dialogue, el, $, letterbox } from '../core/ui.js';
import { score, sfx, setAmbience, onAudioReady } from '../core/audio.js';
import { clamp, rand, lerp, angleLerp, d2, smoothstep } from '../core/utils.js';

// The Testudo defense scene. Big set piece with 3 phases:
//  1. FORMATION — order the squad into testudo; shields lock together.
//  2. BOMBARDMENT — mortars rain down; the roof of shields can't stop shrapnel; wall breaks.
//  3. EVAC — rally and run for the evac point with sniper cover.
export class TestudoScene {
  constructor(game) {
    this.game = game;
    this.name = 'testudo';
    this.scene = buildStreetScene();
    this.camera = game.camera;
    this.scene.userData.camera = this.camera;
    this.vmScene = createViewModelScene(this.camera);
    this.vm = new ViewModel(this.camera, this.vmScene);
    this.player = new Player(game);
    this.player.vm = this.vm;
    this.player.applySettings(game.settings);
    this.effects = new Effects(this.scene);
    this.ui = el('div', 'scene-ui');
    game.uiRoot.appendChild(this.ui);
    this.enemies = [];
    this.squad = [];
    this.shields = [];
    this.time = 0;
    this.phase = 'intro';
    this.wantsPointerLock = true;
    this.allowUnlocked = false;
    this.pauseSub = 'Глава 2 · Черепаха';
    this.combatStarted = false;
    this.mortars = [];
    this.mortarTimer = 3;
    this.waveIndex = 0;
    this.formation = null;
    this.dialogue = null;
    this.objective = null;
    this.letterboxed = false;
    this.player.onFire = (o, d) => this.playerFire(o, d);
    this.player.onDeath = () => this.onDeath();
    this.player.onDamage = () => this.onDamage();
    this.intermissionDone = false;
    this.plazaCenter = new THREE.Vector3(0, 0, -40);
    this.setup();
  }

  setup() {
    const P = this.player;
    P.setBounds(-11.4, 11.4, -100, 70);
    const addC = (x, z, hw, hd) => P.addCollider(x, z, hw, hd);
    for (let i = -1; i <= 1; i += 2) addC(i * 14, -20, 4, 110);
    addC(0, -112, 17, 8);
    addC(0, 80, 16, 6);
    // plaza props: cover blocks arranged for a firefight
    const coverSpots = [
      [-6, -20], [6, -22], [-7, -28], [7.5, -30], [-5, -36], [5.5, -38],
      [-8, -44], [8, -46], [-4, -52], [4, -54], [-6, -60], [6, -62],
    ];
    for (const [x, z] of coverSpots) {
      const b = createCoverBlock();
      b.position.set(x, 0, z);
      b.rotation.y = (Math.random() - 0.5) * 0.5;
      this.scene.add(b);
      addC(x, z, 0.9, 0.4);
    }
    // SWAT squad (6 + captain)
    const squadDefs = [
      { name: 'СЕРЖАНТ «ГУС»', kind: 'swat', x: 1.8, z: 8, yaw: Math.PI },
      { name: 'БОЕЦ «КОСТЬ»', kind: 'swat', x: -1.4, z: 8.6, yaw: Math.PI * 1.05 },
      { name: 'БОЕЦ «ПИЛА»', kind: 'swat', x: 3.8, z: 6.8, yaw: Math.PI * 0.95 },
      { name: 'БОЕЦ «МАЛОЙ»', kind: 'swat', x: -3.6, z: 6.8, yaw: Math.PI * 1.1 },
      { name: 'БОЕЦ «СОКОЛ»', kind: 'swat', x: 5.6, z: 9.6, yaw: Math.PI },
      { name: 'БОЕЦ «ТИХИЙ»', kind: 'swat', x: -5.4, z: 9.6, yaw: Math.PI },
    ];
    for (const d of squadDefs) {
      const c = createCharacter('swat', { weaponStyle: 'm4' });
      c.position.set(d.x, 0, d.z);
      c.rotation.y = d.yaw;
      aimCharacter(c, false);
      this.scene.add(c);
      const shield = createRiotShield();
      shield.position.set(0, 0, 0.36);
      shield.visible = false;
      c.add(shield);
      this.squad.push({ root: c, name: d.name, shield, alive: true, pos: c.position, shieldHeld: false, downT: 0 });
    }
    // captain
    const cap = createCharacter('police', { weaponStyle: 'm4' });
    cap.position.set(0, 0, 10.5);
    cap.rotation.y = Math.PI;
    this.scene.add(cap);
    this.captain = { root: cap, name: 'КАПИТАН ОРТИС', alive: true };
    this.squad.push(this.captain);
    // wounded soldier for the optional rescue
    const wounded = createCharacter('swat', { weaponStyle: 'm4' });
    wounded.position.set(-4.6, 0, -30);
    wounded.rotation.x = 0.3;
    this.scene.add(wounded);
    this.wounded = { root: wounded, name: 'БОЕЦ «МЕДИК»', alive: false, saved: false, pos: new THREE.Vector3(-4.6, 0, -30) };
    // evac point — two helis + a truck beyond the plaza
    this.buildEvac();
    // marker for entry
    this.markerPos = new THREE.Vector3(0, 0, 2);
  }

  buildEvac() {
    this.evac = new THREE.Group();
    // landing zone marker
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.08, 32), new THREE.MeshStandardMaterial({ color: 0x2a2a26, roughness: 1 }));
    pad.position.y = 0.02;
    pad.position.z = -78;
    pad.position.x = 20;
    this.scene.add(pad);
    // H marking
    const hMat = new THREE.MeshBasicMaterial({ color: 0xd8d0b8 });
    const h1 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 5), hMat);
    h1.rotation.x = -Math.PI / 2; h1.position.set(19, 0.1, -78); this.scene.add(h1);
    const h2 = h1.clone(); h2.position.x = 21.4; this.scene.add(h2);
    const h3 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.3), hMat);
    h3.rotation.x = -Math.PI / 2; h3.position.set(20.2, 0.1, -78); this.scene.add(h3);
  }

  enter() {
    const g = this.game;
    g.state.kills = 0; g.state.headshots = 0; g.state.shots = 0; g.state.hits = 0;
    this.hud = new FpsHud(g, { mission: 'ГЛАВА 2 · ЧЕРЕПАХА' });
    this.ui.appendChild(this.hud.ui);
    this.dialogue = new Dialogue(this.ui);
    this.objective = this.hud.objective;
    this.hud.setHp(100);
    this.player.updateAmmoHud();
    this.player.spawn(0, 18, 0);
    this.player.fpsCam.lookAt(0, 0);
    onAudioReady(() => { score.startTheme('testudo'); setAmbience('night'); });
    this.showMissionCard('ГЛАВА 2', 'ЧЕРЕПАХА', 'Площадь · 01:12', () => this.beginFormation());
  }

  showMissionCard(kicker, title, sub, cb) {
    const card = el('div', 'mission-card', `
      <div class="mc-inner">
        <div class="mc-kicker">${kicker}</div>
        <div class="mc-title">${title}</div>
        <div class="mc-line"></div>
        <div class="mc-sub">${sub}</div>
      </div>`);
    this.ui.appendChild(card);
    requestAnimationFrame(() => card.classList.add('in'));
    setTimeout(() => {
      card.classList.remove('in');
      setTimeout(() => { card.remove(); cb && cb(); }, 900);
    }, 3200);
  }

  beginFormation() {
    this.phase = 'formation';
    this.player.lockMove = true;
    this.hud.setVisible(false);
    this.letterbox(true);
    this.objective.set('Построить «черепаху» — щиты вперёд, по бокам и над головой');
    setAmbience('night');
    this.radioQueue = [
      { name: 'РАЦИЯ · ШТАБ', text: 'Ортис, на площади разворачиваем «черепаху». Картель пошёл на прорыв. Они бьют минами.', dur: 3200 },
      { name: 'РАЦИЯ · КАПИТАН ОРТИС', text: 'Слышали? Щиты вперёд. Боковые и верхние — в строй. Держим!', dur: 2800 },
    ];
    this.radioIndex = 0;
    this.nextRadio(() => {
      this.startTestudoFormation();
    });
  }
  nextRadio(done) {
    if (this.radioIndex >= this.radioQueue.length) { done && done(); return; }
    const r = this.radioQueue[this.radioIndex++];
    this.runRadio(r.name, r.text, r.dur).then(() => this.nextRadio(done));
  }
  runRadio(name, text, dur = 3000) {
    const box = el('div', 'radio-line');
    box.innerHTML = `<div class="rl-k">${name}</div><div class="rl-t">${text}</div>`;
    this.ui.appendChild(box);
    requestAnimationFrame(() => box.classList.add('in'));
    sfx.radio(true);
    return new Promise(r => setTimeout(() => { box.classList.remove('in'); setTimeout(() => box.remove(), 500); r(); }, dur));
  }

  // Squad moves into a tight testudo formation; shields rise. Player can watch / join.
  startTestudoFormation() {
    this.phase = 'forming';
    this.letterbox(false);
    this.hud.setVisible(true);
    this.player.lockMove = false;
    this.objective.set('Встать в строй «черепахи» — занять место в центре');
    this.hud.hint.show('Подойди к построению и нажми <b>F</b>, чтобы поднять щит', 5000, 'top');
    // formation slots relative to captain at (0,0,4)
    const cx = 0, cz = 2;
    const slots = [
      { x: 0, z: -1.5, type: 'front' },
      { x: -1.1, z: -1.2, type: 'front' },
      { x: 1.1, z: -1.2, type: 'front' },
      { x: -2.2, z: -0.6, type: 'sideL' },
      { x: 2.2, z: -0.6, type: 'sideR' },
      { x: 0, z: -2.6, type: 'roof' },
    ];
    let idx = 0;
    for (const s of this.squad) {
      if (!s.root || s === this.captain) continue;
      const slot = slots[idx % slots.length];
      idx++;
      const target = new THREE.Vector3(cx + slot.x, 0, cz + slot.z);
      s.formTarget = target;
      s.slot = slot.type;
      s.root.userData.formT = 0;
    }
    this.formationCenter = new THREE.Vector3(cx, 0, cz);
    this.formationActive = true;
    this.formationT = 0;
    // formation HUD ring on the ground
    const ringGeo = new THREE.RingGeometry(2.6, 2.9, 40);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
    this.formationRing = new THREE.Mesh(ringGeo, ringMat);
    this.formationRing.rotation.x = -Math.PI / 2;
    this.formationRing.position.set(cx, 0.05, cz);
    this.scene.add(this.formationRing);
  }

  onEnemyKilled(e) {
    if (e._counted) return;
    e._counted = true;
  }

  playerFire(origin, dir) {
    const ray = new THREE.Raycaster(origin, dir, 0.1, 200);
    const meshes = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.root.traverse(o => { if (o.isMesh) { o.userData.enemy = e; meshes.push(o); } });
    }
    const hits = ray.intersectObjects(meshes, false);
    let end = origin.clone().addScaledVector(dir, 120);
    if (hits[0]) {
      const e = hits[0].object.userData.enemy;
      const isHead = hits[0].point.distanceTo(e.headPos()) < 0.34;
      e.hit(isHead ? 46 : 24, isHead);
      this.game.state.hits++;
      this.hud.hit(isHead ? 'head' : 'hit');
      this.effects.blood(hits[0].point, dir.clone().negate());
      sfx.hit();
      if (!e.alive) { this.game.state.kills++; this.hud.addKill(e.name + (isHead ? ' · в голову' : '')); sfx.kill(); }
      end = hits[0].point;
    } else {
      // world ray
      const worldHit = this.worldRay(origin, dir);
      if (worldHit) { end = worldHit; this.effects.impact(end, new THREE.Vector3(0, 1, 0), { sparks: 4 }); }
    }
    this.effects.tracer(origin.clone().addScaledVector(dir, 0.9), end, 0xffd28a, 0.8);
  }
  worldRay(origin, dir) {
    const rc = new THREE.Raycaster(origin, dir, 0.1, 120);
    const targets = [];
    this.scene.traverse(o => { if (o.isMesh && o.userData.isWorld) targets.push(o); });
    const hits = rc.intersectObjects(targets.length ? targets : this.scene.children, true);
    return hits[0] ? hits[0].point : null;
  }

  update(dt) {
    this.time += dt;
    const g = this.game;
    this.scene.userData.updateEnv(dt, this.time);
    this.effects.update(dt);
    this.hud.update(dt);
    this.hud.tickTimer(this.time);
    this.player.update(dt);
    if (g.input.hit('KeyF') && this.phase === 'forming') this.tryJoinFormation();

    // squad animation + formation movement
    for (const s of this.squad) {
      const a = s.root.userData.anim;
      if (s.formTarget) {
        const to = s.formTarget.clone().sub(s.root.position);
        to.y = 0;
        const d = to.length();
        if (d > 0.15) {
          to.normalize();
          s.root.position.addScaledVector(to, dt * 2.6);
          s.root.rotation.y = angleLerp(s.root.rotation.y, Math.atan2(-to.x, -to.z), dt * 6);
          setMoving(s.root, 2.6);
        } else {
          setMoving(s.root, 0);
          s.root.rotation.y = Math.PI;
          s.formTarget = null;
          // raise shield
          if (s.shield && !s.shieldHeld) {
            s.shieldHeld = true;
            s.shield.visible = true;
            s.shieldRaise = 0;
            sfx.click(1200, 0.2);
          }
        }
      }
      if (s.shield && s.shieldHeld) {
        s.shieldRaise = Math.min(1, (s.shieldRaise || 0) + dt * 4);
        const r = s.shieldRaise;
        if (s.slot === 'front') {
          s.shield.position.set(0, lerp(-0.8, 0, r), lerp(0.2, 0.42, r)); s.shield.rotation.set(0, 0, 0);
        } else if (s.slot === 'sideL') {
          s.shield.position.set(lerp(-0.9, -0.42, r), lerp(-0.8, 0, r), 0.15); s.shield.rotation.set(0, -Math.PI / 2, 0);
        } else if (s.slot === 'sideR') {
          s.shield.position.set(lerp(0.9, 0.42, r), lerp(-0.8, 0, r), 0.15); s.shield.rotation.set(0, Math.PI / 2, 0);
        } else if (s.slot === 'roof') {
          s.shield.position.set(0, lerp(-0.2, 1.15, r), lerp(0.2, 0.55, r)); s.shield.rotation.set(lerp(0, -1.05, r), 0, 0);
        }
      }
      a.update(dt);
    }
    if (this.formationRing) {
      this.formationRing.rotation.z += dt * 0.4;
      this.formationRing.material.opacity = 0.25 + Math.sin(this.time * 3) * 0.12;
    }
    // formation assembly detection
    if (this.phase === 'forming') {
      const count = this.squad.filter(s => s.shieldHeld).length;
      if (count >= 6 && !this.formationReady) {
        this.formationReady = true;
        this.objective.complete('Строй «черепаха» собран');
        this.formationReadyT = 0;
      }
      if (this.player.pos.distanceTo(this.formationCenter) < 3.4) {
        this.inFormationZone = true;
        if (!this._showJoin) { this._showJoin = true; this.hud.hint.show('Нажми <b>F</b> — поднять щит и встать в строй', 0, 'mid'); }
      }
    }
    // once the squad is closed up, the player has a short window to join — then the captain pulls him in
    if (this.formationReady && this.phase === 'forming') {
      this.formationReadyT = (this.formationReadyT || 0) + dt;
      if (!this._joined && this.formationReadyT > 1.2) {
        this.hud.hint.show('Капитан: «В строй! Сюда, за щиты!»', 2400, 'top');
      }
      if (!this._joined && this.formationReadyT > 7.5) this.tryJoinFormation(true);
      if (this._joined && !this.barrageQueued && this.formationReadyT > 9) this.startBarrageWhenReady();
    }
    if (this.barrageQueued && this.phase === 'forming') {
      this.barrageQueueT -= dt;
      if (this.barrageQueueT <= 0) this.beginBarrage();
    }
    // player's shield rises into place
    if (this.playerShield) {
      this.shieldRaiseT = Math.min(1, (this.shieldRaiseT || 0) + dt * 2.4);
      const r = this.shieldRaiseT;
      const fs = this.playerShield.userData.finalScale;
      this.playerShield.scale.setScalar(0.001 + r * fs);
      const rp = this.playerShield.userData.restPos;
      this.playerShield.position.set(rp.x, rp.y - (1 - r) * 0.45, rp.z + (1 - r) * 0.1);
      this.playerShield.rotation.z = 0.24 + Math.sin(this.time * 1.4) * 0.01;
      this.playerShield.rotation.x = 0.06 + Math.sin(this.time * 0.9) * 0.006 - (this.player.vel ? Math.min(0.05, Math.hypot(this.player.vel.x, this.player.vel.z) * 0.01) : 0);
    }
    // bombardment
    if (this.phase === 'barrage') this.updateBarrage(dt);
    // enemies (assault waves during barrage)
    const ctx = {
      playerPos: this.player.pos, playerCrouching: this.player.crouching,
      playerSpeed: Math.hypot(this.player.vel.x, this.player.vel.z),
      combat: this.combatStarted, playerAlive: !this.player.dead, alive: true,
      enemyShot: (sh, from, dir, dmg) => this.enemyBullet(sh, from, dir, dmg), timeScale: 1,
    };
    for (const e of this.enemies) e.update(dt, this.player, ctx);
    if (this.evacDelay > 0) {
      this.evacDelay -= dt;
      if (this.evacDelay <= 0) this.beginEvac();
    }
    // evac trigger
    if (this.phase === 'evac' && this.player.pos.distanceTo(new THREE.Vector3(20, this.player.pos.y, -78)) < 8) {
      this.reachEvac();
    }
    if (this.phase === 'evac') this.updateEvac(dt);
    if (this.wounded && this.phase === 'barrage' && !this.wounded.saved && this.wounded.alive) {
      this.wounded.root.rotation.z = Math.sin(this.time * 0.7) * 0.03;
      if (this.player.pos.distanceTo(this.wounded.pos) < 2.2 && g.input.hit('KeyE')) {
        this.wounded.saved = true;
        this.game.state.rescued = true;
        this.hud.toasts.add('Боец «Медик» спасён', 'head', '✚');
        this.hud.hint.show('Опционально: боец спасён. Он пойдёт с нами.', 3000, 'top');
        sfx.uiConfirm();
      }
    }
    if (g.lowFx && g.renderEnabled) g.renderer.render(this.scene, this.camera);
    const fx = g.fx;
    if (fx && g.renderEnabled && !g.lowFx) {
      fx.setScene(this.scene, this.camera);
      fx.u.uHeat.value = 0.3;
      fx.u.uGrain.value = 0.07;
      fx.u.uDamage.value = clamp((100 - this.player.hp) / 100 * 0.55, 0, 0.5);
      fx.render(dt);
    }
    if (g.renderEnabled) {
      const vc = g.vmCamera;
      if (vc.aspect !== this.camera.aspect) { vc.aspect = this.camera.aspect; vc.updateProjectionMatrix(); }
      g.renderer.autoClear = false;
      g.renderer.clearDepth();
      g.renderer.render(this.vmScene, vc);
      g.renderer.autoClear = true;
    }
  }

  tryJoinFormation(auto = false) {
    if (this._joined) return;
    this._joined = true;
    this.inFormation = true;
    this.hud.hint.hide();
    this.objective.complete('В строю');
    sfx.uiConfirm();
    this.player.lockMove = true;
    this.hud.toasts.add(auto ? 'Капитан втянул тебя в строй' : 'Ты в «черепахе»', 'info', '🛡');
    // close the formation around the player and raise his shield
    this.formationCenter.set(0, 0, 2);
    this.playerShield = this.makePlayerShield();
    if (this.formationRing) this.formationRing.material.color.setHex(0x7ee08a);
    if (this.formationReady) this.startBarrageWhenReady();
  }

  // Big tower shield held by the player: attached to the scene in front of the camera so it reads in first person.
  makePlayerShield() {
    const g = new THREE.Group();
    const faceM = new THREE.MeshStandardMaterial({ color: 0x252b32, roughness: 0.62, metalness: 0.45 });
    const rimM = new THREE.MeshStandardMaterial({ color: 0x6f7a86, roughness: 0.35, metalness: 0.8 });
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.02, 0.05), faceM);
    g.add(face);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.08, 0.02), rimM);
    rim.position.z = -0.03;
    g.add(rim);
    // vision slit
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.045, 0.06), new THREE.MeshBasicMaterial({ color: 0x05070a }));
    slit.position.set(0, 0.26, 0.005);
    g.add(slit);
    // stencilled "TESTUDO" feel via two amber studs
    [-0.2, 0.2].forEach(x => {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 6), new THREE.MeshStandardMaterial({ color: 0xffb45a, emissive: 0xff8a30, emissiveIntensity: 1.4 }));
      stud.rotation.x = Math.PI / 2;
      stud.position.set(x, -0.34, 0.03);
      g.add(stud);
    });
    // forearm brace on the camera-facing side
    const strapM = new THREE.MeshStandardMaterial({ color: 0x1a1d1f, roughness: 0.9 });
    [-0.16, 0.16].forEach((x) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.04), strapM);
      st.position.set(x, -0.1, 0.035);
      g.add(st);
    });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), strapM);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(0, 0.08, 0.045);
    g.add(grip);
    // held low-left, angled across the body so the view stays open
    g.position.set(-0.40, -0.42, -0.62);
    g.rotation.set(0.05, 0.34, 0.24);
    g.scale.setScalar(0.001);
    g.userData.finalScale = 0.72;
    g.userData.restPos = g.position.clone();
    this.camera.add(g);
    this.scene.add(this.camera);
    this.shieldRaiseT = 0;
    return g;
  }

  beginBarrage() {
    if (this.phase === 'barrage' || this.phase === 'routed' || this.phase === 'evac' || this.phase === 'ending') return;
    this.phase = 'barrage';
    this.combatStarted = true;
    this.objective.set('Держать строй — миномётный обстрел');
    score.startTheme('mortar');
    this.hud.hint.show('МИНОМЁТНЫЙ ОБСТРЕЛ', 2400, 'big');
    this.mortarTimer = 2.5;
    this.shellCount = 0;
    this.squadDown = 0;
    sfx.whistle();
    // spawn assaulting cartel from the far end of the plaza
    this.spawnAssault();
    this.letterbox(false);
    this.hud.setVisible(true);
  }

  // The squad holds the formation until the player is actually inside it.
  startBarrageWhenReady() {
    if (this.barrageQueued) return;
    this.barrageQueued = true;
    this.barrageQueueT = 3.2;
  }

  spawnAssault() {
    const positions = [[-8, -70], [8, -74], [-3, -82], [5, -86], [0, -92]];
    for (const [x, z] of positions) {
      const e = new Enemy(this.scene, 'cartel', new THREE.Vector3(x, 0, z), { hp: 100, accuracy: 0.95, name: 'Штурмовик картеля' });
      this.scene.add(e.root);
      e.onDeathCb = (d) => this.onEnemyKilled(d);
      e.moveTo(new THREE.Vector3(x * 0.4, 0, -50 + Math.random() * 10));
      this.enemies.push(e);
    }
    this.assaultTimer = 0;
  }

  updateBarrage(dt) {
    this.mortarTimer -= dt;
    // shell pattern: 30 shells over ~25s, intensifying
    const total = 30;
    const interval = lerp(1.4, 0.55, clamp(this.shellCount / total, 0, 1));
    if (this.mortarTimer <= 0 && this.shellCount < total) {
      this.mortarTimer = interval;
      this.shellCount++;
      this.launchMortar();
    }
    // update shells
    for (const m of this.mortars) {
      m.t += dt;
      const k = clamp(m.t / m.dur, 0, 1);
      if (m.mesh) {
        m.mesh.position.set(
          lerp(m.from.x, m.to.x, k),
          lerp(m.from.y, m.to.y, k) + Math.sin(k * Math.PI) * 26,
          lerp(m.from.z, m.to.z, k)
        );
        m.mesh.position.y = Math.max(m.mesh.position.y, m.to.y + 0.4);
      }
      if (k >= 1) {
        m.done = true;
        this.mortarImpact(m.to);
      }
    }
    this.mortars = this.mortars.filter(m => !m.done);
    // squad members get hit at random during the barrage
    if (Math.random() < dt * 0.8) this.hitSquadMember();
    // check if enough squad went down -> break formation (never before the player is in the testudo)
    if (this.squadDown >= 3 && this.phase === 'barrage' && !this.formationBroken && this.inFormation) {
      this.formationBroken = true;
      this.breakDelay = 0.9;
    }
    // the barrage eventually burns itself out — the formation always breaks
    if (this.phase === 'barrage' && !this.formationBroken && this.shellCount >= total && this.mortars.length === 0) {
      this.formationBroken = true;
      this.breakDelay = 1.4;
    }
    if (this.breakDelay > 0) {
      this.breakDelay -= dt;
      if (this.breakDelay <= 0) this.breakFormation();
    }
    // assault enemies ensure firefight
    if (this.enemies.every(e => !e.alive) && this.phase === 'barrage') {
      // spawn more
      for (let i = 0; i < 3; i++) {
        const e = new Enemy(this.scene, 'cartel', new THREE.Vector3(rand(-9, 9), 0, -75 - i * 5), { hp: 100, accuracy: 0.9 });
        this.scene.add(e.root);
        e.onDeathCb = (d) => this.onEnemyKilled(d);
        e.moveTo(new THREE.Vector3(rand(-6, 6), 0, -42));
        this.enemies.push(e);
      }
    }
  }

  launchMortar() {
    // target: around the formation & player, biased to hit the squad
    const isSquadHit = Math.random() < 0.55;
    let tx, tz;
    if (isSquadHit) {
      const s = this.squad[Math.floor(Math.random() * this.squad.length)];
      tx = s.root.position.x + rand(-1.4, 1.4);
      tz = s.root.position.z + rand(-1.4, 1.4);
    } else {
      const angle = Math.random() * Math.PI * 2;
      const r = rand(2, 11);
      tx = this.player.pos.x + Math.cos(angle) * r;
      tz = this.player.pos.z + Math.sin(angle) * r;
    }
    const from = new THREE.Vector3(tx + rand(-16, 16), 95, tz - rand(20, 40));
    const to = new THREE.Vector3(tx, 0.1, tz);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), new THREE.MeshStandardMaterial({ color: 0xff8833, emissive: 0xff4411, emissiveIntensity: 3 }));
    shell.position.copy(from);
    this.scene.add(shell);
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.12, 3, 5, 1, true), new THREE.MeshBasicMaterial({ color: 0xffaa66, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    shell.add(trail);
    trail.position.y = 1.6;
    this.mortars.push({ mesh: shell, from, to, t: 0, dur: rand(1.6, 2.4) });
    const dist = this.player.pos.distanceTo(to);
    if (dist < 30) {
      setTimeout(() => sfx.mortarIncoming(), Math.max(0, (1.6 - dist / 30) * 1000));
    }
  }

  mortarImpact(point) {
    const dist = this.player.pos.distanceTo(point);
    this.effects.explosion(point, 1.2);
    sfx.explosion(dist * 0.15);
    this.player.fpsCam.addShake(clamp(1 - dist / 25, 0, 1) * 0.9);
    // damage to player if close
    if (dist < 5.5) {
      const dmg = lerp(34, 6, clamp(dist / 5.5, 0, 1));
      this.player.takeDamage(dmg, point.clone().add(new THREE.Vector3(0, 1, 0)));
    }
    // damage to squad shields/soldiers
    for (const s of this.squad) {
      if (!s.root || !s.root.visible) continue;
      const d = s.root.position.distanceTo(point);
      if (d < 2.6 && s.alive !== false) {
        // roof shields do nothing against shrapnel falling behind
        this.downSquad(s);
      }
    }
    // broken debris flying
    this.effects.debrisBurst(point, 8, 0x6a6258);
    // flying shells visual
    for (let i = 0; i < 6; i++) {
      this.effects.impact(point.clone().add(new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1))), new THREE.Vector3(0, 1, 0), { sparks: 3, decal: false });
    }
  }

  downSquad(s) {
    if (!s.alive) return;
    s.alive = false;
    this.squadDown++;
    s.downT = 0;
    s.shieldHeld = false;
    if (s.shield) s.shield.visible = false;
    s.root.rotation.x = 0.0;
    setCrouch(s.root, true);
    hurtCharacter(s.root);
    this.hud.hint.show(`${s.name} ранен`, 1500, '');
    if (!this.wounded.alive) {
      // pick one to be the wounded rescue target
      this.wounded.alive = true;
      this.wounded.root = s.root;
      this.wounded.pos = s.root.position;
      this.wounded.name = s.name;
      this.objective.set('Помочь раненому бойцу (опционально)');
    }
  }

  hitSquadMember() {
    // stray shrapnel near a random squad member
    const alive = this.squad.filter(s => s.root && s.alive !== false && s.root.visible);
    if (!alive.length) return;
    const s = alive[Math.floor(Math.random() * alive.length)];
    const p = s.root.position.clone();
    p.x += rand(-1.2, 1.2);
    p.z += rand(-1.2, 1.2);
    if (Math.random() < 0.35) this.downSquad(s);
    else this.effects.impact(p.clone().setY(0.4), new THREE.Vector3(0, 1, 0), { sparks: 5, decal: false });
  }

  breakFormation() {
    this.phase = 'routed';
    this.objective.set('Строй рухнул! Прорваться к точке эвакуации');
    score.startTheme('escape');
    this.hud.hint.show('СТРОЙ РАЗБИТ · РАССРЕДОТОЧИТЬСЯ', 3000, 'big');
    for (const s of this.squad) {
      if (s.root && s.alive !== false) {
        s.shieldHeld = false;
        if (s.shield) s.shield.visible = false;
        s.formTarget = new THREE.Vector3(rand(-7, 7), 0, rand(-24, -12));
        s.slot = null;
        s.root.userData.anim.waveT = 0;
      }
    }
    this.player.lockMove = false;
    const beac = createBeacon(0xff5a20);
    beac.position.set(4.5, 0, -55);
    this.scene.add(beac);
    this.beacon = beac;
    this.evacDelay = 2.2;
  }

  beginEvac() {
    this.phase = 'evac';
    this.objective.set('Прорваться к точке эвакуации');
    this.hud.hint.show('К точке эвакуации на площади', 3000, 'top');
    this.evacMarker = createBeacon(0x50f0ff);
    this.evacMarker.position.set(20, 0, -78);
    this.scene.add(this.evacMarker);
    this.evacT = 0;
    this.support = [];
  }

  updateEvac(dt) {
    this.evacT += dt;
    if (this.beacon) {
      this.beacon.userData.lamp.material.emissiveIntensity = 3 + Math.sin(this.time * 8) * 2;
      this.beacon.userData.light.intensity = 12 + Math.sin(this.time * 8) * 8;
    }
    if (this.evacMarker) {
      this.evacMarker.userData.lamp.material.emissiveIntensity = 3 + Math.sin(this.time * 5) * 2;
    }
    // support helis arrive
    if (this.evacT > 6 && !this.evacHeli) {
      this.evacHeli = true;
      this.helis = [];
      for (let i = 0; i < 2; i++) {
        const h = createHelicopter();
        h.scale.setScalar(1.1);
        h.position.set(20 + i * 10, 20, -110 - i * 12);
        this.scene.add(h);
        this.helis.push({ obj: h, speed: 14, landed: false, x: 20 + i * 8, z: -78 });
      }
      this.hud.hint.show('Прибыла поддержка — вертолёты на площадке', 3200, 'big');
      this.runRadio('РАЦИЯ · ШТАБ', 'Держитесь! Два борта идут на ваш сигнал.', 2800);
    }
    if (this.helis) {
      for (const h of this.helis) {
        if (h.landed) continue;
        const to = new THREE.Vector3(h.x, 0, h.z).sub(h.obj.position);
        to.y = 0;
        const d = to.length();
        if (d < 0.2) { h.landed = true; continue; }
        to.normalize();
        h.obj.position.addScaledVector(to, Math.min(h.speed * dt, d));
        h.obj.rotation.y = angleLerp(h.obj.rotation.y, Math.atan2(-to.x, -to.z), dt * 2);
        h.obj.position.y = lerp(h.obj.position.y, 0, dt * 0.4);
        h.obj.userData.update(dt);
      }
    }
    // squad runs to evac
    for (const s of this.squad) {
      if (!s.root || s.alive === false) continue;
      const to = new THREE.Vector3(20 + rand(-2, 2), 0, -76).sub(s.root.position);
      to.y = 0;
      const d = to.length();
      if (d > 1.2) {
        to.normalize();
        s.root.position.addScaledVector(to, dt * 3.0);
        s.root.rotation.y = angleLerp(s.root.rotation.y, Math.atan2(-to.x, -to.z), dt * 6);
        setMoving(s.root, 3);
      } else setMoving(s.root, 0);
    }
  }

  reachEvac() {
    if (this.phase === 'ending') return;
    this.phase = 'ending';
    this.player.lockMove = true;
    letterbox(this.ui, true);
    score.stop(1);
    this.hud.hint.show('ЭВАКУАЦИЯ', 2000, 'big');
    setTimeout(() => {
      const f = el('div', 'fade-solid');
      this.ui.appendChild(f);
      requestAnimationFrame(() => f.classList.add('in'));
      setTimeout(() => this.game.setScene('heli'), 1500);
    }, 2000);
  }

  enemyBullet(shooter, from, dir, dmg) {
    const p = this.player.camera.position.clone();
    const to = p.clone().sub(from);
    const dist = to.length();
    const ang = dir.angleTo(to.normalize());
    const cone = Math.atan(0.42 / Math.max(1, dist)) + 0.015;
    this.effects.tracer(from, ang < cone ? p : from.clone().addScaledVector(dir, 40), 0xff9050, 0.7);
    if (ang < cone) this.player.takeDamage(dmg, from);
  }
  onDamage() { sfx.heartbeat(); }
  onDeath() {
    this.player.lockMove = true;
    letterbox(this.ui, true);
    setTimeout(() => this.game.setScene('testudo'), 2400);
  }
  letterbox(on) {
    letterbox(this.ui, on);
    this.letterboxed = on;
  }
  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  exit() {
    this.ui.remove();
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
  }
  onResume() { this.game.input.requestLock(); }
  applySettings(s) { this.player.applySettings(s); }
}
