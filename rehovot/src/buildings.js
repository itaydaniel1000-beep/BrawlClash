// Every real building footprint of Rehovot -> walls with procedural windows, balconies, roofs, solar boilers
import { THREE, U, noiseTex, Prop, propMat, Field, rng, canvasTex, clamp } from './core.js';

const KIND = { apt: 1, off: 2, shop: 3, house: 4, sch: 5, syn: 5, ind: 6, shed: 0 };
const PAINT = {
  apt: ['#e9e2d3', '#e8e1d2', '#d0bf9f', '#dfd2bb', '#c4c0b6', '#eae5da', '#cbb288', '#d9c7ab', '#bfae90', '#d7cfc0'], house: ['#f1ece0', '#eadfca', '#f5f2ea', '#e5cfa9', '#ecd9c0', '#dfe3e0'],
  off: ['#d9d6cd', '#cfd2d2', '#e6e2d8', '#c9bfae'], shop: ['#e4dfd4', '#d5d0c6', '#ddd2c0'], sch: ['#e8dcc4', '#e2ddd0', '#d9c6a5'], syn: ['#e6d6b4', '#dfcda8'], ind: ['#c8cac8', '#b9c0c4'], shed: ['#cfcabd', '#bdb7aa']
};
export function wallMaterial(aniso) {
  const L = new THREE.TextureLoader(), t = (n, s) => { const x = L.load(`tex/${n}.webp`); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = aniso; if (s) x.colorSpace = THREE.SRGBColorSpace; return x; };
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: .9 });
  const un = { tP: { value: t('plaster_d', 1) }, tPN: { value: t('plaster_n') }, tR: { value: t('roof_d', 1) }, tRN: { value: t('roof_n') }, tZ: { value: noiseTex }, uNight: U.night, uWet: U.wet, uPast: U.past, uFut: U.fut };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, un);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fuv; attribute vec4 fs; varying vec2 vF; varying vec4 vS; varying vec3 vWN; varying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=fuv; vS=fs; vWN=normal; vWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tP,tPN,tR,tRN,tZ; uniform float uNight,uWet,uPast,uFut; varying vec2 vF; varying vec4 vS; varying vec3 vWN; varying vec3 vWP;
      float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float vn2(vec2 p){ return texture2D(tZ,p/32.).g; }
      float bx(vec2 p, vec2 c, vec2 h, vec2 w){ vec2 d=h-abs(p-c); vec2 a=smoothstep(-w,w,d); return a.x*a.y; }
      vec3 wCol,wEm,wN; float wR,wM;
      void facade(vec3 base){
        vec3 N=normalize(vWN), T=normalize(vec3(-N.z,0.,N.x)+vec3(1e-5,0,0)); float K=floor(vS.z+.5), sd=vS.w; sd=floor(sd*4096.+.5)/4096.; vec2 f=vF; wEm=vec3(0); wM=0.; wR=.9; vec3 tn; vec2 w=max(fwidth(f),vec2(.004)); float dist=length(cameraPosition-vWP), nk=clamp(1.-dist/60.,0.,1.);
        if(K>7.5){ wCol=texture2D(tR,f/2.6).rgb*1.12*(.85+.3*vn2(f*.6)); tn=texture2D(tRN,f/2.6).xyz*2.-1.; vec3 X=normalize(cross(vec3(0,1,0),N)+vec3(1e-5,0,0)),Y=cross(N,X); wN=normalize(N+(X*tn.x+Y*tn.y)*nk); wR=.8; if(uFut>.5){ vec2 g=abs(fract(f/vec2(1.1,.8))-.5); float e=smoothstep(.47,.45,max(g.x,g.y)); wCol=mix(vec3(.6,.64,.68),vec3(.02,.05,.13)+.03*vn2(f*3.),e); wR=mix(.5,.46,e); } return; }
        if(K>6.5){ float g=texture2D(tP,f/5.).g; wCol=base*(.72+.35*vn2(f*.35))*(.55+g*.7); wN=N; wR=.95; if(uFut>.5){ float n=vn2(f*1.7), k=smoothstep(.3,.42,vn2(f*.16+sd*9.)); wCol=mix(vec3(.7,.72,.72),mix(vec3(.07,.17,.04),vec3(.2,.34,.09),n)*(.7+g*.8),k); } return; }
        vec3 P=texture2D(tP,f/3.4).rgb; float g=dot(P,vec3(.4,.4,.2)); tn=texture2D(tPN,f/3.4).xyz*2.-1.;
        bool stone=(K>.5&&K<5.5)&&fract(sd*7.31)<.3;
        vec3 wall=base*(.62+g*.62);
        if(stone){ vec2 q=f/vec2(.62,.31); q.x+=.5*mod(floor(q.y),2.); vec2 e=min(fract(q),1.-fract(q))*vec2(.62,.31); float jo=smoothstep(.002,.012+w.x*.5,min(e.x,e.y)); jo=mix(jo,.93,clamp(w.x*18.,0.,1.));
          float r=h1(vec3(floor(q),sd*91.)); wall=mix(vec3(.80,.69,.50),vec3(.87,.80,.66),fract(sd*3.7))*(.84+.2*r)*(.7+.3*jo)*(.7+g*.45); wR=.75; }
        else wall*=1.-.16*smoothstep(.45,.9,vn2(vec2(f.x*2.2,f.y*.22+sd*50.)))*smoothstep(0.,1.5,mod(f.y,3.1));
        wall*=mix(.72,1.,smoothstep(0.,.9,f.y+.35*vn2(f*3.)));
        bool fut=uFut>.5; vec3 nc=fract(sd*19.)<.45?vec3(.1,.8,1.):fract(sd*19.)<.75?vec3(1.,.5,.12):vec3(.62,.35,1.);
        if(fut){ stone=false; if(fract(sd*41.)<.2){ float n=vn2(f*2.3); wall=mix(vec3(.05,.13,.03),vec3(.2,.36,.1),n)*(.6+g); wR=.95; } else { wall=mix(vec3(.84,.87,.9),vec3(.42,.48,.55),step(.62,fract(sd*13.)))*(.8+.25*g); wR=.5; } }
        wCol=wall; float cut=0.; vec3 em=vec3(0);
        float W=vS.x,H=vS.y; bool win=K>.5&&W>2.1&&f.y<H-.25;
        if(win){
          float fh=K<1.5||(K>3.5&&K<4.5)?3.1:K>1.5&&K<2.5||K>4.5&&K<5.5?3.8:4.4; float tb=K<1.5?3.2:K<2.5?(fract(sd*5.)<.5?1.6:2.8):K<3.5?4.2:K<4.5?3.7:K<5.5?2.9:5.;
          float nb=max(1.,floor(W/tb)), bw=W/nb; vec2 c=vec2(floor(f.x/bw),floor(f.y/fh)); vec2 q=vec2((fract(f.x/bw)-.5)*bw,fract(f.y/fh)*fh); float r=h1(vec3(c+3.,sd*117.)), r2=h1(vec3(c+9.,sd*217.+floor(N.x*7.+.37))), fl=c.y;
          vec2 hs,ct; float dep=.2; bool shut=false, glassy=false;
          if(K<1.5||K>3.5&&K<4.5){ hs=r<.2?vec2(.34,.3):vec2(min(.82,bw*.33),.62); ct=vec2(0.,r<.2?2.:1.62); if(r>.72&&fl>.5){hs=vec2(min(1.1,bw*.38),1.06);ct.y=1.16;} shut=true; }
          else if(K<2.5){ glassy=fract(sd*11.)<.42; hs=glassy?vec2(bw*.485,fh*.46):vec2(bw*.4,.85); ct=vec2(0.,glassy?fh*.5:2.05); dep=glassy?.04:.22; }
          else if(K<3.5){ hs=vec2(bw*.42,fl<.5?1.5:.8); ct=vec2(0.,fl<.5?1.6:2.4); dep=.14; }
          else if(K<5.5){ hs=vec2(bw*.36,.8); ct=vec2(0.,2.); dep=.25; }
          else { hs=vec2(bw*.36,.4); ct=vec2(0.,3.2); dep=.1; if(fl>.5&&mod(fl,2.)<.5) hs=vec2(0.); }
          bool old=uPast>.5, dr=old&&W>6.&&fl<.5&&abs(c.x-floor(nb*.5))<.5; vec3 wood=fract(sd*29.)<.4?vec3(.10,.23,.15):fract(sd*29.)<.7?vec3(.13,.26,.36):vec3(.30,.19,.11);
          if(old){ shut=true; hs=dr?vec2(.52,1.08):K>4.5&&K<5.5?vec2(.5,1.15):vec2(.4,.62); ct=vec2(0.,dr?1.1:1.6); dep=.12; r2=dr?.1:.5; }
          if(fut&&!(K>2.5&&K<3.5&&fl<.5)){ glassy=true; shut=false; hs=vec2(bw*.47,fh*.36); ct=vec2(0.,fh*.52); dep=.05; }
          if(f.y+fh-q.y>H+.3) hs=vec2(0.);
          if(old&&!dr&&hs.x>0.){ vec2 k=vec2(abs(q.x)-hs.x-.23,q.y-ct.y); float s=bx(k,vec2(0.),vec2(.2,.64),w*.7); float st=fract(q.y/.09); wCol=mix(wCol,wood*(.62+.6*mix(st,.5,clamp(w.y*8.,0.,1.)))*step(.02,abs(abs(k.x)-.17)+.012),s); }
          float m=hs.x>0.?bx(q,ct,hs,w*.7):0.;
          if(m>.002){
            vec3 V=cameraPosition-vWP; vec3 vt=vec3(dot(V,T),V.y,dot(V,N)); vec2 o=clamp(vt.xy/max(abs(vt.z),.25*length(V)),-3.,3.)*dep*smoothstep(150.,40.,dist); vec2 p=q-o;
            float gl=bx(p,ct,hs,w*.7); vec2 l=(p-ct);
            vec3 gc=(fut?vec3(.05,.14,.2):vec3(.10,.13,.155))*(.7+.5*r2); float gr=.06,gm=.55; vec3 ge=vec3(0);
            // curtains / inside
            float cur=smoothstep(.5,.54,abs(l.x/hs.x))*step(.45,r2)*(shut?1.:0.); gc=mix(gc,vec3(.42,.39,.34),cur*.5); gm*=1.-cur*.5;
            float lit=step(1.-(K<2.5&&K>1.5?.3:K<3.5&&K>2.5?.8:.52),h1(vec3(c+21.,sd*317.+floor(N.z*7.+.37)*1.7))); vec3 wc=mix(vec3(1.,.66,.34),vec3(1.,.86,.66),fract(r*9.)); if(fract(r2*13.)<.12) wc=vec3(.45,.62,1.);
            ge=wc*lit*uNight*(.55+.6*smoothstep(-1.,1.,l.y/hs.y))*(.75+.35*fract(r2*31.))*1.5;
            if(lit>.5&&uNight>.01){ vec2 z=q-clamp(vt.xy/max(abs(vt.z),.25*length(V)),-2.,2.)*2.2; float in1=smoothstep(90.,25.,dist); vec3 k=vec3(1.);
              if(K>2.5&&K<3.5&&fl<.5){ vec2 g=vec2(z.x/.34,z.y/.52), i=floor(g), u=fract(g); float hh=h1(vec3(i,sd*57.)); float it=step(.1,u.x)*step(u.x,.9)*step(u.y,.35+.5*hh)*step(.12,hh); vec3 col=.5+.5*cos(6.28*(h1(vec3(i+5.,sd*31.))+vec3(0.,.33,.67))); col=mix(vec3(dot(col,vec3(.33))),col,.55); k=mix(vec3(.3),col*.6,it); k*=1.-.7*step(.93,u.y); k=mix(k,vec3(1.25),step(2.65,z.y)); }
              else if(K>1.5&&K<3.5){ k*=mix(.55,1.,smoothstep(.4,2.6,z.y)); k=mix(k,vec3(.16),step(z.y,.85)*step(.25,fract(z.x/1.9+sd))); k=mix(k,vec3(.22,.26,.34),step(.85,z.y)*step(z.y,1.25)*step(.55,fract(z.x/1.9+sd))*step(fract(z.x/1.9+sd),.82)); k=mix(k,vec3(1.9),step(3.05,z.y)*step(.35,fract(z.x/2.4))); }
              else { k*=.8+.35*smoothstep(1.,2.4,z.y); k=mix(k,vec3(.3,.24,.2),step(z.y,.95+.5*step(.6,fract(z.x*.45+r)))*step(.3,fract(z.x*.45+r))); }
              ge*=mix(vec3(.75),k,in1)*.85; }
            if(K>2.5&&K<3.5&&fl<.5){ gc+=vec3(.2,.16,.1)*(.5+.5*sin(l.x*6.+r*20.))*.6; }
            // aluminium frame
            float fw=.045; vec2 ed=hs-abs(l); float fr=1.-smoothstep(fw,fw+w.x,min(ed.x,ed.y)); fr=max(fr,1.-smoothstep(fw*.6,fw*.6+w.x,abs(l.x)));
            if(glassy) fr=max(fr,1.-smoothstep(.03,.03+w.y,abs(l.y+.6)));
            vec3 fc=glassy?vec3(.2,.21,.22):old?wood*1.5:fract(sd*17.)<.3?vec3(.33,.27,.22):vec3(.8,.8,.78);
            gc=mix(gc,fc,fr); gr=mix(gr,.45,fr); gm*=1.-fr; ge*=1.-fr;
            // rolling shutter
            if(shut){ float cl=r2<.22?1.:r2<.6?0.:(r2-.6)*1.9; float sy=ct.y+hs.y-cl*hs.y*2.; float sh=smoothstep(-w.y,w.y,p.y-sy)*step(.01,cl); float st=fract(p.y/.055); vec3 sc=mix(vec3(.82,.8,.74),vec3(.62,.56,.47),step(.6,fract(sd*23.)))*mix(.72+.3*st,.86,clamp(w.y*12.,0.,1.)); if(old) sc=wood*1.15*(.75+.35*smoothstep(.02,.06,abs(fract(l.x/.21)-.5)))*(1.-.35*bx(l,vec2(0.,.0),vec2(.5,.03),w)); gc=mix(gc,sc,sh); gr=mix(gr,.6,sh); gm*=1.-sh; ge*=1.-sh*.92; }
            vec3 rev=wall*.78; vec3 ic=mix(rev,gc,gl); float sill=0.;
            wCol=mix(wCol,ic,m); cut=m*gl; wR=mix(wR,gr,cut); wM=gm*cut; em=ge*cut;
            // soft shade at the top of the recess
            wCol*=1.-.45*m*smoothstep(ct.y+hs.y-.35,ct.y+hs.y,q.y)*step(.1,dep);
          }
          // sill
          if(hs.x>0.&&dep>.1&&!stone){ float si=bx(q,vec2(0.,ct.y-hs.y-.05),vec2(hs.x+.08,.04),w); wCol=mix(wCol,vec3(.78,.76,.72),si*.8*(1.-m)); }
          if(K>1.5&&K<2.5&&!glassy){ float bnd=smoothstep(.12+w.y,.12,abs(q.y)); wCol*=1.-.12*bnd; }
        }
        if(fut&&W>3.&&H>2.6){ float sl=1.-smoothstep(.05,.05+w.y,abs(mod(f.y+1.55,6.2)-3.1)), co=1.-smoothstep(.07,.07+w.x,min(f.x,W-f.x)), tp=1.-smoothstep(.08,.08+w.y,abs(f.y-H+.12)); float k=max(max(sl*.7,co),tp)*(1.-cut); wCol=mix(wCol,nc*.7,k); em+=nc*k*(.3+1.5*uNight); }
        wEm=em; if(stone) tn*=.4; vec3 nn=N+(T*tn.x+vec3(0,1,0)*tn.y)*.7*nk*(1.-cut); wN=normalize(nn);
        wCol*=1.-.2*uWet;
      }`)
      .replace('#include <color_fragment>', 'facade(vColor.rgb); diffuseColor.rgb = wCol;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = wR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = wM;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(wN,0.)).xyz)*faceDirection;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += wEm;');
  };
  m.userData.stone = un; return m;
}
const boxGeo = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); return g; })();
export const boxMat = new THREE.MeshStandardMaterial({ roughness: .8 });

export function obb(p) {      // best rectangle around a flat [x,z..] ring
  let best = null;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length, a = Math.atan2(p[j + 1] - p[i + 1], p[j] - p[i]), c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let k = 0; k < p.length; k += 2) { const u = p[k] * c + p[k + 1] * s, v = -p[k] * s + p[k + 1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; best = { A, a, c, s, x: u * c - v * s, z: u * s + v * c, w: u1 - u0, d: v1 - v0 }; }
  } return best;
}
const area = p => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; };

export function buildBuildings(scene, C, solids, mat) {
  const T = C.T, tiles = new Map(), duds = [], acs = [], col = new THREE.Color(), out = [];
  const tile = (x, z) => { const i = Math.floor((x - C.b[0]) / T), j = Math.floor((z - C.b[1]) / T), k = i + ',' + j; if (!tiles.has(k)) tiles.set(k, { x: C.b[0] + i * T, z: C.b[1] + j * T, P: [], N: [], F: [], S: [], K: [], I: [], box: [] }); return tiles.get(k); };
  const doorAt = {}; C.poi.forEach(p => { if (p[5]) (doorAt[p[6]] ||= []).push(p); });
  C.B.forEach(([k, lv, h, name, rings], bi) => {
    const R = rng(bi * 7919 + 13), sd = R(), p = rings[0], ob = obb(p), A = Math.abs(area(p)), t = tile(ob.x, ob.z), n = p.length / 2;
    const b = { i: bi, k, lv, h, n: name, p, x: ob.x, z: ob.z, A, ob, t, C, v0: t.P.length / 3, q0: t.box.length, sol: [], du: duds.length, ac: acs.length }; out.push(b); solids.tag = b;
    if (/קופלר|Koffler/.test(name) || (h === 64 && k === 'off' && A < 400 && ob.z < -850 && ob.x > 200 && ob.x < 330)) { b.special = 'koffler'; solids.round(ob.x, ob.z, 7); if (!C.kof) landmarkKoffler(scene, C.kof = ob); return; }
    if (/מגדל ה?מים/.test(name)) { b.special = 'water'; solids.round(ob.x, ob.z, 5); landmarkWater(scene, ob); return; }
    const pal = PAINT[k] || PAINT.shed; col.set(pal[R() * pal.length | 0]); const cr = [col.r, col.g, col.b], K = KIND[k] ?? 0;
    const pil = k === 'apt' && A < 520 && lv >= 3 && sd < .4 && !doorAt[bi], y0 = pil ? 2.75 : 0;
    const pitched = k === 'house' && ob.A * .8 < A && R() < .72 && lv < 4, par = pitched || k === 'shed' ? 0 : 1;
    const vert = (x, y, z, nx, ny, nz, u, v, L, H, kd) => { t.P.push(x - t.x, y, z - t.z); t.N.push(nx, ny, nz); t.F.push(u, v); t.S.push(L, H, kd, sd); t.K.push(...cr); return t.P.length / 3 - 1; };
    for (const r of rings) {
      let u = 0; const m = r.length / 2;
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1], L = Math.hypot(bx - ax, bz - az); if (L < .05) continue; const nx = (bz - az) / L, nz = -(bx - ax) / L, H = h + par;
        const a = vert(ax, y0, az, nx, 0, nz, 0, y0, L, h, K), c = vert(ax, H, az, nx, 0, nz, 0, H, L, h, K), d = vert(bx, y0, bz, nx, 0, nz, L, y0, L, h, K), e = vert(bx, H, bz, nx, 0, nz, L, H, L, h, K);
        t.I.push(a, c, d, d, c, e); u += L;
        if (!pil) b.sol.push(solids.seg(ax, az, bx, bz, h));
        if (k === 'apt' && r === p && L > 5.2) {       // balconies in vertical stacks, air conditioners
          const nb = Math.max(1, Math.floor(L / 3.2)), bw = L / nb, yaw = Math.atan2(nx, nz), solid = sd > .62, tint = sd > .8 ? '#cdb894' : null;
          for (let q = 0; q < nb; q++) {
            const hh = R(); const cx = ax + (bx - ax) * (q + .5) / nb, cz = az + (bz - az) * (q + .5) / nb;
            const wide = Math.min(bw * .96, 3.4), dp = 1.35;
            if (hh < (L > 9 ? .42 : .3) && nb > 1) for (let f = 1; f < lv; f++) {
              const y = f * 3.1; if (y + 1.1 > h) break;
              const X = cx + nx * dp / 2, Z = cz + nz * dp / 2, c1 = tint || '#' + col.getHexString();
              t.box.push([X, y - .16, Z, wide, .18, dp, yaw, c1]);
              const fx = cx + nx * dp, fz = cz + nz * dp;
              if (solid) { t.box.push([fx, y, fz, wide, .95, .12, yaw, c1]); for (const s of [-1, 1]) t.box.push([X - nz * s * wide / 2, y, Z + nx * s * wide / 2, .1, .95, dp, yaw, c1]); }
              else { t.box.push([fx, y + .95, fz, wide, .06, .06, yaw, '#4b5054']); t.box.push([fx, y + .1, fz, wide, .8, .025, yaw, '#8fa9b5']); for (const s of [-1, 1]) { t.box.push([X - nz * s * wide / 2, y + .95, Z + nx * s * wide / 2, .06, .06, dp, yaw, '#4b5054']); t.box.push([X - nz * s * wide / 2, y + .1, Z + nx * s * wide / 2, .025, .8, dp, yaw, '#8fa9b5']); } }
              if (R() < .16) t.box.push([X - nz * wide * .3, y, Z + nx * wide * .3, .5, 1.1 + R() * .5, .5, yaw + R(), '#4f7a35']);
              if (R() < .1) for (let c = 0; c < 4; c++) t.box.push([fx + nx * .08 - nz * (c * .5 - .8), y + .35, fz + nz * .08 + nx * (c * .5 - .8), .42, .6, .02, yaw, ['#fff', '#3c78c8', '#d85b4a', '#f0c94c'][R() * 4 | 0]]);
            } else if (hh > .72) for (let f = 1; f < lv; f++) if (R() < .5) acs.push({ x: cx + nx * .22 - nz * bw * .42, z: cz + nz * .22 + nx * bw * .42, y: f * 3.1 + .3, yaw });
          }
        }
      }
    }
    // roof
    const con = [], hol = []; for (let i = 0; i < n; i++) con.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1])); for (const r of rings.slice(1)) { const a = []; for (let i = 0; i < r.length; i += 2) a.push(new THREE.Vector2(r[i], r[i + 1])); hol.push(a); }
    const tri = THREE.ShapeUtils.triangulateShape(con, hol), all = [...con, ...hol.flat()];
    const cap = (y, ny) => { const s = t.P.length / 3; const o = [...cr]; if (ny > 0) { cr[0] = .5; cr[1] = .48; cr[2] = .45; } for (const v of all) vert(v.x, y, v.y, 0, ny, 0, v.x, v.y, 0, 0, 7); cr.splice(0, 3, ...o); for (const f of tri) ny > 0 ? t.I.push(s + f[0], s + f[2], s + f[1]) : t.I.push(s + f[0], s + f[1], s + f[2]); };
    if (pitched) {
      cap(h, 1); const o = .55, W = ob.w / 2 + o, D = ob.d / 2 + o, alongU = W > D, ins = Math.min(W, D), rh = ins * .52, y = h - .08;
      const P = (u, v, yy) => [ob.x + u * ob.c - v * ob.s, yy, ob.z + u * ob.s + v * ob.c]; const r1 = alongU ? [W - ins, 0] : [0, D - ins];
      const face = (...q) => { const a = new THREE.Vector3(...q[0]), nn = new THREE.Vector3(...q[1]).sub(a).cross(new THREE.Vector3(...q[2]).sub(a)).normalize(); if (nn.y < 0) { nn.negate(); q.reverse(); } const X = new THREE.Vector3(0, 1, 0).cross(nn).normalize(), Y = nn.clone().cross(X), s = t.P.length / 3; for (const v of q) { const V = new THREE.Vector3(...v); vert(...v, nn.x, nn.y, nn.z, V.dot(X), V.dot(Y), 0, 0, 8); } for (let i = 2; i < q.length; i++) t.I.push(s, s + i - 1, s + i); };
      const a = P(-W, -D, y), b1 = P(W, -D, y), c = P(W, D, y), d = P(-W, D, y), e = P(-r1[0], -r1[1], y + rh), f = P(r1[0], r1[1], y + rh);
      if (alongU) { face(a, b1, f, e); face(c, d, e, f); face(b1, c, f); face(d, a, e); } else { face(b1, c, f, e); face(d, a, e, f); face(a, b1, e); face(c, d, f); }
      if (R() < .8) duds.push({ x: ob.x, z: ob.z, y: h + rh - .1, yaw: ob.a, s: .9 });
    } else {
      cap(h, 1);
      const inP = (x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
      const rnd = f => { for (let q = 0; q < 8; q++) { const u = (R() - .5) * (ob.w - 3), v = (R() - .5) * (ob.d - 3), x = ob.x + u * ob.c - v * ob.s, z = ob.z + u * ob.s + v * ob.c; if (inP(x, z)) return f(x, z); } };
      if (k === 'apt' || k === 'house') { for (let q = 0; q < Math.min(12, k === 'house' ? 1 : A / 38); q++) rnd((x, z) => duds.push({ x, z, y: h, yaw: Math.round(R() * 2) * .02 })); }
      if (k === 'apt' || k === 'off') { t.box.push([ob.x, h, ob.z, Math.min(ob.w * .4, 5), 2.6, Math.min(ob.d * .4, 4), -ob.a, '#' + col.getHexString()]); for (let q = 0; q < Math.min(10, A / 90); q++) rnd((x, z) => t.box.push([x, h, z, 1 + R() * (k === 'off' ? 2 : .3), .9 + R() * .6, 1 + R() * .4, -ob.a, '#b9bcbb'])); }
      if (lv > 9) t.box.push([ob.x, h + 2.6, ob.z, .12, 7, .12, 0, '#a33']);
    }
    if (pil) {
      cap(y0, -1); const c1 = '#' + col.getHexString();
      const core = [], q = .5; for (let i = 0; i < n; i++) { const x = ob.x + (p[i * 2] - ob.x) * q, z = ob.z + (p[i * 2 + 1] - ob.z) * q; core.push(x, z); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = core[i * 2], az = core[i * 2 + 1], bx = core[j * 2], bz = core[j * 2 + 1], L = Math.hypot(bx - ax, bz - az) || 1, nx = (bz - az) / L, nz = -(bx - ax) / L; const a = vert(ax, 0, az, nx, 0, nz, 0, 0, L, 3, 0), c = vert(ax, y0, az, nx, 0, nz, 0, y0, L, 3, 0), d = vert(bx, 0, bz, nx, 0, nz, L, 0, L, 3, 0), e = vert(bx, y0, bz, nx, 0, nz, L, y0, L, 3, 0); t.I.push(a, c, d, d, c, e); b.sol.push(solids.seg(ax, az, bx, bz, h)); }
      for (let i = 0; i < n; i++) { const x = ob.x + (p[i * 2] - ob.x) * .95, z = ob.z + (p[i * 2 + 1] - ob.z) * .95; t.box.push([x, 0, z, .38, y0, .38, -ob.a, c1]); b.sol.push(solids.round(x, z, .25)); }
      b.sol.push(solids.poly(core, 99, b));
    } else b.sol.push(solids.poly(p, h, b));
    if (k === 'syn') { const w = Math.min(3, ob.w * .3); t.box.push([ob.x, h, ob.z, w, 1.6, w, -ob.a, '#d8c394']); }
    b.v1 = t.P.length / 3; b.q1 = t.box.length; b.du = duds.slice(b.du); b.ac = acs.slice(b.ac); b.pitched = pitched;
  }); solids.tag = 'new';
  const meshes = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
  for (const t of tiles.values()) {
    if (t.P.length) {
      const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); f('position', t.P, 3); f('normal', t.N, 3); f('fuv', t.F, 2); f('fs', t.S, 4); f('color', t.K, 3); g.setIndex(t.I);
      const m = new THREE.Mesh(g, mat); m.position.set(t.x, 0, t.z); m.castShadow = m.receiveShadow = true; scene.add(m); m.updateMatrix(); m.matrixAutoUpdate = false; t.m = m; m.userData.city = 1;
    }
    if (t.box.length) {
      const m = new THREE.InstancedMesh(boxGeo, boxMat, t.box.length); t.box.forEach((b, i) => { M.compose(v.set(b[0], b[1], b[2]), q.setFromAxisAngle(up, b[6]), s.set(b[3], b[4], b[5])); m.setMatrixAt(i, M); m.setColorAt(i, col.set(b[7])); });
      m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); t.bm = m; meshes.push({ m, x: t.x + T / 2, z: t.z + T / 2 });
    }
  }
  const dud = new Prop().cyl(.27, .27, 1.25, 0, 1.55, -.35, '#eceeed', 14, 0, Math.PI / 2).box(1.05, .06, 1.7, 0, .72, .42, '#141a26', 0, .75).box(1.12, .05, 1.76, 0, .69, .42, '#9aa0a2', 0, .75).box(.05, 1.5, .05, -.5, .75, -.35, '#888').box(.05, 1.5, .05, .5, .75, -.35, '#888').build();
  const ac = new Prop().box(.85, .6, .34, 0, .3, 0, '#e8e8e3').cyl(.23, .23, .02, .14, .3, .175, '#54585a', 14, Math.PI / 2).build();
  const dud2 = new Prop().box(1.2, .5, .5, 0, 1.55, -.35, '#eceeed').box(1.1, .06, 1.72, 0, .72, .42, '#1c2230', 0, .75).build();
  C.fDud = new Field(scene, duds, [{ r: 70, max: 1500, parts: [{ geo: dud, mat: propMat }] }, { r: 360, max: 6000, parts: [{ geo: dud2, mat: propMat }] }], { shadow: [true, false] });
  C.fAc = new Field(scene, acs, [{ r: 90, max: 2000, parts: [{ geo: ac, mat: propMat }] }], { shadow: [false] });
  C.boxTiles = meshes; return out;
}
// make one building bigger or smaller (0 = gone) around its own middle
const BM = new THREE.Matrix4(), BS = new THREE.Matrix4();
export const canSize = b => !!(b && !b.tower?.ok && !(b.tower === 1) && b.v1 > b.v0 && b.t.m);
export function sizeBuilding(b, s) {
  const { t, x, z } = b; if (!canSize(b)) return; const a = t.m.geometry.attributes.position, n = b.v1 - b.v0, cx = x - t.x, cz = z - t.z; b.o ||= a.array.slice(b.v0 * 3, b.v1 * 3); b.s = s;
  for (let i = 0; i < n; i++) { const j = (b.v0 + i) * 3; a.array[j] = cx + (b.o[i * 3] - cx) * s; a.array[j + 1] = b.o[i * 3 + 1] * s; a.array[j + 2] = cz + (b.o[i * 3 + 2] - cz) * s; } a.addUpdateRange(b.v0 * 3, n * 3); a.needsUpdate = true;
  if (b.q1 > b.q0 && t.bm) { const I = t.bm.instanceMatrix; b.bo ||= I.array.slice(b.q0 * 16, b.q1 * 16); BS.makeScale(s, s, s); BS.setPosition(x - x * s, 0, z - z * s); for (let i = 0; i < b.q1 - b.q0; i++) { BM.fromArray(b.bo, i * 16).premultiply(BS); BM.toArray(I.array, (b.q0 + i) * 16); } I.addUpdateRange(b.q0 * 16, (b.q1 - b.q0) * 16); I.needsUpdate = true; }
}
// after the size is final: new walls to bump into, roof things follow
export function settleBuilding(b, solids, C) {
  const s = b.s, { x, z } = b, tag = solids.tag, f = (v, c) => c + (v - c) * s; b.so ||= b.sol; for (const o of b.sol) o.off = true; solids.tag = b; b.sol = b.so.map(o => o.p ? solids.poly(o.p.map((v, i) => f(v, i % 2 ? z : x)), o.h > 90 ? 99 : o.h * s, b) : o.c ? solids.round(f(o.x, x), f(o.z, z), o.r * s, o.h) : solids.seg(f(o.ax, x), f(o.az, z), f(o.bx, x), f(o.bz, z), o.h * s)); solids.tag = tag;
  for (const [l, F] of [[b.du, C.fDud], [b.ac, C.fAc]]) for (const i of l) { i.o ||= [i.x, i.y, i.z, i.s ?? 1]; i.x = f(i.o[0], x); i.y = i.o[1] * s; i.z = f(i.o[2], z); i.s = i.o[3] * s; if (F) F.last = null; }
  b.t.m.geometry.computeBoundingSphere(); b.t.bm && b.t.bm.computeBoundingSphere();
  // its shop fronts and doors
  for (const q of C.front || []) if (q.b === b.i) { for (const [g, v0, v1] of q.g) { const a = g.attributes.position; q[v0] ||= a.array.slice(v0 * 3, v1 * 3); const o = q[v0]; for (let i = 0; i < v1 - v0; i++) { a.array[(v0 + i) * 3] = f(o[i * 3], x); a.array[(v0 + i) * 3 + 1] = o[i * 3 + 1] * s; a.array[(v0 + i) * 3 + 2] = f(o[i * 3 + 2], z); } a.addUpdateRange(v0 * 3, (v1 - v0) * 3); a.needsUpdate = true; } q.o ||= [q.p[1], q.p[2]]; q.p[1] = f(q.o[0], x); q.p[2] = f(q.o[1], z); }
}
function landmarkKoffler(scene, o) {      // the Koffler accelerator: tall tower + egg tower joined by a bridge
  const p = new Prop(), c = '#d8d3c8'; p.cyl(6, 6, 57, 0, 28.5, 0, c, 40).cyl(6.3, 6.3, 1.6, 0, 57.6, 0, '#c4bfb3', 40);
  p.cyl(2.7, 2.7, 44, 13.5, 22, 0, c, 28).ball(7.6, 13.5, 50, 0, '#e6e1d6', 1, 1.18, 1).box(9, 3, 3.4, 8, 46, 0, c);
  for (let i = 0; i < 13; i++) p.box(.5, 1.6, 12.2, 0, 4 + i * 4, 0, '#59636a');
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; p.box(.9, 1, .3, 13.5 + Math.sin(a) * 7.55, 50, Math.cos(a) * 7.55, '#4a565e', a); }
  p.box(26, 5, 18, 5, 2.5, 0, '#cfc8ba'); const m = new THREE.Mesh(p.build(), propMat); m.position.set(o.x, 0, o.z); m.castShadow = m.receiveShadow = true; scene.add(m);
}
function landmarkWater(scene, o) {
  const p = new Prop(), c = '#e3dccb'; p.cyl(3, 3.4, 15, 0, 7.5, 0, c, 28).cyl(5.4, 3, 2.4, 0, 16.2, 0, c, 28).cyl(5.4, 5.4, 6, 0, 20.4, 0, '#ece6d8', 28).cyl(.4, 5.6, 1.6, 0, 24.2, 0, '#b9623f', 28);
  for (let i = 0; i < 4; i++) p.box(.8, 1.3, 7, 0, 3 + i * 3.3, 0, '#4a565e', i * .5); const m = new THREE.Mesh(p.build(), propMat); m.position.set(o.x, 0, o.z); m.castShadow = m.receiveShadow = true; scene.add(m);
}

// ---------------------------------------------------------------- shop fronts and street signs (text atlases)
export const LOOK = {
  super: ['#c8282d', 'סופרמרקט'], food: ['#e07a10', 'פלאפל ושווארמה'], cafe: ['#6b4327', 'בית קפה'], bank: ['#1d4e9e', 'בנק'], pharm: ['#17915a', 'בית מרקחת'], lib: ['#7a4aa0', 'ספרייה'], fuel: ['#0f7a3d', 'תחנת דלק'], cine: ['#9c1f3f', 'קולנוע'],
  syn: ['#2e5aa8', 'בית כנסת'], ice: ['#e56b9c', 'גלידה'], comm: ['#2a8f99', 'מרכז קהילתי'], school: ['#d29a1c', 'בית ספר'], post: ['#c22', 'דואר'], city: ['#33557f', 'עיריית רחובות'], market: ['#3f8f2f', 'שוק'], bakery: ['#b8742a', 'מאפייה'], clothes: ['#333', 'אופנה'], hair: ['#8a3a8f', 'מספרה'],
  pet: ['#2f8f6f', 'חנות חיות'], books: ['#46609a', 'ספרים'], toys: ['#e0453a', 'צעצועים'], bike: ['#1f7fae', 'אופניים'], mall: ['#444a8a', 'קניון'], tech: ['#1f6fd0', 'מחשבים וטלפונים'], flower: ['#c0467a', 'פרחים'], car: ['#444', 'סוכנות רכב'], furn: ['#7a5a3a', 'לבית'], gym: ['#e2551f', 'חדר כושר'], museum: ['#6a5136', 'מוזיאון']
};
export function buildSigns(scene, C, solids) {
  const shops = C.poi.filter(p => p[5]), W = 256, H = 56, cols = 8, rows = 72;
  const tex = canvasTex(W * cols, H * rows, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    shops.forEach((p, i) => {
      if (i >= cols * rows) return; const x = i % cols * W, y = (i / cols | 0) * H, L = LOOK[p[0]] || ['#555', '']; g.fillStyle = L[0]; g.fillRect(x, y, W, H); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y, W, H * .45);
      const s = p[4] || L[1]; let f = 34; do { g.font = `800 ${f}px "Segoe UI",Arial,sans-serif`; f -= 2; } while (g.measureText(s).width > W - 22 && f > 12); g.fillStyle = '#fff'; g.fillText(s, x + W / 2, y + H / 2 + 2);
    });
  });
  const P = [], N = [], UV = [], I = [], fr = new Prop(), aw = ['#c0392b', '#2471a3', '#1e8449', '#d68910', '#6c3483'];
  let fv = 0, fg = 0; const fronts = C.front = []; const count = () => { for (; fg < fr.g.length; fg++) fv += fr.g[fg].attributes.position.count; return fv; };
  shops.forEach((p, i) => {
    const f0 = count(), s0 = P.length / 3; fronts.push({ p, b: p[6], f0, s0 }); const [k, x, z, a] = p, s = Math.sin(a), c = Math.cos(a), at = (u, y, d) => [x + c * u + s * d, y, z - s * u + c * d], w = 4.2;
    const put = (bw, h, d, u, y, dd, col, rx = 0, glow = 0) => { const q = at(u, y, dd); const g = new THREE.BoxGeometry(bw, h, d); if (rx) g.rotateX(rx); g.rotateY(a); g.translate(...q); fr.add(g, col, glow); };
    put(w, 2.5, .06, 0, 1.38, .06, '#20303a'); put(1.05, 2.25, .05, .1, 1.25, .1, '#3d5563', 0, .5); put(w - 1.5, 1.5, .04, 0, 1.5, .085, '#ffdca0', 0, .8);
    for (const u of [-w / 2, -.45, .65, w / 2]) put(.08, 2.55, .12, u, 1.38, .08, '#d9dcdc'); put(w, .08, .12, 0, 2.62, .08, '#d9dcdc'); put(.05, .4, .06, .5, 1.2, .16, '#eee');
    const q = i * 4 / 4 | 0; if (i % 2 && k !== 'syn' && k !== 'bank') for (let j = 0; j < 7; j++) put(w / 7, .03, 1.5, (j - 3) * w / 7, 2.68, .8, j % 2 ? '#f4f1ea' : aw[i % 5], .28);
    put(w + .1, .84, .14, 0, 3.24, .1, '#2a2a2a');
    const n = P.length / 3, cx = i % cols, cy = i / cols | 0; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...at(u * w / 2, 3.24 + v * .4, .185)); N.push(s, 0, c); UV.push((cx + .5 + u * .495) / cols, 1 - (cy + .5 - v * .49) / rows); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); fronts[i].f1 = count(); fronts[i].s1 = P.length / 3;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  const sm = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#fff', emissiveIntensity: 0, roughness: .5 }); C.signMat = sm; scene.add(new THREE.Mesh(g, sm));
  const fm = new THREE.Mesh(fr.build(), propMat); fm.castShadow = fm.receiveShadow = true; scene.add(fm); for (const q of fronts) q.g = [[g, q.s0, q.s1], [fm.geometry, q.f0, q.f1]];
  // street names
  const nw = 256, nh = 64, nc = 8, nr = Math.ceil(C.names.length / nc), nt = canvasTex(nw * nc, nh * nr, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; C.names.forEach(([he, en], i) => { const x = i % nc * nw, y = (i / nc | 0) * nh; g.fillStyle = '#12489c'; g.fillRect(x, y, nw, nh); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, nw - 8, nh - 8); g.fillStyle = '#fff'; g.direction = 'rtl'; let f = 28; do { g.font = `700 ${f}px "Segoe UI",Arial`; f -= 2; } while (g.measureText(he).width > nw - 20 && f > 9); g.fillText(he, x + nw / 2, y + (en ? 25 : 33)); g.direction = 'ltr'; f = 15; do { g.font = `600 ${f}px "Segoe UI",Arial`; f--; } while (g.measureText(en).width > nw - 20 && f > 7); g.fillText(en, x + nw / 2, y + 48); });
  });
  const SP = [], SN = [], SU = [], SI = [], po = new Prop();
  for (const [x, z, list] of C.signs) {
    po.cyl(.04, .04, 3, x, 1.5, z, '#8b9093', 8); solids.round(x, z, .06);
    list.forEach(([ni, a], j) => { const y = 2.85 - j * .36; for (const f of [1, -1]) { const nx = Math.cos(a) * f, nz = -Math.sin(a) * f, dx = nz, dz = -nx, n = SP.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { SP.push(x + dx * u * .62 * 1 + Math.sin(a) * .66 + nx * .02, y + v * .16, z + dz * u * .62 + Math.cos(a) * .66 + nz * .02); SN.push(nx, 0, nz); SU.push((ni % nc + .5 + u * .5) / nc, 1 - ((ni / nc | 0) + .5 - v * .5) / nr); } SI.push(n, n + 1, n + 2, n, n + 2, n + 3); } });
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(SN, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(SU, 2)); sg.setIndex(SI);
  scene.add(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: nt, roughness: .4, side: THREE.DoubleSide }))); if (po.g.length) scene.add(new THREE.Mesh(po.build(), propMat));
}
