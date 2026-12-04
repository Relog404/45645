// FPS HUD: vitals, ammo (no crosshair!), hitmarkers, toasts, prompts. Crosshair intentionally absent.
import { el, $, ObjectiveBar, Hint, Toasts, keyCap } from '../core/ui.js';
import { fmtTime, clamp } from '../core/utils.js';

export class FpsHud {
  constructor(game, opts = {}) {
    this.game = game;
    this.ui = el('div', 'fps-hud');
    game.uiRoot.appendChild(this.ui);
    this.ui.innerHTML = `
      <div class="objective-host"></div>
      <div class="toasts-host"></div>
      <div class="dmg-vignette"></div>
      <div class="low-hp-pulse" style="display:none"></div>
      <div class="hud-vitals">
        <div class="hud-hp">
          <div class="hud-hp-label"><span>${opts.hpLabel || 'СОСТОЯНИЕ'}</span><b class="hp-num">100</b></div>
          <div class="hud-hp-bar"><div class="hud-hp-fill"></div></div>
        </div>
        <div class="hud-stance-wrap">
          <div class="hud-stance" data-stance>СТОЯ</div>
        </div>
      </div>
      <div class="weapon-hud">
        <div class="wh-name">AK-74M</div>
        <div class="wh-ammo"><span class="wh-mag">30</span><small class="wh-res">/ 120</small></div>
        <div class="wh-mode">АВТО</div>
        <div class="wh-reload"></div>
      </div>
      <div class="hud-top">
        <div class="mission-tag">${opts.mission || 'ОПЕРАЦИЯ'}</div>
        <div class="timer">00:00</div>
      </div>
      <div class="hitmarker"><span></span><span></span><span></span><span></span></div>
      <div class="ads-indicator">ПРИЦЕЛ · 1:1</div>
      <div class="hint-host"></div>
      <div class="killfeed"></div>
    `;
    this.hpFill = $('.hud-hp-fill', this.ui);
    this.hpNum = $('.hp-num', this.ui);
    this.hpBox = $('.hud-hp', this.ui);
    this.stanceEl = $('[data-stance]', this.ui);
    this.hitmarker = $('.hitmarker', this.ui);
    this.dmg = $('.dmg-vignette', this.ui);
    this.lowpulse = $('.low-hp-pulse', this.ui);
    this.whMag = $('.wh-mag', this.ui);
    this.whRes = $('.wh-res', this.ui);
    this.whName = $('.wh-name', this.ui);
    this.whMode = $('.wh-mode', this.ui);
    this.whReload = $('.wh-reload', this.ui);
    this.timerEl = $('.timer', this.ui);
    this.adsInd = $('.ads-indicator', this.ui);
    this.killfeed = $('.killfeed', this.ui);
    this.objective = new ObjectiveBar($('.objective-host', this.ui));
    this.hint = new Hint($('.hint-host', this.ui));
    this.toasts = new Toasts($('.toasts-host', this.ui));
    this.hpValue = 100;
    this._dmgT = 0;
    this._lowSeen = false;
    this.hidden = false;
  }
  setVisible(on) {
    if (this.hidden === !on) return;
    this.hidden = !on;
    this.ui.classList.toggle('hidden', !on);
  }
  setHp(v, max = 100) {
    this.hpValue = clamp(v, 0, max);
    const p = this.hpValue / max;
    this.hpFill.style.width = `${p * 100}%`;
    this.hpNum.textContent = Math.ceil(this.hpValue);
    this.hpBox.classList.toggle('low', p < 0.35);
    if (p < 0.35) { this.lowpulse.style.display = ''; } else { this.lowpulse.style.display = 'none'; }
  }
  damage() {
    this.dmg.style.opacity = 0.9;
    this._dmgT = 0.5;
  }
  setStance(txt) { this.stanceEl.textContent = txt; }
  setAmmo(mag, res, name, mode = 'АВТО') {
    this.whMag.textContent = mag;
    this.whRes.textContent = `/ ${res}`;
    this.whMag.style.color = mag <= 5 ? '#ff6a4a' : '';
    if (name) this.whName.textContent = name;
    this.whMode.textContent = mode;
  }
  setReload(on) { this.whReload.textContent = on ? 'ПЕРЕЗАРЯДКА' : ''; }
  setAds(on) { this.adsInd.classList.toggle('on', on); }
  hit(kind = 'hit') {
    this.hitmarker.className = 'hitmarker ' + kind;
    void this.hitmarker.offsetWidth;
    this.hitmarker.classList.add('hit');
  }
  tickTimer(seconds) { this.timerEl.textContent = fmtTime(seconds); }
  addKill(name) {
    const row = el('div', 'kf-row', `<b>✕</b> ${name}`);
    this.killfeed.appendChild(row);
    setTimeout(() => row.remove(), 3200);
  }
  update(dt) {
    if (this._dmgT > 0) {
      this._dmgT -= dt;
      this.dmg.style.opacity = Math.max(0, this._dmgT * 1.8);
    }
  }
  destroy() { this.ui.remove(); }
}

// Mobile/desktop tap pads for the helicopter minigames
export function makeTapPad(ui, keys, onTap, labels = {}) {
  const bar = el('div', 'touch-bar');
  const isTouch = matchMedia('(pointer: coarse)').matches;
  if (isTouch) bar.classList.add('on');
  keys.forEach(k => {
    const b = el('button', 'touch-key', `${k}<small>${labels[k] || ''}</small>`);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onTap(k); b.style.transform = 'scale(0.92)'; });
    b.addEventListener('pointerup', () => { b.style.transform = ''; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    bar.appendChild(b);
  });
  ui.appendChild(bar);
  return bar;
}
