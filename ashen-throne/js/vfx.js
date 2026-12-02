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
      float y=vU.y, tw=(y*uH*0.45+uT*0.9)/max(1.0,uR*0.35), cs=cos(tw), sn=sin(tw);                      // the whole column turns as it climbs
      vec3 p=vec3(vP.x*cs-vP.z*sn,0.0,vP.x*sn+vP.z*cs);
      vec3 q=vec3(p.x*uR*1.3, y*uH*0.8-uT*2.1, p.z*uR*1.3)+uSeed;
      float n=fbm(q), n2=fbm(q*2.6+vec3(0.0,-uT*1.3,3.0));
      float body=(1.0-y)*(1.0-y*0.45);
      float d=body*1.5+n*0.85+n2*0.3-0.95-(1.0-uK)*0.95+uFill*0.55*(1.0-y*y*y);
      float a=smoothstep(0.0,0.07,d)*smoothstep(0.0,0.04,y+0.01);
      float foam=1.0-smoothstep(0.0,0.24,d), glint=smoothstep(0.6,0.78,n2)*0.42;       // pale where it tears, and where the light catches a fold
      vec3 nrm=normalize(vec3((n-0.5)*2.2,(n2-0.5)*2.2,0.42));                          // the two noise fields stand in for the slope of the surface: smooth, and moving with it
      float spec=pow(max(dot(nrm,normalize(vec3(-0.45,0.62,0.64))),0.0),40.0), spec2=pow(max(dot(nrm,normalize(vec3(0.5,0.3,0.8))),0.0),10.0), rim=0.0;
      vec3 deep=uA+vec3(0.006,0.01,0.03)*n+uB*0.05*spec2;                                // not flat black: a little cold colour in the body of it
      vec3 col=mix(deep,uB,clamp(foam*0.8+glint*0.5,0.0,1.0)); col+=uB*(spec*0.9+rim)*(1.0-foam*0.7);
      gl_FragColor=vec4(col,a*min(1.0,uK*1.8)*0.97);
    }` });
const poolMat = () => new THREE.ShaderMaterial({
  uniforms: UNI(), transparent: true, depthWrite: false,
  vertexShader: `varying vec2 vU; void main(){ vU=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform float uT,uK,uSeed; uniform vec3 uA,uB; varying vec2 vU; ${NOISE}
    void main(){ float r=length(vU); if(r>1.0) discard; float ang=atan(vU.y,vU.x), sp=ang+r*5.5-uT*1.3;
      float n=fbm(vec3(cos(sp)*1.7,sin(sp)*1.7,r*4.0-uT*0.45)+uSeed), arms=smoothstep(0.54,0.72,n);   // arms of foam drawn in toward the middle
      float edge=1.0-smoothstep(0.7,1.0,r), rim=smoothstep(0.84,0.95,r)*(1.0-smoothstep(0.95,1.0,r));
      float foam=arms*(0.2+0.8*r)*edge+rim*0.55;
      float spec=pow(smoothstep(0.3,0.62,n)*(1.0-arms),5.0)*0.5+pow(max(sin(r*40.0-uT*4.0+ang*2.0),0.0),10.0)*0.12*(1.0-r);     // light sliding round the dished, running surface
      vec3 col=mix(uA,uB,clamp(foam,0.0,1.0)*(0.3+0.4*uK))+uB*spec*0.8*edge;
      gl_FragColor=vec4(col,max(edge*(0.74+0.22*uK),rim*0.8)*min(1.0,uK*4.0+0.3)); }` });
const INK = [0.006, 0.008, 0.016];

export class FireFx {
  constructor(scene, withWater) {
    this.scene = scene; this.items = []; this.t = 0; this.pool = []; this.poolW = []; this.boost = 1; this.water = false;
    this.cyl = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true); this.cyl.translate(0, 0.5, 0); this.disc = new THREE.CircleGeometry(1, 40); this.disc.rotateX(-Math.PI / 2);
    const pre = []; for (let i = 0; i < (withWater ? 28 : 14); i++) pre.push(this._get(false)); if (withWater) for (let i = 0; i < 8; i++) pre.push(this._get(true));
    for (const o of pre) { o.g.visible = false; (o.w ? this.poolW : this.pool).push(o); } // made now, so the first spell of a fight costs nothing extra
  }
  _get(w) {
    const o = (w ? this.poolW : this.pool).pop() || (() => { const wall = new THREE.Mesh(this.cyl, w ? waterMat() : wallMat()), inner = new THREE.Mesh(this.cyl, w ? waterMat() : wallMat()), floor = new THREE.Mesh(this.disc, w ? poolMat() : floorMat()), g = new THREE.Group();
      wall.renderOrder = 6; inner.renderOrder = 6; floor.renderOrder = 4; wall.frustumCulled = inner.frustumCulled = false; g.add(floor, wall, inner); this.scene.add(g); return { g, wall, inner, floor, w }; })();
    o.g.visible = true; return o;
  }
  _col(o, c) { const k = this.boost, m = Math.max(c[0], c[1], c[2], 0.001);
    const a = o.w ? INK : [c[0] / m * 0.5 * k, c[1] / m * 0.32 * k, c[2] / m * 0.45 * k], b = o.w ? [0.5 + 0.3 * c[0] / m, 0.5 + 0.3 * c[1] / m, 0.55 + 0.35 * c[2] / m] : [c[0] / m * 1.5 * k, c[1] / m * 1.5 * k, c[2] / m * 1.5 * k];
    if (this.real && !o.w) for (let i = 0; i < 3; i++) { a[i] *= 0.4; b[i] *= 0.4; }
    for (const mesh of [o.wall, o.inner, o.floor]) { mesh.material.uniforms.uA.value.setRGB(a[0], a[1], a[2]); mesh.material.uniforms.uB.value.setRGB(b[0], b[1], b[2]); mesh.material.uniforms.uSeed.value = Math.random() * 40; } }
  // the ground is about to go up: a ring round it, climbing, for `dur` seconds
  zone(pos, r, dur, c) { if (this.items.length > 34) return; const o = this._get(this.water); o.g.position.set(pos.x, 0.06, pos.z); this._col(o, c); const it = { o, r, dur, t: 0, kind: 0 }; this.items.push(it);
    if (this.real && !o.w) { it.ctl = { a: 0.45, h: 0.5, dead: false }; this.real.ring(pos, r, it.ctl, this.real.tint(c)); } }
  // it goes up
  burst(pos, r, c, h = 0, lite = false) { const o = this._get(this.water); o.g.position.set(pos.x, 0.06, pos.z); this._col(o, c); const it = { o, r, dur: o.w ? 1.25 : 0.95, t: 0, kind: 1, h: h || 3.2 + r * 1.3 }; this.items.push(it);
    if (this.real && !o.w) { it.real = true; this.real.column(pos, r, it.h, this.real.tint(c), lite); }
    else if (this.real) for (let i = 0; i < 4 + r; i++) this.real.mist(pos.x + (Math.random() - 0.5) * r * 1.6, 0.6 + Math.random() * it.h * 0.5, pos.z + (Math.random() - 0.5) * r * 1.6, r * (0.8 + Math.random() * 0.6), 1.6 + Math.random(), 0.2); }
  _free(o) { o.g.visible = false; (o.w ? this.poolW : this.pool).push(o); }
  clear() { for (const it of this.items) { if (it.ctl) it.ctl.dead = true; this._free(it.o); } this.items.length = 0; }
  update(dt) {
    this.t += dt; if (this.real) this.real.update(dt);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i], o = it.o; it.t += dt; const k = Math.min(1, it.t / it.dur), U = m => m.material.uniforms;
      for (const m of [o.wall, o.inner, o.floor]) U(m).uT.value = this.t;
      if (it.kind === 0) { // warning ring: low at first, shoulder-high by the end
        const hgt = 0.5 + 1.9 * k * k; o.wall.scale.set(it.r, hgt, it.r); o.inner.visible = false; U(o.wall).uK.value = 0.45 + 0.55 * k; U(o.wall).uR.value = it.r; U(o.wall).uH.value = hgt; U(o.wall).uFill.value = 0;
        o.floor.scale.setScalar(it.r); U(o.floor).uK.value = k; if (it.ctl) { o.wall.visible = false; it.ctl.a = 0.45 + 0.55 * k; it.ctl.h = 0.5 + 0.6 * k * k; } else o.wall.visible = true;
      } else { // eruption: an outer sheet and a tighter, taller core, both collapsing as they burn out
        const e = 1 - k, up = Math.min(1, it.t / 0.12), fade = e * e * (3 - 2 * e);
        o.wall.scale.set(it.r * (0.92 + 0.2 * k), it.h * up * (0.7 + 0.3 * e), it.r * (0.92 + 0.2 * k)); U(o.wall).uK.value = fade; U(o.wall).uR.value = it.r; U(o.wall).uH.value = it.h * 0.55; U(o.wall).uFill.value = 1;
        o.inner.visible = true; o.inner.scale.set(it.r * 0.55, it.h * 1.25 * up * (0.6 + 0.4 * e), it.r * 0.55); U(o.inner).uK.value = fade; U(o.inner).uR.value = it.r * 0.55; U(o.inner).uH.value = it.h * 0.7; U(o.inner).uFill.value = 1;
        o.floor.scale.setScalar(it.r * (1 + 0.15 * k)); U(o.floor).uK.value = fade; o.wall.visible = !it.real; if (it.real) o.inner.visible = false;
      }
      if (k >= 1) { if (it.ctl) it.ctl.dead = true; this._free(o); this.items.splice(i, 1); }
    }
  }
}

// The black tide of the Saint's last form.
export class Tide {
  constructor(scene) {
    this.t = 0; const cyl = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true); cyl.translate(0, 0.5, 0); const disc = new THREE.CircleGeometry(1, 56); disc.rotateX(-Math.PI / 2);
    const mk = (geo, mat, ro) => { const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; m.renderOrder = ro; scene.add(m); return m; };
    this.pool = mk(disc, poolMat(), 3); this.coc = mk(cyl, waterMat(), 6); this.coc2 = mk(cyl, waterMat(), 6); this.coc3 = mk(cyl, waterMat(), 6);
    this.waves = [0, 1, 2, 3].map(() => ({ m: mk(cyl, waterMat(), 6), on: false, r: 0, x: 0, z: 0, sp: 0, max: 1, hit: false, dmg: 0 }));
    this.all = [this.pool, this.coc, this.coc2, this.coc3, ...this.waves.map(w => w.m)]; this.setCol([0.72, 0.7, 0.95]);
    this.all.forEach((m, i) => { m.material.uniforms.uSeed.value = i * 7.3; });
  }
  setCol(c) { this.col = c; for (const m of this.all) { m.material.uniforms.uA.value.setRGB(INK[0], INK[1], INK[2]); m.material.uniforms.uB.value.setRGB(c[0], c[1], c[2]); } }
  // a wall of water running outward from pos
  wave(pos, speed, max, o = {}) { const w = this.waves.find(v => !v.on); if (!w) return null; w.on = true; w.r0 = o.r0 || 1.2; w.r = w.r0; w.hk = o.hk || 1; w.x = pos.x; w.z = pos.z; w.sp = speed; w.max = max; w.hit = false; w.dmg = 0;
    const u = w.m.material.uniforms, a = o.ink || INK, b = o.col || this.col; u.uA.value.setRGB(a[0], a[1], a[2]); u.uB.value.setRGB(b[0], b[1], b[2]); return w; }
  clear() { for (const w of this.waves) { w.on = false; w.m.visible = false; } }
  // pool: how far the whirlpool under her has opened (0..1).  coc: how far the column has closed round her (0..1), cocH its height.
  update(dt, pos, pool, coc, cocH) {
    this.t += dt; for (const m of this.all) m.material.uniforms.uT.value = this.t;
    const P = this.pool; P.visible = pool > 0.01; if (P.visible) { P.position.set(pos.x, 0.07, pos.z); P.scale.setScalar(6.4 * (0.25 + 0.75 * pool)); P.material.uniforms.uK.value = pool; }
    for (const [m, r, hk, s] of [[this.coc, 2.5, 1, 1], [this.coc2, 1.7, 1.2, -1], [this.coc3, 3.7, 0.42, 0.6]]) { m.visible = coc > 0.01; if (m.visible) { const h = Math.max(0.1, cocH * hk * coc); m.position.set(pos.x, 0.05, pos.z); m.scale.set(r, h, r); m.rotation.y = this.t * 0.7 * s; const u = m.material.uniforms; u.uK.value = 0.55 + 0.45 * coc; u.uR.value = r; u.uH.value = h; u.uFill.value = coc; } }
    for (const w of this.waves) { if (!w.on) continue; w.r += w.sp * dt; const k = Math.min(1, (w.r - w.r0) / (w.max - w.r0)), h = (0.6 + 2.5 * (1 - k * k) * Math.min(1, w.r / 3)) * w.hk;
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

// ---------------------------------------------------------------------------------------------------------------
// Real fire.  The flames, fireballs, explosions and smoke below are not drawn by formula: they are frames of fluid
// simulations (Unity Labs "VFX Image Sequences & Flipbooks", CC0) played back on camera-facing cards, many at once,
// each a different moment of the same burn.  Only the heat is stored; the colour is put back per card, so the same
// flame can burn orange, red, gold or moon-blue: the hottest part goes white, the cooler parts fall away to the tint.
const SPR_VS = `attribute vec3 iPos; attribute vec4 iSize; attribute vec4 iAnim; attribute vec3 iCol;
  uniform vec2 uGrid; uniform float uN,uLoop,uBase; varying vec2 vA0,vA1; varying float vBl,vAl,vY; varying vec3 vCol;
  vec2 cell(float k){ float c=mod(k,uGrid.x), r=floor(k/uGrid.x+0.001); return (vec2(c,uGrid.y-1.0-r)+uv*0.97+0.015)/uGrid; }
  void main(){ float f=iAnim.x, f0=floor(f), f1=uLoop>0.5?mod(f0+1.0,uN):min(f0+1.0,uN-1.0);
    vA0=cell(f0); vA1=cell(f1); vBl=f-f0; vAl=iAnim.y; vCol=iCol; vY=uBase>0.0?(uv.y-uBase)/0.2:1.0; vec2 q=position.xy; vec4 mv;
    if(iSize.w>0.5){ vec3 toC=cameraPosition-iPos; vec3 rt=normalize(vec3(toC.z,0.0,-toC.x)+1e-5); mv=viewMatrix*vec4(iPos+rt*q.x*iSize.x+vec3(0.0,(q.y+0.5-uBase)*iSize.y,0.0),1.0); }   // stands on the floor, turns to face you
    else { float cs=cos(iSize.z), sn=sin(iSize.z); mv=viewMatrix*vec4(iPos,1.0); mv.xy+=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs)*iSize.xy; }
    gl_Position=projectionMatrix*mv; gl_Position.z-=0.0008*gl_Position.w; }`;   // a hair toward the eye, so a card is never lost to whatever it stands against
const SPR_FS = {
  heat: `uniform sampler2D tMap; uniform float uGain,uPow,uOcc; varying vec2 vA0,vA1; varying float vBl,vAl,vY; varying vec3 vCol;
    void main(){ float I=mix(texture2D(tMap,vA0).r,texture2D(tMap,vA1).r,vBl); I=pow(max(I-0.03,0.0)*1.03,uPow)*smoothstep(0.0,1.0,vY);
      vec3 c=pow(vec3(I),1.0+3.2*(1.0-vCol))*pow(vCol,vec3(0.6)); c+=pow(I,6.0)*0.06; gl_FragColor=vec4(c*vAl*uGain,clamp(I*vAl*uOcc,0.0,1.0)); }`,
  smoke: `uniform sampler2D tMap; varying vec2 vA0,vA1; varying float vBl,vAl; varying vec3 vCol;
    void main(){ float a=mix(texture2D(tMap,vA0).r,texture2D(tMap,vA1).r,vBl); a=smoothstep(0.04,0.9,a); gl_FragColor=vec4(vCol*(0.55+0.45*a),a*vAl); }`,
  explo: `uniform sampler2D tMap; uniform float uGain; varying vec2 vA0,vA1; varying float vBl,vAl; varying vec3 vCol;
    void main(){ vec2 a0=vec2(vA0.x*0.5,vA0.y), a1=vec2(vA1.x*0.5,vA1.y); vec3 rgb=mix(texture2D(tMap,a0).rgb,texture2D(tMap,a1).rgb,vBl);
      float al=mix(texture2D(tMap,a0+vec2(0.5,0.0)).g,texture2D(tMap,a1+vec2(0.5,0.0)).g,vBl);
      float hot=smoothstep(0.36,0.72,rgb.b), fire=clamp((rgb.r-rgb.b)*1.8+hot,0.0,1.0), grey=rgb.b*(1.0-fire);                       // what burns, and the soot it leaves
      vec3 fc=pow(vec3(fire),1.0+3.2*(1.0-vCol))*pow(vCol,vec3(0.6))*uGain; gl_FragColor=vec4((vec3(grey)*0.45+fc)*vAl,al*vAl); }` };
const WHITE = [1, 1, 1];
class Sprites {
  constructor(scene, tex, cols, rows, mode, max, order, o = {}) {
    this.N = cols * rows; this.max = max; this.p = []; this.loop = o.loop === false ? 0 : 1;
    const g = this.geo = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
    const A = (n, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.aPos = A(3, 'iPos'); this.aSize = A(4, 'iSize'); this.aAnim = A(4, 'iAnim'); this.aCol = A(3, 'iCol'); g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({ uniforms: { tMap: { value: tex }, uGrid: { value: new THREE.Vector2(cols, rows) }, uN: { value: this.N }, uLoop: { value: this.loop }, uBase: { value: o.base || 0 }, uGain: { value: o.gain || 1 }, uPow: { value: o.pow || 1 }, uOcc: { value: 0.22 } },
      vertexShader: SPR_VS, fragmentShader: SPR_FS[mode], transparent: true, depthWrite: false, side: THREE.DoubleSide });
    // fire is light, but not only light: it also hides a little of what is behind it, which is what lets it read against a bright wall
    if (mode !== 'smoke') { mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor; mat.blendSrcAlpha = THREE.OneFactor; mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; }
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh);
  }
  add(o) { if (this.p.length >= this.max) return null; const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 1, h: 1, gw: 0, t: 0, life: 1, f0: Math.random() * this.N, fps: 30, a: 1, fi: 0.08, fo: 0.3, col: WHITE, rot: 0, spin: 0, up: 0, drag: 0, g: 0, ctl: null, ref: null, dt: 0 }; Object.assign(p, o); this.p.push(p); return p; }
  clear() { this.p.length = 0; this.geo.instanceCount = 0; }
  update(dt) {
    const P = this.p, N = this.N, pos = this.aPos.array, size = this.aSize.array, an = this.aAnim.array, col = this.aCol.array; let n = 0;
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; let gone = false, fade = 1;
      if (p.ctl) { if (p.ctl.dead) { p.dt += dt; fade = Math.max(0, 1 - p.dt / 0.35); gone = p.dt > 0.35; } } else { gone = p.t >= p.life; fade = Math.min(1, (p.life - p.t) / p.fo); }
      if (gone) { P[i] = P[P.length - 1]; P.pop(); continue; }
      if (p.ref) { p.x = p.ref.x; p.y = p.ref.y; p.z = p.ref.z; } else { if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      p.rot += p.spin * dt; p._a = p.a * Math.min(1, p.t / p.fi) * fade * (p.ctl ? p.ctl.a : 1); p._f = this.loop ? (p.f0 + p.t * p.fps) % N : Math.min(N - 1.01, p.t / p.life * N); }
    for (let i = 0; i < P.length && n < this.max; i++) { const p = P[i], s = 1 + p.gw * p.t, hs = p.ctl ? p.ctl.h : 1, a = n * 3, b = n * 4;
      pos[a] = p.x; pos[a + 1] = p.y; pos[a + 2] = p.z; size[b] = p.w * s; size[b + 1] = p.h * s * hs; size[b + 2] = p.rot; size[b + 3] = p.up; an[b] = p._f; an[b + 1] = p._a; col[a] = p.col[0]; col[a + 1] = p.col[1]; col[a + 2] = p.col[2]; n++; }
    this.geo.instanceCount = n; this.aPos.needsUpdate = this.aSize.needsUpdate = this.aAnim.needsUpdate = this.aCol.needsUpdate = true;
  }
}
const R = (a, b) => a + Math.random() * (b - a);
export class RealFx {
  // tex: { flame, fireball, explosion, smoke }.  parts: the quality dial (1 = full).
  constructor(scene, tex, parts = 1) {
    for (const k in tex) { const t = tex[k]; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; }
    this.parts = parts; this.smoke = new Sprites(scene, tex.smoke, 8, 8, 'smoke', 160, 5);
    this.explo = new Sprites(scene, tex.explosion, 5, 5, 'explo', 40, 6, { loop: false, gain: 0.7 });
    this.flames = new Sprites(scene, tex.flame, 16, 4, 'heat', Math.round(560 * Math.max(0.5, parts)), 7, { base: 0.2, gain: 0.8 });
    this.balls = new Sprites(scene, tex.fireball, 8, 8, 'heat', 260, 7, { gain: 0.8, pow: 2.0 });
    this.all = [this.smoke, this.explo, this.flames, this.balls];
  }
  tint(c) { const m = Math.max(c[0], c[1], c[2], 0.001); const r = c[0] / m, w = Math.max(0, Math.min(1, r - c[2] / m)); const lo = 0.12 + 0.14 * (1 - w), g0 = c[1] / m; return [Math.max(lo, r), Math.min(1, Math.max(lo, g0 + 0.42 * w * (1 - g0))), Math.max(lo, c[2] / m + 0.03 * w)]; } // a warm flame cools the way a real one does - white, yellow, orange, then red at the edge - whatever red the spell itself is
  update(dt) { for (const s of this.all) s.update(dt); }
  clear() { for (const s of this.all) s.clear(); }
  // a ring of standing flame round a circle on the floor, with a few more starting inside it; ctl.a / ctl.h drive it, ctl.dead ends it
  ring(pos, r, ctl, T) { const n = Math.min(64, Math.max(7, Math.round(2 * Math.PI * r / 0.72 * Math.max(0.55, this.parts))));
    for (let i = 0; i < n; i++) { const a = (i + R(-0.3, 0.3)) / n * 6.2832, rr = r * R(0.9, 1.03), s = R(2.0, 3.0); this.flames.add({ x: pos.x + Math.sin(a) * rr, y: 0.02, z: pos.z + Math.cos(a) * rr, w: s * 0.8, h: s, up: 1, fps: R(24, 36), a: R(0.7, 0.95), col: T, ctl }); }
    for (let i = 0; i < n / 3; i++) { const a = R(0, 6.2832), rr = r * Math.sqrt(Math.random()) * 0.8, s = R(0.8, 1.4); this.flames.add({ x: pos.x + Math.sin(a) * rr, y: 0.02, z: pos.z + Math.cos(a) * rr, w: s * 0.8, h: s, up: 1, fps: R(24, 36), a: R(0.25, 0.45), col: T, ctl }); } }
  // the ground goes up: a stand of tall flames filling the circle, the blast itself, and the smoke it leaves
  column(pos, r, h, T, lite) { const n = lite ? 3 : Math.min(30, Math.max(7, Math.round(r * r * 1.5 * Math.max(0.55, this.parts))));
    for (let i = 0; i < n; i++) { const a = R(0, 6.2832), rr = r * Math.sqrt(Math.random()) * 0.92, hh = h * R(0.55, 1.1) * (1 - 0.35 * rr / r); this.flames.add({ x: pos.x + Math.sin(a) * rr, y: 0.02, z: pos.z + Math.cos(a) * rr, w: hh * R(0.55, 0.75), h: hh, up: 1, fps: R(34, 48), a: R(0.3, 0.45) / Math.sqrt(Math.max(1, r / 2.6)), col: T, life: R(0.7, 1.15), fi: 0.07, fo: 0.45, gw: 0.25 }); }
    if (lite) return; /* one of many going off together: a few flames each, no blast, or the screen is nothing but fire */
    if (r <= 3.6) this.explode(pos, r * 2.3, T, h * 0.32); else for (let i = 0; i < 4; i++) { const a = i * 1.571 + R(0, 1); this.explode({ x: pos.x + Math.sin(a) * r * 0.55, z: pos.z + Math.cos(a) * r * 0.55 }, 6.5, T, 2.2); } // a wide blast is several bursts, not one the size of the hall
    for (let i = 0; i < 3 + r; i++) { const a = R(0, 6.2832), rr = r * R(0, 0.7); this.smoke.add({ x: pos.x + Math.sin(a) * rr, y: R(0.8, h * 0.5), z: pos.z + Math.cos(a) * rr, vx: R(-0.4, 0.4), vy: R(1.2, 2.6), vz: R(-0.4, 0.4), w: r * R(0.9, 1.4), h: r * R(0.9, 1.4), gw: 0.5, life: R(1.8, 2.8), fi: 0.5, fo: 1.2, a: R(0.3, 0.5), fps: 14, rot: R(0, 6.28), spin: R(-0.3, 0.3), col: [0.05, 0.045, 0.045], drag: 0.6 }); } }
  explode(pos, size, T, y = 1) { if (T[2] <= T[0]) this.explo.add({ x: pos.x, y, z: pos.z, w: size, h: size, gw: 0.35, life: 1.25, fi: 0.03, fo: 0.5, a: 1, rot: R(0, 6.28), col: T }); this.balls.add({ x: pos.x, y: y * 0.8, z: pos.z, w: size * 0.6, h: size * 0.6, gw: 1.2, life: 0.32, fi: 0.03, fo: 0.25, a: 0.45, fps: 40, rot: R(0, 6.28), col: T }); }
  // a ball of fire that stays on `ref` (a Vector3 that moves) until ctl.dead
  ball(ref, size, ctl, T) { for (let i = 0; i < 2; i++) this.balls.add({ ref, w: size * (i ? 0.7 : 1), h: size * (i ? 0.7 : 1), fps: 30, rot: R(0, 6.28), spin: i ? -2 : 1.4, a: 1, col: T, ctl }); }
  // one loose lick of fire: thrown, slowing, swelling as it burns out
  puff(x, y, z, vx, vy, vz, size, life, T, o) { if (this.dimFlash && o && o.gw >= 6) { o = Object.assign({}, o, { a: (o.a || 1) * 0.3 }); size *= 0.6; } return this.balls.add(Object.assign({ x, y, z, vx, vy, vz, w: size, h: size, life, fi: 0.05, fo: life * 0.5, fps: 34, rot: R(0, 6.28), spin: R(-1.5, 1.5), a: 1, col: T, gw: 1.6 / life, drag: 1.2 }, o)); }
  // a loose tongue of real flame, free in the air (the breath is made of these)
  lick(x, y, z, vx, vy, vz, size, life, T, o) { return this.flames.add(Object.assign({ x, y, z, vx, vy, vz, w: size * 0.85, h: size, life, fi: 0.05, fo: life * 0.5, fps: R(30, 44), rot: R(0, 6.28), spin: R(-2, 2), a: 0.5, col: T, gw: 1.6 / life, drag: 1.0 }, o)); }
  flame(x, z, s, life, T) { return this.flames.add({ x, y: 0.02, z, w: s * 0.8, h: s, up: 1, fps: R(26, 38), a: R(0.7, 1), col: T, life, fi: 0.12, fo: life * 0.5 }); }
  mist(x, y, z, size, life, a = 0.14) { return this.smoke.add({ x, y, z, vx: R(-0.5, 0.5), vy: R(0.2, 0.9), vz: R(-0.5, 0.5), w: size, h: size, gw: 0.5, life, fi: life * 0.3, fo: life * 0.5, a, fps: 12, rot: R(0, 6.28), spin: R(-0.25, 0.25), col: [0.42, 0.42, 0.6], drag: 0.6 }); } // spray hanging over black water, lit by the moon
  soot(x, y, z, size, life, a = 0.35) { return this.smoke.add({ x, y, z, vx: R(-0.3, 0.3), vy: R(0.8, 1.8), vz: R(-0.3, 0.3), w: size, h: size, gw: 0.6, life, fi: life * 0.25, fo: life * 0.5, a, fps: 12, rot: R(0, 6.28), spin: R(-0.3, 0.3), col: [0.05, 0.045, 0.045], drag: 0.5 }); }
}
