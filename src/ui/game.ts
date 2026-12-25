import { create } from 'zustand';
import { gameData } from '@/data';
import {
  atBase,
  createEngine,
  createExpedition,
  tickOfDay,
  type Command,
  type Engine,
  type GameState,
  type Setup,
} from '@/engine';
import {
  SaveService,
  clearUnloadBackup,
  restoreLatest,
  writeUnloadBackup,
  type SlotId,
} from '@/persistence/saves';
import { SaveError } from '@/persistence/schema';
import { ERRORS } from './texts';

export type Speed = 0 | 1 | 2 | 4;
export type Skip = 'day' | 'event';

/** Pri rýchlosti 1× trvá tick (10 herných minút) jednu sekundu. */
const TICK_MS = 1000;
/** Preskakovanie počíta v dávkach, aby rozhranie nezamrzlo. */
const SKIP_BUDGET_MS = 10;
/** Pri táborení sa „do udalosti“ zastaví najneskôr po týždni, inak by sa prejedli zásoby. */
const SKIP_CAMP_LIMIT = 144 * 7;
const UI_INTERVAL_MS = 120;

interface UiState {
  /** Engine mení stav na mieste; zvýšenie revízie prekreslí komponenty. */
  revision: number;
  playing: boolean;
  speed: Speed;
  skip: Skip | null;
  selected: number | null;
  notice: string | null;
  savesOpen: boolean;
  /** Hru už ukladá iná karta prehliadača. */
  readOnly: boolean;
}

export const useUi = create<UiState>()(() => ({
  revision: 0,
  playing: false,
  speed: 0,
  skip: null,
  selected: null,
  notice: null,
  savesOpen: false,
  readOnly: false,
}));

const set = useUi.setState;
export const saves = new SaveService();

let engine: Engine | null = null;
let accumulator = 0;
let lastFrame = 0;
let lastUiUpdate = 0;
let skipFrom = 0;
let savedDay = 0;
let saving: Promise<void> | null = null;
let resumeSpeed: Exclude<Speed, 0> = 1;
const frameListeners = new Set<() => void>();

/** Aktuálny stav; volať len keď `playing`. */
export function game(): Readonly<GameState> {
  if (!engine) throw new Error('Žiadna rozohraná výprava');
  return engine.state;
}

/** Stav hry pre komponent; prekreslí ho pri každej zmene. */
export function useGame(): Readonly<GameState> {
  useUi((s) => s.revision);
  return game();
}

/** Odber každej zmeny bez spomalenia (mapa). */
export function onFrame(listener: () => void): () => void {
  frameListeners.add(listener);
  return () => frameListeners.delete(listener);
}

function refresh(force = true) {
  frameListeners.forEach((listener) => listener());
  const now = performance.now();
  if (!force && now - lastUiUpdate < UI_INTERVAL_MS) return;
  lastUiUpdate = now;
  set((s) => ({ revision: s.revision + 1 }));
}

function open(state: GameState) {
  engine = createEngine(gameData, state);
  accumulator = 0;
  savedDay = Math.floor(state.tick / 144);
  set({ playing: true, speed: 0, skip: null, selected: null, notice: null, savesOpen: false });
  refresh();
}

export function startExpedition(setup: Setup) {
  open(createExpedition(gameData, setup));
  void autosave();
}

/** Vráti sa na prípravu; rozohranú výpravu predtým zmaže z automatického uloženia. */
export function leaveExpedition() {
  engine = null;
  set({ playing: false, speed: 0, skip: null, savesOpen: false });
  clearUnloadBackup();
  void saves.remove('auto');
}

export function execute(command: Command): boolean {
  if (!engine) return false;
  const result = engine.execute(command);
  if (!result.ok) {
    set({ notice: ERRORS[result.error] });
    return false;
  }
  set({ notice: null });
  refresh();
  if (command.type === 'RESOLVE_EVENT' || command.type === 'END_EXPEDITION') void autosave();
  return true;
}

/** Nastaví cieľ a hneď vydá rozkaz na pochod. */
export function goTo(tile: number) {
  if (execute({ type: 'SET_ROUTE', waypoints: [tile] }))
    execute({ type: 'SET_ORDER', order: 'march' });
}

export function setSpeed(speed: Speed) {
  if (!engine || engine.state.pending || engine.state.result) return;
  if (speed !== 0) resumeSpeed = speed;
  accumulator = 0;
  set({ speed, skip: null });
}

export function togglePause() {
  const { speed, skip } = useUi.getState();
  setSpeed(speed === 0 && !skip ? resumeSpeed : 0);
}

export function startSkip(skip: Skip) {
  if (!engine || engine.state.pending || engine.state.result) return;
  skipFrom = engine.state.tick;
  set({ speed: 0, skip });
}

function stopTime() {
  set({ speed: 0, skip: null });
  refresh();
  void autosave();
}

function skipDone(skip: Skip): boolean {
  const { tick, plan } = game();
  if (skip === 'day') return tickOfDay(gameData, tick) === gameData.balance.time.marchStart;
  return plan.order === 'camp' && tick - skipFrom >= SKIP_CAMP_LIMIT;
}

function frame(now: number) {
  const elapsed = Math.min(250, now - lastFrame);
  lastFrame = now;
  const { speed, skip } = useUi.getState();
  if (engine && (speed > 0 || skip)) {
    let stopped = false;
    if (skip) {
      const deadline = performance.now() + SKIP_BUDGET_MS;
      while (!stopped && performance.now() < deadline) stopped = engine.tick() || skipDone(skip);
    } else {
      accumulator += elapsed * speed;
      while (!stopped && accumulator >= TICK_MS) {
        accumulator -= TICK_MS;
        stopped = engine.tick();
      }
    }
    if (stopped) stopTime();
    else {
      refresh(false);
      const day = Math.floor(engine.state.tick / 144);
      if (day !== savedDay) void autosave();
    }
  }
  requestAnimationFrame(frame);
}

/** Uloží aktuálny stav; kým beží predošlý zápis, ďalší sa preskočí. */
export async function autosave(): Promise<void> {
  if (!engine || useUi.getState().readOnly || saving) return;
  savedDay = Math.floor(engine.state.tick / 144);
  const current = engine;
  saving = saves
    .save('auto', current.serialize(), new Date().toISOString())
    .then(clearUnloadBackup)
    .catch(showSaveError)
    .finally(() => (saving = null));
  await saving;
  // Výprava sa medzitým opustila: práve zapísané uloženie by ju pri štarte oživilo.
  if (engine === null) await saves.remove('auto');
}

function showSaveError(error: unknown) {
  console.error(error);
  const reason =
    error instanceof SaveError && error.code === 'newer'
      ? 'Uloženie je z novšej verzie hry.'
      : 'Uloženie sa nepodarilo prečítať alebo zapísať.';
  set({ notice: reason });
}

export async function saveTo(slot: SlotId): Promise<void> {
  if (!engine) return;
  await saves.save(slot, engine.serialize(), new Date().toISOString()).catch(showSaveError);
}

export async function loadFrom(slot: SlotId): Promise<void> {
  try {
    const state = await saves.load(slot);
    if (!state) return;
    open(state);
    void autosave();
  } catch (error) {
    showSaveError(error);
  }
}

/** Jediná karta smie zapisovať automatické uloženie, inak by staršia prepísala novšiu. */
async function claimTab(): Promise<boolean> {
  if (!('locks' in navigator)) return true;
  return new Promise((resolve) => {
    void navigator.locks.request('90-south', { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      return lock ? new Promise<void>(() => {}) : undefined;
    });
  });
}

export async function boot(): Promise<void> {
  const owner = await claimTab();
  set({ readOnly: !owner });
  if (owner) {
    try {
      const state = await restoreLatest(saves);
      if (state) open(state);
    } catch (error) {
      showSaveError(error);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void autosave();
  });
  window.addEventListener('pagehide', () => {
    if (engine && !useUi.getState().readOnly) writeUnloadBackup(engine.serialize());
  });
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}

export const canEnd = (state: Readonly<GameState>) =>
  atBase(state) && state.base.progress >= gameData.balance.base.workNeeded;
