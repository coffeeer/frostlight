import * as THREE from 'three';

export function isSmallScreen() {
  return Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches;
}

/**
 * Fits the camera, render size and truck parking spot to the viewport and the
 * dock. `scalables` get the pixel-per-unit scale their point sprites need.
 */
export function createLayout({ stage, quality, camBase, camLook, dock, snow, truck, scalables }) {
  const { renderer, composer, bloom, camera } = stage;

  return function layout() {
    const w = innerWidth;
    const h = innerHeight;
    const aspect = w / h;
    const small = isSmallScreen();
    const shortScreen = h <= 560;

    const q = quality.current;
    const pr0 = Math.min(devicePixelRatio || 1, small ? 1.5 : 2, q.pixelRatio);
    renderer.setPixelRatio(pr0);
    composer.setPixelRatio(pr0);
    snow.quality = q.snow * (small ? 0.7 : 1);

    camera.aspect = aspect;
    const dist = Math.max(19, 11.5 / aspect + 3) + (shortScreen ? 2 : 0);
    camBase.set(0, 5.2 + (dist - 19) * 0.12, dist);

    const dr = dock.getBoundingClientRect();
    if (shortScreen) {
      camera.setViewOffset(w, h, 0, Math.round(dr.height * 0.45), w, h);
    } else if (w < 1000) {
      camera.setViewOffset(w, h, Math.round((w - dr.left) * 0.5), 0, w, h);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    const pr = renderer.getPixelRatio();
    const scale = (h * pr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    for (const s of scalables) s.setScale(scale);

    camera.position.copy(camBase);
    camera.lookAt(camLook);
    camera.updateMatrixWorld();
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(aspect < 0.8 ? -0.2 : -0.6, shortScreen ? -0.45 : aspect < 0.8 ? -0.84 : -0.8), camera);
    truck.group.scale.setScalar(aspect < 0.8 ? 0.58 : 0.8);
    const t = -rc.ray.origin.y / rc.ray.direction.y;
    const p = rc.ray.at(t, new THREE.Vector3());
    p.z = Math.min(p.z, camBase.z - 8);
    p.x = Math.max(p.x, -16);
    const clear = 6.2;
    if (Math.hypot(p.x, p.z) < clear) p.x = -Math.sqrt(Math.max(0, clear * clear - p.z * p.z));
    p.y = 0;
    truck.setParking(p);
  };
}
