import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RustCrowdView } from './rust-crowd-view.js';

const moods = [
  { id: 1, label: '喜', title: '喜悅 · 黃光', description: '開心時散發黃色光芒。', color: '#ffdc55' },
  { id: 2, label: '怒', title: '憤怒 · 紅光', description: '生氣時散發紅光，身體鼓起。', color: '#ff7973' },
  { id: 3, label: '哀', title: '悲傷 · 藍光', description: '傷心時漸亮藍光，動作放慢。', color: '#83b7ff' },
];

export function mountEmotionShowcase(panel, { onInflate = () => {} } = {}) {
  let inflationPending = false;
  const style = document.createElement('style');
  style.textContent = `
    .emotionShowcaseButtons{grid-template-columns:repeat(3,1fr);margin:12px 0}
    .emotionShowcaseButtons button{border-color:var(--mood);color:var(--mood)}
    .emotionShowcaseButtons button[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--mood);background:#244051}
    #emotionShowcaseDialog{width:min(680px,94vw);max-height:92dvh;overflow:auto;padding:20px;border:1px solid #557584;border-radius:18px;background:#0b1b29;color:#e9f5ed}
    #emotionShowcaseDialog::backdrop{background:#020b13b8;backdrop-filter:blur(5px)}
    #emotionShowcaseDialog h2{margin:0;font-size:23px}
    #emotionShowcaseDialog .showcaseHeader{display:flex;align-items:center;justify-content:space-between;gap:16px}
    #emotionShowcaseStage{height:min(48dvh,390px);min-height:200px;border-radius:12px;overflow:hidden}
    #emotionShowcaseStage canvas{width:100%;height:100%;touch-action:none}
    #emotionShowcaseDescription{font-size:14px;line-height:1.7}
  `;
  document.head.append(style);
  const entry = document.createElement('div');
  entry.innerHTML = '<p class="hint">情緒展示</p>';
  panel.querySelector('#emotionStatus').before(entry);
  const dialog = document.createElement('dialog');
  dialog.id = 'emotionShowcaseDialog';
  dialog.setAttribute('aria-labelledby', 'emotionShowcaseTitle');
  dialog.innerHTML = `<div class="showcaseHeader"><h2 id="emotionShowcaseTitle">情緒展示</h2><button id="closeEmotionShowcase" type="button">關閉展示</button></div><div id="emotionShowcaseStage"></div><p id="emotionShowcaseDescription" role="status"></p><p class="hint">拖曳旋轉視角 · 滾輪縮放</p>`;
  document.body.append(dialog);
  const stage = dialog.querySelector('#emotionShowcaseStage');
  let renderer, scene, camera, crowd, controls, frameId, started = 0, active = 1, modelTime = 0, last = 0;
  const buttons = [];
  const data = new Float32Array(32);
  data[0] = 1; data[6] = 20; data[14] = 1; data[18] = 1; data[25] = 36;
  function buttonGroup(container, prefix) {
    const group = document.createElement('div');
    group.className = 'buttons emotionShowcaseButtons';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', '喜怒哀展示');
    for (const mood of moods) {
      const button = document.createElement('button');
      button.type = 'button'; button.id = prefix + mood.id;
      button.textContent = mood.label; button.dataset.mood = mood.id;
      button.style.setProperty('--mood', mood.color);
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', '展示' + mood.title);
      button.addEventListener('click', () => show(mood.id));
      group.append(button); buttons.push(button);
    }
    container.append(group);
  }
  buttonGroup(entry, 'showEmotion');
  buttonGroup(dialog, 'switchEmotion');
  function initialize() {
    scene = new T.Scene(); scene.background = new T.Color(0x0b1b29);
    scene.add(new T.HemisphereLight(0xe9ffff, 0x182330, 0.6));
    const light = new T.DirectionalLight(0xffffff, 0.7);
    light.position.set(-2, 3, -4); scene.add(light);
    camera = new T.PerspectiveCamera(40, 1, 0.01, 50);
    camera.position.set(1.1, 0.45, -2.5);
    renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.setAttribute('aria-label', '璃泡獸情緒模型');
    stage.append(renderer.domElement);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.04, 0); controls.enablePan = false;
    controls.minDistance = 1.1; controls.maxDistance = 5; controls.update();
    crowd = new RustCrowdView(scene, { details: 1 });
  }
  function resize() {
    if (!renderer || !dialog.open) return;
    const { width, height } = stage.getBoundingClientRect();
    renderer.setSize(width, height, false); camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  function frame(now) {
    if (!dialog.open) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    modelTime += dt * (active === 3 ? 0.5 : 1);
    data[2] = Math.sin(modelTime * 1.3) * 0.045;
    data[11] = active; data[12] = Math.min(1, (now - started) / 900);
    if (inflationPending && data[12] >= 0.08) {
      inflationPending = false;
      onInflate();
    }
    crowd.update(data, camera, modelTime, 1);
    controls.update(); renderer.render(scene, camera);
    frameId = requestAnimationFrame(frame);
  }
  function show(id) {
    active = id;
    inflationPending = id === 2;
    const mood = moods.find(m => m.id === id);
    dialog.dataset.mood = id;
    dialog.querySelector('h2').textContent = mood.title;
    dialog.querySelector('#emotionShowcaseDescription').textContent = mood.description;
    for (const button of buttons) button.setAttribute('aria-pressed', String(Number(button.dataset.mood) === id));
    started = performance.now();
    if (!dialog.open) {
      dialog.showModal();
      if (!renderer) initialize();
      resize(); last = performance.now(); frameId = requestAnimationFrame(frame);
    }
  }
  dialog.querySelector('#closeEmotionShowcase').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frameId);
    for (const button of buttons) button.setAttribute('aria-pressed', 'false');
  });
  new ResizeObserver(resize).observe(stage);
}
