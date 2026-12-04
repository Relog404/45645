// MISSION 1 — "ПЕРИМЕТР": night street, empty protest cordon, dialogues, then cartel pickups arrive.
import * as THREE from 'three';
import { buildStreetScene } from '../art/city.js';
import { createPickup, createTechnical } from '../art/vehicles.js';
import { createCharacter, aimCharacter, setMoving, setCrouch, hurtCharacter, killCharacter, waveCharacter } from '../art/character.js';
import { Effects } from '../art/effects.js';
import { ViewModel, createViewModelScene } from '../art/viewmodel.js';
import { createMissionMarker, createAmmoCrate } from '../art/props.js';
import { Player } from '../game/player.js';
import { Enemy } from '../game/enemy.js';
import { FpsHud } from '../game/hud.js';
import { Dialogue, el, $, letterbox } from '../core/ui.js';
import { score, sfx, setAmbience, onAudioReady } from '../core/audio.js';
import { clamp, rand, lerp, angleLerp, mulberry32 } from '../core/utils.js';

const MISSION_MUSIC = 'street';

export class StreetScene {
  constructor(game) {
    this.game = game;
    this.name = 'street';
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
    this.hud = null;
    this.enemies = [];
    this.friendlies = [];
    this.trucks = [];
    this.time = 0;
    this.phase = 'intro';
    this.phaseT = 0;
    this.dialogue = null;
    this.queued = [];
    this.triggerDone = {};
    this.wantsPointerLock = true;
    this.allowUnlocked = false;
    this.pauseSub = 'Глава 1 · Периметр';
    this.trucksArrived = false;
    this.combatStarted = false;
    this.enemyShots = [];
    this.score = 0;
    this.wave = 0;
    this.killsNeeded = 0;
    this.spawnQueue = [];
    this.interact = null;
    this.fadeEl = null;
    this.objective = null;
    this.tutorialStep = 0;
    this.adsTime = 0;
    this.zoneLookT = 0;
    this.combatFinished = false;
    this.dialogueOpen = false;
    this.inputBlockT = 0;
    this.flags = game.state.flags;
    this.letterboxOn = false;
    this.timeScale = 1;
    this.freezeT = 0;
    this.hitStop = 0;
    this.lookForwardT = 0;
    this.buildSetup();
  }

  buildSetup() {
    const P = this.player;
    P.setBounds(-11.4, 11.4, -100, 88);
    P.spawn(0.5, 26, 0);
    P.fpsCam.lookAt(0, 0);
    // colliders: buildings, barricades, cars
    const addC = (x, z, hw, hd) => P.addCollider(x, z, hw, hd);
    for (let i = -1; i <= 1; i += 2) {
      addC(i * 14, 0, 4, 100);
    }
    addC(0, 96, 16, 6);
    addC(0, -112, 17, 8);
    // perimeter barricades
    [[-6, 8], [-2, 9.2], [3, 9.0], [7, 8.2], [-8.5, 2], [8.5, 2]].forEach(([x, z]) => addC(x, z, 0.9, 0.2));
    addC(-9.2, 6, 0.4, 1.7);
    addC(9.2, 5.5, 0.4, 1.7);
    addC(0, -14, 2.2, 0.4);
    // crashed police car
    this.policeCar = this.makePoliceCar(4.4, 3.5, 0.6);
    addC(4.4, 3.5, 1.2, 2.3);
    // friendlies (SWAT + police + captain)
    this.captain = this.addFriendly('police', new THREE.Vector3(-3.2, 0, 5.2), Math.PI * 0.92, 'Капитан Ортис');
    this.swat1 = this.addFriendly('swat', new THREE.Vector3(2.8, 0, 5.6), Math.PI * 1.06, 'Сержант «Гус»');
    this.swat2 = this.addFriendly('swat', new THREE.Vector3(-1.0, 0, 6.6), Math.PI * 0.96, 'Боец SWAT');
    this.swat3 = this.addFriendly('swat', new THREE.Vector3(5.0, 0, 6.2), Math.PI * 1.12, 'Боец SWAT');
    this.police1 = this.addFriendly('police', new THREE.Vector3(6.0, 0, 2.2), Math.PI * 1.2, 'Патрульный');
    this.police1.userData.anim.crouchTarget = 0.6;
    // mission marker for the perimeter
    this.marker = createMissionMarker();
    this.marker.position.set(0.5, 0, 9.5);
    this.scene.add(this.marker);
    // ammo crate near a barricade
    this.ammoCrate = createAmmoCrate();
    this.ammoCrate.position.set(-6.4, 0, 11.2);
    this.scene.add(this.ammoCrate);
  }

  makePoliceCar(x, z, rotY) {
    const g = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color: 0xd8dcde, roughness: 0.4, metalness: 0.3 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x14284a, roughness: 0.45, metalness: 0.3 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.5, 4.5), paint); body.position.y = 0.65; g.add(body);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 2.1), blue); cab.position.set(0, 1.12, -0.2); g.add(cab);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.97, 0.16, 4.5), blue); stripe.position.y = 0.66; g.add(stripe);
    const lightbar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0x0c0e10 }));
    lightbar.position.set(0, 1.44, -0.1); g.add(lightbar);
    const blueL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.25), new THREE.MeshStandardMaterial({ color: 0x2040ff, emissive: 0x2040ff, emissiveIntensity: 1.5 }));
    blueL.position.set(0.28, 1.46, -0.1); g.add(blueL);
    const redL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.25), new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 0.3 }));
    redL.position.set(-0.28, 1.46, -0.1); g.add(redL);
    const wheelM = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.95 });
    [[-0.92, 1.45], [0.92, 1.45], [-0.92, -1.45], [0.92, -1.45]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), wheelM);
      w.rotation.z = Math.PI / 2; w.position.set(wx, 0.42, wz); g.add(w);
    });
    // bullet holes look: dark spots
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(new THREE.CircleGeometry(0.05 + Math.random() * 0.04, 6), new THREE.MeshBasicMaterial({ color: 0x0a0a0a }));
      s.position.set((Math.random() - 0.5) * 1.9, 0.55 + Math.random() * 0.6, 2.26 + 0.001);
      g.add(s);
    }
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    g.rotation.z = 0.04;
    this.scene.add(g);
    // smoke from hood
    this.policeSmoke = { pos: new THREE.Vector3(x, 0.8, z + 1.8), t: 0 };
    return g;
  }

  addFriendly(kind, pos, yaw, name) {
    const c = createCharacter(kind, { weaponStyle: 'm4' });
    c.position.copy(pos);
    c.rotation.y = yaw;
    aimCharacter(c, false);
    this.scene.add(c);
    const f = { root: c, name, kind, yaw };
    c.userData.role = f;
    this.friendlies.push(f);
    return c;
  }

  enter() {
    const g = this.game;
    g.state.shots = 0; g.state.hits = 0; g.state.kills = 0;
    this.hud = new FpsHud(g, { mission: 'ГЛАВА 1 · ПЕРИМЕТР' });
    this.ui.appendChild(this.hud.ui);
    this.dialogue = new Dialogue(this.ui);
    this.objective = this.hud.objective;
    this.hud.setHp(100);
    this.player.updateAmmoHud();
    this.player.onFire = (origin, dir) => this.playerFire(origin, dir);
    this.player.onDamage = () => this.onPlayerDamage();
    this.player.onDeath = () => this.onPlayerDeath();
    onAudioReady(() => {
      score.startTheme('street');
      setAmbience('street');
    });
    this.phase = 'card';
    this.showMissionCard('ГЛАВА 1', 'ПЕРИМЕТР', 'Мехикали · 23:47', () => this.startIntro());
    this.game.input.onLockChange = (locked) => {
      if (locked && (this.phase === 'intro' || this.phase === 'walk')) this.hud.hint.show(`<b>WASD</b> — движение · <b>Shift</b> — бег · <b>ПКМ</b> — прицел`, 4000, '');
    };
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
    }, 3400);
  }

  startIntro() {
    // the mission card callback can fire after the scene already advanced — never rewind the scene
    if (this.phase !== 'intro' && this.phase !== 'card') return;
    this.phase = 'walk';
    this.phaseT = 0;
    this.objective.set('Пройти к оцеплению и поговорить с капитаном Ортисом');
    // show hint about head-follow mechanic once player looks around
  }

  // ---------------- dialogues ----------------
  say(name, text, opts = {}) {
    this.dialogueOpen = true;
    this.player.dialogueMode = true;
    this.inputBlockT = 0.15;
    const sound = name.includes('РАЦИЯ') || opts.voice === 'radio' ? () => sfx.radio(true) : () => sfx.typewriter();
    this.dialogue._open(opts.voice || 'protagonist');
    this.dialogue.show(name, text, { ...opts, sound, speed: opts.speed || 16 });
    this.dialogue.contEl.style.opacity = 0;
    return this.waitForAdvance(opts.choices).then(() => {
      this.dialogueOpen = false;
      this.player.dialogueMode = false;
    });
  }
  waitForAdvance(choices) {
    return new Promise(resolve => {
      let done = false;
      let auto = null;
      const finish = (v) => {
        if (done) return;
        done = true;
        clearTimeout(auto);
        clearInterval(watch);
        window.removeEventListener('keydown', keyHandler);
        window.removeEventListener('mousedown', mouseHandler);
        this.dialogue.onChoice = null;
        this.dialogue.onTyped = null;
        this.dialogue.choicesEl.innerHTML = '';
        this.dialogue.contEl.style.opacity = 1;
        resolve(v);
      };
      const armAuto = () => {
        if (choices) return;
        clearTimeout(auto);
        auto = setTimeout(() => finish(0), 6500);
      };
      this.dialogue.onTyped = () => { this.dialogue.contEl.style.opacity = 1; armAuto(); };
      const watch = setInterval(() => {
        if (!this.dialogue.typing && this.dialogue.textEl.textContent === this.dialogue.full && !choices) {
          armAuto();
        }
      }, 250);
      const keyHandler = (e) => {
        if (this.dialogue.typing) { if (['Space', 'Enter', 'KeyE', 'KeyF', 'MouseLeft'].includes(e.code)) this.dialogue.skip(); return; }
        if (choices) {
          const n = parseInt(e.key);
          if (n >= 1 && n <= choices.length) finish(n - 1);
          return;
        }
        if (['Space', 'Enter', 'KeyE', 'KeyF', 'Digit1'].includes(e.code)) { e.preventDefault(); finish(0); }
      };
      const mouseHandler = (e) => {
        if (e.target.closest && e.target.closest('.dlg-choice')) return;
        if (this.dialogue.typing) { this.dialogue.skip(); return; }
        if (!choices) finish(0);
      };
      window.addEventListener('keydown', keyHandler);
      window.addEventListener('mousedown', mouseHandler);
      if (choices) {
        this.dialogue.onChoice = (idx) => finish(idx);
        this.dialogue._choices(choices);
        this.dialogue.contEl.style.opacity = 0;
      }
    });
  }
  runRadio(name, text, dur = 3000) {
    const box = el('div', 'radio-line');
    box.innerHTML = `<div class="rl-k">${name}</div><div class="rl-t">${text}</div>`;
    this.ui.appendChild(box);
    requestAnimationFrame(() => box.classList.add('in'));
    sfx.radio(true);
    return new Promise(r => setTimeout(() => {
      box.classList.remove('in');
      setTimeout(() => box.remove(), 500);
      r();
    }, dur));
  }

  startDialogueSequence() {
    this.phase = 'dialogue';
    this.player.lockMove = true;
    this.hud.setVisible(false);
    letterbox(this.ui, true);
    this.letterboxOn = true;
    this.objective.set('Поговорить с капитаном Ортисом');
    this.dialogueScript = [
      ['КАПИТАН ОРТИС', 'Значит, это вас прислали нам в помощь. Из Штатов.', { voice: 'ortiz' }],
      ['КАПИТАН ОРТИС', 'Полиция Мехикали больше не справляется. После того как убили «папика мафии» — их босса — картель жжёт всё. Мэрия под охраной, а мы тут, на улице.', { voice: 'ortiz' }],
      ['ГЕРОЙ', 'И где все? Митинг же был.', { voice: 'hero' }],
      ['КАПИТАН ОРТИС', 'Был. До часа назад. Потом люди просто ушли — тихо, все сразу. Улица пустая. И это мне не нравится больше, чем толпа.', { voice: 'ortiz' }],
      ['СЕРЖАНТ «ГУС»', 'Капитан, вон там — пыль на въезде. Три машины. Не наши.', { voice: 'swat' }],
      ['КАПИТАН ОРТИС', 'К оцеплению! Без приказа не стрелять, но и не моргать.', { voice: 'ortiz' }],
    ];
    this.dialogueIndex = 0;
    this.dialoguePlayer();
  }
  dialoguePlayer() {
    if (this.dialogueIndex >= this.dialogueScript.length) {
      letterbox(this.ui, false);
      this.letterboxOn = false;
      this.player.lockMove = false;
      this.dialogue.close();
      this.dialogueOpen = false;
      this.hud.setVisible(true);
      this.startAmbush();
      return;
    }
    const [name, text, opts] = this.dialogueScript[this.dialogueIndex++];
    this.say(name, text, opts).then(() => this.dialoguePlayer());
  }

  startAmbush() {
    this.phase = 'ambush';
    this.hud.hint.show('Клик — захватить мышь · <b>W A S D</b> — движение · <b>ПКМ</b> — прицел', 5200, 'top');
    this.objective.set('Держать периметр — картель прибыл');
    score.startTheme('firefight');
    setAmbience('street');
    this.hud.hint.show('Картель на подходе', 2600, 'big');
    this.spawnTrucks();
  }

  spawnTrucks() {
    const defs = [
      { x: -3.2, z: -85, color: 0x2b2f28, technical: false, speed: 17 },
      { x: 3.4, z: -95, color: 0x3a2a20, technical: true, speed: 15 },
      { x: 0.2, z: -105, color: 0x25282a, technical: false, speed: 19 },
    ];
    defs.forEach((d, i) => {
      const t = d.technical ? createTechnical() : createPickup(d.color);
      t.position.set(d.x, 0, d.z);
      t.rotation.y = 0;
      this.scene.add(t);
      const head = new THREE.SpotLight(0xfff0d0, 90, 70, 0.55, 0.5, 1.3);
      head.position.set(0, 1.15, 2.4);
      head.target.position.set(0, 0.2, 18);
      t.add(head, head.target);
      const truck = { obj: t, state: 'approach', z: d.z, speed: d.speed, targetZ: -20 - i * 3, def: d, head };
      this.trucks.push(truck);
      // headlight beams volumetric
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe4b0, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 2.4, 18, 12, 1, true), beamMat);
      beam.rotation.x = -Math.PI / 2 + 0.08;
      beam.position.set(0, 1.0, 10.5);
      t.add(beam);
      truck.beam = beam;
      setTimeout(() => {
        if (truck.state === 'approach') sfx.alarm(Math.abs(t.position.z));
      }, i * 400);
    });
    this.hud.setAmmo(this.player.mag, this.player.reserve, 'AK-74M', 'АВТО');
  }

  playerFire(origin, dir) {
    const ray = new THREE.Raycaster(origin, dir, 0.1, 160);
    // build target list
    const targets = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      targets.push({ obj: e.root, enemy: e, head: null });
    }
    // raycast against meshes of enemies + static scene
    const enemyMeshes = [];
    this.enemies.forEach(e => {
      if (!e.alive) return;
      e.root.traverse(o => { if (o.isMesh) { o.userData.enemy = e; enemyMeshes.push(o); } });
    });
    const worldMeshes = this.worldColliders || [];
    const hitsEnemy = ray.intersectObjects(enemyMeshes, false);
    const hitsWorld = ray.intersectObjects(worldMeshes, false);
    const eh = hitsEnemy[0];
    const wh = hitsWorld[0];
    let endPoint = origin.clone().addScaledVector(dir, 100);
    if (eh && (!wh || eh.distance < wh.distance)) {
      const e = eh.object.userData.enemy;
      // head detection by world Y of hit point relative to character root
      const localY = eh.point.y - e.root.position.y - (1 - e.anim.crouch * 0.4) * 0;
      // approximate: hits above chest plane count as head
      const headWorld = e.headPos();
      const isHead = eh.point.distanceTo(headWorld) < 0.32;
      this._lastHeadshot = isHead;
      e.hit(isHead ? 46 : 24, isHead, eh.point);
      this.game.state.hits++;
      this.hud.hit(isHead ? 'head' : 'hit');
      this.effects.blood(eh.point, dir.clone().negate());
      sfx.hit();
      endPoint = eh.point;
    } else if (wh) {
      this.effects.impact(wh.point, wh.face ? wh.face.normal.clone().transformDirection(wh.object.matrixWorld) : dir.clone().negate(), { sparks: 6 });
      endPoint = wh.point;
    }
    // muzzle tracer from camera-ish position
    const start = origin.clone().addScaledVector(dir, 0.8);
    start.y -= 0.12;
    this.effects.tracer(start, endPoint, 0xffd28a, 0.8);
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    this.effects.casing(origin.clone().addScaledVector(dir, 0.6).addScaledVector(right, 0.2), right, dir);
    if (this.magDirty !== this.player.mag) { this.magDirty = this.player.mag; this.hud.setAmmo(this.player.mag, this.player.reserve, 'AK-74M', 'АВТО'); }
    // enemies react to being shot at
    for (const e of this.enemies) {
      if (e.alive) {
        const d = e.pos.distanceTo(origin);
        if (d < 40 && Math.random() < 0.2) e.suppress();
      }
    }
    if (this.phase === 'ambush') this.checkAmbushProgress();
  }

  onEnemyKilled(e, headshot) {
    if (e._counted) return;
    e._counted = true;
    this.game.state.kills++;
    this.hud.addKill(e.name + (headshot ? ' · в голову' : ''));
    if (headshot) this.game.state.headshots++;
    sfx.kill();
    this.killsNeeded--;
    this.hud.hint.show(headshot ? 'Точное попадание' : 'Цель устранена', 1200, '');
    if (this.killsNeeded <= 0 && this.phase === 'ambush') this.endAmbush();
  }

  debugReport() {
    return { phase: this.phase, enemies: this.enemies.length, alive: this.enemies.filter(e=>e.alive).length, kills: this.game.state.kills, combat: this.combatStarted };
  }
  checkAmbushProgress() {
    if (this.phase !== 'ambush') return;
  }

  onPlayerDamage() {
    sfx.heartbeat();
    this.player.fpsCam.addShake(0.35);
  }
  onPlayerDeath() {
    if (this.phase === 'dead') return;
    this.phase = 'dead';
    this.player.dialogueMode = false;
    letterbox(this.ui, true);
    score.stop(1.2);
    sfx.bodyFall();
    setTimeout(() => this.showTally(false), 1600);
    this.game.input.exitLock();
  }

  showTally(win) {
    const g = this.game;
    const acc = g.state.shots ? Math.round(g.state.hits / g.state.shots * 100) : 0;
    const t = el('div', 'tally-screen');
    t.innerHTML = `
      <div class="tally-card">
        <div class="tally-kicker">${win ? 'ПЕРИМЕТР УДЕРЖАН' : 'ОПЕРАЦИЯ ПРОВАЛЕНА'}</div>
        <div class="tally-title ${win ? 'win' : 'lose'}">${win ? 'ЗАЧИСТКА ЗАВЕРШЕНА' : 'ВЫ ВЫБЫЛИ'}</div>
        <div class="tally-rows">
          <span>Устранено целей</span><b>${g.state.kills}</b>
          <span>В голову</span><b>${g.state.headshots}</b>
          <span>Точность</span><b>${acc}%</b>
          <span>Время</span><b>${Math.floor(this.time / 60)}:${String(Math.floor(this.time % 60)).padStart(2, '0')}</b>
        </div>
        <div class="tally-rank">${win ? 'ОЦЕНКА: ХОРОШО' : 'ОЦЕНКА: ПЕРЕСМОТРЕТЬ'}</div>
        <button class="btn primary" id="tally-next">${win ? 'ДАЛЬШЕ' : 'ПОВТОРИТЬ ГЛАВУ'}</button>
      </div>`;
    this.ui.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    $('#tally-next', t).onclick = () => {
      sfx.uiConfirm();
      if (win) {
        this.game.setScene('testudo');
      } else {
        this.game.scenes.street = null;
        this.game.scenes.street = undefined;
        this.game.setScene('street');
      }
    };
  }

  endAmbush() {
    if (this.phase !== 'ambush') return;
    this.phase = 'aftermath';
    this.combatFinished = true;
    this.objective.complete('Периметр удержан');
    this.hud.hint.show('Последний выстрел стих...', 2200, 'big');
    score.stop(1.5);
    setTimeout(() => this.aftermath(), 2600);
  }
  aftermath() {
    letterbox(this.ui, true);
    this.player.lockMove = true;
    this.objective.set('Собраться у полицейской машины');
    this.radioQueue = [
      ['РАЦИЯ · КАПИТАН ОРТИС', 'Чисто. Считаем потери. Штаб, это Ортис: периметр держим.', 3400],
      ['РАЦИЯ · ШТАБ', 'Немедленно отходите к площади. Там разворачиваем «черепаху». Повторяю: строй «черепаха». У них миномёты.', 3800],
      ['РАЦИЯ · КАПИТАН ОРТИС', 'Понял. Гус, собирай людей. Глава 2 — площадь.', 2600],
    ];
    this.radioIndex = 0;
    const nextRadio = () => {
      if (this.radioIndex >= this.radioQueue.length) {
        letterbox(this.ui, false);
        this.objective.set('Собраться у полицейской машины');
        this.hud.hint.show('Собраться у полицейской машины', 4000, 'top');
        const marker = createMissionMarker();
        marker.position.set(4.4, 0, 8.0);
        this.scene.add(marker);
        this.extractMarker = marker;
        this.player.lockMove = false;
        this.phase = 'extract';
        this.friendlies.forEach(f => { f.walkTarget = new THREE.Vector3(4.4 + rand(-1.2, 1.2), 0, 8 + rand(-1, 1)); });
        return;
      }
      const [n, t, d] = this.radioQueue[this.radioIndex++];
      this.runRadio(n, t, d).then(nextRadio);
    };
    nextRadio();
  }

  onPlayerEnterExtract() {
    this.phase = 'ending';
    this.player.lockMove = true;
    letterbox(this.ui, true);
    score.startTheme('street');
    setTimeout(() => this.fadeToNext(), 1200);
  }
  fadeToNext() {
    if (this.fadeEl) return;
    const f = el('div', 'fade-solid');
    this.ui.appendChild(f);
    this.fadeEl = f;
    requestAnimationFrame(() => f.classList.add('in'));
    setTimeout(() => {
      this.game.setScene('testudo');
    }, 1300);
  }

  // ---------------- loop ----------------
  update(dt) {
    if (this._deadScene) return;
    this.time += dt;
    const g = this.game;
    this.scene.userData.updateEnv(dt, this.time);
    this.effects.update(dt);
    this.hud.update(dt);
    this.hud.tickTimer(this.time);

    const input = g.input;
    // pointer lock from click on canvas
    if (!input.locked && !this.dialogueOpen && this.phase !== 'dead' && !this.pauseT) {
      // clicking anywhere locks
      if (!this._clickBound) {
        this._clickBound = true;
        const h = () => { if (!g.paused) input.requestLock(); };
        document.addEventListener('mousedown', h);
        this._clickHandler = h;
      }
    }
    if (input.hit('KeyM')) {
      g.settings.volume = g.settings.volume > 0 ? 0 : 0.85;
      import('../core/audio.js').then(m => m.setMasterVolume(g.settings.volume));
    }
    // player
    if (this.phase !== 'dead' && !this.dialogueOpen) {
      this.player.update(dt);
    } else if (this.phase === 'dead') {
      this.player.update(dt);
    }
    // tutorial head-follow hint
    if (this.phase === 'walk') {
      this.zoneLookT += dt;
      if (this.zoneLookT > 3 && this.tutorialStep === 0) {
        this.tutorialStep = 1;
        this.hud.hint.show('Без <b>ПКМ</b> камера плавно догоняет направление ствола.<br>Прижми <b>ПКМ</b> — камера жёстко сядет на прицел.', 5200, 'top');
      }
      if (this.player.adsTime > 1.2 && this.tutorialStep < 2) {
        this.tutorialStep = 2;
        this.hud.hint.show('Прицеливание: камера 1:1 с оружием. Отпусти — голова снова плавно плывёт.', 4000, 'top');
      }
      // near captain -> dialogue
      const d = this.player.pos.distanceTo(new THREE.Vector3(-3.2, this.player.pos.y, 5.2));
      if (d < 3.2 && !this.dialogueStarted) {
        this.dialogueStarted = true;
        this.startDialogueSequence();
      }
    }
    // friendlies idle animations + walk toward extract
    this.friendlies.forEach(f => {
      const anim = f.root.userData.anim;
      if (f.walkTarget) {
        const to = f.walkTarget.clone().sub(f.root.position);
        to.y = 0;
        const dist = to.length();
        if (dist > 0.4) {
          to.normalize();
          f.root.position.addScaledVector(to, dt * 2.2);
          f.root.rotation.y = angleLerp(f.root.rotation.y, Math.atan2(-to.x, -to.z), dt * 6);
          setMoving(f.root, 2.2);
        } else { setMoving(f.root, 0); f.walkTarget = null; }
      }
      anim.update(dt);
    });
    // police car smoke
    this.policeSmoke && (this.policeSmoke.t += dt);
    if (this.policeSmoke && this.time % 0.35 < dt) {
      this.effects.impact(this.policeSmoke.pos.clone().add(new THREE.Vector3(rand(-0.2, 0.2), 0, rand(-0.2, 0.2))), new THREE.Vector3(0, 1, 0), { sparks: 0, decal: false });
    }
    // marker animations
    if (this.marker) this.marker.userData.tick(dt);
    if (this.extractMarker) this.extractMarker.userData.tick(dt);

    // trucks
    this.updateTrucks(dt);

    // enemies
    const ctx = {
      playerPos: this.player.pos,
      playerCrouching: this.player.crouching,
      playerSpeed: Math.hypot(this.player.vel.x, this.player.vel.z),
      combat: this.combatStarted && !this.combatFinished,
      playerAlive: !this.player.dead,
      alive: this.phase !== 'dead',
      enemyShot: (shooter, from, dir, dmg, spreadMul) => this.enemyBullet(shooter, from, dir, dmg),
      timeScale: this.timeScale,
    };
    for (const e of this.enemies) e.update(dt, this.player, ctx);
    // enemy bullets (hitscan-ish with tracer)
    this.updateEnemyShots(dt);

    // extract trigger
    if (this.phase === 'extract' && this.player.pos.distanceTo(new THREE.Vector3(4.4, this.player.pos.y, 8)) < 3.4) {
      this.onPlayerEnterExtract();
    }

    // ADS counter, head-follow tutorial
    if (this.player.fpsCam.ads > 0.9) this.player.adsTime = (this.player.adsTime || 0) + dt;

    // FX uniforms
    const fx = g.fx;
    if (fx && g.renderEnabled && !g.lowFx) {
      fx.setScene(this.scene, this.camera);
      fx.u.uHeat.value = 0.22;
      fx.u.uGrain.value = 0.06;
      fx.u.uSat.value = lerp(fx.u.uSat.value, this.player.dead ? 0.0 : 1.0, dt * 3);
      fx.u.uDamage.value = clamp((100 - this.player.hp) / 100 * 0.5, 0, 0.45);
      fx.render(dt);
    }
    // view model overlay
    this.renderViewModel(dt);
  }

  renderViewModel(dt) {
    const g = this.game;
    if (!g.renderEnabled) return;
    const vc = g.vmCamera;
    if (vc.aspect !== this.camera.aspect) { vc.aspect = this.camera.aspect; vc.updateProjectionMatrix(); }
    g.renderer.autoClear = false;
    g.renderer.clearDepth();
    g.renderer.render(this.vmScene, vc);
    g.renderer.autoClear = true;
  }

  updateTrucks(dt) {
    for (const tr of this.trucks) {
      if (tr.state === 'approach') {
        tr.z += tr.speed * dt;
        tr.obj.position.z = tr.z;
        tr.obj.userData.roll(tr.speed * dt);
        if (tr.z >= tr.targetZ) {
          tr.z = tr.targetZ;
          tr.state = 'stopped';
          tr.stopT = 0;
          // screech
          sfx.crash();
          this.effects.impact(tr.obj.position.clone().setY(0.2), new THREE.Vector3(0, 1, 0), { sparks: 8, decal: false });
          setTimeout(() => this.dismount(tr), 700 + Math.random() * 500);
        }
      } else if (tr.state === 'stopped') {
        tr.stopT += dt;
      }
    }
  }

  dismount(truck) {
    if (!this.combatStarted) {
      this.combatStarted = true;
    }
    if (this.phase !== 'ambush') return;
    score.startTheme('firefight');
    this.phase = 'ambush';
    this.objective.set('Отразить атаку картеля');
    this.hud.hint.show('КАРТЕЛЬ АТАКУЕТ', 2200, 'big');
    const base = truck.obj.position;
    const dirZ = 1;
    const nCrew = truck.def.technical ? 4 : 3;
    for (let i = 0; i < nCrew; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const offset = new THREE.Vector3(side * (1.2 + Math.random() * 0.5), 0, dirZ * (0.5 + (i >> 1) * 1.6) - 2.4);
      const e = new Enemy(this.scene, 'cartel', base.clone().add(offset), {
        hp: 100, accuracy: 0.9 + Math.random() * 0.3, speed: rand(2.8, 3.6),
        name: ['Сикарио', 'Боец картеля', 'Ганнер', 'Лейтенант'][Math.floor(Math.random() * 4)],
      });
      this.scene.add(e.root);
      e.onDeathCb = (d) => this.onEnemyKilled(d, this._lastHeadshot);
      this.enemies.push(e);
      this.killsNeeded++;
      // AI move to cover positions around the street
      const target = new THREE.Vector3(rand(-7, 7), 0, rand(-18, -2));
      e.moveTo(target);
      vehicleDust(this.effects, base);
    }
    this.updateEnemyTargets();
    // muzzle flashes from the pickups
    setTimeout(() => {
      if (this.phase === 'ambush') {
        this.hud.hint.show('Стреляй по колёсам и в кузов — они засели за машинами', 3600, 'top');
      }
    }, 2500);
  }

  updateEnemyTargets() { this.enemyMeshesDirty = true; }

  enemyBullet(shooter, from, dir, dmg) {
    // ray to player: check if blocked by world geometry roughly (skip for simplicity, use distance/cover)
    const origin = this.player.camera.position.clone();
    const toPlayer = origin.clone().sub(from);
    const dist = toPlayer.length();
    if (dist > 90) return;
    // accuracy already baked into dir; test angle to player
    const ang = dir.angleTo(toPlayer.normalize());
    const hitCone = Math.atan(0.42 / Math.max(1, dist)) + 0.015;
    const end = from.clone().addScaledVector(dir, 60);
    // tracer visual
    this.effects.tracer(from, ang < hitCone ? origin : end, 0xff9a50, 0.7);
    if (ang < hitCone) {
      this.player.takeDamage(dmg, from);
    } else {
      // whiz/bullet impact on ground/walls
      if (Math.random() < 0.6) {
        const p = from.clone().addScaledVector(dir, 10 + Math.random() * 15);
        p.y = Math.max(0.2, p.y - Math.random() * 1.2);
        this.effects.impact(p, new THREE.Vector3(0, 1, 0), { sparks: 3 });
      }
    }
  }

  updateEnemyShots(dt) { }

  setCombatCover() {
    // Builds enemy → nearest cover logic: they simply hold and strafe; simplified.
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  exit() {
    this._deadScene = true;
    if (this._clickHandler) document.removeEventListener('mousedown', this._clickHandler);
    this.game.input.onLockChange = null;
    this.ui.remove();
    // dispose enemies
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
    this.friendlies = [];
  }
  onResume() { this.game.input.requestLock(); }
  applySettings(s) { this.player.applySettings(s); }
}

function vehicleDust(effects, pos) {
  for (let i = 0; i < 6; i++) {
    effects.impact(pos.clone().add(new THREE.Vector3(rand(-1.5, 1.5), 0.1, rand(-1.5, 1.5))), new THREE.Vector3(0, 1, 0), { sparks: 0, decal: false });
  }
}
