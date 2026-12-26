import * as THREE from 'three';
import type { Explorer, Target, Room, RoomKind, Trek } from '@/game/trek';
import { Kit, MATERIALS as M, buildingModel, person } from './models';

const GAP = { x: 7.4, z: 6.4 };
const flat = (color: string) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
/** Neznáma miestnosť splýva s tmou, videná je šerá, navštívená svieti. */
const FLOOR = { dark: flat('#1c3358'), seen: flat('#4f79b8'), visited: flat('#8fb4e3') };
const WALL = { dark: flat('#152744'), seen: flat('#33588f'), visited: flat('#7fa9de') };
const ROCK = flat('#6d7f9c');
const WOOD = flat('#8b6239');
const STEAM = new THREE.MeshBasicMaterial({ color: '#ffb35c' });

export const COATS: Record<Explorer, THREE.Material> = {
  eva: M.yellow,
  karol: M.red,
  nina: M.white,
  oskar: M.teal,
};

const small = (group: THREE.Group, scale: number) => {
  group.scale.setScalar(scale);
  return new THREE.Group().add(group);
};
const RELICS: Record<Target, () => THREE.Group> = {
  reactor: () => small(buildingModel('generator'), 0.62),
  bunks: () => small(buildingModel('habitat'), 0.42),
  spring: () => {
    const k = new Kit();
    k.tube(ROCK, 1.35, 0.3, 0, 0, 0, 9, 1.15);
    k.tube(STEAM, 1, 0.06, 0, 0.28, 0, 9);
    for (const [x, z, y] of [
      [0, 0, 0.9],
      [0.3, 0.2, 1.5],
      [-0.2, 0.1, 2],
    ] as const)
      k.add(new THREE.IcosahedronGeometry(0.28, 0), M.white, x, y, z);
    return k.done();
  },
  robot: () => {
    const k = new Kit();
    k.box(M.dark, 0.9, 0.3, 0.9, 0, 0, 0);
    k.box(M.silver, 0.8, 0.9, 0.7, 0, 0.3, 0);
    k.box(M.yellow, 0.6, 0.45, 0.6, 0, 1.25, 0);
    k.box(M.glow, 0.05, 0.15, 0.4, 0.31, 1.4, 0);
    k.beam(M.grey, 0.07, [0.2, 0.9, 0.4], [0.9, 0.7, 0.6]);
    k.beam(M.grey, 0.07, [0.2, 0.9, -0.4], [0.8, 1.3, -0.6]);
    return k.done();
  },
  braces: () => {
    const k = new Kit();
    for (const z of [-0.8, 0, 0.8]) {
      k.beam(M.red, 0.11, [-0.9, 0, z], [0, 1.9, z]);
      k.beam(M.red, 0.11, [0.9, 0, z], [0, 1.9, z]);
    }
    k.beam(M.silver, 0.12, [0, 1.9, -1], [0, 1.9, 1]);
    return k.done();
  },
  tape: () => {
    const k = new Kit();
    k.box(WOOD, 1.5, 0.7, 1, 0, 0, 0);
    k.box(M.dark, 1.3, 0.08, 0.85, 0, 0.7, 0);
    for (const x of [-0.35, 0.35]) k.tube(M.silver, 0.28, 0.1, x, 0.78, 0, 12);
    k.box(M.beacon, 0.12, 0.1, 0.12, 0.6, 0.78, 0.3);
    return k.done();
  },
  people: () => {
    const group = new THREE.Group();
    for (const [x, turn] of [
      [-0.45, 0.5],
      [0.45, 2.4],
    ] as const) {
      const one = person(M.navy);
      one.scale.setScalar(1.7);
      one.position.set(x, -0.25, 0);
      one.rotation.set(0, turn, x * 0.6);
      group.add(one);
    }
    return group;
  },
  stock: () => {
    const k = new Kit();
    k.crates(-0.5, 0);
    k.crates(0.6, -0.5);
    return k.done();
  },
};

const PROPS: Record<Exclude<RoomKind, 'relic'>, () => THREE.Group> = {
  entrance: () => {
    const k = new Kit();
    for (const [x, z] of [
      [-0.8, -0.8],
      [0.8, -0.8],
      [-0.8, 0.8],
      [0.8, 0.8],
    ] as const)
      k.beam(M.yellow, 0.08, [x, 0, z], [x, 2.4, z]);
    k.box(M.yellow, 1.8, 0.14, 1.8, 0, 2.4, 0);
    k.box(M.dark, 1.7, 0.1, 1.7, 0, 0, 0);
    k.beam(M.grey, 0.05, [0, 2.5, 0], [0, 14, 0]);
    return k.done();
  },
  hall: () => {
    const k = new Kit();
    for (const [x, z, h] of [
      [-1, -0.9, 1.6],
      [-0.4, -1.3, 1],
      [0.9, -1.1, 1.3],
    ] as const)
      k.add(new THREE.ConeGeometry(0.28, h, 5), M.ice, x, h / 2, z);
    return k.done();
  },
  crates: () => {
    const k = new Kit();
    k.crates(-0.4, -0.7);
    return k.done();
  },
  barrels: () => {
    const k = new Kit();
    k.tube(M.yellow, 0.34, 0.9, -0.7, 0, -0.8);
    k.tube(M.yellow, 0.34, 0.9, 0.1, 0, -1.1);
    k.tube(M.red, 0.34, 0.9, -0.3, 0.9, -0.95);
    return k.done();
  },
  warm: () => {
    const k = new Kit();
    k.tube(ROCK, 0.8, 0.5, -0.4, 0, -0.9, 7, 0.45);
    k.tube(STEAM, 0.42, 0.05, -0.4, 0.5, -0.9, 7);
    for (const y of [1, 1.55, 2.2])
      k.add(new THREE.IcosahedronGeometry(0.2 + y * 0.06, 0), M.white, -0.4 + y * 0.08, y, -0.9);
    return k.done();
  },
  rubble: () => {
    const k = new Kit();
    for (const [x, y, z, r] of [
      [-0.8, 0.4, -0.6, 0.65],
      [0.2, 0.5, -0.9, 0.75],
      [-0.2, 1.1, -0.7, 0.5],
      [0.8, 0.3, 0, 0.45],
      [-1.1, 0.3, 0.4, 0.4],
    ] as const)
      k.add(new THREE.IcosahedronGeometry(r, 0), ROCK, x, y, z).rotation.set(x, y, z);
    return k.done();
  },
  gap: () => {
    const k = new Kit();
    k.box(M.dark, 0.7, 0.04, 4, 0.2, 0.01, 0).rotation.y = 0.35;
    k.box(WOOD, 1.7, 0.08, 0.4, 0.2, 0.05, 0.3);
    return k.done();
  },
  voice: () => {
    const k = new Kit();
    for (const r of [0.4, 0.75, 1.1])
      k.add(new THREE.TorusGeometry(r, 0.05, 5, 20), M.glow, -0.2, 0.05, -0.5).rotation.x =
        Math.PI / 2;
    return k.done();
  },
};

interface Tile {
  floor: THREE.Mesh;
  wall: THREE.Mesh;
  prop: THREE.Group;
}

/** Samostatná scéna zostupu. Len kreslí stav, pravidlá sú v `game/trek`. */
export class Cave {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
  private readonly scene = new THREE.Scene();
  private readonly lamp = new THREE.PointLight('#ffd9a0', 90, 22, 1.7);
  private rooms: Room[] | null = null;
  private level = new THREE.Group();
  private tiles: Tile[] = [];
  private team: THREE.Group[] = [];
  /** Kam sa na úzkej obrazovke pozerá kamera. */
  private eye = 0;
  private bridges: { a: number; b: number; mesh: THREE.Mesh }[] = [];
  private readonly place = new THREE.Vector3();
  private clock = 0;
  private narrow = false;

  constructor() {
    this.scene.background = new THREE.Color('#0b1830');
    this.scene.add(new THREE.HemisphereLight('#a9c8ff', '#0b1830', 1.25), this.lamp);
    const moon = new THREE.DirectionalLight('#9fc0ff', 0.9);
    moon.position.set(-3, 6, 4);
    this.scene.add(moon);
  }

  static spot(room: Room): [x: number, z: number] {
    return [(room.col - 2.5) * GAP.x, (room.row - 1) * GAP.z];
  }

  /** Miestnosť pod kliknutím, ak sa do nej dá ísť. */
  roomAt(t: Trek, x: number, y: number, size: { width: number; height: number }): number | null {
    if (t.done) return null;
    const near = t.rooms[t.at]!.links.map((id) => {
      const [rx, rz] = Cave.spot(t.rooms[id]!);
      const at = new THREE.Vector3(rx, 0.5, rz).project(this.camera);
      const left = ((at.x + 1) / 2) * size.width - x;
      const top = ((1 - at.y) / 2) * size.height - y;
      return { id, away: Math.hypot(left, top) };
    }).sort((a, b) => a.away - b.away)[0];
    return near && near.away < 60 ? near.id : null;
  }

  resize(w: number, h: number) {
    this.narrow = w < 760;
    const half = this.narrow ? 18.5 : Math.max(13, (23 * h) / w);
    Object.assign(this.camera, {
      left: (-half * w) / h,
      right: (half * w) / h,
      top: half,
      bottom: -half,
    });
    this.camera.updateProjectionMatrix();
  }

  private build(t: Trek) {
    this.level.traverse((one) => {
      if (one instanceof THREE.Mesh) (one.geometry as THREE.BufferGeometry).dispose();
    });
    this.scene.remove(this.level, ...this.team);
    this.level = new THREE.Group();
    this.bridges = [];
    this.tiles = t.rooms.map((room, id) => {
      const [x, z] = Cave.spot(room);
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 1.9, 0.7, 9), FLOOR.dark);
      floor.position.set(x, -0.35, z);
      floor.rotation.y = id * 1.3;
      const wall = new THREE.Mesh(
        new THREE.CylinderGeometry(2.3, 2.3, 1.7, 9, 1, true, Math.PI * 0.72, Math.PI * 1.06),
        WALL.dark,
      );
      wall.position.set(x, 0.85, z);
      const prop = room.kind === 'relic' ? RELICS[t.target]() : PROPS[room.kind]();
      prop.position.set(x, 0, z);
      this.level.add(floor, wall, prop);
      for (const next of room.links)
        if (next > id) {
          const mesh = this.bridge([x, z], Cave.spot(t.rooms[next]!));
          this.bridges.push({ a: id, b: next, mesh });
          this.level.add(mesh);
        }
      return { floor, wall, prop };
    });
    this.team = t.team.map((one) => person(COATS[one]));
    for (const one of this.team) one.scale.setScalar(1.7);
    this.scene.add(this.level, ...this.team);
    const [x, z] = Cave.spot(t.rooms[t.at]!);
    this.place.set(x, 0, z);
    this.eye = x;
    this.rooms = t.rooms;
  }

  private bridge([ax, az]: [number, number], [bx, bz]: [number, number]) {
    const length = Math.hypot(bx - ax, bz - az);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(length - 3.6, 0.16, 0.95), WALL.seen);
    mesh.position.set((ax + bx) / 2, -0.14, (az + bz) / 2);
    mesh.rotation.y = -Math.atan2(bz - az, bx - ax);
    return mesh;
  }

  draw(renderer: THREE.WebGLRenderer, t: Trek, seconds: number) {
    if (this.rooms !== t.rooms) this.build(t);
    this.clock += seconds;
    t.rooms.forEach((room, id) => {
      const { floor, wall, prop } = this.tiles[id]!;
      const state = room.visited ? 'visited' : room.seen ? 'seen' : 'dark';
      floor.material = FLOOR[state];
      wall.material = WALL[state];
      // Vyzdvihnutý cieľ a pozbierané zásoby zmiznú.
      const taken = room.visited && ['crates', 'barrels', 'relic', 'rubble'].includes(room.kind);
      prop.visible = room.seen && !taken;
    });
    // Zasypaná chodba sa prepadne a zmizne; pri pohľade zhora by inak ostala visieť vedľa mapy.
    for (const { a, b, mesh } of this.bridges)
      if (!t.rooms[a]!.links.includes(b)) {
        mesh.position.y -= seconds * 3;
        mesh.scale.multiplyScalar(Math.max(0, 1 - seconds * 5));
        mesh.visible = mesh.scale.x > 0.05;
      }
    const [x, z] = Cave.spot(t.rooms[t.at]!);
    const goal = new THREE.Vector3(x, 0, z);
    const way = goal.clone().sub(this.place);
    const left = way.length();
    if (left > 0.02) this.place.add(way.multiplyScalar(Math.min(1, (seconds * 9) / left)));
    this.team.forEach((one, i) => {
      const hop = left > 0.1 ? Math.abs(Math.sin(this.clock * 11 + i)) * 0.14 : 0;
      one.position.set(this.place.x + (i ? 0.75 : -0.35), hop, this.place.z + (i ? 0.45 : 0.95));
      if (left > 0.1) one.rotation.y = -Math.atan2(goal.z - this.place.z, goal.x - this.place.x);
    });
    // Slabnúce teplo je vidieť aj na lampe.
    this.lamp.intensity = 12 + 40 * Math.min(1, Math.max(0, t.heat) / 8);
    this.lamp.position.set(this.place.x, 3.4, this.place.z + 0.6);
    // Vľavo je panel, mapa preto sedí vpravo od stredu. Na úzkej obrazovke by bola pridrobná,
    // tam sa kamera drží dvojice.
    const last = t.rooms[t.rooms.length - 1]!.col;
    // V strede sú miestnosti, do ktorých sa práve dá ísť.
    const near = [t.at, ...t.rooms[t.at]!.links].map((id) => Cave.spot(t.rooms[id]!)[0]);
    const middle = (Math.min(...near) + Math.max(...near)) / 2;
    this.eye += (middle - this.eye) * Math.min(1, seconds * 6);
    const zoom = this.narrow ? 1 : 4.8 / Math.max(4.8, last + 0.9);
    const look = this.narrow
      ? new THREE.Vector3(this.eye, 0, this.place.z - 5)
      : new THREE.Vector3((last / 2 - 2.5) * GAP.x - 5.7 / zoom, 0, -0.5);
    // Na telefóne pohľad skoro zhora: riadky sú ďalej od seba a štítky nezakryjú miestnosti.
    if (this.narrow) this.camera.position.set(4, 46, 14).add(look);
    else this.camera.position.set(9, 38, 30).add(look);
    this.camera.lookAt(look);
    // Dlhšia mapa sa oddiali, aby výťah neostal pod panelom a cieľ za okrajom.
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    renderer.render(this.scene, this.camera);
  }
}
