import * as THREE from 'three';
import { type NoteId, type Trait } from '@/game/data';
import { clues, type Station } from '@/game/station';
import { Kit, MATERIALS as M, findModel, person } from './models';
import { snapshot } from './snapshot';

/** Malé scény k stranám denníka, ktoré na mape nemajú vlastný model. */
type Scene = 'anomaly' | 'glove' | 'steps' | 'lamp' | 'knock' | 'slow' | 'list' | 'photo' | 'cable';
type Picture = Scene | 'door' | 'crew' | 'brother' | 'stub' | Trait;

const clear = new THREE.MeshLambertMaterial({ color: '#9fc8f5', transparent: true, opacity: 0.38 });
const cloth = new THREE.MeshLambertMaterial({ color: '#8a3b2c', flatShading: true });
const wood = new THREE.MeshLambertMaterial({ color: '#8b6239', flatShading: true });

const slab = (material: THREE.Material = M.ice, r = 2.6) => {
  const k = new Kit();
  k.tube(material, r * 0.92, 0.5, 0, -0.5, 0, 9, r);
  return k;
};
const people = (k: Kit, spots: [x: number, z: number, turn: number][], scale = 1.6) => {
  const group = new THREE.Group().add(k.done());
  for (const [x, z, turn] of spots) {
    const one = person();
    one.position.set(x, 0, z);
    one.rotation.y = turn;
    one.scale.setScalar(scale);
    group.add(one);
  }
  return group;
};

const PICTURES: Record<Picture, () => THREE.Group> = {
  anomaly: () => {
    const k = slab(M.white, 3);
    k.tube(M.ice, 1.9, 0.04, 0, 0, 0, 16);
    k.tube(M.navy, 1.5, 0.06, 0, 0, 0, 16);
    k.tube(M.dark, 1, 0.08, 0, 0, 0, 16);
    for (const [x, z] of [
      [2, 0.8],
      [-1.2, 2],
      [0.6, -2.2],
    ] as const) {
      k.beam(M.grey, 0.04, [x, 0, z], [x, 1.5, z]);
      k.box(M.red, 0.6, 0.36, 0.04, x + 0.3, 1.12, z);
    }
    return k.done();
  },
  glove: () => {
    const k = new Kit();
    k.box(cloth, 0.9, 0.9, 0.35, 0, 0.75, 0);
    for (let i = 0; i < 4; i++)
      k.box(cloth, 0.18, 0.55 + (i % 3 ? 0.12 : 0), 0.26, -0.35 + i * 0.235, 1.6, 0);
    k.box(cloth, 0.2, 0.55, 0.26, 0.62, 0.95, 0).rotation.z = -0.6;
    k.box(M.white, 1, 0.3, 0.42, 0, 0.45, 0);
    k.tube(clear, 1.35, 2.9, 0, 0, 0, 7, 1.2);
    return k.done();
  },
  steps: () => {
    const k = new Kit();
    for (let i = 0; i < 7; i++) {
      k.box(i % 2 ? M.ice : M.white, 0.55, 0.4 + (6 - i) * 0.35, 2, -1.7 + i * 0.55, 0, 0);
      for (const z of [-0.3, 0.25])
        k.box(M.navy, 0.3, 0.03, 0.15, -1.72 + i * 0.55, 0.4 + (6 - i) * 0.35, z);
    }
    k.box(M.dark, 0.8, 0.1, 2, 2.2, 0, 0);
    return k.done();
  },
  lamp: () => {
    const k = slab(M.navy, 2);
    k.beam(wood, 0.09, [-1.2, 0, 0], [-1.2, 3.2, 0]);
    k.beam(wood, 0.08, [-1.2, 3.1, 0], [0.2, 3.1, 0]);
    k.beam(M.grey, 0.03, [0.1, 3.1, 0], [0.1, 2.5, 0]);
    k.tube(M.dark, 0.42, 0.28, 0.1, 0.9, 0, 8);
    k.tube(M.light, 0.18, 0.62, 0.1, 1.25, 0, 6, 0.05);
    k.tube(clear, 0.36, 0.9, 0.1, 1.18, 0, 8);
    k.tube(M.dark, 0.44, 0.32, 0.1, 2.08, 0, 8, 0.14);
    return k.done();
  },
  knock: () => {
    const k = new Kit();
    k.tube(M.silver, 2.4, 0.4, 0, -0.4, 0, 12);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.tube(M.grey, 0.12, 0.1, Math.cos(a) * 2.05, 0, Math.sin(a) * 2.05, 6);
    }
    for (const r of [0.55, 1, 1.45])
      k.add(new THREE.TorusGeometry(r, 0.05, 5, 24), M.glow, 0, 0.06, 0).rotation.x = Math.PI / 2;
    k.beam(wood, 0.09, [0.1, 0.75, 0], [1.6, 2.1, 0]);
    k.box(M.dark, 0.5, 0.95, 0.5, 0, 0.35, 0).rotation.z = -0.72;
    return k.done();
  },
  slow: () => {
    const k = new Kit();
    const turned = new THREE.Group();
    k.tube(M.yellow, 1.3, 0.32, 0, 0, 0, 20);
    k.tube(M.white, 1.1, 0.06, 0, 0.32, 0, 20);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.box(M.dark, 0.09, 0.04, 0.09, Math.cos(a) * 0.92, 0.38, Math.sin(a) * 0.92);
    }
    k.beam(M.dark, 0.05, [0, 0.42, 0], [0.5, 0.42, 0.35]);
    k.beam(M.red, 0.035, [0, 0.42, 0], [-0.3, 0.42, -0.75]);
    k.tube(M.yellow, 0.16, 0.3, 0, 0.02, -1.45, 8);
    k.add(new THREE.TorusGeometry(0.28, 0.06, 6, 12), M.yellow, 0, 0.16, -1.75).rotation.x =
      Math.PI / 2;
    // Ciferník sa nakloní ku kamere.
    turned.add(k.done());
    turned.rotation.set(0.7, 0.78, 0, 'YXZ');
    return new THREE.Group().add(turned);
  },
  list: () => {
    const k = slab(wood, 2.3);
    k.tube(M.silver, 0.62, 1.1, -0.9, 0, -0.7, 12);
    k.tube(M.dark, 0.54, 0.02, -0.9, 1.1, -0.7, 12);
    k.tube(M.silver, 0.64, 0.08, 0.5, 0, -1.4, 12);
    k.box(M.white, 1.7, 0.04, 2.1, 0.5, 0, 0.5);
    for (let i = 0; i < 11; i++)
      k.box(M.navy, 0.9 + ((i * 7) % 4) * 0.12, 0.02, 0.06, 0.4, 0.05, -0.35 + i * 0.16);
    return k.done();
  },
  photo: () => {
    const k = slab(M.navy, 3.2);
    k.tube(M.light, 1.1, 0.03, 0, 0, 0, 20);
    k.box(M.silver, 0.3, 2.6, 1.7, -2.5, 0, -1.4).rotation.y = -0.5;
    const spots = Array.from({ length: 11 }, (_, i): [number, number, number] => {
      const a = (i / 11) * Math.PI * 2;
      return [Math.cos(a) * 1.65, Math.sin(a) * 1.65, Math.PI - a];
    });
    return people(k, [...spots, [-2.1, -1.0, 0]], 1.15);
  },
  cable: () => {
    const k = slab(M.ice, 2);
    for (const y of [0, 0.16, 0.32])
      k.add(new THREE.TorusGeometry(0.85, 0.1, 6, 18), M.dark, -0.4, 0.1 + y, -0.3).rotation.x =
        Math.PI / 2;
    k.beam(M.dark, 0.06, [0.4, 0.4, -0.2], [0.9, 0.9, 0.6]);
    k.tube(M.red, 0.26, 0.9, 0.9, 0.8, 0.6, 10);
    k.add(new THREE.IcosahedronGeometry(0.42, 1), M.silver, 0.9, 2, 0.6);
    return k.done();
  },
  door: () => {
    const k = slab(M.navy, 2.6);
    k.box(M.glow, 0.05, 2.6, 0.9, -0.5, 0, 0);
    for (const side of [-1, 1]) {
      k.box(M.silver, 0.35, 2.9, 1.25, -0.4, 0, side * 1.05);
      k.box(M.grey, 0.4, 0.14, 1.25, -0.38, 0.9, side * 1.05);
      k.box(M.grey, 0.4, 0.14, 1.25, -0.38, 1.9, side * 1.05);
    }
    k.box(M.silver, 0.5, 0.35, 3.6, -0.4, 2.9, 0);
    return people(k, [[0.05, 0.3, -0.5]], 2.1);
  },
  crew: () => {
    const k = slab(M.white, 2.6);
    k.box(M.blue, 3, 2, 0.2, -0.6, 0, -1.4);
    k.box(M.light, 0.7, 0.5, 0.05, -1.2, 1, -1.27);
    k.box(M.dark, 0.7, 1.4, 0.05, 0.2, 0, -1.27);
    return people(
      k,
      [
        [-1.3, 0.3, -0.8],
        [0, 0.6, -0.8],
        [1.3, 0.3, -0.8],
      ],
      1.9,
    );
  },
  brother: () => {
    const k = slab(wood, 2.2);
    k.box(M.yellow, 2.9, 0.16, 0.3, 0, 0, 0);
    k.box(M.yellow, 2.9, 0.16, 0.3, 0, 2.5, 0);
    for (const x of [-1.37, 1.37]) k.box(M.yellow, 0.16, 2.6, 0.3, x, 0, 0);
    k.box(M.ice, 2.6, 2.4, 0.08, 0, 0.12, -0.05);
    return people(
      k,
      [
        [-0.45, 0.12, -Math.PI / 2],
        [0.5, 0.12, -Math.PI / 2],
      ],
      1.9,
    );
  },
  left: () => {
    const k = slab(M.white, 2.4);
    k.beam(M.dark, 0.1, [-2, 0.12, 0.9], [-0.35, 0.12, 0.2]);
    k.beam(M.dark, 0.1, [0.35, 0.12, -0.3], [1.9, 0.12, -1]);
    for (const [x, z] of [
      [-0.3, 0.2],
      [0.3, -0.28],
    ] as const)
      k.tube(M.yellow, 0.06, 0.12, x, 0.1, z, 6);
    k.beam(M.red, 0.13, [0.2, 0.2, 1.7], [0.45, 0.2, 0.7]);
    k.beam(M.red, 0.13, [1.2, 0.2, 1.5], [0.6, 0.2, 0.7]);
    k.beam(M.silver, 0.14, [0.45, 0.2, 0.7], [0.75, 0.2, 0.1]);
    k.beam(M.silver, 0.14, [0.6, 0.2, 0.7], [0.4, 0.2, 0.1]);
    return k.done();
  },
  night: () => {
    const k = slab(M.navy, 2.2);
    k.box(M.blue, 3, 2.9, 0.3, 0, 0, -0.5);
    k.box(M.dark, 1.2, 2.2, 0.1, -0.4, 0, -0.32);
    k.box(M.silver, 0.45, 0.7, 0.14, 0.75, 1, -0.3);
    k.box(M.beacon, 0.14, 0.14, 0.06, 0.75, 1.42, -0.22);
    k.box(M.white, 0.5, 0.04, 0.8, 0.9, 0, 0.7).rotation.y = 0.5;
    k.box(M.red, 0.5, 0.06, 0.2, 0.8, 0.01, 0.5).rotation.y = 0.5;
    return k.done();
  },
  smoke: () => {
    const k = slab(M.white, 2);
    k.beam(M.white, 0.16, [-0.7, 0.2, 0.4], [0.3, 0.25, 0]);
    k.beam(M.yellow, 0.165, [-1.2, 0.17, 0.6], [-0.7, 0.2, 0.4]);
    k.beam(M.beacon, 0.15, [0.3, 0.25, 0], [0.42, 0.26, -0.05]);
    for (let i = 0; i < 4; i++)
      k.add(
        new THREE.IcosahedronGeometry(0.13 + i * 0.07, 0),
        M.grey,
        0.5 + Math.sin(i * 1.7) * 0.2,
        0.65 + i * 0.48,
        -0.1,
      );
    return k.done();
  },
  // Nastražený ohorok: čistý, studený a bez dymu.
  stub: () => {
    const k = new Kit();
    k.box(wood, 3.4, 0.2, 1.6, 0, 0, 0);
    k.beam(M.white, 0.16, [-0.4, 0.38, 0.2], [0.7, 0.38, -0.1]);
    k.beam(M.yellow, 0.165, [-0.9, 0.38, 0.34], [-0.4, 0.38, 0.2]);
    return k.done();
  },
};

const ON_MAP = ['cache', 'wreck', 'shard', 'camp', 'antenna', 'pod'] as const;
type OnMap = (typeof ON_MAP)[number];
const onMap = (id: string): id is OnMap => ON_MAP.some((one) => one === id);
const cache = new Map<string, string>();

/** Obrázok k strane denníka. Kreslí sa až pri prvom otvorení. */
export function picture(s: Station, id: NoteId): string {
  const second = s.planted && clues(s)[1] === 'smoke' ? 'stub' : clues(s)[1];
  const key = id === 'trace1' ? clues(s)[0] : id === 'trace2' ? second : id;
  let image = cache.get(key);
  if (!image) {
    const model = onMap(key) ? findModel(key) : PICTURES[key]();
    image = snapshot({ [key]: model }, 640, 480, true)[key]!;
    cache.set(key, image);
  }
  return image;
}
