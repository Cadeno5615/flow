// The land: headland, bay beach, palms, rocks, far ranges and birds. All geometry, no image files.

function makeCoast(scene, noise) {
  let s = 11; const R = (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * s / 2147483647; };
  const wob = (x, z) => Math.sin(x * .05 + z * .031) + .6 * Math.sin(x * .11 - z * .083 + 2) + .35 * Math.sin(x * .23 + z * .19);
  const inland = (x, z) => -Seabed.off(x, z);
  function height(x, z) {
    const l = inland(x, z); if (l < 0) return z > 40 ? -Math.min(4, Seabed.depth(x, z)) : l * .14;
    const pt = smooth(70, 10, z);                          // how much this is headland rather than beach
    const beach = 2.3 * (1 - Math.exp(-l * .038)) + smooth(26, 44, l) * 1.8;
    const rock = smooth(0, 9, l) * 5 + smooth(6, 60, l) * 19 + smooth(50, 210, l) * 42;
    const hill = smooth(44, 200, l) * 46;
    const h = mix(beach + hill, rock, pt);
    return h + wob(x, z) * mix(.25, 2.3, Math.max(pt, smooth(40, 120, l))) * smooth(2, 26, l) * (pt > .02 ? 1 : .22 + .78 * smooth(30, 60, l));
  }
  const group = new THREE.Group(); scene.add(group);

  // terrain, flat shaded
  const nx = 170, nz = 150, P = [], C = [], NN = [], v0 = new THREE.Vector3(), col = new THREE.Color(), sand = new THREE.Color('#ead3a4'), wet = new THREE.Color('#b59a72'), rockC = new THREE.Color('#a68871'), rockD = new THREE.Color('#7d6a60'), grass = new THREE.Color('#97a372'), bush = new THREE.Color('#6d8763');
  const gx = i => { const t = i / nx; return -330 + 380 * t + 330 * Math.pow(t, 3); }, gz = j => { const t = j / nz * 2 - 1; return 55 + 100 * t + 210 * Math.pow(t, 3); };
  const vert = (i, j) => { const w = Math.sin(i * 12.9 + j * 78.2) * .35, x = gx(i) + w * 1.6, z = gz(j) + Math.cos(i * 39.3 + j * 11.1) * .5; return [x, height(x, z), z]; };
  const tri = (a, b, c) => {
    const x = (a[0] + b[0] + c[0]) / 3, y = (a[1] + b[1] + c[1]) / 3, z = (a[2] + b[2] + c[2]) / 3; if (y < -1.6) return;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nX = uy * vz - uz * vy, nY = uz * vx - ux * vz, nZ = ux * vy - uy * vx, up = Math.abs(nY) / Math.hypot(nX, nY, nZ), l = inland(x, z), pt = smooth(66, 14, z), v = wob(x * 2.3, z * 2.1) * .5;
    col.copy(y < .5 ? wet : sand);
    if (pt > .4 && l < 60) col.copy(y < 1.6 ? rockD : rockC).lerp(rockD, clamp(.3 + v * .5, 0, 1) * .6);
    if (up > .8 && y > mix(3.0, 6.4, pt)) col.copy(grass).lerp(bush, clamp(.45 + v * .7, 0, 1));
    else if (l > 60) col.lerp(bush, .6);
    col.multiplyScalar(.94 + R() * .1);
    P.push(...a, ...b, ...c); const len = Math.hypot(nX, nY, nZ) * Math.sign(nY || 1), open = pt < .4 && y < 3.4 && l < 44;
    for (const p of [a, b, c]) { // sand is smooth and darkens where the water has been; rock and grass keep their facets
      if (open) { const e = 1.2; v0.set(height(p[0] - e, p[2]) - height(p[0] + e, p[2]), 2 * e, height(p[0], p[2] - e) - height(p[0], p[2] + e)).normalize(); NN.push(v0.x, v0.y, v0.z); col.copy(wet).lerp(sand, smooth(.12, .75, p[1] + .1 * Math.sin(p[0] * .5 + p[2] * .3))).lerp(grass, smooth(2.5, 3.3, p[1]) * .55).multiplyScalar(.985 + .02 * Math.sin(p[0] * .9 + p[2] * 1.7)); }
      else NN.push(nX / len, nY / len, nZ / len); C.push(col.r, col.g, col.b);
    }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1); tri(a, c, b); tri(b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3));
  group.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));

  const along = (z, l) => { const g = .042 * Math.max(0, z - 34); return BREAK.shoreX(z) + l * Math.sqrt(1 + g * g); }; // x at l metres inland
  const breeze = { value: new THREE.Vector2() };
  const sway = (m, k) => { m.onBeforeCompile = s => { s.uniforms.breeze = breeze; s.vertexShader = 'uniform vec2 breeze;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n float ph=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17,sw=(.35+.65*sin(breeze.x*1.3+ph)*sin(breeze.x*.43+ph*2.))*breeze.y*${k};transformed.z+=sw*position.y*position.y;transformed.y+=sin(breeze.x*3.1+ph+position.x*1.7+position.z)*breeze.y*${k}*position.y*.5;`); }; return m; };
  const inst = (geo, mat, list) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
    list.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(q[4] || 0, q[5] || 0, q[6] || 0); Array.isArray(q[3]) ? o.scale.set(...q[3]) : o.scale.setScalar(q[3]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q[7]) m.setColorAt(i, new THREE.Color(q[7])); });
    m.frustumCulled = false; group.add(m); return m;
  };
  const flat = c => new THREE.MeshPhongMaterial({ color: c, specular: 0, side: THREE.DoubleSide, flatShading: true });

  // rocks round the point
  const rocks = [];
  for (let i = 0; i < 170; i++) { const z = R(-78, 46), l = R(-5, 5) + (R() < .2 ? -3 : 0), x = BREAK.shoreX(z) + l, k = R(.5, 2.5) * (l < -3 ? .6 : 1); rocks.push([x, height(x, z) + k * .15, z, [k * R(.8, 1.5), k * R(.6, 1), k], R(0, 3), R(0, 6), R(0, 3), ['#85736a', '#96806f', '#6f6262'][i % 3]]); }
  inst(new THREE.DodecahedronGeometry(1, 0), flat('#ffffff'), rocks);

  // shrubs
  const shrubs = [];
  while (shrubs.length < 520) { const far = R() < .5, z = far ? R(40, 230) : R(-90, 60), l = far ? R(30, 130) : R(9, 130), x = far ? along(z, l) : BREAK.shoreX(z) + l, y = height(x, z); if (y < 3.1) continue; const k = R(.7, 2.4) * (l > 60 ? 1.7 : 1); shrubs.push([x, y + k * .3, z, [k * 1.25, k * .85, k * 1.2], 0, R(0, 6), 0, ['#66835e', '#7a9466', '#587862', '#97a169'][shrubs.length % 4]]); }
  inst(new THREE.IcosahedronGeometry(1, 1), sway(flat('#ffffff'), '.03'), shrubs);

  // palms: a bent trunk and drooping fronds
  const palm = (() => {
    const tp = [], fp = [], pt = t => [1.7 * t * t, 8 * t, .3 * Math.sin(t * 3)];
    for (let i = 0; i < 7; i++) { const a = pt(i / 7), b = pt((i + 1) / 7), r1 = .27 - i * .022, r2 = r1 - .022; for (let k = 0; k < 6; k++) { const q = k / 6 * 6.283, w = (k + 1) / 6 * 6.283, v = (p, r, t) => [p[0] + Math.cos(t) * r, p[1], p[2] + Math.sin(t) * r]; tp.push(...v(a, r1, q), ...v(b, r2, q), ...v(a, r1, w), ...v(a, r1, w), ...v(b, r2, q), ...v(b, r2, w)); } }
    const c = pt(1);
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * 6.283 + (k % 2) * .2, L = 3.5 + (k % 3) * .5, lift = k % 2 ? 1.5 : .6, at = t => [c[0] + Math.cos(a) * L * t, c[1] + lift * Math.sin(t * 2.6) - 2.3 * t * t, c[2] + Math.sin(a) * L * t];
      for (let i = 0; i < 6; i++) { const p = at(i / 6), q = at((i + 1) / 6), w = .62 * Math.sin((i + .35) / 6 * 3), w2 = .62 * Math.sin(Math.min(1, (i + 1.35) / 6) * 3), sx = -Math.sin(a), sz = Math.cos(a);
        for (const sd of [1, -1]) fp.push(...p, ...q, p[0] + sx * w * sd, p[1] - w * .75, p[2] + sz * w * sd, p[0] + sx * w * sd, p[1] - w * .75, p[2] + sz * w * sd, ...q, q[0] + sx * w2 * sd, q[1] - w2 * .75, q[2] + sz * w2 * sd); }
    }
    return [tp, fp].map(a => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g; });
  })();
  const palms = [];
  while (palms.length < 132) { const far = palms.length > 62, z = far ? R(70, 215) : R(-66, 60), l = far ? R(31, 62) : R(9, 60), x = far ? along(z, l) : BREAK.shoreX(z) + l, y = height(x, z); if (y < 2.2) continue; palms.push([x, y - .2, z, R(.72, 1.35), 0, R(2.4, 4.6), R(-.05, .1), palms.length % 3 ? '#74906a' : '#8ca36c']); }
  inst(palm[0], sway(flat('#a08770'), '.006'), palms.map(p => p.slice(0, 7))); inst(palm[1], sway(flat('#ffffff'), '.006'), palms);

  // one small house above the point, with a light on
  const hx = BREAK.shoreX(-12) + 27, hy = height(hx, -12), house = new THREE.Group();
  const box = (w, h, d, c, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || flat(c)); b.position.set(x, y, z); house.add(b); return b; };
  box(6, 2.6, 5, '#efe3cb', 0, 2.4, 0); box(7.8, .28, 6.8, '#c07a5e', -.3, 4, 0).rotation.z = .1; box(8, .2, 6, '#8a6a4a', -1, 1.05, 0);
  for (const z of [-2.4, 2.4]) box(.2, 5, .2, '#6e563f', -4, 1.4, z);
  box(.1, 1.2, 1.6, 0, -3.05, 2.6, .8, new THREE.MeshBasicMaterial({ color: '#ffd68a' })); box(.1, 1.8, .9, '#2f5f64', -3.05, 2.1, -1.2);
  house.position.set(hx, hy, -12); group.add(house);

  // far ranges, each paler than the last
  const ranges = [[520, 74, 4.2], [780, 128, 9.1], [1120, 190, 17.7]].map(([r, h, k], n) => {
    const p = [], N = 150, at = i => { const t = i / N, a = -.62 + t * 3.1, e = smooth(0, .16 + n * .06, t) * smooth(1, .85, t); const y = h * e * (.42 + .3 * Math.abs(Math.sin(a * k * .37 + n)) + .2 * Math.abs(Math.sin(a * k + n * 2)) + .07 * Math.sin(a * k * 4.7)); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1); p.push(a[0], -4, a[2], ...a, b[0], -4, b[2], b[0], -4, b[2], ...a, ...b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false })); m.position.set(40, 0, 0); group.add(m); return m;
  });

  // birds
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.16, 0, 0, .2, 1, .12, .02, 1, .12, .02, 0, 0, .2, 1.7, 0, .22], 3));
  const white = new THREE.MeshBasicMaterial({ color: '#f7f2e6', side: THREE.DoubleSide }), birds = [];
  for (let i = 0; i < 7; i++) { const b = new THREE.Group(), l = new THREE.Mesh(wing, white), r = new THREE.Mesh(wing, white); r.scale.x = -1; b.add(l, r); b.userData = { l, r, o: i * .9, rad: 24 + i * 5, h: 13 + (i * 3.7) % 9, f: 5 + i % 3 }; group.add(b); birds.push(b); }
  group.traverse(o => { if (o.isMesh && !ranges.includes(o) && !birds.some(b => b.children.includes(o))) { o.castShadow = true; o.receiveShadow = true; } }); group.children[0].castShadow = false;
  const land = new THREE.Color('#5c7f7c');
  return {
    height, group,
    step(t, haze, wind = 0) {
      breeze.value.set(t, .5 * Math.sign(wind) * (.6 + Math.abs(wind) * .45));
      ranges.forEach((m, i) => m.material.color.copy(land).lerp(haze, [.5, .7, .84][i]));
      for (const b of birds) { const d = b.userData, a = t * .16 + d.o; b.position.set(22 + Math.cos(a) * d.rad * 1.6, d.h + Math.sin(a * 2.3) * 1.6, -26 + Math.sin(a) * d.rad); b.rotation.y = -a + Math.PI; const f = Math.sin(t * d.f + d.o) * .5 * smooth(-.2, .5, Math.sin(t * .4 + d.o * 2)) + .12; d.l.rotation.z = f; d.r.rotation.z = -f; }
    }
  };
}
