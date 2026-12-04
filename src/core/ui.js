// DOM toolkit: small vanilla helpers + the in-game HUD / overlay screens.
import { clamp } from './utils.js';

export function el(tag, cls = '', html = '') {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== '') n.innerHTML = html;
  return n;
}
export function $(sel, root = document) { return root.querySelector(sel); }
export function $$(sel, root = document) { return Array.from(root.querySelectorAll(sel)); }
export function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

export function fadeIn(node, ms = 400, cls = 'show') {
  node.classList.add(cls);
  requestAnimationFrame(() => node.classList.add('in'));
}
export function fadeOut(node, ms = 300, cls = 'show') {
  node.classList.remove('in');
  setTimeout(() => node.classList.remove(cls), ms);
}

// Typed letterbox bars
export function letterbox(ui, on = true) {
  let lb = $('.letterbox', ui);
  if (on) {
    if (!lb) {
      lb = el('div', 'letterbox');
      lb.innerHTML = '<div class="bar top"></div><div class="bar bottom"></div>';
      ui.appendChild(lb);
      requestAnimationFrame(() => lb.classList.add('in'));
    }
  } else if (lb) {
    lb.classList.remove('in');
    setTimeout(() => lb.remove(), 700);
  }
}

// Subtitle / objective line at the top-left
export class ObjectiveBar {
  constructor(ui) {
    this.root = el('div', 'objective-bar');
    this.root.innerHTML = `
      <div class="obj-ico"><svg viewBox="0 0 24 24"><path d="M12 2 L22 7 V13 C22 18 17 21.5 12 23 C7 21.5 2 18 2 13 V7 Z" /></svg></div>
      <div class="obj-text"><div class="obj-kicker">ЗАДАЧА</div><div class="obj-main"></div></div>`;
    this.main = $('.obj-main', this.root);
    ui.appendChild(this.root);
  }
  set(text, kicker = 'ЗАДАЧА', flash = true) {
    this.root.classList.add('in');
    const k = $('.obj-kicker', this.root);
    if (k) k.textContent = kicker;
    this.main.textContent = text;
    this.root.classList.remove('flash');
    void this.root.offsetWidth;
    if (flash) this.root.classList.add('flash');
  }
  complete(text) {
    this.main.innerHTML = `<span class="obj-done">✓</span> ${text}`;
    this.root.classList.add('done');
    setTimeout(() => this.root.classList.remove('done'), 1600);
  }
  hide() { this.root.classList.remove('in'); }
}

// Center-screen timed hint (key prompts)
export class Hint {
  constructor(ui) {
    this.root = el('div', 'hint');
    ui.appendChild(this.root);
    this.timer = null;
  }
  show(html, ms = 2600, cls = '') {
    clearTimeout(this.timer);
    this.root.className = 'hint in ' + cls;
    this.root.innerHTML = html;
    if (ms > 0) this.timer = setTimeout(() => this.hide(), ms);
  }
  hide() { this.root.classList.remove('in'); }
}

// Toast notifications (right side)
export class Toasts {
  constructor(ui) {
    this.root = el('div', 'toasts');
    ui.appendChild(this.root);
  }
  add(text, cls = '', icon = '') {
    const n = el('div', 'toast ' + cls, `${icon ? `<span class="tico">${icon}</span>` : ''}<span>${text}</span>`);
    this.root.appendChild(n);
    requestAnimationFrame(() => n.classList.add('in'));
    setTimeout(() => { n.classList.remove('in'); setTimeout(() => n.remove(), 500); }, 2800);
  }
}

// Dialog UI: bottom speaker box with typewriter text and choices
export class Dialogue {
  constructor(ui) {
    this.ui = ui;
    this.root = el('div', 'dialogue');
    this.root.innerHTML = `
      <div class="dlg-portrait"><div class="dlg-mono"></div><div class="dlg-portrait-name"></div></div>
      <div class="dlg-body">
        <div class="dlg-name"></div>
        <div class="dlg-text"></div>
        <div class="dlg-choices"></div>
        <div class="dlg-cont"><span class="dlg-space">ПРОБЕЛ</span> / клик — дальше ▸</div>
      </div>`;
    ui.appendChild(this.root);
    this.textEl = $('.dlg-text', this.root);
    this.nameEl = $('.dlg-name', this.root);
    this.choicesEl = $('.dlg-choices', this.root);
    this.contEl = $('.dlg-cont', this.root);
    this.monoEl = $('.dlg-mono', this.root);
    this.portraitName = $('.dlg-portrait-name', this.root);
    this.typing = false;
    this.full = '';
    this.charTimer = null;
    this.onDone = null;
    this.onChoice = null;
    this.voice = null;
    this.typingSound = null;
  }
  _open(voice) {
    this.root.classList.add('show');
    requestAnimationFrame(() => this.root.classList.add('in'));
    const colors = { protagonist: '#7fd3ff', ortiz: '#ffc46b', swat: '#9fe3a0', radio: '#ff8f6b', narrator: '#c8c8c8', hero: '#7fd3ff', vega: '#e0a0ff', lopez: '#9fe3a0', ranger: '#ffd166' };
    this.monoEl.style.background = `radial-gradient(circle at 50% 35%, ${colors[voice] || '#8899aa'} 0%, rgba(0,0,0,0) 72%)`;
    this.portraitName.textContent = voice === 'radio' ? '📻' : '';
    this.root.classList.toggle('radio', voice === 'radio');
  }
  show(name, text, opts = {}) {
    this._open(opts.voice);
    this.nameEl.textContent = name;
    this.full = text;
    this.textEl.textContent = '';
    this.choicesEl.innerHTML = '';
    this.contEl.style.opacity = 0;
    this.typing = true;
    let i = 0;
    const speed = opts.speed || 18;
    clearInterval(this.charTimer);
    this.charTimer = setInterval(() => {
      i++;
      this.textEl.textContent = this.full.slice(0, i);
      if (opts.sound && i % 2 === 0) opts.sound();
      if (i >= this.full.length) {
        clearInterval(this.charTimer);
        this.typing = false;
        this.contEl.style.opacity = 1;
        if (this.onTyped) this.onTyped();
      }
    }, speed);
  }
  _choices(list) {
    this.contEl.style.opacity = 0;
    list.forEach((c, idx) => {
      const b = el('button', 'dlg-choice', `<span class="dlg-num">${idx + 1}</span> ${c.label}`);
      b.onclick = (e) => {
        e.stopPropagation();
        if (this.onChoice) this.onChoice(idx);
      };
      this.choicesEl.appendChild(b);
    });
  }
  skip() {
    if (this.typing) {
      clearInterval(this.charTimer);
      this.textEl.textContent = this.full;
      this.typing = false;
      this.contEl.style.opacity = 1;
    }
  }
  advance() {
    if (this.typing) { this.skip(); return false; }
    // handled externally by controller
    return true;
  }
  close() {
    clearInterval(this.charTimer);
    this.root.classList.remove('in');
    setTimeout(() => this.root.classList.remove('show'), 300);
  }
}

// Touch / screen prompts for the heli mini-games (also good for mouse users)
export function keyCap(k) {
  return `<span class="keycap">${k}</span>`;
}
