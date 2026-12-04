// Title / main menu: a slow cinematic pan over the night street with pickups rolling in.
import * as THREE from 'three';
import { buildStreetScene } from '../art/city.js';
import { createPickup } from '../art/vehicles.js';
import { createCharacter, aimCharacter } from '../art/character.js';
import { Effects } from '../art/effects.js';
import { CineCamera } from '../core/camera.js';
import { initAudio, score, setAmbience, sfx, onAudioReady } from '../core/audio.js';
import { el, $, fadeIn } from '../core/ui.js';
import { rand } from '../core/utils.js';

export class TitleScene {
  constructor(game) {
    this.game = game;
    this.name = 'title';
    this.scene = buildStreetScene();
    this.camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 800);
    this.scene.userData.camera = this.camera;
    this.cine = new CineCamera(this.camera);
    this.cine.dist = 9;
    this.cine.height = 3.2;
    this.cine.orbit = Math.PI * 0.85;
    this.cine.orbitSpeed = 0.035;
    this.cine.smooth = 1.2;
    this.fx = null;
    this.stat = null;
    this.statTarget = new THREE.Vector3(0, 1.2, -6);
    this.cine.look.copy(this.statTarget);
    this.cine.lookTarget.copy(this.statTarget);
    this.cine.pos.copy(new THREE.Vector3(-9, 3.4, 2));
    this.effects = new Effects(this.scene);
    this.time = 0;
    this.wantsPointerLock = false;
    this.allowUnlocked = true;
    this.actors = [];
    this.ui = el('div', 'title-ui-wrap');
    game.uiRoot.appendChild(this.ui);
    this.trucks = [];
    this.buildSet();
    this.enter();
  }
  buildSet() {
    // cartel trucks arriving in the distance with headlights
    for (let i = 0; i < 2; i++) {
      const t = createPickup(i === 0 ? 0x2a2e28 : 0x3a2a20);
      t.position.set(i === 0 ? -3 : 2.4, 0, -40 - i * 10);
      t.rotation.y = 0;
      this.scene.add(t);
      this.trucks.push({ obj: t, speed: i === 0 ? 6.5 : 5.2, z: -40 - i * 10, done: false });
      const head = new THREE.SpotLight(0xfff0cc, 80, 60, 0.5, 0.5, 1.2);
      head.position.set(0, 1.1, 2.4);
      head.target.position.set(0, 0.4, 20);
      t.add(head, head.target);
    }
    // silhouettes of negotiators
    for (let i = 0; i < 3; i++) {
      const c = createCharacter(i === 0 ? 'police' : 'swat', { weaponStyle: 'm4' });
      c.position.set(-2 + i * 2.1, 0, -7 + (i % 2) * 1.2);
      c.rotation.y = Math.PI + (i - 1) * 0.4;
      aimCharacter(c, false);
      this.scene.add(c);
      this.actors.push(c);
    }
    const boss = createCharacter('cartel', { weaponStyle: 'ak' });
    boss.position.set(0.8, 0, -13);
    boss.rotation.y = 0.4;
    this.scene.add(boss);
    // a body on the ground (the "папик")
    const body = createCharacter('cartel', { weaponStyle: 'ak' });
    body.position.set(3.2, 0.02, -11.5);
    body.rotation.x = Math.PI / 2 * 0.92;
    body.rotation.z = 0.2;
    body.position.y = 0.35;
    this.scene.add(body);
  }
  enter() {
    initAudio();
    onAudioReady(() => {
      score.startTheme('title');
      setAmbience('street');
    });
    this.buildUI();
    this.game.renderer.toneMappingExposure = 1.15;
  }
  buildUI() {
    this.ui.innerHTML = `
      <div class="title-screen">
        <div class="bg-vig"></div>
        <div class="title-head">
          <div class="title-kicker">Интерактивный пролог · Мексика · 2026</div>
          <div class="title-big">ЧЕРЕ<span>ПАХА</span></div>
          <div class="title-sub">testudo &nbsp;·&nbsp; операция «тихая граница»</div>
          <div class="title-desc">Ночь. Улица. Митинг против картеля. Полиция Мехикали больше не справляется —
            и в город въехала она: эскадрилья высылки. Твоя задача — удержать периметр.
            Дальше всё пойдёт не по плану.</div>
          <div class="chapter-list">
            <div class="chapter"><span class="num">01</span><b>ПЕРИМЕТР</b>Улица, митинг, засада картеля</div>
            <div class="chapter"><span class="num">02</span><b>ЧЕРЕПАХА</b>Testudo против миномётов</div>
            <div class="chapter"><span class="num">03</span><b>ВЕРТОЛЁТ</b>Без дверей над морем</div>
          </div>
          <div class="title-actions">
            <button class="btn primary" id="t-start">НАЧАТЬ ОПЕРАЦИЮ</button>
            <button class="btn ghost" id="t-hints">УПРАВЛЕНИЕ</button>
            <button class="btn ghost" id="t-skip">К ГЛАВЕ 2</button>
          </div>
        </div>
        <div class="title-mission">МЕХИКАЛИ · 23:47 · ОПЕРАТИВНЫЙ СЕКТОР 7</div>
        <div class="title-foot">Шум. Пыль. Кровь.<br>Без прицела на экране.</div>
      </div>`;
    requestAnimationFrame(() => $('.title-screen', this.ui).classList.add('in'));
    const startBtn = $('#t-start', this.ui);
    startBtn.onclick = () => {
      initAudio();
      sfx.uiConfirm();
      this.game.setScene('street');
    };
    $('#t-skip', this.ui).onclick = () => {
      initAudio();
      sfx.uiConfirm();
      this.game.setScene('testudo');
    };
    $('#t-hints', this.ui).onclick = () => this.showControls();
  }
  showControls() {
    if (this.ctrlEl) return;
    const c = el('div', 'pause-screen');
    c.innerHTML = `
      <div class="pause-card" style="width:min(640px,92vw)">
        <div class="pause-title" style="font-size:26px">УПРАВЛЕНИЕ</div>
        <div class="pause-sub">Прицел не отображается — используй ствол и прицельные приспособления</div>
        <div class="controls-grid">
          <div><span class="keycap">W A S D</span><span>движение</span></div>
          <div><span class="keycap">SHIFT</span><span>бег</span></div>
          <div><span class="keycap">CTRL / C</span><span>присесть</span></div>
          <div><span class="keycap">ПКМ</span><span>прицеливание (жёсткая привязка камеры)</span></div>
          <div><span class="keycap">ЛКМ</span><span>огонь</span></div>
          <div><span class="keycap">R</span><span>перезарядка</span></div>
          <div><span class="keycap">1 / 2</span><span>AK-74M / M1911</span></div>
          <div><span class="keycap">L</span><span>фонарь</span></div>
          <div><span class="keycap">SPACE / ЛКМ</span><span>диалоги</span></div>
          <div><span class="keycap">A / D / F</span><span>мини-игра в вертолёте</span></div>
          <div><span class="keycap">ESC</span><span>пауза</span></div>
          <div><span class="keycap">M</span><span>выключить звук</span></div>
        </div>
        <div class="pause-hint">Без прицеливания голова плавно догоняет направление ствола. В прицеливании камера жёстко привязана к оружию.</div>
        <button class="btn primary" id="ctrl-close" style="margin-top:22px">ПОНЯТНО</button>
      </div>`;
    this.ui.appendChild(c);
    this.ctrlEl = c;
    requestAnimationFrame(() => c.classList.add('in'));
    $('#ctrl-close', c).onclick = () => { c.classList.remove('in'); this.ctrlEl = null; setTimeout(() => c.remove(), 300); };
  }
  update(dt) {
    this.time += dt;
    this.scene.userData.updateEnv(dt, this.time);
    this.effects.update(dt);
    // trucks roll in
    for (const tr of this.trucks) {
      if (tr.done) continue;
      tr.z += tr.speed * dt;
      tr.obj.position.z = tr.z;
      tr.obj.userData.roll(tr.speed * dt);
      if (tr.z > -22) { tr.done = true; tr.speed = 0; }
    }
    // dust behind trucks
    if (Math.random() < dt * 20) {
      for (const tr of this.trucks) {
        if (!tr.done) this.effects.impact(new THREE.Vector3(tr.obj.position.x + rand(-1, 1), 0.1, tr.obj.position.z - 2), new THREE.Vector3(0, 1, 0), { sparks: 0, decal: false });
      }
    }
    // slow orbit camera
    this.cine.orbit += this.cine.orbitSpeed * dt;
    const r = 10 + Math.sin(this.time * 0.14) * 1.5;
    this.cine.posTarget.set(
      this.statTarget.x + Math.sin(this.cine.orbit) * r,
      2.4 + Math.sin(this.time * 0.22) * 0.5,
      this.statTarget.z + Math.cos(this.cine.orbit) * r
    );
    this.cine.lookTarget.copy(this.statTarget).add(new THREE.Vector3(Math.sin(this.time * 0.17) * 1.6, 0.2 + Math.sin(this.time * 0.31) * 0.15, 0));
    this.cine.pos.lerp(this.cine.posTarget, 1 - Math.exp(-1.4 * dt));
    this.cine.look.lerp(this.cine.lookTarget, 1 - Math.exp(-2 * dt));
    this.camera.position.copy(this.cine.pos);
    this.camera.lookAt(this.cine.look);
    this.camera.rotation.z = Math.sin(this.time * 0.13) * 0.012;

    if (this.game.renderEnabled && this.game.fx && !this.game.lowFx) {
      this.game.fx.setScene(this.scene, this.camera);
      this.game.fx.u.uHeat.value = 0.15;
      this.game.fx.u.uGrain.value = 0.07;
      this.game.fx.render(dt);
    } else if (this.game.renderEnabled) this.game.renderer.render(this.scene, this.camera);
  }
  exit() { this.ui.remove(); }
}
