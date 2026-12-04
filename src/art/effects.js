// Pooled particle & effect systems: tracers, impacts, shell casings, explosions, smoke, blood, muzzle flashes,
// ejected brass, sparks, debris. Everything is pooled for perf.
import * as THREE from 'three';
import { rand, pick } from '../core/utils.js';
import { smokeTex, glowTex, bulletHoleTex } from './textures.js';

const Z = new THREE.Vector3(0, 0, 1);

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.tracers = [];
    this.particles = [];
    this.decals = [];
    this.rings = [];
    this.lights = [];
    this.casings = [];
    this.buildPools();
  }
  buildPools() {
    // tracer: thin stretched plane / line
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.02, 1, 4, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffd28a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      m.visible = false;
      m.geometry.translate(0, 0.5, 0);
      this.scene.add(m);
      this.tracers.push({ mesh: m, life: 0, max: 0.06, from: new THREE.Vector3(), to: new THREE.Vector3() });
    }
    // impact spark sprites
    const sparkTex = glowTex('rgba(255,230,150,1)', 'rgba(255,120,20,0)');
    for (let i = 0; i < 120; i++) {
      const mat = new THREE.SpriteMaterial({ map: sparkTex, color: 0xffc060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const s = new THREE.Sprite(mat);
      s.scale.setScalar(0.12);
      s.visible = false;
      this.scene.add(s);
      this.particles.push({ obj: s, vel: new THREE.Vector3(), life: 0, max: 0.3, grav: -4, drag: 2, kind: 'spark', grow: 0 });
    }
    // smoke puffs
    for (let i = 0; i < 60; i++) {
      const mat = new THREE.SpriteMaterial({ map: smokeTex(), color: 0xbbb2a4, transparent: true, opacity: 0, depthWrite: false });
      const s = new THREE.Sprite(mat);
      s.scale.setScalar(0.4);
      s.visible = false;
      this.scene.add(s);
      this.particles.push({ obj: s, vel: new THREE.Vector3(), life: 0, max: 1.6, grav: 0.6, drag: 1, kind: 'smoke', grow: 0.9 });
    }
    // blood
    for (let i = 0; i < 60; i++) {
      const mat = new THREE.SpriteMaterial({ map: smokeTex(), color: 0x6a0c0c, transparent: true, opacity: 0, depthWrite: false });
      const s = new THREE.Sprite(mat);
      s.scale.setScalar(0.15);
      s.visible = false;
      this.scene.add(s);
      this.particles.push({ obj: s, vel: new THREE.Vector3(), life: 0, max: 0.55, grav: -7, drag: 1.5, kind: 'blood', grow: 0.35 });
    }
    // debris chunks
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.09), new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 1 }));
      m.visible = false;
      this.scene.add(m);
      this.particles.push({ obj: m, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, max: 2, grav: -12, drag: 0.4, kind: 'debris', grow: 0 });
    }
    // casings
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.028, 5), new THREE.MeshStandardMaterial({ color: 0xb08a3a, metalness: 0.9, roughness: 0.3 }));
      m.visible = false;
      this.scene.add(m);
      this.casings.push({ mesh: m, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0 });
    }
    // explosion rings
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.7, 24), new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
      m.visible = false;
      m.rotation.x = -Math.PI / 2;
      this.scene.add(m);
      this.rings.push({ mesh: m, life: 0, max: 0.7 });
    }
    // flash lights
    for (let i = 0; i < 8; i++) {
      const l = new THREE.PointLight(0xffaa55, 0, 18, 2);
      l.visible = false;
      this.scene.add(l);
      this.lights.push({ light: l, life: 0, max: 0.18, base: 0 });
    }
    this.decalMat = new THREE.MeshBasicMaterial({ map: bulletHoleTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    this.decalGeo = new THREE.PlaneGeometry(0.14, 0.14);
  }
  _getParticle(kind) {
    for (const p of this.particles) if (!p.obj.visible && p.kind === kind) return p;
    return null;
  }
  tracer(from, to, color = 0xffd28a, width = 1) {
    const t = this.tracers.find(t => t.life <= 0) || this.tracers[0];
    t.from.copy(from); t.to.copy(to);
    t.life = t.max;
    t.mesh.visible = true;
    t.mesh.material.color.setHex(color);
    t.mesh.material.opacity = 0.9;
    const dir = to.clone().sub(from);
    const len = dir.length();
    t.mesh.position.copy(from);
    t.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    t.mesh.scale.set(width, len, width);
  }
  impact(point, normal, opts = {}) {
    const sparkCount = opts.sparks ?? 5;
    for (let i = 0; i < sparkCount; i++) {
      const p = this._getParticle('spark');
      if (!p) break;
      p.obj.position.copy(point);
      p.obj.visible = true;
      p.life = p.max = 0.15 + Math.random() * 0.25;
      p.obj.scale.setScalar(rand(0.05, 0.12));
      p.obj.material.opacity = 1;
      p.vel.copy(normal).multiplyScalar(rand(1.5, 5)).add(new THREE.Vector3(rand(-1.5, 1.5), rand(0.4, 1.8), rand(-1.5, 1.5)));
    }
    if (!opts.noSmoke) {
      const p = this._getParticle('smoke');
      if (p) {
        p.obj.position.copy(point).addScaledVector(normal, 0.05);
        p.obj.visible = true;
        p.life = p.max = 0.6 + Math.random() * 0.4;
        p.obj.scale.setScalar(0.14);
        p.obj.material.opacity = 0.35;
        p.obj.material.color.setHex(0x8a8478);
        p.vel.set(rand(-0.2, 0.2), rand(0.3, 0.7), rand(-0.2, 0.2));
      }
    }
    if (opts.decal !== false) {
      const d = new THREE.Mesh(this.decalGeo, this.decalMat);
      d.position.copy(point).addScaledVector(normal, 0.01);
      d.lookAt(point.clone().add(normal));
      d.rotateZ(Math.random() * 6.28);
      d.scale.setScalar(rand(0.6, 1.2));
      this.scene.add(d);
      this.decals.push({ mesh: d, life: 18 });
      if (this.decals.length > 90) { const old = this.decals.shift(); this.scene.remove(old.mesh); }
    }
  }
  blood(point, dir) {
    for (let i = 0; i < 8; i++) {
      const p = this._getParticle('blood');
      if (!p) break;
      p.obj.position.copy(point);
      p.obj.visible = true;
      p.life = p.max = rand(0.3, 0.6);
      p.obj.scale.setScalar(rand(0.08, 0.2));
      p.obj.material.opacity = 0.8;
      p.vel.copy(dir).multiplyScalar(rand(1, 3)).add(new THREE.Vector3(rand(-1.2, 1.2), rand(0.2, 1.4), rand(-1.2, 1.2)));
    }
  }
  debrisBurst(point, n = 10, color = 0x4a4238) {
    for (let i = 0; i < n; i++) {
      const p = this._getParticle('debris');
      if (!p) break;
      p.obj.position.copy(point);
      p.obj.visible = true;
      p.obj.material.color.setHex(color);
      p.life = p.max = rand(0.8, 2.0);
      p.vel.set(rand(-5, 5), rand(2, 8), rand(-5, 5));
      p.spin.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
    }
  }
  explosion(point, scale = 1, opts = {}) {
    // fireball sprites
    for (let i = 0; i < 10; i++) {
      const p = this._getParticle('smoke');
      if (!p) break;
      p.obj.position.copy(point).add(new THREE.Vector3(rand(-0.6, 0.6), rand(-0.3, 0.8), rand(-0.6, 0.6)).multiplyScalar(scale));
      p.obj.visible = true;
      p.life = p.max = rand(0.7, 1.4);
      p.obj.scale.setScalar(rand(0.5, 1.3) * scale);
      p.obj.material.opacity = 0.85;
      p.obj.material.color.setHex(pick([0xff8a20, 0xffb040, 0xff4a10, 0x6a6058]));
      p.vel.set(rand(-1, 1), rand(1, 3), rand(-1, 1));
      p.grow = 2.4;
    }
    for (let i = 0; i < 8; i++) {
      const p = this._getParticle('smoke');
      if (!p) break;
      p.obj.position.copy(point).add(new THREE.Vector3(rand(-1, 1), rand(0, 1.5), rand(-1, 1)).multiplyScalar(scale));
      p.obj.visible = true;
      p.life = p.max = rand(1.4, 2.6);
      p.obj.scale.setScalar(rand(0.8, 1.6) * scale);
      p.obj.material.opacity = 0.5;
      p.obj.material.color.setHex(0x2a2622);
      p.vel.set(rand(-0.5, 0.5), rand(0.6, 1.6), rand(-0.5, 0.5));
      p.grow = 2.8;
    }
    this.debrisBurst(point, Math.floor(8 * scale), 0x2a2622);
    const ring = this.rings.find(r => r.life <= 0);
    if (ring) {
      ring.mesh.position.copy(point).setY(point.y + 0.08);
      ring.mesh.visible = true;
      ring.life = ring.max = 0.7;
      ring.mesh.scale.setScalar(0.4 * scale);
      ring.mesh.material.opacity = 0.9;
    }
    const fl = this.lights.find(l => l.life <= 0);
    if (fl) {
      fl.light.position.copy(point).y += 1;
      fl.light.visible = true;
      fl.life = fl.max = 0.35;
      fl.base = 90 * scale;
      fl.light.intensity = fl.base;
      fl.light.distance = 30 * scale;
    }
    if (!opts.noFlash) this.flash(point.clone().setY(point.y + 0.5), 6 * scale);
  }
  flash(point, size = 2) {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,240,200,1)', 'rgba(255,140,40,0)'), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.9 }));
    spr.position.copy(point);
    spr.scale.setScalar(size);
    this.scene.add(spr);
    const t0 = performance.now();
    const anim = () => {
      const e = (performance.now() - t0) / 120;
      spr.material.opacity = Math.max(0, 0.9 - e);
      spr.scale.setScalar(size * (1 + e * 0.8));
      if (e < 1) requestAnimationFrame(anim);
      else { this.scene.remove(spr); spr.material.dispose(); }
    };
    requestAnimationFrame(anim);
  }
  casing(pos, right, forward) {
    const c = this.casings.find(c => c.life <= 0);
    if (!c) return;
    c.mesh.position.copy(pos);
    c.mesh.visible = true;
    c.life = 2.2;
    c.vel.copy(right).multiplyScalar(rand(1.2, 2.2)).add(new THREE.Vector3(0, rand(0.8, 1.8), 0)).addScaledVector(forward, rand(-0.2, 0.4));
    c.spin.set(rand(-20, 20), rand(-20, 20), rand(-20, 20));
  }
  update(dt) {
    for (const t of this.tracers) {
      if (t.life > 0) {
        t.life -= dt;
        t.mesh.material.opacity = Math.max(0, t.life / t.max) * 0.9;
        if (t.life <= 0) t.mesh.visible = false;
      }
    }
    for (const p of this.particles) {
      if (!p.obj.visible) continue;
      p.life -= dt;
      if (p.life <= 0) { p.obj.visible = false; p.obj.material.opacity = 0; continue; }
      p.vel.y += p.grav * dt;
      p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.obj.position.addScaledVector(p.vel, dt);
      const k = p.life / p.max;
      if (p.kind === 'spark') p.obj.material.opacity = k;
      else if (p.kind === 'smoke') {
        p.obj.material.opacity = Math.min(0.7, k * 0.8);
        p.obj.scale.setScalar(p.obj.scale.x + p.grow * dt);
      } else if (p.kind === 'blood') p.obj.material.opacity = k * 0.85;
      else if (p.kind === 'debris') {
        p.obj.rotation.x += p.spin.x * dt; p.obj.rotation.y += p.spin.y * dt; p.obj.rotation.z += p.spin.z * dt;
        if (p.obj.position.y < 0.03) { p.obj.position.y = 0.03; p.vel.y *= -0.3; p.vel.x *= 0.6; p.vel.z *= 0.6; }
      }
    }
    for (const c of this.casings) {
      if (c.life <= 0) continue;
      c.life -= dt;
      c.vel.y -= 12 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.spin.x * dt; c.mesh.rotation.y += c.spin.y * dt; c.mesh.rotation.z += c.spin.z * dt;
      if (c.mesh.position.y < 0.01) { c.mesh.position.y = 0.01; c.vel.set(0, 0, 0); c.spin.set(0, 0, 0); }
      if (c.life <= 0) c.mesh.visible = false;
    }
    for (const r of this.rings) {
      if (r.life > 0) {
        r.life -= dt;
        const k = 1 - r.life / r.max;
        r.mesh.scale.setScalar(0.4 + k * 7);
        r.mesh.material.opacity = (1 - k) * 0.8;
        if (r.life <= 0) r.mesh.visible = false;
      }
    }
    for (const l of this.lights) {
      if (l.life > 0) {
        l.life -= dt;
        l.light.intensity = l.base * Math.max(0, l.life / l.max);
        if (l.life <= 0) l.light.visible = false;
      }
    }
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      if (d.life <= 0) { this.scene.remove(d.mesh); this.decals.splice(i, 1); }
    }
  }
}
