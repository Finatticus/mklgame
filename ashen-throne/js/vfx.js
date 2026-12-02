// Real fire for the spell attacks: sheets of flame drawn by a shader (rolling noise, tongues that tear off at the top, a
// white-hot root) instead of loose sparks.  A danger zone is ringed with low flames that climb as it comes due and
// its floor glows through like coals; when it goes off, a full column of fire stands in it for a moment.
import * as THREE from 'three';

const NOISE = `
  float h3(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<3;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s; }`;
const wallMat = () => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uK: { value: 1 }, uR: { value: 1 }, uH: { value: 1 }, uSeed: { value: 0 }, uFill: { value: 0 } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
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
      gl_FragColor=vec4(col*(0.3+0.28*uK),a*uK*(0.6+0.25*uFill));
    }` });
const floorMat = () => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uK: { value: 0 }, uSeed: { value: 0 } },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec2 vU; void main(){ vU=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform float uT,uK,uSeed; uniform vec3 uA,uB; varying vec2 vU; ${NOISE}
    void main(){ float r=length(vU); if(r>1.0) discard;
      float n=fbm(vec3(vU*3.2+uSeed,uT*0.5)), cr=1.0-smoothstep(0.0,0.12,abs(n-0.5));           // veins of fire in the floor
      float rim=smoothstep(0.72,0.98,r)*(1.0-smoothstep(0.98,1.0,r));
      float glow=cr*(0.35+0.65*uK)*(1.0-r*0.35)+rim*(0.6+0.7*uK)+uK*uK*0.35*(1.0-r);
      vec3 col=mix(uA,uB,clamp(glow,0.0,1.0)); gl_FragColor=vec4(col*glow*0.4,clamp(glow,0.0,1.0)*(0.2+0.5*uK)); }` });

export class FireFx {
  constructor(scene) {
    this.scene = scene; this.items = []; this.t = 0; this.pool = []; this.boost = 1;
    this.cyl = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true); this.cyl.translate(0, 0.5, 0); this.disc = new THREE.CircleGeometry(1, 40); this.disc.rotateX(-Math.PI / 2);
    const pre = []; for (let i = 0; i < 9; i++) pre.push(this._get()); for (const o of pre) { o.g.visible = false; this.pool.push(o); } // made now, so the first spell of a fight costs nothing extra
  }
  _get() {
    const o = this.pool.pop() || (() => { const wall = new THREE.Mesh(this.cyl, wallMat()), inner = new THREE.Mesh(this.cyl, wallMat()), floor = new THREE.Mesh(this.disc, floorMat()), light = { position: new THREE.Vector3(), color: new THREE.Color(), intensity: 0 }, g = new THREE.Group();
      wall.renderOrder = 6; inner.renderOrder = 6; floor.renderOrder = 4; wall.frustumCulled = inner.frustumCulled = false; light.position.y = 1.2; g.add(floor, wall, inner); this.scene.add(g); return { g, wall, inner, floor, light }; })();
    o.g.visible = true; return o;
  }
  _col(o, c) { const k = this.boost, m = Math.max(c[0], c[1], c[2], 0.001), a = [c[0] / m * 0.5 * k, c[1] / m * 0.32 * k, c[2] / m * 0.45 * k], b = [c[0] / m * 1.5 * k, c[1] / m * 1.5 * k, c[2] / m * 1.5 * k];
    for (const mesh of [o.wall, o.inner, o.floor]) { mesh.material.uniforms.uA.value.setRGB(a[0], a[1], a[2]); mesh.material.uniforms.uB.value.setRGB(b[0], b[1], b[2]); mesh.material.uniforms.uSeed.value = Math.random() * 40; } o.light.color.setRGB(b[0], b[1], b[2]); }
  // the ground is about to go up: ring of flame round it, climbing, for `dur` seconds
  zone(pos, r, dur, c) { if (this.items.length > 13) return; const o = this._get(); o.g.position.set(pos.x, 0.06, pos.z); this._col(o, c); this.items.push({ o, r, dur, t: 0, kind: 0 }); }
  // it goes up
  burst(pos, r, c, h = 0) { const o = this._get(); o.g.position.set(pos.x, 0.06, pos.z); this._col(o, c); this.items.push({ o, r, dur: 0.95, t: 0, kind: 1, h: h || 3.2 + r * 1.3 }); }
  clear() { for (const it of this.items) { it.o.g.visible = false; it.o.light.intensity = 0; this.pool.push(it.o); } this.items.length = 0; }
  update(dt) {
    this.t += dt;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i], o = it.o; it.t += dt; const k = Math.min(1, it.t / it.dur), U = m => m.material.uniforms;
      for (const m of [o.wall, o.inner, o.floor]) U(m).uT.value = this.t;
      if (it.kind === 0) { // warning ring: low at first, shoulder-high by the end
        const hgt = 0.5 + 1.9 * k * k; o.wall.scale.set(it.r, hgt, it.r); o.inner.visible = false; U(o.wall).uK.value = 0.45 + 0.55 * k; U(o.wall).uR.value = it.r; U(o.wall).uH.value = hgt; U(o.wall).uFill.value = 0;
        o.floor.scale.setScalar(it.r); U(o.floor).uK.value = k; o.light.intensity = 5 * k * it.r;
      } else { // eruption: an outer sheet and a tighter, taller core, both collapsing as they burn out
        const e = 1 - k, up = Math.min(1, it.t / 0.12), fade = e * e * (3 - 2 * e);
        o.wall.scale.set(it.r * (0.92 + 0.2 * k), it.h * up * (0.7 + 0.3 * e), it.r * (0.92 + 0.2 * k)); U(o.wall).uK.value = fade; U(o.wall).uR.value = it.r; U(o.wall).uH.value = it.h * 0.55; U(o.wall).uFill.value = 1;
        o.inner.visible = true; o.inner.scale.set(it.r * 0.55, it.h * 1.25 * up * (0.6 + 0.4 * e), it.r * 0.55); U(o.inner).uK.value = fade; U(o.inner).uR.value = it.r * 0.55; U(o.inner).uH.value = it.h * 0.7; U(o.inner).uFill.value = 1;
        o.floor.scale.setScalar(it.r * (1 + 0.15 * k)); U(o.floor).uK.value = fade; o.light.intensity = 26 * fade * it.r;
      }
      if (k >= 1) { o.g.visible = false; o.light.intensity = 0; this.pool.push(o); this.items.splice(i, 1); }
    }
  }
}
