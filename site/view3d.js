// The 3D mountain: terrain, trees, trail lines and level labels. Draws only when something changes.
globalThis.view3d = (() => {
  const gl = document.getElementById('gl'), top = document.getElementById('map'), msg = document.getElementById('msg'), ctx = top.getContext('2d');
  const api = { onpick() {}, onarea() {} }, T = globalThis.THREE;
  const COL = { g: '#0f8a3a', b: '#1258d0', k: '#111416', x: '#111416', '': '#6b4ba1' }, SOFT = { g: '#58ad79', b: '#7aa2e2', k: '#6d777c', x: '#6d777c', '': '#a48fc4' };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let R, scene, cam, M, H, A, EX, trails = [], lifts = [], view = 'open', sel = null, over = null, shown = '', world, lines, hl, mats = [], box = [], W = 0, Hh = 0, raf = 0, anim = null, floor = 0, treeH = 10, peak, base;
  const C = { x: 0, z: 0, d: 2000, yaw: 0, pitch: .7 }; // the point looked at, distance, turn and tilt
  try { R = new T.WebGLRenderer({ canvas: gl, antialias: true, alpha: true }); R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.sortObjects = true; } catch { R = null; }
  if (!R) { msg.hidden = false; msg.textContent = 'The 3D map needs graphics support that this browser has turned off. The trail list still works.'; }
  else { cam = new T.PerspectiveCamera(32, 1, 1, 20000); scene = new T.Scene(); scene.add(new T.HemisphereLight('#ffffff', '#8fabba', .60)); const sun = new T.DirectionalLight('#fff6e8', .72); sun.position.set(-.75, .8, .25); scene.add(sun); }
  const up = o => o.st === 'open' || o.st === 'part';
  // Mountains with many open trails: the full view shows area names, and trail names come in as you zoom.
  let busy = false, focus = '', fitD = 2600, areas = [], tags = [];
  const near = () => fitD / C.d, wide = () => busy && !focus && areas.length > 1 && near() < 1.5, lit = o => !focus || o.area === focus;

  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const grid = (a, x, y) => { // smooth lookup in the terrain grid
    const u = Math.max(0, Math.min(M.nx - 1.001, x / M.g)), v = Math.max(0, Math.min(M.ny - 1.001, y / M.g)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * M.nx + i;
    return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + M.nx] * (1 - f) + a[k + M.nx + 1] * f) * g;
  };
  const hAt = (x, y) => grid(H, x, y);
  const P3 = (x, y, lift = 0) => [x - M.w / 2, hAt(x, y) + lift, y - M.h / 2];
  const drape = p => { const out = []; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12)); for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push(P3(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, 1)); } return out; };
  const wire = p => { const a = P3(...p[0], treeH * 1.6), b = P3(...p[p.length - 1], treeH * 1.6), n = 16, out = []; for (let k = 0; k <= n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; out.push([x, Math.max(a[1] + (b[1] - a[1]) * t, hAt(x + M.w / 2, z + M.h / 2) + treeH), z]); } return out; };

  // Lines keep the same thickness on screen at any distance.
  const VS = `attribute vec3 a,b,tint;attribute float dash,run;uniform vec2 size;uniform float width,bias;varying vec2 q;varying float len,vd,vr;varying vec3 vc;
  vec4 view(vec3 p){vec4 v=modelViewMatrix*vec4(p,1.);v.xyz*=max(.02,1.-bias/length(v.xyz));return v;}
  void main(){vec4 A=view(a),B=view(b);float n=-1.5;if(A.z>n&&B.z>n){gl_Position=vec4(2.,2.,2.,1.);return;}if(A.z>n)A=mix(B,A,(n-B.z)/(A.z-B.z));if(B.z>n)B=mix(A,B,(n-A.z)/(B.z-A.z));
  A=projectionMatrix*A;B=projectionMatrix*B;vec3 s=A.xyz/A.w,e=B.xyz/B.w;vec2 d=(e.xy-s.xy)*size*.5;len=length(d);d=len>.001?d/len:vec2(1.,0.);vec2 o=vec2(-d.y,d.x);float r=width*.5+1.;
  q=vec2(mix(-r,len+r,position.y),position.x*r);vec2 px=d*(position.y>.5?r:-r)+o*position.x*r;vec3 c=position.y>.5?e:s;gl_Position=vec4(c.xy+px/size*2.,c.z,1.);vc=tint;vd=dash;vr=run;}`;
  const FS = `precision highp float;uniform float width;varying vec2 q;varying float len,vd,vr;varying vec3 vc;void main(){vec2 p=vec2(q.x-clamp(q.x,0.,len),q.y);float e=length(p)-width*.5;if(vd>.5&&mod(vr,2.)>.95)discard;float k=1.-smoothstep(-.6,.6,e);if(k<.02)discard;gl_FragColor=vec4(vc,k);}`;
  function strip(items, width, order) { // items: [points, colour, dashed]
    const a = [], b = [], c = [], d = [], r = [];
    for (const [p, col, dash] of items) { const t = new T.Color(col); for (let i = 1; i < p.length; i++) { a.push(...p[i - 1]); b.push(...p[i]); c.push(t.r, t.g, t.b); d.push(dash ? 1 : 0); r.push(i / 2 | 0); } }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [n, v, k] of [['a', a, 3], ['b', b, 3], ['tint', c, 3], ['dash', d, 1], ['run', r, 1]]) g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(v), k));
    g.instanceCount = d.length;
    const m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { size: { value: new T.Vector2(W, Hh) }, width: { value: width }, bias: { value: treeH * 3 } }, transparent: true, depthWrite: false, side: T.DoubleSide });
    m.userData.w = width; const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o;
  }
  const drop = o => { if (!o) return; scene.remove(o); o.traverse(c => { c.geometry?.dispose(); if (c.material) { c.material.map?.dispose(); c.material.dispose(); } }); };

  function land() {
    drop(world); world = new T.Group();
    const raw = bytes(M.hgt), h16 = new Uint16Array(raw.buffer, 0, raw.length / 2), al = bytes(M.land), span = M.z1 - M.z0;
    // Gentle hills get more vertical stretch than big mountains so that every map reads clearly.
    const true_ = span / M.m; EX = Math.max(1.45, Math.min(3.4, 640 / true_)); H = new Float32Array(h16.length); for (let i = 0; i < H.length; i++) H[i] = h16[i] / 65535 * true_ * EX; A = al;
    const all = [...trails, ...lifts].flatMap(o => o.all);
    // Ground picture: snow, with soft forest shade between the runs
    const S = Math.min(1, 1800 / Math.max(M.w, M.h)), cv = document.createElement('canvas'); cv.width = M.w * S; cv.height = M.h * S; const g = cv.getContext('2d', { willReadFrequently: true });
    g.scale(S, S); g.fillStyle = '#a9c6bd'; g.fillRect(0, 0, M.w, M.h); g.lineCap = g.lineJoin = 'round';
    const wide = Math.max(13, 34 / M.m), paint = (w, c) => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (const p of all) p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
    paint(wide * 1.35, '#cfe0dd'); paint(wide, '#fbfdff');
    const im = g.getImageData(0, 0, cv.width, cv.height), px = im.data, bare = M.wood < 9e3 ? (M.wood - M.z0) / span : 9, lim = bare * true_ * EX;
    const isRun = (x, y) => { const k = ((y * S | 0) * cv.width + (x * S | 0)) * 4; return px[k] > 200; };
    const n = innerWidth < 800 ? 11000 : 26000, land = al.reduce((s, v) => s + v / 255, 0) * M.g * M.g, step = Math.max(8, Math.sqrt(land / n)); treeH = step * 1.55;
    const spots = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = step; y < M.h - step; y += step * .87) for (let x = step; x < M.w - step; x += step) { const X = x + (rnd() - .5) * step * .9, Y = y + (rnd() - .5) * step * .9, a = grid(al, X, Y); if (a < 120 || isRun(X, Y) || isRun(X + step * .35, Y) || isRun(X - step * .35, Y)) continue; const h = hAt(X, Y); if (rnd() < (h - lim) / (.12 * true_ * EX) + .5) continue; spots.push([X, h, Y, rnd()]); }
    for (let j = 0, k = 0; j < cv.height; j++) for (let i = 0; i < cv.width; i++, k += 4) { const x = i / S, y = j / S; px[k + 3] = grid(al, x, y); if (bare < 2) { const t = Math.max(0, Math.min(1, (hAt(x, y) - lim) / (.1 * true_ * EX) + .5)); px[k] += (250 - px[k]) * t; px[k + 1] += (252 - px[k + 1]) * t; px[k + 2] += (255 - px[k + 2]) * t; } }
    g.putImageData(im, 0, 0);
    const tex = new T.CanvasTexture(cv); tex.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); tex.premultiplyAlpha = false;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j < M.ny; j++) for (let i = 0; i < M.nx; i++) { const x = i * M.g, y = j * M.g; pos.push(x - M.w / 2, H[j * M.nx + i], y - M.h / 2); uv.push(x / M.w, 1 - y / M.h); if (i < M.nx - 1 && j < M.ny - 1) { const k = j * M.nx + i; if (al[k] + al[k + 1] + al[k + M.nx] + al[k + M.nx + 1]) idx.push(k, k + M.nx, k + 1, k + 1, k + M.nx, k + M.nx + 1); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const ground = new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: .03 })); ground.renderOrder = 0; world.add(ground);
    const cone = new T.ConeGeometry(step * .40, treeH, 5, 1, true); cone.translate(0, treeH * .42, 0);
    const wood = new T.InstancedMesh(cone, new T.MeshLambertMaterial({ color: '#ffffff' }), spots.length), m4 = new T.Matrix4(), col = new T.Color();
    spots.forEach(([x, h, y, r], i) => { const s = .75 + r * .5; m4.makeScale(s, s, s); m4.setPosition(x - M.w / 2, h, y - M.h / 2); wood.setMatrixAt(i, m4); col.setHSL(.43 + r * .035, .24, .40 + ((r * 7) % 1) * .10); wood.setColorAt(i, col); });
    wood.frustumCulled = false; wood.renderOrder = 1; world.add(wood); scene.add(world);
    floor = Math.min(...H);
  }

  function draw() { // (re)build the trail lines
    drop(lines); lines = new T.Group();
    const full = view === 'all', closed = trails.filter(o => o.name && !up(o)), T1 = trails.filter(o => up(o) && lit(o) && !(busy && view === 'lifts')), rest = trails.filter(o => up(o) && !T1.includes(o)), L1 = lifts.filter(up);
    const it = (a, c) => a.flatMap(o => o.pts.map(p => [p, c(o), o.st === 'part']));
    const solid = (a, c) => a.flatMap(o => o.pts.map(p => [p, c, false]));
    lines.add(strip(it(closed, o => full ? SOFT[o.d] : '#a5b4b8').map(x => [x[0], x[1], false]), full ? 2.6 : 1.4, 2));
    lines.add(strip(solid(lifts.filter(o => !up(o)), '#8b979a'), view === 'lifts' ? 2.4 : 1.2, 3));
    lines.add(strip(it(rest, o => SOFT[o.d]), 2, 3.5));
    lines.add(strip(solid(T1, '#ffffff'), 10, 4), strip(it(T1, o => COL[o.d]), 6, 5), strip(it(T1.filter(o => o.raw), () => '#ffffff'), 3.01, 5.5), strip(solid(L1, '#ffffff'), 6.5, 6), strip(solid(L1, '#f0560c'), 3.4, 7));
    scene.add(lines); mark();
  }
  function mark() { drop(hl); hl = null; if (sel) { hl = new T.Group(); hl.add(strip(sel.pts.map(p => [p, '#ffd000', false]), 17, 8), strip(sel.pts.map(p => [p, '#ffffff', false]), 10, 9), strip(sel.pts.map(p => [p, sel.kind === 'l' ? '#f0560c' : COL[sel.d], false]), 6, 10)); if (sel.raw) hl.add(strip(sel.pts.map(p => [p, '#ffffff', false]), 3.01, 11)); scene.add(hl); } render(); }

  function place(c = C) { const ty = M ? hAt(c.x + M.w / 2, c.z + M.h / 2) * .55 + mid * .45 : 0, r = Math.cos(c.pitch) * c.d; cam.position.set(c.x + Math.sin(c.yaw) * r, ty + Math.sin(c.pitch) * c.d, c.z + Math.cos(c.yaw) * r); cam.lookAt(c.x, ty, c.z); cam.near = Math.max(2, c.d * .02); cam.far = c.d + 9000; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
  let mid = 0; const v3 = R && new T.Vector3();
  const scr = p => { v3.set(p[0], p[1], p[2]).project(cam); return v3.z > 1 ? null : [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * Hh]; };
  function hidden(p) { // is a hill in front of this point?
    const c = cam.position, dx = c.x - p[0], dy = c.y - p[1], dz = c.z - p[2], L = Math.hypot(dx, dy, dz), far = Math.min(L * .9, 1500);
    for (let s = 24; s < far; s += 22) { const x = p[0] + dx / L * s + M.w / 2, z = p[2] + dz / L * s + M.h / 2, y = p[1] + dy / L * s; if (x < 0 || z < 0 || x > M.w || z > M.h || y > ceil) return false; if (grid(A, x, z) > 90 && hAt(x, z) > y + treeH * 1.4) return true; } return false;
  }
  let ceil = 1e9;
  const aim = c => { c.pitch = Math.max(.22, Math.min(1.5, c.pitch)); c.d = Math.max(170, Math.min(7000, c.d)); c.x = Math.max(-M.w / 2, Math.min(M.w / 2, c.x)); c.z = Math.max(-M.h / 2, Math.min(M.h / 2, c.z)); return c; };
  function go(to) { const from = { ...C }, t0 = performance.now(); aim(to); if (still.matches || !shown) { Object.assign(C, to); anim = null; return render(); } anim = t => { const k = Math.min(1, (t - t0) / 520), e = 1 - (1 - k) ** 3; for (const n in C) C[n] = from[n] + (to[n] - from[n]) * e; if (k === 1) anim = null; }; render(); }
  // Find the camera that frames a set of points.
  function frame(pts, c, pad, least = 0) {
    const foot = document.getElementById('key').offsetHeight, bot = foot ? foot + 26 : 26, side = W > 700 ? 74 : 30, availW = W - pad * 2 - side, availH = Hh - pad * 2 - bot;
    for (let i = 0; i < 14; i++) {
      place(c); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { v3.set(p[0], p[1], p[2]).applyMatrix4(cam.matrixWorldInverse); const z = Math.max(5, -v3.z), f = Hh / 2 / Math.tan(cam.fov * Math.PI / 360), X = W / 2 + v3.x / z * f, Y = Hh / 2 - v3.y / z * f; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
      const u = c.d * 2 * Math.tan(cam.fov * Math.PI / 360) / Hh, ex = ((x0 + x1) / 2 - (W - side) / 2) * u, ey = ((y0 + y1) / 2 - (Hh - bot) / 2) * u / Math.max(.45, Math.sin(c.pitch)), s = Math.sin(c.yaw), k = Math.cos(c.yaw);
      c.x += (ex * k + ey * s) * .8; c.z += (-ex * s + ey * k) * .8; c.d = Math.max(least, c.d * (1 + (Math.max((x1 - x0) / availW, (y1 - y0) / availH) - 1) * .8));
    } return c;
  }
  const home = () => ({ x: 0, z: 0, d: 2600, yaw: 0, pitch: M.face > .75 ? .66 : .88 });
  api.fit = () => { if (!R || !M || !W) return; const c = frame([...trails, ...lifts].flatMap(o => o.pts.flat()), home(), 18); fitD = c.d; go(c); };
  api.focus = a => { if (!R || !M) return; focus = a; draw(); const t = trails.filter(o => o.area === a), s = t.some(up) ? t.filter(up) : t; if (!a || !s.length) return api.fit(); go(frame(s.flatMap(o => o.pts.flat()), home(), 46, 420)); };
  api.fly = o => { if (!R) return; const c = frame(o.pts.flat(), { ...C, pitch: Math.max(C.pitch, .6) }, 90, 620); go(c); };
  api.zoom = f => R && go({ ...C, d: C.d / f });
  api.turn = s => R && go({ ...C, yaw: C.yaw + s * Math.PI / 6 });
  api.tilt = () => { if (!R) return false; const flat = C.pitch < 1.2; go({ ...C, pitch: flat ? 1.5 : home().pitch }); return flat; };
  api.mode = v => { view = v; if (R && M) { draw(); } };
  api.select = o => { sel = o; over = null; if (R) mark(); };
  api.show = (id, m, t, l, v, counts) => {
    trails = t; lifts = l; view = v; sel = over = null; if (!R) return; const fresh = shown !== id; if (fresh) focus = ''; busy = t.filter(up).length > 40; M = m; size();
    if (fresh) { land(); mid = H.reduce((a, b) => a + b, 0) / H.length; ceil = Math.max(...H) + treeH * 2; }
    for (const o of trails) o.pts = o.all.map(drape); for (const o of lifts) o.pts = o.all.map(wire);
    for (const o of [...trails, ...lifts]) { o.long = o.pts.reduce((a, b) => b.length > a.length ? b : a); }
    const by = new Map(); for (const o of trails) if (o.area && !/^terrain park|skiway/i.test(o.area)) by.set(o.area, [...(by.get(o.area) || []), o]);
    areas = [...by].map(([name, a]) => { const m = (a.some(up) ? a.filter(up) : a).map(o => o.long[o.long.length >> 1]), mid = k => m.map(p => p[k]).sort((x, y) => x - y)[m.length >> 1], x = mid(0), z = mid(2); return { name, n: counts?.get(name) ?? a.filter(up).length, p: m.reduce((b, p) => Math.hypot(p[0] - x, p[2] - z) < Math.hypot(b[0] - x, b[2] - z) ? p : b) }; }).sort((a, b) => b.n - a.n);
    const ends = [...trails, ...lifts].flatMap(o => o.pts.flat()); peak = ends.reduce((a, b) => b[1] > a[1] ? b : a); base = ends.reduce((a, b) => b[1] < a[1] ? b : a);
    draw(); if (fresh) { Object.assign(C, home()); shown = ''; api.fit(); shown = id; }
  };
  let sized = '';
  function size() { const b = gl.parentElement.getBoundingClientRect(); const r = Math.min(devicePixelRatio || 1, 2), now = [b.width, b.height, r].join(); if (!b.width || now === sized) return; sized = now; /* setting a size wipes both pictures, so only when it changed */ W = b.width; Hh = b.height; R.setSize(W, Hh, false); cam.aspect = W / Hh; top.width = W * r; top.height = Hh * r; ctx.setTransform(r, 0, 0, r, 0, 0); }

  function render() { if (R && !raf) raf = requestAnimationFrame(t => { raf = 0; if (!M || !W) return; if (anim) anim(t); paint(); if (anim) render(); }); }
  function paint() {
    aim(C); place(); const thick = busy ? Math.max(.52, Math.min(1.1, .52 * near() ** .8)) : Math.max(.62, Math.min(1.25, 1500 / C.d));
    for (const g of [lines, hl]) g?.children.forEach(o => { const u = o.material.uniforms; u.size.value.set(W, Hh); u.width.value = o.material.userData.w * (o.material.userData.w > 3 ? thick : 1); u.bias.value = treeH * 3; });
    R.render(scene, cam); labels();
  }
  function text(s, x, y, color, font, halo) { ctx.font = font; ctx.lineJoin = 'round'; ctx.lineWidth = halo; ctx.strokeStyle = '#fff'; ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y); }
  function labels() {
    ctx.clearRect(0, 0, W, Hh); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const o0 = top.getBoundingClientRect(); box = ['zoom', 'card', 'key'].map(i => document.getElementById(i).getBoundingClientRect()).filter(b => b.width).map(b => [b.left - o0.left - 4, b.top - o0.top - 4, b.right - o0.left + 4, b.bottom - o0.top + 4]);
    const close = busy ? near() > 3 : C.d < 1150 || trails.length < 45, F = 'Overpass, system-ui, sans-serif', free = r => !box.some(b => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]);
    if (!sel) for (const [p, s] of [[peak, `Top ${M.top.toLocaleString()} ft`], [base, `Base ${M.base.toLocaleString()} ft`]]) { const q = scr(p); if (!q) continue; ctx.font = `700 12px ${F}`; const w = ctx.measureText(s).width / 2 + 8, y = q[1] + (p === peak ? -20 : 20); if (q[0] < w || q[0] > W - w || y < 12 || y > Hh - 12 || !free([q[0] - w, y - 11, q[0] + w, y + 11])) continue; ctx.fillStyle = '#122524'; ctx.beginPath(); ctx.rect(q[0] - w, y - 11, w * 2, 21); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(s, q[0], y + 1); box.push([q[0] - w - 3, y - 14, q[0] + w + 3, y + 13]); }
    tags = [];
    const small = W < 500, hh = small ? 11 : 19; // phones get the name only
    if (wide() && view !== 'lifts') for (const a of areas) {
      const q = scr(a.p); if (!q) continue; const s = a.n ? `${a.n} open` : 'Closed'; ctx.font = `700 ${small ? 11.5 : 14.5}px ${F}`; const w = Math.max(ctx.measureText(a.name).width, small ? 0 : 50) / 2 + (small ? 6 : 10);
      for (const dy of [0, -1, 1, -2, 2]) { const x = Math.max(w + 4, Math.min(W - w - 4, q[0])), y = q[1] + dy * (hh * 2 + 4), b = [x - w, y - hh, x + w, y + hh]; if (b[1] < 4 || b[3] > Hh - 4 || !free(b)) continue;
        ctx.globalAlpha = a.n ? .95 : .8; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1225244d'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(b[0], b[1], w * 2, hh * 2, small ? 6 : 8) : ctx.rect(b[0], b[1], w * 2, hh * 2); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = '#122524'; ctx.fillText(a.name, x, small ? y + 1 : y - 6); if (!small) { ctx.font = `600 12px ${F}`; ctx.fillStyle = a.n ? COL.g : '#5b6b6a'; ctx.fillText(s, x, y + 10); } box.push([b[0] - 3, b[1] - 3, b[2] + 3, b[3] + 3]); tags.push([b, a.name]); break; }
    }
    const rank = o => o === sel ? 0 : o === over ? 1 : up(o) ? (o.kind === 'l' ? (view === 'lifts' ? 2 : 4) : 3) : 5;
    const list = [...trails, ...lifts].filter(o => o.name && (rank(o) < 2 || !(wide() && view !== 'lifts') && (o.kind === 'l' || lit(o) && !(busy && view === 'lifts')) && (rank(o) < 5 || close && o.kind === 't' || view === 'lifts' && o.kind === 'l' && !(busy && near() < 1.5)))).sort((a, b) => rank(a) - rank(b) || b.len - a.len);
    const gap = busy ? Math.max(4, 36 - near() * 10) : 4; // more room between names until you zoom in
    for (const o of list) {
      const r = rank(o), big = r < 5, fs = r < 2 ? 15 : big ? 13.5 : 12; ctx.font = `${big ? 700 : 600} ${fs}px ${F}`; const w = ctx.measureText(o.name).width / 2 + 2, L = o.long;
      for (const f of [.5, .36, .64, .22, .8]) {
        const p = L[Math.round((L.length - 1) * f)], q = scr(p); if (!q || q[0] < w || q[0] > W - w || q[1] < 10 || q[1] > Hh - 10) continue;
        const b = [q[0] - w, q[1] - fs * .62, q[0] + w, q[1] + fs * .62]; if (r > 0 && (!free(b) || hidden(p))) continue;
        box.push([b[0] - gap, b[1] - gap / 2, b[2] + gap, b[3] + gap / 2]); text(o.name, q[0], q[1] + 1, o.kind === 'l' ? '#a93800' : big ? COL[o.d] : '#4c5b60', ctx.font, big ? 5 : 3.5); break;
      }
    }
  }
  function hit(x, y, reach) { let best = null, bd = reach; for (const o of [...trails, ...lifts]) { if (!o.name) continue; const bonus = up(o) ? 4 : 0; for (const p of o.pts) { let a = null; for (const v of p) { const b = scr(v); if (a && b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) - bonus; if (d < bd && !hidden(v)) { bd = d; best = o; } } a = b; } } } return best; }

  // Moving around: drag moves, right-drag or two fingers turn and tilt, wheel or pinch zooms.
  const ptr = new Map(); let moved = 0, spin = false;
  const at = e => { const b = top.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const slide = (dx, dy) => { const u = C.d * 2 * Math.tan(cam.fov * Math.PI / 360) / Hh, ey = dy * u / Math.max(.5, Math.sin(C.pitch)), ex = dx * u, s = Math.sin(C.yaw), k = Math.cos(C.yaw); C.x -= ex * k + ey * s; C.z -= -ex * s + ey * k; };
  const zoomAt = (f, x, y) => { const d = Math.max(170, Math.min(7000, C.d / f)), k = 1 - d / C.d; slide(-(x - W / 2) * k, -(y - Hh / 2) * k); C.d = d; };
  if (R) {
    top.addEventListener('wheel', e => { e.preventDefault(); if (!M) return; anim = null; zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0014)), ...at(e)); render(); }, { passive: false });
    top.addEventListener('contextmenu', e => e.preventDefault());
    top.addEventListener('pointerdown', e => { if (!M) return; anim = null; ptr.set(e.pointerId, at(e)); if (ptr.size === 1) { moved = 0; spin = e.button === 2 || e.shiftKey || e.ctrlKey; } top.setPointerCapture(e.pointerId); top.classList.add('drag'); });
    top.addEventListener('pointermove', e => {
      const q = at(e), p = ptr.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse' && M && !anim) { const g = tags.some(([b]) => q[0] > b[0] && q[0] < b[2] && q[1] > b[1] && q[1] < b[3]), o = g ? null : hit(...q, 9); top.classList.toggle('over', !!o || g); if (o !== over) { over = o; render(); } } return; }
      const dx = q[0] - p[0], dy = q[1] - p[1];
      if (ptr.size === 2) { const o = [...ptr].find(([k]) => k !== e.pointerId)[1], a0 = Math.atan2(p[1] - o[1], p[0] - o[0]), a1 = Math.atan2(q[1] - o[1], q[0] - o[0]), d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(q[0] - o[0], q[1] - o[1]); slide(dx / 2, dy / 2); if (d0) zoomAt(d1 / d0, (q[0] + o[0]) / 2, (q[1] + o[1]) / 2); let t = a1 - a0; if (t > 3) t -= 6.2832; if (t < -3) t += 6.2832; C.yaw += t; moved = 99; }
      else if (ptr.size === 1) { moved += Math.hypot(dx, dy); if (spin) { C.yaw -= dx * .006; C.pitch += dy * .005; } else slide(dx, dy); }
      ptr.set(e.pointerId, q); render();
    });
    const end = e => { if (!ptr.delete(e.pointerId) || ptr.size) return; top.classList.remove('drag'); if (e.type === 'pointerup' && moved < 6 && !spin) { const [x, y] = at(e), g = tags.find(([b]) => x > b[0] && x < b[2] && y > b[1] && y < b[3]); if (g) return api.onarea(g[1]); const o = hit(...at(e), e.pointerType === 'mouse' ? 11 : 20); api.onpick(o); } };
    top.addEventListener('pointerup', end); top.addEventListener('pointercancel', end);
    top.addEventListener('pointerleave', () => { if (over) { over = null; render(); } });
    top.addEventListener('keydown', e => { const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k && M) { e.preventDefault(); slide(...k); render(); } else if (e.key === '+' || e.key === '=') api.zoom(1.4); else if (e.key === '-') api.zoom(1 / 1.4); });
    let first = true, was = ''; const ro = new ResizeObserver(() => { const b = gl.parentElement.getBoundingClientRect(), n = b.width + 'x' + b.height; if (n === was) return; was = n; size(); if (M) first ? render() : api.fit(); first = false; }); ro.observe(gl.parentElement);
    document.fonts?.ready.then(render);
  }
  return api;
})();
