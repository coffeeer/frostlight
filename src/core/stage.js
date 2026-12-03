import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** Renderer, scene, camera, lights and the bloom post-processing chain. */
export function createStage(container, horizon) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = horizon.clone();
  scene.fog = new THREE.FogExp2(horizon, 0.022);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;

  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 200);

  scene.add(new THREE.HemisphereLight(0x3a5a9a, 0x06101f, 0.7));
  const moon = new THREE.DirectionalLight(0xaec4ff, 0.75);
  moon.position.set(-9, 16, 8);
  moon.castShadow = true;
  moon.shadow.camera.left = -16;
  moon.shadow.camera.right = 16;
  moon.shadow.camera.top = 16;
  moon.shadow.camera.bottom = -16;
  moon.shadow.camera.far = 50;
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.03;
  scene.add(moon);
  const rim = new THREE.DirectionalLight(0x5fd8c0, 0.3);
  rim.position.set(10, 6, -10);
  scene.add(rim);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.9, 0, 0.86);
  bloom.compositeMaterial.uniforms.bloomFactors.value = [1.0, 0.8, 0.55, 0.3, 0.12];
  // UnrealBloom's blur uses sigma = radius and truncates at the radius, so the
  // kernel edge still has ~60% weight and bright points bloom into squares.
  // Re-derive the coefficients with a tighter sigma → round, soft glows.
  [3, 5, 7, 9, 11].forEach((r, i) => {
    const m = bloom.separableBlurMaterials[i];
    if (!m?.uniforms.gaussianCoefficients) return;
    const sigma = r / 2.6;
    m.uniforms.gaussianCoefficients.value = Array.from({ length: r }, (_, k) => Math.exp((-0.5 * k * k) / (sigma * sigma)));
  });
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function setShadowSize(size) {
    moon.castShadow = size > 0;
    if (size > 0 && moon.shadow.mapSize.x !== size) {
      moon.shadow.mapSize.setScalar(size);
      moon.shadow.map?.dispose();
      moon.shadow.map = null;
    }
  }

  return { renderer, scene, camera, composer, bloom, setShadowSize };
}
