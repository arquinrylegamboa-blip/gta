import * as THREE from 'three';

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({
  color,
  roughness: opts.roughness ?? 0.62,
  metalness: opts.metalness ?? 0.15,
  emissive: opts.emissive ?? 0x000000,
  emissiveIntensity: opts.emissiveIntensity ?? 1,
  transparent: opts.transparent ?? false,
  opacity: opts.opacity ?? 1,
  flatShading: opts.flatShading ?? true,
});

const basic = (color, opts = {}) => new THREE.MeshBasicMaterial({
  color,
  transparent: opts.transparent ?? false,
  opacity: opts.opacity ?? 1,
  blending: opts.blending ?? THREE.NormalBlending,
  side: opts.side ?? THREE.FrontSide,
  depthWrite: opts.depthWrite ?? true,
  toneMapped: opts.toneMapped ?? true,
});

const PART = {};
function boxGeo(w, h, d) {
  const key = `b${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}`;
  return PART[key] ??= new THREE.BoxGeometry(w, h, d);
}
function cylGeo(rt, rb, h, s = 10) {
  const key = `c${rt.toFixed(2)}_${rb.toFixed(2)}_${h.toFixed(2)}_${s}`;
  return PART[key] ??= new THREE.CylinderGeometry(rt, rb, h, s);
}

export function addBox(parent, w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(boxGeo(w, h, d), material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function contactShadow(color = 0x07040e, opacity = 0.44) {
  const g = new THREE.PlaneGeometry(1, 1);
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const mesh = new THREE.Mesh(g, m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

/* ————————————————————————————————— cars ————————————————————————————————— */
const CAR_PRESETS = [
  { key: 'banshee', name: 'BANSHEE', color: 0xff2f73, accent: 0x2bf5e8, low: true, speed: 42 },
  { key: 'cheetah', name: 'CHEETAH', color: 0xffd45e, accent: 0x1b1525, low: true, speed: 40 },
  { key: 'comet', name: 'COMET', color: 0x43e3cc, accent: 0xfff2ce, low: false, speed: 36 },
  { key: 'stinger', name: 'STINGER', color: 0xf3e9d8, accent: 0xff5c8d, low: false, speed: 34 },
  { key: 'infernus', name: 'INFERNUS', color: 0x8c61ff, accent: 0xffd56b, low: true, speed: 44 },
  { key: 'voodoo', name: 'VOODOO', color: 0x67504d, accent: 0xff7f94, low: false, speed: 31 },
  { key: 'taxi', name: 'VICE CAB', color: 0xffc53d, accent: 0x1b1525, low: false, speed: 29, taxi: true },
  { key: 'police', name: 'VCPD CRUISER', color: 0x151827, accent: 0xf5f4ed, low: false, speed: 38, police: true },
];

export function carPreset(key) {
  return CAR_PRESETS.find(p => p.key === key) ?? CAR_PRESETS[0];
}

export function createCar(presetOrKey, override = {}) {
  const p = typeof presetOrKey === 'string' ? carPreset(presetOrKey) : presetOrKey;
  const g = new THREE.Group();
  g.name = `car-${p.name}`;
  const bodyColor = override.color ?? p.color;
  const accent = override.accent ?? p.accent;
  const paint = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.27, metalness: 0.52, flatShading: true });
  const dark = mat(0x151421, { roughness: 0.5, metalness: 0.35 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x14233c, roughness: 0.08, metalness: 0.78, transparent: true, opacity: 0.9 });
  const chrome = mat(0xd8d5cb, { roughness: 0.2, metalness: 0.9 });
  const rubber = mat(0x09090d, { roughness: 0.94, metalness: 0 });
  const head = basic(0xfff6d3, { toneMapped: false });
  const tail = basic(0xff3158, { toneMapped: false });
  const turn = basic(0xffb24a, { toneMapped: false });

  const low = p.low !== false;
  const bodyH = low ? 0.48 : 0.58;
  const bodyY = 0.46;
  addBox(g, 1.92, bodyH, 4.15, paint, 0, bodyY + 0.1, 0);
  addBox(g, 1.82, 0.18, 4.3, paint, 0, bodyY - 0.12, 0);
  addBox(g, 1.94, 0.19, 0.5, dark, 0, 0.34, 2.08);
  addBox(g, 1.94, 0.19, 0.45, dark, 0, 0.34, -2.07);
  addBox(g, 1.72, 0.1, 1.0, paint, 0, bodyY + 0.36, 1.43);
  addBox(g, 1.7, 0.1, 0.62, paint, 0, bodyY + 0.33, -1.7);

  const cabin = addBox(g, 1.58, low ? 0.43 : 0.56, low ? 1.8 : 2.05, glass, 0, 1.02, low ? -0.24 : -0.18);
  cabin.scale.x = 0.92;
  addBox(g, 1.44, 0.1, low ? 1.48 : 1.72, paint, 0, 1.25, low ? -0.28 : -0.23);
  addBox(g, 0.08, 0.45, 1.58, paint, 0.79, 1.02, low ? -0.29 : -0.24);
  addBox(g, 0.08, 0.45, 1.58, paint, -0.79, 1.02, low ? -0.29 : -0.24);
  addBox(g, 1.78, 0.11, 0.22, paint, 0, 0.81, -1.95);

  // Side blades / rocker panels
  addBox(g, 0.07, 0.16, 2.65, accent, 0.96, 0.5, 0);
  addBox(g, 0.07, 0.16, 2.65, accent, -0.96, 0.5, 0);

  // Lights
  addBox(g, 0.32, 0.1, 0.06, head, 0.61, 0.7, 2.12);
  addBox(g, 0.32, 0.1, 0.06, head, -0.61, 0.7, 2.12);
  addBox(g, 0.46, 0.1, 0.05, tail, 0.55, 0.69, -2.11);
  addBox(g, 0.46, 0.1, 0.05, tail, -0.55, 0.69, -2.11);
  addBox(g, 0.18, 0.07, 0.04, turn, 0.78, 0.68, 2.12);
  addBox(g, 0.18, 0.07, 0.04, turn, -0.78, 0.68, 2.12);

  // Bumpers, mirrors, exhaust
  addBox(g, 1.98, 0.12, 0.18, chrome, 0, 0.39, 2.24);
  addBox(g, 1.86, 0.1, 0.16, chrome, 0, 0.4, -2.22);
  addBox(g, 0.22, 0.09, 0.24, paint, 0.93, 0.92, 0.48);
  addBox(g, 0.22, 0.09, 0.24, paint, -0.93, 0.92, 0.48);
  addBox(g, 0.09, 0.09, 0.2, chrome, 0.58, 0.25, -2.24);
  addBox(g, 0.09, 0.09, 0.2, chrome, 0.35, 0.25, -2.24);

  if (low) {
    addBox(g, 1.5, 0.05, 0.36, paint, 0, 0.93, -2.05);
    addBox(g, 0.08, 0.24, 0.15, paint, 0.65, 0.76, -2.05);
    addBox(g, 0.08, 0.24, 0.15, paint, -0.65, 0.76, -2.05);
  }

  if (p.taxi) {
    addBox(g, 0.65, 0.23, 0.28, basic(0xffe9a2, { toneMapped: false }), 0, 1.43, -.1);
    addBox(g, 0.98, 0.05, 0.05, dark, 0, 1.43, -.1);
  }

  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
  const hubGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.30, 10);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Group();
      const tyre = new THREE.Mesh(wheelGeo, rubber);
      tyre.rotation.z = Math.PI / 2;
      const hub = new THREE.Mesh(hubGeo, chrome);
      hub.rotation.z = Math.PI / 2;
      wheel.add(tyre, hub);
      wheel.position.set(sx * 0.92, 0.38, sz * 1.36);
      g.add(wheel);
      wheels.push(wheel);
    }
  }

  // Ground glow and contact shadow
  const glowColor = p.police ? 0x243bff : (low ? 0xff3e9c : 0x42e8dc);
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 4.5),
    new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: low ? 0.2 : 0.08, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.02;
  g.add(glow);

  const shadow = contactShadow(0x06030e, 0.42);
  shadow.scale.set(2.8, 4.8, 1);
  shadow.position.y = 0.013;
  g.add(shadow);

  if (p.police) {
    addBox(g, 1.18, 0.08, 0.32, dark, 0, 1.37, 0.1);
    const red = basic(0xff1f4e, { toneMapped: false });
    const blue = basic(0x2f87ff, { toneMapped: false });
    const r = addBox(g, 0.34, 0.14, 0.22, red, -.28, 1.46, 0.1);
    const b = addBox(g, 0.34, 0.14, 0.22, blue, .28, 1.46, 0.1);
    g.userData.policeLights = [r, b];
    addBox(g, 0.92, 0.25, 4.15, basic(0xf2f1e7, { toneMapped: false }), 0, 0.78, 0);
    // restore cabin over the livery
    const cab = addBox(g, 1.58, 0.56, 2.05, glass, 0, 1.02, -0.18);
    cab.position.z = -0.18;
  }

  g.userData.kind = 'car';
  g.userData.preset = p;
  g.userData.wheels = wheels;
  g.userData.radius = 1.45;
  g.userData.headlights = [head, tail];
  return g;
}

/* ————————————————————————————— people ————————————————————————————— */
const SKIN = [0x8e5a44, 0xc68b67, 0xe4b38c, 0x6a4034, 0xf0c8a1, 0x9b634c];
const HAIR = [0x1b1014, 0x2b1713, 0x4a2219, 0xd0a45c, 0x0c0a10];

export function createCharacter(opts = {}) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: opts.skin ?? SKIN[0], roughness: 0.78, flatShading: true });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor ?? HAIR[0], roughness: 0.9, flatShading: true });
  const shirt = new THREE.MeshStandardMaterial({ color: opts.shirt ?? 0x2fcbbd, roughness: 0.7, flatShading: true });
  const pants = new THREE.MeshStandardMaterial({ color: opts.pants ?? 0x17182a, roughness: 0.82, flatShading: true });
  const shoe = new THREE.MeshStandardMaterial({ color: opts.shoes ?? 0xf1e8da, roughness: 0.65, flatShading: true });
  const accent = new THREE.MeshStandardMaterial({ color: opts.accent ?? 0xff5588, roughness: 0.6, flatShading: true });

  const body = new THREE.Group();
  g.add(body);

  // torso and jacket
  const torso = addBox(body, 0.48, 0.64, 0.28, shirt, 0, 1.25, 0);
  addBox(body, 0.5, 0.16, 0.3, accent, 0, 0.99, 0);
  addBox(body, 0.15, 0.62, 0.3, accent, 0.31, 1.22, 0);
  addBox(body, 0.15, 0.62, 0.3, accent, -0.31, 1.22, 0);
  addBox(body, 0.46, 0.18, 0.27, skin, 0, 1.55, 0.01);
  addBox(body, 0.4, 0.45, 0.24, shirt, 0, 1.31, 0.15);

  // head
  const head = new THREE.Group();
  head.position.set(0, 1.7, 0);
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 1), skin);
  skull.scale.set(0.92, 1.08, 0.92);
  head.add(skull);
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.205, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.66), hairMat);
  hairTop.position.y = 0.035;
  hairTop.scale.set(0.98, 1.05, 1);
  head.add(hairTop);
  if (opts.longHair) {
    const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.42, 7), hairMat);
    backHair.position.set(0, -0.2, -0.13);
    head.add(backHair);
  }
  if (opts.glasses !== false) {
    addBox(head, 0.27, 0.06, 0.04, accent, 0, 0.04, 0.18);
    addBox(head, 0.28, 0.015, 0.045, new THREE.MeshBasicMaterial({ color: 0x090712 }), 0, 0.04, 0.2);
  }
  body.add(head);

  // limbs
  const legGeo = boxGeo(0.17, 0.7, 0.18);
  const armGeo = boxGeo(0.14, 0.54, 0.15);
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  legL.position.set(-0.14, 0.92, 0);
  legR.position.set(0.14, 0.92, 0);
  for (const [leg, sx] of [[legL, -1], [legR, 1]]) {
    const m = new THREE.Mesh(legGeo, pants);
    m.position.y = -0.32;
    leg.add(m);
    const shoeM = addBox(leg, 0.2, 0.12, 0.33, shoe, sx * 0.01, -0.7, 0.05);
    shoeM.rotation.x = 0;
    body.add(leg);
  }
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  armL.position.set(-0.34, 1.47, 0);
  armR.position.set(0.34, 1.47, 0);
  for (const [arm, sx] of [[armL, -1], [armR, 1]]) {
    const m = new THREE.Mesh(armGeo, shirt);
    m.position.y = -0.25;
    arm.add(m);
    const hand = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), skin);
    hand.position.y = -0.54;
    arm.add(hand);
    body.add(arm);
  }

  // gold chains, bracelets, little details
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 4, 12, Math.PI), basic(0xffd36b, { toneMapped: false }));
  chain.position.set(0, 1.54, 0.13);
  chain.rotation.x = 0.2;
  body.add(chain);

  const gun = new THREE.Group();
  const gunMetal = mat(0x232231, { roughness: .25, metalness: .75 });
  addBox(gun, 0.09, 0.09, 0.48, gunMetal, 0, 0, 0.2);
  addBox(gun, 0.075, 0.22, 0.1, gunMetal, 0, -0.12, 0.02);
  addBox(gun, 0.06, 0.07, 0.2, gunMetal, 0, -0.02, 0.42);
  gun.position.set(0.06, -0.55, 0.05);
  gun.visible = !!opts.gun;
  armR.add(gun);

  const shadow = contactShadow(0x06030e, 0.4);
  shadow.scale.set(0.85, 0.7, 1);
  g.add(shadow);

  g.userData.kind = 'person';
  g.userData.body = body;
  g.userData.head = head;
  g.userData.legL = legL;
  g.userData.legR = legR;
  g.userData.armL = armL;
  g.userData.armR = armR;
  g.userData.gun = gun;
  g.userData.shadow = shadow;
  g.userData.walkCycle = 0;
  g.userData.aiming = false;
  return g;
}

export function animateCharacter(character, delta, speed, aiming = false) {
  const u = character.userData;
  const amount = Math.min(1, speed / 5.2);
  u.walkCycle += delta * (4 + speed * 1.1);
  const swing = Math.sin(u.walkCycle) * 0.72 * amount;
  u.legL.rotation.x = swing;
  u.legR.rotation.x = -swing;
  if (aiming) {
    u.armL.rotation.x = -1.33;
    u.armR.rotation.x = -1.42;
    u.armL.rotation.z = 0.12;
    u.armR.rotation.z = -0.18;
    u.body.rotation.y = 0;
  } else {
    u.armL.rotation.x = -swing * 0.8;
    u.armR.rotation.x = swing * 0.8;
    u.armL.rotation.z = 0.06;
    u.armR.rotation.z = -0.06;
    u.body.rotation.y = swing * 0.035;
  }
  u.body.position.y = Math.abs(Math.sin(u.walkCycle)) * 0.035 * amount;
  u.head.rotation.y = Math.sin(u.walkCycle * 0.3) * 0.06 * (1 - amount);
}

/* ————————————————————————————— pickups ————————————————————————————— */
export function createFlamingo() {
  const g = new THREE.Group();
  const pink = new THREE.MeshStandardMaterial({ color: 0xff5b9a, emissive: 0xff2a72, emissiveIntensity: 1.1, roughness: 0.38, metalness: 0.25, flatShading: true });
  const darkPink = new THREE.MeshStandardMaterial({ color: 0xff2f75, emissive: 0x8e0d34, emissiveIntensity: 0.7, roughness: 0.4, flatShading: true });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0x6f4204, emissiveIntensity: 0.8, roughness: 0.25, metalness: .65 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 7, 5), pink);
  body.scale.set(1.15, .82, .72);
  body.position.y = 0.88;
  g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 0.72, 6), pink);
  neck.position.set(0.17, 1.3, 0.02);
  neck.rotation.z = -0.24;
  g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), darkPink);
  head.position.set(0.27, 1.63, 0.02);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 5), gold);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.4, 1.62, 0.02);
  g.add(beak);
  const wing = new THREE.Mesh(new THREE.SphereGeometry(0.23, 6, 4), darkPink);
  wing.scale.set(.55, .75, .85);
  wing.position.set(-0.11, .95, 0);
  g.add(wing);
  for (const sx of [-0.12, 0.12]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.023, 0.52, 4), gold);
    leg.position.set(sx, 0.37, 0);
    g.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.17, .025, .06), gold);
    foot.position.set(sx, .11, .03);
    g.add(foot);
  }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0x18182a, metalness: .6, roughness: .3 }));
  base.position.y = .07;
  g.add(base);
  const halo = new THREE.Mesh(new THREE.RingGeometry(.55, .72, 24), new THREE.MeshBasicMaterial({ color: 0xff4b91, transparent: true, opacity: .24, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = .04;
  g.add(halo);
  g.userData.halo = halo;
  g.userData.kind = 'flamingo';
  return g;
}

export function createBriefcase() {
  const g = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x9a6036, roughness: .62, metalness: .08, flatShading: true });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0x6f4406, emissiveIntensity: 1, metalness: .7, roughness: .25 });
  addBox(g, .78, .52, .24, leather, 0, .34, 0);
  addBox(g, .8, .06, .26, gold, 0, .31, 0);
  addBox(g, .2, .08, .04, gold, 0, .44, .14);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.13, .025, 5, 10, Math.PI), gold);
  handle.position.y = .63;
  handle.rotation.x = Math.PI;
  g.add(handle);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.18, .85, 6, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .07, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  beam.position.y = 3.2;
  g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .78, 30), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = .04;
  g.add(ring);
  g.userData.ring = ring;
  g.userData.kind = 'briefcase';
  return g;
}

export function createWaypoint(color = 0xffd36b) {
  const g = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.42, .95, 7, 20, 1, true), beamMat);
  beam.position.y = 3.5;
  g.add(beam);
  const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(new THREE.RingGeometry(.75, .95, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = .06;
  g.add(ring);
  const chev = new THREE.Mesh(new THREE.ConeGeometry(.4, .7, 4), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  chev.rotation.x = Math.PI;
  chev.position.y = 2.2;
  g.add(chev);
  g.userData.kind = 'waypoint';
  g.userData.ring = ring;
  g.userData.beam = beam;
  g.userData.chev = chev;
  return g;
}
