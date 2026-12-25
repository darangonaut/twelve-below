import * as THREE from 'three';
import type { BuildingType } from '@/game/data';
import { buildingModel } from './models';

/** Nakreslí modely do obrázkov s priehľadným pozadím. */
export function snapshot(
  models: Record<string, THREE.Group>,
  width: number,
  height: number,
  /** Vyplní obrázok modelom až po okraj; budovy majú radšej spoločnú mierku. */
  tight = false,
): Record<string, string> {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(width, height, false);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const result: Record<string, string> = {};
  for (const [key, model] of Object.entries(models)) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#8fb8ee', 2.4));
    const sun = new THREE.DirectionalLight('#fff3df', 2.6);
    sun.position.set(-3, 6, 5);
    scene.add(sun, model);
    const box = new THREE.Box3().setFromObject(model);
    const middle = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const half = Math.max(size.y * 0.5 + (size.x + size.z) * 0.18, (size.x + size.z) * 0.29);
    const wide = (half * width) / height;
    Object.assign(camera, { left: -wide, right: wide, top: half, bottom: -half });
    camera.position.set(middle.x + 20, middle.y + 17, middle.z + 20);
    camera.lookAt(middle);
    camera.updateProjectionMatrix();
    if (tight) {
      camera.updateMatrixWorld();
      const seen = new THREE.Box3();
      const point = new THREE.Vector3();
      model.updateMatrixWorld(true);
      model.traverse((one) => {
        if (!(one instanceof THREE.Mesh)) return;
        const at = (one.geometry as THREE.BufferGeometry).getAttribute('position');
        for (let i = 0; i < at.count; i++)
          seen.expandByPoint(
            point
              .fromBufferAttribute(at as THREE.BufferAttribute, i)
              .applyMatrix4(one.matrixWorld)
              .applyMatrix4(camera.matrixWorldInverse),
          );
      });
      const spread = seen.getSize(new THREE.Vector3());
      const at = seen.getCenter(new THREE.Vector3());
      const tall = Math.max(spread.y, (spread.x * height) / width) * 0.53;
      const broad = (tall * width) / height;
      Object.assign(camera, {
        left: at.x - broad,
        right: at.x + broad,
        top: at.y + tall,
        bottom: at.y - tall,
      });
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
    result[key] = canvas.toDataURL();
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return result;
}

export const thumbnails = (types: readonly BuildingType[]) =>
  snapshot(Object.fromEntries(types.map((type) => [type, buildingModel(type)])), 176, 132);
