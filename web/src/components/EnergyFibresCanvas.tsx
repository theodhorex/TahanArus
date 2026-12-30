import { useEffect, useRef } from 'react';

interface TrackKeypoint {
  t: number;
  v: number;
}

function makeTrack(points: ReadonlyArray<readonly [number, number]>): (x: number) => number {
  const keys: TrackKeypoint[] = points.map(([t, v]) => ({ t, v }));
  const n = keys.length;
  const xs = keys.map((k) => k.t);
  const ys = keys.map((k) => k.v);
  const d: number[] = [];
  const m: number[] = new Array<number>(n).fill(0);

  for (let i = 0; i < n - 1; i += 1) {
    d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  }
  m[0] = d[0] ?? 0;
  m[n - 1] = d[n - 2] ?? 0;
  for (let i = 1; i < n - 1; i += 1) {
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  }
  for (let i = 0; i < n - 1; i += 1) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const s = 3 / Math.sqrt(h);
      m[i] = s * a * d[i];
      m[i + 1] = s * b * d[i];
    }
  }
  m[0] = 0;
  m[n - 1] = 0;

  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i += 1;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const seg = (s: number, a: number, b: number) => clamp((s - a) / (b - a));
const eo = (t: number) => 1 - Math.pow(1 - t, 3);

const Mat4 = {
  persp(f: number, a: number, n: number, fa: number): number[] {
    const t = 1 / Math.tan(f / 2);
    return [
      t / a, 0, 0, 0,
      0, t, 0, 0,
      0, 0, (fa + n) / (n - fa), -1,
      0, 0, (2 * fa * n) / (n - fa), 0,
    ];
  },
  mul(a: readonly number[], b: readonly number[]): number[] {
    const o = new Array<number>(16);
    for (let c = 0; c < 4; c += 1) {
      for (let r = 0; r < 4; r += 1) {
        let s = 0;
        for (let k = 0; k < 4; k += 1) {
          s += a[k * 4 + r] * b[c * 4 + k];
        }
        o[c * 4 + r] = s;
      }
    }
    return o;
  },
  tr(x: number, y: number, z: number): number[] {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  },
  rx(a: number): number[] {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  },
  ry(a: number): number[] {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  },
  rz(a: number): number[] {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  },
  sc(k: number): number[] {
    return [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
  },
  chain(...ms: number[][]): number[] {
    return ms.reduce((acc, m) => Mat4.mul(acc, m));
  },
};

const CAMZ = 6;
const FOV = (30 * Math.PI) / 180;
const HH = CAMZ * Math.tan(FOV / 2);

const STRAND_GLSL = `
uniform mat4 uVP, uM; uniform int uMode; uniform vec4 uP0,uP1,uP2; uniform float uRev, uTime;
#define PI 3.14159265
const vec3 KQ[16]=vec3[16](
  vec3(-3.802,-1.325,0.000),vec3(-1.807,-0.553,0.212),vec3(-1.193,-0.287,0.113),vec3(-0.836,-0.349,-0.151),
  vec3(-0.457,-0.690,-0.194),vec3(-0.100,-0.182,0.047),vec3(0.425,0.433,0.220),vec3(0.879,0.944,0.070),
  vec3(1.303,0.811,-0.182),vec3(1.404,0.223,-0.168),vec3(1.129,-0.416,0.092),vec3(0.542,-0.785,0.217),
  vec3(-0.033,-0.823,0.024),vec3(0.255,-0.618,-0.204),vec3(1.272,-0.402,-0.133),vec3(4.098,0.167,0.133)
);
vec3 squig(float u){
  float t=clamp(u,0.,1.)*15.; int i=int(min(floor(t),14.)); float f=t-float(i);
  vec3 p0=KQ[max(i-1,0)], p1=KQ[i], p2=KQ[i+1], p3=KQ[min(i+2,15)];
  return 0.5*((2.*p1)+(-p0+p2)*f+(2.*p0-5.*p1+4.*p2-p3)*f*f+(-p0+3.*p1-3.*p2+p3)*f*f*f);
}
vec3 SP(float u, vec4 s1, vec4 s2){
  float phi=s2.z*2.*PI;
  if(uMode==0){
    float L=uP0.x, spr=uP0.y, droop=uP0.z, zs=uP0.w;
    float stem0=uP1.z, kb=uP2.x>0.?uP2.x:1.;
    float lf=stem0+(1.-stem0)*mix(0.5,1.0,s2.x);
    float S=min(u*lf, uRev);
    float stem=uP1.z;
    float th0=s1.x*spr;
    float s0=uP1.x*kb*mix(0.7,1.35,fract(s2.y*3.1));
    float wav=uP1.y*(0.4+abs(s1.x));
    vec2 p=vec2(0.); float ds=S/20.;
    for(int i=0;i<20;i++){
      float s=(float(i)+0.5)*ds; float sb=max(s-stem,0.);
      float sn=sb/kb; float fr=mix(1.6,3.6,fract(s2.w*1.71))*(1.+uP2.y); float sp=0.35+0.55*fract(s2.x*9.13);
      float th=th0*mix(1.-exp(-sb/s0),1.-exp(-pow(sb/s0,2.)),uP1.w)
        + uP1.w*(1.-uP2.z)*th0*0.55*fract(s1.w*5.3+0.2)*sn
        + (wav+uP1.w*mix(0.06,0.2,fract(s2.y*7.1)))*sin(sn*fr+s2.w-uTime*sp*1.4)*smoothstep(0.,0.35,sn)
        - droop/kb*sb*(0.6+0.8*s2.y)*smoothstep(0.,0.1*kb,sb);
      if(droop>0.) th=max(th,-1.62);
      p+=vec2(cos(th),sin(th))*ds;
    }
    p*=L;
    float az=(s2.z-0.5)*1.4;
    vec3 q=vec3(p.x, p.y*cos(az), p.y*sin(az)*zs);
    q.z+=step(0.965,s1.y)*1.7*smoothstep(0.,0.3,S);
    return q;
  } else if(uMode==1){
    float X=uP0.x, R=uP0.y*(1.+uP0.w*(s2.x-0.5)), D=uP0.z;
    float ph=mix((floor(s2.z*72.)+0.5)/72.*2.*PI, phi, uP2.x);
    vec3 A=vec3(-X, R*cos(ph), R*sin(ph));
    vec3 B=vec3( X, R*cos(ph+D), R*sin(ph+D));
    vec3 p=mix(A,B,u);
    float w=1.-u, st=uP2.y;
    float t=clamp((w-st)/(1.-st),0.,1.);
    float rr=uP2.z*pow(t,1.15)*sqrt(s1.x)*(0.7+0.5*s2.x);
    float ah=phi+0.5*t;
    vec3 h=vec3(mix(X,-X,w), rr*cos(ah)+uP2.w*t*t*(s2.x-0.3), rr*sin(ah)*0.45);
    p=mix(p,h,uP2.x);
    vec3 q=squig(u)*vec3(-1.,-1.,1.)*uP1.w + vec3(0., uP1.y*cos(phi), uP1.y*sin(phi));
    return mix(p,q,uP1.x);
  } else {
    float r0=uP0.x, r1=uP0.y*(0.86+0.24*s2.x);
    float r=mix(r0,r1,u);
    float a=phi+uP0.w*u*s1.x;
    return vec3(cos(a)*r, sin(a)*r, -uP0.z*(r-r0));
  }
}`;

const VS_STRAND = `#version 300 es
precision highp float;
in vec2 aB; in vec4 aS1; in vec4 aS2;
${STRAND_GLSL}
uniform vec2 uRes; uniform float uDpr, uFill, uAlpha, uWidth, uFocus, uDof, uRevFrom;
uniform vec4 uCut;
uniform vec3 uHi,uMid,uDeep;
out vec3 vCol; out float vA; out float vX; out float vCore;
vec2 scr(vec4 c){ return c.xy/c.w*0.5*uRes; }
void main(){
  float u=aB.x; float e=0.006;
  vec4 c0=uVP*uM*vec4(SP(u,aS1,aS2),1.);
  vec4 ca=uVP*uM*vec4(SP(max(u-e,0.),aS1,aS2),1.);
  vec4 cb=uVP*uM*vec4(SP(min(u+e,1.),aS1,aS2),1.);
  if(c0.w<0.08){ gl_Position=vec4(2.,2.,2.,1.); vA=0.; return; }
  vec2 s0=scr(c0), sa=scr(ca), sb=scr(cb);
  vec2 dir=sb-sa; dir=length(dir)>1e-4?normalize(dir):vec2(1.,0.);
  vec2 n=vec2(-dir.y,dir.x);
  float persp=${CAMZ.toFixed(1)}/c0.w;
  float base=uWidth*uDpr*persp*(0.55+0.9*aS1.y);
  float coc=abs(c0.w-uFocus)*uDof*uDpr;
  float wpx=base+coc;
  vec2 sp=s0+n*aB.y*(wpx*0.5+uDpr*0.9);
  gl_Position=vec4(sp/(0.5*uRes)*c0.w, c0.z, c0.w);
  float vis=uAlpha*step(aS1.w,uFill);
  if(uMode==0){
    float kb=uP2.x>0.?uP2.x:1.;
    float lfv=uP1.z+(1.-uP1.z)*mix(0.5,1.0,aS2.x), S=u*lfv;
    vis*=1.-smoothstep(uRev-0.06*kb,uRev+0.0001,S);
    float ub=clamp((S-uP1.z)/(1.-uP1.z),0.,1.);
    vis*=1.-smoothstep(0.55,1.0,ub)*0.9;
    vis*= uP1.z>0. ? mix(0.012,1.,smoothstep(uP1.z,uP1.z+0.3*kb,S)) : mix(0.1,1.,smoothstep(0.,0.35,S));
  } else {
    float along = uRevFrom>0.5 ? 1.-u : u;
    vis*=1.-smoothstep(uRev-0.04,uRev,along);
    if(uMode==1){ float w=1.-u; vis*=mix(1.,mix(0.02,1.,smoothstep(uP2.y,uP2.y+0.05,w)),uP2.x); }
  }
  vis*=clamp(base/wpx,0.,1.)*(0.3+0.9*aS1.z*aS1.z);
  float xs=s0.x/uRes.x+0.5;
  float side = uCut.y>0.5 ? xs-uCut.x : uCut.x-xs;
  float roff=uMode==0?(fract(aS2.w*3.71+aS1.w*1.3)-0.3)*0.035:0.;
  float beyond=1.-smoothstep(-0.022,0.006,side+roff);
  vis*=mix(1.,uCut.z,beyond);
  float edge=exp(-pow(side*uRes.x/(10.*uDpr),2.))*uCut.w;
  vec3 col;
  if(uMode==0){ float m=abs(aS1.x)*0.9+u*0.45; col=mix(uHi,uMid,smoothstep(0.05,0.55,m)); col=mix(col,uDeep,smoothstep(0.55,1.25,m)); }
  else if(uMode==1){
    float m=abs(u-0.5)*2.; col=mix(uHi,uMid,smoothstep(0.,0.6,m)); col=mix(col, mix(uDeep,uMid*1.1,aS2.w/6.283), smoothstep(0.55,1.,m));
    col=mix(col, mix(uDeep*1.3,uHi,step(0.7,fract(aS1.w*7.7))), 0.35*fract(aS1.w*3.3)*(1.-uP1.x));
    float ph=aS2.z*6.2832; float rim=pow(abs(cos(ph)),2.);
    vec3 tc=mix(mix(uHi,uMid,0.5+0.25*sin(u*5.)), mix(uMid,uDeep*1.3,0.5+0.5*sin(u*7.+1.)), rim);
    col=mix(col,tc,uP1.x); vis*=mix(1.,mix(1.5,0.12,rim),uP1.x);
  } else {
    col=mix(uHi,uMid,smoothstep(0.,0.45,u)); col=mix(col,uDeep,smoothstep(0.4,1.,u)); vis*=mix(1.1,0.7,u)*smoothstep(0.,0.08,u);
  }
  col+=uHi*edge*0.35;
  vCol=col; vA=vis; vX=aB.y; vCore=clamp(base/3.,0.,1.);
}`;

const FS_STRAND = `#version 300 es
precision highp float;
in vec3 vCol; in float vA; in float vX; in float vCore; out vec4 o;
void main(){ float prof=exp(-vX*vX*2.4); float hl=exp(-vX*vX*14.)*vCore*0.6; float a=(prof+hl)*vA; o=vec4(vCol*a,a); }`;

const VS_BEAD = `#version 300 es
precision highp float;
in vec4 aS1; in vec4 aS2; in vec2 aBd;
${STRAND_GLSL}
uniform vec2 uRes; uniform float uDpr, uAlpha; uniform vec4 uCut;
out float vA;
void main(){
  float u=aBd.x;
  if(uMode==0 && uCut.w>0.001 && aBd.y<0.45){
    float wx0=uCut.x-(fract(aS2.w*3.71+aS1.w*1.3)-0.3)*0.035-0.008;
    float up=0., xp=2., uc=-1.;
    for(int i=1;i<=28;i++){ float uu=float(i)/28.; vec4 cc=uVP*uM*vec4(SP(uu,aS1,aS2),1.);
      if(cc.w<0.08){ up=uu; continue; }
      float xx=cc.x/cc.w*0.5+0.5;
      if(xx<wx0 && xp<1.9){ uc=mix(up,uu,clamp((xp-wx0)/max(xp-xx,1e-4),0.,1.)); break; }
      up=uu; xp=xx; }
    if(uc<0.){ gl_Position=vec4(2.,2.,2.,1.); vA=0.; return; }
    vec4 cw=uVP*uM*vec4(SP(uc,aS1,aS2),1.);
    float r1=fract(aS2.w*7.31+aBd.y*3.7), r2=fract(aS2.w*13.7+aBd.x*5.3);
    cw.x+=(r1-0.5)*0.006*2.*cw.w;
    vA=uAlpha*uCut.w*mix(0.7,1.9,r2)*(0.55+0.45*aS1.z);
    float wsz=min(uRes.x,uRes.y*1.6)/(1440.*uDpr);
    gl_PointSize=min((3.0+r2*r2*10.)*(${CAMZ.toFixed(1)}/cw.w)*mix(0.6,1.,clamp(wsz,0.,1.)),13.)*uDpr;
    vA*=mix(0.55,1.,clamp(wsz*1.6,0.,1.));
    if(r1>0.93){ gl_PointSize=min(gl_PointSize*7.,110.*uDpr); vA*=0.16; }
    gl_Position=cw; return;
  }
  vec4 c=uVP*uM*vec4(SP(u,aS1,aS2),1.);
  if(c.w<0.08){gl_Position=vec4(2.,2.,2.,1.);vA=0.;return;}
  float xs=c.x/c.w*0.5+0.5;
  float side = uCut.y>0.5 ? xs-uCut.x : uCut.x-xs;
  float vis=uAlpha*smoothstep(-0.002,0.01,side);
  float edge=exp(-pow(side*uRes.x/(16.*uDpr),2.));
  vis*=mix(0.35,1.6,edge)*(1.-smoothstep(uRev-0.04,uRev,u))*smoothstep(0.2,0.45,u);
  vA=vis; gl_PointSize=(1.4+aBd.y*2.4)*uDpr*(${CAMZ.toFixed(1)}/c.w);
  gl_Position=c;
}`;

const FS_BEAD = `#version 300 es
precision highp float; in float vA; out vec4 o; uniform vec3 uHi;
void main(){ vec2 d=gl_PointCoord-0.5; float a=smoothstep(0.5,0.0,length(d))*vA; o=vec4(uHi*a*1.8,a); }`;

const VS_BOKEH = `#version 300 es
precision highp float;
in vec4 aP; uniform vec2 uRes; uniform float uTime, uAlpha, uDpr, uShift;
out float vA;
void main(){
  float sp=0.35+aP.w;
  vec2 p=vec2(fract(aP.x - uTime*0.012*sp - uShift*0.05*sp), fract(aP.y + sin(uTime*0.3+aP.w*9.)*0.01 - uShift*0.03*sp));
  vA=uAlpha*(0.3+0.7*aP.w);
  gl_PointSize=(10.+aP.z*aP.z*150.)*uDpr*uRes.y/(900.*uDpr);
  gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
}`;

const FS_BOKEH = `#version 300 es
precision highp float; in float vA; out vec4 o; uniform vec3 uMid;
void main(){ float d=length(gl_PointCoord-0.5)*2.; float a=(smoothstep(1.,0.55,d)*0.5+smoothstep(1.,0.85,d)*0.2)*vA*0.42; o=vec4(uMid*a,a);}`;

const VS_Q = `#version 300 es
in vec2 aQ; out vec2 vUv; void main(){vUv=aQ*0.5+0.5; gl_Position=vec4(aQ,0.,1.);}`;

const FS_BLUR = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uD;
void main(){
  vec4 c=texture(uT,vUv)*0.227027;
  c+=(texture(uT,vUv+uD*1.3846)+texture(uT,vUv-uD*1.3846))*0.316216;
  c+=(texture(uT,vUv+uD*3.2308)+texture(uT,vUv-uD*3.2308))*0.070270;
  o=c;
}`;

const FS_COMP = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uS,uB1,uB2; uniform vec3 uBg,uHi; uniform vec4 uGlow, uGlow2; uniform vec2 uRes; uniform float uMasterAlpha;
void main(){
  vec3 s=texture(uS,vUv).rgb, b1=texture(uB1,vUv).rgb, b2=texture(uB2,vUv).rgb;
  vec3 c=(s+b1*0.26+b2*0.34)*uMasterAlpha;
  vec2 px=vec2(vUv.x,1.-vUv.y)*uRes;
  float d=length(px-uGlow.xy)/(uGlow.w*uRes.y+1.);
  c+=uHi*(exp(-d*d)*0.9+exp(-d*d*0.08)*0.08)*uGlow.z*uMasterAlpha;
  float d2=length(px-uGlow2.xy)/(uGlow2.w*uRes.y+1.);
  c+=uHi*(exp(-d2*d2)*0.9+exp(-d2*d2*0.08)*0.08)*uGlow2.z*uMasterAlpha;
  c=vec3(1.)-exp(-c*0.95);
  o=vec4(uBg+c*(1.-uBg),1.);
}`;

const TR = {
  aGrow: makeTrack([[0.2, 0], [0.4, 0.26], [0.6, 0.43], [1.0, 0.72], [1.5, 0.9], [2.1, 1]]),
  aCut: makeTrack([[3.2, 0.47], [3.6, 0.48], [4.6, 0.53], [7.0, 0.55], [8.6, 0.47], [9.2, 0.48], [9.6, 0.55]]),
  aBeyond: makeTrack([[3.2, 0.3], [3.45, 0.06], [3.7, 0]]),
  aDolly: makeTrack([[3.2, 0], [3.6, 0.5], [4.0, 2.4], [4.4, 3.2], [5.4, 3.5]]),
  aYaw: makeTrack([[3.2, 0], [4.6, 0.18], [8.6, 0.3]]),
  aShift: makeTrack([[9.2, 0], [9.6, 0.03], [10.2, 0.08], [11.5, 0.35]]),
  aAlpha: makeTrack([[10.2, 1], [11.6, 0]]),
  w2X: makeTrack([[8.5, 0.38], [9.1, 0.49], [9.25, 0.52], [9.8, 0.58], [10.5, 0.62], [11.5, 0.7]]),
  nX: makeTrack([[4.6, 0.545], [5.3, 0.565], [7.0, 0.6], [7.4, 0.65], [7.8, 0.73], [8.2, 0.79], [8.6, 0.86], [8.9, 0.92], [9.2, 0.98], [9.6, 1.08]]),
  nY: makeTrack([[4.6, 0.49], [8.2, 0.5], [8.6, 0.42], [8.9, 0.33], [9.2, 0.25], [9.6, 0.18]]),
  bTip: makeTrack([[4.15, 0], [4.4, 0.6], [4.6, 1]]),
  bRev: makeTrack([[4.6, 0], [4.7, 0.2], [4.85, 0.38], [5.0, 0.52], [5.2, 0.68], [5.5, 0.86], [5.9, 1]]),
  bLen: makeTrack([[4.6, 1.3], [7.0, 1.3], [7.8, 1.12], [8.2, 1.15], [9.2, 1.3]]),
  bSpr: makeTrack([[4.6, 1.0], [7.0, 1.1], [7.8, 1.8], [8.2, 2.2], [9.2, 2.2]]),
  bDroop: makeTrack([[4.6, 2.2], [7.0, 2.0], [7.6, 0.9], [8.2, 0.2], [9.2, 0.1]]),
  bAlpha: makeTrack([[9.2, 1], [10.5, 0.6], [11.6, 0]]),
  cRev: makeTrack([[9.0, 0], [9.3, 0.2], [9.6, 0.45], [10.0, 0.8], [10.4, 1]]),
  cHorn: makeTrack([[13.0, 1], [13.7, 0]]),
  cRb: makeTrack([[9.0, 0.04], [9.6, 0.16], [10.0, 0.38], [11.0, 0.4], [11.6, 0.25], [12.0, 0.1], [13.1, 0.09]]),
  cAx: makeTrack([[9.0, 0.52], [9.8, 0.58], [10.5, 0.62], [11.0, 0.66], [12.0, 0.5]]),
  cAy: makeTrack([[9.0, 0.5], [11.0, 0.5], [12.0, 0.5], [15.7, 0.47], [16.0, 0.5]]),
  cOff: makeTrack([[9.0, 1], [11.0, 1], [12.0, 0]]),
  cRoll: makeTrack([[9.0, 0], [10.0, -0.04], [11.5, -0.17], [12.0, -0.35], [12.4, -0.52], [12.8, -0.7], [13.1, -1.15], [13.4, -1.8], [13.7, -2.62], [14.0, -3.1], [14.5, -3.1416], [15.7, -3.1416], [16.0, -3.33]]),
  cYaw: makeTrack([[9.0, 0.2], [11.0, 0.5], [12.0, 0.3], [13.4, 0.45], [14.0, 0.12], [15.7, 0.1], [16.0, 0.2]]),
  cR: makeTrack([[9.0, 0.3], [13.0, 0.3], [13.4, 0.62], [13.7, 1.0], [14.0, 1.2], [14.5, 1.35], [15.7, 1.35], [16.0, 0.03]]),
  cD: makeTrack([[9.0, 0.3], [13.0, 0.6], [13.7, 2.4], [14.0, 2.75], [16.0, 2.75]]),
  cW: makeTrack([[9.0, 0.9], [11.0, 1.2], [12.0, 1.0], [13.1, 1.0], [13.7, 2.4], [14.0, 3.6], [15.7, 3.6], [16.0, 2.0], [16.4, 3.4]]),
  cSq: makeTrack([[16.0, 0], [16.4, 1]]),
  cSqS: makeTrack([[16.0, 0.7], [16.4, 0.82], [16.8, 0.98], [17.2, 1.08], [17.6, 1.22], [18.0, 1.5], [18.4, 1.9]]),
  cSqZ: makeTrack([[16.4, 0], [16.8, 0.6], [17.2, 0.9], [17.6, 1.4], [18.0, 3.0], [18.4, 4.4]]),
  cSqX: makeTrack([[17.4, 0], [18.0, 0.6], [18.4, 0.7]]),
  cSqY: makeTrack([[17.3, 0], [17.6, 0.04], [18.0, -0.12], [18.4, 0.2]]),
  cSqRx: makeTrack([[16.0, 0], [16.8, 0.25], [17.6, 0.38], [18.0, 0.75], [18.4, 0.9]]),
  cAlpha: makeTrack([[8.95, 0], [9.0, 1], [18.2, 1], [18.6, 0]]),
  dAlpha: makeTrack([[18.55, 0], [18.8, 1]]),
  dR0: makeTrack([[18.6, 0.03], [18.8, 0.04], [19.2, 0.09], [19.6, 0.16], [20.2, 0.32]]),
  dR1: makeTrack([[18.6, 0.05], [18.8, 0.09], [19.2, 0.19], [19.6, 0.45], [20.2, 0.95]]),
  dY: makeTrack([[18.6, 0.5], [19.2, 0.5], [19.6, 0.47], [20.2, 0.4]]),
  dTilt: makeTrack([[18.6, 0.8], [19.6, 0.75], [20.2, 0.5]]),
};

function hexLin(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return [r * r, g * g, b * b];
}

function hexRaw(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  ];
}

const C_HI = hexLin('#f7e6c4');
const C_MID = hexLin('#e7bd64');
const C_DEEP = hexLin('#a56e36');
const C_BG = hexRaw('#0e0904');

function drawFallback2d(ctx: CanvasRenderingContext2D, width: number, height: number, dpr: number) {
  ctx.fillStyle = '#0e0904';
  ctx.fillRect(0, 0, width, height);

  const originX = width * 0.98;
  const originY = height * 0.46;
  const grad = ctx.createRadialGradient(originX, originY, 4, originX, originY, width * 0.55);
  grad.addColorStop(0, 'rgba(247, 230, 196, 0.42)');
  grad.addColorStop(0.25, 'rgba(231, 189, 100, 0.16)');
  grad.addColorStop(1, 'rgba(14, 9, 4, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const count = 90;
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1) - 0.5;
    const spread = t * 1.45;
    const endX = width * (0.16 + Math.abs(t) * 0.34);
    const endY = originY + Math.sin(spread) * height * 0.72;
    const ctrlX = width * 0.62;
    const ctrlY = originY + t * height * 0.14;
    const alpha = Math.max(0.08, 0.55 - Math.abs(t) * 0.72);
    ctx.strokeStyle = i % 4 === 0 ? `rgba(247, 230, 196, ${alpha})` : `rgba(231, 189, 100, ${alpha * 0.75})`;
    ctx.lineWidth = (i % 5 === 0 ? 1.8 : 1.0) * dpr;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
  }
  ctx.restore();
}

interface EnergyFibresCanvasProps {
  reducedMotion: boolean;
}

export function EnergyFibresCanvas({ reducedMotion }: EnergyFibresCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;

    const gl = cv.getContext('webgl2', {
      antialias: false,
      alpha: false,
      premultipliedAlpha: false,
    });

    if (!gl) {
      const ctx = cv.getContext('2d');
      const paint2d = () => {
        if (!ctx) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        cv.width = Math.round(window.innerWidth * dpr);
        cv.height = Math.round(window.innerHeight * dpr);
        drawFallback2d(ctx, cv.width, cv.height, dpr);
      };
      paint2d();
      window.addEventListener('resize', paint2d);
      return () => window.removeEventListener('resize', paint2d);
    }

    const hasFloat = gl.getExtension('EXT_color_buffer_float');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software|angle.*cpu/i.test(rendererName);
    const SEG = isSoftwareGl ? 48 : 64;
    const programs: WebGLProgram[] = [];
    const vaos: WebGLVertexArrayObject[] = [];
    const buffers: WebGLBuffer[] = [];
    const textures: WebGLTexture[] = [];
    const fbos: WebGLFramebuffer[] = [];

    const compileShader = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) throw new Error('Failed to create shader');
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw new Error(log || 'Shader compile error');
      }
      return s;
    };

    type ProgramWrap = {
      p: WebGLProgram;
      u: Record<string, WebGLUniformLocation | null>;
    };

    const createProgram = (vs: string, fs: string): ProgramWrap => {
      const p = gl.createProgram();
      if (!p) throw new Error('Failed to create program');
      const v = compileShader(gl.VERTEX_SHADER, vs);
      const f = compileShader(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(p, v);
      gl.attachShader(p, f);
      gl.bindAttribLocation(p, 0, 'aQ');
      gl.linkProgram(p);
      gl.deleteShader(v);
      gl.deleteShader(f);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(p);
        gl.deleteProgram(p);
        throw new Error(log || 'Program link error');
      }
      programs.push(p);
      const u: Record<string, WebGLUniformLocation | null> = {};
      const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i += 1) {
        const info = gl.getActiveUniform(p, i);
        if (info) {
          u[info.name] = gl.getUniformLocation(p, info.name);
        }
      }
      return { p, u };
    };

    const rndF = (seed: number) => {
      let a = seed;
      return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };

    const attachBuffer = (data: Float32Array, loc: number, size: number, div: number) => {
      const b = gl.createBuffer();
      if (!b) return;
      buffers.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      if (div) gl.vertexAttribDivisor(loc, div);
    };

    let pS: ProgramWrap;
    let pB: ProgramWrap;
    let pK: ProgramWrap;
    let pBl: ProgramWrap;
    let pC: ProgramWrap;
    let vaoK: { vao: WebGLVertexArrayObject; n: number };
    let vaoQ: WebGLVertexArrayObject;

    type StrandSet = {
      n: number;
      vao: WebGLVertexArrayObject;
      vaoB: WebGLVertexArrayObject | null;
      nb: number;
    };

    const makeSet = (
      n: number,
      seed: number,
      kfn: (r: () => number, rn: () => number) => number,
      nb: number,
    ): StrandSet => {
      const rnd = rndF(seed);
      const randn = () => {
        let u = 0;
        let v = 0;
        while (!u) u = rnd();
        while (!v) v = rnd();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v);
      };
      const s1 = new Float32Array(n * 4);
      const s2 = new Float32Array(n * 4);
      for (let i = 0; i < n; i += 1) {
        s1.set([kfn(rnd, randn), rnd(), rnd(), rnd()], i * 4);
        s2.set([rnd(), 0.8 + rnd() * 0.45, rnd(), rnd() * 6.2832], i * 4);
      }
      const base = new Float32Array((SEG + 1) * 4);
      for (let i = 0; i <= SEG; i += 1) {
        base.set([i / SEG, -1, i / SEG, 1], i * 4);
      }
      const vao = gl.createVertexArray()!;
      vaos.push(vao);
      gl.bindVertexArray(vao);
      attachBuffer(base, gl.getAttribLocation(pS.p, 'aB'), 2, 0);
      attachBuffer(s1, gl.getAttribLocation(pS.p, 'aS1'), 4, 1);
      attachBuffer(s2, gl.getAttribLocation(pS.p, 'aS2'), 4, 1);

      let vaoB: WebGLVertexArrayObject | null = null;
      if (nb > 0) {
        const b1 = new Float32Array(nb * 4);
        const b2 = new Float32Array(nb * 4);
        const bd = new Float32Array(nb * 2);
        for (let i = 0; i < nb; i += 1) {
          const k = Math.floor(rnd() * n);
          b1.set(s1.subarray(k * 4, k * 4 + 4), i * 4);
          b2.set(s2.subarray(k * 4, k * 4 + 4), i * 4);
          bd.set([0.15 + 0.85 * Math.pow(rnd(), 0.6), rnd()], i * 2);
        }
        vaoB = gl.createVertexArray()!;
        vaos.push(vaoB);
        gl.bindVertexArray(vaoB);
        attachBuffer(b1, gl.getAttribLocation(pB.p, 'aS1'), 4, 1);
        attachBuffer(b2, gl.getAttribLocation(pB.p, 'aS2'), 4, 1);
        attachBuffer(bd, gl.getAttribLocation(pB.p, 'aBd'), 2, 1);
      }
      gl.bindVertexArray(null);
      return { n, vao, vaoB, nb };
    };

    let FAN_A: StrandSet;
    let FAN_B: StrandSet;
    let HYP: StrandSet;
    let IRIS: StrandSet;

    try {
      pS = createProgram(VS_STRAND, FS_STRAND);
      pB = createProgram(VS_BEAD, FS_BEAD);
      pK = createProgram(VS_BOKEH, FS_BOKEH);
      pBl = createProgram(VS_Q, FS_BLUR);
      pC = createProgram(VS_Q, FS_COMP);

      const heroK = (r: () => number, rn: () => number) => {
        const sg = r() < 0.5 ? -1 : 1;
        let a = Math.pow(r(), 0.55);
        if (r() < 0.55) a = Math.round(a * 7) / 7 + rn() * 0.03;
        return clamp(sg * (0.04 + 0.7 * a), -0.8, 0.8);
      };

      FAN_A = makeSet(300, 11, heroK, 700);
      FAN_B = makeSet(
        460,
        23,
        (r) => (r() < 0.5 ? -1 : 1) * (0.03 + 0.72 * Math.pow(r(), 0.85)),
        260,
      );
      HYP = makeSet(250, 37, (r) => r(), 0);
      IRIS = makeSet(720, 51, (_, rn) => rn() * 0.5, 0);

      const NK = 30;
      const kp = new Float32Array(NK * 4);
      const rnd = rndF(77);
      for (let i = 0; i < NK; i += 1) {
        kp.set([rnd(), rnd(), rnd(), rnd()], i * 4);
      }
      const vk = gl.createVertexArray()!;
      vaos.push(vk);
      gl.bindVertexArray(vk);
      attachBuffer(kp, gl.getAttribLocation(pK.p, 'aP'), 4, 1);
      vaoK = { vao: vk, n: NK };

      vaoQ = gl.createVertexArray()!;
      vaos.push(vaoQ);
      gl.bindVertexArray(vaoQ);
      attachBuffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 0, 2, 0);
      gl.bindVertexArray(null);
    } catch {
      return undefined;
    }

    type Fbo = { f: WebGLFramebuffer; t: WebGLTexture; w: number; h: number };
    const mkFbo = (w: number, h: number): Fbo => {
      const safeW = Math.max(1, w);
      const safeH = Math.max(1, h);
      const t = gl.createTexture()!;
      textures.push(t);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        hasFloat ? gl.RGBA16F : gl.RGBA8,
        safeW,
        safeH,
        0,
        gl.RGBA,
        hasFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
        null,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer()!;
      fbos.push(f);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { f, t, w: safeW, h: safeH };
    };

    let DPR = 1;
    let W = 1;
    let H = 1;
    let HW = HH;
    let ptrX = 0;
    let ptrY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let fS: Fbo;
    let fA: Fbo;
    let fB: Fbo;
    let fC: Fbo;
    let fD: Fbo;

    const clearFbos = () => {
      while (fbos.length > 0) {
        const f = fbos.pop();
        if (f) gl.deleteFramebuffer(f);
      }
      while (textures.length > 0) {
        const t = textures.pop();
        if (t) gl.deleteTexture(t);
      }
    };

    const resize = () => {
      DPR = isSoftwareGl ? 0.75 : Math.min(window.devicePixelRatio || 1, 1.35);
      W = Math.max(1, Math.round(window.innerWidth * DPR));
      H = Math.max(1, Math.round(window.innerHeight * DPR));
      cv.width = W;
      cv.height = H;
      HW = (HH * window.innerWidth) / Math.max(1, window.innerHeight);
      clearFbos();
      fS = mkFbo(W, H);
      fA = mkFbo(W >> 2, H >> 2);
      fB = mkFbo(W >> 2, H >> 2);
      fC = mkFbo(W >> 3, H >> 3);
      fD = mkFbo(W >> 3, H >> 3);
    };

    const wx = (sx: number) => (sx - 0.5) * 2 * HW;
    const wy = (sy: number) => (0.5 - sy) * 2 * HH;
    const isPortrait = () => window.innerWidth / Math.max(1, window.innerHeight) < 1 || window.innerWidth <= 820;

    const fanM = (ox: number, oy: number, ang: number, yaw: number, z: number) =>
      Mat4.chain(
        Mat4.tr(wx(ox), wy(oy), z),
        [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
        Mat4.rz(ang),
        Mat4.ry(yaw),
      );

    type DrawObj = {
      set: StrandSet;
      mode: number;
      M: number[];
      p0: [number, number, number, number];
      p1: [number, number, number, number];
      p2: [number, number, number, number];
      rev: number;
      revFrom?: number;
      fill: number;
      alpha: number;
      focus?: number;
      cut: [number, number, number, number];
      width: number;
      beads: number;
    };

    const computeScrollTarget = () => {
      const epochEl = document.getElementById('cara-kerja');
      const dashEl = document.getElementById('dasbor-protokol');
      const footerEl = document.getElementById('footer-penutup');

      const vh = Math.max(1, window.innerHeight);
      const y = window.scrollY;
      const eTop = epochEl ? epochEl.offsetTop - vh * 0.45 : vh * 0.85;
      const dTop = dashEl ? dashEl.offsetTop - vh * 0.35 : vh * 2.1;
      const dFadeEnd = dTop + vh * 0.45;
      const fTop = footerEl
        ? footerEl.offsetTop
        : Math.max(dFadeEnd + vh * 1.6, document.documentElement.scrollHeight - vh);
      const fStart = Math.max(dFadeEnd + vh * 0.25, fTop - vh * 0.72);
      const fPeak = Math.max(fStart + 140, fTop - vh * 0.08);

      if (y <= 0) {
        return { story: 0, tau: 3.2, masterAlpha: 1.0, footerMode: false };
      }
      if (y < eTop) {
        const p = clamp(y / Math.max(1, eTop));
        return { story: lerp(0, 4.2, p), tau: lerp(3.2, 8.8, p), masterAlpha: 1.0, footerMode: false };
      }
      if (y < dTop) {
        const p = clamp((y - eTop) / Math.max(1, dTop - eTop));
        return { story: lerp(4.2, 11.4, p), tau: lerp(8.8, 17.4, p), masterAlpha: 1.0, footerMode: false };
      }
      if (y < dFadeEnd) {
        const pFade = clamp((y - dTop) / Math.max(1, dFadeEnd - dTop));
        return {
          story: lerp(11.4, 12.2, pFade),
          tau: lerp(17.4, 18.4, pFade),
          masterAlpha: lerp(1.0, 0.0, eo(pFade)),
          footerMode: false,
        };
      }
      if (y < fStart) {
        return { story: 12.2, tau: 18.4, masterAlpha: 0.0, footerMode: false };
      }
      const pFoot = clamp((y - fStart) / Math.max(1, fPeak - fStart));
      const footAlpha = (isPortrait() ? 0.64 : 0.88) * eo(pFoot);
      return {
        story: lerp(0.8, 0.0, pFoot),
        tau: lerp(4.6, 3.25, eo(pFoot)),
        masterAlpha: footAlpha,
        footerMode: true,
      };
    };

    const buildScene = (tau: number, introT: number, px = 0, py = 0, footerMode = false) => {
      const P = isPortrait();
      const out: DrawObj[] = [];
      const grow = reducedMotion ? 1 : TR.aGrow(introT);
      const fill = reducedMotion ? 1 : lerp(0.3, 1, eo(clamp((introT - 0.3) / 1.7)));
      const settle = reducedMotion ? 1 : seg(introT, 1.9, 3.0);
      let glow: [number, number, number, number] = [0, 0, 0, 0.02];
      let glow2: [number, number, number, number] = [0, 0, 0, 0.02];

      if (footerMode) {
        const cutX = 0.50 + px * 0.015;
        const oy = (P ? 0.25 : 0.50) + py * 0.02;
        out.push({
          set: FAN_A,
          mode: 0,
          M: fanM(1.0, oy, py * 0.025, 0.1 + px * 0.045, TR.aDolly(tau) * 0.35),
          p0: [2.05 * HW * (P ? 1.42 : 1), P ? 1.75 : 1.9, 0.12, 0.45],
          p1: [0.3, 0.016, 0, 1],
          p2: [0, 0.35, 0, 0],
          rev: 1,
          fill: 0.92,
          alpha: 0.92,
          focus: CAMZ - 0.6,
          cut: [cutX, 1, 0.24, 0.52],
          width: 2.0,
          beads: 0.55,
        });
        return {
          objs: out,
          glow,
          glow2,
          bokeh: 0.65,
        };
      }

      if (tau < 11.6) {
        const beyond = tau <= 3.2 ? lerp(1, 0.3, settle) : TR.aBeyond(tau);
        const sh = TR.aShift(tau);
        const cutX = (tau <= 3.2 ? 0.47 : TR.aCut(tau)) + sh;
        const oy =
          (P ? 0.31 : 0.55) +
          0.25 * seg(tau, 3.4, 4.4) * (1 - seg(tau, 7.0, 8.4)) +
          py * 0.025;
        out.push({
          set: FAN_A,
          mode: 0,
          M: fanM(1.0 + sh, oy, py * 0.03, TR.aYaw(tau) + px * 0.055, TR.aDolly(tau)),
          p0: [
            2.1 * HW * (P ? 1.5 : 1),
            (P ? 2.0 : 2.05) * lerp(1, 0.38, seg(tau, 7.0, 8.4)),
            0.35 * seg(tau, 3.4, 4.4) * (1 - seg(tau, 7.0, 8.4)),
            0.45,
          ],
          p1: [
            0.3,
            0.012 + 0.22 * seg(tau, 3.4, 4.4) - 0.17 * seg(tau, 7.0, 8.4),
            0,
            1,
          ],
          p2: [0, 2.2 * seg(tau, 3.4, 4.4) - 1.6 * seg(tau, 7.0, 8.4), 0, 0],
          rev: grow,
          fill: fill * lerp(1, 0.3, seg(tau, 7.0, 8.0)),
          alpha:
            TR.aAlpha(tau) *
            lerp(1, 0.8, seg(tau, 3.4, 4.2)) *
            lerp(1, 0.75, seg(tau, 7.0, 8.0)),
          focus: CAMZ - TR.aDolly(tau) * 0.9,
          cut: [
            cutX,
            1,
            beyond,
            tau > 3.2 ? seg(tau, 3.2, 3.4) * (1 - seg(tau, 7.2, 8.2)) : settle * 0.6,
          ],
          width: 2.1,
          beads: tau > 3.2 ? 0.9 : settle * 0.6,
        });
      }

      if (tau > 4.1 && tau < 11.7) {
        const L = TR.bLen(tau) * HW * (P ? 1.5 : 1);
        const nx = TR.nX(tau);
        const ny = P ? lerp(0.42, TR.nY(tau), seg(tau, 8.2, 9.2)) : TR.nY(tau);
        const ox = Math.max(1.06, nx + 0.03);
        const stemW = (ox - nx) * 2 * HW;
        const Lt = L + stemW;
        const st = stemW / Lt;
        const storyReadDim = lerp(1, 0.72, seg(tau, 7.6, 9.0) * (1 - seg(tau, 10.0, 11.2)));
        out.push({
          set: FAN_B,
          mode: 0,
          M: fanM(ox, ny, 0, 0.15 * seg(tau, 5.2, 7.0), 0),
          p0: [Lt, TR.bSpr(tau) * (P ? 0.85 : 1), TR.bDroop(tau), 0.55],
          p1: [0.3, 0.03, st, 1],
          p2: [L / Lt, 0, 0.85 * seg(tau, 7.2, 8.2), 0],
          rev: st * TR.bTip(tau) + (1 - st) * TR.bRev(tau),
          fill: lerp(0.55, 0.9, seg(tau, 7.0, 8.2)),
          alpha: TR.bAlpha(tau) * lerp(0.75, 0.8, seg(tau, 7.0, 8.0)) * storyReadDim,
          cut:
            tau > 8.45
              ? [
                  TR.w2X(tau),
                  1,
                  1 - seg(tau, 8.5, 9.05),
                  seg(tau, 8.55, 9.0) * (1 - seg(tau, 10.4, 11.2)),
                ]
              : [-1, 1, 1, 0],
          width: lerp(2.8, 1.9, seg(tau, 7.0, 8.2)),
          beads: tau > 8.45 ? 0.9 : 0.6,
          focus: CAMZ + 2.8 * (1 - seg(tau, 7.0, 8.0)),
        });
        glow = [
          (nx + 0.06) * W,
          ny * H,
          0.5 * seg(TR.bTip(tau), 0.85, 1) * TR.bAlpha(tau) * storyReadDim,
          0.012,
        ];
      }

      if (tau >= 9.0 && tau < 18.6) {
        const X =
          2 *
          HW *
          (tau > 13.4 ? lerp(0.62, 0.56, seg(tau, 13.4, 14.0)) : 0.62) *
          (P ? 1.3 : 1);
        const roll = TR.cRoll(tau);
        const off = TR.cOff(tau) * X;
        const axs = TR.cAx(tau);
        const ays = P && tau > 12 ? 0.44 : TR.cAy(tau);
        const ax = wx(axs);
        const ay = wy(ays);
        const sq = TR.cSq(tau);
        const horn = TR.cHorn(tau);
        const stem = 0.12;
        let Mx = Mat4.chain(
          Mat4.tr(ax, ay, 0),
          Mat4.rz(roll),
          Mat4.tr(-off, 0, 0),
          Mat4.ry(TR.cYaw(tau)),
        );
        if (sq > 0) {
          const s = TR.cSqS(tau) * (P ? 0.75 : 1);
          Mx = Mat4.chain(
            Mat4.tr(lerp(ax, 0, sq) + TR.cSqX(tau), lerp(ay, 0, sq) + TR.cSqY(tau), TR.cSqZ(tau)),
            Mat4.rz(lerp(roll, -0.25 - Math.PI, sq)),
            Mat4.rx(TR.cSqRx(tau)),
            Mat4.sc(lerp(1, s, sq)),
          );
        }
        const Reff = lerp(TR.cR(tau), TR.cRb(tau), horn);
        out.push({
          set: HYP,
          mode: 1,
          M: Mx,
          p0: [
            X * (sq > 0 ? lerp(1, 1 / Math.max(TR.cSqS(tau), 1), sq) : 1),
            TR.cR(tau) * (P ? 0.75 : 1),
            TR.cD(tau),
            0.3 * horn,
          ],
          p1: [sq, lerp(0.045, 0.05, sq), 0, 1],
          p2: [horn, stem, TR.cRb(tau) * (P ? 0.75 : 1), 0.06],
          rev: TR.cRev(tau),
          revFrom: 1,
          fill: 1,
          alpha:
            TR.cAlpha(tau) *
            (Reff < 0.5
              ? lerp(0.25, 0.85, clamp(Reff / 0.45))
              : lerp(0.85, 0.45, clamp((Reff - 0.5) / 0.8))) *
            lerp(lerp(0.42, 1, horn), 0.3, sq),
          cut: [-1, 1, 1, 0],
          width: TR.cW(tau) * lerp(lerp(3.8, 0.8, horn), 1.9, sq),
          beads: 0,
          focus: CAMZ + 9 * seg(tau, 12.7, 13.2) * (1 - seg(tau, 13.5, 13.9)),
        });
        if (tau < 12) {
          const nxs = axs - (stem * 2 * X) / (2 * HW);
          glow2 = [
            nxs * W,
            ays * H,
            0.5 * seg(TR.cRev(tau), 0.08, 0.16) * (1 - seg(tau, 10.6, 11.6)),
            0.012,
          ];
        }
      }

      if (tau >= 18.5) {
        const r1 = TR.dR1(tau) * (P ? 0.62 : 1);
        out.push({
          set: IRIS,
          mode: 2,
          M: Mat4.chain(
            Mat4.tr(0, wy(P ? lerp(0.5, 0.24, seg(tau, 19.2, 20.2)) : TR.dY(tau)), 0),
            Mat4.rx(TR.dTilt(tau)),
          ),
          p0: [TR.dR0(tau) * (P ? 0.62 : 1), r1, 0.25, 0.4],
          p1: [0, 0, 0, 0],
          p2: [0, 0, 0, 0],
          rev: 1,
          fill: lerp(0.45, 1, seg(tau, 19.2, 20.2)),
          alpha: TR.dAlpha(tau),
          cut: [-1, 1, 1, 0],
          width: 1.6,
          beads: 0,
        });
      }

      return {
        objs: out,
        glow,
        glow2,
        bokeh: (reducedMotion ? 0.9 : seg(introT, 0.9, 1.8)) * (1 - seg(tau, 3.3, 4.6)),
      };
    };

    let VP: number[] = Mat4.persp(FOV, 1, 0.05, 60);
    let gTime = 0;

    const setCommon = (prog: ProgramWrap, o: DrawObj) => {
      gl.uniformMatrix4fv(prog.u.uVP, false, VP);
      gl.uniformMatrix4fv(prog.u.uM, false, o.M);
      gl.uniform1i(prog.u.uMode, o.mode);
      gl.uniform4fv(prog.u.uP0, o.p0);
      gl.uniform4fv(prog.u.uP1, o.p1);
      gl.uniform4fv(prog.u.uP2, o.p2);
      gl.uniform1f(prog.u.uRev, o.rev);
      gl.uniform1f(prog.u.uTime, gTime);
      gl.uniform2f(prog.u.uRes, W, H);
      gl.uniform1f(prog.u.uDpr, DPR);
      gl.uniform4fv(prog.u.uCut, o.cut);
    };

    const drawObj = (o: DrawObj) => {
      if (o.alpha <= 0.003) return;
      gl.useProgram(pS.p);
      setCommon(pS, o);
      gl.uniform1f(pS.u.uRevFrom, o.revFrom ?? 0);
      gl.uniform1f(pS.u.uFill, o.fill);
      gl.uniform1f(pS.u.uAlpha, o.alpha);
      gl.uniform1f(pS.u.uWidth, o.width);
      gl.uniform1f(pS.u.uFocus, o.focus ?? CAMZ);
      gl.uniform1f(pS.u.uDof, o.mode === 1 ? 1.2 : 2.2);
      gl.uniform3fv(pS.u.uHi, C_HI);
      gl.uniform3fv(pS.u.uMid, C_MID);
      gl.uniform3fv(pS.u.uDeep, C_DEEP);
      gl.bindVertexArray(o.set.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, o.set.n);
      if (o.beads > 0.01 && o.set.vaoB) {
        gl.useProgram(pB.p);
        setCommon(pB, o);
        gl.uniform1f(pB.u.uAlpha, o.beads * o.alpha);
        gl.uniform3fv(pB.u.uHi, C_HI);
        gl.bindVertexArray(o.set.vaoB);
        gl.drawArraysInstanced(gl.POINTS, 0, 1, o.set.nb);
      }
    };

    const blur = (src: Fbo, dst: Fbo, dx: number, dy: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.useProgram(pBl.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.t);
      gl.uniform1i(pBl.u.uT, 0);
      gl.uniform2f(pBl.u.uD, dx / src.w, dy / src.h);
      gl.bindVertexArray(vaoQ);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const renderFrame = (
      timeSec: number,
      tau: number,
      story: number,
      masterAlpha: number,
      introT: number,
      px = 0,
      py = 0,
      footerMode = false,
    ) => {
      if (masterAlpha <= 0.042) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, W, H);
        gl.clearColor(C_BG[0], C_BG[1], C_BG[2], 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }
      gTime = timeSec;
      const st = buildScene(tau, introT, px, py, footerMode);
      VP = Mat4.mul(Mat4.persp(FOV, W / Math.max(1, H), 0.05, 60), Mat4.tr(0, 0, -CAMZ));

      gl.bindFramebuffer(gl.FRAMEBUFFER, fS.f);
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);

      for (const obj of st.objs) {
        drawObj(obj);
      }
      if (st.bokeh > 0.01) {
        gl.useProgram(pK.p);
        gl.uniform2f(pK.u.uRes, W, H);
        gl.uniform1f(pK.u.uTime, timeSec);
        gl.uniform1f(pK.u.uAlpha, st.bokeh);
        gl.uniform1f(pK.u.uDpr, DPR);
        gl.uniform1f(pK.u.uShift, story);
        gl.uniform3fv(pK.u.uMid, C_MID);
        gl.bindVertexArray(vaoK.vao);
        gl.drawArraysInstanced(gl.POINTS, 0, 1, vaoK.n);
      }
      gl.disable(gl.BLEND);

      blur(fS, fA, 1, 0);
      blur(fA, fB, 0, 1);
      blur(fB, fA, 2, 0);
      blur(fA, fB, 0, 2);
      blur(fB, fC, 1, 0);
      blur(fC, fD, 0, 1);
      blur(fD, fC, 2, 0);
      blur(fC, fD, 0, 2);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.useProgram(pC.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fS.t);
      gl.uniform1i(pC.u.uS, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, fB.t);
      gl.uniform1i(pC.u.uB1, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, fD.t);
      gl.uniform1i(pC.u.uB2, 2);
      gl.uniform3fv(pC.u.uBg, C_BG);
      gl.uniform3fv(pC.u.uHi, C_HI);
      gl.uniform4f(pC.u.uGlow, ...st.glow);
      gl.uniform4f(pC.u.uGlow2, ...st.glow2);
      gl.uniform2f(pC.u.uRes, W, H);
      gl.uniform1f(pC.u.uMasterAlpha, masterAlpha);
      gl.bindVertexArray(vaoQ);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    resize();

    let rafId = 0;
    let t0: number | null = null;
    let last: number | null = null;
    const initialTarget = computeScrollTarget();
    let smoothTau = initialTarget.tau;
    let smoothStory = initialTarget.story;
    let smoothAlpha = initialTarget.masterAlpha;
    let activeFooterMode = initialTarget.footerMode;

    const paintStatic = () => {
      const target = computeScrollTarget();
      renderFrame(1.4, target.tau, target.story, target.masterAlpha, 9, 0, 0, target.footerMode);
    };

    if (reducedMotion) {
      paintStatic();
      const onScrollOrResize = () => {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          paintStatic();
        });
      };
      const onResize = () => {
        resize();
        paintStatic();
      };
      window.addEventListener('scroll', onScrollOrResize, { passive: true });
      window.addEventListener('resize', onResize);
      return () => {
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('scroll', onScrollOrResize);
        window.removeEventListener('resize', onResize);
        clearFbos();
        vaos.forEach((v) => gl.deleteVertexArray(v));
        buffers.forEach((b) => gl.deleteBuffer(b));
        programs.forEach((p) => gl.deleteProgram(p));
      };
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!finePointer || reducedMotion) return;
      ptrX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      ptrY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const tick = (now: number) => {
      if (t0 === null) t0 = now;
      if (document.hidden) {
        last = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = last === null ? 16.7 : Math.min(64, now - last);
      last = now;
      const target = computeScrollTarget();
      const k = 1 - Math.exp(-dt / 150);
      if (target.footerMode !== activeFooterMode && smoothAlpha <= 0.05) {
        activeFooterMode = target.footerMode;
        smoothTau = target.tau;
        smoothStory = target.story;
      } else if (target.footerMode === activeFooterMode) {
        smoothTau = lerp(smoothTau, target.tau, k);
        smoothStory = lerp(smoothStory, target.story, k);
      } else {
        // Fade out first before switching shader geometry between main stage and footer reprise
        smoothAlpha = lerp(smoothAlpha, 0, k * 1.4);
      }
      if (target.footerMode === activeFooterMode) {
        smoothAlpha = lerp(smoothAlpha, target.masterAlpha, k);
      }
      smoothPtrX = lerp(smoothPtrX, ptrX, k * 0.55);
      smoothPtrY = lerp(smoothPtrY, ptrY, k * 0.55);
      const introT = (now - t0) / 1000;
      renderFrame(
        now / 1000,
        smoothTau,
        smoothStory,
        smoothAlpha,
        introT,
        smoothPtrX,
        smoothPtrY,
        activeFooterMode,
      );
      rafId = requestAnimationFrame(tick);
    };

    const onResize = () => resize();
    window.addEventListener('resize', onResize);
    if (finePointer) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      clearFbos();
      vaos.forEach((v) => gl.deleteVertexArray(v));
      buffers.forEach((b) => gl.deleteBuffer(b));
      programs.forEach((p) => gl.deleteProgram(p));
    };
  }, [reducedMotion]);

  return (
    <div className="ef-stage" aria-hidden="true">
      <canvas ref={canvasRef} className="ef-canvas" />
    </div>
  );
}
