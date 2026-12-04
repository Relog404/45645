// Props: riot shields, ammo crates, evac beacons, stretcher, misc.
import * as THREE from 'three';
import { rand } from '../core/utils.js';

const steel = () => new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.5, metalness: 0.55 });
const rubber = () => new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.95 });

export function createRiotShield() {
  const g = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.95, 0.035), new THREE.MeshStandardMaterial({ color: 0x3a4148, roughness: 0.55, metalness: 0.35 }));
  panel.position.y = 0.55;
  panel.castShadow = true;
  g.add(panel);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.05), steel());
  frame.position.y = 0.1; g.add(frame);
  // viewing slit (dark glass)
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.02), new THREE.MeshStandardMaterial({ color: 0x0a1218, roughness: 0.1, metalness: 0.8 }));
  slit.position.set(0, 0.82, 0.024); g.add(slit);
  // handle at the back
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.12), rubber());
  h.position.set(0, 0.5, -0.06); g.add(h);
  // "POLICIA" plate
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.08), new THREE.MeshStandardMaterial({ color: 0xc8c2b0, roughness: 0.9 }));
  plate.position.set(0, 0.28, 0.02); g.add(plate);
  return g;
}

export function createAmmoCrate() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x35402a, roughness: 0.85, metalness: 0.25 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.42, 0.5), m);
  b.position.y = 0.21; b.castShadow = true; g.add(b);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.06, 0.52), new THREE.MeshStandardMaterial({ color: 0xc9a13b }));
  stripe.position.y = 0.3; g.add(stripe);
  return g;
}

export function createBeacon(color = 0xff5a20) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.7, metalness: 0.4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.18, 10), m);
  base.position.y = 0.09; g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6), m);
  pole.position.y = 0.7; g.add(pole);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 4 }));
  lamp.position.y = 1.35; g.add(lamp);
  const light = new THREE.PointLight(color, 14, 14, 2);
  light.position.y = 1.4; g.add(light);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.7, 10, 12, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 6.4; g.add(beam);
  g.userData = { lamp, light, beam };
  return g;
}

export function createStretcher() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x5a6a52, roughness: 0.9 });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 1.9), m);
  bed.position.y = 0.24; g.add(bed);
  const bar = new THREE.MeshStandardMaterial({ color: 0x8a9096, metalness: 0.8, roughness: 0.3 });
  [-0.35, 0.35].forEach(x => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.0, 6), bar);
    b.rotation.x = Math.PI / 2; b.position.set(x, 0.28, 0); g.add(b);
    [-0.75, 0.75].forEach(z => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), bar);
      leg.position.set(x, 0.14, z); g.add(leg);
    });
  });
  return g;
}

// Machined concrete block for cover
export function createCoverBlock() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x6d6a60, roughness: 0.95 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.6), m);
  b.position.y = 0.5; b.castShadow = true; b.receiveShadow = true; g.add(b);
  return g;
}

export function createFlare(pos) {
  const g = new THREE.Group();
  const light = new THREE.PointLight(0xff3a10, 0, 26, 2);
  g.add(light);
  g.position.copy(pos);
  g.position.y = 0.2;
  let life = 0;
  g.userData.ignite = () => {
    life = 14;
    light.intensity = 40;
    // sparks
  };
  g.userData.tick = (dt) => {
    if (life <= 0) { light.intensity = 0; return; }
    life -= dt;
    light.intensity = 22 + Math.random() * 26;
    light.color.setHSL(0.03 + Math.random() * 0.04, 1, 0.5);
  };
  return g;
}

export function createMissionMarker() {
  const g = new THREE.Group();
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.85, 32), ringM);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 24), ringM.clone());
  ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.02; g.add(ring2);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.95, 5, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.06, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  beam.position.y = 2.5; g.add(beam);
  let t = 0;
  g.userData.tick = (dt) => {
    t += dt;
    ring.scale.setScalar(1 + Math.sin(t * 2.5) * 0.06);
    ring2.scale.setScalar(1 + Math.sin(t * 2.5 + 1) * 0.2);
    beam.material.opacity = 0.045 + Math.abs(Math.sin(t * 1.4)) * 0.04;
  };
  return g;
}
