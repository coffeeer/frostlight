import * as THREE from 'three';

export const HORIZON = new THREE.Color(0x06183a);

// Azimuth is measured from the camera's default view direction (-z), so the
// curtain centres below land in the upper-left and upper-right of the frame.
const CURTAINS = [
  { az: -0.5, width: 0.24, base: 0.19, seed: 1.7, gain: 0.75 },
  { az: 0.46, width: 0.3, base: 0.16, seed: 4.3, gain: 1.0 },
];

export class Sky {
  constructor(scene) {
    this.uniforms = {
      uTime: { value: 0 },
      uHorizon: { value: HORIZON },
      uCurtain: { value: CURTAINS.map((c) => new THREE.Vector4(c.az, c.width, c.base, c.seed)) },
      uGain: { value: CURTAINS.map((c) => c.gain) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        varying vec3 vWPos;
        void main(){
          vWPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWPos, 1.0);
        }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uHorizon;
        uniform vec4 uCurtain[${CURTAINS.length}]; uniform float uGain[${CURTAINS.length}];
        varying vec3 vWPos;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
        }
        void main(){
          vec3 d = normalize(vWPos - cameraPosition);
          float el = asin(clamp(d.y, -1.0, 1.0));
          float az = atan(d.x, -d.z);

          vec3 zenith = vec3(0.004, 0.012, 0.035);
          vec3 col = mix(uHorizon, zenith, smoothstep(0.0, 0.45, el));
          col += vec3(0.02, 0.06, 0.16) * exp(-abs(el) * 18.0);

          vec2 sp = vec2(az, el) * 220.0;
          vec2 cell = floor(sp);
          float s = h21(cell);
          float star = step(0.985, s) * (1.0 - smoothstep(0.05, 0.35, length(fract(sp) - 0.5)));
          col += vec3(0.8, 0.88, 1.0) * star * (0.5 + 0.5 * sin(uTime * (1.0 + s * 3.0) + s * 60.0)) * smoothstep(0.03, 0.12, el);

          float t = uTime;
          for (int i = 0; i < ${CURTAINS.length}; i++) {
            vec4 c = uCurtain[i];
            float wx = az - c.x;
            float along = exp(-wx * wx / (c.y * c.y));
            float base = c.z + 0.07 * sin(wx * 9.0 + t * 0.12 + c.w) + 0.025 * sin(wx * 17.0 - t * 0.21 + c.w * 2.0);
            float h = el - base;
            float body = smoothstep(-0.012, 0.004, h) * exp(-max(h, 0.0) / 0.075);
            float rays = 0.35 + 0.65 * noise(vec2(wx * 55.0 + t * 0.25 + c.w * 9.0, t * 0.15));
            rays *= 0.6 + 0.4 * noise(vec2(wx * 9.0 - t * 0.08, c.w));
            vec3 green = vec3(0.1, 1.0, 0.55);
            vec3 cyan = vec3(0.1, 0.55, 1.0);
            vec3 violet = vec3(0.55, 0.2, 1.0);
            vec3 tint = mix(green, cyan, smoothstep(0.0, 0.05, h));
            tint = mix(tint, violet, smoothstep(0.05, 0.13, h));
            col += tint * body * along * rays * uGain[i] * 1.1;
          }

          float ridge = 0.016 + 0.009 * sin(az * 9.0 + 1.3) + 0.008 * sin(az * 23.0) + 0.012 * noise(vec2(az * 30.0, 0.5));
          float mountain = 1.0 - smoothstep(ridge - 0.002, ridge + 0.002, el);
          col = mix(col, uHorizon * 0.55 + vec3(0.0, 0.01, 0.03), mountain);

          gl_FragColor = vec4(col, 1.0);
        }`,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), mat);
    this.mesh.renderOrder = -1;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(t) {
    this.uniforms.uTime.value = t;
  }
}
