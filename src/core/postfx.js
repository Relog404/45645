// Post FX: bloom + custom grade (vignette, grain, chromatic aberration, slow-mo desat/pulse, damage)
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass.js';

const CompositeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.62 },
    uGrain: { value: 0.045 },
    uAberration: { value: 0.0016 },
    uDamage: { value: 0 },
    uHeat: { value: 0 },
    uSat: { value: 1 },
    uContrast: { value: 1.06 },
    uLift: { value: new THREE.Color(0.02, 0.01, 0.03) },
    uTint: { value: new THREE.Color(1.0, 0.98, 1.0) },
    uFade: { value: 0 },
    uRes: { value: new THREE.Vector2(1280, 720) },
    uZoomBlur: { value: 0 },
    uSpeed: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uVignette, uGrain, uAberration, uDamage, uHeat, uSat, uContrast, uFade, uZoomBlur, uSpeed;
    uniform vec3 uLift, uTint;
    uniform vec2 uRes;
    varying vec2 vUv;
    float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    void main(){
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r2 = dot(c,c);
      // heat shimmer (mexico night)
      vec2 sh = vec2(0.0);
      if (uHeat > 0.001) {
        sh.x += sin(uv.y*120.0 + uTime*3.0)*0.0011*uHeat;
        sh.y += cos(uv.x*90.0 - uTime*2.2)*0.0009*uHeat;
      }
      // radial zoom blur for heli/speed
      vec2 zb = c * uZoomBlur * 0.06;
      vec3 col = vec3(0.0);
      float ca = uAberration * (1.0 + uDamage*2.5);
      vec2 off = normalize(c + 1e-6) * ca;
      if (uZoomBlur > 0.001) {
        float w = 0.0;
        for (int i=0;i<5;i++){
          float f = float(i)/4.0;
          vec3 sm = vec3(
            texture2D(tDiffuse, uv + sh - zb*f + off).r,
            texture2D(tDiffuse, uv + sh - zb*f).g,
            texture2D(tDiffuse, uv + sh - zb*f - off).b);
          col += sm * (1.0 - f*0.5);
          w += 1.0 - f*0.5;
        }
        col /= w;
      } else {
        col = vec3(
          texture2D(tDiffuse, uv + sh + off).r,
          texture2D(tDiffuse, uv + sh).g,
          texture2D(tDiffuse, uv + sh - off).b);
      }
      // grade
      col = (col - 0.5) * uContrast + 0.5;
      float l = dot(col, vec3(0.299,0.587,0.114));
      col = mix(vec3(l), col, uSat);
      col = col * uTint + uLift * (1.0 - l);
      // vignette
      float vig = smoothstep(0.85, 0.25, r2 * uVignette * 2.0);
      col *= mix(1.0, vig, 0.85);
      // damage red pulse
      col.r += uDamage * smoothstep(0.55, 0.0, r2) * 0.55;
      col.g *= 1.0 - uDamage*0.18;
      col.b *= 1.0 - uDamage*0.18;
      // speed streaks
      if (uSpeed > 0.001) {
        float st = sin((uv.y*18.0 + uTime*22.0)) * 0.5 + 0.5;
        col += uSpeed * st * smoothstep(0.55,0.0,abs(c.x)*1.4) * 0.10;
      }
      // grain
      float g = hash(uv*vec2(uRes.x,uRes.y)*0.5 + uTime*60.0) - 0.5;
      col += g * uGrain;
      // fade
      col *= (1.0 - uFade);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    const size = renderer.getSize(new THREE.Vector2());
    const pr = renderer.getPixelRatio();
    const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.36, 0.5, 1.35);
    this.composer.addPass(this.bloom);
    this.after = new AfterimagePass(0.55);
    this.after.enabled = false;
    this.composer.addPass(this.after);
    this.composite = new ShaderPass(CompositeShader);
    this.composite.renderToScreen = true;
    this.composer.addPass(this.composite);
    this.u = this.composite.uniforms;
    this.baseZoom = 0;
    this.overrides = null;
  }
  setSize(w, h) {
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
    this.u.uRes.value.set(w, h);
  }
  setScene(scene, camera) {
    this.renderPass.scene = scene;
    this.renderPass.camera = camera;
  }
  update(dt, t) {
    this.u.uTime.value = t;
    this.u.uZoomBlur.value = this.baseZoom;
  }
  render(dt) {
    this.composer.render(dt);
  }
}
