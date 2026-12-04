// Procedural canvas textures — concrete, asphalt, stucco walls, posters, blood, sand, water, etc.
import * as THREE from 'three';
import { mulberry32 } from '../core/utils.js';

function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
const cache = new Map();
function cached(key, fn) {
  if (cache.has(key)) return cache.get(key);
  const t = fn();
  cache.set(key, t);
  return t;
}
function tex(canvas, repeat = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
function noiseOverlay(ctx, w, h, seed, amt = 26, scale = 1) {
  const rnd = mulberry32(seed);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y += scale) {
    for (let x = 0; x < w; x += scale) {
      const n = (rnd() - 0.5) * amt;
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        const i = ((y + dy) * w + (x + dx)) * 4;
        if (i >= d.length) continue;
        d[i] += n; d[i + 1] += n; d[i + 2] += n;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

// ---------- ASPHALT ----------
export function asphaltTex() {
  return cached('asphalt', () => {
    const w = 512, h = 512, c = mk(w, h), x = c.getContext('2d');
    const rnd = mulberry32(7);
    x.fillStyle = '#2b2b2f'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      const g = 20 + rnd() * 60;
      x.fillStyle = `rgba(${g},${g},${g + 4},${0.25 + rnd() * 0.5})`;
      x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    // cracks
    for (let k = 0; k < 14; k++) {
      x.strokeStyle = 'rgba(10,10,12,0.7)'; x.lineWidth = 1 + rnd();
      x.beginPath();
      let px = rnd() * w, py = rnd() * h;
      x.moveTo(px, py);
      for (let s = 0; s < 8; s++) { px += (rnd() - 0.5) * 40; py += rnd() * 30; x.lineTo(px, py); }
      x.stroke();
    }
    // patches
    for (let k = 0; k < 5; k++) {
      x.fillStyle = `rgba(${18 + rnd() * 12},${18 + rnd() * 12},${20 + rnd() * 12},0.85)`;
      const pw = 40 + rnd() * 120, ph = 30 + rnd() * 80;
      x.beginPath(); x.roundRect(rnd() * w, rnd() * h, pw, ph, 10); x.fill();
    }
    noiseOverlay(x, w, h, 11, 14);
    return tex(c, [4, 4]);
  });
}

// road with worn lane line
export function roadTex(lines = 1) {
  return cached('road' + lines, () => {
    const w = 256, h = 512, c = mk(w, h), x = c.getContext('2d');
    const rnd = mulberry32(21 + lines);
    x.fillStyle = '#26262a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) {
      const g = 24 + rnd() * 52;
      x.fillStyle = `rgba(${g},${g},${g},${0.3 + rnd() * 0.5})`;
      x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    if (lines) {
      x.fillStyle = 'rgba(214,190,90,0.55)';
      for (let y = 0; y < h; y += 96) x.fillRect(w * 0.5 - 4, y, 8, 48);
      x.fillStyle = 'rgba(220,220,220,0.28)';
      x.fillRect(8, 0, 6, h); x.fillRect(w - 14, 0, 6, h);
    }
    noiseOverlay(x, w, h, 3, 16);
    return tex(c, [1, 8]);
  });
}

// ---------- CONCRETE / STUCCO ----------
export function concreteTex(tint = '#6a6a63') {
  return cached('conc' + tint, () => {
    const w = 256, h = 256, c = mk(w, h), x = c.getContext('2d');
    const rnd = mulberry32(31);
    x.fillStyle = tint; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const g = rnd() * 40 - 20;
      x.fillStyle = `rgba(${128 + g},${126 + g},${118 + g},${0.08 + rnd() * 0.1})`;
      x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    // stains
    for (let k = 0; k < 6; k++) {
      const gx = rnd() * w, gy = rnd() * h * 0.4, r = 10 + rnd() * 40;
      const gr = x.createRadialGradient(gx, gy, 0, gx, gy, r);
      gr.addColorStop(0, 'rgba(20,20,16,0.20)'); gr.addColorStop(1, 'rgba(20,20,16,0)');
      x.fillStyle = gr; x.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
    noiseOverlay(x, w, h, 9, 20);
    return tex(c, [1, 1]);
  });
}

export function stuccoTex(color = '#c9a46a', seed = 5) {
  return cached('stucco' + color + seed, () => {
    const w = 256, h = 256, c = mk(w, h), x = c.getContext('2d');
    const rnd = mulberry32(seed * 77 + 13);
    x.fillStyle = color; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 7000; i++) {
      x.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 240 : 0},${rnd() > 0.5 ? 220 : 0},${0.03 + rnd() * 0.05})`;
      x.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 2 + rnd() * 4);
    }
    // grime at bottom
    const gr = x.createLinearGradient(0, h * 0.55, 0, h);
    gr.addColorStop(0, 'rgba(30,24,16,0)'); gr.addColorStop(1, 'rgba(30,24,16,0.55)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
    noiseOverlay(x, w, h, seed + 3, 16);
    return tex(c, [1, 1]);
  });
}

// Mexican tiled wall (talavera-ish), used on a few buildings
export function tileWallTex() {
  return cached('tiles', () => {
    const w = 256, h = 256, c = mk(w, h), x = c.getContext('2d');
    x.fillStyle = '#b8503a'; x.fillRect(0, 0, w, h);
    const s = 32;
    for (let y = 0; y < h; y += s) {
      for (let i = 0; i < w; i += s) {
        const off = ((y / s) % 2) * (s / 2);
        x.fillStyle = `rgba(255,240,220,${0.04 + Math.random() * 0.05})`;
        x.fillRect(i + off, y, s - 2, s - 2);
        x.strokeStyle = 'rgba(40,20,16,0.25)'; x.lineWidth = 1.5;
        x.strokeRect(i + off, y, s - 2, s - 2);
      }
    }
    noiseOverlay(x, w, h, 99, 22);
    return tex(c, [1, 1]);
  });
}

// Bullet hole decal (transparent)
export function bulletHoleTex() {
  return cached('bhole', () => {
    const s = 64, c = mk(s, s), x = c.getContext('2d');
    const gr = x.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0.95)');
    gr.addColorStop(0.28, 'rgba(12,10,8,0.85)');
    gr.addColorStop(0.55, 'rgba(40,34,26,0.35)');
    gr.addColorStop(1, 'rgba(40,34,26,0)');
    x.fillStyle = gr; x.fillRect(0, 0, s, s);
    // cracks
    x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      x.beginPath(); x.moveTo(s / 2, s / 2);
      x.lineTo(s / 2 + Math.cos(a) * s * 0.45, s / 2 + Math.sin(a) * s * 0.45); x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// Blood decal
export function bloodTex() {
  return cached('blood', () => {
    const s = 128, c = mk(s, s), x = c.getContext('2d');
    x.translate(s / 2, s / 2);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * s * 0.42;
      const rad = 4 + Math.random() * 18;
      const gr = x.createRadialGradient(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a) * r, rad);
      gr.addColorStop(0, 'rgba(90,4,6,0.92)'); gr.addColorStop(1, 'rgba(60,0,4,0)');
      x.fillStyle = gr;
      x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, rad, 0, 7); x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// Sand / dirt ground
export function sandTex() {
  return cached('sand', () => {
    const w = 512, h = 512, c = mk(w, h), x = c.getContext('2d');
    const rnd = mulberry32(404);
    x.fillStyle = '#6b5a45'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 30000; i++) {
      const g = rnd();
      x.fillStyle = g > 0.5 ? `rgba(150,132,104,${0.1 + rnd() * 0.2})` : `rgba(40,32,24,${0.1 + rnd() * 0.2})`;
      x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    // dry cracks
    for (let k = 0; k < 9; k++) {
      x.strokeStyle = 'rgba(28,22,16,0.5)'; x.lineWidth = 1;
      x.beginPath(); let px = rnd() * w, py = rnd() * h; x.moveTo(px, py);
      for (let s = 0; s < 10; s++) { px += (rnd() - 0.5) * 60; py += (rnd() - 0.5) * 60; x.lineTo(px, py); }
      x.stroke();
    }
    noiseOverlay(x, w, h, 42, 18);
    return tex(c, [6, 6]);
  });
}

// Far hills silhouette (transparent PNG-ish)
export function hillsTexture(color = '#1a2028') {
  return cached('hills' + color, () => {
    const w = 1024, h = 256, c = mk(w, h), x = c.getContext('2d');
    x.clearRect(0, 0, w, h);
    x.fillStyle = color;
    x.beginPath(); x.moveTo(0, h);
    const rnd = mulberry32(66);
    let y = h * 0.55;
    for (let i = 0; i <= w; i += 16) {
      y += (rnd() - 0.5) * 22;
      y = Math.max(h * 0.25, Math.min(h * 0.8, y));
      x.lineTo(i, y);
    }
    x.lineTo(w, h); x.closePath(); x.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// Sky gradient (used as scene background fallback)
export function skyTex(top = '#060a16', mid = '#1b2b4a', low = '#5a3a34', horizon = '#c76a3a') {
  const c = mk(16, 512), x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(0.82, low); gr.addColorStop(1, horizon);
  x.fillStyle = gr; x.fillRect(0, 0, 16, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Poster / graffiti decals for walls
export function posterTex(kind = 0) {
  return cached('poster' + kind, () => {
    const w = 256, h = 384, c = mk(w, h), x = c.getContext('2d');
    if (kind === 0) {
      x.fillStyle = '#d8c9a2'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#8d1c1c'; x.fillRect(0, 0, w, 90);
      x.font = 'bold 54px Oswald, sans-serif'; x.fillStyle = '#f0e6cc'; x.textAlign = 'center';
      x.fillText('LUCHA', w / 2, 66);
      // mask
      x.fillStyle = '#1e3f8f'; x.beginPath(); x.ellipse(w / 2, 170, 78, 62, 0, 0, 7); x.fill();
      x.fillStyle = '#efecd8'; x.beginPath(); x.ellipse(w / 2 - 30, 160, 18, 12, -0.3, 0, 7); x.fill();
      x.beginPath(); x.ellipse(w / 2 + 30, 160, 18, 12, 0.3, 0, 7); x.fill();
      x.fillStyle = '#c9a13b'; x.fillRect(w / 2 - 46, 210, 92, 18);
      x.fillStyle = '#7a1414'; x.font = 'bold 40px Oswald, sans-serif';
      x.fillText('NOCHE', w / 2, 290);
      x.fillStyle = '#3a2a18'; x.font = '24px Oswald, sans-serif';
      x.fillText('VIERNES 22:00', w / 2, 330);
    } else if (kind === 1) {
      x.fillStyle = '#1a2f4a'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#e8e2cf'; x.font = 'bold 46px Oswald, sans-serif'; x.textAlign = 'center';
      x.fillText('SE BUSCA', w / 2, 70);
      x.fillStyle = '#c7c2b0'; x.fillRect(40, 100, w - 80, 170);
      x.fillStyle = '#2a3a4a'; x.beginPath(); x.arc(w / 2, 175, 52, 0, 7); x.fill();
      x.beginPath(); x.arc(w / 2, 160, 38, 0, 7); x.fill();
      x.fillStyle = '#e8e2cf'; x.font = '22px Oswald, sans-serif';
      x.fillText('CARTEL', w / 2, 300);
      x.fillStyle = '#c03030'; x.fillText('$500 000', w / 2, 335);
    } else {
      x.fillStyle = '#0f1c14'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#e4d8b0'; x.font = 'bold 64px Oswald, sans-serif'; x.textAlign = 'center';
      x.fillText('TACOS', w / 2, 100);
      x.fillStyle = '#e0a030'; x.beginPath(); x.arc(w / 2, 200, 70, 0, 7); x.fill();
      x.fillStyle = '#8a3a1a'; x.beginPath(); x.arc(w / 2, 200, 48, 0, 7); x.fill();
      x.fillStyle = '#f0e0c0'; x.font = '30px Oswald, sans-serif'; x.fillText('24 HORAS', w / 2, 330);
    }
    noiseOverlay(x, w, h, kind + 51, 24);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// Palm frond card (for billboards)
export function frondTex() {
  return cached('frond', () => {
    const w = 256, h = 256, c = mk(w, h), x = c.getContext('2d');
    x.clearRect(0, 0, w, h);
    x.translate(w / 2, h / 2);
    x.fillStyle = '#20401f';
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2;
      x.save(); x.rotate(a);
      x.beginPath(); x.ellipse(0, -60, 13, 70, 0, 0, 7); x.fill();
      x.restore();
    }
    x.fillStyle = '#2f5a2a';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.25;
      x.save(); x.rotate(a);
      x.beginPath(); x.ellipse(0, -44, 8, 52, 0, 0, 7); x.fill();
      x.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// Smoke puff sprite
export function smokeTex() {
  return cached('smoke', () => {
    const s = 128, c = mk(s, s), x = c.getContext('2d');
    const gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(200,196,190,0.55)');
    gr.addColorStop(0.5, 'rgba(150,146,140,0.28)');
    gr.addColorStop(1, 'rgba(120,116,110,0)');
    x.fillStyle = gr; x.fillRect(0, 0, s, s);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}
export function glowTex(inner = 'rgba(255,240,200,1)', outer = 'rgba(255,120,40,0)') {
  return cached('glow' + inner + outer, () => {
    const s = 128, c = mk(s, s), x = c.getContext('2d');
    const gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, inner);
    gr.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.6)'));
    gr.addColorStop(1, outer);
    x.fillStyle = gr; x.fillRect(0, 0, s, s);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// Ocean normal-ish ripples (used with simple shader)
export function oceanTex() {
  return cached('ocean', () => {
    const w = 512, h = 512, c = mk(w, h), x = c.getContext('2d');
    const rnd = mulberry32(1234);
    x.fillStyle = '#101a24'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      const g = 20 + rnd() * 60;
      x.strokeStyle = `rgba(${g},${g + 12},${g + 22},${0.1 + rnd() * 0.2})`;
      x.lineWidth = 1 + rnd() * 2;
      const px = rnd() * w, py = rnd() * h, len = 4 + rnd() * 26;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + len, py + (rnd() - 0.5) * 2); x.stroke();
    }
    noiseOverlay(x, w, h, 8, 10);
    return tex(c, [10, 10]);
  });
}

// USA desert ground
export function desertTex() {
  return cached('desert', () => {
    const w = 512, h = 512, c = mk(w, h), x = c.getContext('2d');
    const rnd = mulberry32(888);
    x.fillStyle = '#a8865c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 24000; i++) {
      const g = rnd();
      x.fillStyle = g > 0.5 ? `rgba(200,170,120,${0.08 + rnd() * 0.16})` : `rgba(90,64,40,${0.08 + rnd() * 0.16})`;
      x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    for (let k = 0; k < 60; k++) {
      x.fillStyle = `rgba(110,90,60,${0.06 + rnd() * 0.08})`;
      x.beginPath(); x.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 60, 8 + rnd() * 18, rnd() * 3, 0, 7); x.fill();
    }
    noiseOverlay(x, w, h, 71, 16);
    return tex(c, [10, 10]);
  });
}

// Camo / fabric pattern for characters
export function camoTex(base = '#2c3326', dark = '#1b201a', light = '#3a4432') {
  return cached('camo' + base, () => {
    const w = 128, h = 128, c = mk(w, h), x = c.getContext('2d');
    const rnd = mulberry32(17);
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      x.fillStyle = rnd() > 0.5 ? dark : light;
      x.beginPath(); x.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 20, 4 + rnd() * 12, rnd() * 3, 0, 7); x.fill();
    }
    noiseOverlay(x, w, h, 23, 14);
    return tex(c, [1, 1]);
  });
}

export function makeCanvasTexture(w, h, draw, repeat = [1, 1]) {
  const c = mk(w, h), x = c.getContext('2d');
  draw(x, w, h);
  return tex(c, repeat);
}
