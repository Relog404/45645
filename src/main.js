import { Game } from './game.js';

const game = new Game();
window.__game = game;
game.start().catch(e => {
  console.error(e);
  document.body.innerHTML = `<pre style="color:#f66;padding:24px;font:14px monospace;white-space:pre-wrap">${e.stack || e}</pre>`;
});

// --- Viewmodel sandbox for visual checks (?vmtest) ---
if (new URLSearchParams(location.search).has('vmtest')) {
  import('three').then(async (THREE) => {
    const { ViewModel, createViewModelScene } = await import('./art/viewmodel.js');
    const cam = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.01, 10);
    const scene = createViewModelScene(cam);
    scene.background = new THREE.Color(0x8d99a6);
    const grid = new THREE.GridHelper(4, 20, 0x222222, 0x555555);
    grid.position.set(0, -0.5, -1.5);
    scene.add(grid);
    const vm = new ViewModel(cam, scene);
    vm.light.visible = false;
    const renderer = window.__game.renderer;
    window.__vmtest = { cam, scene, vm, renderer, THREE };
    const qp2 = new URLSearchParams(location.search);
    const wantAds = qp2.has('ads');
    const loop = () => {
      vm.update(1 / 60, { ads: wantAds, sprint: false, speed: 0, grounded: true });
      renderer.render(scene, cam);
      requestAnimationFrame(loop);
    };
    loop();
  });
}
