import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPECS, type BuildingType, type SiteId } from '@/game/data';

/** Jedno políčko má v scéne dve jednotky. */
export const TILE = 2;

const paint = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

export const MATERIALS = {
  blue: paint('#1f86f2'),
  navy: paint('#1560bd'),
  white: paint('#f3f8ff'),
  ice: paint('#cfe3fb'),
  red: paint('#ec443b'),
  maroon: paint('#bf2a30'),
  yellow: paint('#e0b72e'),
  teal: paint('#2f8a9a'),
  grey: paint('#8d99ab'),
  silver: paint('#cdd6e2'),
  dark: paint('#262c3a'),
  glass: paint('#3c5f86', { transparent: true, opacity: 0.85 }),
  skin: paint('#e8b48c'),
  /** Okná svietia samy; pri nedostatku energie ich svet stlmí. */
  light: new THREE.MeshBasicMaterial({ color: '#fdf6d8' }),
  /** Okná vypnutej alebo pokazenej budovy. */
  unlit: paint('#2b3a55'),
  beacon: new THREE.MeshBasicMaterial({ color: '#ff3b30' }),
  glow: new THREE.MeshBasicMaterial({ color: '#7ff5ff' }),
};
type Paint = THREE.Material;
const M = MATERIALS;

export class Kit {
  readonly group = new THREE.Group();

  add(geometry: THREE.BufferGeometry, material: Paint, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    return mesh;
  }
  /** Kváder, `y` je jeho spodok. */
  box(material: Paint, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z);
  }
  tube(material: Paint, r: number, h: number, x = 0, y = 0, z = 0, sides = 8, top = r) {
    return this.add(new THREE.CylinderGeometry(top, r, h, sides), material, x, y + h / 2, z);
  }
  beam(material: Paint, r: number, a: [number, number, number], b: [number, number, number]) {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const mesh = this.add(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 5), material);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      to.clone().sub(from).normalize(),
    );
    return mesh;
  }
  /** Oblúkový hangár pozdĺž osi x, čelá sú biele. */
  hangar(length: number, r: number, wall: number, x = 0, z = 0, windows = 3, roof: Paint = M.blue) {
    const arch = new THREE.CylinderGeometry(r, r, length, 8, 1, true, 0, Math.PI).rotateZ(
      Math.PI / 2,
    );
    arch.scale(1, 0.82, 1);
    this.add(arch, roof, x, wall, z);
    this.box(roof, length, wall, r * 2, x, 0, z);
    for (const side of [1, -1]) {
      const cap = new THREE.CircleGeometry(r * 0.97, 8, 0, Math.PI).scale(1, 0.82, 1);
      cap.rotateY((side * Math.PI) / 2);
      this.add(cap, M.white, x + side * (length / 2 + 0.03), wall, z);
      this.box(M.white, 0.06, wall, r * 1.94, x + side * (length / 2 + 0.03), 0, z);
      for (let i = 0; i < windows; i++)
        this.box(
          M.light,
          length / windows / 2.6,
          0.3,
          0.08,
          x - length / 2 + ((i + 0.5) * length) / windows,
          wall * 0.45,
          z + side * r,
        );
    }
    for (const at of [-0.5, 0, 0.5]) {
      const rib = new THREE.CylinderGeometry(
        r + 0.05,
        r + 0.05,
        0.1,
        8,
        1,
        true,
        0,
        Math.PI,
      ).rotateZ(Math.PI / 2);
      rib.scale(1, 0.82, 1);
      this.add(rib, M.navy, x + at * length * 0.62, wall, z);
    }
  }
  /** Priehradový stožiar so striedavo červenými a bielymi poschodiami. */
  lattice(height: number, bottom: number, top: number, floors: number, y = 0) {
    const ring = (floor: number): [number, number, number][] => {
      const r = bottom + ((top - bottom) * floor) / floors;
      const h = y + (height * floor) / floors;
      return [
        [r, h, r],
        [-r, h, r],
        [-r, h, -r],
        [r, h, -r],
      ];
    };
    for (let f = 0; f < floors; f++) {
      const material = f % 2 ? M.white : M.red;
      const low = ring(f);
      const high = ring(f + 1);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        this.beam(material, 0.075, low[i]!, high[i]!);
        this.beam(material, 0.045, low[i]!, high[j]!);
        this.beam(material, 0.045, low[j]!, high[i]!);
        this.beam(material, 0.05, high[i]!, high[j]!);
      }
    }
  }
  dish(x: number, y: number, z: number, r: number) {
    const bowl = this.add(
      new THREE.SphereGeometry(r, 10, 4, 0, Math.PI * 2, 0, 1.15),
      M.white,
      x,
      y + r * 0.9,
      z,
    );
    (bowl.material as THREE.Material).side = THREE.DoubleSide;
    bowl.rotation.set(2.2, 0, 0.7);
    this.tube(M.grey, 0.12, r * 0.6, x, y, z);
    this.beam(M.grey, 0.04, [x, y + r * 0.4, z], [x + r * 0.55, y + r, z + r * 0.75]);
  }
  crates(x: number, z: number) {
    this.box(M.yellow, 0.7, 0.45, 0.5, x, 0, z).rotation.y = 0.3;
    this.box(M.teal, 0.5, 0.4, 0.5, x + 0.75, 0, z + 0.2).rotation.y = -0.2;
    this.box(M.red, 0.38, 0.32, 0.38, x + 0.05, 0.45, z).rotation.y = 0.7;
    this.tube(M.navy, 0.2, 0.5, x + 0.4, 0, z - 0.5);
  }
  /** Drobné diely toho istého materiálu zlúči, aby sa kreslili naraz. */
  done(...live: THREE.Object3D[]): THREE.Group {
    const group = this.group;
    group.updateMatrixWorld(true);
    const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const child of [...group.children]) {
      if (live.includes(child) || !(child instanceof THREE.Mesh)) continue;
      const geometry = (child.geometry as THREE.BufferGeometry)
        .toNonIndexed()
        .applyMatrix4(child.matrix);
      const material = child.material as THREE.Material;
      parts.set(material, [...(parts.get(material) ?? []), geometry]);
      group.remove(child);
    }
    for (const [material, list] of parts)
      group.add(new THREE.Mesh(mergeGeometries(list), material));
    group.traverse((one) => {
      const lit = one instanceof THREE.Mesh && !(one.material instanceof THREE.MeshBasicMaterial);
      one.castShadow = lit;
      one.receiveShadow = lit;
    });
    return group;
  }
}

/** Časti, ktorými svet hýbe (vrtuľa, vrták, maják), majú meno. */
const named = <T extends THREE.Object3D>(object: T, name: string): T => {
  object.name = name;
  return object;
};

const BUILDERS: Record<BuildingType, () => THREE.Group> = {
  hq: () => {
    const k = new Kit();
    k.box(M.blue, 6.6, 1.5, 6.6);
    k.box(M.white, 6.9, 0.16, 6.9, 0, 1.5);
    for (let i = -2; i <= 2; i++) {
      k.box(M.light, 0.6, 0.36, 0.08, i * 1.2, 0.6, 3.31);
      k.box(M.light, 0.08, 0.36, 0.6, 3.31, 0.6, i * 1.2);
    }
    // Zábradlie terasy.
    for (const side of [-1, 1]) {
      k.box(M.grey, 6.6, 0.06, 0.06, 0, 2.2, side * 3.3);
      k.box(M.grey, 0.06, 0.06, 6.6, side * 3.3, 2.2, 0);
      for (let i = 0; i <= 5; i++) {
        k.box(M.grey, 0.06, 0.6, 0.06, -3.3 + i * 1.32, 1.64, side * 3.3);
        k.box(M.grey, 0.06, 0.6, 0.06, side * 3.3, 1.64, -3.3 + i * 1.32);
      }
    }
    k.box(M.white, 3, 3.4, 3, -0.8, 1.6, -0.8);
    k.box(M.dark, 0.7, 1.2, 0.08, -0.8, 1.66, 0.72);
    k.box(M.red, 3.14, 0.9, 3.14, -0.8, 5, -0.8);
    k.box(M.glass, 2.9, 0.8, 2.9, -0.8, 5.9, -0.8);
    k.box(M.light, 1.6, 0.4, 1.6, -0.8, 5.95, -0.8);
    k.box(M.white, 3.2, 0.2, 3.2, -0.8, 6.7, -0.8);
    k.box(M.maroon, 0.7, 0.2, 0.7, -1.5, 6.9, -0.1);
    k.dish(-0.4, 6.9, -1.2, 1);
    k.box(M.red, 1.5, 0.9, 1, 2, 1.66, -2.3);
    return k.done();
  },
  pad: () => {
    const k = new Kit();
    const base = k.add(new THREE.CylinderGeometry(3.5, 4.1, 1.1, 4), M.white, 0, 0.55, 0);
    base.rotation.y = Math.PI / 4;
    k.box(M.red, 4.3, 0.08, 4.3, 0, 1.08);
    k.box(M.white, 0.4, 0.06, 2.2, -0.8, 1.14);
    k.box(M.white, 0.4, 0.06, 2.2, 0.8, 1.14);
    k.box(M.white, 1.3, 0.06, 0.4, 0, 1.14);
    for (let i = 0; i < 5; i++) k.box(M.silver, 1, 0.16, 0.3, 1.3, 0.85 - i * 0.2, 2.6 + i * 0.22);
    for (const [x, z] of [
      [-2.2, -2.2],
      [2.2, -2.2],
      [-2.2, 2.2],
      [2.2, 2.2],
    ] as const)
      k.box(M.light, 0.16, 0.16, 0.16, x, 1.1, z);
    return k.done();
  },
  generator: () => {
    const k = new Kit();
    k.box(M.red, 2.4, 1.3, 1.8, -0.2, 0, 0.2);
    k.box(M.maroon, 2.5, 0.14, 1.9, -0.2, 1.3, 0.2);
    for (let i = 0; i < 5; i++) k.box(M.dark, 0.1, 0.8, 0.06, -1 + i * 0.22, 0.25, 1.12);
    for (const x of [-0.2, 0.3]) {
      const pipe = k.add(
        new THREE.TorusGeometry(0.55, 0.15, 6, 8, Math.PI),
        M.silver,
        x,
        1.4,
        -0.3,
      );
      pipe.rotation.y = Math.PI / 2;
    }
    k.tube(M.grey, 0.18, 1.5, 0.75, 1.4, 0.6);
    k.tube(M.yellow, 0.42, 1.1, 1.45, 0, -0.9);
    k.tube(M.yellow, 0.42, 1.1, 0.5, 0, -1.25);
    const smoke = named(new THREE.Object3D(), 'chimney');
    smoke.position.set(0.75, 3, 0.6);
    k.group.add(smoke);
    return k.done(smoke);
  },
  turbine: () => {
    const k = new Kit();
    k.tube(M.white, 0.26, 6.4, 0, 0, 0, 8, 0.15);
    k.box(M.white, 0.5, 0.45, 1.1, 0, 6.2, 0);
    k.box(M.red, 0.52, 0.12, 1.12, 0, 6.35, 0);
    k.box(M.blue, 0.8, 0.7, 0.7, 0.9, 0, 0.7);
    const rotor = named(new THREE.Group(), 'blades');
    rotor.position.set(0, 6.42, 0.68);
    for (let i = 0; i < 3; i++) {
      const arm = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.5, 0.06), M.white);
      blade.position.y = 1.3;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.45, 0.07), M.red);
      tip.position.y = 2.3;
      arm.add(blade, tip);
      arm.rotation.z = (i * Math.PI * 2) / 3;
      rotor.add(arm);
    }
    k.group.add(rotor);
    return k.done(rotor);
  },
  workshop: () => {
    const k = new Kit();
    k.box(M.yellow, 2.8, 1.5, 2.2, 0, 0, -0.3);
    k.box(M.white, 3, 0.16, 2.4, 0, 1.5, -0.3);
    k.box(M.dark, 1.3, 1.1, 0.06, -0.5, 0, 0.82);
    k.box(M.light, 0.6, 0.4, 0.06, 0.8, 0.7, 0.82);
    k.beam(M.red, 0.09, [1.1, 1.6, -0.9], [1.1, 3.4, -0.9]);
    k.beam(M.red, 0.09, [1.1, 3.3, -0.9], [-0.9, 3.3, 0.7]);
    k.beam(M.grey, 0.03, [-0.9, 3.3, 0.7], [-0.9, 2.3, 0.7]);
    k.box(M.maroon, 0.4, 0.3, 0.4, -0.9, 2.05, 0.7);
    k.crates(0.4, 1.35);
    return k.done();
  },
  mast: () => {
    const k = new Kit();
    k.lattice(8, 1.15, 0.38, 6);
    k.box(M.white, 1.2, 0.12, 1.2, 0, 8);
    for (const [x, z] of [
      [0.7, 0],
      [-0.7, 0],
      [0, 0.7],
      [0, -0.7],
    ] as const) {
      k.box(M.white, 0.34, 1.3, 0.34, x, 8, z);
      k.box(M.red, 0.38, 0.4, 0.38, x, 8.4, z);
    }
    k.tube(M.silver, 0.07, 1.8, 0, 8.1);
    const beacon = named(k.add(new THREE.SphereGeometry(0.2, 8, 6), M.beacon, 0, 10, 0), 'beacon');
    k.box(M.red, 0.9, 0.8, 0.7, 0, 0, 0);
    return k.done(beacon);
  },
  lab: () => {
    const k = new Kit();
    k.hangar(5, 1.75, 1.1, 0, -0.75, 4);
    k.hangar(2.6, 0.95, 0.8, 1, 1.75, 2);
    for (const x of [-1.6, 0, 1.6]) {
      const panel = k.box(M.dark, 0.95, 0.06, 0.7, x, 2.3, 0.15);
      panel.rotation.x = 0.62;
      const frame = k.box(M.silver, 1.05, 0.04, 0.8, x, 2.26, 0.14);
      frame.rotation.x = 0.62;
    }
    k.tube(M.white, 0.75, 0.6, -1.7, 0, 2, 10);
    k.add(
      new THREE.SphereGeometry(0.75, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2),
      M.ice,
      -1.7,
      0.6,
      2,
    );
    k.box(M.dark, 0.06, 0.9, 0.55, 2.36, 0, 1.75);
    k.box(M.dark, 0.06, 1.1, 0.8, 2.58, 0, -0.75);
    return k.done();
  },
  habitat: () => {
    const k = new Kit();
    k.hangar(4.8, 1.35, 0.95, 0, 0, 4);
    k.box(M.dark, 0.06, 1, 0.65, 2.47, 0, 0);
    k.tube(M.grey, 0.12, 0.9, -1.2, 1.9, 0.3);
    k.crates(-2, 1.65);
    return k.done();
  },
  garage: () => {
    const k = new Kit();
    k.hangar(4.4, 2.2, 1.1, -0.4, 0, 3);
    k.box(M.red, 0.08, 1.7, 2.4, 1.86, 0, 0);
    for (let i = 1; i < 4; i++) k.box(M.maroon, 0.1, 0.06, 2.4, 1.87, i * 0.42, 0);
    k.box(M.light, 0.1, 0.16, 1, 1.87, 1.95, 0);
    k.crates(1.8, 2.3);
    return k.done();
  },
  drill: () => {
    const k = new Kit();
    k.box(M.grey, 4.6, 0.35, 4.6);
    k.box(M.yellow, 4.7, 0.1, 0.25, 0, 0.35, 2.2);
    k.box(M.yellow, 4.7, 0.1, 0.25, 0, 0.35, -2.2);
    k.lattice(6, 1.4, 0.5, 4, 0.35);
    k.box(M.red, 1.3, 0.45, 1.3, 0, 6.3);
    k.box(M.blue, 1.5, 1.3, 1.6, -1.6, 0.35, 1.2);
    k.box(M.light, 0.08, 0.4, 1, -0.83, 0.9, 1.2);
    const bit = named(new THREE.Group(), 'bit');
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.4, 6), M.silver);
    shaft.position.y = 3.5;
    bit.add(shaft);
    for (let i = 0; i < 8; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.3), M.dark);
      blade.position.y = 0.7 + i * 0.3;
      blade.rotation.y = i * 0.8;
      bit.add(blade);
    }
    k.group.add(bit);
    return k.done(bit);
  },
  melter: () => {
    const k = new Kit();
    k.box(M.red, 2.2, 1.1, 1.5, -0.3, 0, -0.6);
    k.box(M.white, 2.3, 0.14, 1.6, -0.3, 1.1, -0.6);
    k.box(M.light, 0.7, 0.35, 0.06, -0.7, 0.5, 0.17);
    for (const x of [-0.9, 0.1]) {
      k.tube(M.yellow, 0.42, 1.5, x, 1.2, -0.6, 10);
      k.tube(M.dark, 0.44, 0.12, x, 1.9, -0.6, 10);
    }
    k.beam(M.silver, 0.13, [0.1, 2.6, -0.6], [1.2, 2.6, 0.8]);
    k.beam(M.silver, 0.13, [1.2, 2.6, 0.8], [1.2, 0.5, 0.8]);
    for (const y of [0.7, 1.1, 1.5]) {
      const coil = k.add(new THREE.TorusGeometry(0.36, 0.08, 6, 10), M.maroon, 1.2, y, 0.8);
      coil.rotation.x = Math.PI / 2;
    }
    k.tube(M.beacon, 0.16, 0.45, 1.2, 0.08, 0.8);
    return k.done();
  },
};
export function buildingModel(type: BuildingType) {
  const model = BUILDERS[type]();
  const { w, d } = footprint(type);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.5, d * 0.94), M.ice);
  slab.position.y = -0.19;
  slab.receiveShadow = true;
  return model.add(slab);
}
export const footprint = (type: BuildingType) => ({
  w: SPECS[type].w * TILE,
  d: SPECS[type].d * TILE,
});

/** Pásové vozidlo, predkom k osi x. */
export function snowcat(): THREE.Group {
  const k = new Kit();
  k.box(M.red, 1.5, 0.95, 1.15, -0.25, 0.5);
  k.box(M.maroon, 1.3, 0.12, 0.95, -0.3, 1.45);
  k.box(M.red, 0.65, 0.4, 1.1, 0.75, 0.5);
  k.box(M.glass, 0.55, 0.62, 1, 0.72, 0.88);
  k.box(M.red, 0.65, 0.08, 1.1, 0.72, 1.48);
  for (const z of [-0.36, 0.36]) k.box(M.light, 0.08, 0.14, 0.2, 1.1, 0.62, z);
  for (const z of [-0.2, 0.2]) k.box(M.light, 0.1, 0.12, 0.16, 1, 1.54, z);
  for (const x of [-0.62, 0.62])
    for (const z of [-0.66, 0.66]) {
      k.box(M.dark, 0.95, 0.4, 0.3, x, 0, z);
      for (const dx of [-0.25, 0.25]) {
        const wheel = k.tube(M.maroon, 0.15, 0.34, x + dx, 0.04, z);
        wheel.rotation.x = Math.PI / 2;
      }
    }
  const cargo = named(new THREE.Group(), 'cargo');
  const box = (
    material: Paint,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    cargo.add(mesh);
  };
  box(M.maroon, 1.4, 0.16, 1, -2.1, 0.42, 0);
  box(M.dark, 0.8, 0.3, 1.2, -2.1, 0.2, 0);
  box(M.grey, 0.6, 0.06, 0.08, -1.25, 0.42, 0);
  box(M.yellow, 0.55, 0.45, 0.55, -1.8, 0.72, 0.1);
  box(M.teal, 0.5, 0.4, 0.5, -2.45, 0.7, -0.1);
  k.group.add(cargo);
  return k.done(cargo);
}

export function helicopter(): THREE.Group {
  const k = new Kit();
  const body = k.add(new THREE.IcosahedronGeometry(0.85, 1), M.blue, 0.2, 0.95, 0);
  body.scale.set(1.25, 0.85, 0.85);
  const nose = k.add(new THREE.IcosahedronGeometry(0.62, 1), M.glass, 0.9, 1, 0);
  nose.scale.set(1, 0.85, 0.95);
  const tail = k.add(new THREE.CylinderGeometry(0.1, 0.32, 2.6, 6), M.blue, -1.8, 1.2, 0);
  tail.rotation.z = Math.PI / 2;
  k.box(M.navy, 0.5, 0.9, 0.08, -3, 1.2, 0);
  k.box(M.white, 0.7, 0.08, 1, -2.7, 1.2, 0);
  k.tube(M.grey, 0.1, 0.4, 0.1, 1.6, 0);
  for (const z of [-0.6, 0.6]) {
    k.box(M.dark, 2.2, 0.08, 0.1, 0.1, 0, z);
    k.box(M.grey, 0.07, 0.4, 0.07, -0.4, 0.05, z);
    k.box(M.grey, 0.07, 0.4, 0.07, 0.6, 0.05, z);
  }
  const rotor = named(new THREE.Group(), 'rotor');
  rotor.position.set(0.1, 2.02, 0);
  for (const turn of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(5, 0.05, 0.2), M.white);
    blade.rotation.y = turn;
    rotor.add(blade);
  }
  k.group.add(rotor);
  return k.done(rotor);
}

/** Žltá zástavka pri rohu vylepšenej budovy. */
export function pennant(type: BuildingType): THREE.Group {
  const k = new Kit();
  const [x, z] = [(SPECS[type].w * TILE) / 2 + 0.1, (SPECS[type].d * TILE) / 2 + 0.1];
  k.beam(M.grey, 0.05, [x, 0, z], [x, 2.3, z]);
  k.box(M.yellow, 0.75, 0.45, 0.06, x - 0.4, 1.8, z);
  const mark = k.done();
  mark.name = 'pennant';
  return mark;
}

export function person(coat: Paint = M.yellow): THREE.Group {
  const k = new Kit();
  k.box(M.dark, 0.13, 0.26, 0.15, 0, 0, 0.09);
  k.box(M.dark, 0.13, 0.26, 0.15, 0, 0, -0.09);
  k.box(coat, 0.26, 0.38, 0.4, 0, 0.24);
  k.box(coat, 0.14, 0.32, 0.1, 0.03, 0.28, 0.25);
  k.box(coat, 0.14, 0.32, 0.1, 0.03, 0.28, -0.25);
  k.box(M.red, 0.14, 0.3, 0.26, -0.18, 0.3);
  k.add(new THREE.IcosahedronGeometry(0.17, 0), coat, 0, 0.76, 0);
  k.box(M.skin, 0.06, 0.13, 0.17, 0.14, 0.7);
  return k.done();
}

/** Debna na padáku. */
function drop(material: Paint): THREE.Group {
  const k = new Kit();
  k.box(material, 1, 0.8, 0.9, 0, -0.05, 0).rotation.set(0.1, 0.5, 0.12);
  k.box(material, 0.7, 0.6, 0.7, 0.95, -0.05, 0.4).rotation.y = -0.3;
  const canopy = k.add(new THREE.ConeGeometry(1.2, 0.5, 8), M.red, -1.5, 0.15, -0.6);
  canopy.rotation.set(0.25, 0, 0.3);
  k.beam(M.grey, 0.02, [-1.2, 0.3, -0.4], [-0.3, 0.7, 0]);
  return k.done();
}

const FINDS: Record<Exclude<SiteId, 'anomaly'>, () => THREE.Group> = {
  cache: () => {
    const k = new Kit();
    k.crates(-0.6, 0.2);
    k.crates(0.7, -0.7);
    k.box(M.yellow, 0.8, 0.5, 0.6, -0.9, -0.1, -0.9).rotation.set(0.2, 0.6, 0.15);
    k.beam(M.grey, 0.05, [1.4, 0, 0.8], [1.2, 2.6, 0.9]);
    k.box(M.red, 0.9, 0.5, 0.04, 0.78, 2, 0.9);
    return k.done();
  },
  wreck: () => {
    const cat = snowcat();
    cat.getObjectByName('cargo')!.removeFromParent();
    cat.rotation.set(0.25, 0.7, 0.42);
    cat.position.y = -0.2;
    cat.scale.setScalar(1.15);
    return new THREE.Group().add(cat);
  },
  camp: () => {
    const k = new Kit();
    for (const [x, z, turn] of [
      [-1, -0.6, 0.4],
      [1.1, -0.2, -0.5],
      [0, 1.2, 1.2],
    ] as const) {
      const tent = k.add(
        new THREE.ConeGeometry(0.95, 1.2, 4),
        x > 0.5 ? M.yellow : M.red,
        x,
        0.45,
        z,
      );
      tent.rotation.set(0.12, turn, x * 0.12);
    }
    k.beam(M.grey, 0.05, [-0.1, 0, -1.6], [0.2, 2.2, -1.7]);
    k.crates(1.6, 1.2);
    return k.done();
  },
  antenna: () => {
    const k = new Kit();
    k.lattice(3.4, 0.5, 0.2, 3, -0.2);
    k.group.rotation.set(0, 0, 0.32);
    k.dish(0, 3, 0, 0.7);
    return new THREE.Group().add(k.done());
  },
  pod: () => {
    const k = new Kit();
    const hull = k.add(new THREE.SphereGeometry(1.1, 12, 8), M.silver, 0, 0.3, 0);
    hull.scale.set(1.3, 0.75, 1);
    hull.rotation.z = 0.25;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      k.box(M.glow, 0.1, 0.12, 0.3, Math.cos(a) * 1.12, 0.62, Math.sin(a) * 0.86).rotation.y = -a;
    }
    return k.done();
  },
  dropWest: () => drop(M.yellow),
  dropEast: () => drop(M.teal),
  shard: () => {
    const k = new Kit();
    const blade = k.add(new THREE.TetrahedronGeometry(1.5, 0), M.silver, 0, 0.7, 0);
    blade.scale.set(0.55, 1.5, 0.4);
    blade.rotation.set(0.3, 0.5, 0.35);
    k.box(M.glow, 0.08, 1.1, 0.08, 0.12, 0.6, 0.42).rotation.z = 0.35;
    return k.done();
  },
};
export const findModel = (id: Exclude<SiteId, 'anomaly'>) => FINDS[id]();

/** To, čo leží pod ľadom. */
export function disc(): THREE.Group {
  const k = new Kit();
  const profile = [
    [0, 1.7],
    [1.5, 1.5],
    [2.1, 1.05],
    [5.1, 0.25],
    [5.5, 0],
    [5.1, -0.25],
    [2, -0.9],
    [0, -1],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const hull = k.add(new THREE.LatheGeometry(profile, 32), M.silver);
  (hull.material as THREE.Material).side = THREE.DoubleSide;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const panel = k.box(
      i % 4 ? M.grey : M.dark,
      0.9,
      0.08,
      0.7,
      Math.cos(a) * 3.6,
      0.66,
      -Math.sin(a) * 3.6,
    );
    panel.rotation.set(0, a, -0.26, 'YXZ');
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.box(M.glow, 0.12, 0.2, 0.4, Math.cos(a) * 1.85, 1.15, -Math.sin(a) * 1.85).rotation.y = a;
  }
  return k.done();
}
