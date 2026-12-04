// Game — top level. Owns the renderer, post FX, HUD and the scene stack.
import * as THREE from 'three';
import { PostFX } from './core/postfx.js';
import { Input, tapper } from './core/input.js';
import { initAudio, score, sfx, setAmbience, stopAmbience, onAudioReady } from './core/audio.js';
import { clamp, fmtTime } from './core/utils.js';
import { el, $, letterbox } from './core/ui.js';

import { StreetScene } from './scenes/street.js';
import { TestudoScene } from './scenes/testudo.js';
import { HeliScene } from './scenes/heli.js';
import { UsaScene } from './scenes/usa.js';
import { TitleScene } from './scenes/title.js';

export class Game {
  constructor() {
    this.canvas = document.getElementById('scene');
    this.uiRoot = document.getElementById('ui');
    const qp = new URLSearchParams(location.search);
    this.debug = qp.has('debug');
    this.testFast = qp.has('fast');
    this.renderEnabled = !qp.has('norender');
    this.lowFx = qp.has('lowfx') || this.testFast;
    this.autoScene = qp.get('scene');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.testFast ? 0.35 : Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = !this.testFast;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.03, 900);
    this.vmCamera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.01, 10);
    this.vmCamera.position.set(0, 0, 0);
    this.input = new Input(this.canvas);
    this.tapper = tapper;

    this.scene = null;
    this.scenes = {};
    this.current = null;
    this.paused = false;
    this.time = 0;
    this.last = performance.now();
    this.settings = {
      sens: 1.0,
      volume: 0.85,
      invertY: false,
      quality: 1,
    };
    this.state = {
      score: 0, kills: 0, headshots: 0, shots: 0, hits: 0,
      rescued: false, checkpoint: 'start', flags: {},
      startTime: 0,
    };
    this.hud = null;
    this.fx = null;
    this._resize = this._resize.bind(this);
    window.addEventListener('resize', this._resize);
    this._bindPause();
    this._loop = this._loop.bind(this);
  }

  _resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.vmCamera.aspect = w / h;
    this.vmCamera.updateProjectionMatrix();
    if (this.fx) this.fx.setSize(w, h);
    if (this.current && this.current.resize) this.current.resize(w, h);
  }

  _bindPause() {
    this.pauseEl = null;
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && this.current && this.current.wantsPointerLock && !this.current.allowUnlocked) {
        this.showPause();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.current && this.current.wantsPointerLock) {
        if (this.pauseEl) this.hidePause();
        else this.input.exitLock();
      }
      if (e.code === 'KeyP' && this.pauseEl) this.hidePause();
    });
  }

  showPause() {
    if (this.pauseEl) return;
    this.paused = true;
    this.input.exitLock();
    const p = el('div', 'pause-screen');
    p.innerHTML = `
      <div class="pause-card">
        <div class="pause-title">ПАУЗА</div>
        <div class="pause-sub">${this.current?.pauseSub || 'Операция приостановлена'}</div>
        <button class="btn primary" id="p-resume">ПРОДОЛЖИТЬ</button>
        <div class="pause-row">
          <label>Чувствительность <input id="p-sens" type="range" min="0.3" max="2.5" step="0.05" value="${this.settings.sens}"></label>
          <label>Громкость <input id="p-vol" type="range" min="0" max="1" step="0.05" value="${this.settings.volume}"></label>
        </div>
        <div class="pause-hint">ESC — вернуться в игру · клик по экрану захватывает мышь</div>
      </div>`;
    this.uiRoot.appendChild(p);
    this.pauseEl = p;
    requestAnimationFrame(() => p.classList.add('in'));
    this.hideHudRecursive(this.uiRoot, true);
    $('#p-resume', p).onclick = () => this.hidePause();
    $('#p-sens', p).oninput = (e) => { this.settings.sens = +e.target.value; if (this.current?.applySettings) this.current.applySettings(this.settings); };
    $('#p-vol', p).oninput = (e) => { this.settings.volume = +e.target.value; setMasterVolume(this.settings.volume); };
    p.addEventListener('click', (e) => {
      if (e.target === p) this.hidePause();
    });
  }
  hidePause() {
    if (!this.pauseEl) return;
    this.pauseEl.classList.remove('in');
    const pe = this.pauseEl;
    this.pauseEl = null;
    setTimeout(() => pe.remove(), 260);
    this.paused = false;
    this.hideHudRecursive(this.uiRoot, false);
    this.current?.onResume?.();
  }
  hideHudRecursive(root, hide) {
    for (const c of root.children) {
      if (c === this.pauseEl) continue;
      if (hide) { if (!c.dataset.hidden) { c.dataset.hidden = c.style.display || '1'; c.style.display = 'none'; } }
      else if (c.dataset.hidden) { c.style.display = c.dataset.hidden === '1' ? '' : c.dataset.hidden; delete c.dataset.hidden; }
    }
  }

  async start() {
    this.loading = el('div', 'loading-screen', `
      <div class="ld-wrap">
        <div class="ld-logo">
          <svg viewBox="0 0 64 64"><path d="M32 4 L58 16 V34 C58 47 46 56 32 60 C18 56 6 47 6 34 V16 Z" /></svg>
        </div>
        <div class="ld-title">ЧЕРЕПАХА</div>
        <div class="ld-sub">TESTUDO</div>
        <div class="ld-bar"><div class="ld-fill"></div></div>
        <div class="ld-status">Загрузка...</div>
      </div>`);
    this.uiRoot.appendChild(this.loading);
    requestAnimationFrame(() => this.loading.classList.add('in'));
    await new Promise(r => setTimeout(r, 500));
    const fill = $('.ld-fill', this.loading);
    const status = $('.ld-status', this.loading);
    fill.style.width = '40%';
    status.textContent = 'Сборка города...';
    await new Promise(r => setTimeout(r, 400));
    if (!this.autoScene || this.autoScene === 'title') this.scenes.title = new TitleScene(this);
    fill.style.width = '80%';
    status.textContent = 'Проверка каналов...';
    await new Promise(r => setTimeout(r, 350));
    fill.style.width = '100%';
    status.textContent = 'Готово';
    await new Promise(r => setTimeout(r, 450));
    this.loading.classList.remove('in');
    setTimeout(() => this.loading.remove(), 800);
    try { this.setScene(this.autoScene || 'title'); } catch (err) { console.error('setScene failed', err); }
    this.input.endFrame();
    requestAnimationFrame(this._loop);
    if (this.testFast) setTimeout(() => this.input.requestLock(), 300);
  }

  async setScene(name, opts = {}) {
    const map = {
      title: () => new TitleScene(this),
      street: () => new StreetScene(this),
      testudo: () => new TestudoScene(this),
      heli: () => new HeliScene(this),
      usa: () => new UsaScene(this),
    };
    const prev = this.current;
    if (prev && prev.exit) { try { prev.exit(); } catch (e) { console.error(e); } }
    if (prev && prev.ui) prev.ui.remove();
    this.current = null;
    if (this.pauseEl) this.hidePause();
    stopAmbience(0.2);
    score.stop(0.2);
    this.input.exitLock();
    if (!this.scenes[name]) this.scenes[name] = map[name]();
    const s = this.scenes[name];
    this.current = s;
    this.input.enabled = true;
    this.renderer.toneMappingExposure = s.exposure ?? 1.05;
    if (s.scene && this.renderEnabled && !this.lowFx) {
      if (this.fx) this.fx.setScene(s.scene, s.camera);
      else this.fx = new PostFX(this.renderer, s.scene, s.camera);
      if (s.fxSettings) s.fxSettings(this.fx);
    }
    s.enter?.(opts);
  }

  // Test helper: advance simulation without rendering (dt fixed 1/60)
  stepLogic(seconds) {
    const dt = 1 / 60;
    const n = Math.round(seconds / dt);
    const save = this.renderEnabled;
    this.renderEnabled = false;
    for (let i = 0; i < n; i++) {
      this.time += dt;
      if (!this.current) break;
      try { this.current.update(dt, this.time); } catch (e) { console.error('step err', e.message, e.stack); this.renderEnabled = save; return; }
    }
    this.renderEnabled = save;
  }
  renderOnce() {
    this.renderEnabled = true;
    this.current.update(0.0001, this.time);
  }
  _loop(now) {
    requestAnimationFrame(this._loop);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(dt, 0.05);
    if (this.testFast) dt = 1 / 60;
    if (!this.paused) {
      this.time += dt;
      if (this.current) {
        try { this.current.update(dt, this.time); }
        catch (e) { console.error('scene update error', e); }
      }
      this.input.endFrame();
    }
  }
}

import { setMasterVolume } from './core/audio.js';
