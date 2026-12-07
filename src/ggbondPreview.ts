import { KuroCatEngine } from './catEngine';
import { keyboardEventToVk } from './webKeyMap';
import { getKeyboardLayout, resolveKeyByVk } from './keyboardLayout';
import { petAudio } from './petAudio';

const canvas = document.querySelector<HTMLCanvasElement>('#pet')!;
const stage = document.querySelector<HTMLDivElement>('#stage')!;
const eatBubble = document.querySelector<HTMLDivElement>('#eat-bubble')!;
const eatBubbleText = document.querySelector<HTMLDivElement>('#eat-bubble-text')!;
const eatBubbleActions = document.querySelector<HTMLDivElement>('#eat-bubble-actions')!;
const btnEatYes = document.querySelector<HTMLButtonElement>('#btn-eat-yes')!;
const btnEatNo = document.querySelector<HTMLButtonElement>('#btn-eat-no')!;

const hungerTextEl = document.querySelector<HTMLSpanElement>('#hunger-text')!;
const hungerBarFillEl = document.querySelector<HTMLDivElement>('#hunger-bar-fill')!;
const hungerDownBtn = document.querySelector<HTMLButtonElement>('#hunger-down')!;
const volSliderEl = document.querySelector<HTMLInputElement>('#vol-slider')!;
const volValueEl = document.querySelector<HTMLSpanElement>('#vol-value')!;
const volDownBtn = document.querySelector<HTMLButtonElement>('#vol-down')!;
const volUpBtn = document.querySelector<HTMLButtonElement>('#vol-up')!;
const volMuteBtn = document.querySelector<HTMLButtonElement>('#vol-mute')!;

let engine = new KuroCatEngine(canvas, { embedded: true });
engine.setKeyboardConfig('65', 'viewer');
engine.showKeyBubbles = false;
engine.ggbond.canvasCrowdEnabled = true;
engine.start();

let timers: number[] = [];
let demoFrame = 0;
let throwAnimFrame = 0;
let virtual: number | null = null;
let eatBubbleTimer: number | null = null;
let pendingDemoFile = '';
const nativeNow = performance.now.bind(performance);

const HUNGER_KEY = 'friends-hunger';
const VOL_KEY = 'friends-volume';
const MUTED_KEY = 'friends-muted';

let hunger = (() => {
  const saved = Number(localStorage.getItem(HUNGER_KEY));
  return Number.isFinite(saved) && localStorage.getItem(HUNGER_KEY) !== null
    ? Math.max(0, Math.min(10, Math.round(saved)))
    : 6;
})();

let volume = (() => {
  const saved = Number(localStorage.getItem(VOL_KEY));
  return Number.isFinite(saved) && localStorage.getItem(VOL_KEY) !== null
    ? Math.max(0, Math.min(100, Math.round(saved)))
    : 80;
})();

let muted = localStorage.getItem(MUTED_KEY) === 'true';

function formatHungerBar(h: number): string {
  const clamped = Math.max(0, Math.min(10, Math.round(h)));
  return `饥饿 ${'▓'.repeat(clamped)}${'░'.repeat(10 - clamped)} ${clamped}/10`;
}

function syncHungerUI(): void {
  hungerTextEl.textContent = formatHungerBar(hunger);
  hungerTextEl.classList.toggle('low', hunger < 3);
  hungerBarFillEl.style.width = `${hunger * 10}%`;
  hungerBarFillEl.classList.toggle('low', hunger < 3);
  engine.ggbond.setHungry(hunger < 3);
  localStorage.setItem(HUNGER_KEY, String(hunger));
}

function syncVolumeUI(): void {
  volSliderEl.value = String(volume);
  volValueEl.textContent = `${volume}%`;
  volMuteBtn.classList.toggle('muted', muted);
  volMuteBtn.textContent = muted ? '已静音' : '静音';
  petAudio.setVolume(volume);
  petAudio.setMuted(muted);
  localStorage.setItem(VOL_KEY, String(volume));
  localStorage.setItem(MUTED_KEY, String(muted));
}

syncHungerUI();
syncVolumeUI();

function clearDemo() {
  timers.forEach(clearTimeout);
  timers = [];
  cancelAnimationFrame(demoFrame);
  cancelAnimationFrame(throwAnimFrame);
}

function hideEatBubble() {
  if (eatBubbleTimer !== null) {
    clearTimeout(eatBubbleTimer);
    eatBubbleTimer = null;
  }
  eatBubble.classList.add('hidden');
  eatBubbleActions.classList.add('hidden');
}

function showEatBubble(text: string, opts: { confirm?: boolean; autoHideMs?: number } = {}) {
  if (eatBubbleTimer !== null) {
    clearTimeout(eatBubbleTimer);
    eatBubbleTimer = null;
  }
  if (!text) {
    hideEatBubble();
    return;
  }
  eatBubbleText.textContent = text;
  eatBubbleActions.classList.toggle('hidden', !opts.confirm);
  eatBubble.classList.remove('hidden');
  if (opts.autoHideMs) {
    eatBubbleTimer = window.setTimeout(hideEatBubble, opts.autoHideMs);
  }
}

function bindHooks() {
  engine.ggbond.canvasCrowdEnabled = true;
  engine.ggbond.onEatBubble = (text) => {
    if (!text) hideEatBubble();
    else showEatBubble(text);
  };
}
bindHooks();

function confirmEatDemo(fileName: string) {
  if (engine.ggbond.isEatingActive) return;
  clearDemo();
  const short = fileName.length > 18 ? `${fileName.slice(0, 16)}…` : fileName;
  pendingDemoFile = short;
  engine.ggbond.startConfirmEat(short);
  showEatBubble(`这个「${short}」\n真的要让我一口吃掉吗？`, { confirm: true });
  document.querySelector('#state')!.textContent = '演示：确认吃掉文件（网页版不会真删）';
}

function runStageThrowArc(startDx: number, startDy: number, vx: number, vy: number): void {
  cancelAnimationFrame(throwAnimFrame);
  let px = startDx;
  let py = startDy;
  let curVx = vx;
  let curVy = vy;
  let prev = performance.now();
  const gravity = 2400;

  engine.ggbond.setAirborne(true, Math.max(-0.35, Math.min(0.35, curVx / 1600)));

  const step = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.004, (now - prev) / 1000));
    prev = now;
    curVy += gravity * dt;
    px += curVx * dt;
    py += curVy * dt;
    const maxOffsetX = Math.max(80, stage.clientWidth * 0.36);
    if (px < -maxOffsetX) {
      px = -maxOffsetX;
      curVx = Math.abs(curVx) * 0.5;
    } else if (px > maxOffsetX) {
      px = maxOffsetX;
      curVx = -Math.abs(curVx) * 0.5;
    }
    const tilt = Math.max(-0.35, Math.min(0.35, curVx / 1600));
    engine.ggbond.setStageThrowOffset(px, py, tilt);

    if (py >= 0 && curVy > 0) {
      engine.ggbond.setStageThrowOffset(0, 0, 0);
      engine.ggbond.setAirborne(false);
      engine.ggbond.triggerLandCry();
      document.querySelector('#state')!.textContent = '演示：上抛落地摔哭';
      return;
    }
    throwAnimFrame = requestAnimationFrame(step);
  };
  throwAnimFrame = requestAnimationFrame(step);
}

function reset() {
  clearDemo();
  hideEatBubble();
  engine.ggbond.cancelEat();
  engine.ggbond.setStageThrowOffset(0, 0, 0);
  engine.ggbond.setAirborne(false);
  engine.ggbond.setEdgePeek(false);
  engine.ggbond.setSleep(false);
  engine.setPrivacyMode(true);
  engine.setPrivacyMode(false);
  (engine as unknown as { lastMouseMoveAt: number }).lastMouseMoveAt = -1e6;
  document.querySelector('#state')!.textContent = '可以开始打字了';
}

const later = (fn: () => void, t: number) => {
  timers.push(window.setTimeout(fn, t));
};

function tap(vk: number, t: number) {
  later(() => engine.onKeyDown(vk, false), t);
  later(() => engine.onKeyUp(vk), t + 85);
}

for (const id of ['layout', 'orientation']) {
  document.querySelector('#' + id)!.addEventListener('change', () => {
    clearDemo();
    engine.setKeyboardConfig(
      (document.querySelector('#layout') as HTMLSelectElement).value as '65' | '108',
      (document.querySelector('#orientation') as HTMLSelectElement).value as 'cat' | 'viewer',
    );
    engine.ggbond.reset();
  });
}

hungerDownBtn.addEventListener('click', () => {
  hunger = Math.max(0, hunger - 1);
  syncHungerUI();
  if (hunger < 3) {
    showEatBubble('好饿呀…快喂我吃个文件吧！', { autoHideMs: 2600 });
  }
  document.querySelector('#state')!.textContent = `饱食度下降至 ${hunger}/10`;
});

volSliderEl.addEventListener('input', () => {
  volume = Math.max(0, Math.min(100, Number(volSliderEl.value)));
  syncVolumeUI();
});

volDownBtn.addEventListener('click', () => {
  volume = Math.max(0, volume - 5);
  syncVolumeUI();
});

volUpBtn.addEventListener('click', () => {
  volume = Math.min(100, volume + 5);
  syncVolumeUI();
});

volMuteBtn.addEventListener('click', () => {
  muted = !muted;
  syncVolumeUI();
});

document.querySelector('#keys')!.addEventListener('click', () => {
  reset();
  const keys = [65, 83, 68, 70, 74, 75, 76, 13, 81, 80, 90, 77, 32, 8];
  keys.forEach((vk, i) => tap(vk, 250 + i * 360));
  document.querySelector('#state')!.textContent = '演示：按键对应位置与回弹';
});

document.querySelector('#belly-laugh')!.addEventListener('click', () => {
  clearDemo();
  engine.ggbond.wakeUp();
  engine.ggbond.triggerBellyLaugh();
  document.querySelector('#state')!.textContent = '演示：双击肚子大笑';
});

document.querySelector('#head-crowd')!.addEventListener('click', () => {
  clearDemo();
  engine.ggbond.wakeUp();
  engine.ggbond.triggerHeadSequence();
  document.querySelector('#state')!.textContent = '演示：双击头三段摇人 → 6分身热舞';
});

document.querySelector('#throw-cry')!.addEventListener('click', () => {
  clearDemo();
  engine.ggbond.wakeUp();
  engine.ggbond.setEdgePeek(false);
  runStageThrowArc(0, -10, 40, -1150);
  document.querySelector('#state')!.textContent = '演示：上抛起飞 → 落地摔哭';
});

document.querySelector('#sleep-demo')!.addEventListener('click', () => {
  clearDemo();
  const nextSleep = !engine.ggbond.isSleeping;
  engine.ggbond.setSleep(nextSleep);
  document.querySelector('#state')!.textContent = nextSleep ? '演示：打盹睡觉 Zzz' : '已唤醒';
});

document.querySelector('#edge-peek')!.addEventListener('click', () => {
  clearDemo();
  const nextPeek = !engine.ggbond.isEdgePeek;
  engine.ggbond.setEdgePeek(nextPeek);
  document.querySelector('#state')!.textContent = nextPeek
    ? '演示：右贴边半头偷窥（点击画布可恢复）'
    : '已恢复居中';
});

function mouseDemo(both = false) {
  reset();
  const start = performance.now();
  function step(now: number) {
    const age = (now - start) / 1000;
    if (age > 9) return;
    engine.onGlobalMouseMove(0.5 + Math.sin(age * 1.9) * 0.46, 0.5 + Math.cos(age * 1.4) * 0.43);
    demoFrame = requestAnimationFrame(step);
  }
  demoFrame = requestAnimationFrame(step);
  for (let i = 0; i < 5; i++) {
    later(() => engine.onMouseDown(i % 2 ? 'right' : 'left'), 700 + i * 1450);
    later(() => engine.onMouseUp(i % 2 ? 'right' : 'left'), 880 + i * 1450);
  }
  if (both) {
    for (let i = 0; i < 22; i++) tap([65, 70, 75, 80, 32, 13][i % 6], 400 + i * 330);
  }
  document.querySelector('#state')!.textContent = both
    ? '演示：握鼠与打字同时进行'
    : '演示：移动、左键、右键与身体联动';
}

document.querySelector('#mouse')!.addEventListener('click', () => mouseDemo());
document.querySelector('#both')!.addEventListener('click', () => mouseDemo(true));
document.querySelector('#combo')!.addEventListener('click', () => {
  reset();
  for (let i = 0; i < 100; i++) tap([65, 75, 83, 76, 68, 74][i % 6], i * 105);
  document.querySelector('#state')!.textContent = '演示：×10 → ×30 → ×60 → ×100';
});
document.querySelector('#privacy')!.addEventListener('click', () => {
  clearDemo();
  engine.setPrivacyMode(!engine.privacyMode);
});
document.querySelector('#reset')!.addEventListener('click', reset);

document.querySelector('#eat-demo')!.addEventListener('click', () => {
  confirmEatDemo('期末论文_最终版_v9.docx');
});

btnEatYes.addEventListener('click', () => {
  eatBubbleActions.classList.add('hidden');
  hunger = Math.min(10, hunger + 1);
  syncHungerUI();
  const isStuffed = hunger >= 10;
  document.querySelector('#state')!.textContent = isStuffed
    ? '演示：饱食度 10/10 吃撑啦！'
    : '演示：张嘴吞下 → 吧唧咀嚼 → 哇哈哈大笑 → 旋转飞回';
  engine.ggbond.startSwallow(pendingDemoFile || 'demo.txt', () => {
    if (isStuffed) {
      engine.ggbond.triggerStuffed();
    } else {
      engine.ggbond.startChew();
    }
  });
});

btnEatNo.addEventListener('click', () => {
  engine.ggbond.cancelEat();
  showEatBubble('哼，那我就不吃了～', { autoHideMs: 1500 });
  document.querySelector('#state')!.textContent = '已取消吃文件';
});

stage.addEventListener('dragover', (e) => {
  e.preventDefault();
  stage.classList.add('drag-over');
});
stage.addEventListener('dragleave', () => {
  stage.classList.remove('drag-over');
});
stage.addEventListener('drop', (e) => {
  e.preventDefault();
  stage.classList.remove('drag-over');
  const file = e.dataTransfer?.files?.[0];
  if (file) confirmEatDemo(file.name);
});

const held = new Set<number>();
window.addEventListener('keydown', (e) => {
  if (['SELECT', 'INPUT', 'BUTTON'].includes((e.target as HTMLElement).tagName)) return;
  const vk = keyboardEventToVk(e);
  if (vk !== null) {
    held.add(vk);
    engine.onKeyDown(vk, e.repeat);
  }
  if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => {
  const vk = keyboardEventToVk(e);
  if (vk !== null) {
    held.delete(vk);
    engine.onKeyUp(vk);
  }
});
window.addEventListener('blur', () => {
  held.forEach((vk) => engine.onKeyUp(vk));
  held.clear();
});

canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  engine.onGlobalMouseMove((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
});

// Direct canvas drag-and-throw & right-edge peek inside .stage
let stageDragPending = false;
let stageDragging = false;
let stageStartX = 0;
let stageStartY = 0;
let stageLastX = 0;
let stageLastY = 0;
let stageLastTime = 0;
let stageVx = 0;
let stageVy = 0;

canvas.addEventListener('mousedown', (e) => {
  engine.onMouseDown(e.button === 2 ? 'right' : 'left');
  if (e.button !== 0) return;

  stageDragPending = true;
  stageDragging = false;
  stageStartX = e.clientX;
  stageStartY = e.clientY;
  stageLastX = e.clientX;
  stageLastY = e.clientY;
  stageLastTime = performance.now();
  stageVx = 0;
  stageVy = 0;
});

window.addEventListener('mousemove', (e) => {
  if (!stageDragPending) return;
  const dx = e.clientX - stageStartX;
  const dy = e.clientY - stageStartY;
  if (!stageDragging && Math.hypot(dx, dy) > 5) {
    clearDemo();
    stageDragging = true;
    engine.ggbond.setEdgePeek(false);
    engine.ggbond.setAirborne(true, 0);
  }
  if (stageDragging) {
    const now = performance.now();
    const dt = Math.max(8, now - stageLastTime) / 1000;
    const instVx = (e.clientX - stageLastX) / dt;
    const instVy = (e.clientY - stageLastY) / dt;
    stageVx = stageVx * 0.4 + instVx * 0.6;
    stageVy = stageVy * 0.4 + instVy * 0.6;
    stageLastX = e.clientX;
    stageLastY = e.clientY;
    stageLastTime = now;

    const tilt = Math.max(-0.35, Math.min(0.35, stageVx / 1600));
    engine.ggbond.setAirborne(true, tilt);
    engine.ggbond.setStageThrowOffset(dx, dy, tilt);
  }
});

window.addEventListener('mouseup', (e) => {
  engine.onMouseUp(e.button === 2 ? 'right' : 'left');
  if (!stageDragPending || e.button !== 0) return;
  stageDragPending = false;

  if (!stageDragging) {
    if (engine.ggbond.isEdgePeek) {
      engine.ggbond.setEdgePeek(false);
      document.querySelector('#state')!.textContent = '已从右贴边恢复';
    }
    return;
  }

  stageDragging = false;
  const dx = e.clientX - stageStartX;
  const dy = e.clientY - stageStartY;
  const stageRect = stage.getBoundingClientRect();

  if (e.clientX >= stageRect.right - 40) {
    engine.ggbond.setStageThrowOffset(0, 0, 0);
    engine.ggbond.setAirborne(false);
    engine.ggbond.setEdgePeek(true);
    document.querySelector('#state')!.textContent = '右贴边偷窥中（点击画布恢复）';
  } else if (stageVy < -250) {
    runStageThrowArc(dx, dy, stageVx, stageVy);
  } else {
    engine.ggbond.setStageThrowOffset(0, 0, 0);
    engine.ggbond.setAirborne(false);
  }
});

canvas.addEventListener('dblclick', (e) => {
  if (engine.ggbond.isEdgePeek) return;
  const zone = engine.hitZone(e.clientX, e.clientY);
  if (zone === 'belly') {
    clearDemo();
    engine.ggbond.triggerBellyLaugh();
    document.querySelector('#state')!.textContent = '双击肚子：哈哈哈别挠痒痒！';
  } else if (zone === 'head') {
    clearDemo();
    engine.ggbond.triggerHeadSequence();
    document.querySelector('#state')!.textContent = '双击头：三段摇人 → 6分身热舞！';
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', () => engine.onMouseWheel());

document.querySelector('#gaze')!.addEventListener('change', (e) => {
  engine.ggbond.gaze.enabled = (e.target as HTMLInputElement).checked;
  localStorage.setItem('friends-gaze', String(engine.ggbond.gaze.enabled));
});
engine.ggbond.gaze.enabled = localStorage.getItem('friends-gaze') !== 'false';
(document.querySelector('#gaze') as HTMLInputElement).checked = engine.ggbond.gaze.enabled;

const ggQA = {
  engine: () => engine,
  ready: () => engine.ggbond.ready,
  async reset(layout = '65', orientation = 'viewer') {
    clearDemo();
    hideEatBubble();
    engine.stop();
    virtual = 10000;
    Object.defineProperty(performance, 'now', { configurable: true, value: () => virtual ?? nativeNow() });
    engine = new KuroCatEngine(canvas, { embedded: true });
    bindHooks();
    engine.showKeyBubbles = false;
    engine.setKeyboardConfig(layout as '65' | '108', orientation as 'cat' | 'viewer');
    await Promise.all(Array.from(document.images).map((i) => i.decode().catch(() => {})));
    while (!engine.ggbond.ready) await new Promise((r) => setTimeout(r, 10));
    ggQA.step(600);
    return ggQA.snapshot();
  },
  step(ms: number) {
    const n = Math.max(1, Math.ceil(ms / 8));
    for (let i = 0; i < n; i++) {
      virtual = (virtual ?? nativeNow()) + ms / n;
      (engine as unknown as { update: (dt: number, now: number) => void }).update(Math.max(0.001, ms / n / 1000), virtual);
    }
    (engine as unknown as { render: () => void }).render();
    return ggQA.snapshot();
  },
  key(vk: number, down = true, repeat = false) {
    down ? engine.onKeyDown(vk, repeat) : engine.onKeyUp(vk);
  },
  mouse(x: number, y: number) {
    engine.onGlobalMouseMove(x, y);
  },
  button(which: string, down: boolean) {
    down ? engine.onMouseDown(which) : engine.onMouseUp(which);
  },
  gaze(active: boolean) {
    engine.ggbond.gaze.enabled = active;
  },
  privacy(active: boolean) {
    engine.setPrivacyMode(active);
  },
  snapshot() {
    return engine.ggbond.snapshot();
  },
  keyPoint(vk: number) {
    const spec = resolveKeyByVk(vk, engine.keyboardLayout);
    return spec ? (engine as unknown as { getKeyWorldCenter: (s: unknown) => unknown }).getKeyWorldCenter(spec) : null;
  },
  keys() {
    return getKeyboardLayout(engine.keyboardLayout).keys.map((k) => ({
      id: k.id,
      vk: k.vkCodes[0],
      point: (engine as unknown as { getKeyWorldCenter: (s: unknown) => unknown }).getKeyWorldCenter(k),
    }));
  },
  png() {
    return canvas.toDataURL('image/png');
  },
  resume() {
    virtual = null;
    Object.defineProperty(performance, 'now', { configurable: true, value: nativeNow });
    engine.start();
  },
};
(window as unknown as { ggQA: typeof ggQA }).ggQA = ggQA;
