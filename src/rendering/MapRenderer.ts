import { tileX, tileY, type GameState, type World } from '@/engine';
import { TILE_PX, TerrainLayer } from './terrain';

const INK = '#17394b';
const ROUTE = '#1f5f86';
const SIGNAL = '#b93a1d';
const KM_PER_DEGREE = 111;

export interface MapScene {
  world: World;
  kmPerTile: number;
  base: number;
  /** Bez hry (náhľad pred výpravou) sa kreslí len svet a miesta pristátia. */
  state?: Readonly<GameState>;
  sites?: number[];
  selected: number | null;
  preview: number[];
}

/** Vykreslí mapu do plátna; stará sa aj o posun a priblíženie. */
export class MapRenderer {
  private readonly terrain = new TerrainLayer();
  private readonly context: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  /** Pixelov obrazovky na políčko a políčko v strede. */
  scale = 10;
  centreX = 32;
  centreY = 32;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.context = canvas.getContext('2d')!;
  }

  resize(): void {
    const ratio = window.devicePixelRatio || 1;
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.clampView();
  }

  get minScale() {
    return Math.max(3, Math.min(this.width, this.height) / 66);
  }

  fit(): void {
    this.scale = this.minScale;
    this.centreX = 32;
    this.centreY = 32;
    this.clampView();
  }

  centreOn(x: number, y: number): void {
    this.centreX = x;
    this.centreY = y;
    this.clampView();
  }

  pan(dx: number, dy: number): void {
    this.centreOn(this.centreX - dx / this.scale, this.centreY - dy / this.scale);
  }

  /** Priblíži tak, aby bod pod kurzorom ostal na mieste. */
  zoom(factor: number, x = this.width / 2, y = this.height / 2): void {
    const before = this.toMap(x, y);
    this.scale = Math.max(this.minScale, Math.min(48, this.scale * factor));
    const after = this.toMap(x, y);
    this.centreOn(this.centreX + before.x - after.x, this.centreY + before.y - after.y);
  }

  private clampView() {
    this.scale = Math.max(this.minScale, this.scale);
    const limit = (centre: number, size: number) => {
      const half = size / this.scale / 2;
      return half >= 32 ? 32 : Math.max(half, Math.min(64 - half, centre));
    };
    this.centreX = limit(this.centreX, this.width);
    this.centreY = limit(this.centreY, this.height);
  }

  private toMap(x: number, y: number) {
    return {
      x: this.centreX + (x - this.width / 2) / this.scale,
      y: this.centreY + (y - this.height / 2) / this.scale,
    };
  }

  private toScreen(x: number, y: number): [number, number] {
    return [
      (x - this.centreX) * this.scale + this.width / 2,
      (y - this.centreY) * this.scale + this.height / 2,
    ];
  }

  tileAt(x: number, y: number, world: World): number | null {
    const p = this.toMap(x, y);
    const tx = Math.floor(p.x);
    const ty = Math.floor(p.y);
    if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) return null;
    return ty * world.width + tx;
  }

  tileCentre(world: World, tile: number): [number, number] {
    return this.toScreen(tileX(world, tile) + 0.5, tileY(world, tile) + 0.5);
  }

  draw(scene: MapScene): void {
    const { world, state } = scene;
    const c = this.context;
    this.terrain.update(world);
    c.fillStyle = '#e2eaee';
    c.fillRect(0, 0, this.width, this.height);
    const [left, top] = this.toScreen(0, 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(this.terrain.canvas, left, top, 64 * this.scale, 64 * this.scale);
    this.graticule(scene);

    if (state) {
      this.line(world, state.trail, INK, 1.6, []);
      const position = this.position(state);
      if (state.plan.path.length > 0 || state.sled.leg) {
        const rest = state.sled.leg ? [state.sled.leg.to, ...state.plan.path] : state.plan.path;
        this.lineFrom(position, world, rest, ROUTE, 2, [6, 5]);
      }
      if (scene.preview.length > 0)
        this.lineFrom(position, world, scene.preview, SIGNAL, 1.6, [2, 4]);
    }

    this.pole(world);
    this.base(world, scene.base);
    for (const site of scene.sites ?? []) if (site !== scene.base) this.site(world, site);
    if (state) {
      for (const depot of state.depots) this.depot(world, depot.tile, depot.id);
      state.plan.waypoints.forEach((tile) => this.waypoint(world, tile));
      this.expedition(state);
    }
    if (scene.selected !== null) this.selection(world, scene.selected);
  }

  /** Rovnobežky ako kružnice okolo pólu a poludníky, ktoré sa v ňom zbiehajú. */
  private graticule({ world, kmPerTile }: MapScene) {
    const c = this.context;
    const [px, py] = this.tileCentre(world, world.pole);
    const degree = (KM_PER_DEGREE / kmPerTile) * this.scale;
    c.save();
    c.strokeStyle = 'rgba(23, 57, 75, 0.17)';
    c.lineWidth = 1;
    for (let d = 1; d <= 13; d++) {
      c.beginPath();
      c.arc(px, py, d * degree, 0, Math.PI * 2);
      c.globalAlpha = d % 5 === 0 ? 1 : 0.55;
      c.stroke();
    }
    c.globalAlpha = 0.6;
    c.beginPath();
    for (let a = 0; a < 24; a++) {
      const angle = (a * Math.PI) / 12;
      c.moveTo(px + Math.cos(angle) * degree, py + Math.sin(angle) * degree);
      c.lineTo(px + Math.cos(angle) * degree * 14, py + Math.sin(angle) * degree * 14);
    }
    c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = 'rgba(23, 57, 75, 0.72)';
    c.font = 'italic 13px "Old Standard TT", serif';
    c.textAlign = 'center';
    const angle = Math.PI / 2 - 0.262;
    for (let d = 1; d <= 12; d += degree > 60 ? 1 : 2) {
      c.fillText(
        `${90 - d}°`,
        px + Math.cos(angle) * d * degree,
        py + Math.sin(angle) * d * degree - 3,
      );
    }
    c.restore();
  }

  private position(state: Readonly<GameState>): [number, number] {
    const { sled, world } = state;
    const from = this.tileCentre(world, sled.leg?.from ?? sled.tile);
    if (!sled.leg) return from;
    const to = this.tileCentre(world, sled.leg.to);
    const part = sled.leg.km / sled.leg.totalKm;
    return [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];
  }

  private line(world: World, tiles: number[], color: string, width: number, dash: number[]) {
    if (tiles.length > 1)
      this.lineFrom(this.tileCentre(world, tiles[0]!), world, tiles.slice(1), color, width, dash);
  }

  private lineFrom(
    start: [number, number],
    world: World,
    tiles: number[],
    color: string,
    width: number,
    dash: number[],
  ) {
    const c = this.context;
    c.save();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineJoin = 'round';
    c.setLineDash(dash);
    c.beginPath();
    c.moveTo(...start);
    for (const tile of tiles) c.lineTo(...this.tileCentre(world, tile));
    c.stroke();
    c.restore();
  }

  private label(text: string, x: number, y: number, size = 14) {
    const c = this.context;
    c.font = `600 ${size}px "Barlow Semi Condensed", sans-serif`;
    c.textAlign = 'left';
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(247, 250, 251, 0.9)';
    c.strokeText(text, x, y);
    c.fillStyle = INK;
    c.fillText(text, x, y);
  }

  private pole(world: World) {
    const c = this.context;
    const [x, y] = this.tileCentre(world, world.pole);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, y - 20);
    c.stroke();
    c.fillStyle = SIGNAL;
    c.beginPath();
    c.moveTo(x, y - 20);
    c.lineTo(x + 13, y - 16);
    c.lineTo(x, y - 12);
    c.fill();
    this.label('Južný pól', x + 7, y + 4);
  }

  private base(world: World, tile: number) {
    const c = this.context;
    const [x, y] = this.tileCentre(world, tile);
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(x - 9, y);
    c.lineTo(x, y - 8);
    c.lineTo(x + 9, y);
    c.lineTo(x + 7, y);
    c.lineTo(x + 7, y + 7);
    c.lineTo(x - 7, y + 7);
    c.lineTo(x - 7, y);
    c.fill();
    this.label('Základňa', x + 12, y + 6);
  }

  private site(world: World, tile: number) {
    const c = this.context;
    const [x, y] = this.tileCentre(world, tile);
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x, y, 6, 0, Math.PI * 2);
    c.stroke();
  }

  private depot(world: World, tile: number, id: string) {
    const c = this.context;
    const [x, y] = this.tileCentre(world, tile);
    c.fillStyle = '#f7fafb';
    c.strokeStyle = INK;
    c.lineWidth = 1.8;
    c.fillRect(x - 5, y - 5, 10, 10);
    c.strokeRect(x - 5, y - 5, 10, 10);
    c.beginPath();
    c.moveTo(x, y - 5);
    c.lineTo(x, y - 15);
    c.stroke();
    c.fillStyle = INK;
    c.fillRect(x, y - 15, 8, 5);
    this.label(id, x + 9, y + 6);
  }

  private waypoint(world: World, tile: number) {
    const c = this.context;
    const [x, y] = this.tileCentre(world, tile);
    c.strokeStyle = ROUTE;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, 5, 0, Math.PI * 2);
    c.stroke();
  }

  private expedition(state: Readonly<GameState>) {
    const c = this.context;
    const [x, y] = this.position(state);
    c.lineWidth = 2;
    c.strokeStyle = '#f7fafb';
    c.fillStyle = SIGNAL;
    c.beginPath();
    if (state.campPitched >= 100 && state.sled.tile !== state.base.tile) {
      c.moveTo(x - 9, y + 6);
      c.lineTo(x, y - 9);
      c.lineTo(x + 9, y + 6);
      c.closePath();
    } else c.arc(x, y, 6.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }

  private selection(world: World, tile: number) {
    const c = this.context;
    const [x, y] = this.tileCentre(world, tile);
    const half = Math.max(this.scale / 2, 7) + 2;
    c.strokeStyle = SIGNAL;
    c.lineWidth = 2;
    c.strokeRect(x - half, y - half, half * 2, half * 2);
  }
}

export { TILE_PX };
