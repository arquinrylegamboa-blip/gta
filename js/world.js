import * as THREE from 'three';
import { createCar, createCharacter, createFlamingo } from './entities.js';

export const WORLD = {
  xMin: -178, xMax: 142, zMin: -178, zMax: 178,
  oceanX: 150, beachX: 121,
  roadsX: [-150, -100, -50, 0, 50, 100],
  roadsZ: [-150, -100, -50, 0, 50, 100, 150],
  blockCentersX: [-125, -75, -25, 25, 75],
  blockCentersZ: [-125, -75, -25, 25, 75, 125],
  marina: new THREE.Vector3(181, 0, 125),
  club: new THREE.Vector3(-75, 0, 5),
  startCar: new THREE.Vector3(100, 0, 4),
  startPlayer: new THREE.Vector3(104.2, 0, 4),
  landmarks: {
    club: { name: 'NEON PALMS', x: -75, z: 6, color: '#ff5e9e' },
    marina: { name: 'MARINA 9', x: 181, z: 125, color: '#ffd36b' },
    hotel: { name: 'THE TIDES', x: 112, z: 25, color: '#6cf4ff' },
    wheel: { name: 'STARDUST WHEEL', x: -125, z: 75, color: '#b78cff' },
    pier: { name: 'VICE PIER', x: 165, z: 125, color: '#ff8d63' },
  },
};

const STYLES = [
  { base: 0xf1dfc9, trim: 0xdfc6ae, neon: 0xff4d8d, roof: 0xa8897d, warm: true },
  { base: 0xffc7cd, trim: 0xeb9aa9, neon: 0x59f7ee, roof: 0x996477, warm: false },
  { base: 0x2b2949, trim: 0x3c365e, neon: 0x53edff, roof: 0x181629, warm: false },
  { base: 0xf3cf86, trim: 0xd7a85e, neon: 0xff6b57, roof: 0x80653d, warm: true },
  { base: 0x9dd5c7, trim: 0x6bb4a9, neon: 0xff4d9d, roof: 0x416a67, warm: true },
  { base: 0x6c5a90, trim: 0x8c76b2, neon: 0xffc957, roof: 0x392d52, warm: false },
  { base: 0xedd8d0, trim: 0xc9a8a1, neon: 0x6fffe0, roof: 0x8b6364, warm: true },
  { base: 0x34374f, trim: 0x50516e, neon: 0xff477e, roof: 0x1d1d2e, warm: false },
];

const NEON_COLORS = [0xff3d8e, 0x50f7e8, 0xffd15e, 0x8d6bff, 0x5fb8ff];

const rnd = (seed => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
})(19860704);
const r = (a, b) => a + rnd() * (b - a);
const ri = (a, b) => Math.floor(r(a, b + 1));
const pick = arr => arr[Math.floor(rnd() * arr.length)];

function boxBatchMap() {
  return new Map();
}
function pushBox(batches, color, x, y, z, w, h, d, ry = 0) {
  let b = batches.get(color);
  if (!b) { b = []; batches.set(color, b); }
  b.push({ x, y, z, w, h, d, ry });
}
function buildBoxBatches(parent, batches) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mats = new Map();
  for (const [color, list] of batches) {
    const material = new THREE.MeshStandardMaterial({ color, roughness: .74, metalness: .05, flatShading: true });
    mats.set(color, material);
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    const dummy = new THREE.Object3D();
    list.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.ry, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = true;
    parent.add(mesh);
  }
  return mats;
}

function buildPlaneBatches(parent, transforms, material) {
  if (!transforms.length) return null;
  const geo = new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.InstancedMesh(geo, material, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach((t, i) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
    dummy.scale.set(t.w, t.h, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  parent.add(mesh);
  return mesh;
}

/* ———————————————— sign painter ———————————————— */
function signTexture(text, color, opts = {}) {
  const vertical = !!opts.vertical;
  const cw = vertical ? 180 : 640;
  const ch = vertical ? Math.max(300, text.length * 105) : 220;
  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  const fontSize = vertical ? 82 : Math.min(128, 610 / Math.max(4, text.length));
  ctx.clearRect(0, 0, cw, ch);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${fontSize}px Bebas, Impact, sans-serif`;
  const glow = opts.glow ?? color;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 28;
  ctx.fillStyle = color;
  if (vertical) {
    const chars = [...text];
    const step = ch / (chars.length + .25);
    chars.forEach((c, i) => {
      ctx.fillText(c, cw / 2, step * (i + .65));
      ctx.fillText(c, cw / 2, step * (i + .65));
    });
  } else {
    ctx.letterSpacing = '8px';
    ctx.fillText(text, cw / 2, ch / 2 + 2);
    ctx.fillText(text, cw / 2, ch / 2 + 2);
  }
  if (opts.sub) {
    ctx.shadowBlur = 10;
    ctx.font = '500 18px Outfit, sans-serif';
    ctx.fillStyle = 'rgba(255,245,225,.8)';
    ctx.fillText(opts.sub, cw / 2, ch - 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { texture: tex, aspect: cw / ch };
}

function addSign(parent, text, color, x, y, z, opts = {}) {
  const { texture, aspect } = signTexture(text, color, opts);
  const h = opts.height ?? 3.2;
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(h * aspect, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = opts.ry ?? 0;
  parent.add(mesh);
  return mesh;
}

/* ———————————————— sky ———————————————— */
function makeSky(scene) {
  const uniforms = {
    uTime: { value: 0 },
    uTop: { value: new THREE.Color(0x170d3d) },
    uMid: { value: new THREE.Color(0x7f3c82) },
    uHorizon: { value: new THREE.Color(0xff9a78) },
    uSun: { value: new THREE.Vector3(0.75, 0.11, 0.55).normalize() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSun;
      varying vec3 vWorld;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0; float a = 0.5;
        for (int i=0;i<5;i++){ v += a*noise(p); p *= 2.03; a *= .5; }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorld - cameraPosition);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.155, h));
        col = mix(col, uTop, smoothstep(0.10, 0.62, h));

        float sunDot = max(dot(dir, uSun), 0.0);
        float disc = smoothstep(0.9986, 0.9994, sunDot);
        col += vec3(1.0, 0.56, 0.26) * pow(sunDot, 92.0) * 1.6;
        col += vec3(1.0, 0.35, 0.22) * pow(sunDot, 9.0) * 0.22;
        col = mix(col, vec3(1.0, 0.89, 0.63), disc * .92);

        float angle = atan(dir.z, dir.x);
        vec2 cp = vec2(angle * 2.2 + uTime * .0015, h * 7.0);
        float cl = fbm(cp * 2.0 + vec2(0.0, 5.3));
        cl = smoothstep(.53, .76, cl);
        float band = smoothstep(.012, .07, h) * (1.0 - smoothstep(.16, .34, h));
        col = mix(col, vec3(1.0, 0.47, 0.56), cl * band * .46);
        float cl2 = smoothstep(.58, .8, fbm(cp * 4.5 + 2.0));
        col = mix(col, vec3(0.43, 0.19, 0.44), cl2 * band * .18);

        float star = step(.995, hash(floor(dir.xz * 480.0))) * smoothstep(.48, .85, h);
        col += vec3(0.7, .8, 1.0) * star * .55;

        col = mix(col, uHorizon, smoothstep(.02, -.08, dir.y) * .7);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 20), material);
  sky.renderOrder = -20;
  scene.add(sky);
  return { mesh: sky, uniforms };
}

/* ———————————————— ocean ———————————————— */
function makeOcean(scene) {
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x15285e) },
    uShallow: { value: new THREE.Color(0x138e9c) },
    uSky: { value: new THREE.Color(0xff8a83) },
    uFog: { value: new THREE.Color(0x6e466f) },
  };
  const geo = new THREE.PlaneGeometry(1100, 1200, 90, 90);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms,
    fog: false,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x*.16 + uTime*.9) * .12;
        float w2 = sin(p.z*.22 - uTime*1.25 + p.x*.07) * .08;
        float w3 = sin((p.x+p.z)*.35 + uTime*1.8) * .035;
        p.y += w1 + w2 + w3;
        vWave = w1 + w2 + w3;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep, uShallow, uSky, uFog;
      varying vec3 vWorld;
      varying float vWave;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(3.17,9.13)))*45758.5); }
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 2.3);
        float dist = length(vWorld.xz - cameraPosition.xz);
        float nearShore = smoothstep(310.0, 90.0, vWorld.x);
        vec3 col = mix(uDeep, uShallow, nearShore * .72);
        col = mix(col, uSky, fres * .44);
        float ripple = sin(vWorld.x*.55 + uTime*.9) * sin(vWorld.z*.36 - uTime*.7);
        float glint = pow(max(ripple, 0.0), 16.0) * .18;
        float shimmer = step(.985, hash(floor(vec2(vWorld.x*.7, vWorld.z*1.4) + uTime*.08))) * .45;
        col += vec3(1.0, .58, .36) * (glint + shimmer * nearShore);
        float foam = smoothstep(.5, .98, sin(vWorld.z*.7 + uTime*1.2 + vWorld.x*.25)) * smoothstep(170.0, 148.0, vWorld.x) * (1.0 - smoothstep(140.0, 120.0, vWorld.x));
        col = mix(col, vec3(1.0, .83, .76), foam * .38);
        float horizonFog = smoothstep(260.0, 650.0, dist);
        col = mix(col, uFog, horizonFog * .82 + fres * .12);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const ocean = new THREE.Mesh(geo, material);
  ocean.position.set(630, -.08, 0);
  scene.add(ocean);
  return { mesh: ocean, uniforms };
}

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,220,160,1)');
  grd.addColorStop(.24, 'rgba(255,170,100,.7)');
  grd.addColorStop(1, 'rgba(255,120,80,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeNoiseTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#18161f';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    const v = 8 + Math.random() * 18;
    ctx.fillStyle = `rgba(${v + 18},${v + 14},${v + 27},${.15 + Math.random() * .38})`;
    const s = 1 + Math.random() * 3;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, s, s);
  }
  for (let i = 0; i < 16; i++) {
    ctx.strokeStyle = `rgba(90,80,110,${.03 + Math.random() * .06})`;
    ctx.lineWidth = .7 + Math.random();
    ctx.beginPath();
    let x = Math.random() * 256, y = Math.random() * 256;
    ctx.moveTo(x, y);
    for (let j = 0; j < 5; j++) { x += (Math.random() - .5) * 55; y += (Math.random() - .5) * 55; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(23, 23);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeRadialTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grd = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,.95)');
  grd.addColorStop(.3, 'rgba(255,255,255,.42)');
  grd.addColorStop(.7, 'rgba(255,255,255,.08)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function addNeonPools(scene) {
  const tex = makeRadialTexture();
  const colors = [0xff3f8c, 0x4df5e7, 0xffc75d, 0x8b62ff, 0xff7a52];
  const entries = [];
  for (let ix = 0; ix < WORLD.blockCentersX.length; ix++) {
    for (let iz = 0; iz < WORLD.blockCentersZ.length; iz++) {
      const x = WORLD.blockCentersX[ix], z = WORLD.blockCentersZ[iz];
      if (rnd() < .42) continue;
      entries.push({ x: x + r(-11, 11), z: z + 18.7, color: colors[(ix + iz) % colors.length], size: r(8, 15), op: r(.1, .22) });
      if (rnd() > .55) entries.push({ x: x + 18.7, z: z + r(-11, 11), color: colors[(ix + iz + 2) % colors.length], size: r(7, 13), op: r(.08, .18) });
    }
  }
  for (let z = -160; z < 160; z += 31) {
    entries.push({ x: 124.5, z, color: colors[(z + 500) % colors.length], size: r(7, 12), op: r(.08, .16) });
  }
  for (const e of entries) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: tex, color: e.color, transparent: true, opacity: e.op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = r(0, Math.PI);
    m.scale.set(e.size, e.size, 1);
    m.position.set(e.x, .045, e.z);
    m.renderOrder = 3;
    scene.add(m);
  }
}

/* ———————————————— palms ———————————————— */
function makePalmLeafGeometry() {
  const segments = 4;
  const verts = [];
  const uvs = [];
  const idx = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const width = Math.sin((1 - t) * Math.PI * .72) * .35 + .035;
    const z = t * 4.25;
    const y = -Math.pow(t, 1.65) * 1.15;
    verts.push(-width, y, z, width, y, z);
    uvs.push(0, t, 1, t);
    if (i < segments) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function addPalms(scene, positions) {
  const trunkGeo = new THREE.CylinderGeometry(.16, .31, 5.2, 5);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d5141, roughness: .95, flatShading: true });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const dummy = new THREE.Object3D();
  const leavesByColor = [new THREE.MeshStandardMaterial({ color: 0x2c705e, roughness: .86, side: THREE.DoubleSide, flatShading: true }), new THREE.MeshStandardMaterial({ color: 0x3a8765, roughness: .84, side: THREE.DoubleSide, flatShading: true })];
  const frondGeo = makePalmLeafGeometry();
  const fronds = [[], []];
  positions.forEach((p, i) => {
    const scale = p.scale ?? r(.82, 1.22);
    dummy.position.set(p.x, 2.6 * scale, p.z);
    dummy.rotation.set(r(-.05, .05), r(0, Math.PI * 2), r(-.05, .05));
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);
    const n = 7;
    for (let f = 0; f < n; f++) {
      const a = (f / n) * Math.PI * 2 + r(-.2, .2);
      const tally = 5.2 * scale + .18;
      fronds[i % 2].push({ x: p.x, y: tally, z: p.z, ry: a, rx: r(.12, .4), s: scale * r(.8, 1.12) });
    }
  });
  scene.add(trunkMesh);
  fronds.forEach((list, k) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(frondGeo, leavesByColor[k], list.length);
    list.forEach((f, i) => {
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(f.rx, f.ry, 0);
      dummy.scale.set(f.s, f.s, f.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  });
}

function addBeachDetails(scene, batches, glowPositions) {
  // umbrellas + towels
  const colors = [0xff5b8d, 0x43e1d4, 0xffcf5e, 0x7e67ff, 0xff8d5b];
  for (let i = 0; i < 17; i++) {
    const x = r(125, 143);
    const z = r(-160, 160);
    const color = pick(colors);
    pushBox(batches, 0x8d6a55, x, 1.6, z, .05, 3.2, .05);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.3, .8, 8), new THREE.MeshStandardMaterial({ color, roughness: .76, flatShading: true, side: THREE.DoubleSide }));
    canopy.position.set(x, 3.25, z);
    canopy.rotation.z = r(-.06, .06);
    scene.add(canopy);
    const towel = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.2), new THREE.MeshStandardMaterial({ color: pick(colors), roughness: .9, side: THREE.DoubleSide }));
    towel.rotation.x = -Math.PI / 2;
    towel.rotation.z = r(-.5, .5);
    towel.position.set(x + r(-1, 1), .16, z + r(1, 2.2));
    scene.add(towel);
  }

  // lifeguard towers
  for (const z of [-110, -28, 66, 142]) {
    const x = 138.4;
    const hut = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0xd6a675, roughness: .8, flatShading: true });
    const pink = new THREE.MeshStandardMaterial({ color: 0xff6592, roughness: .7, flatShading: true });
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(.15, 2.8, .15), wood);
      post.position.set(dx * 1.25, 1.4, dz * 1.2);
      hut.add(post);
    }
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.5, 2.8), pink);
    cabin.position.y = 3.3;
    hut.add(cabin);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.5, .75, 4), new THREE.MeshStandardMaterial({ color: 0xfff0d2, flatShading: true }));
    roof.position.y = 4.4;
    roof.rotation.y = Math.PI / 4;
    hut.add(roof);
    hut.position.set(x, 0, z);
    hut.rotation.y = -.18;
    scene.add(hut);
  }

  // beach showers / bins
  for (let i = 0; i < 14; i++) {
    const z = r(-160, 160);
    pushBox(batches, 0x4b4660, r(123, 130), .55, z, .55, 1.1, .55);
  }
  // shoreline foam strips (subtle)
  for (let i = 0; i < 4; i++) {
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 360), new THREE.MeshBasicMaterial({ color: 0xffe4d0, transparent: true, opacity: .12 + i * .025, depthWrite: false }));
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(148.6 - i * 1.3, .03, 0);
    scene.add(foam);
  }
}

function addStreetLights(scene, glowPositions) {
  const positions = [];
  for (const x of WORLD.roadsX) {
    for (const z of WORLD.roadsZ) {
      if (x > 110) continue;
      positions.push({ x: x + 7.8, z: z + 7.8 }, { x: x - 7.8, z: z - 7.8 });
    }
  }
  // beach promenade
  for (let z = -165; z <= 165; z += 22) positions.push({ x: 123.6, z, beach: true });
  const poleGeo = new THREE.CylinderGeometry(.055, .09, 4.8, 5);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x272437, roughness: .6, metalness: .5 });
  const pole = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);
  const bulbGeo = new THREE.SphereGeometry(.14, 7, 5);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd38a, toneMapped: false });
  const bulb = new THREE.InstancedMesh(bulbGeo, bulbMat, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach((p, i) => {
    dummy.position.set(p.x, 2.4, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pole.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, 4.85, p.z);
    dummy.scale.set(1.1, 1.1, 1.1);
    dummy.updateMatrix();
    bulb.setMatrixAt(i, dummy.matrix);
    glowPositions.push(p.x, 4.85, p.z);
  });
  pole.instanceMatrix.needsUpdate = true;
  bulb.instanceMatrix.needsUpdate = true;
  scene.add(pole, bulb);
}

function addStreetMarkings(scene) {
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xcabfa9, transparent: true, opacity: .42 });
  const dashGeo = new THREE.BoxGeometry(.14, .018, 2.4);
  const dashes = [];
  for (const x of WORLD.roadsX) {
    for (let z = -172; z <= 172; z += 8) {
      if (WORLD.roadsZ.some(rz => Math.abs(z - rz) < 4.5)) continue;
      dashes.push({ x, z });
    }
  }
  for (const z of WORLD.roadsZ) {
    for (let x = -172; x <= 110; x += 8) {
      if (WORLD.roadsX.some(rx => Math.abs(x - rx) < 4.5)) continue;
      dashes.push({ x, z, horizontal: true });
    }
  }
  const mesh = new THREE.InstancedMesh(dashGeo, dashMat, dashes.length);
  const dummy = new THREE.Object3D();
  dashes.forEach((d, i) => {
    dummy.position.set(d.x, .035, d.z);
    dummy.rotation.set(0, d.horizontal ? Math.PI / 2 : 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);

  // warm sidewalk edge lines
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffd49a, transparent: true, opacity: .16 });
  for (const x of WORLD.roadsX) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(.12, 350), edgeMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x + 6.1, .031, 0);
    scene.add(strip);
    const strip2 = strip.clone();
    strip2.position.x = x - 6.1;
    scene.add(strip2);
  }
}

function addOceanDriveArch(scene) {
  const x = 100, z = -36;
  const neon = new THREE.MeshBasicMaterial({ color: 0xff4f95, toneMapped: false });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24172e, roughness: .55, metalness: .4 });
  for (const sx of [-6.3, 6.3]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(.3, 8.5, .3), dark);
    post.position.set(x + sx, 4.25, z);
    scene.add(post);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(.07, 7.5, .07), neon);
    trim.position.set(x + sx + (sx > 0 ? -.19 : .19), 4.2, z - .17);
    scene.add(trim);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(13.2, .3, .3), dark);
  bar.position.set(x, 8.5, z);
  scene.add(bar);
  const barNeon = new THREE.Mesh(new THREE.BoxGeometry(12.5, .06, .06), neon);
  barNeon.position.set(x, 8.4, z - .18);
  scene.add(barNeon);
  addSign(scene, 'OCEAN DRIVE', '#ffcf7e', x, 9.4, z, { height: 2.1, ry: 0 });
}

/* ———————————————— club + marina + wheel + lighthouse ———————————————— */
function addNeonPalmsClub(scene, batches, colliders) {
  const x = -75, z = 25;
  const pink = 0xf7c9c2, teal = 0x67bdb0, cream = 0xffefd7;
  // main club: low art deco with two rounded wings
  pushBox(batches, pink, x, 5.6, z, 26, 10.4, 28);
  pushBox(batches, cream, x, 1.6, z + 7, 21, 3.2, 5.2);
  pushBox(batches, teal, x, 6.2, z - 14.4, 9, 12.4, 2.4);
  pushBox(batches, teal, x - 9, 7.2, z - 14.2, 3, 14.4, 2.4);
  pushBox(batches, teal, x + 9, 7.2, z - 14.2, 3, 14.4, 2.4);
  pushBox(batches, cream, x, 10.6, z, 16.5, 2.2, 18);
  pushBox(batches, 0x7d4b60, x, 12.1, z, 8.4, 1.2, 10);
  // canopy
  for (let i = 0; i < 6; i++) {
    pushBox(batches, 0xff6e9f, x - 6 + i * 2.4, 3.35, z + 9.55, 1.6, .18, 2.4);
  }
  // neon window glow
  const neon = new THREE.MeshBasicMaterial({ color: 0xff4f9d, toneMapped: false });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x52f5e4, toneMapped: false });
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 4.2), neon);
    m.position.set(x - 8 + i * 2.65, 6.2, z + 14.04);
    scene.add(m);
  }
  const band = new THREE.Mesh(new THREE.BoxGeometry(25, .08, .08), cyan);
  band.position.set(x, 10.2, z + 14.1);
  scene.add(band);
  addSign(scene, 'NEON PALMS', '#ff529b', x, 8.0, z + 14.24, { height: 3.0, sub: 'COCKTAILS · DANCING · TILL DAWN' });
  addSign(scene, 'NP', '#61fff0', x + 12.4, 7.1, z + 8.5, { height: 4.4, vertical: true, ry: Math.PI / 2 });

  // palms around entrance with pink uplights
  for (const [px, pz] of [[x - 12.5, z + 11.7], [x + 12.6, z + 10.8], [x - 14, z - 5], [x + 14.3, z - 7]]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.15, .25, 4.8, 6), new THREE.MeshStandardMaterial({ color: 0x675146, roughness: .9 }));
    trunk.position.set(px, 2.4, pz);
    scene.add(trunk);
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(.45, 3.2, 3), new THREE.MeshStandardMaterial({ color: 0x2d6e5a, side: THREE.DoubleSide, flatShading: true }));
      leaf.position.set(px, 5.0, pz);
      leaf.rotation.z = Math.PI / 2;
      leaf.rotation.y = i / 5 * Math.PI * 2;
      leaf.translateY(1.3);
      scene.add(leaf);
    }
  }
  colliders.push({ x: x, z: z, hw: 13, hd: 14 });
}

function addMarina(scene, batches, colliders) {
  const z = 125;
  const x0 = 126, x1 = 240;
  // pier
  pushBox(batches, 0x82634c, (x0 + x1) / 2, .28, z, x1 - x0, .35, 12);
  for (let x = x0; x <= x1; x += 3.2) {
    pushBox(batches, 0x6f5142, x, .55, z - 5.7, .18, .65, .18);
    pushBox(batches, 0x6f5142, x, .55, z + 5.7, .18, .65, .18);
  }
  // rails
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4c3c37, roughness: .7, metalness: .35 });
  for (const rz of [z - 5.9, z + 5.9]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .08, .08), railMat);
    rail.position.set((x0 + x1) / 2, 1.15, rz);
    scene.add(rail);
    for (let x = x0 + 2; x < x1; x += 8) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(.09, 1.15, .09), railMat);
      post.position.set(x, .58, rz);
      scene.add(post);
    }
  }
  // marina hut
  pushBox(batches, 0xf0d7ba, 135, 2.3, 110, 8, 4.6, 6);
  pushBox(batches, 0xef6b8e, 135, 5.0, 110, 9.2, .35, 7);
  addSign(scene, 'MARINA 9', '#ffd477', 136, 6.2, 110, { height: 1.7 });
  // glow lamps on pier
  for (let x = 142; x <= 232; x += 17) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 2.8, 5), new THREE.MeshStandardMaterial({ color: 0x1e1c29, metalness: .4 }));
    pole.position.set(x, 1.45, z - 5.1);
    scene.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.13, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffdb93, toneMapped: false }));
    bulb.position.set(x, 2.9, z - 5.1);
    scene.add(bulb);
  }
  // boats
  const boatColors = [0xfff0db, 0x2fd8c9, 0xff5b8c];
  for (let i = 1; i < 6; i++) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.0, .9, 8), new THREE.MeshStandardMaterial({ color: boatColors[i % boatColors.length], roughness: .4, metalness: .2, flatShading: true }));
    hull.position.y = .2;
    g.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.53, 2.2, 4), hull.material);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.position.set(0, .2, 5.0);
    g.add(bow);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 2.4), new THREE.MeshStandardMaterial({ color: 0xf5eee3, roughness: .35, flatShading: true }));
    cabin.position.set(0, 1.35, -1);
    g.add(cabin);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.4, .5, 1.9), new THREE.MeshStandardMaterial({ color: 0x183a50, roughness: .06, metalness: .75 }));
    glass.position.set(0, 1.53, .35 + .25);
    g.add(glass);
    g.position.set(133 + i * 3, 0, 101 + (i % 2) * 6);
    g.rotation.y = Math.PI / 2 + (i % 2 ? .04 : -.04);
    g.userData.baseY = 0;
    g.userData.phase = i * 1.3;
    scene.add(g);
    marinaBoats.push(g);
  }
  addSign(scene, 'VICE MARINA', '#61f5e5', 231, 4.3, z - 6, { height: 1.25, ry: 0 });
  colliders.push({ x: 136, z: 110, hw: 4, hd: 3 });
}

const marinaBoats = [];

function addFerrisWheel(scene, colliders) {
  const x = -125, z = 75;
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xd7d0eb, roughness: .32, metalness: .62, flatShading: true });
  const neon = new THREE.MeshBasicMaterial({ color: 0xff73ad, toneMapped: false });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x67f8eb, toneMapped: false });
  // platform
  const pad = new THREE.Mesh(new THREE.BoxGeometry(24, 1.2, 10), new THREE.MeshStandardMaterial({ color: 0x27233b, roughness: .8 }));
  pad.position.set(x, .6, z);
  scene.add(pad);
  for (const sx of [-9, 9]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.3, .55, 24, 6), metal);
    leg.position.set(x + sx, 12, z);
    leg.rotation.z = sx > 0 ? .34 : -.34;
    scene.add(leg);
  }
  const wheel = new THREE.Group();
  wheel.position.set(x, 25, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(13, .22, 8, 64), metal);
  wheel.add(ring);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(9.5, .12, 6, 48), metal);
  wheel.add(inner);
  for (let i = 0; i < 16; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(26, .08, .08), i % 4 === 0 ? neon : metal);
    spoke.rotation.z = i / 16 * Math.PI;
    wheel.add(spoke);
  }
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    const pod = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.6), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffd069 : 0xff709d, roughness: .6, flatShading: true }));
    pod.position.set(Math.cos(a) * 13.3, Math.sin(a) * 13.3, 0);
    pod.rotation.z = a;
    wheel.add(pod);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.4, 12), cyan);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  scene.add(wheel);
  addSign(scene, 'STARDUST', '#ff7caf', x, 43.8, z + 1, { height: 2.0 });
  colliders.push({ x, z, hw: 11, hd: 4 });
  return wheel;
}

function addLighthouse(scene, colliders) {
  const x = 135, z = -146;
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf7ead8, roughness: .65, flatShading: true });
  const coral = new THREE.MeshStandardMaterial({ color: 0xff6d8d, roughness: .62, flatShading: true });
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(2.3 - i * .25, 2.55 - i * .25, 4.4, 10), i % 2 ? coral : white);
    seg.position.y = 2.2 + i * 4.4;
    g.add(seg);
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 2.2, 10), new THREE.MeshStandardMaterial({ color: 0x2c2033 }));
  top.position.y = 19.3;
  g.add(top);
  const light = new THREE.Mesh(new THREE.SphereGeometry(.8, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd78d, toneMapped: false }));
  light.position.y = 20.5;
  g.add(light);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.7, 8), coral);
  roof.position.y = 22;
  g.add(roof);
  g.position.set(x, 0, z);
  scene.add(g);
  colliders.push({ x, z, hw: 2.7, hd: 2.7 });
}

function addBlimp(scene) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshStandardMaterial({ color: 0xf3dfc8, roughness: .6, flatShading: true }));
  body.scale.set(8, 3.1, 3.4);
  g.add(body);
  const finMat = new THREE.MeshStandardMaterial({ color: 0xff4d8c, roughness: .55, flatShading: true, side: THREE.DoubleSide });
  const fin = new THREE.Mesh(new THREE.BoxGeometry(.25, 4.4, 2.4), finMat);
  fin.position.set(-7.4, 0, 0);
  g.add(fin);
  const fin2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, .18, 3.4), finMat);
  fin2.position.set(-6.9, 1.9, 0);
  g.add(fin2);
  const gondola = new THREE.Mesh(new THREE.BoxGeometry(4, 1.2, 1.8), new THREE.MeshStandardMaterial({ color: 0x3b2a55, roughness: .4, metalness: .35 }));
  gondola.position.y = -3.1;
  g.add(gondola);
  const sign = addSign(g, 'VICE', '#ffd580', 0, 0, 3.51, { height: 2.4 });
  sign.rotation.y = 0;
  const signBack = addSign(g, 'VICE', '#ffd580', 0, 0, -3.51, { height: 2.4, ry: Math.PI });
  g.position.set(58, 68, -130);
  scene.add(g);
  return g;
}

function addBillboard(scene, text, sub, x, z, ry, height = 9) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(12, 6.5, .3), new THREE.MeshStandardMaterial({ color: 0x1e1b2d, roughness: .5, metalness: .5 }));
  g.add(frame);
  const canvas = document.createElement('canvas');
  canvas.width = 768; canvas.height = 384;
  const c = canvas.getContext('2d');
  const grd = c.createLinearGradient(0, 0, 768, 384);
  grd.addColorStop(0, '#ff5b90'); grd.addColorStop(.48, '#ffb36b'); grd.addColorStop(1, '#5aead9');
  c.fillStyle = grd; c.fillRect(0, 0, 768, 384);
  c.fillStyle = 'rgba(15,8,30,.3)';
  for (let i = 0; i < 22; i++) c.fillRect(0, i * 22, 768, 2);
  c.fillStyle = '#180d2c';
  c.font = '128px Bebas, sans-serif';
  c.textAlign = 'center';
  c.fillText(text, 384, 172);
  c.font = '500 23px Outfit, sans-serif';
  c.fillText(sub, 384, 225);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 5.7), new THREE.MeshBasicMaterial({ map: tex, toneMapped: true }));
  face.position.z = .17;
  g.add(face);
  g.position.set(x, height, z);
  g.rotation.y = ry;
  scene.add(g);
  for (const sx of [-4, 4]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.15, .22, height * .8, 5), new THREE.MeshStandardMaterial({ color: 0x373045, metalness: .4 }));
    leg.position.set(x + sx * Math.cos(ry), height * .35, z - sx * Math.sin(ry));
    scene.add(leg);
  }
}

/* ———————————————— buildings ———————————————— */
function addBuilding(scene, batches, windows, neonBatches, colliders, opts) {
  const { x, z, w, d, h, style, seed = 0 } = opts;
  const s = STYLES[style % STYLES.length];
  const ry = opts.ry ?? 0;
  const baseY = 0.12;
  const trimColor = s.trim;
  const neon = s.neon;

  // podium and main mass
  pushBox(batches, s.base, x, baseY + h / 2, z, w, h, d);
  pushBox(batches, trimColor, x, baseY + .55, z, w + 1.2, 1.1, d + 1.2);
  // roof lip
  pushBox(batches, s.roof, x, baseY + h + .33, z, w + .6, .66, d + .6);
  // crown/step
  if (opts.crown !== false && h > 20) {
    const cw = w * r(.45, .7);
    const cd = d * r(.45, .7);
    pushBox(batches, s.base, x, baseY + h + 1.4, z, cw, 2.1, cd);
    pushBox(batches, trimColor, x, baseY + h + 2.55, z, cw + .3, .25, cd + .3);
    if (seed % 3 === 0) {
      pushBox(batches, 0x2b2439, x, baseY + h + 4.8, z, .15, 4.4, .15);
      pushBox(batches, neon, x, baseY + h + 7.0, z, .35, .35, .35);
    }
  }
  // side wings / tower accents
  if (opts.wings !== false && h > 14) {
    const wingW = w * (opts.wingScale ?? .27);
    const wingH = h * r(.5, .76);
    pushBox(batches, s.base, x - w / 2 + wingW / 2, baseY + wingH / 2, z, wingW, wingH, d * .86);
    pushBox(batches, s.base, x + w / 2 - wingW / 2, baseY + wingH / 2, z, wingW, wingH, d * .86);
    pushBox(batches, trimColor, x - w / 2 + wingW / 2, baseY + wingH + .15, z, wingW + .2, .35, d * .87);
    pushBox(batches, trimColor, x + w / 2 - wingW / 2, baseY + wingH + .15, z, wingW + .2, .35, d * .87);
  }
  // vertical neon ribs
  const ribCount = h > 35 ? 3 : 2;
  for (let i = 0; i < ribCount; i++) {
    const nx = x - w * .36 + (w * .72 / Math.max(1, ribCount - 1)) * i;
    pushBox(neonBatches, neon, nx, baseY + h * .56, z + d / 2 + .08, .08, h * .78, .06);
  }
  // horizontal balcony slabs
  if (opts.balconies !== false) {
    const floors = Math.max(2, Math.floor((h - 3) / 3.0));
    for (let f = 1; f < floors; f++) {
      const yy = baseY + 2.2 + f * 3;
      const railM = (f % 4 === 0) ? s.trim : s.roof;
      pushBox(batches, railM, x, yy, z + d / 2 + .32, w * .9, .16, .65);
      pushBox(batches, railM, x, yy, z - d / 2 - .32, w * .9, .16, .65);
      if (f % 2 === 0) {
        pushBox(neonBatches, neon, x - w * .45, yy + .09, z + d / 2 + .62, .08, .06, .06);
      }
    }
  }
  // storefront ground floor
  pushBox(batches, 0x171629, x, 1.65, z + d / 2 + .02, w * .7, 2.3, .08);
  pushBox(batches, neon, x, 2.85, z + d / 2 + .08, w * .74, .08, .06);
  // awning
  if (opts.awning !== false && h < 36) {
    const awningColor = pick([0xff6b91, 0x3dd9ca, 0xffcc64, 0xff8b5e]);
    pushBox(batches, awningColor, x, 2.98, z + d / 2 + .8, w * .66, .15, 1.5);
  }

  // roof edge glow
  pushBox(neonBatches, neon, x, baseY + h + .72, z + d / 2 + .02, w * .82, .055, .055);
  pushBox(neonBatches, neon, x, baseY + h + .72, z - d / 2 - .02, w * .82, .055, .055);
  // storefront blade sign
  if (h < 42 && rnd() > .3) {
    addSign(scene, pick(['CLUB', 'HOTEL', 'PIZZA', 'VINYL', 'SURF', 'TATTOO', 'CAFE', 'LOUNGE', 'SHOP']),
      pick(['#ff5b95', '#5ff7e7', '#ffd269', '#a987ff']),
      x + r(-w * .25, w * .25), r(3.4, 4.4), z + d / 2 + .22,
      { height: r(.75, 1.15), ry: 0, sub: pick(['OPEN ALL NIGHT', 'VICE BEACH', 'COLD DRINKS', 'NO COVER']) });
  }

  // windows
  const cols = Math.max(2, Math.floor((w - 3) / 2.15));
  const rows = Math.max(2, Math.floor((h - 4) / 2.75));
  const sideCols = Math.max(2, Math.floor((d - 3) / 2.15));
  const warmChance = s.warm ? .58 : .27;
  for (let row = 0; row < rows; row++) {
    const wy = 4 + row * 2.75;
    if (wy > h - 1.6) continue;
    for (let col = 0; col < cols; col++) {
      if (rnd() > .82) continue;
      const wx = x - (w - 3) / 2 + col * ((w - 3) / Math.max(1, cols - 1));
      const lit = rnd() < warmChance;
      windows[lit ? 0 : 1].push({ x: wx, y: wy, z: z + d / 2 + .06, w: .78, h: 1.02, ry: 0 });
      windows[lit ? 0 : 1].push({ x: wx, y: wy, z: z - d / 2 - .06, w: .78, h: 1.02, ry: Math.PI });
    }
    for (let col = 0; col < sideCols; col++) {
      if (rnd() > .94) continue;
      const wz = z - (d - 3) / 2 + col * ((d - 3) / Math.max(1, sideCols - 1));
      const lit = rnd() < warmChance;
      windows[lit ? 0 : 1].push({ x: x + w / 2 + .06, y: wy, z: wz, w: .78, h: 1.02, ry: Math.PI / 2 });
      windows[lit ? 0 : 1].push({ x: x - w / 2 - .06, y: wy, z: wz, w: .78, h: 1.02, ry: -Math.PI / 2 });
    }
  }

  // occasional roof details
  pushBox(batches, 0x27233a, x + r(-w * .25, w * .25), baseY + h + 1.1, z + r(-d * .2, d * .2), 1.5, 1.1, 1.5);
  colliders.push({ x, z, hw: w / 2 + .3, hd: d / 2 + .3 });

  // signs on select buildings
  if (opts.sign) {
    addSign(scene, opts.sign, opts.signColor ?? '#ffd58a', x, opts.signY ?? 5.5, z + d / 2 + .2, { height: opts.signSize ?? 2.1, sub: opts.signSub });
  }
}

function addOceanfront(scene, batches, windows, neonBatches, colliders) {
  const names = ['THE TIDES', 'CORAL', 'PALMS', 'SIREN', 'VICE', 'LAGUNA'];
  const colors = ['#62f6e9', '#ff6f9f', '#ffd47d', '#9c7cff', '#ff9b68', '#7fffcd'];
  const pale = [0xf5d5c8, 0xf3e4c7, 0xf0b8c5, 0xd9e4d2, 0xf7cf97, 0xd8c6e6];
  WORLD.blockCentersZ.forEach((z, i) => {
    const x = 114.5;
    const w = r(12.5, 15), d = r(24, 28), h = r(22, 43);
    const color = pale[i % pale.length];
    const neon = [0xff5f9a, 0x51f5e6, 0xffd060, 0x9572ff, 0xff805a, 0x6effd4][i % 6];
    pushBox(batches, color, x, h / 2, z, w, h, d);
    pushBox(batches, 0xfff0dc, x, 1.1, z, w + 1.2, 2.0, d + 1.2);
    pushBox(batches, 0x9a8290, x, h + .35, z, w + .5, .7, d + .5);
    pushBox(batches, color, x, h + 1.7, z, w * .62, 2.4, d * .64);
    pushBox(batches, neon, x, h + 3.0, z, w * .64, .14, d * .66);
    // rounded front balconies
    for (let f = 0; f < Math.floor((h - 4) / 3); f++) {
      const yy = 3.6 + f * 3;
      pushBox(batches, 0xf5e6d6, x, yy, z + d / 2 + .35, w * .82, .18, .8);
      pushBox(batches, neon, x, yy + .1, z + d / 2 + .76, w * .82, .045, .05);
    }
    // windows
    const rows = Math.floor((h - 4) / 3);
    for (let row = 0; row < rows; row++) {
      const wy = 4.1 + row * 3;
      for (let c = 0; c < 5; c++) {
        const wz = z - (d - 4) / 2 + c * ((d - 4) / 4);
        const warm = rnd() < .62;
        windows[warm ? 0 : 1].push({ x: x + w / 2 + .06, y: wy, z: wz, w: 1.1, h: 1.4, ry: Math.PI / 2 });
        windows[warm ? 0 : 1].push({ x: x - w / 2 - .06, y: wy, z: wz, w: 1.1, h: 1.4, ry: -Math.PI / 2 });
      }
    }
    for (let row = 0; row < rows; row++) {
      const wy = 4.1 + row * 3;
      for (let c = 0; c < 4; c++) {
        const wx = x - (w - 3) / 2 + c * ((w - 3) / 3);
        const warm = rnd() < .55;
        windows[warm ? 0 : 1].push({ x: wx, y: wy, z: z + d / 2 + .06, w: .82, h: 1.3, ry: 0 });
        windows[warm ? 0 : 1].push({ x: wx, y: wy, z: z - d / 2 - .06, w: .82, h: 1.3, ry: Math.PI });
      }
    }
    // vertical blade sign facing the beach
    addSign(scene, names[i], colors[i], x + w / 2 + .23, h * .62, z + d * .15, { height: Math.min(9.4, h * .45), vertical: true, ry: Math.PI / 2 });
    // horizontal sign facing the street
    addSign(scene, names[i], colors[i], x - w / 2 - .2, 4.4, z + d * .28, { height: 1.55, ry: -Math.PI / 2 });
    colliders.push({ x, z, hw: w / 2 + .2, hd: d / 2 + .2 });
  });
}

/* ———————————————— collectibles ———————————————— */
const FLAMINGO_SPOTS = [
  [128, -61], [-18.5, 2.8], [-94, 56], [38, -73], [-142, -119], [88, 91],
  [-43, 137], [119, 74], [67, -132], [-117, -8],
];

export function buildWorld(scene, renderer) {
  const cityRoot = new THREE.Group();
  cityRoot.name = 'Vice Beach';
  scene.add(cityRoot);

  const sky = makeSky(scene);
  const ocean = makeOcean(scene);

  scene.fog = new THREE.FogExp2(0x73506f, 0.0019);
  scene.background = new THREE.Color(0x1a0e37);

  const hemi = new THREE.HemisphereLight(0xa989ff, 0x25152d, 1.45);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffb183, 2.55);
  sun.position.set(180, 160, 90);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x4deaf2, .48);
  rim.position.set(-100, 60, -100);
  scene.add(rim);
  const fill = new THREE.PointLight(0xff4d8c, 2.8, 45, 2);
  fill.position.set(-75, 7, 8);
  scene.add(fill);
  const marinaLight = new THREE.PointLight(0x53f7e8, 2.1, 38, 2);
  marinaLight.position.set(181, 6, 125);
  scene.add(marinaLight);

  // asphalt
  const asphaltMap = makeNoiseTexture();
  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(330, 366),
    new THREE.MeshStandardMaterial({ map: asphaltMap, color: 0xbab4c8, roughness: .82, metalness: .08 })
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.set(-25, -.01, 0);
  cityRoot.add(asphalt);

  const batches = boxBatchMap();
  const neonBatches = boxBatchMap();
  const windows = [[], []];
  const colliders = [];
  const pointBlocked = (x, z, rad = 0) => colliders.some(c => Math.abs(x - c.x) < c.hw + rad && Math.abs(z - c.z) < c.hd + rad);

  // Block platforms / sidewalks
  for (const x of WORLD.blockCentersX) {
    for (const z of WORLD.blockCentersZ) {
      pushBox(batches, 0x3b3444, x, .13, z, 38.5, .26, 38.5);
      pushBox(batches, 0x53485a, x, .17, z, 39.2, .1, 39.2);
      // curb highlights
      pushBox(batches, 0x7b6e7c, x, .22, z + 19.7, 38.8, .08, .18);
      pushBox(batches, 0x7b6e7c, x, .22, z - 19.7, 38.8, .08, .18);
    }
  }

  // Beach
  const sand = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 366),
    new THREE.MeshStandardMaterial({ color: 0xb9895e, roughness: .96, metalness: .02 })
  );
  sand.rotation.x = -Math.PI / 2;
  sand.position.set(137, .01, 0);
  cityRoot.add(sand);
  const wetSand = new THREE.Mesh(new THREE.PlaneGeometry(6, 366), new THREE.MeshStandardMaterial({ color: 0x8f6658, roughness: .45, metalness: .16 }));
  wetSand.rotation.x = -Math.PI / 2;
  wetSand.position.set(147.2, .02, 0);
  cityRoot.add(wetSand);
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(5.5, .24, 366), new THREE.MeshStandardMaterial({ color: 0x9b765f, roughness: .84 }));
  boardwalk.position.set(123.2, .15, 0);
  cityRoot.add(boardwalk);
  for (let z = -180; z < 180; z += 2.4) {
    pushBox(batches, 0x82634f, 123.2, .29, z, 5.3, .05, .08);
  }

  addStreetMarkings(cityRoot);
  addBeachDetails(cityRoot, batches);

  // building blocks
  for (let ix = 0; ix < WORLD.blockCentersX.length; ix++) {
    for (let iz = 0; iz < WORLD.blockCentersZ.length; iz++) {
      const x = WORLD.blockCentersX[ix];
      const z = WORLD.blockCentersZ[iz];
      if (x === -75 && z === 25) continue;
      const downtown = x > -100 && x < 70 && Math.abs(z) < 80;
      const style = downtown ? ri(2, 7) : ri(0, 5);
      const h = downtown ? r(30, 64) : r(15, 38);
      const w = r(17, 29), d = r(17, 29);
      addBuilding(cityRoot, batches, windows, neonBatches, colliders, {
        x, z, w, d, h, style,
        crown: rnd() > .28,
        sign: rnd() > .55 ? pick(['VICE', 'PARADISE', 'MIAMI', 'NIGHTS', 'SUNSET', 'LUXE', 'TIDES']) : null,
        signColor: pick(['#ffd477', '#ff6b9b', '#63f7e9', '#b48dff']),
        signSize: r(1.3, 2.3),
      });
      if (rnd() > .56 && w < 25) {
        const h2 = r(9, 22);
        addBuilding(cityRoot, batches, windows, neonBatches, colliders, {
          x: x + r(-7, 7), z: z + r(-9, 9), w: w * .55, d: d * .55, h: h2,
          style: ri(0, 7), crown: false, wings: false, balconies: true,
          sign: rnd() > .6 ? pick(['CAFE', 'HOTEL', 'SURF', 'CLUB', 'MOTEL']) : null,
          signColor: pick(['#ff6b9b', '#ffd477', '#63f7e9']),
        });
      }
    }
  }

  // The Neon Palms is special: clear the central block with a dedicated build
  addNeonPalmsClub(cityRoot, batches, colliders);
  addOceanfront(cityRoot, batches, windows, neonBatches, colliders);
  addOceanDriveArch(cityRoot);
  addNeonPools(cityRoot);
  addMarina(cityRoot, batches, colliders);
  const wheel = addFerrisWheel(cityRoot, colliders);
  addLighthouse(cityRoot, colliders);
  const blimp = addBlimp(cityRoot);
  addBillboard(cityRoot, 'VICE', 'CITY NEVER SLEEPS', -117.5, -38, Math.PI, 12);
  addBillboard(cityRoot, 'NEON', '103.7 FM · ALL NIGHT', 72.5, -92, 0, 12);

  // arch sign over marina entrance
  addSign(cityRoot, 'MARINA 9', '#ffd477', 124, 5.6, 125, { height: 1.8, ry: Math.PI / 2 });

  // Palms
  const palmPositions = [];
  for (let z = -168; z <= 168; z += 13.5) {
    palmPositions.push({ x: 126.2 + r(-1.4, 1.6), z: z + r(-2, 2), scale: r(.83, 1.23) });
  }
  for (let z = -160; z <= 166; z += 24) {
    palmPositions.push({ x: 108.7 + r(-.7, .7), z: z + r(-1.8, 1.8), scale: r(.72, 1.02) });
  }
  for (let x = -154; x <= 80; x += 29) {
    palmPositions.push({ x: x + r(-2, 2), z: 7.9 + r(-.4, .4), scale: r(.8, 1.14) });
    palmPositions.push({ x: x + r(-2, 2), z: -107.6 + r(-.4, .4), scale: r(.76, 1.08) });
  }
  for (let i = 0; i < 28; i++) {
    const px = r(-168, 98), pz = r(-172, 172);
    if (pointBlocked(px, pz, 3.2)) continue;
    palmPositions.push({ x: px, z: pz, scale: r(.8, 1.15) });
  }
  addPalms(cityRoot, palmPositions);

  const glowPositions = [];
  addStreetLights(cityRoot, glowPositions);
  const glowTex = makeGlowTexture();
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowPositions, 3));
  const glow = new THREE.Points(glowGeo, new THREE.PointsMaterial({
    color: 0xffc77f, size: 6.5, map: glowTex, transparent: true, opacity: .55,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  cityRoot.add(glow);

  // Bench / planter details at street corners
  for (let i = 0; i < 26; i++) {
    const x = r(-160, 95), z = r(-165, 165);
    if (Math.abs(x - pick(WORLD.roadsX)) < 8 || Math.abs(z - pick(WORLD.roadsZ)) < 8) continue;
    pushBox(batches, 0x384351, x, .5, z, 1.9, .4, .55);
    pushBox(batches, 0x2e293c, x, .72, z - .2, 1.9, .08, .4);
  }

  // Finalize instanced architecture
  buildBoxBatches(cityRoot, batches);
  buildBoxBatches(cityRoot, neonBatches);
  const warmWindows = buildPlaneBatches(cityRoot, windows[0], new THREE.MeshBasicMaterial({ color: 0xffc477, toneMapped: false, side: THREE.DoubleSide }));
  const coolWindows = buildPlaneBatches(cityRoot, windows[1], new THREE.MeshBasicMaterial({ color: 0x67e9ff, toneMapped: false, side: THREE.DoubleSide }));
  if (warmWindows) warmWindows.renderOrder = 2;
  if (coolWindows) coolWindows.renderOrder = 2;

  // rooftop neon crowns (small extra sparkle)
  const crownGeo = new THREE.BoxGeometry(.36, .36, .36);
  const crownMats = NEON_COLORS.map(c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
  for (let i = 0; i < 32; i++) {
    const m = new THREE.Mesh(crownGeo, crownMats[i % crownMats.length]);
    const bx = r(-165, 95), bz = r(-165, 165);
    m.position.set(bx, r(25, 64), bz);
    cityRoot.add(m);
  }

  // Beach collectible positions + flush out world
  const collectibles = FLAMINGO_SPOTS.map(([x, z], i) => {
    const f = createFlamingo();
    f.position.set(x, .16, z);
    f.rotation.y = r(0, Math.PI * 2);
    f.userData.collected = false;
    f.userData.index = i;
    cityRoot.add(f);
    return f;
  });

  // ambient pedestrians
  const peds = [];
  const pedColors = [0xff6b9d, 0x35c8ba, 0xffce68, 0x8e72ff, 0xeff0da, 0xff845e];
  for (let i = 0; i < 22; i++) {
    const heading = r(0, Math.PI * 2);
    const g = createCharacter({
      skin: pick([0x8e5a44, 0xc68b67, 0xe4b38c, 0x6a4034, 0xf0c8a1]),
      shirt: pick(pedColors),
      pants: pick([0x1a1728, 0xf2e6d3, 0x3d4c66, 0x9e4c6b]),
      accent: pick([0xffd06a, 0x76f4e7, 0xff5b8d]),
      longHair: rnd() > .55,
      glasses: rnd() > .5,
    });
    const lane = rnd();
    let x, z;
    if (lane < .5) { x = pick(WORLD.roadsX) + pick([-7.5, 7.5]); z = r(-160, 160); }
    else { x = r(-160, 95); z = pick(WORLD.roadsZ) + pick([-7.5, 7.5]); }
    g.position.set(x, 0, z);
    g.rotation.y = heading;
    cityRoot.add(g);
    peds.push({ mesh: g, heading, speed: r(1.2, 2.4), panic: 0, homeX: x, homeZ: z });
  }

  for (let i = 0; i < 12; i++) {
    const g = createCharacter({
      skin: pick([0x8e5a44, 0xc68b67, 0xe4b38c, 0x6a4034, 0xf0c8a1]),
      shirt: pick(pedColors), pants: pick([0x1a1728, 0xf2e6d3, 0x3d4c66, 0x9e4c6b]),
      accent: pick([0xffd06a, 0x76f4e7, 0xff5b8d]), longHair: rnd() > .55, glasses: rnd() > .5,
    });
    const onBeach = i < 8;
    const x = onBeach ? r(126, 143) : r(90, 112);
    const z = onBeach ? r(-90, 100) : r(-80, 100);
    g.position.set(x, .03, z);
    const heading = r(0, Math.PI * 2);
    g.rotation.y = heading;
    cityRoot.add(g);
    peds.push({ mesh: g, heading, speed: onBeach ? r(.2, .8) : r(1.4, 2.4), panic: 0, homeX: x, homeZ: z });
  }

  // ambient traffic
  const traffic = [];
  const trafficKeys = ['cheetah', 'comet', 'stinger', 'infernus', 'voodoo', 'taxi', 'comet', 'stinger'];
  for (let i = 0; i < 13; i++) {
    const alongX = rnd() > .5;
    const car = createCar(trafficKeys[i % trafficKeys.length]);
    let x, z, heading;
    if (alongX) {
      z = pick(WORLD.roadsZ) + (rnd() > .5 ? 3 : -3);
      x = r(-160, 115);
      heading = rnd() > .5 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      x = pick(WORLD.roadsX) + (rnd() > .5 ? 3 : -3);
      z = r(-160, 160);
      heading = rnd() > .5 ? 0 : Math.PI;
    }
    car.position.set(x, 0, z);
    car.rotation.y = heading;
    car.userData.traffic = { alongX, heading, speed: r(6, 12), dir: rnd() > .5 ? 1 : -1 };
    cityRoot.add(car);
    traffic.push(car);
  }

  // parked cars near the beach and club
  const parked = [];
  const parkedSpecs = [
    ['comet', 96, -12, Math.PI],
    ['voodoo', 105.5, 30, 0],
    ['stinger', 96.2, 16, 0],
    ['comet', -80, 3, 0],
    ['infernus', 48, 2, Math.PI],
    ['voodoo', 97, 86, Math.PI],
    ['taxi', -47, -34, Math.PI / 2],
    ['cheetah', 22, 103, 0],
  ];
  parkedSpecs.forEach(([key, x, z, ry]) => {
    const c = createCar(key);
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    c.userData.parked = true;
    cityRoot.add(c);
    parked.push(c);
  });

  // Hero car
  const hero = createCar('banshee', { color: 0xff2f73, accent: 0x36f7e7 });
  hero.position.copy(WORLD.startCar);
  hero.rotation.y = 0;
  hero.userData.hero = true;
  cityRoot.add(hero);

  // narrative props: security crates at marina
  for (const [x, z, s] of [[173, 120, 1.2], [188, 130.5, 1], [190, 119.5, .85]]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ color: 0x555247, roughness: .8, metalness: .2 }));
    crate.position.set(x, s / 2 + .35, z);
    crate.rotation.y = r(0, .5);
    cityRoot.add(crate);
  }

  const mapData = {
    colliders,
    landmarks: Object.values(WORLD.landmarks),
    collectibles: collectibles.map(c => ({ x: c.position.x, z: c.position.z })),
  };

  let wheelAngle = 0;
  const animate = (time, dt) => {
    sky.uniforms.uTime.value = time;
    ocean.uniforms.uTime.value = time;
    wheelAngle += dt * .08;
    wheel.rotation.z = wheelAngle;
    blimp.position.x = 55 + Math.sin(time * .04) * 22;
    blimp.position.z = -130 + Math.cos(time * .04) * 18;
    blimp.rotation.y = Math.sin(time * .04) * .06;
    for (const boat of marinaBoats) {
      boat.position.y = Math.sin(time * .7 + boat.userData.phase) * .06;
      boat.rotation.z = Math.sin(time * .5 + boat.userData.phase) * .012;
    }
    for (const f of collectibles) {
      if (f.userData.collected) continue;
      const halo = f.userData.halo;
      halo.scale.setScalar(1 + Math.sin(time * 2.1 + f.userData.index) * .08);
      halo.material.opacity = .18 + Math.sin(time * 2.1 + f.userData.index) * .08;
      f.rotation.y += dt * .22;
    }
    // seagulls
  };

  return {
    root: cityRoot,
    sky,
    ocean,
    colliders,
    mapData,
    pedestrians: peds,
    traffic,
    parked,
    hero,
    collectibles,
    animate,
    lights: { hemi, sun, rim, fill, marinaLight },
  };
}
