import './style.css';
import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { KuroCatEngine, type KeyboardOrientation } from './catEngine';
import type { KeyboardLayoutId } from './keyboardLayout';
import { petAudio } from './petAudio';

interface AppSettings {
  x: number | null;
  y: number | null;
  scale: number;
  alwaysOnTop: boolean;
  clickThroughLocked: boolean;
  showKeyBubbles: boolean;
  gazeEnabled: boolean;
  autostart: boolean;
  keyboardLayout: KeyboardLayoutId;
  keyboardOrientation: KeyboardOrientation;
  privacyPasswordGuard: boolean;
  volume: number;
  muted: boolean;
  hunger: number;
  hungerStamp: number;
  fullscreenAutoHide: boolean;
  hourlyChime: boolean;
  restReminderMinutes: number;
}

type InputEvent =
  | { kind: 'keyDown'; vk: number; scan: number; repeat: boolean }
  | { kind: 'keyUp'; vk: number; scan: number }
  | { kind: 'mouseDown'; button: string }
  | { kind: 'mouseUp'; button: string }
  | { kind: 'mouseWheel'; delta: number }
  | { kind: 'mouseMove'; x: number; y: number; nx: number; ny: number }
  | { kind: 'privacyTyping' };

interface WindowCursorInfo {
  relX: number;
  relY: number;
  insideWindow: boolean;
  overCat: boolean;
  altOverride?: boolean;
}

type PetPhysicsPayload = string | { kind?: string; state?: string };

let toastAutoHideTimer: number | null = null;
let eatAutoHideTimer: number | null = null;
let sliderDragging = false;
let volSliderDragging = false;
let altOverride = false;
let lastKnownLockState: boolean | null = null;
let pendingEatPath: string | null = null;

let lastActivityAt = performance.now();
let lastRestNoticeAt = Date.now();
let lastChimeHour = -1;

let settings: AppSettings = {
  x: null,
  y: null,
  scale: 1,
  alwaysOnTop: true,
  clickThroughLocked: false,
  showKeyBubbles: true,
  gazeEnabled: true,
  autostart: false,
  keyboardLayout: '65',
  keyboardOrientation: 'viewer',
  privacyPasswordGuard: true,
  volume: 80,
  muted: false,
  hunger: 6,
  hungerStamp: Date.now(),
  fullscreenAutoHide: true,
  hourlyChime: true,
  restReminderMinutes: 45,
};

const canvas = document.getElementById('pet-canvas') as HTMLCanvasElement;
const menuEl = document.getElementById('context-menu') as HTMLDivElement;
const scaleSliderEl = document.getElementById('scale-slider') as HTMLInputElement;
const scaleValueEl = document.getElementById('scale-value') as HTMLButtonElement;
const statusToastEl = document.getElementById('status-toast') as HTMLDivElement;
const statusToastTextEl = document.getElementById('status-toast-text') as HTMLSpanElement;
const btnToastCloseEl = document.getElementById('btn-toast-close') as HTMLButtonElement;

const hungerTextEl = document.getElementById('hunger-text') as HTMLDivElement | null;
const hungerBarFillEl = document.getElementById('hunger-bar-fill') as HTMLDivElement | null;
const volSliderEl = document.getElementById('vol-slider') as HTMLInputElement | null;
const volValueEl = document.getElementById('vol-value') as HTMLSpanElement | null;
const volDownEl = document.getElementById('vol-down') as HTMLButtonElement | null;
const volUpEl = document.getElementById('vol-up') as HTMLButtonElement | null;
const volMuteEl = document.getElementById('vol-mute') as HTMLButtonElement | null;

const eatBubbleEl = document.getElementById('eat-bubble') as HTMLDivElement;
const eatBubbleTextEl = document.getElementById('eat-bubble-text') as HTMLDivElement;
const eatBubbleActionsEl = document.getElementById('eat-bubble-actions') as HTMLDivElement;
const btnEatYesEl = document.getElementById('btn-eat-yes') as HTMLButtonElement;
const btnEatNoEl = document.getElementById('btn-eat-no') as HTMLButtonElement;

const engine = new KuroCatEngine(canvas);

async function safeInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T | undefined> {
  try {
    return await invoke<T>(cmd, args);
  } catch {
    return undefined;
  }
}

async function safeListen<T>(
  event: string,
  handler: (ev: { payload: T }) => void,
): Promise<UnlistenFn | undefined> {
  try {
    return await listen<T>(event, handler);
  } catch {
    return undefined;
  }
}

function noteActivity(): void {
  lastActivityAt = performance.now();
  if (engine.ggbond.isSleeping) {
    engine.ggbond.wakeUp();
  }
}

function formatHungerBar(hunger: number): string {
  const h = Math.max(0, Math.min(10, Math.round(hunger)));
  return `饥饿 ${'▓'.repeat(h)}${'░'.repeat(10 - h)} ${h}/10`;
}

function shortName(path: string): string {
  const cleaned = path.replace(/[\\/]+$/, '');
  const parts = cleaned.split(/[\\/]/);
  const name = parts[parts.length - 1] || path;
  return name.length > 18 ? `${name.slice(0, 16)}…` : name;
}

function hideEatBubble(): void {
  if (eatAutoHideTimer !== null) {
    window.clearTimeout(eatAutoHideTimer);
    eatAutoHideTimer = null;
  }
  eatBubbleEl.classList.add('hidden');
  eatBubbleActionsEl.classList.add('hidden');
  pendingEatPath = null;
  if (menuEl.classList.contains('hidden')) {
    void safeInvoke('set_menu_open', { open: false });
  }
}

function showEatBubble(text: string, options: { confirm?: boolean; autoHideMs?: number } = {}): void {
  if (eatAutoHideTimer !== null) {
    window.clearTimeout(eatAutoHideTimer);
    eatAutoHideTimer = null;
  }
  if (!text) {
    hideEatBubble();
    return;
  }
  eatBubbleTextEl.textContent = text;
  eatBubbleActionsEl.classList.toggle('hidden', !options.confirm);
  eatBubbleEl.classList.remove('hidden');
  if (options.confirm) {
    void safeInvoke('set_menu_open', { open: true });
  }
  if (options.autoHideMs && options.autoHideMs > 0) {
    eatAutoHideTimer = window.setTimeout(() => hideEatBubble(), options.autoHideMs);
  }
}

function confirmEatPath(path: string): void {
  if (engine.ggbond.isEatingActive) return;
  noteActivity();
  pendingEatPath = path;
  const label = shortName(path);
  engine.ggbond.startConfirmEat(label);
  showEatBubble(`这个「${label}」\n真的要让我一口吃掉吗？`, { confirm: true });
}

async function pickAndConfirmFile(): Promise<void> {
  const picked = await safeInvoke<string | null>('pick_file_to_eat');
  if (picked) {
    confirmEatPath(picked);
  }
}

engine.ggbond.onEatBubble = (text) => {
  if (!text) hideEatBubble();
  else showEatBubble(text, { confirm: false });
};

engine.ggbond.onSpawnCrowd = () => {
  void safeInvoke('spawn_crowd_clones');
};

function updateScaleSliderVisual(scaleVal: number): void {
  const pctNum = Math.round(Math.max(20, Math.min(150, scaleVal * 100)));
  if (scaleSliderEl) {
    scaleSliderEl.value = String(pctNum);
    const fillPct = ((pctNum - 20) / (150 - 20)) * 100;
    scaleSliderEl.style.setProperty('--pct', `${fillPct.toFixed(1)}%`);
  }
  if (scaleValueEl) {
    scaleValueEl.textContent = `${pctNum}%`;
  }
}

function updateVolumeUI(volume: number, muted: boolean): void {
  const pct = Math.max(0, Math.min(100, Math.round(volume)));
  if (volSliderEl && !volSliderDragging) {
    volSliderEl.value = String(pct);
    volSliderEl.style.setProperty('--pct', `${pct}%`);
  }
  if (volValueEl) {
    volValueEl.textContent = `${pct}%`;
  }
  if (volMuteEl) {
    volMuteEl.textContent = muted || pct === 0 ? '🔇' : '🔊';
    volMuteEl.classList.toggle('muted', muted);
  }
  petAudio.setVolume(pct);
  petAudio.setMuted(muted);
}

function updateHungerUI(hunger: number): void {
  const h = Math.max(0, Math.min(10, Math.round(hunger)));
  if (hungerTextEl) {
    hungerTextEl.textContent = formatHungerBar(h);
    hungerTextEl.classList.toggle('low', h < 3);
  }
  if (hungerBarFillEl) {
    hungerBarFillEl.style.width = `${h * 10}%`;
    hungerBarFillEl.classList.toggle('low', h < 3);
  }
  engine.ggbond.setHungry(h < 3);
}

function syncMenuUI(): void {
  const setCheck = (id: string, on: boolean) => {
    const el = document.getElementById(id);
    if (el) el.textContent = on ? '✓' : '';
  };
  setCheck('chk-privacy', settings.privacyPasswordGuard !== false);
  setCheck('chk-bubbles', settings.showKeyBubbles);
  setCheck('chk-gaze', settings.gazeEnabled !== false);
  setCheck('chk-lock', settings.clickThroughLocked);
  setCheck('chk-top', settings.alwaysOnTop);
  setCheck('chk-autostart', settings.autostart);
  setCheck('chk-fullscreen-hide', settings.fullscreenAutoHide !== false);
  setCheck('chk-hourly-chime', settings.hourlyChime !== false);

  updateHungerUI(settings.hunger ?? 6);
  updateVolumeUI(settings.volume ?? 80, Boolean(settings.muted));

  if (!sliderDragging) {
    updateScaleSliderVisual(settings.scale);
  }

  const kbLayout: KeyboardLayoutId = settings.keyboardLayout === '108' ? '108' : '65';
  const kbOrient: KeyboardOrientation = settings.keyboardOrientation === 'viewer' ? 'viewer' : 'cat';
  document.querySelectorAll<HTMLButtonElement>('[data-kblayout]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.kblayout === kbLayout);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-kborient]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.kborient === kbOrient);
  });

  const restVal = String(settings.restReminderMinutes ?? 45);
  document.querySelectorAll<HTMLButtonElement>('[data-rest]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.rest === restVal);
  });

  engine.showKeyBubbles = settings.showKeyBubbles;
  engine.ggbond.gaze.enabled = settings.gazeEnabled !== false;
  engine.setKeyboardConfig(kbLayout, kbOrient);
  if (!sliderDragging) {
    engine.setRenderScale(settings.scale);
  }
}

function closeContextMenu(): void {
  if (!menuEl.classList.contains('hidden')) {
    menuEl.classList.add('hidden');
    if (eatBubbleActionsEl.classList.contains('hidden')) {
      void safeInvoke('set_menu_open', { open: false });
    }
  }
}

function openContextMenu(clientX: number, clientY: number): void {
  syncMenuUI();
  menuEl.classList.remove('hidden');
  void safeInvoke('set_menu_open', { open: true });

  const rect = menuEl.getBoundingClientRect();
  const maxX = Math.max(8, window.innerWidth - rect.width - 8);
  const maxY = Math.max(8, window.innerHeight - rect.height - 8);
  menuEl.style.left = `${Math.max(8, Math.min(clientX, maxX))}px`;
  menuEl.style.top = `${Math.max(8, Math.min(clientY, maxY))}px`;
}

async function applySettingsPatch(patch: Partial<AppSettings>): Promise<void> {
  settings = { ...settings, ...patch };
  syncMenuUI();
  const updated = await safeInvoke<AppSettings>('update_settings', { patch: settings });
  if (updated) {
    settings = updated;
    syncMenuUI();
  }
}

async function createDesktopShortcut(): Promise<void> {
  const hint = document.getElementById('shortcut-hint');
  const res = await safeInvoke<string>('create_desktop_shortcut');
  if (res !== undefined && hint) {
    hint.textContent = '✓ 已创建';
    hint.classList.add('copied');
    setTimeout(() => {
      hint.textContent = '练威均桌宠';
      hint.classList.remove('copied');
    }, 1800);
  }
}

function hideStatusToast(): void {
  if (toastAutoHideTimer !== null) {
    window.clearTimeout(toastAutoHideTimer);
    toastAutoHideTimer = null;
  }
  statusToastEl.classList.add('hidden');
}

function showStatusToast(text: string, autoHideMs = 2600): void {
  if (toastAutoHideTimer !== null) {
    window.clearTimeout(toastAutoHideTimer);
    toastAutoHideTimer = null;
  }
  statusToastTextEl.textContent = text;
  statusToastEl.classList.remove('hidden');
  toastAutoHideTimer = window.setTimeout(() => hideStatusToast(), autoHideMs);
}

function startTimers(): void {
  // 10-minute hunger decay
  window.setInterval(() => {
    const cur = settings.hunger ?? 6;
    const next = Math.max(0, cur - 1);
    void applySettingsPatch({ hunger: next, hungerStamp: Date.now() });
    if (next < 3) {
      engine.ggbond.setHungry(true);
      showEatBubble('肚子咕咕叫了…快喂我吃个废文件吧！', { autoHideMs: 4200 });
    }
  }, 10 * 60 * 1000);

  // Hourly :00 chime & rest reminder check every 30s
  window.setInterval(() => {
    const now = new Date();
    if (settings.hourlyChime !== false && now.getMinutes() === 0 && lastChimeHour !== now.getHours()) {
      lastChimeHour = now.getHours();
      showEatBubble(`整点报时：现在是 ${now.getHours()}:00 啦，喝口水吧！`, { autoHideMs: 5000 });
    }

    const restMins = settings.restReminderMinutes ?? 0;
    if (restMins > 0 && Date.now() - lastRestNoticeAt >= restMins * 60 * 1000) {
      lastRestNoticeAt = Date.now();
      showEatBubble(`已经连续专注 ${restMins} 分钟啦，起来伸个懒腰吧！`, { autoHideMs: 6000 });
    }
  }, 30 * 1000);

  // 3-minute idle sleep check every 10s
  window.setInterval(() => {
    if (
      performance.now() - lastActivityAt >= 3 * 60 * 1000 &&
      !engine.ggbond.isSleeping &&
      !engine.ggbond.isAirborne &&
      !engine.ggbond.isEatingActive
    ) {
      engine.ggbond.setSleep(true);
    }
  }, 10 * 1000);
}

async function bootstrap(): Promise<void> {
  engine.start();

  if (/Mac/i.test(navigator.platform) || /Macintosh/i.test(navigator.userAgent)) {
    const shortcutBtn = document.getElementById('btn-desktop-shortcut');
    if (shortcutBtn) shortcutBtn.style.display = 'none';
  }

  const loaded = await safeInvoke<AppSettings>('get_settings');
  if (loaded) {
    settings = { ...settings, ...loaded };
    lastKnownLockState = settings.clickThroughLocked;
  }
  syncMenuUI();
  startTimers();

  btnToastCloseEl.addEventListener('click', (e) => {
    e.stopPropagation();
    hideStatusToast();
  });

  btnEatYesEl.addEventListener('click', (e) => {
    e.stopPropagation();
    noteActivity();
    const targetPath = pendingEatPath;
    if (!targetPath) return;
    const label = shortName(targetPath);
    eatBubbleActionsEl.classList.add('hidden');
    void safeInvoke('set_menu_open', { open: false });
    engine.ggbond.startSwallow(label, async () => {
      try {
        await invoke('move_to_recycle_bin', { path: targetPath });
        const nextHunger = Math.min(10, (settings.hunger ?? 6) + 1);
        await applySettingsPatch({ hunger: nextHunger, hungerStamp: Date.now() });
        if (nextHunger >= 10) {
          engine.ggbond.triggerStuffed();
        } else {
          engine.ggbond.startChew();
        }
      } catch {
        engine.ggbond.failEat();
        showEatBubble('咬不动它…\n可能没有权限哦。', { autoHideMs: 2600 });
      }
    });
  });

  btnEatNoEl.addEventListener('click', (e) => {
    e.stopPropagation();
    noteActivity();
    engine.ggbond.cancelEat();
    pendingEatPath = null;
    void safeInvoke('set_menu_open', { open: false });
    showEatBubble('哼，那我就不吃了～', { autoHideMs: 1500 });
  });

  try {
    await getCurrentWindow().onDragDropEvent((event) => {
      if (event.payload.type === 'drop' && event.payload.paths.length > 0) {
        confirmEatPath(event.payload.paths[0]);
      }
    });
  } catch {
    // Ignored outside Tauri runtime
  }

  if (volSliderEl) {
    volSliderEl.addEventListener('pointerdown', () => {
      volSliderDragging = true;
    });
    volSliderEl.addEventListener('input', () => {
      volSliderDragging = true;
      const nextVol = Math.max(0, Math.min(100, Number(volSliderEl.value)));
      volSliderEl.style.setProperty('--pct', `${nextVol}%`);
      updateVolumeUI(nextVol, settings.muted);
    });
    const commitVol = () => {
      volSliderDragging = false;
      const nextVol = Math.max(0, Math.min(100, Number(volSliderEl.value)));
      void applySettingsPatch({ volume: nextVol });
    };
    volSliderEl.addEventListener('change', commitVol);
    volSliderEl.addEventListener('pointerup', () => {
      volSliderDragging = false;
    });
  }

  volDownEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextVol = Math.max(0, (settings.volume ?? 80) - 5);
    void applySettingsPatch({ volume: nextVol });
  });

  volUpEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextVol = Math.min(100, (settings.volume ?? 80) + 5);
    void applySettingsPatch({ volume: nextVol });
  });

  volMuteEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    void applySettingsPatch({ muted: !settings.muted });
  });

  if (scaleSliderEl) {
    scaleSliderEl.addEventListener('pointerdown', () => {
      sliderDragging = true;
    });
    scaleSliderEl.addEventListener('input', () => {
      sliderDragging = true;
      const nextScale = Math.max(0.2, Math.min(1.5, Number(scaleSliderEl.value) / 100));
      updateScaleSliderVisual(nextScale);
      engine.setRenderScale(nextScale);
    });
    const commitSliderScale = () => {
      sliderDragging = false;
      const nextScale = Math.max(0.2, Math.min(1.5, Number(scaleSliderEl.value) / 100));
      void applySettingsPatch({ scale: nextScale });
    };
    scaleSliderEl.addEventListener('change', commitSliderScale);
    scaleSliderEl.addEventListener('pointerup', () => {
      sliderDragging = false;
    });
  }

  if (scaleValueEl) {
    scaleValueEl.addEventListener('click', (e) => {
      e.stopPropagation();
      sliderDragging = false;
      updateScaleSliderVisual(1.0);
      void applySettingsPatch({ scale: 1.0 });
    });
  }

  await safeListen<AppSettings>('kuro-settings', (ev) => {
    const prevLock = lastKnownLockState;
    settings = { ...settings, ...ev.payload };
    lastKnownLockState = settings.clickThroughLocked;
    syncMenuUI();
    if (prevLock !== null && prevLock !== settings.clickThroughLocked) {
      if (settings.clickThroughLocked) {
        showStatusToast('🔒 已锁定穿透（按住 Alt 点击或托盘解锁）', 4200);
      } else {
        showStatusToast('🔓 已解除穿透，可直接拖动或右键', 2200);
      }
    }
  });

  await safeListen('pet-feed-file', () => {
    void pickAndConfirmFile();
  });

  await safeListen<PetPhysicsPayload>('pet-physics', (ev) => {
    const kind =
      typeof ev.payload === 'string' ? ev.payload : (ev.payload?.kind ?? ev.payload?.state ?? '');
    switch (kind) {
      case 'falling':
        engine.ggbond.setAirborne(true);
        break;
      case 'landed-cry':
        engine.ggbond.setAirborne(false);
        engine.ggbond.triggerLandCry();
        break;
      case 'edge-right':
        engine.ggbond.setAirborne(false);
        engine.ggbond.setEdgePeek(true);
        break;
      case 'edge-restore':
        engine.ggbond.setEdgePeek(false);
        break;
    }
  });

  await safeListen<InputEvent>('kuro-input', (ev) => {
    const p = ev.payload;
    noteActivity();
    switch (p.kind) {
      case 'keyDown':
        engine.onKeyDown(p.vk, p.repeat);
        break;
      case 'keyUp':
        engine.onKeyUp(p.vk);
        break;
      case 'mouseMove':
        engine.onGlobalMouseMove(p.nx, p.ny);
        break;
      case 'mouseDown':
        engine.onMouseDown(p.button);
        break;
      case 'mouseUp':
        engine.onMouseUp(p.button);
        break;
      case 'mouseWheel':
        engine.onMouseWheel();
        break;
      case 'privacyTyping':
        engine.onPrivacyTyping();
        break;
    }
  });

  await safeListen<boolean>('kuro-privacy', (ev) => {
    engine.setPrivacyMode(Boolean(ev.payload));
  });

  await safeListen<WindowCursorInfo>('kuro-cursor', (ev) => {
    const c = ev.payload;
    altOverride = Boolean(c.altOverride);
    const interactive = !settings.clickThroughLocked || altOverride;
    canvas.classList.toggle('pet-hover', c.overCat && interactive);
  });

  // Custom pointer drag-to-throw & right-edge peek
  let dragPending = false;
  let dragging = false;
  let wasEdgePeeked = false;
  let startScreenX = 0;
  let startScreenY = 0;
  let winStartX = 0;
  let winStartY = 0;
  let lastScreenX = 0;
  let lastScreenY = 0;
  let lastMoveTime = 0;
  let velX = 0;
  let velY = 0;

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    closeContextMenu();
    noteActivity();
    if (settings.clickThroughLocked && !altOverride && !e.altKey) return;

    dragPending = true;
    dragging = false;
    wasEdgePeeked = engine.ggbond.isEdgePeek;
    startScreenX = e.screenX;
    startScreenY = e.screenY;
    winStartX = window.screenX;
    winStartY = window.screenY;
    lastScreenX = e.screenX;
    lastScreenY = e.screenY;
    lastMoveTime = performance.now();
    velX = 0;
    velY = 0;
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragPending) return;
    const dx = e.screenX - startScreenX;
    const dy = e.screenY - startScreenY;
    if (!dragging && Math.hypot(dx, dy) > 5) {
      dragging = true;
      canvas.classList.add('pet-dragging');
      void safeInvoke('set_dragging', { dragging: true });
      engine.ggbond.setAirborne(true, 0);
    }
    if (dragging) {
      const now = performance.now();
      const dt = Math.max(8, now - lastMoveTime) / 1000;
      const instVx = (e.screenX - lastScreenX) / dt;
      const instVy = (e.screenY - lastScreenY) / dt;
      velX = velX * 0.4 + instVx * 0.6;
      velY = velY * 0.4 + instVy * 0.6;
      lastScreenX = e.screenX;
      lastScreenY = e.screenY;
      lastMoveTime = now;

      const tilt = Math.max(-0.35, Math.min(0.35, velX / 1800));
      engine.ggbond.setAirborne(true, tilt);
      void safeInvoke('move_window_to', {
        x: Math.round(winStartX + dx),
        y: Math.round(winStartY + dy),
      });
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (!dragPending || e.button !== 0) return;
    dragPending = false;
    if (!dragging) {
      if (wasEdgePeeked || engine.ggbond.isEdgePeek) {
        engine.ggbond.setEdgePeek(false);
        void safeInvoke('set_edge_peek', { peek: false });
      }
      return;
    }

    dragging = false;
    canvas.classList.remove('pet-dragging');
    void safeInvoke('set_dragging', { dragging: false });

    const dx = e.screenX - startScreenX;
    const nearRightEdge =
      e.screenX >= window.screen.availWidth - 40 ||
      winStartX + dx + window.innerWidth >= window.screen.availWidth - 20;

    if (nearRightEdge) {
      engine.ggbond.setAirborne(false);
      void safeInvoke('set_edge_peek', { peek: true });
    } else if (velY < -280) {
      void safeInvoke('throw_pet_window', { vx: Math.round(velX), vy: Math.round(velY) });
    } else {
      engine.ggbond.setAirborne(false);
      void safeInvoke('save_window_pos');
    }
  });

  canvas.addEventListener('dblclick', (e) => {
    if (settings.clickThroughLocked && !altOverride && !e.altKey) return;
    if (engine.ggbond.isEdgePeek) return;
    noteActivity();
    const zone = engine.hitZone(e.clientX, e.clientY);
    if (zone === 'belly') {
      engine.ggbond.triggerBellyLaugh();
    } else if (zone === 'head') {
      engine.ggbond.triggerHeadSequence();
    }
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (settings.clickThroughLocked && !altOverride && !e.altKey) return;
    openContextMenu(e.clientX, e.clientY);
  });

  window.addEventListener('blur', () => closeContextMenu());
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeContextMenu();
  });

  menuEl.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>(
      '[data-action], [data-scale], [data-kblayout], [data-kborient], [data-rest]',
    );
    if (!target) return;

    const restAttr = target.dataset.rest;
    if (restAttr !== undefined) {
      const mins = Number(restAttr);
      lastRestNoticeAt = Date.now();
      void applySettingsPatch({ restReminderMinutes: Number.isFinite(mins) ? mins : 45 });
      return;
    }

    const kbLayoutAttr = target.dataset.kblayout;
    if (kbLayoutAttr === '65' || kbLayoutAttr === '108') {
      void applySettingsPatch({ keyboardLayout: kbLayoutAttr });
      closeContextMenu();
      return;
    }

    const kbOrientAttr = target.dataset.kborient;
    if (kbOrientAttr === 'cat' || kbOrientAttr === 'viewer') {
      void applySettingsPatch({ keyboardOrientation: kbOrientAttr });
      closeContextMenu();
      return;
    }

    switch (target.dataset.action) {
      case 'feed-file':
        closeContextMenu();
        void pickAndConfirmFile();
        break;
      case 'toggle-fullscreen-hide':
        void applySettingsPatch({ fullscreenAutoHide: settings.fullscreenAutoHide === false });
        break;
      case 'toggle-hourly-chime':
        void applySettingsPatch({ hourlyChime: settings.hourlyChime === false });
        break;
      case 'toggle-privacy':
        void applySettingsPatch({ privacyPasswordGuard: !(settings.privacyPasswordGuard !== false) });
        break;
      case 'toggle-gaze':
        void applySettingsPatch({ gazeEnabled: settings.gazeEnabled === false });
        break;
      case 'toggle-bubbles':
        void applySettingsPatch({ showKeyBubbles: !settings.showKeyBubbles });
        break;
      case 'toggle-lock':
        void applySettingsPatch({ clickThroughLocked: !settings.clickThroughLocked });
        closeContextMenu();
        break;
      case 'toggle-top':
        void applySettingsPatch({ alwaysOnTop: !settings.alwaysOnTop });
        break;
      case 'toggle-autostart':
        void applySettingsPatch({ autostart: !settings.autostart });
        break;
      case 'desktop-shortcut':
        void createDesktopShortcut();
        break;
      case 'reset-pos':
        void safeInvoke('reset_position');
        closeContextMenu();
        break;
      case 'quit':
        void safeInvoke('quit_app');
        break;
    }
  });
}

void bootstrap();
