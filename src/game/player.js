// FPS player controller: movement, collision, weapon handling, health, head-follow camera.
import * as THREE from 'three';
import { clamp, lerp } from '../core/utils.js';
import { FPSCamera } from '../core/camera.js';
import { sfx } from '../core/audio.js';

export class Player {
  constructor(game, opts = {}) {
    this.game = game;
    this.camera = game.camera;
    this.input = game.input;
    this.fpsCam = new FPSCamera(this.camera, this.input);
    this.pos = new THREE.Vector3(0, 1.62, 20);
    this.vel = new THREE.Vector3();
    this.hp = 100; this.maxHp = 100;
    this.grounded = true;
    this.crouching = false;
    this.eyeHeight = 1.62;
    this.walkSpeed = 3.4;
    this.runSpeed = 6.0;
    this.crouchSpeed = 1.9;
    this.colliders = [];   // {x,z,hw,hd,h}
    this.bounds = null;    // {minX,maxX,minZ,maxZ}
    this.weapon = 'ak';
    this.mag = 30; this.reserve = 150;
    this.magSize = 30;
    this.fireRate = 0.095;
    this.fireCd = 0;
    this.pistolMag = 8; this.pistolMagSize = 8; this.pistolReserve = 40;
    this.reloading = false;
    this.reloadT = 0;
    this.reloadDur = 1.6;
    this.adsHeld = false;
    this.sprinting = false;
    this.canFire = true;
    this.recoilKick = 0;
    this.spread = 0.006;
    this.hpRegenDelay = 0;
    this.dead = false;
    this.deadT = 0;
    this.inCombat = 0;
    this.walkPhase = 0;
    this.stepAccum = 0;
    this.lastDamageDir = new THREE.Vector3();
    this.bobT = 0;
    this.aimPunch = new THREE.Vector2();
    this.freeze = false;
    this.freezeCam = null;
    this.lookAtTarget = null;
    this.lockLook = false;
    this.lockMove = false;
    this.dialogueMode = false;
    this.flashlight = false;
    this.aimSensBoost = 1;
    this.onDamage = null;
    this.onDeath = null;
    this.onFire = null;
    this.zoneHint = { obj: null, t: 0 };
    this.vm = null; // set by scene
  }

  setBounds(minX, maxX, minZ, maxZ) { this.bounds = { minX, maxX, minZ, maxZ }; }
  addCollider(x, z, hw, hd, h = 2) { this.colliders.push({ x, z, hw, hd, h }); }
  clearColliders() { this.colliders.length = 0; }

  spawn(x, z, yaw = 0) {
    this.pos.set(x, 1.62, z);
    this.vel.set(0, 0, 0);
    this.hp = this.maxHp;
    this.dead = false;
    this.fpsCam.lookAt(yaw, 0);
    this.syncCamera(0);
  }

  applySettings(s) {
    this.fpsCam.sens = s.sens;
  }

  get forward() { const v = new THREE.Vector3(); this.camera.getWorldDirection(v); return v; }
  get flatForward() { const v = new THREE.Vector3(-Math.sin(this.fpsCam.headYaw), 0, -Math.cos(this.fpsCam.headYaw)); return v; }
  get flatRight() { const v = new THREE.Vector3(Math.cos(this.fpsCam.headYaw), 0, -Math.sin(this.fpsCam.headYaw)); return v; }

  syncCamera(dt) {
    const bobAmt = this.bobT;
    this.camera.position.set(this.pos.x, this.pos.y + bobAmt, this.pos.z);
  }

  update(dt) {
    if (this.dead) {
      this.deadT += dt;
      // fall to the ground camera
      const k = clamp(this.deadT * 1.4, 0, 1);
      this.pos.y = lerp(1.62, 0.32, k * k);
      this.camera.rotation.z = lerp(0, 0.9, k);
      this.camera.rotation.x = lerp(0, 0.5, k);
      this.syncCamera(0);
      return;
    }
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.reloadTick(dt);
    // input
    const inp = this.input;
    const wantAds = !this.lockMove && (inp.rmb || (this.adsHeld && !this.sprinting));
    this.fpsCam.adsTarget = (wantAds && !this.sprinting && !this.reloading) ? 1 : 0;
    this.game.hud?.setAds(this.fpsCam.ads > 0.5);
    this.fpsCam.sens = this.game.settings.sens * lerp(1, 0.62, this.fpsCam.ads);
    this.fpsCam.update(dt);

    // movement
    let mx = 0, mz = 0;
    if (!this.lockMove && !this.dialogueMode) {
      if (inp.down('KeyW')) mz -= 1;
      if (inp.down('KeyS')) mz += 1;
      if (inp.down('KeyA')) mx -= 1;
      if (inp.down('KeyD')) mx += 1;
    }
    this.sprinting = !this.lockMove && inp.down('ShiftLeft') && mz < 0 && this.fpsCam.ads < 0.2;
    this.crouching = !this.lockMove && (inp.down('ControlLeft') || inp.down('KeyC'));
    const targetEye = this.crouching ? 1.05 : 1.62;
    this.eyeHeight = lerp(this.eyeHeight, targetEye, 1 - Math.exp(-12 * dt));
    const speedBase = this.crouching ? this.crouchSpeed : (this.sprinting ? this.runSpeed : this.walkSpeed);
    const speed = speedBase * (1 - this.fpsCam.ads * 0.45);
    const len = Math.hypot(mx, mz) || 1;
    const fwd = this.flatForward, right = this.flatRight;
    const desired = new THREE.Vector3();
    desired.addScaledVector(fwd, -mz / len * speed);
    desired.addScaledVector(right, mx / len * speed);
    const accel = this.grounded ? 14 : 3;
    this.vel.x = lerp(this.vel.x, desired.x, 1 - Math.exp(-accel * dt));
    this.vel.z = lerp(this.vel.z, desired.z, 1 - Math.exp(-accel * dt));
    const moving = Math.hypot(this.vel.x, this.vel.z) > 0.4;
    // collide & move
    this.moveWithCollision(dt);
    // bob & footsteps
    const hspeed = Math.hypot(this.vel.x, this.vel.z);
    if (hspeed > 0.5) {
      this.bobT = Math.sin(performance.now() * 0.001 * (this.sprinting ? 9.5 : 6.4)) * (this.sprinting ? 0.038 : 0.022) * (1 - this.fpsCam.ads * 0.8);
      this.stepAccum += hspeed * dt;
      if (this.stepAccum > (this.sprinting ? 2.4 : 1.7)) {
        this.stepAccum = 0;
        sfx.step(this.sprinting ? 'boot' : 'soft');
      }
    } else this.bobT = lerp(this.bobT, 0, 1 - Math.exp(-8 * dt));
    this.pos.y = this.eyeHeight + (this.crouching ? 0 : 0);
    this.camera.position.set(this.pos.x, this.pos.y + this.bobT, this.pos.z);

    // health regen
    this.inCombat = Math.max(0, this.inCombat - dt);
    if (this.hpRegenDelay > 0) this.hpRegenDelay -= dt;
    if (this.inCombat <= 0 && this.hpRegenDelay <= 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + dt * 9);
      this.game.hud?.setHp(this.hp, this.maxHp);
    }
    // weapon
    if (!this.lockMove) this.updateWeapon(dt);
    if (this.vm) {
      this.vm.setWeapon(this.weapon);
      this.vm.update(dt, {
        ads: this.fpsCam.ads > 0.5, sprint: this.sprinting, speed: hspeed,
        grounded: this.grounded, lower: this.dialogueMode || this.lockMove,
        lookDX: this.fpsCam.headYawVel * 0.01, lookDY: this.fpsCam.headPitchVel * 0.01,
      });
    }
    // flashlight toggle
    if (this.input.hit('KeyL') && this.vm) {
      this.flashlight = !this.flashlight;
      this.vm.setWeapon(this.flashlight ? 'light' : this.weapon);
      this.game.hud?.toasts.add(this.flashlight ? 'Фонарь включён' : 'Фонарь выключен', 'info', '🔦');
    }
    this.syncCamera(dt);
  }

  moveWithCollision(dt) {
    const nx = this.pos.x + this.vel.x * dt;
    const nz = this.pos.z + this.vel.z * dt;
    const R = 0.34;
    let x = nx, z = nz;
    if (this.bounds) {
      x = clamp(x, this.bounds.minX, this.bounds.maxX);
      z = clamp(z, this.bounds.minZ, this.bounds.maxZ);
    }
    for (const c of this.colliders) {
      if (c.disabled) continue;
      const hw = c.hw + R, hd = c.hd + R;
      if (x > c.x - hw && x < c.x + hw && z > c.z - hd && z < c.z + hd) {
        // resolve on smallest penetration axis
        const px = (c.x + (this.pos.x > c.x ? hw : -hw)) - x;
        const pz = (c.z + (this.pos.z > c.z ? hd : -hd)) - z;
        if (Math.abs(px) < Math.abs(pz)) x += px; else z += pz;
      }
    }
    // push out of enemies handled by scene
    this.vel.x = (x - this.pos.x) / Math.max(dt, 0.0001) * 0.9 + this.vel.x * 0.1;
    this.vel.z = (z - this.pos.z) / Math.max(dt, 0.0001) * 0.9 + this.vel.z * 0.1;
    this.pos.x = x; this.pos.z = z;
  }

  // ---------- weapon ----------
  reloadTick(dt) {
    if (this.reloading) {
      this.reloadT += dt;
      if (this.reloadT >= this.reloadDur) {
        this.reloading = false;
        if (this.weapon === 'ak') {
          const need = this.magSize - this.mag;
          const take = Math.min(need, this.reserve);
          this.mag += take; this.reserve -= take;
        } else {
          const need = this.pistolMagSize - this.pistolMag;
          const take = Math.min(need, this.pistolReserve);
          this.pistolMag += take; this.pistolReserve -= take;
        }
        this.updateAmmoHud();
        this.game.hud?.setReload(false);
      }
    }
  }
  updateAmmoHud() {
    if (!this.game.hud) return;
    if (this.weapon === 'ak') this.game.hud.setAmmo(this.mag, this.reserve, 'AK-74M', 'АВТО');
    else this.game.hud.setAmmo(this.pistolMag, this.pistolReserve, 'M1911', 'ПОЛУАВТО');
  }
  startReload() {
    if (this.reloading) return;
    if (this.weapon === 'ak' && (this.mag >= this.magSize || this.reserve <= 0)) return;
    if (this.weapon === 'pistol' && (this.pistolMag >= this.pistolMagSize || this.pistolReserve <= 0)) return;
    this.reloading = true; this.reloadT = 0;
    this.reloadDur = this.weapon === 'ak' ? 1.55 : 1.25;
    this.vm?.reload(this.reloadDur);
    this.game.hud?.setReload(true);
    sfx.reload();
  }
  switchWeapon(w) {
    if (this.weapon === w) return;
    this.weapon = w;
    this.reloading = false;
    this.game.hud?.setReload(false);
    this.updateAmmoHud();
    this.vm?.setWeapon(w);
    sfx.click(1800, 0.2);
  }
  updateWeapon(dt) {
    const inp = this.input;
    if (inp.hit('Digit1')) this.switchWeapon('ak');
    if (inp.hit('Digit2')) this.switchWeapon('pistol');
    if (inp.hit('KeyR')) this.startReload();
    const isAuto = this.weapon === 'ak';
    const want = isAuto ? inp.lmb : inp.lmbPressed;
    const canShoot = !this.reloading && this.fpsCam.ads >= 0 && this.fireCd <= 0 && this.canFire && !this.sprinting;
    if (want && canShoot) {
      if (this.weapon === 'ak' && this.mag > 0) { this.shoot(); }
      else if (this.weapon === 'pistol' && this.pistolMag > 0) {
        this.pistolMag--; this.shoot(true); this.updateAmmoHud();
      } else if ((this.weapon === 'ak' ? this.mag : this.pistolMag) === 0) {
        sfx.click(3000, 0.12);
        this.fireCd = 0.2;
        this.startReload();
      }
    }
    // camera recoil recovery handled by FPSCamera spring
  }
  shoot(pistol = false) {
    const inp = this.input;
    if (pistol) this.fireCd = 0.22;
    else { this.mag--; this.fireCd = this.fireRate; this.updateAmmoHud(); }
    sfx.shot(pistol ? 'pistol' : 'rifle', 0);
    this.vm?.fire();
    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const ads = this.fpsCam.ads;
    const moving = Math.hypot(this.vel.x, this.vel.z) > 0.5;
    const spread = pistol ? 0.012 : (0.005 + (moving ? 0.012 : 0) + (this.crouching ? -0.002 : 0)) * (1 - ads * 0.55) + this.recoilKick * 0.01;
    dir.x += (Math.random() - 0.5) * 2 * spread;
    dir.y += (Math.random() - 0.5) * 2 * spread;
    dir.z += (Math.random() - 0.5) * 2 * spread;
    dir.normalize();
    // recoil to camera (ADS has more control)
    this.fpsCam.addRecoil(-dir.x * (pistol ? 0.9 : 1.6) + (Math.random() - 0.5) * 0.3, (pistol ? 1.4 : 2.2) + (Math.random() - 0.5) * 0.5);
    this.recoilKick = Math.min(1, this.recoilKick + 0.5);
    this.game.state.shots++;
    if (this.onFire) this.onFire(origin, dir, pistol);
    else this.defaultHitscan(origin, dir, pistol);
  }
  defaultHitscan(origin, dir) {
    // scene hooks
    this.sceneHitscan?.(origin, dir);
  }
  takeDamage(amount, fromPos) {
    if (this.dead) return;
    this.hp -= amount;
    this.inCombat = 4;
    this.hpRegenDelay = 2.4;
    this.fpsCam.addShake(0.3);
    this.game.hud?.setHp(this.hp, this.maxHp);
    this.game.hud?.damage();
    if (fromPos) {
      this.lastDamageDir.copy(fromPos).sub(this.camera.position).normalize();
      // small directional camera punch
      this.fpsCam.recoilVel.x += (Math.random() - 0.5) * 1.4;
    }
    if (this.onDamage) this.onDamage(amount, fromPos);
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
    }
  }
  die() {
    if (this.dead) return;
    this.dead = true;
    this.deadT = 0;
    this.game.hud?.setHp(0, this.maxHp);
    if (this.onDeath) this.onDeath();
  }
  // ADS helper
  toggleAds(on) { this.adsHeld = on; }
  // aim assist: find best enemy near aim ray
  aimAssist(enemies, maxDist = 60, cone = 0.05) {
    const ray = new THREE.Ray(this.camera.position, this.camera.getWorldDirection(new THREE.Vector3()));
    let best = null, bestScore = Infinity;
    for (const e of enemies) {
      if (!e.alive) continue;
      const head = e.headPos();
      const toHead = head.clone().sub(ray.origin);
      const d = toHead.length();
      if (d > maxDist) continue;
      const ang = ray.direction.angleTo(toHead);
      if (ang < cone * (d / 12 + 0.6)) {
        const score = ang * 40 + d * 0.01;
        if (score < bestScore) { bestScore = score; best = e; }
      }
    }
    return best;
  }
}
