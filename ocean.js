// How the water looks. The swell itself lives in seabed.js.

// Tileable noise: r,g = ripple slope, b = foam lace, a = soft value noise
function noiseTexture() {
  const N = 256, val = new Float32Array(N * N), lace = new Float32Array(N * N);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let amp = .5;
  for (const c of [6, 13, 27, 54]) {
    const g = Array.from({ length: c * c }, rnd);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x / N * c, fy = y / N * c, i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, A = a * a * (3 - 2 * a), B = b * b * (3 - 2 * b);
      const at = (p, q) => g[(q % c) * c + (p % c)];
      val[y * N + x] += amp * mix(mix(at(i, j), at(i + 1, j), A), mix(at(i, j + 1), at(i + 1, j + 1), A), B);
    }
    amp *= .5;
  }
  const c = 13, px = Array.from({ length: c * c }, rnd), py = Array.from({ length: c * c }, rnd);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const w = val[y * N + x] * 1.3, fx = x / N * c + w, fy = y / N * c + w; let a = 9, b = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const cx = Math.floor(fx) + i, cy = Math.floor(fy) + j, k = ((cy + c) % c) * c + ((cx + c) % c);
      const d = Math.hypot(cx + px[k] - fx, cy + py[k] - fy);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    lace[y * N + x] = 1 - clamp((b - a) * 1.7, 0, 1);
  }
  const px8 = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, r = y * N + (x + 1) % N, u = ((y + 1) % N) * N + x;
    px8.set([128 + (val[r] - val[i]) * 1900, 128 + (val[u] - val[i]) * 1900, lace[i] * 255, clamp(val[i], 0, 1) * 255].map(v => clamp(v, 0, 255)), i * 4);
  }
  const t = new THREE.DataTexture(px8, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const SKY_GLSL = `
uniform vec3 uTop,uHor,uSun,uSunDir,uHaze;uniform float uUnder;
vec3 skyBase(vec3 d){
  float h=clamp(d.y,0.,1.), s=max(dot(d,uSunDir),0.);
  vec3 c=mix(uHor,uTop,pow(smoothstep(0.,.62,h),.7));
  c=mix(c,uSun,clamp(.3*pow(s,9.)*(1.-h)+.4*pow(s,70.),0.,.85));
  return c;
}`;

function waveTexture() { const t = new THREE.DataTexture(Ocean.data, COLS, MAXW, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }
function makeUniforms(noise) {
  const v = () => new THREE.Color();
  return { uTop: { value: v() }, uHor: { value: v() }, uSun: { value: v() }, uHaze: { value: v() }, uDeep: { value: v() }, uShallow: { value: v() }, uGlow: { value: v() }, uFoam: { value: v() }, uFoamSh: { value: v() }, uSunDir: { value: new THREE.Vector3(0, .3, -1) }, uT: { value: 0 }, uChop: { value: .3 }, uWind: { value: 0 }, uMess: { value: 0 }, uCloud: { value: .4 }, uGlint: { value: 1 }, uFocus: { value: new THREE.Vector2() }, uNoise: { value: noise }, uDense: { value: new THREE.Vector2(60, 60) }, uTide: { value: 0 }, uUnder: { value: 0 }, uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uW: { value: waveTexture() }, uA: { value: Array.from({ length: MAXW }, () => new THREE.Vector4()) } };
}

function makeSky(U) {
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 vD;uniform sampler2D uNoise;uniform vec3 uDeep,uShallow;uniform float uT,uCloud;${SKY_GLSL}
    void main(){vec3 d=normalize(vD);if(uUnder>.5){vec3 g=mix(uDeep*vec3(.34,.56,.62),uShallow*vec3(.5,.8,.76),smoothstep(-.5,.7,d.y));gl_FragColor=vec4(g,1.);return;}vec3 c=skyBase(d);float s=dot(d,uSunDir);
      float y=max(d.y,0.)+.09;vec2 q=d.xz/y;
      float n=texture2D(uNoise,q*vec2(.021,.05)+uT*.0006).a*.62+texture2D(uNoise,q*vec2(.07,.13)+uT*.0011).a*.38;
      float cl=smoothstep(.78-uCloud*.5,.98-uCloud*.42,n)*smoothstep(.015,.13,d.y);
      vec3 lit=mix(uHor*1.03,uFoamTint(),.0);
      vec3 cc=mix(uHaze*.92,uSun*1.02,clamp(.35+.5*pow(max(s,0.),3.)+(n-.5)*1.1,0.,1.));
      c=mix(c,mix(uSun,vec3(1.,.985,.93),.75),smoothstep(.99885,.9991,s)*(1.-cl));
      c=mix(c,cc,cl*.78);
      gl_FragColor=vec4(c,1.);}`.replace('vec3 lit=mix(uHor*1.03,uFoamTint(),.0);', '')
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

function makeWater(U, small) {
  // One grid in -1..1. The shader spreads it: fine around uFocus, then out to the horizon.
  const nx = small ? 176 : 240, nz = small ? 236 : 320, pos = new Float32Array((nx + 1) * (nz + 1) * 3), idx = new Uint32Array(nx * nz * 6);
  let k = 0;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { pos[k++] = i / nx * 2 - 1; pos[k++] = 0; pos[k++] = j / nz * 2 - 1; }
  k = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.set([a, b, a + 1, b, b + 1, a + 1], k); k += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `
    precision highp sampler2D;
    uniform sampler2D uW;uniform vec4 uA[${MAXW}];uniform vec2 uFocus,uDense;uniform float uT,uMess,uChop;
    varying vec3 vP,vN;varying vec4 vF;varying vec2 vR;varying float vH;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    vec4 col(int j,float x){
      float t=clamp((x-(${X0}.))/${DX}.,1.,${COLS - 2}.),i=clamp(floor(t+.5),1.,${COLS - 2}.),f=t-i,y=(float(j)+.5)/${MAXW}.;
      return texture2D(uW,vec2((i-.5)/${COLS}.,y))*.5*(.5-f)*(.5-f)+texture2D(uW,vec2((i+.5)/${COLS}.,y))*(.75-f*f)+texture2D(uW,vec2((i+1.5)/${COLS}.,y))*.5*(.5+f)*(.5+f);}
    vec4 F;
    vec3 disp(vec2 p,bool full){
      float m=.55+uChop*.5;
      vec3 o=vec3(0.,.13*sin(p.y*.11-uT*.9+p.x*.02)+m*(.075*sin(p.y*.23+p.x*.13-uT*1.3)+.05*sin(p.x*.29-p.y*.17+uT*1.1)+.035*sin(p.y*.52+p.x*.37-uT*2.1)),0.);
      for(int i=0;i<${MAXW};i++){
        vec4 a=uA[i];if(p.y<a.x||p.y>a.y)continue;
        vec4 c=col(i,p.x);if(c.y<.015)continue;
        float d=p.y-c.x,wh=smoothstep(.8,2.4,c.z);
        float w=(7.4+16.6*smoothstep(10.,150.,3.+.57*(30.-p.x)-c.x))*mix(.5,1.,clamp(c.y/2.2,0.,1.));
        if(abs(d)<w*3.2){
          float st=c.w*(1.-wh),thr=smoothstep(0.,.6,c.z)*c.w*a.w,A=c.y*(1.-.2*wh);
          float wF=mix(w*mix(1.,.38,c.w),w*.3,wh),q=d>0.?d/wF:d/(w*mix(1.,.8,st)),h=exp(-q*q),k=(d-wF*2.1)/(wF*1.1);
          float lump=(vn(vec2(p.x*.42+a.z,d*.5+uT*.25))-.5)*(.1+.2*uMess)*A*h*smoothstep(-2.,1.,d);
          o.y+=A*h-A*.15*st*exp(-k*k)+lump;
          o.z+=A*(st*.72*h*h+thr*(1.-wh)*1.15*pow(h,5.));
          float pile=wh*smoothstep(-3.2,-.4,d)*smoothstep(wF*2.5,wF*1.1,d)*smoothstep(.05,.4,c.y);
          float froth=max(pile,smoothstep(.02,.5,c.z)*(1.-wh)*smoothstep(.7,.95,h)*step(-1.,d));
          if(froth>.01){float n=vn(p*.75+vec2(a.z,uT*1.3))+.4*vn(p*1.7-vec2(uT*1.6,a.z));o.y+=froth*(n-.5)*min(.8,.2+A*.3);}
          if(full){
            float crumble=smoothstep(.72,1.,c.w)*smoothstep(.45,.75,vn(vec2(p.x*.16+a.z,uT*.35)))*(.35+.65*uMess);
            float feather=max(smoothstep(.82,1.,c.w)*.6,crumble)*smoothstep(.9,1.,h);
            F.x=max(F.x,max(froth,feather));
            float fc=c.w*h*smoothstep(-.6,.8,d)*(1.-wh)*smoothstep(.3,1.2,c.y);F.z=max(F.z,fc);F.w=max(F.w,fc);
          }
        }
        if(full&&d<2.){float age=max(-d,0.)/3.2;F.y=max(F.y,smoothstep(.1,1.6,c.z-age)*exp(-age/5.)*smoothstep(2.,-.5,d)*min(1.,c.y*1.4+.25));}
      }
      return o;}
    void main(){
      vec2 s=position.xz,q=abs(s),g=sign(s)*(uDense*q+vec2(1500.,1700.)*q*q*q*q*q*q*q);
      vec2 p=g+uFocus;F=vec4(0.);
      vec3 o=disp(p,true);float e=.22+length(g)*.005;
      vec3 ox=disp(p+vec2(e,0.),false),oz=disp(p+vec2(0.,e),false);
      vN=normalize(cross(vec3(0.,0.,e)+oz-o,vec3(e,0.,0.)+ox-o));
      vP=vec3(p.x,0.,p.y)+o;vF=F;vR=p;vH=o.y;
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: `
    uniform sampler2D uNoise;uniform vec3 uDeep,uShallow,uGlow,uFoam,uFoamSh;uniform float uT,uChop,uWind,uGlint,uMess,uTide;
    varying vec3 vP,vN;varying vec4 vF;varying vec2 vR;varying float vH;
    ${SKY_GLSL}
    float shoreX(float z){float a=max(0.,-z-46.),b=max(0.,z-34.);return 46.+a*a*.035-b*b*.021+sin(z*.13)*2.2+sin(z*.37+1.)*.9;}
    #include <packing>
    uniform sampler2D uShadow;uniform mat4 uShadowM;uniform float uShadowOn;
    float shade(vec3 p){if(uShadowOn<.5)return 0.;vec4 c=uShadowM*vec4(p,1.);c.xyz/=c.w;if(c.x<.01||c.x>.99||c.y<.01||c.y>.99||c.z>1.)return 0.;float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=step(unpackRGBAToDepth(texture2D(uShadow,c.xy+vec2(float(i),float(j))*.0014)),c.z-.0025);return s/9.;}
    float offs(vec2 p){float g=.042*max(0.,p.y-34.);return (shoreX(p.y)-p.x)/sqrt(1.+g*g);}
    float depth(vec2 p,float o){
      float e=p.x>-112.?3.+.57*(30.-p.x):84.+(-112.-p.x)*.2,t=e-p.y,sf=t>30.?t:3.*log(1.+exp(t/3.));
      float d=min(2.5,.02+o*.064)+.12*min(sf,200.)+.1*sin(p.x*.17)+.05*sin(p.x*.41+1.);
      float c=(p.x+128.)/13.;d+=2.7*exp(-c*c)*smoothstep(8.,26.,o);
      if(p.x<-146.)d+=.42*sin((p.x+150.)*.075)*smoothstep(6.,30.,o);
      return max(.03,d+uTide*smoothstep(0.,20.,o));}
    void main(){
      vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;
      if(uUnder>.5){                                   // looking up at the underside: a bright, bending window overhead, foam as cloud
        vec4 a1=texture2D(uNoise,vR*.09+vec2(uT*.03,uT*.05)),a2=texture2D(uNoise,vR*.031-vec2(uT*.02,-uT*.012));
        float up=clamp(-V.y+(a1.r-.5)*1.1+(a2.g-.5)*.8,0.,1.),win=smoothstep(.5,.95,up);
        vec3 g=mix(uDeep*vec3(.34,.56,.62),uShallow*vec3(.5,.8,.76),.35+.45*up);
        g=mix(g,mix(uShallow,uHor,.6)*1.05,win*.8);g+=uSun*pow(max(dot(-V,normalize(uSunDir+vec3(0.,.9,0.))),0.),10.)*.5*(.6+a1.a);
        g+=uShallow*.2*pow(a1.b,3.)*(.4+.6*win);
        float fo=clamp(vF.x*1.1+vF.y*.8*smoothstep(.35,.8,a1.b+a2.a*.3),0.,1.);
        g=mix(g,mix(uShallow*.85,uFoam,.5)*(.55+.6*a2.a),fo*.88);g*=1.-.35*smoothstep(.1,.9,vF.z);
        g=mix(g,mix(uDeep*vec3(.34,.56,.62),uShallow*vec3(.5,.8,.76),smoothstep(-.5,.7,-V.y)),1.-exp(-dist*.055));gl_FragColor=vec4(g,1.);return;}
      vec3 N=normalize(vN);if(dot(N,V)<0.)N=mix(N,-N,step(.15,-dot(N,V)));
      float w=uWind*.012*uT;
      vec4 t1=texture2D(uNoise,vR*vec2(.055,.085)+vec2(uT*.006,w+uT*.013));
      vec4 t2=texture2D(uNoise,vR*vec2(.017,.027)-vec2(uT*.004,-w*.4-uT*.006));
      vec4 t3=texture2D(uNoise,vR*.21+vec2(uT*.02,w*1.6));
      float nearK=1./(1.+dist*.012);
      vec2 rp=((t1.rg-.5)*1.1+(t2.rg-.5)*.9+(t3.rg-.5)*.7*nearK)*(uChop+.06)*mix(.45,1.,nearK);
      vec3 R=normalize(N+vec3(-rp.x,0.,-rp.y));
      float off=offs(vR),dep=depth(vR+(t2.rg-.5)*9.,max(off,0.));
      float shallow=exp(-dep*.24)*1.12+(t2.a-.5)*.2*smoothstep(12.,3.,dep);
      vec3 body=mix(uDeep,uShallow,clamp(shallow,0.,1.));body=mix(body,mix(uShallow,uHaze,.45),smoothstep(5.,0.,off)*.6);
      float sunUp=clamp(dot(R,uSunDir),-.3,1.);
      body*=.8+.34*sunUp+.1*N.y;
      float back=.45+.55*pow(max(dot(-V,normalize(vec3(uSunDir.x,.05,uSunDir.z))),0.),1.5);
      float streak=texture2D(uNoise,vec2(vR.x*.05,vP.y*.05+vR.y*.02)).a;
      body=mix(body,mix(uShallow,uGlow,smoothstep(.25,1.,vF.w)),clamp(vF.w*back*1.05*(.75+.5*streak),0.,.92));
      float lines=texture2D(uNoise,vec2(vR.x*.16+vR.y*.03,vP.y*.035-uT*.05)).a;body*=1.+(lines-.5)*.9*smoothstep(.05,.45,vF.z);
      body*=1.-.22*smoothstep(.1,.5,vF.z)*(1.-smoothstep(.4,.9,vF.z));
      float fr=pow(1.-max(dot(R,V),0.),4.);fr=.04+.82*fr;fr*=1.-.55*smoothstep(.1,.8,vF.z);
      vec3 ref=reflect(-V,R);ref.y=abs(ref.y)+.02;ref=normalize(ref);
      vec3 col=mix(body,skyBase(ref),clamp(fr,0.,.86));
      float sp=max(dot(ref,uSunDir),0.);
      col+=uSun*uGlint*(.1*pow(sp,14.)+.95*smoothstep(.35,.8,pow(sp,130.)*(.55+t3.a)));
      // foam: lace that opens and thins as it ages
      float lace=texture2D(uNoise,vR*.085+rp*.12+vec2(0.,uT*.006)).b*.66+texture2D(uNoise,vR*.23-rp*.1).b*.34;
      float edge=smoothstep(3.4+1.5*sin(uT*.5+vR.x*.07),.1,off)*.85;
      float caps=uMess*smoothstep(.6,.74,t2.a+.22*(t1.a-.5))*.5;
      float age=max(max(vF.y*.74,edge*.72),caps);
      float f1=smoothstep(1.02-age,1.24-age,lace+.12*t1.a);
      float solid=smoothstep(.22,.6,vF.x+(t3.a-.5)*.5+(t1.a-.5)*.3);
      float foam=clamp(max(f1*.92,solid),0.,1.);
      float lit=clamp(.5+(t2.a-.5)*1.5*solid+(texture2D(uNoise,vR*vec2(.12,.34)+uT*.02).a-.5)*1.3*solid+.55*dot(normalize(N+vec3(-rp.x,0.,-rp.y)*2.2),uSunDir)+.28*N.y+(t3.a-.5)*1.15*solid+(t1.a-.5)*.7*solid,0.,1.);
      col=mix(col,mix(mix(uFoamSh,uFoam,.3),uFoam,smoothstep(.12,.72,lit)),foam);
      // a set shows as dark lines out to sea, long before it arrives
      float swellLine=smoothstep(.035,.16,vN.z)*smoothstep(35.,90.,dist);col=mix(col,uDeep*.72,swellLine*.5*(1.-foam));
      // the channel: ruffled, streaked, with old foam riding out on the current
      float rip=exp(-pow((vR.x+128.)/11.,2.))*smoothstep(6.,20.,off)*smoothstep(-14.,8.,vR.y-(3.+.57*(158.)-16.));
      float fleck=texture2D(uNoise,vec2(vR.x*.09,vR.y*.035+uT*.05)).b*.6+texture2D(uNoise,vec2(vR.x*.31,vR.y*.13+uT*.17)).b*.4;
      col=mix(col,uDeep*1.05,rip*.3*(1.-foam));col=mix(col,uFoam,rip*smoothstep(.66,.8,fleck)*.55*(1.-foam));
      col*=1.-.42*shade(vP+vec3(rp.x,0.,rp.y)*.25);
      float fog=1.-exp(-max(dist-40.,0.)*.0016);
      vec3 hz=mix(uHaze,skyBase(normalize(vec3(-V.x,.015,-V.z))),.7);
      col=mix(col,hz,clamp(fog,0.,.94));
      gl_FragColor=vec4(col,1.);}`
  });
  const w = new THREE.Mesh(g, m); w.frustumCulled = false; return w;
}

function syncOcean(U, focus, dense) {
  U.uT.value = Ocean.time; U.uFocus.value.copy(focus); U.uDense.value.copy(dense); U.uTide.value = Seabed.tide; U.uW.value.needsUpdate = true;
  for (let i = 0; i < MAXW; i++) { const w = Ocean.waves[i]; if (w) U.uA.value[i].set(w.lo - 72, w.hi + 60, w.seed, w.pitch); else U.uA.value[i].set(1e6, -1e6, 0, 0); }
}

// Below the surface: a sand floor with moving light on it, slanting shafts, and nothing else.
function makeBelow(U) {
  const g = new THREE.Group(), V = `varying vec3 w;varying vec2 q;void main(){q=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: V, fragmentShader: `varying vec3 w;varying vec2 q;uniform sampler2D uNoise;uniform vec3 uDeep,uShallow;uniform float uT;void main(){float d=length(w-cameraPosition);float a=texture2D(uNoise,w.xz*.11+uT*.02).b*texture2D(uNoise,w.xz*.083-uT*.016).b;vec3 s=mix(uDeep*.9,vec3(.8,.76,.6),.55)*(.7+.35*texture2D(uNoise,w.xz*vec2(.05,.2)).a);s+=uShallow*pow(a,1.8)*.55;vec3 g=mix(uDeep*vec3(.34,.56,.62),uShallow*vec3(.5,.8,.76),.2);gl_FragColor=vec4(mix(s,g,1.-exp(-d*.17)),1.);}` }));
  g.add(floor); const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: V, fragmentShader: `varying vec3 w;varying vec2 q;uniform vec3 uSun,uShallow;uniform sampler2D uNoise;uniform float uT;void main(){float n=texture2D(uNoise,vec2(w.x*.05+uT*.012,.3)).a;float e=sin(q.x*3.14159);gl_FragColor=vec4(mix(uShallow,uSun,.35)*e*e*smoothstep(0.,.6,q.y)*smoothstep(1.,.55,q.y)*smoothstep(.3,.75,n)*.3,1.);}` });
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.7 + (i * 7 % 5) * .35, 11), mat); m.position.set(Math.sin(i * 2.4) * 7, -3.4, -5 + Math.cos(i * 1.7) * 6); m.rotation.set(.1, i * .7, .28); m.renderOrder = 4; g.add(m); }
  g.visible = false; g.userData = { floor }; g.traverse(o => o.frustumCulled = false); return g;
}

// What is down there depends on where you are: reef off the point, bare sand and drifting grains in the bay, big quiet boulders by the headland.
function makeReef(scene) {
  const g = new THREE.Group(), flat = c => new THREE.MeshPhongMaterial({ color: c, specular: 0, flatShading: true, side: THREE.DoubleSide }), O = new THREE.Object3D(), C = new THREE.Color(), hash = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return v - Math.floor(v); };
  const rock = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), flat('#ffffff'), 90), coral = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, .3, .5, 8, 1), flat('#ffffff'), 120), fish = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), flat('#8fa3a0'), 18);
  for (const m of [rock, coral, fish]) { m.frustumCulled = false; g.add(m); } g.visible = false; scene.add(g); let at = null, near = 0;
  const tone = ['#8f7f6e', '#7b8272', '#a08a74', '#6f7a74'], soft = ['#c08a76', '#b9a06f', '#8fa08a', '#a87d86', '#c9b28d'];
  return { group: g, reef: x => smooth(-104, -66, x),
    populate(x, z, floor) {
      at = [x, z, floor]; let r = 0, c = 0; const k0 = this.reef(x); near = k0; O.rotation.set(0, 0, 0);
      for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const X = Math.round(x / 4) + i, Z = Math.round(z / 4) + j, h = hash(X, Z, 1), px = X * 4 + hash(X, Z, 2) * 3.4, pz = Z * 4 + hash(X, Z, 3) * 3.4, k = this.reef(px), big = smooth(24, 6, Seabed.off(px, pz));
        if (h < .06 + .5 * k && r < 90) { const s = (.35 + hash(X, Z, 4) * .95) * (1 + 1.1 * big); O.position.set(px, floor + s * .12, pz); O.rotation.set(h * 3, h * 9, h * 5); O.scale.set(s * 1.4, s * (.5 + .5 * hash(X, Z, 5)), s * 1.2); O.updateMatrix(); rock.setMatrixAt(r, O.matrix); rock.setColorAt(r++, C.set(tone[hash(X, Z, 6) * 4 | 0])); }
        for (let q = 0; q < 3; q++) if (hash(X, Z, 7 + q) < .5 * k && c < 120) { const s = .14 + hash(X, Z, 11 + q) * .3, a = hash(X, Z, 15 + q) * 6.28; O.position.set(px + Math.cos(a) * 1.3, floor + s * .3, pz + Math.sin(a) * 1.3); O.rotation.set((hash(X, Z, 19 + q) - .5) * .35, a, 0); O.scale.set(s * 1.5, s * 1.3, s * 1.5); O.updateMatrix(); coral.setMatrixAt(c, O.matrix); coral.setColorAt(c++, C.set(soft[hash(X, Z, 23 + q) * 5 | 0])); } }
      rock.count = r; coral.count = c; for (const m of [rock, coral]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    },
    lift(y) { if (at) g.position.y = y - at[2]; },
    step(t) { if (!at) return; fish.visible = near > .35; for (let i = 0; i < 18; i++) { const a = t * .22 + i * .13 + Math.sin(i * 7.7) * .25, R = 5.4 + Math.sin(i * 3.1) * .9, y = at[2] + 1 + .5 * Math.sin(i * 5.3) + .15 * Math.sin(t * .8 + i); O.position.set(at[0] + Math.cos(a) * R, y, at[1] - 2 + Math.sin(a) * R); O.rotation.set(0, -a + .2 * Math.sin(t * 7 + i * 2), 0); O.scale.set(.02, .04, .14); O.updateMatrix(); fish.setMatrixAt(i, O.matrix); } fish.instanceMatrix.needsUpdate = true; } };
}

// Droplets. One pool for rail spray, lip mist and whitewater burst.
class Spray {
  constructor(n) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.a = new Float32Array(n * 2); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.g = new Float32Array(n); this.s = new Float32Array(n);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.a, 2));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color() }, s: { value: new THREE.Color() }, k: { value: 600 }, un: { value: 0 }, d: { value: new THREE.Vector3() } },
      vertexShader: `attribute vec2 a;uniform float k,un;uniform vec3 d;varying float v,b;void main(){vec4 m=viewMatrix*vec4(position,1.);v=a.y*mix(1.,exp(m.z*.16),un);vec3 w=normalize(position-cameraPosition);b=pow(max(dot(w,d),0.),3.);gl_PointSize=min(a.x*k/-m.z,90.);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform vec3 c,s;varying float v,b;void main(){float r=length(gl_PointCoord-.5)*2.;float o=smoothstep(1.,.25,r)*v;if(o<.01)discard;gl_FragColor=vec4(mix(c,s*1.12,b),o);}`
    });
    this.obj = new THREE.Points(g, this.mat); this.obj.frustumCulled = false; this.obj.renderOrder = 5;
  }
  emit(x, y, z, vx, vy, vz, life, size, alpha, grav = 9) {
    const i = this.i = (this.i + 1) % this.n;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.life[i] = this.max[i] = life; this.a[i * 2] = size; this.g[i] = grav; this.s[i] = alpha;
  }
  step(dt, wind) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.a[i * 2 + 1] = 0; continue; }
      this.life[i] -= dt; const j = i * 3, light = this.g[i] < 0 ? 0 : this.g[i] < 5 ? 1.6 : .5;
      this.v[j + 1] -= this.g[i] * dt; this.v[j + 2] += (wind - this.v[j + 2]) * dt * light; this.v[j] *= 1 - dt * .6;
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      const t = this.life[i] / this.max[i]; this.a[i * 2] += dt * (this.g[i] < 5 ? .2 : .1); this.a[i * 2 + 1] = this.s[i] * Math.min(1, t * 1.8) * Math.min(1, (1 - t) * 12);
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.a.needsUpdate = true;
  }
}
