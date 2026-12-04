// EPILOGUE — США. Desert dawn, a black SUV, a government contact. Ends with the season title card.
import * as THREE from 'three';
import { desertTex, hillsTexture, glowTex } from '../art/textures.js';
import { createCharacter, waveCharacter, setMoving } from '../art/character.js';
import { createPickup } from '../art/vehicles.js';
import { Effects } from '../art/effects.js';
import { CineCamera } from '../core/camera.js';
import { el, $, letterbox } from '../core/ui.js';
import { score, sfx, setAmbience, stopAmbience, onAudioReady } from '../core/audio.js';
import { clamp, lerp, rand } from '../core/utils.js';

export class UsaScene {
  constructor(game) {
    this.game = game;
    this.name = 'usa';
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 3000);
    this.cine = new CineCamera(this.camera);
    this.cine.look = new THREE.Vector3(0, 1.5, 0);
    this.cine.lookTarget = new THREE.Vector3(0, 1.5, 0);
    this.ui = el('div', 'scene-ui usa-ui');
    game.uiRoot.appendChild(this.ui);
    this.time = 0;
    this.phase = 'arrival';
    this.wantsPointerLock = false;
    this.allowUnlocked = true;
    this.pauseSub = 'Эпилог · США';
    this.exposure = 1.1;
    this.effects = new Effects(this.scene);
    this.build();
    this.unsubTaps = null;
  }

  build() {
    const s = this.scene;
    s.fog = new THREE.FogExp2(0x9a7a5c, 0.0042);
    // sky: dawn gradient
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(1400, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false,
        uniforms: { uTime: { value: 0 } },
        vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          varying vec3 vP; uniform float uTime;
          void main(){
            vec3 d = normalize(vP); float h = clamp(d.y,0.0,1.0);
            vec3 zen = vec3(0.24,0.34,0.55);
            vec3 mid = vec3(0.62,0.52,0.52);
            vec3 hor = vec3(1.0,0.62,0.34);
            vec3 col = mix(hor, mid, smoothstep(0.0,0.22,h));
            col = mix(col, zen, smoothstep(0.2,0.75,h));
            // sun
            vec3 sunDir = normalize(vec3(0.62,0.10,0.78));
            float sd = dot(d, sunDir);
            col += vec3(1.0,0.75,0.4)*pow(max(sd,0.0), 200.0)*2.2;
            col += vec3(0.9,0.4,0.15)*pow(max(sd,0.0), 8.0)*0.28;
            // thin clouds
            float cl = sin(d.x*18.0 + uTime*0.02)*sin(d.z*13.0 - uTime*0.01);
            col += vec3(0.4,0.3,0.25)*smoothstep(0.6,1.0,cl)*smoothstep(0.0,0.3,h)*0.2;
            gl_FragColor = vec4(col,1.0);
          }`,
      })
    );
    s.add(sky);
    this.sky = sky;
    // desert floor
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ map: desertTex(), roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    s.add(ground);
    // far mesa
    for (let i = 0; i < 7; i++) {
      const w = 120 + Math.random() * 320;
      const h = 40 + Math.random() * 80;
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.55, w * 0.7, h, 5 + Math.floor(Math.random() * 4)),
        new THREE.MeshStandardMaterial({ color: 0x8a5c3c, roughness: 1 }));
      mesa.position.set((Math.random() - 0.5) * 1600, h / 2 - 6, -420 - Math.random() * 600);
      mesa.rotation.y = Math.random() * 3;
      s.add(mesa);
    }
    // road
    const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 1200), new THREE.MeshStandardMaterial({ color: 0x2c2a28, roughness: 1 }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.02, 0);
    s.add(road);
    // dashed center line
    for (let i = -24; i < 30; i++) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 4), new THREE.MeshBasicMaterial({ color: 0xc8a24a }));
      d.rotation.x = -Math.PI / 2;
      d.position.set(0, 0.03, i * 8);
      s.add(d);
    }
    // cactus
    const cactusM = new THREE.MeshStandardMaterial({ color: 0x3a5a34, roughness: 0.9 });
    for (let i = 0; i < 26; i++) {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 3.2 + Math.random() * 2, 7), cactusM);
      trunk.position.y = 1.8;
      g.add(trunk);
      for (let a = 0; a < 2; a++) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.3, 6), cactusM);
        arm.position.set(a ? 0.55 : -0.55, 1.9 + Math.random(), 0);
        arm.rotation.z = a ? -0.5 : 0.5;
        g.add(arm);
      }
      g.position.set((Math.random() - 0.5) * 200, 0, -200 + Math.random() * 260 - 60);
      s.add(g);
    }
    // the black SUV, parked on the shoulder, engine ticking
    this.suv = createPickup(0x111214);
    this.suv.position.set(-3.1, 0, 0.6);
    this.suv.rotation.y = Math.PI * 0.12;
    s.add(this.suv);
    const headM = new THREE.SpotLight(0xfff0c8, 60, 40, 0.42, 0.5, 1.4);
    headM.position.set(-3.1, 0.9, 2.6);
    headM.target.position.set(-2.0, 0.2, 26);
    s.add(headM, headM.target);
    // characters: hero + gov agent (three-quarter, sun behind → warm rim)
    const hero = createCharacter('friend', { weaponStyle: 'm4' });
    hero.position.set(2.35, 0, 3.0);
    hero.rotation.y = Math.PI * 1.32;
    hero.userData.anim.idleAmp = 1.2;
    s.add(hero);
    this.hero = hero;
    const agent = createCharacter('swat', { weaponStyle: 'm4' });
    agent.position.set(0.95, 0, 2.25);
    agent.rotation.y = Math.PI * 0.62;
    s.add(agent);
    this.agent = agent;
    const agent2 = createCharacter('swat', { weaponStyle: 'm4' });
    agent2.position.set(0.15, 0, 3.25);
    agent2.rotation.y = Math.PI * 0.78;
    s.add(agent2);
    this.agent2 = agent2;
    // a case on the ground
    const caseM = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.26, 0.38), new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.5, metalness: 0.6 }));
    caseM.position.set(1.65, 0.13, 2.2);
    caseM.rotation.y = 0.4;
    s.add(caseM);
    // warm bounce so the faces aren't pure silhouettes
    const faceFill = new THREE.PointLight(0xffc490, 90, 18, 2);
    faceFill.position.set(-1.2, 1.9, 6.2);
    s.add(faceFill);
    const faceFill2 = new THREE.SpotLight(0xffd8b0, 45, 20, 0.9, 0.6, 1.6);
    faceFill2.position.set(-3.4, 3.0, 8.0);
    faceFill2.target.position.set(1.6, 1.2, 3.0);
    s.add(faceFill2, faceFill2.target);
    const rim2 = new THREE.SpotLight(0xffd0a0, 40, 16, 0.7, 0.6, 1.5);
    rim2.position.set(6, 3.4, 8);
    rim2.target.position.set(1.4, 1.1, 2.6);
    s.add(rim2, rim2.target);
    // sun light
    const sun = new THREE.DirectionalLight(0xffb070, 2.4);
    sun.position.set(120, 40, 160);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
    sun.shadow.bias = -0.0006;
    s.add(sun);
    s.add(new THREE.HemisphereLight(0xffd0a0, 0x6a4a30, 0.8));
    // dust motes glowing in the sun
    const N = 200;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = rand(-30, 30); pos[i * 3 + 1] = rand(0, 8); pos[i * 3 + 2] = rand(-30, 30); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.motes = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffe0a0, size: 0.05, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.add(this.motes);
    this.cine.pos.set(-1.5, 1.7, 8.6);
    this.cine.lookTarget.set(1.6, 1.3, 2.7);
    this.cine.posTarget.copy(this.cine.pos);
    this.cine.look.copy(this.cine.lookTarget);
  }

  enter() {
    this.game.renderer.toneMappingExposure = 1.05;
    onAudioReady(() => { score.startTheme('usa'); setAmbience('night'); });
    letterbox(this.ui, true);
    this.phaseT = 0;
    sfx.rotor(0);
    setTimeout(() => this.firstLine(), 1500);
  }
  sub(text, small = '', dur = 4200) {
    let el2 = $('.cine-sub', this.ui);
    if (!el2) {
      el2 = document.createElement('div');
      el2.className = 'cine-sub';
      this.ui.appendChild(el2);
    }
    el2.innerHTML = `<small>${small}</small><span>${text}</span>`;
    el2.classList.add('in');
    clearTimeout(this._st);
    if (dur) this._st = setTimeout(() => el2.classList.remove('in'), dur);
  }
  firstLine() {
    this.sub('Соединённые Штаты. Пустыня Сонора, рассвет.', 'ЭПИЛОГ · 06:12', 5200);
    setTimeout(() => {
      this.sub('Агент: «С возвращением домой, сержант. Или как вас теперь звать?»', 'ФБР · ПРОГРАММА «ТЕСТУДО»', 5200);
    }, 6600);
    setTimeout(() => {
      this.sub('«Мексика не отдаст вас. Картель — тоже. Считайте, что вы теперь наш.»', 'АГЕНТ ХОЛТ', 5400);
    }, 13800);
    setTimeout(() => this.showEndTitle(), 21000);
  }
  showEndTitle() {
    letterbox(this.ui, false);
    const end = el('div', 'end-screen');
    end.innerHTML = `
      <div class="end-inner">
        <div class="end-kicker">КОНЕЦ ПРОЛОГА</div>
        <div class="end-title">ЧЕРЕПАХА</div>
        <div class="end-sub">TESTUDO</div>
        <div class="end-lines">
          <div><b>Глава 1</b>Периметр</div>
          <div><b>Глава 2</b>Черепаха</div>
          <div><b>Глава 3</b>Отход</div>
          <div><b>Эпилог</b>США</div>
        </div>
        <div class="end-credit">Всё в игре сделано кодом: геометрия, анимации, звук, текстуры.</div>
        <button class="btn primary" id="end-restart">НАЧАТЬ ЗАНОВО</button>
      </div>`;
    this.ui.appendChild(end);
    requestAnimationFrame(() => end.classList.add('in'));
    $('#end-restart', end).onclick = () => {
      sfx.uiConfirm();
      this.game.scenes.street = undefined;
      this.game.scenes.testudo = undefined;
      this.game.scenes.heli = undefined;
      this.game.setScene('title');
    };
    score.startTheme('title');
  }

  update(dt) {
    this.time += dt;
    this.scene.userData = this.scene.userData || {};
    this.sky.material.uniforms.uTime.value = this.time;
    this.effects.update(dt);
    // hero idle
    this.hero.userData.anim.update(dt);
    this.agent.userData.anim.update(dt);
    this.agent2.userData.anim.update(dt);
    // slow push-in on the meeting
    const t = this.time;
    this.cine.posTarget.set(-1.5 + t * 0.03, 1.7 + Math.sin(t * 0.2) * 0.05, 8.6 - t * 0.02);
    this.cine.lookTarget.set(1.6, 1.3, 2.7);
    this.cine.pos.lerp(this.cine.posTarget, 1 - Math.exp(-1.5 * dt));
    this.cine.look.lerp(this.cine.lookTarget, 1 - Math.exp(-2 * dt));
    this.camera.position.copy(this.cine.pos);
    this.camera.lookAt(this.cine.look);
    this.motes.rotation.y += dt * 0.02;
    const g = this.game;
    if (g.lowFx && g.renderEnabled) g.renderer.render(this.scene, this.camera);
    const fx = g.fx;
    if (fx && g.renderEnabled && !g.lowFx) {
      fx.setScene(this.scene, this.camera);
      fx.u.uHeat.value = 0.5;
      fx.u.uGrain.value = 0.07;
      fx.u.uSat.value = 1.05;
      fx.u.uFade.value = 0;
      fx.render(dt);
    }
  }
  resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  exit() { this.ui.remove(); stopAmbience(0.5); }
}
