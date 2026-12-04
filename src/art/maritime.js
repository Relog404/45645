// Sea at night for the helicopter scene — giant rippling plane with a custom shader + lights.
import * as THREE from 'three';
import { oceanTex } from './textures.js';

export function createSea(size = 4000) {
  const geo = new THREE.PlaneGeometry(size, size, 200, 200);
  const tex = oceanTex();
  const uniforms = {
    uTime: { value: 0 },
    uTex: { value: tex },
    uDeep: { value: new THREE.Color(0x071a26) },
    uShallow: { value: new THREE.Color(0x123a4c) },
    uMoonDir: { value: new THREE.Vector3(0.45, 0.16, -0.88).normalize() },
    uMoonCol: { value: new THREE.Color(0x8fb0ff) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec3 vWorld;
      varying vec2 vUv;
      varying float vWave;
      void main(){
        vec3 p = position;
        float w1 = sin(p.x*0.03 + uTime*0.7) * 1.2;
        float w2 = sin(p.y*0.045 - uTime*0.95) * 0.9;
        float w3 = sin((p.x+p.y)*0.02 + uTime*0.5) * 1.6;
        p.z += w1 + w2 + w3;
        vWave = w1 + w2 + w3;
        vUv = uv;
        vec4 wp = modelMatrix * vec4(p,1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform sampler2D uTex;
      uniform vec3 uDeep, uShallow, uMoonDir, uMoonCol;
      varying vec3 vWorld;
      varying vec2 vUv;
      varying float vWave;
      void main(){
        vec2 uv1 = vUv * 60.0 + vec2(uTime*0.006, uTime*0.004);
        vec2 uv2 = vUv * 31.0 - vec2(uTime*0.010, -uTime*0.007);
        vec3 n1 = texture2D(uTex, uv1).rgb;
        vec3 n2 = texture2D(uTex, uv2).rgb;
        float rip = (n1.r + n2.g) * 0.5;
        vec3 col = mix(uDeep, uShallow, 0.35 + rip*0.5 + vWave*0.02);
        vec3 viewDir = normalize(cameraPosition - vWorld);
        vec3 n = normalize(vec3((rip-0.35)*0.6, 1.0, (vWave*0.15)));
        float spec = pow(max(dot(reflect(-uMoonDir, n), viewDir), 0.0), 24.0);
        float glint = pow(max(dot(reflect(-uMoonDir, n), viewDir), 0.0), 120.0);
        col += uMoonCol * spec * 0.16 + uMoonCol * glint * 0.55;
        float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
        col = mix(col, vec3(0.03,0.06,0.10), fres*0.6);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sea = new THREE.Mesh(geo, mat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -14;
  sea.frustumCulled = false;
  sea.userData.update = (t) => { uniforms.uTime.value = t; };
  return sea;
}

export function createSeaScene() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a1622, 0.0022);
  const sea = createSea(6000);
  scene.add(sea);
  scene.userData.sea = sea;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3000, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        varying vec3 vP; uniform float uTime;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        void main(){
          vec3 d = normalize(vP); float h = clamp(d.y,0.0,1.0);
          vec3 top = vec3(0.01,0.02,0.06);
          vec3 mid = vec3(0.03,0.06,0.13);
          vec3 hor = vec3(0.10,0.12,0.20);
          vec3 col = mix(hor, mid, smoothstep(0.0,0.3,h));
          col = mix(col, top, smoothstep(0.25,0.9,h));
          vec3 uv = d*40.0; vec2 gid = floor(uv.xz);
          float r = hash(gid);
          if (r > 0.995 && d.y > 0.1) col += vec3(1.0,0.95,0.9)*0.9;
          vec3 moonDir = normalize(vec3(0.45,0.16,-0.88));
          float md = dot(d, moonDir);
          col += vec3(0.95,0.96,1.0)*smoothstep(0.9975,0.9992,md)*5.0;
          col += vec3(0.35,0.45,0.65)*pow(max(md,0.0), 26.0)*0.9;
          gl_FragColor = vec4(col,1.0);
        }`,
    })
  );
  scene.add(sky);
  // moon light
  const moon = new THREE.DirectionalLight(0xaecbff, 1.8);
  moon.position.set(160, 70, -320);
  scene.add(moon);
  scene.add(new THREE.HemisphereLight(0x3a5878, 0x08141c, 1.0));
  scene.userData.update = (dt, t) => {
    sea.userData.update(t);
    sky.material.uniforms.uTime.value = t;
  };
  return scene;
}

// Distant coastline strip (USA on the horizon)
export function createCoast(z = -700) {
  const g = new THREE.Group();
  const land = new THREE.Mesh(
    new THREE.PlaneGeometry(3000, 260),
    new THREE.MeshStandardMaterial({ color: 0x1a1611, roughness: 1 })
  );
  land.rotation.x = -Math.PI / 2;
  land.position.set(0, -13.5, z);
  g.add(land);
  // city light dots
  for (let i = 0; i < 130; i++) {
    const c = [0xffb060, 0xffd090, 0xff8040][Math.floor(Math.random() * 3)];
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.5 + Math.random() * 0.9, 4, 4), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.65 }));
    m.position.set((Math.random() - 0.5) * 2600, -12.8 + Math.random() * 1.5, z - Math.random() * 120);
    g.add(m);
  }
  // skyline silhouettes
  for (let i = 0; i < 30; i++) {
    const h = 6 + Math.random() * 30;
    const b = new THREE.Mesh(new THREE.BoxGeometry(8 + Math.random() * 16, h, 8), new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 1 }));
    b.position.set((Math.random() - 0.5) * 1400, -14 + h / 2, z - 30 - Math.random() * 80);
    g.add(b);
  }
  return g;
}
