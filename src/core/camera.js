// Camera controllers. Two modes, as requested:
//   * ADS  – the camera is rigidly attached to the weapon (no head lag at all)
//   * hip  – the "head" smoothly chases the aim zone (weapon direction) with delay/smoothing
import * as THREE from 'three';
import { clamp, smoothDamp, angleDelta, lerp } from './utils.js';

export class FPSCamera {
  constructor(camera, input) {
    this.camera = camera;
    this.input = input;
    this.yaw = 0; this.pitch = 0;             // aim (weapon) direction
    this.headYaw = 0; this.headPitch = 0;     // actual camera (head)
    this.headYawVel = 0; this.headPitchVel = 0;
    this.ads = 0;                             // 0..1
    this.adsTarget = 0;
    this.recoil = new THREE.Vector2();
    this.recoilVel = new THREE.Vector2();
    this.shakeAmt = 0;
    this.shakeT = 0;
    this.bobT = 0;
    this.bobAmt = 0;
    this.roll = 0;
    this.rollTarget = 0;
    this.sens = 1;
    this.baseFov = 74;
    this.camera.fov = this.baseFov;
    this.rig = new THREE.Object3D();
    this.pitchLimit = 1.25;
    this.lag = 0.085;       // head smoothing time (hip)
    this.forgiving = 0.13;  // aim-assist cone (radians) for the "interest zone"
  }

  update(dt) {
    const d = this.input.mouseDelta();
    const adsSpeed = 6.5;
    this.ads = lerp(this.ads, this.adsTarget, 1 - Math.exp(-adsSpeed * dt));
    // aim: faster/1:1 with mouse in ADS (hard link), slightly dampened in hip
    const aimSens = this.sens * (1 - 0.35 * this.ads);
    this.yaw -= d.x * aimSens;
    this.pitch -= d.y * aimSens;
    this.pitch = clamp(this.pitch, -this.pitchLimit, this.pitchLimit);
    // recoil spring
    this.recoilVel.x += -this.recoil.x * 90 * dt;
    this.recoilVel.y += -this.recoil.y * 90 * dt;
    this.recoilVel.multiplyScalar(Math.exp(-12 * dt));
    this.recoil.x += this.recoilVel.x * dt;
    this.recoil.y += this.recoilVel.y * dt;

    // head follows aim
    const targetPitch = this.pitch + this.recoil.y;
    const targetYaw = this.yaw + this.recoil.x;
    if (this.ads > 0.985) {
      // rigid to weapon
      this.headYaw = targetYaw; this.headPitch = targetPitch;
      this.headYawVel = this.headPitchVel = 0;
    } else {
      const smoothTime = this.lag * (1 - this.ads) + 0.001;
      let [ny, vy] = smoothDamp(this.headYaw, targetYaw, this.headYawVel, smoothTime, dt);
      let [np, vp] = smoothDamp(this.headPitch, targetPitch, this.headPitchVel, smoothTime, dt);
      this.headYaw = ny; this.headYawVel = vy;
      this.headPitch = np; this.headPitchVel = vp;
    }
    // camera shake
    this.shakeT += dt;
    const shake = this.shakeAmt * Math.exp(-6 * dt);
    this.shakeAmt = shake;
    const sx = Math.sin(this.shakeT * 47) * shake * 0.012 + Math.sin(this.shakeT * 91) * shake * 0.006;
    const sy = Math.cos(this.shakeT * 53) * shake * 0.012 + Math.sin(this.shakeT * 77) * shake * 0.005;

    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.headYaw + sx;
    this.camera.rotation.x = this.headPitch + sy;
    this.roll = lerp(this.roll, this.rollTarget, 1 - Math.exp(-4 * dt));
    this.camera.rotation.z = this.roll;

    // FOV: ADS zoom
    const fov = this.baseFov - this.ads * 20;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov; this.camera.updateProjectionMatrix();
    }
  }
  addRecoil(x, y) { this.recoilVel.x += x; this.recoilVel.y += y; }
  addShake(a) { this.shakeAmt = Math.min(1.2, this.shakeAmt + a); }
  lookAt(yaw, pitch) {
    this.yaw = yaw; this.pitch = pitch; this.headYaw = yaw; this.headPitch = pitch;
  }
  get aimForward() {
    const cp = Math.cos(this.pitch);
    return new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }
  // world-space aim ray origin (camera position)
  aimRay(out = { origin: new THREE.Vector3(), dir: new THREE.Vector3() }) {
    out.origin.copy(this.camera.position);
    out.dir.copy(this.aimForward);
    return out;
  }
}

// Three-quarter crane camera used in cinematic scenes
export class CineCamera {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3(0, 3, 6);
    this.look = new THREE.Vector3();
    this.posTarget = this.pos.clone();
    this.lookTarget = new THREE.Vector3();
    this.smooth = 4;
    this.lead = null; // optional Object3D to lead
    this.shake = 0;
    this.t = 0;
    this.orbit = 0;
    this.orbitSpeed = 0;
    this.dist = 6;
    this.height = 3;
    this.fov = 55;
    camera.fov = this.fov; camera.updateProjectionMatrix();
  }
  update(dt) {
    this.t += dt;
    this.orbit += this.orbitSpeed * dt;
    if (this.lead) {
      const lp = this.lead.position;
      this.posTarget.set(
        lp.x + Math.sin(this.orbit) * this.dist,
        lp.y + this.height,
        lp.z + Math.cos(this.orbit) * this.dist
      );
      this.lookTarget.copy(lp).add(new THREE.Vector3(0, 0.9, 0));
    }
    const k = 1 - Math.exp(-this.smooth * dt);
    this.pos.lerp(this.posTarget, k);
    this.look.lerp(this.lookTarget, k);
    const sh = this.shake * Math.exp(-3 * dt); this.shake = sh;
    const sx = Math.sin(this.t * 43) * sh * 0.08;
    const sy = Math.cos(this.t * 39) * sh * 0.08;
    this.camera.position.copy(this.pos).add(new THREE.Vector3(sx, sy, 0));
    this.camera.lookAt(this.look);
  }
  snap() { this.pos.copy(this.posTarget); this.look.copy(this.lookTarget); this.camera.position.copy(this.pos); this.camera.lookAt(this.look); }
}
