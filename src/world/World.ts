import * as THREE from 'three';
import { Cave } from './Cave';
import { MapControls } from 'three/addons/controls/MapControls.js';
import {
  DROPS,
  EXPEDITION,
  MAP,
  RULES,
  SIGNALS,
  SITES,
  SPECS,
  type BuildingType,
} from '@/game/data';
import { distance, height, noise } from '@/game/ground';
import {
  drillStop,
  placeProblem,
  snap,
  type PlaceProblem,
  power,
  season,
  solved,
  storm,
  working,
  type Station,
  upgraded,
} from '@/game/station';
import {
  MATERIALS,
  TILE,
  buildingModel,
  disc,
  findModel,
  footprint,
  helicopter,
  person,
  pennant,
  snowcat,
} from './models';

const world = (tile: number) => (tile - MAP / 2) * TILE;
const VIEW = 30;
const FLAKES = 1400;
const PEOPLE = 5;

interface Options {
  canvas: HTMLCanvasElement;
  station: () => Station;
  /** Volá sa pred každým snímkom, posúva simuláciu. */
  onFrame: (seconds: number) => void;
  onTile: (x: number, z: number) => void;
  /** Klik priamo na model budovy, aj na jej vrch. */
  onBuilding: (id: number) => void;
  /** Klik na miestnosť pri zostupe. */
  onRoom: (id: number) => void;
  /** Prečo sa pod kurzorom nedá stavať; volá sa len pri zmene. */
  onGhost: (problem: PlaceProblem | null) => void;
}

export class World {
  /** HTML značky ukotvené na mape: kľúč → prvok a políčko. */
  readonly markers = new Map<
    string,
    { element: HTMLElement; x: number; z: number; y: number; pinned: boolean; cave?: boolean }
  >();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260);
  private readonly controls: MapControls;
  private readonly buildings = new Map<number, THREE.Group>();
  private readonly cats = new Map<number, THREE.Group>();
  private readonly finds = new Map<string, THREE.Group>();
  private readonly people: { model: THREE.Group; target: THREE.Vector2 }[] = [];
  private readonly chopper = helicopter();
  private readonly saucer = disc();
  private readonly cave = new Cave();
  private readonly rescued = Array.from({ length: EXPEDITION + 1 }, () => person());
  private readonly shadowUnderIce: THREE.Mesh;
  private readonly snow: THREE.Points;
  private readonly smoke: THREE.InstancedMesh;
  /** Kde sa vybraná budova dá postaviť; vidno len pri stavaní. */
  private readonly free = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(TILE * 0.8, TILE * 0.8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: '#2fbf71',
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
    MAP * MAP,
  );
  private ghost: { type: BuildingType; model: THREE.Group; plate: THREE.Mesh } | null = null;
  private pointer: { x: number; y: number } | null = null;
  private readonly cleanup: (() => void)[] = [];
  private readonly sky = new THREE.HemisphereLight('#b0d0ff', '#5f95e0', 1.95);
  private readonly sun = new THREE.DirectionalLight('#ffeedb', 2.9);
  /** 0 = leto, 1 = polárna noc; mení sa plynule. */
  private dark = 0;
  private tremors = 0;
  private problem: PlaceProblem | null = null;
  private shake = 0;
  private last = 0;
  private clock = 0;

  constructor(private readonly options: Options) {
    const { canvas } = options;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    // Viac než 1,5 už pri hranatých tvaroch nevidno, grafickú kartu to však stojí dvojnásobok.
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.scene.background = new THREE.Color('#d6e9ff');

    this.camera.position.set(60, 62, 60);
    this.controls = new MapControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true,
      minPolarAngle: 0.75,
      maxPolarAngle: 1.05,
      minZoom: 0.6,
      maxZoom: 3,
      zoomToCursor: true,
    });
    this.controls.target.set(2, 0, 3);

    this.scene.add(this.sky);
    const { sun } = this;
    sun.position.set(-34, 46, 26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(3072, 3072);
    Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, far: 160 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    this.scene.add(sun);

    this.scene.add(this.terrain());
    this.shadowUnderIce = new THREE.Mesh(
      new THREE.CircleGeometry(6.2, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: '#1f56a8',
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      }),
    );
    this.shadowUnderIce.position.set(world(SITES.anomaly.x), 0.26, world(SITES.anomaly.z));
    this.saucer.rotation.set(0.16, 0.4, -0.2);
    this.scene.add(this.shadowUnderIce, this.saucer, this.chopper, ...this.rescued);

    for (const id of [...SIGNALS, ...DROPS]) {
      const model = findModel(id);
      model.position.set(world(SITES[id].x), 0, world(SITES[id].z));
      this.finds.set(id, model);
      this.scene.add(model);
    }
    for (let i = 0; i < PEOPLE; i++) {
      const model = person();
      model.position.set(-2 + i * 2, 0, 9 + (i % 2));
      this.people.push({ model, target: new THREE.Vector2(model.position.x, model.position.z) });
      this.scene.add(model);
    }

    const flakes = new Float32Array(FLAKES * 3);
    for (let i = 0; i < flakes.length; i++) flakes[i] = Math.random();
    const snowGeometry = new THREE.BufferGeometry();
    snowGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(
        flakes.map((v, i) => this.flake(v, i % 3)),
        3,
      ),
    );
    this.snow = new THREE.Points(
      snowGeometry,
      new THREE.PointsMaterial({
        color: '#fff',
        size: 3,
        sizeAttenuation: false,
        transparent: true,
      }),
    );
    this.snow.frustumCulled = false;
    this.smoke = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.4, 0),
      new THREE.MeshLambertMaterial({
        color: '#fff',
        flatShading: true,
        transparent: true,
        opacity: 0.7,
      }),
      60,
    );
    this.smoke.frustumCulled = false;
    this.free.frustumCulled = false;
    this.free.visible = false;
    this.scene.add(this.snow, this.smoke, this.free);

    this.listen(canvas);
    this.resize();
    this.renderer.setAnimationLoop((time) => this.frame(time));
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    for (const undo of this.cleanup) undo();
    this.controls.dispose();
    this.scene.traverse((one) => {
      if (one instanceof THREE.Mesh || one instanceof THREE.Points) one.geometry.dispose();
    });
    this.renderer.dispose();
  }

  /** Priblíženie na políčko, napríklad po kliknutí v denníku. */
  focus(x: number, z: number) {
    const shift = new THREE.Vector3(world(x), 0, world(z)).sub(this.controls.target);
    this.controls.target.add(shift);
    this.camera.position.add(shift);
  }

  setGhost(type: BuildingType | null) {
    if (this.ghost?.type === type) return;
    if (this.ghost) this.scene.remove(this.ghost.model, this.ghost.plate);
    this.ghost = null;
    this.problem = null;
    this.options.onGhost(null);
    this.showFree(type);
    if (!type) return;
    const model = buildingModel(type);
    model.traverse((one) => {
      one.castShadow = false;
      if (one instanceof THREE.Mesh) {
        const faded = (one.material as THREE.Material).clone();
        faded.transparent = true;
        faded.opacity = 0.6;
        one.material = faded;
      }
    });
    const { w, d } = footprint(type);
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }),
    );
    model.visible = plate.visible = false;
    this.scene.add(model, plate);
    this.ghost = { type, model, plate };
  }

  private showFree(type: BuildingType | null) {
    this.free.visible = type !== null;
    if (!type) return;
    const s = this.options.station();
    const { w, d } = SPECS[type];
    const covered = new Set<number>();
    for (let x = 0; x < MAP; x++)
      for (let z = 0; z < MAP; z++) {
        const problem = placeProblem(s, type, x, z);
        // Chýbajúci materiál či ľudia nie sú vlastnosť miesta.
        if (problem === 'taken' || problem === 'terrain' || problem === 'anomaly') continue;
        for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) covered.add((x + i) * MAP + z + j);
      }
    const matrix = new THREE.Matrix4();
    let count = 0;
    for (const at of covered)
      this.free.setMatrixAt(
        count++,
        matrix.makeTranslation(world(Math.floor(at / MAP) + 0.5), 0.26, world((at % MAP) + 0.5)),
      );
    this.free.count = count;
    this.free.instanceMatrix.needsUpdate = true;
  }

  private flake(v: number, axis: number) {
    return axis === 1 ? v * 40 : (v - 0.5) * 100;
  }

  private terrain() {
    const size = 170;
    const cells = 108;
    const step = size / cells;
    const at = (i: number, j: number) => {
      const x = -size / 2 + (i + (noise(i * 3.1, j * 2.7) - 0.5) * 0.85) * step;
      const z = -size / 2 + (j + (noise(i * 2.3 + 50, j * 3.7) - 0.5) * 0.85) * step;
      const up = height(x / TILE + MAP / 2, z / TILE + MAP / 2);
      // Mierne vlny aj na rovine, budovy majú preto základovú dosku.
      const ripple = noise(i * 0.9 + 7, j * 0.9) * 0.6 - 0.36;
      return new THREE.Vector3(x, up * 1.25 + ripple, z);
    };
    const points: number[] = [];
    const colors: number[] = [];
    const white = new THREE.Color('#f4f9ff');
    const blue = new THREE.Color('#93c1fb');
    const triangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, shade: number) => {
      const color = white.clone().lerp(blue, shade);
      for (const p of [a, b, c]) {
        points.push(p.x, p.y, p.z);
        colors.push(color.r, color.g, color.b);
      }
    };
    for (let i = 0; i < cells; i++) {
      for (let j = 0; j < cells; j++) {
        const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
        const shade = noise(i * 1.7, j * 1.3) * 0.75;
        if ((i + j) % 2) {
          triangle(a, c, b, shade);
          triangle(b, c, d, shade * 0.5);
        } else {
          triangle(a, c, d, shade);
          triangle(a, d, b, shade * 0.5);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    );
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    return mesh;
  }

  private listen(canvas: HTMLCanvasElement) {
    let down: { x: number; y: number } | null = null;
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      handler: (event: HTMLElementEventMap[K]) => void,
    ) => {
      canvas.addEventListener(type, handler);
      this.cleanup.push(() => canvas.removeEventListener(type, handler));
    };
    on('pointerdown', (e) => {
      down = e.button === 0 && e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
    });
    on('pointermove', (e) => {
      this.pointer = { x: e.clientX, y: e.clientY };
    });
    on('pointerleave', () => {
      this.pointer = null;
    });
    on('pointerup', (e) => {
      // Ťahanie posúva mapu, klik je len bez pohybu.
      if (!down || distance(down.x, down.y, e.clientX, e.clientY) > 6) return;
      this.pointer = { x: e.clientX, y: e.clientY };
      const { trek } = this.options.station();
      if (trek) {
        const box = canvas.getBoundingClientRect();
        const id = this.cave.roomAt(trek, e.clientX - box.left, e.clientY - box.top, box);
        if (id !== null) this.options.onRoom(id);
        return;
      }
      const id = this.ghost ? null : this.buildingUnder(e.clientX, e.clientY);
      if (id !== null) {
        this.options.onBuilding(id);
        return;
      }
      const tile = this.tileAt(e.clientX, e.clientY);
      if (tile) this.options.onTile(...this.corner(tile));
    });
    const observer = new ResizeObserver(() => this.resize());
    observer.observe(canvas.parentElement!);
    this.cleanup.push(() => observer.disconnect());
  }

  /** Pri stavaní vráti roh budovy so stredom pod kurzorom, inak samotné políčko. */
  private corner([x, z]: [number, number]): [number, number] {
    if (!this.ghost) return [Math.floor(x), Math.floor(z)];
    const { type } = this.ghost;
    const { w, d } = SPECS[type];
    return snap(this.options.station(), type, Math.round(x - w / 2), Math.round(z - d / 2));
  }

  private buildingUnder(clientX: number, clientY: number): number | null {
    const [hit] = this.ray(clientX, clientY).intersectObjects([...this.buildings.values()]);
    for (const [id, model] of this.buildings) {
      let one: THREE.Object3D | null = hit?.object ?? null;
      while (one && one !== model) one = one.parent;
      if (one) return id;
    }
    return null;
  }

  private ray(clientX: number, clientY: number) {
    const box = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2(
        ((clientX - box.left) / box.width) * 2 - 1,
        1 - ((clientY - box.top) / box.height) * 2,
      ),
      this.camera,
    );
    return ray;
  }

  private tileAt(clientX: number, clientY: number): [number, number] | null {
    const hit = this.ray(clientX, clientY).ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0)),
      new THREE.Vector3(),
    );
    return hit && [hit.x / TILE + MAP / 2, hit.z / TILE + MAP / 2];
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement.parentElement!;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    // Na výšku držanom telefóne sa meria podľa šírky, inak by bola základňa cez celý displej.
    const half = Math.max(VIEW / 2, (VIEW * 0.42 * h) / w);
    Object.assign(this.camera, {
      left: (-half * w) / h,
      right: (half * w) / h,
      // Na telefóne je hore viac panelov než dole, stred mapy preto patrí nižšie.
      top: w > 760 ? half : half * 1.25,
      bottom: w > 760 ? -half : -half * 0.75,
    });
    this.camera.updateProjectionMatrix();
    this.cave.resize(w, h);
  }

  private frame(time: number) {
    const seconds = Math.min(0.5, (time - this.last) / 1000);
    this.last = time;
    this.clock += seconds;
    this.options.onFrame(seconds);
    const s = this.options.station();
    this.controls.enabled = !s.trek;
    if (s.trek) {
      this.cave.draw(this.renderer, s.trek, seconds);
      this.placeMarkers();
      return;
    }

    const target = this.controls.target;
    const before = target.clone();
    target.clamp(new THREE.Vector3(-34, 0, -34), new THREE.Vector3(34, 0, 34));
    this.camera.position.add(target.clone().sub(before));
    this.controls.update();

    this.drawBuildings(s, seconds);
    this.drawVehicles(s, seconds);
    this.drawSites(s, seconds);
    this.drawChopper(s);
    this.drawPeople(s, seconds);
    this.drawRescued(s, seconds);
    this.drawWeather(s, seconds);
    this.drawGhost(s);
    this.drawSeason(s, seconds);
    MATERIALS.light.color.set('#fdf6d8').multiplyScalar(0.25 + 0.75 * power(s).efficiency);
    MATERIALS.beacon.color.set(this.clock % 1.4 < 0.7 ? '#ff3b30' : '#6d1a1a');

    // Otras potrasie obrazom, značky ostanú na mieste.
    this.placeMarkers();
    if (s.tremors !== this.tremors) this.shake = this.last > 0 && s.tremors > this.tremors ? 1 : 0;
    this.tremors = s.tremors;
    this.shake = Math.max(0, this.shake - seconds * 0.7);
    const jolt = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : this.shake;
    const kick = new THREE.Vector3(
      Math.sin(this.clock * 61),
      Math.sin(this.clock * 47),
      0,
    ).multiplyScalar(jolt * 0.45);
    this.camera.position.add(kick);
    this.renderer.render(this.scene, this.camera);
    this.camera.position.sub(kick);
  }

  private drawSeason(s: Station, seconds: number) {
    const goal = season(s).winter ? 1 : 0;
    this.dark += Math.max(-seconds * 0.25, Math.min(seconds * 0.25, goal - this.dark));
    const day = 1 - this.dark;
    this.sky.color.set('#6f92e0').lerp(new THREE.Color('#b0d0ff'), day);
    this.sky.intensity = 1.65 + 0.3 * day;
    this.sun.color.set('#9db8ff').lerp(new THREE.Color('#ffeedb'), day);
    this.sun.intensity = 0.55 + 2.35 * day;
    (this.scene.background as THREE.Color).set('#3c5590').lerp(new THREE.Color('#d6e9ff'), day);
  }

  /** Vypnutá budova zhasne okná. */
  private lights(model: THREE.Group, on: boolean) {
    if (model.userData.on === on) return;
    model.userData.on = on;
    const [from, to] = on ? [MATERIALS.unlit, MATERIALS.light] : [MATERIALS.light, MATERIALS.unlit];
    model.traverse((one) => {
      if (one instanceof THREE.Mesh && one.material === from) one.material = to;
    });
  }

  private drawBuildings(s: Station, seconds: number) {
    const seen = new Set<number>();
    const matrix = new THREE.Matrix4();
    let puff = 0;
    for (const b of s.buildings) {
      seen.add(b.id);
      let model = this.buildings.get(b.id);
      if (!model) {
        model = buildingModel(b.type);
        const { w, d } = SPECS[b.type];
        model.position.set(world(b.x + w / 2), 0, world(b.z + d / 2));
        this.buildings.set(b.id, model);
        this.scene.add(model);
      }
      model.scale.y = Math.max(0.03, b.built);
      if (b.built < 1) continue;
      const active = working(b);
      this.lights(model, active);
      if (b.upgrades.length > 0 && !model.getObjectByName('pennant')) model.add(pennant(b.type));
      const blades = model.getObjectByName('blades');
      if (blades && active && (!storm(s) || b.upgrades.includes('stormproof')))
        blades.rotation.z -= seconds * 2.6;
      const bit = model.getObjectByName('bit');
      if (bit && active && !solved(s) && !drillStop(s)) {
        bit.rotation.y += seconds * (s.drilling === 'full' ? 9 : 5);
        bit.position.y = -0.4 + Math.sin(this.clock * 1.5) * 0.25;
      }
      const chimney = model.getObjectByName('chimney');
      if (chimney && active && s.fuel > 0 && puff < 60) {
        const from = chimney.getWorldPosition(new THREE.Vector3());
        for (let i = 0; i < 6; i++) {
          const age = (this.clock * 0.28 + i / 6) % 1;
          matrix.makeScale(0.3 + age * 1.3, 0.3 + age * 1.3, 0.3 + age * 1.3);
          matrix.setPosition(
            from.x + age * 2.6,
            from.y + age * 3,
            from.z + Math.sin(i * 2 + age * 3) * 0.3,
          );
          // Obláčik na konci zmizne tým, že sa zase zmenší.
          if (age > 0.8) matrix.scale(new THREE.Vector3().setScalar((1 - age) * 5));
          this.smoke.setMatrixAt(puff++, matrix);
        }
      }
    }
    this.smoke.count = puff;
    this.smoke.instanceMatrix.needsUpdate = true;
    for (const [id, model] of this.buildings) {
      if (seen.has(id)) continue;
      this.scene.remove(model);
      this.buildings.delete(id);
    }
  }

  private turn(model: THREE.Object3D, dx: number, dz: number, amount: number) {
    if (dx * dx + dz * dz < 1e-9) return;
    const wanted = Math.atan2(-dz, dx);
    const off = Math.atan2(
      Math.sin(wanted - model.rotation.y),
      Math.cos(wanted - model.rotation.y),
    );
    model.rotation.y += off * Math.min(1, amount);
  }

  private drawVehicles(s: Station, seconds: number) {
    for (const v of s.vehicles) {
      let model = this.cats.get(v.id);
      if (!model) {
        model = snowcat();
        model.position.set(world(v.x), 0, world(v.z));
        this.cats.set(v.id, model);
        this.scene.add(model);
      }
      const x = world(v.x);
      const z = world(v.z);
      this.turn(model, x - model.position.x, z - model.position.z, seconds * 8);
      model.position.set(x, 0, z);
      model.getObjectByName('cargo')!.visible = v.mode === 'back';
    }
    for (const [id, model] of this.cats) {
      if (s.vehicles.some((v) => v.id === id)) continue;
      this.scene.remove(model);
      this.cats.delete(id);
    }
  }

  private drawSites(s: Station, seconds: number) {
    for (const [id, model] of this.finds) {
      const state = s.sites[id as 'cache'];
      model.visible =
        state === 'found' ||
        state === 'busy' ||
        (state === 'done' && ['wreck', 'camp', 'antenna'].includes(id));
    }
    this.shadowUnderIce.visible = s.sites.anomaly !== 'hidden';
    (this.shadowUnderIce.material as THREE.MeshBasicMaterial).opacity = 0.3 + s.drilled * 0.55;
    // Po dovŕtaní sa teleso pomaly vynorí.
    const goal = solved(s) ? 0.1 : -8;
    const y = this.saucer.position.y;
    this.saucer.visible = solved(s);
    this.saucer.position.set(
      this.shadowUnderIce.position.x,
      solved(s) ? Math.min(goal, Math.max(y, -3) + seconds * 0.8) : goal,
      this.shadowUnderIce.position.z,
    );
  }

  /** Zachránená výprava vychádza z telesa jeden po druhom a postaví sa pred neho. */
  private drawRescued(s: Station, seconds: number) {
    const { x, z } = this.shadowUnderIce.position;
    const count = s.saved + (s.twelfth === 'out' || s.twelfth === 'swapped' ? 1 : 0);
    this.rescued.forEach((model, i) => {
      const out = s.over === 'home' && i < count;
      if (!out) {
        model.visible = false;
        model.userData.walked = -i * 0.15;
        return;
      }
      const walked = (model.userData.walked = Math.min(1, model.userData.walked + seconds * 0.55));
      const angle = Math.PI / 4 + (i - (count - 1) / 2) * 0.19;
      const far = 1.5 + Math.max(0, walked) * (i % 2 ? 4.6 : 5.4);
      model.visible = walked > 0;
      model.position.set(
        x + Math.cos(angle) * far,
        walked < 1 ? Math.abs(Math.sin(this.clock * 9 + i)) * 0.06 : 0,
        z + Math.sin(angle) * far,
      );
      model.rotation.y = Math.PI / 2 - angle;
    });
  }

  private drawChopper(s: Station) {
    const pad = s.buildings.find((b) => b.type === 'pad')!;
    const t = s.time % RULES.supplyEvery;
    // V zime stojí zaparkovaný za obzorom, posledný let ešte stihne odletieť.
    const { winter, left: rest } = season(s);
    const grounded = upgraded(s, 'pad', 'lights')
      ? false
      : winter
        ? RULES.winter - rest > 25
        : rest < 10 && t > 30;
    const flight = 7;
    // 0 = na zemi, 1 = za obzorom.
    const out =
      t < 14
        ? 0
        : t < 14 + flight
          ? (t - 14) / flight
          : Math.min(1, (RULES.supplyEvery - t) / flight);
    const leaving = t < RULES.supplyEvery / 2;
    const up = Math.min(1, out * 4);
    const go = Math.max(0, out - 0.15) / 0.85;
    const side = leaving ? 1 : -1;
    this.chopper.position.set(
      world(pad.x + 1.5) + side * go * go * 95,
      1.2 + up * 9 + go * 10,
      world(pad.z + 1.5) - go * go * 70,
    );
    const heading = leaving ? 0.63 : -0.63;
    this.chopper.rotation.set(
      0,
      heading * Math.min(1, out * 5) - 0.6 * (1 - Math.min(1, out * 5)),
      -0.18 * Math.min(1, go * 4),
    );
    this.chopper.visible = out < 1 && !grounded;
    const spin = t > 11 && t < 14 ? (t - 11) / 3 : t < 3 ? 1 - t / 3 : out > 0 ? 1 : 0;
    this.chopper.getObjectByName('rotor')!.rotation.y += spin * 0.55;
  }

  private drawPeople(s: Station, seconds: number) {
    this.people.forEach(({ model, target }, i) => {
      model.visible = !storm(s);
      const dx = target.x - model.position.x;
      const dz = target.y - model.position.z;
      const left = Math.sqrt(dx * dx + dz * dz);
      if (left < 0.2) {
        // Občas sa vyberie k inej budove; chodí popred budovy, nie cez ne.
        if (Math.random() > seconds * 0.4) return;
        const b = s.buildings[Math.floor(Math.random() * s.buildings.length)]!;
        const { w, d } = SPECS[b.type];
        const next = new THREE.Vector2(
          world(b.x + Math.random() * w),
          world(b.z + d) + 0.6 + (i % 3) * 0.4,
        );
        if (this.freeWalk(s, model.position, next)) target.copy(next);
        return;
      }
      this.turn(model, dx, dz, seconds * 10);
      const move = Math.min(left, seconds * 1.1);
      model.position.x += (dx / left) * move;
      model.position.z += (dz / left) * move;
      model.position.y = Math.abs(Math.sin(this.clock * 9 + i)) * 0.06;
    });
  }

  private freeWalk(s: Station, from: THREE.Vector3, to: THREE.Vector2) {
    for (let i = 0; i <= 24; i++) {
      const x = (from.x + ((to.x - from.x) * i) / 24) / TILE + MAP / 2;
      const z = (from.z + ((to.y - from.z) * i) / 24) / TILE + MAP / 2;
      if (height(x, z) > 0.1) return false;
      if (
        s.buildings.some(
          (b) => x > b.x && x < b.x + SPECS[b.type].w && z > b.z && z < b.z + SPECS[b.type].d,
        )
      )
        return false;
    }
    return true;
  }

  private drawWeather(s: Station, seconds: number) {
    const wild = storm(s);
    const positions = this.snow.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < FLAKES; i++) {
      let x = positions.getX(i) + seconds * (wild ? 34 : 2.5);
      let y = positions.getY(i) - seconds * (wild ? 14 : 4);
      if (y < 0) y += 40;
      if (x > 50) x -= 100;
      positions.setX(i, x);
      positions.setY(i, y);
    }
    positions.needsUpdate = true;
    this.snow.geometry.setDrawRange(0, wild ? FLAKES : FLAKES / 3);
    (this.snow.material as THREE.PointsMaterial).size = wild ? 5 : 3;
    this.snow.position.set(this.controls.target.x, 0, this.controls.target.z);
  }

  private drawGhost(s: Station) {
    if (!this.ghost) return;
    const { type, model, plate } = this.ghost;
    const tile = this.pointer && this.tileAt(this.pointer.x, this.pointer.y);
    model.visible = plate.visible = tile !== null;
    if (!tile) return;
    const [x, z] = this.corner(tile);
    const { w, d } = SPECS[type];
    model.position.set(world(x + w / 2), 0, world(z + d / 2));
    plate.position.set(world(x + w / 2), 0.28, world(z + d / 2));
    const problem = placeProblem(s, type, x, z);
    (plate.material as THREE.MeshBasicMaterial).color.set(problem ? '#e0342c' : '#2fbf71');
    if (problem !== this.problem) this.options.onGhost(problem);
    this.problem = problem;
  }

  private placeMarkers() {
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement;
    const point = new THREE.Vector3();
    // Okraje, ktoré zakrývajú panely; na úzkej obrazovke je úloha hore, nie vľavo.
    const wide = w > 760;
    const panel = this.renderer.domElement.parentElement?.querySelector('aside');
    const side = wide ? 370 : 80;
    const above = wide ? 140 : (panel?.getBoundingClientRect().bottom ?? 270) + 60;
    const foot = this.renderer.domElement.parentElement?.querySelector('footer');
    const below = Math.min(h - 150, (foot?.getBoundingClientRect().top ?? h) - 10);
    const taken: { left: number; top: number; w: number; h: number }[] = [];
    for (const { element, x, y, z, pinned, cave } of this.markers.values()) {
      if (cave) point.set(x, y, z).project(this.cave.camera);
      else point.set(world(x), y, world(z)).project(this.camera);
      const outside = Math.abs(point.x) > 1 || Math.abs(point.y) > 1;
      const label = { w: element.offsetWidth, h: element.offsetHeight };
      // Na telefóne je panel cez celú šírku, značka pod ním by len prekážala.
      const covered = !wide && ((1 - point.y) / 2) * h - label.h < above - 60;
      element.style.visibility = (outside || covered) && !pinned && !cave ? 'hidden' : '';
      // Značka mimo obrazu ostane pri okraji a ukazuje smer.
      const held = pinned || cave;
      const px = ((point.x + 1) / 2) * w;
      const py = ((1 - point.y) / 2) * h;
      const left = held
        ? Math.min(w - 84, Math.max(side, px))
        : Math.min(w - label.w / 2 - 4, Math.max(label.w / 2 + 4, px));
      // V jaskyni musí byť celý štítok pod panelom, inak sa naň nedá ťuknúť.
      const under = cave && !wide ? above - 60 + label.h + 6 : above;
      let top = held ? Math.min(cave ? h - 20 : below, Math.max(under, py)) : py;
      // Štítky sa nesmú prekryť, inak sa na ten spodný nedá ťuknúť.
      if (held || !(outside || covered)) {
        const size = { w: label.w, h: label.h + 4 };
        for (const one of [...taken].sort((a, b) => a.top - b.top))
          if (
            Math.abs(one.left - left) < (one.w + size.w) / 2 &&
            top > one.top - one.h &&
            top - size.h < one.top
          )
            top = one.top + size.h;
        taken.push({ left, top, ...size });
      }
      element.style.transform = `translate(${left}px, ${top}px) translate(-50%, -100%)`;
    }
  }
}
