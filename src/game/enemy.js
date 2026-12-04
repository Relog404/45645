// Enemy AI: cartel sicarios that jump out of pickups, take cover, shoot in bursts.
import * as THREE from 'three';
import { createCharacter, killCharacter, aimCharacter, hurtCharacter, setMoving, setCrouch, reloadCharacter } from '../art/character.js';
import { clamp, rand, lerp, angleLerp, angleDelta } from '../core/utils.js';
import { sfx } from '../core/audio.js';

let UID = 1;

export class Enemy {
  constructor(scene, kind, pos, opts = {}) {
    this.id = UID++;
    this.scene = scene;
    this.kind = kind;   // 'cartel' | 'swat' ... display name
    this.root = createCharacter(kind === 'cartel' ? 'cartel' : 'swat', { weaponStyle: 'ak' });
    this.root.position.copy(pos);
    this.root.position.y = 0;
    scene.add(this.root);
    this.anim = this.root.userData.anim;
    this.pos = this.root.position;
    this.hp = opts.hp ?? 100;
    this.maxHp = this.hp;
    this.alive = true;
    this.speed = opts.speed ?? rand(2.6, 3.6);
    this.state = 'idle';
    this.target = null;         // THREE.Vector3 to move to
    this.onArrive = null;
    this.coverPoint = null;
    this.shootCd = rand(0.6, 1.8);
    this.burst = 0;
    this.burstT = 0;
    this.aiming = false;
    this.aimTimer = 0;
    this.dead = false;
    this.deadT = 0;
    this.name = opts.name || (kind === 'cartel' ? 'Сикарио' : 'Боец картеля');
    this.hitHead = false;
    this.headshotsOnDeath = 0;
    this.stagger = 0;
    this.aggro = opts.aggro ?? 1;
    this.accuracy = opts.accuracy ?? 1;
    this.visible = true;
    this.moveSpeedActual = 0;
    this.lookYaw = 0;
    this.canShoot = opts.canShoot !== false;
    this.suppressT = 0;
    this.coverPositions = opts.covers || [];
    this.selectedCover = null;
    this.holdPos = null;
    this.attackDelay = opts.attackDelay ?? 0.4;
    this.thinkT = 0;
    this.aimPitch = 0;
    this.regroup = null;
    this.onDeathCb = null;
    this.fireCb = null;
  }
  headPos() { return this.root.localToWorld(new THREE.Vector3(0, 1.62 * (1 - this.anim.crouch * 0.32), 0)); }
  chestPos() { return this.root.localToWorld(new THREE.Vector3(0, 1.25 * (1 - this.anim.crouch * 0.4), 0)); }
  get worldPos() { return this.root.getWorldPosition(new THREE.Vector3()); }

  moveTo(v, onArrive = null) {
    if (!v) return;
    this.target = v.clone();
    this.onArrive = onArrive;
  }
  stop() { this.target = null; }

  update(dt, player, ctx) {
    this.anim.update(dt);
    if (this.dead) {
      this.deadT += dt;
      return;
    }
    if (!this.alive) return;
    this.shootCd -= dt;
    this.burstT -= dt;
    if (this.stagger > 0) this.stagger -= dt;

    const pp = ctx.playerPos;
    const toP = new THREE.Vector3(pp.x - this.pos.x, 0, pp.z - this.pos.z);
    const dist = toP.length();
    // face player when in range/combat
    let desiredYaw = Math.atan2(-toP.x, -toP.z);
    if (this.state === 'idle' && !ctx.combat) desiredYaw = this.lookYaw;

    // movement
    let moving = false;
    if (this.state === 'move' && this.target) {
      const to = new THREE.Vector3(this.target.x - this.pos.x, 0, this.target.z - this.pos.z);
      const d = to.length();
      if (d < 0.35) {
        this.state = 'hold';
        const cb = this.onArrive; this.onArrive = null; this.target = null;
        if (cb) cb();
      } else {
        to.normalize();
        const sp = this.speed * (this.suppressT > 0 ? 0.7 : 1) * (ctx.timeScale || 1);
        this.pos.x += to.x * sp * dt;
        this.pos.z += to.z * sp * dt;
        this.moveSpeedActual = sp;
        moving = true;
        if (this.anim.crouchTarget > 0.5) setCrouch(this.root, false);
      }
    }
    if (!moving) this.moveSpeedActual = 0;
    setMoving(this.root, this.moveSpeedActual);

    // aim/face
    if (this.state === 'hold' || this.state === 'combat' || this.state === 'move' || this.state === 'idle') {
      const aimAt = (this.state === 'hold' || this.state === 'combat' || this.state === 'move') ? desiredYaw : this.lookYaw;
      const cur = this.root.rotation.y;
      const diff = angleDelta(cur, aimAt);
      const turnSpeed = this.state === 'move' ? 6 : 9;
      this.root.rotation.y = angleLerp(cur, cur + diff, clamp(dt * turnSpeed, 0, 1));
      this.lookYaw = this.root.rotation.y;
    }

    // combat behaviour
    if (ctx.combat && this.canShoot) {
      this.aiming = dist < 60;
      // aim pitch adjusts with distance to player's chest
      const chest = new THREE.Vector3(pp.x, 1.25, pp.z);
      const toChest = chest.clone().sub(this.root.position.clone().setY(0.9));
      this.aimPitch = Math.atan2(-(chest.y - 1.32), Math.max(0.5, dist)) * 0.7;
      aimCharacter(this.root, true, clamp(this.aimPitch, -0.5, 0.35));
      if (this.shootCd <= 0 && dist < 70 && this.stagger <= 0 && ctx.playerAlive) {
        this.burst = 2 + Math.floor(Math.random() * 3);
        this.burstT = this.burst * 0.11 + 0.05;
        this.shootCd = rand(2.4, 4.6) / this.accuracy + 0.8;
        this.fireBurst(ctx, dist);
      }
      // walk a bit toward optimum range
      if (this.state === 'hold' && dist > 38 && Math.random() < dt * 0.4) {
        const dir = toP.clone().normalize();
        const p = this.pos.clone().addScaledVector(dir, rand(2, 5));
        this.moveTo(p);
      }
    } else {
      aimCharacter(this.root, this.state === 'idle' ? false : this.aiming);
    }
    if (this.suppressT > 0) this.suppressT -= dt;
  }

  fireBurst(ctx, dist) {
    if (this.burst <= 0) return;
    const pp = ctx.playerPos;
    const chest = new THREE.Vector3(pp.x, 1.2, pp.z);
    const from = this.chestPos();
    const dir = chest.clone().sub(from).normalize();
    // accuracy based on distance, movement, player crouch, suppressive
    let miss = clamp(0.05 + dist * 0.0032, 0.05, 0.26);
    if (ctx.playerCrouching) miss *= 0.85;
    if (ctx.playerSpeed > 3) miss *= 1.35;
    miss /= this.accuracy;
    dir.x += (Math.random() - 0.5) * miss * 2;
    dir.y += (Math.random() - 0.5) * miss * 2;
    dir.z += (Math.random() - 0.5) * miss * 2;
    dir.normalize();
    ctx.enemyShot(this, from, dir, 4.5 + Math.random() * 4.5, this.kind === 'swat' ? 0.9 : 1.1);
    sfx.shot('rifle', dist);
    this.burst--;
    if (this.burst > 0) setTimeout(() => { if (!this.dead && ctx.alive) this.fireBurst(ctx, dist); }, 105);
    else if (Math.random() < 0.4) reloadCharacter(this.root);
  }

  hit(dmg, headshot = false, point = null) {
    if (!this.alive) return false;
    this.hp -= headshot ? dmg * 2.6 : dmg;
    hurtCharacter(this.root);
    this.stagger = 0.22;
    if (this.hp <= 0) {
      this.kill();
      return true;
    }
    return false;
  }
  kill() {
    this.alive = false;
    this.dead = true;
    killCharacter(this.root);
    this.anim.onThud = () => sfx.bodyFall();
    if (this.onDeathCb) this.onDeathCb(this);
  }
  suppress() { this.suppressT = rand(1.2, 2.6); }

  dispose() {
    this.scene.remove(this.root);
    this.root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose?.(); m.dispose?.(); }); }
    });
  }
}
