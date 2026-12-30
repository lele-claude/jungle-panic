/** The look of the jungle: soft wrapped sun, coloured shade, light through leaves, layered fog. */
import * as THREE from 'three';
import { LAYERS } from '../../shared/kit.js';

export const U = {
  tPaint: { value: null }, tShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowPx: { value: 1 / 2048 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() }, uFogR: { value: new THREE.Vector2(20, 100) }, uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uTime: { value: 0 }, uFade: { value: 1 }, uIndoor: { value: 0 }, uWaterY: { value: -99 }, uUnder: { value: 0 },
};
const LEAF = LAYERS.indexOf('leaf').toFixed(1), FUR = LAYERS.indexOf('fur').toFixed(1);
export const FOG = /* glsl */ `
uniform vec3 uFog, uFogSun, uSun; uniform vec2 uFogR; uniform float uFade, uUnder;
vec3 fogged(vec3 c, vec3 p, vec3 cam) { vec3 d = p - cam; float l = length(d); float f = smoothstep(uFogR.x * 0.35, uFogR.y, l); f = 1.0 - pow(1.0 - f, 1.35); f = max(f, smoothstep(0.5, 9.0, l) * uUnder * 0.9); float s = pow(max(dot(d / max(l, 0.01), uSun), 0.0), 6.0); vec3 fc = mix(uFog, uFogSun, s * 0.7); fc = mix(fc, vec3(0.03, 0.28, 0.3), uUnder * 0.8); return mix(c, fc, min(f, 0.96)) * uFade; }
vec3 tone(vec3 c) { c *= 1.02; vec3 x = max(vec3(0.0), c); x = x * (1.0 + x * 0.12) / (1.0 + x * 0.62); return mix(vec3(dot(x, vec3(0.3, 0.55, 0.15))), x, 1.16); }`;
const vert = /* glsl */ `
attribute vec3 color; attribute vec4 data;
#ifndef DYN
attribute vec4 lit;
#endif
uniform float uTime; uniform vec4 uTint;
varying vec3 vP, vN, vC; varying vec2 vUv; flat varying float vL; varying vec3 vE; varying vec4 vLit;
void main() {
  vec3 p = position; vec3 n = normal;
  #ifdef USE_INSTANCING
  mat4 M = modelMatrix * instanceMatrix; 
  #else
  mat4 M = modelMatrix;
  #endif
  vec4 w = M * vec4(p, 1.0); float s = data.y * 2.0;
  if (s > 0.001) { float t = uTime * 1.15 + w.x * 0.32 + w.z * 0.27; float g = 0.6 + 0.4 * sin(uTime * 0.31 + w.x * 0.05); w.x += s * g * (sin(t) * 0.13 + sin(t * 2.7 + w.y) * 0.05); w.z += s * g * (cos(t * 0.87) * 0.1 + sin(t * 3.1 + w.x) * 0.04); w.y -= s * g * abs(sin(t)) * 0.045; }
  vP = w.xyz; vN = normalize(mat3(M) * n); vUv = uv; vC = color * uTint.rgb; vL = data.x * 255.0; vE = vec3(data.z * 8.0 * uTint.a, data.w, data.y);
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
  #endif
  #ifdef DYN
  vLit = vec4(0.0);
  #else
  vLit = lit;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const frag = /* glsl */ `
precision highp float; precision highp sampler2DArray;
varying vec3 vP, vN, vC; varying vec2 vUv; flat varying float vL; varying vec3 vE; varying vec4 vLit;
uniform sampler2DArray tPaint; uniform sampler2D tShadow; uniform mat4 uShadowM; uniform float uShadowPx, uTime, uIndoor, uWaterY; uniform vec3 uSunC, uSky, uGround; uniform vec4 uAmbient; uniform vec4 uGlowC;
${FOG}
float shade(vec3 P, vec3 N) {
  vec4 q = uShadowM * vec4(P + N * 0.06 + uSun * 0.05, 1.0); vec3 s = q.xyz * 0.5 + 0.5; if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) return 1.0; float r = 0.0;
  #ifdef LITE
  vec2 g = s.xy / uShadowPx - 0.5, f = fract(g), b = (floor(g) + 0.5) * uShadowPx; float z = s.z - 0.0009; vec4 k = vec4(step(z, texture2D(tShadow, b).r), step(z, texture2D(tShadow, b + vec2(uShadowPx, 0.0)).r), step(z, texture2D(tShadow, b + vec2(0.0, uShadowPx)).r), step(z, texture2D(tShadow, b + vec2(uShadowPx)).r)); vec2 m = mix(k.xz, k.yw, f.x); return smoothstep(0.1, 0.9, mix(m.x, m.y, f.y)) + r;
  #else
  float a = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) * 1.57; mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)); for (int i = 0; i < 5; i++) { vec2 o = i == 0 ? vec2(0.0) : vec2(i < 3 ? 1.0 : -1.0, (i & 1) == 1 ? 1.0 : -1.0); r += step(s.z - 0.0007, texture2D(tShadow, s.xy + m * o * uShadowPx * 1.7).r); } return r * 0.2;
  #endif
}
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP); if (!gl_FrontFacing) N = -N;
  vec4 t = texture(tPaint, vec3(vUv, vL)); vec3 alb = vC * (t.rgb * 2.0); alb = max(alb, 0.0);
  #ifdef DYN
  vec4 L = uAmbient;
  #else
  vec4 L = vec4(vLit.rgb * 3.0, vLit.a);
  #endif
  float nl = dot(N, uSun), sh = uIndoor > 0.5 ? 0.0 : shade(vP, N); float w = clamp(nl * 0.72 + 0.28, 0.0, 1.0); w = mix(w, smoothstep(0.1, 0.75, w), 0.45);
  float leaf = step(abs(vL - ${LEAF}), 0.5);
  vec3 sun = uSunC * sh * w; vec3 through = uSunC * sh * leaf * max(-nl, 0.0) * vec3(0.95, 1.05, 0.35) * 0.75; 
  float up = N.y * 0.5 + 0.5; vec3 sky = mix(uGround, uSky, up) * L.a;
  vec3 c = alb * (sun + through + sky + L.rgb * (0.75 + 0.25 * up));
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0); c += alb * uSky * rim * L.a * 0.55 * (1.0 + step(abs(vL - ${FUR}), 0.5) * 1.6);
  #ifndef LITE
  vec3 H = normalize(uSun + V); float g = vE.y; c += uSunC * sh * pow(max(dot(N, H), 0.0), mix(8.0, 90.0, g)) * g * 0.7 * t.a; c += (L.rgb + uSky * L.a * 0.4) * rim * g * 1.3;
  if (vP.y < uWaterY + 0.02) { vec2 q = vP.xz * 1.7; float k = sin(q.x + uTime + sin(q.y * 1.3 + uTime * 0.7)) + sin(q.y * 1.1 - uTime * 0.8 + sin(q.x * 1.7)); c += alb * pow(max(0.0, 1.0 - abs(k) * 0.7), 5.0) * (sh * uSunC * 0.35 + L.rgb * 0.5); }
  #endif
  c += vC * vE.x * (0.8 + 0.2 * sin(uTime * 1.3 + vP.x * 0.7)) + uGlowC.rgb * uGlowC.a * (rim * 1.4 + 0.12);
  gl_FragColor = vec4(tone(fogged(c, vP, cameraPosition)), 1.0);
  #include <colorspace_fragment>
}`;
const made = [];
export function paintMaterial({ dyn = false, tint, side = THREE.DoubleSide } = {}) { const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, side, defines: dyn ? { DYN: 1 } : {}, uniforms: { ...U, uTint: { value: tint || new THREE.Vector4(1, 1, 1, 1) }, uAmbient: { value: new THREE.Vector4(0, 0, 0, 1) }, uGlowC: { value: new THREE.Vector4(0, 0, 0, 0) } } }); made.push(m); if (paintMaterial.lite) m.defines.LITE = 1; return m; }
export function setLite(on) { paintMaterial.lite = on; for (const m of made) { if (on) m.defines.LITE = 1; else delete m.defines.LITE; m.needsUpdate = true; } }
export const depthMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ vec4 p = vec4(position,1.0);\n#ifdef USE_INSTANCING\n p = instanceMatrix*p;\n#endif\n gl_Position=projectionMatrix*modelViewMatrix*p; }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.0); }' });

const N2 = /* glsl */ `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); } float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }`;
export const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position=p.xyww; }', fragmentShader: `precision highp float; varying vec3 d; uniform vec3 uTop,uMid,uLow; uniform float uTime,uIndoor; ${FOG} ${N2} void main(){ vec3 v=normalize(d); float h=v.y; vec3 c=mix(uLow,uMid,smoothstep(-0.05,0.22,h)); c=mix(c,uTop,smoothstep(0.12,0.75,h)); if(uIndoor<0.5){ vec2 q=v.xz/(h+0.22)*1.7+uTime*0.006; float n=n2(q)*0.5+n2(q*2.1+4.0)*0.3+n2(q*4.3)*0.2; float k=smoothstep(0.5,0.62,n)*smoothstep(0.02,0.25,h); c=mix(c,mix(vec3(1.0),uLow,0.25)*1.05,k*0.75); float s=max(dot(v,uSun),0.0); c+=uFogSun*(pow(s,14.0)*0.45+smoothstep(0.9972,0.9985,s)*3.0);} c = mix(c, vec3(0.03,0.28,0.3), uUnder); gl_FragColor=vec4(tone(c*uFade),1.0);\n#include <colorspace_fragment>\n}` });
export const waterMat = (w) => new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { ...U, uA: { value: new THREE.Color(w.a) }, uB: { value: new THREE.Color(w.b) }, uFlow: { value: new THREE.Vector2(...w.flow) }, uG: { value: w.glow || 0 }, uM: { value: w.murky || 0 } }, vertexShader: 'attribute float depth; varying vec3 vP; varying float vD; uniform float uTime; void main(){ vec3 p=position; p.y+=sin(p.x*0.9+uTime*1.1)*0.025+sin(p.z*1.2-uTime*1.4)*0.02; vP=p; vD=depth; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }',
  fragmentShader: `precision highp float; varying vec3 vP; varying float vD; uniform float uTime,uG,uM,uIndoor; uniform vec3 uA,uB,uSky,uMid,uTop; uniform vec2 uFlow; ${FOG} ${N2} void main(){ vec2 f=vP.xz-uFlow*uTime; float a=n2(f*1.1+uTime*0.15), b=n2(f*2.3-uTime*0.2+a*1.5); vec3 N=normalize(vec3((a-b)*0.35,1.0,(b-0.5)*0.35)); vec3 V=normalize(cameraPosition-vP); float fr=pow(1.0-abs(dot(N,V)),3.0); float dp=smoothstep(0.0,1.6,vD); vec3 c=mix(uA,uB,dp*0.8); c=mix(c,mix(uMid,uTop,0.5),fr*0.65*(1.0-uIndoor)); float line=smoothstep(0.05,0.0,abs(b-0.5)-0.02)*smoothstep(0.45,0.7,a); float shore=smoothstep(0.42+0.16*sin(uTime*0.9+a*5.0),0.1,vD); float foam=max(line*0.4*(1.0-uM*0.6),shore*0.85*(1.0-uM*0.5)); c=mix(c,vec3(0.95,1.0,0.96)*mix(1.0,0.65,uIndoor),foam); vec3 R=reflect(-V,N); if(uIndoor<0.5) c+=vec3(1.0,0.95,0.8)*pow(max(dot(R,uSun),0.0),160.0)*1.6; c+=uA*uG*(0.35+0.65*smoothstep(0.35,0.75,b)); float al=mix(0.55,0.93,max(dp,max(fr,uM*0.75))); gl_FragColor=vec4(tone(fogged(c,vP,cameraPosition)),max(al,foam));\n#include <colorspace_fragment>\n}` });
export const fallMat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec2 q; varying vec3 vP; uniform float uTime; void main(){ q=uv; vec3 p=position; p.z+=sin(uTime*3.0+uv.y*9.0+uv.x*7.0)*0.05; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }', fragmentShader: `precision highp float; varying vec2 q; varying vec3 vP; uniform float uTime; ${FOG} ${N2} void main(){ float a=n2(vec2(q.x*9.0,q.y*1.6+uTime*1.9)), b=n2(vec2(q.x*24.0,q.y*3.2+uTime*3.1)); float k=a*0.6+b*0.4; vec3 c=mix(vec3(0.20,0.68,0.72),vec3(0.93,1.0,0.98),smoothstep(0.35,0.68,k)+smoothstep(0.2,0.0,q.y/6.0)*0.6); float e=smoothstep(0.0,0.09,q.x+(b-0.5)*0.08)*smoothstep(0.0,0.09,1.0-q.x+(a-0.5)*0.08); gl_FragColor=vec4(tone(fogged(c,vP,cameraPosition)),e*(0.72+0.28*k));\n#include <colorspace_fragment>\n}` });
/** Camera-facing glows: fruit, lanterns, flames, fireflies, mist. aP = position+size, aC = colour+kind */
export const glowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'attribute vec4 aP; attribute vec4 aC; varying vec2 q; varying vec4 c; varying float vS; uniform float uTime; uniform vec2 uFogR; void main(){ q=position.xy*2.0; vec3 p=aP.xyz; float k=aC.w, s=aP.w; if(k>1.5&&k<2.5){ p+=vec3(sin(uTime*0.5+p.z*3.0),sin(uTime*0.7+p.x*2.0)*0.6,cos(uTime*0.43+p.x*3.0))*0.9; s*=0.35+0.65*pow(0.5+0.5*sin(uTime*1.9+p.x*9.0+p.z*7.0),2.0);} if(k>2.5&&k<3.5){ p.y+=mod(uTime*0.35+p.x*7.0,3.0); s*=1.0+0.4*sin(uTime+p.z); } vec4 v=viewMatrix*vec4(p,1.0); vec2 o=position.xy*s; if(k>0.5&&k<1.5){ float t=uTime*9.0+p.x*3.0; o.x*=0.62+0.1*sin(t); o.y=(position.y+0.5)*s*(1.35+0.25*sin(t*1.3)); } v.xy+=o; vS=1.0-smoothstep(uFogR.y*0.4,uFogR.y,-v.z); c=aC; gl_Position=projectionMatrix*v; }', fragmentShader: `precision highp float; varying vec2 q; varying vec4 c; varying float vS; uniform float uTime,uFade; void main(){ float d=length(q), a; if(c.w>0.5&&c.w<1.5){ float y=q.y*0.5+0.5; float w=(1.0-y)*0.85+0.05; a=smoothstep(w,w*0.25,abs(q.x+sin(y*7.0-uTime*11.0)*0.12*y))*smoothstep(1.0,0.55,y)*smoothstep(0.0,0.08,y); vec3 k=mix(vec3(1.0,0.86,0.42),vec3(1.0,0.32,0.06),y); gl_FragColor=vec4(k*a*uFade,1.0); } else { a=pow(max(0.0,1.0-d),c.w>1.5?2.6:2.2); gl_FragColor=vec4(c.rgb*a*vS*uFade,1.0); }\n#include <colorspace_fragment>\n}` });
export const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: U, vertexShader: 'varying vec2 q; varying float s,f; uniform float uTime; void main(){ q=uv; s=position.x+position.z; vec4 v=viewMatrix*vec4(position,1.0); f=smoothstep(2.0,9.0,-v.z); gl_Position=projectionMatrix*v; }', fragmentShader: 'precision highp float; varying vec2 q; varying float s,f; uniform float uTime,uFade; uniform vec3 uFogSun; void main(){ float e=smoothstep(0.0,0.5,q.x)*smoothstep(1.0,0.5,q.x); float a=e*smoothstep(0.0,0.35,q.y)*smoothstep(1.0,0.6,q.y)*(0.75+0.25*sin(uTime*0.4+s)); gl_FragColor=vec4(uFogSun*a*f*0.075*uFade,1.0);\n#include <colorspace_fragment>\n}' });
/** Vines are one instanced draw. aV = pivot+length, aT = grabbed point + distance along */
export const vineMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: 'attribute vec4 aV,aT; varying vec3 vN,vP; varying float vT; uniform float uTime; void main(){ float d=uv.y*aV.w; vec3 p; if(aT.w<0.01){ p=vec3(aV.x+sin(uTime*0.8+aV.x+d*0.25)*0.035*d, aV.y-d, aV.z+cos(uTime*0.63+aV.z+d*0.2)*0.035*d); } else { float k=min(d/aT.w,1.0); p=mix(aV.xyz,aT.xyz,k); p+=normalize(vec3(aT.x-aV.x,0.001,aT.z-aV.z))*sin(k*3.1416)*0.05*aT.w*0.15; p.y-=max(0.0,d-aT.w); } float r=0.045*(1.0+0.25*sin(d*5.0+aV.x))*(1.0-0.45*uv.y); p.xz+=position.xz*r; vN=vec3(position.x,0.2,position.z); vP=p; vT=d; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }', fragmentShader: `precision highp float; varying vec3 vN,vP; varying float vT; uniform vec3 uSunC,uSky,uGround; uniform float uIndoor; ${FOG} void main(){ vec3 N=normalize(vN); float b=0.5+0.5*sin(vT*17.0+N.x*3.0); vec3 a=mix(vec3(0.10,0.20,0.03),vec3(0.36,0.50,0.09),b); a=mix(a,vec3(0.55,0.75,0.15),step(0.93,fract(vT*0.9))); vec3 c=a*(uSunC*(0.35*(1.0-uIndoor))*(0.5+0.5*dot(N,uSun))+mix(uGround,uSky,N.y*0.5+0.6)*0.9+0.1); gl_FragColor=vec4(tone(fogged(c,vP,cameraPosition)),1.0);\n#include <colorspace_fragment>\n}` });

/** The skin of a gate: a slow whirl in the colours of the place beyond. */
export const gateMat = (a, b, c) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uC: { value: new THREE.Color(c) } }, vertexShader: 'varying vec2 q; varying vec3 vP; uniform float uTime; void main(){ q=position.xy; vec3 p=position; p.z+=sin(length(q-vec2(0.,1.))*9.0-uTime*3.0)*0.025; vec4 w=modelMatrix*vec4(p,1.0); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `precision highp float; varying vec2 q; varying vec3 vP; uniform float uTime; uniform vec3 uA,uB,uC; ${FOG} ${N2} void main(){ vec2 p=q-vec2(0.0,1.02); float r=length(p*vec2(1.15,0.95)), a=atan(p.y,p.x); vec2 s=vec2(a+r*3.2-uTime*0.35, r*3.0-uTime*0.25); vec2 e=vec2(cos(s.x),sin(s.x))*2.2+s.y; float n=n2(e*1.3), m=n2(e*3.1+4.0); vec3 k=mix(uA,uB,smoothstep(0.3,0.7,n)); k=mix(k,uC,smoothstep(0.62,0.85,m)*0.8); k+=uC*smoothstep(0.55,0.0,r)*0.55; k*=0.75+0.5*smoothstep(0.55,1.05,r); float sp=step(0.985,h2(floor(e*7.0)))*(0.5+0.5*sin(uTime*4.0+e.x*9.0)); gl_FragColor=vec4(tone(k*1.15+sp)*uFade,1.0);\n#include <colorspace_fragment>\n}` });
