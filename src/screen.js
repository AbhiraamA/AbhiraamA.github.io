// The look. The 3D scene is drawn small, then this pass puts it over a sky,
// rounds every color to 5 bits per channel and hides the steps with an
// ordered dither. That is how 16-bit framebuffers were shown in the late 90s.
import * as THREE from 'three';

const fragmentShader = /* glsl */ `
  uniform sampler2D scene;
  uniform vec3 skyTop, skyLow;
  uniform vec2 size;
  uniform vec4 fade;      // xy: direction, zw: where the scene dissolves in
  uniform vec2 bar;       // and where it dissolves out, under the menu bar
  uniform float stars, turn, time, snow, rain;

  float bayer(vec2 p) {   // 4x4 ordered dither, 0..1
    vec2 a = mod(floor(p), 2.0), b = mod(floor(p / 2.0), 2.0);
    float fine = mod(2.0 * a.x + 3.0 * a.y, 4.0);
    float wide = mod(2.0 * b.x + 3.0 * b.y, 4.0);
    return (4.0 * fine + wide + 0.5) / 16.0;
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  // One layer of falling things: a grid of cells, each holding one flake or drop
  float falling(vec2 p, vec2 cell, float speed, float lean, vec2 size) {
    p.y += time * speed; p.x += time * lean + (size.y < 2.5 ? sin(time * 0.9 + p.y * 0.05) * 3.0 : 0.0);
    vec2 id = floor(p / cell), at = mod(p, cell), spot = floor(vec2(hash(id), hash(id + 9.1)) * (cell - size));
    vec2 inside = step(spot, at) * step(at, spot + size - 0.01);
    return inside.x * inside.y;
  }
  vec3 toSRGB(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  void main() {
    vec2 p = gl_FragCoord.xy, uv = p / size;
    float d = bayer(p);

    vec3 sky = mix(skyLow, skyTop, smoothstep(0.0, 1.0, uv.y));
    vec2 q = floor(p + vec2(turn * size.x * 0.4, 0.0));
    float star = step(0.9982, hash(q)) * stars * smoothstep(0.25, 0.7, uv.y);
    sky += star * (0.35 + 0.5 * hash(q + 7.0));

    vec4 s = texture2D(scene, uv);
    vec3 color = s.a > 0.0 ? toSRGB(s.rgb / s.a) : sky;
    float seen = smoothstep(fade.z, fade.w, dot(uv, fade.xy));
    seen *= 1.0 - smoothstep(bar.x, bar.y, uv.y);
    color = mix(sky, color, s.a * step(d, seen));

    // Weather stays faint, so the words on top are never in a blizzard
    if (snow > 0.01) {
      float flakes = falling(p, vec2(37.0, 31.0), 11.0, 3.0, vec2(1.0)) * 0.55 + falling(p + 50.0, vec2(53.0, 47.0), 17.0, 5.0, vec2(2.0)) * 0.6;
      color = mix(color, vec3(0.97, 0.98, 1.0), min(1.0, flakes) * snow);
    }
    if (rain > 0.01) {
      color = mix(color, vec3(dot(color, vec3(0.33))) * vec3(0.94, 0.97, 1.02), 0.28 * rain);
      float drops = falling(p, vec2(29.0, 61.0), 150.0, -14.0, vec2(1.0, 5.0)) + falling(p + 31.0, vec2(43.0, 83.0), 190.0, -18.0, vec2(1.0, 7.0));
      color = mix(color, vec3(0.86, 0.92, 1.0), min(1.0, drops) * 0.32 * rain);
    }

    color = floor(color * 31.0 + d) / 31.0;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createScreen(renderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, samples: 4,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  });
  const uniforms = {
    scene: { value: target.texture },
    skyTop: { value: new THREE.Vector3() },
    skyLow: { value: new THREE.Vector3() },
    size: { value: new THREE.Vector2() },
    fade: { value: new THREE.Vector4(1, 0, 0.3, 0.5) },
    bar: { value: new THREE.Vector2(0.84, 0.95) },
    stars: { value: 0 },
    turn: { value: 0 },
    time: { value: 0 },
    snow: { value: 0 },
    rain: { value: 0 },
  };
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms, fragmentShader, depthTest: false, depthWrite: false,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    }),
  );
  quad.frustumCulled = false;
  const stage = new THREE.Scene().add(quad);
  const flat = new THREE.Camera();

  return {
    uniforms,
    resize(w, h) {
      target.setSize(w, h);
      uniforms.size.value.set(w, h);
    },
    render(scene, camera) {
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(stage, flat);
    },
  };
}
