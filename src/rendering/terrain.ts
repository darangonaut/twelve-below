import { TERRAINS, type World } from '@/engine';
import { noise2 } from '@/engine/random';

/** Pixelov na políčko v predkreslenej mape. */
export const TILE_PX = 12;

const PAPER = [226, 234, 238] as const;
const SEA = [150, 180, 196] as const;
const COLORS = {
  coast: [214, 226, 231],
  ice: [247, 250, 251],
  mountain: [171, 184, 192],
  glacier: [196, 219, 231],
} as const;

/**
 * Reliéf predkreslený do plátna: vyhladená výška, tieňovanie od severozápadu a vrstevnice
 * po 500 m. Prekresľuje sa len okolie novoodkrytých políčok.
 */
export class TerrainLayer {
  readonly canvas = document.createElement('canvas');
  private readonly context: CanvasRenderingContext2D;
  private drawn: number[] = [];
  private world: World | null = null;

  constructor() {
    this.context = this.canvas.getContext('2d')!;
  }

  update(world: World): void {
    if (this.world !== world) {
      this.world = world;
      this.canvas.width = world.width * TILE_PX;
      this.canvas.height = world.height * TILE_PX;
      this.drawn = [];
    }
    let left = world.width;
    let top = world.height;
    let right = -1;
    let bottom = -1;
    const all = this.drawn.length === 0;
    for (let i = 0; i < world.explored.length; i++) {
      if (!all && this.drawn[i] === world.explored[i]) continue;
      const x = i % world.width;
      const y = Math.floor(i / world.width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (right < 0) return;
    this.drawn = [...world.explored];
    left = Math.max(0, left - 1);
    top = Math.max(0, top - 1);
    right = Math.min(world.width - 1, right + 1);
    bottom = Math.min(world.height - 1, bottom + 1);
    this.paint(world, left, top, right - left + 1, bottom - top + 1);
  }

  private paint(world: World, x0: number, y0: number, columns: number, rows: number) {
    const width = columns * TILE_PX;
    const height = rows * TILE_PX;
    const image = this.context.createImageData(width, height);
    const { data } = image;
    // Výška s okrajom jedného pixelu, aby sa dal počítať sklon a vrstevnice.
    const stride = width + 1;
    const heights = new Float32Array(stride * (height + 1));
    const known = new Float32Array(stride * (height + 1));
    const colors = new Float32Array(stride * (height + 1) * 3);
    const palette = world.terrain.map((terrain, i) => {
      const name = TERRAINS[terrain]!;
      return name === 'coast' && !world.passable[i] ? SEA : COLORS[name];
    });
    // Hranice políčok sa zvlnia šumom, aby pobrežie a hory nevyzerali ako kocky.
    const wobble = (px: number, py: number, seed: number) =>
      (noise2(x0 * TILE_PX + px, y0 * TILE_PX + py, 9, seed) - 0.5) * 1.1 +
      (noise2(x0 * TILE_PX + px, y0 * TILE_PX + py, 4, seed + 1) - 0.5) * 0.4;
    const clampTile = (value: number, limit: number) => Math.max(0, Math.min(limit - 1, value));
    for (let py = 0; py <= height; py++) {
      for (let px = 0; px <= width; px++) {
        const ty = y0 + (py + 0.5) / TILE_PX - 0.5 + wobble(px, py, 11);
        const iy = Math.floor(ty);
        const fy = ty - iy;
        const rowA = clampTile(iy, world.height) * world.width;
        const rowB = clampTile(iy + 1, world.height) * world.width;
        const tx = x0 + (px + 0.5) / TILE_PX - 0.5 + wobble(px, py, 23);
        const ix = Math.floor(tx);
        const fx = tx - ix;
        const a = rowA + clampTile(ix, world.width);
        const b = rowA + clampTile(ix + 1, world.width);
        const c = rowB + clampTile(ix, world.width);
        const d = rowB + clampTile(ix + 1, world.width);
        const mix = (layer: number[]) =>
          (layer[a]! * (1 - fx) + layer[b]! * fx) * (1 - fy) +
          (layer[c]! * (1 - fx) + layer[d]! * fx) * fy;
        const at = py * stride + px;
        heights[at] = mix(world.elevation);
        known[at] = mix(world.explored);
        // Farba len z poznaných políčok, aby okraj neprezradil, čo je za ním.
        const weights = [
          [a, (1 - fx) * (1 - fy)],
          [b, fx * (1 - fy)],
          [c, (1 - fx) * fy],
          [d, fx * fy],
        ] as const;
        let total = 0;
        for (const [tile, share] of weights) {
          if (!world.explored[tile]) continue;
          // Ostrejší prechod než lineárny: hranica terénu má byť čitateľná.
          const weight = share * share * share;
          total += weight;
          for (let k = 0; k < 3; k++)
            colors[at * 3 + k] = colors[at * 3 + k]! + palette[tile]![k]! * weight;
        }
        if (total > 0) for (let k = 0; k < 3; k++) colors[at * 3 + k] = colors[at * 3 + k]! / total;
      }
    }
    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const at = py * stride + px;
        const out = (py * width + px) * 4;
        // Neznáme územie je holý papier; okraj poznaného sa stráca do stratena.
        const seen = Math.min(1, Math.max(0, (known[at]! - 0.4) * 5));
        let shade = 0;
        if (seen > 0) {
          const slope = heights[at]! - heights[at + stride + 1]!;
          shade = Math.max(-46, Math.min(34, -slope * 0.32));
          const band = (value: number) => Math.floor(value / 500);
          const contour =
            band(heights[at]!) !== band(heights[at + 1]!) ||
            band(heights[at]!) !== band(heights[at + stride]!);
          if (contour) shade -= 34;
        }
        for (let channel = 0; channel < 3; channel++) {
          const value = colors[at * 3 + channel]! + shade * (channel === 2 ? 0.8 : 1);
          data[out + channel] = PAPER[channel]! * (1 - seen) + value * seen;
        }
        data[out + 3] = 255;
      }
    }
    this.context.putImageData(image, x0 * TILE_PX, y0 * TILE_PX);
    this.hatchCrevasses(world, x0, y0, columns, rows);
  }

  /** Trhliny: krátke šikmé zárezy, tým hustejšie, čím väčšie riziko. */
  private hatchCrevasses(world: World, x0: number, y0: number, columns: number, rows: number) {
    const c = this.context;
    c.strokeStyle = 'rgba(178, 62, 36, 0.62)';
    c.lineWidth = 1;
    c.beginPath();
    for (let y = y0; y < y0 + rows; y++) {
      for (let x = x0; x < x0 + columns; x++) {
        const i = y * world.width + x;
        if (!world.explored[i] || !world.passable[i] || world.risk[i]! < 0.14) continue;
        if (TERRAINS[world.terrain[i]!] === 'mountain') continue;
        const marks = Math.min(4, 1 + Math.floor(world.risk[i]! * 6));
        for (let k = 0; k < marks; k++) {
          const px = x * TILE_PX + 2 + ((i * 7 + k * 5) % 7);
          const py = y * TILE_PX + 2 + ((i * 3 + k * 3) % 9);
          c.moveTo(px, py);
          c.lineTo(px + 4, py - 1.6);
        }
      }
    }
    c.stroke();
  }
}
