// Spell effects drawn by shaders rather than loose sparks.
// Fire: sheets of flame (rolling noise, tongues that tear off at the top, a white-hot root).  A danger zone is ringed
// with low flames that climb as it comes due and its floor glows through like coals; when it goes off, a full column
// of fire stands in it for a moment.
// Black water (the Saint's last form): the same shapes made of liquid - opaque, near black, hard-edged, twisting as it
// climbs, with pale foam where it tears - plus the whirlpool she stands over, the column that closes round her, and
// the walls of water she sends out across the floor.
import * as THREE from 'three';

const NOISE = `
  float h3(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<3;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s; }`;
const UNI = () => ({ uT: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uK: { value: 1 }, uR: { value: 1 }, uH: { value: 1 }, uSeed: { value: 0 }, uFill: { value: 0 } });
const VS = `varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const wallMat = () => new THREE.ShaderMaterial({
  uniforms: UNI(), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VS,
  fragmentShader: `uniform float uT,uK,uR,uH,uSeed,uFill; uniform vec3 uA,uB; varying vec2 vU; varying vec3 vP; ${NOISE}
    void main(){
      float y=vU.y; vec3 q=vec3(vP.x*uR*1.5, y*uH*1.1-uT*2.4, vP.z*uR*1.5)+uSeed;
      float n=fbm(q), n2=fbm(q*2.3+vec3(0.0,-uT*1.6,5.0));
      float body=(1.0-y)*(1.0-y*0.55);                                  // dense at the root, thinning upward
      float f=n*0.7+n2*0.45;
      float d=body*1.55+f-0.95-(1.0-uK)*0.9;                             // tongues tear off where the noise runs out
      float a=smoothstep(0.0,0.3,d)*smoothstep(0.0,0.06,y+0.02);
      float heat=clamp(d*1.3+body*0.5,0.0,1.6);
      vec3 col=mix(uA,uB,smoothstep(0.15,0.8,heat)); col=mix(col,vec3(1.0,0.94,0.82),smoothstep(1.05,1.6,heat)*0.35);
      col*=1.0-0.55*smoothstep(0.35,1.0,y)*(1.0-smoothstep(0.5,1.2,heat));   // the tips cool to a dull red before they go out
      gl_FragColor=vec4(col*(0.3+0.28*uK),a*uK*(0.6+0.25*uFill));
    }` });
const floorMat = () => new THREE.ShaderMaterial({
  uniforms: UNI(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec2 vU; void main(){ vU=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform float uT,uK,uSeed; uniform vec3 uA,uB; varying vec2 vU; ${NOISE}
    void main(){ float r=length(vU); if(r>1.0) discard;
      float n=fbm(vec3(vU*3.2+uSeed,uT*0.5)), cr=1.0-smoothstep(0.0,0.12,abs(n-0.5));           // veins of fire in the floor
      float rim=smoothstep(0.72,0.98,r)*(1.0-smoothstep(0.98,1.0,r));
      float glow=cr*(0.35+0.65*uK)*(1.0-r*0.35)+rim*(0.6+0.7*uK)+uK*uK*0.35*(1.0-r);
      vec3 col=mix(uA,uB,clamp(glow,0.0,1.0)); gl_FragColor=vec4(col*glow*0.4,clamp(glow,0.0,1.0)*(0.2+0.5*uK)); }` });
// liquid: opaque where there is any, so it hides what stands behind it
const waterMat = () => new THREE.ShaderMaterial({
  uniforms: UNI(), transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VS,
  fragmentShader: `uniform float uT,uK,uR,uH,uSeed,uFill; uniform vec3 uA,uB; varying vec2 vU; varying vec3 vP; ${NOISE}
    void main(){
      float y=vU.y, tw=y*uH*0.45+uT*0.9, cs=cos(tw), sn=sin(tw);                      // the whole column turns as it climbs
      vec3 p=vec3(vP.x*cs-vP.z*sn,0.0,vP.x*sn+vP.z*cs);
      vec3 q=vec3(p.x*uR*1.3, y*uH*0.8-uT*2.1, p.z*uR*1.3)+uSeed;
      float n=fbm(q), n2=fbm(q*2.6+vec3(0.0,-uT*1.3,3.0));
      float body=(1.0-y)*(1.0-y*0.45);
      float d=body*1.5+n*0.85+n2*0.3-0.95-(1.0-uK)*0.95+uFill*0.55;
      float a=smoothstep(0.0,0.07,d)*smoothstep(0.0,0.04,y+0.01);
      float foam=1.0-smoothstep(0.0,0.24,d), glint=smoothstep(0.6,0.78,n2)*0.42;       // pale where it tears, and where the light catches a fold
      vec3 col=mix(uA,uB,clamp(foam*0.8+glint,0.0,1.0));
      gl_FragColor=vec4(col,a*min(1.0,uK*1.8)*0.96);
    }` });
const poolMat = () => new THREE.ShaderMaterial({
  uniforms: UNI(), transparent: true, depthWrite: false,
  vertexShader: `varying vec2 vU; void main(){ vU=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform float uT,uK,uSeed; uniform vec3 uA,uB; varying vec2 vU; ${NOISE}
    void main(){ float r=length(vU); if(r>1.0) discard; float ang=atan(vU.y,vU.x), sp=ang+r*5.5-uT*1.3;
      float n=fbm(vec3(cos(sp)*1.7,sin(sp)*1.7,r*4.0-uT*0.45)+uSeed), arms=smoothstep(0.54,0.72,n);   // arms of foam drawn in toward the middle
      float edge=1.0-smoothstep(0.7,1.0,r), rim=smoothstep(0.84,0.95,r)*(1.0-smoothstep(0.95,1.0,r));
      float foam=arms*(0.2+0.8*r)*edge+rim*0.55;
      vec3 col=mix(uA,uB,clamp(foam,0.0,1.0)*(0.3+0.4*uK));
      gl_FragColor=vec4(col,max(edge*(0.74+0.22*uK),rim*0.8)*min(1.0,uK*4.0+0.3)); }` });
const INK = [0.006, 0.008, 0.016];

export class FireFx {
  constructor(scene, withWater) {
    this.scene = scene; this.items = []; this.t = 0; this.pool = []; this.poolW = []; this.boost = 1; this.water = false;
    this.cyl = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true); this.cyl.translate(0, 0.5, 0); this.disc = new THREE.CircleGeometry(1, 40); this.disc.rotateX(-Math.PI / 2);
    const pre = []; for (let i = 0; i < 9; i++) pre.push(this._get(false)); if (withWater) for (let i = 0; i < 8; i++) pre.push(this._get(true));
    for (const o of pre) { o.g.visible = false; (o.w ? this.poolW : this.pool).push(o); } // made now, so the first spell of a fight costs nothing extra
  }
  _get(w) {
    const o = (w ? this.poolW : this.pool).pop() || (() => { const wall = new THREE.Mesh(this.cyl, w ? waterMat() : wallMat()), inner = new THREE.Mesh(this.cyl, w ? waterMat() : wallMat()), floor = new THREE.Mesh(this.disc, w ? poolMat() : floorMat()), g = new THREE.Group();
      wall.renderOrder = 6; inner.renderOrder = 6; floor.renderOrder = 4; wall.frustumCulled = inner.frustumCulled = false; g.add(floor, wall, inner); this.scene.add(g); return { g, wall, inner, floor, w }; })();
    o.g.visible = true; return o;
  }
  _col(o, c) { const k = this.boost, m = Math.max(c[0], c[1], c[2], 0.001);
    const a = o.w ? INK : [c[0] / m * 0.5 * k, c[1] / m * 0.32 * k, c[2] / m * 0.45 * k], b = o.w ? [0.5 + 0.3 * c[0] / m, 0.5 + 0.3 * c[1] / m, 0.55 + 0.35 * c[2] / m] : [c[0] / m * 1.5 * k, c[1] / m * 1.5 * k, c[2] / m * 1.5 * k];
    for (const mesh of [o.wall, o.inner, o.floor]) { mesh.material.uniforms.uA.value.setRGB(a[0], a[1], a[2]); mesh.material.uniforms.uB.value.setRGB(b[0], b[1], b[2]); mesh.material.uniforms.uSeed.value = Math.random() * 40; } }
  // the ground is about to go up: a ring round it, climbing, for `dur` seconds
  zone(pos, r, dur, c) { if (this.items.length > 13) return; const o = this._get(this.water); o.g.position.set(pos.x, 0.06, pos.z); this._col(o, c); this.items.push({ o, r, dur, t: 0, kind: 0 }); }
  // it goes up
  burst(pos, r, c, h = 0) { const o = this._get(this.water); o.g.position.set(pos.x, 0.06, pos.z); this._col(o, c); this.items.push({ o, r, dur: o.w ? 1.25 : 0.95, t: 0, kind: 1, h: h || 3.2 + r * 1.3 }); }
  _free(o) { o.g.visible = false; (o.w ? this.poolW : this.pool).push(o); }
  clear() { for (const it of this.items) this._free(it.o); this.items.length = 0; }
  update(dt) {
    this.t += dt;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i], o = it.o; it.t += dt; const k = Math.min(1, it.t / it.dur), U = m => m.material.uniforms;
      for (const m of [o.wall, o.inner, o.floor]) U(m).uT.value = this.t;
      if (it.kind === 0) { // warning ring: low at first, shoulder-high by the end
        const hgt = 0.5 + 1.9 * k * k; o.wall.scale.set(it.r, hgt, it.r); o.inner.visible = false; U(o.wall).uK.value = 0.45 + 0.55 * k; U(o.wall).uR.value = it.r; U(o.wall).uH.value = hgt; U(o.wall).uFill.value = 0;
        o.floor.scale.setScalar(it.r); U(o.floor).uK.value = k;
      } else { // eruption: an outer sheet and a tighter, taller core, both collapsing as they burn out
        const e = 1 - k, up = Math.min(1, it.t / 0.12), fade = e * e * (3 - 2 * e);
        o.wall.scale.set(it.r * (0.92 + 0.2 * k), it.h * up * (0.7 + 0.3 * e), it.r * (0.92 + 0.2 * k)); U(o.wall).uK.value = fade; U(o.wall).uR.value = it.r; U(o.wall).uH.value = it.h * 0.55; U(o.wall).uFill.value = 1;
        o.inner.visible = true; o.inner.scale.set(it.r * 0.55, it.h * 1.25 * up * (0.6 + 0.4 * e), it.r * 0.55); U(o.inner).uK.value = fade; U(o.inner).uR.value = it.r * 0.55; U(o.inner).uH.value = it.h * 0.7; U(o.inner).uFill.value = 1;
        o.floor.scale.setScalar(it.r * (1 + 0.15 * k)); U(o.floor).uK.value = fade;
      }
      if (k >= 1) { this._free(o); this.items.splice(i, 1); }
    }
  }
}

// The black tide of the Saint's last form.
export class Tide {
  constructor(scene) {
    this.t = 0; const cyl = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true); cyl.translate(0, 0.5, 0); const disc = new THREE.CircleGeometry(1, 56); disc.rotateX(-Math.PI / 2);
    const mk = (geo, mat, ro) => { const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; m.renderOrder = ro; scene.add(m); return m; };
    this.pool = mk(disc, poolMat(), 3); this.coc = mk(cyl, waterMat(), 6); this.coc2 = mk(cyl, waterMat(), 6);
    this.waves = [0, 1, 2, 3].map(() => ({ m: mk(cyl, waterMat(), 6), on: false, r: 0, x: 0, z: 0, sp: 0, max: 1, hit: false, dmg: 0 }));
    this.all = [this.pool, this.coc, this.coc2, ...this.waves.map(w => w.m)]; this.setCol([0.72, 0.7, 0.95]);
    this.all.forEach((m, i) => { m.material.uniforms.uSeed.value = i * 7.3; });
  }
  setCol(c) { for (const m of this.all) { m.material.uniforms.uA.value.setRGB(INK[0], INK[1], INK[2]); m.material.uniforms.uB.value.setRGB(c[0], c[1], c[2]); } }
  // a wall of water running outward from pos
  wave(pos, speed, max) { const w = this.waves.find(v => !v.on); if (!w) return null; w.on = true; w.r = 1.2; w.x = pos.x; w.z = pos.z; w.sp = speed; w.max = max; w.hit = false; w.dmg = 0; return w; }
  clear() { for (const w of this.waves) { w.on = false; w.m.visible = false; } }
  // pool: how far the whirlpool under her has opened (0..1).  coc: how far the column has closed round her (0..1), cocH its height.
  update(dt, pos, pool, coc, cocH) {
    this.t += dt; for (const m of this.all) m.material.uniforms.uT.value = this.t;
    const P = this.pool; P.visible = pool > 0.01; if (P.visible) { P.position.set(pos.x, 0.07, pos.z); P.scale.setScalar(6.4 * (0.25 + 0.75 * pool)); P.material.uniforms.uK.value = pool; }
    for (const [m, r, hk, s] of [[this.coc, 2.5, 1, 1], [this.coc2, 1.7, 1.2, -1]]) { m.visible = coc > 0.01; if (m.visible) { const h = Math.max(0.1, cocH * hk * coc); m.position.set(pos.x, 0.05, pos.z); m.scale.set(r, h, r); m.rotation.y = this.t * 0.7 * s; const u = m.material.uniforms; u.uK.value = 0.55 + 0.45 * coc; u.uR.value = r; u.uH.value = h; u.uFill.value = coc; } }
    for (const w of this.waves) { if (!w.on) continue; w.r += w.sp * dt; const k = Math.min(1, w.r / w.max), h = 0.5 + 2.0 * (1 - k * k) * Math.min(1, w.r / 3);
      w.m.visible = true; w.m.position.set(w.x, 0.05, w.z); w.m.scale.set(w.r, h, w.r); const u = w.m.material.uniforms; u.uK.value = 0.4 + 0.6 * (1 - k); u.uR.value = w.r; u.uH.value = h; u.uFill.value = 0.2;
      if (k >= 1) { w.on = false; w.m.visible = false; } }
  }
}

// A blade of light thrown across the floor: a bright arch with a hot core, its edge alive with noise, thinning to nothing at the feet.
const crescentMat = () => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(1, 1, 1) }, uO: { value: 1 }, uSeed: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform float uT,uO,uSeed; uniform vec3 uC; varying vec2 vU; ${NOISE}
    void main(){ vec2 p=vec2((vU.x-0.5)*4.4, vU.y*2.5-0.15); float r=length(p), ang=atan(p.y,p.x);
      float n=fbm(vec3(ang*3.0+uSeed, r*2.5-uT*3.0, uT*1.2));
      float d=abs(r-1.5-(n-0.5)*0.22), taper=smoothstep(0.0,0.75,p.y);
      float core=exp(-d*d*260.0)*taper, glow=exp(-d*7.0)*taper*(0.35+0.65*n), lick=smoothstep(0.5,0.75,n)*exp(-max(0.0,1.5-r)*5.0)*step(r,1.56)*taper*0.5;  // light licking inward off the edge
      vec3 col=uC*(glow*0.55+lick)+mix(uC,vec3(1.0),0.7)*core*1.5;
      gl_FragColor=vec4(col*uO,1.0); }` });
export function crescent() { const g = new THREE.PlaneGeometry(4.4, 2.5); g.translate(0, 1.1, 0); const m = new THREE.Mesh(g, crescentMat()); m.material.uniforms.uSeed.value = Math.random() * 30; m.frustumCulled = false; m.renderOrder = 6; return m; }
