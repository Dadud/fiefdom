/**
 * Phone and tablet controls.
 *
 * The desktop game is a mouse: left pan/select, right order, keys for
 * everything else. None of that exists on a glass slab. This module is the
 * replacement: a thumb bar for the keys, pinch to zoom, and tap-to-order so
 * a selected column actually marches without a right button.
 */

import { STANCES, STANCE_LABEL, type Stance } from '../game/defs';

export type PadMode =
  | 'select' | 'move' | 'attack' | 'patrol' | 'box' | 'repair' | 'demolish';

export interface PointerPt { x: number; y: number }

/** Force-on (`?touch=1`) or a real coarse pointer. `?touch=0` forces off. */
export function isTouchUi(): boolean {
  if (typeof window === 'undefined') return false;
  const q = new URLSearchParams(window.location.search);
  const forced = q.get('touch');
  if (forced === '1' || forced === 'true') return true;
  if (forced === '0' || forced === 'false') return false;
  return window.matchMedia('(pointer: coarse)').matches
    || (navigator.maxTouchPoints > 0 && window.matchMedia('(hover: none)').matches);
}

export function applyTouchClass(): boolean {
  const on = isTouchUi();
  document.documentElement.classList.toggle('touch', on);
  return on;
}

/** Keep the page itself from scrolling, bouncing or pinch-zooming. */
export function lockPageGestures(): void {
  document.documentElement.style.touchAction = 'none';
  document.body.style.touchAction = 'none';
  document.body.style.overscrollBehavior = 'none';
  const stop = (e: Event) => e.preventDefault();
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  window.addEventListener('touchmove', e => {
    if ((e.target as HTMLElement | null)?.closest('#ui, #pad, #menu, #pause, #ed')) return;
    e.preventDefault();
  }, { passive: false });
}

export function dist(a: PointerPt, b: PointerPt): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function angle(a: PointerPt, b: PointerPt): number {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export function centroid(a: PointerPt, b: PointerPt): PointerPt {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * How many discrete zoom steps a pinch has crossed since `start`.
 *
 * Zoom is a few camera stops, not free: crossing 1.22× from the last applied
 * length is one click of the wheel.
 */
export function pinchSteps(start: number, now: number, applied: number, ratio = 1.22): number {
  if (start < 8 || now < 8) return 0;
  let steps = 0;
  let s = start * Math.pow(ratio, applied);
  while (now / s >= ratio) { steps++; s *= ratio; }
  while (s / now >= ratio) { steps--; s /= ratio; }
  return steps;
}

/** Crossed a quarter-turn of two-finger twist? One camera rotate. */
export function twistSteps(start: number, now: number, applied: number, step = Math.PI / 5): number {
  let d = now - start - applied * step;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  if (d >= step) return 1;
  if (d <= -step) return -1;
  return 0;
}

const PAD_CSS = `
#pad {
  display: none; position: fixed; left: 0; right: 0; bottom: 0; z-index: 45;
  padding: 6px 6px calc(6px + env(safe-area-inset-bottom, 0px));
  background: linear-gradient(to top, rgba(16,16,14,.94) 70%, rgba(16,16,14,.55));
  pointer-events: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
html.touch #pad { display: block; }
#pad .row { display: flex; gap: 5px; justify-content: center; margin: 3px 0; flex-wrap: wrap; }
#pad button {
  min-width: 52px; min-height: 44px; padding: 6px 8px;
  font: 600 11px/1.1 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #ecdfc2; background: rgba(40,32,20,.92);
  border: 1px solid rgba(196,162,96,.34); border-radius: 6px;
  -webkit-tap-highlight-color: transparent;
}
#pad button:active { background: rgba(240,200,105,.22); }
#pad button.on { background: rgba(240,200,105,.28); border-color: #f0c869; color: #fff; }
#pad button.wide { min-width: 72px; }
#pad .troop { display: none; }
#pad.sel .troop { display: flex; }
#pad.sel .town { display: none; }
`;

export interface TouchPadHooks {
  onPause(): void;
  onBuild(): void;
  onTown(): void;
  onArmy(): void;
  onRotate(dir: 1 | -1): void;
  onZoom(dir: 1 | -1): void;
  onPitch(): void;
  onStance(s: Stance): void;
  onMode?(mode: PadMode): void;
}

/**
 * Thumb bar that stands in for the keyboard and the right mouse button.
 *
 * Always in the document; `html.touch` is what shows it, so `?touch=1` on a
 * desktop is enough to review the layout.
 */
export class TouchPad {
  readonly root: HTMLElement;
  mode: PadMode = 'select';
  private troopRow: HTMLElement;
  private townRow: HTMLElement;
  private buttons = new Map<string, HTMLButtonElement>();
  private hadSel = false;
  private lastN = -1;
  private lastStance: Stance | null | undefined;

  constructor(private hooks: TouchPadHooks) {
    if (!document.getElementById('pad-style')) {
      const style = document.createElement('style');
      style.id = 'pad-style';
      style.textContent = PAD_CSS;
      document.head.appendChild(style);
    }
    this.root = document.createElement('div');
    this.root.id = 'pad';
    document.body.appendChild(this.root);

    const cam = this.row();
    this.btn(cam, 'pause', 'Pause', () => this.hooks.onPause(), 'wide');
    this.btn(cam, 'build', 'Build', () => this.hooks.onBuild());
    this.btn(cam, 'town', 'Town', () => this.hooks.onTown());
    this.btn(cam, 'army', 'Army', () => this.hooks.onArmy());
    this.btn(cam, 'rotl', '↺', () => this.hooks.onRotate(-1));
    this.btn(cam, 'rotr', '↻', () => this.hooks.onRotate(1));
    this.btn(cam, 'zout', '−', () => this.hooks.onZoom(-1));
    this.btn(cam, 'zin', '+', () => this.hooks.onZoom(1));

    this.townRow = this.row();
    this.townRow.classList.add('town');
    this.modeBtn(this.townRow, 'select', 'Select');
    this.modeBtn(this.townRow, 'box', 'Box', 'box-town');
    this.modeBtn(this.townRow, 'repair', 'Repair');
    this.modeBtn(this.townRow, 'demolish', 'Raze');
    this.btn(this.townRow, 'pitch', 'Pitch', () => this.hooks.onPitch());

    this.troopRow = this.row();
    this.troopRow.classList.add('troop');
    this.modeBtn(this.troopRow, 'select', 'Select', 'select-troop');
    this.modeBtn(this.troopRow, 'move', 'Move');
    this.modeBtn(this.troopRow, 'attack', 'Attack');
    this.modeBtn(this.troopRow, 'patrol', 'Patrol');
    this.modeBtn(this.troopRow, 'box', 'Box', 'box-troop');
    for (const s of STANCES) {
      this.btn(this.troopRow, `st-${s}`, STANCE_LABEL[s], () => this.hooks.onStance(s));
    }

    this.paint();
  }

  private row(): HTMLElement {
    const r = document.createElement('div');
    r.className = 'row';
    this.root.appendChild(r);
    return r;
  }

  private btn(
    parent: HTMLElement, id: string, label: string,
    click: () => void, extra = '',
  ): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.dataset.id = id;
    if (extra) b.classList.add(extra);
    b.addEventListener('pointerdown', e => e.stopPropagation());
    b.onclick = e => { e.preventDefault(); click(); };
    parent.appendChild(b);
    this.buttons.set(id, b);
    return b;
  }

  private modeBtn(parent: HTMLElement, mode: PadMode, label: string, id: string = mode): void {
    this.btn(parent, id, label, () => this.setMode(mode));
  }

  setMode(mode: PadMode): void {
    this.mode = mode;
    this.hooks.onMode?.(mode);
    this.paint();
  }

  /** Show the troop row while anyone is selected, and default the tap. */
  setSelection(n: number, stance: Stance | null): void {
    this.root.classList.toggle('sel', n > 0);
    const mode0 = this.mode;
    if (n > 0 && !this.hadSel) {
      if (this.mode === 'select' || this.mode === 'repair' || this.mode === 'demolish') {
        this.mode = 'move';
      }
    }
    if (n === 0 && this.hadSel) {
      if (this.mode === 'move' || this.mode === 'attack' || this.mode === 'patrol') {
        this.mode = 'select';
      }
    }
    this.hadSel = n > 0;
    if (n === this.lastN && stance === this.lastStance && this.mode === mode0) return;
    this.lastN = n;
    this.lastStance = stance;
    for (const s of STANCES) {
      this.buttons.get(`st-${s}`)?.classList.toggle('on', n > 0 && stance === s);
    }
    this.paint();
  }

  private paint(): void {
    for (const id of ['select', 'select-troop', 'move', 'attack', 'patrol', 'repair', 'demolish', 'box-town', 'box-troop']) {
      const on = id.startsWith('box') ? this.mode === 'box'
        : id.startsWith('select') ? this.mode === 'select'
        : this.mode === id;
      this.buttons.get(id)?.classList.toggle('on', on);
    }
  }
}
