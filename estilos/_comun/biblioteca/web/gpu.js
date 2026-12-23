// Acabado por GPU: pasa la imagen por uno o varios sombreadores (papel, trama, tubo de imagen, óleo…). Diseño propio.
// gpu([paso, …]).pintar(lienzo, t). Un paso es GLSL con «vec3 f(vec2 c, vec3 col)»: c = píxel (y hacia abajo), col = color de entrada.
import { H, W } from './base.js';
const VS = '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const CAB = `#version 300 es
precision highp float;in vec2 uv;out vec4 sale;uniform sampler2D A,O,G;uniform vec2 R;uniform float t;uniform vec4 q;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ru(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ru(p);p=p*2.03+17.1;a*=.5;}return s;}
float lu(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 im(vec2 c){return texture(A,vec2(c.x,R.y-c.y)/R).rgb;}
vec3 or(vec2 c){return texture(O,vec2(c.x,R.y-c.y)/R).rgb;}
vec3 gu(vec2 c){return texture(G,vec2(c.x,R.y-c.y)/R).rgb;}
mat2 gi(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
`;
const PIE = 'void main(){vec2 c=vec2(uv.x,1.-uv.y)*R;sale=vec4(clamp(f(c,texture(A,uv).rgb),0.,1.),1.);}';
export function gpu(lista) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; document.getElementById('escena').append(c);
  const gl = c.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }), pasos = lista.flat().map((p) => (typeof p === 'string' ? { f: p } : p));
  const sh = (tipo, s) => { const x = gl.createShader(tipo); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(`Sombreador: ${gl.getShaderInfoLog(x)}`); return x; };
  const v = sh(gl.VERTEX_SHADER, VS), b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  for (const p of pasos) { const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, CAB + p.f + PIE)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); p.pr = pr; p.u = Object.fromEntries(['A', 'O', 'G', 'R', 't', 'q'].map((n) => [n, gl.getUniformLocation(pr, n)])); }
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = () => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, q] of [['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR']]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[q]); return x; };
  const ent = tex(), fb = [0, 1, 2].map(() => { const x = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); return { x, f }; });
  return { canvas: c, pintar(src, t, q = [0, 0, 0, 0]) {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, ent); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.viewport(0, 0, W, H);
    let a = ent, g = ent, gi = -1, ai = -1; pasos.forEach((p, i) => {
      if (p.guarda) { g = a; gi = ai; } const fin = i === pasos.length - 1, k = [0, 1, 2].find((n) => n !== ai && n !== gi);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fin ? null : fb[k].f); gl.useProgram(p.pr); [[a, 'A'], [ent, 'O'], [g, 'G']].forEach(([x, n], j) => { gl.activeTexture(gl.TEXTURE0 + j); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(p.u[n], j); }); gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(p.u.R, W, H); gl.uniform1f(p.u.t, t); gl.uniform4f(p.u.q, ...q); gl.drawArrays(gl.TRIANGLES, 0, 3); a = fb[k].x; ai = k;
    });
  } };
}
const n = (x) => Number(x).toFixed(4), v3 = (h) => { const i = parseInt(h.slice(1), 16); return `vec3(${n((i >> 16) / 255)},${n(((i >> 8) & 255) / 255)},${n((i & 255) / 255)})`; };
/** Pasos hechos. Se combinan en el orden en que se ponen. */
export const paso = {
  papel: (k = .1, esc = 1) => `vec3 f(vec2 c,vec3 l){float a=fb(c*${n(.012 * esc)}),b=ru(c*${n(.9 * esc)}),d=ru(c*vec2(.06,.9)*${n(esc)});return l*(1.-${n(k)}*(.55*a+.45*b+.25*d-.45));}`,
  grano: (k = .08, vivo = 12) => `vec3 f(vec2 c,vec3 l){return l+(h1(floor(c*.8)+floor(t*${n(vivo)})*7.13)-.5)*${n(k)};}`,
  vineta: (k = .35, a = .35) => `vec3 f(vec2 c,vec3 l){vec2 d=c/R-.5;return l*(1.-${n(k)}*smoothstep(${n(a)},.8,length(d)));}`,
  brillo: (umbral = .55, radio = 14, k = .8) => [{ guarda: true, f: `vec3 f(vec2 c,vec3 l){vec3 s=vec3(0);float w=0.;for(int i=-10;i<=10;i++){float x=float(i)/10.,g=exp(-x*x*3.);vec3 a=im(c+vec2(x*${n(radio * 2)},0.));s+=a*smoothstep(${n(umbral)},1.,max(a.r,max(a.g,a.b)))*g;w+=g;}return s/w;}` }, `vec3 f(vec2 c,vec3 l){vec3 s=vec3(0);float w=0.;for(int i=-10;i<=10;i++){float x=float(i)/10.,g=exp(-x*x*3.);s+=im(c+vec2(0.,x*${n(radio * 2)}))*g;w+=g;}return s/w;}`, `vec3 f(vec2 c,vec3 l){vec3 a=gu(c);return 1.-(1.-a)*(1.-min(l*${n(k)},1.));}`],
  borde: (k = 1, u = .12) => `vec3 f(vec2 c,vec3 l){float a=lu(im(c+vec2(1.5,0.)))-lu(im(c-vec2(1.5,0.))),b=lu(im(c+vec2(0.,1.5)))-lu(im(c-vec2(0.,1.5)));return l*(1.-${n(k)}*smoothstep(${n(u)},${n(u * 3)},length(vec2(a,b))));}`,
  tiembla: (k = 2, esc = .02, vivo = 8) => `vec3 f(vec2 c,vec3 l){float s=floor(t*${n(vivo)})*3.7;return im(c+(vec2(ru(c*${n(esc)}+s),ru(c*${n(esc)}+s+40.))-.5)*${n(k * 2)});}`,
  oleo: (r = 5) => `vec3 f(vec2 c,vec3 l){vec3 m[4];vec3 s[4];for(int k=0;k<4;k++){m[k]=vec3(0);s[k]=vec3(0);}float a=fb(c*.006)*6.28;mat2 g=gi(a);for(int k=0;k<4;k++){vec2 o=vec2(k%2==0?-1.:1.,k<2?-1.:1.);for(int i=0;i<=5;i++)for(int j=0;j<=5;j++){vec3 e=im(c+g*(vec2(i,j)*o*${n(r / 5)}*vec2(1.7,.8)));m[k]+=e;s[k]+=e*e;}}float mn=1e9;vec3 r=l;for(int k=0;k<4;k++){m[k]/=36.;s[k]=abs(s[k]/36.-m[k]*m[k]);float v=s[k].r+s[k].g+s[k].b;if(v<mn){mn=v;r=m[k];}}return r;}`,
  relieve: (k = .5) => `vec3 f(vec2 c,vec3 l){float p=fb(vec2(dot(c,vec2(.6,.8))*.02,dot(c,vec2(-.8,.6))*.22)+lu(l)*4.),p2=fb(vec2(dot(c+1.5,vec2(.6,.8))*.02,dot(c+1.5,vec2(-.8,.6))*.22)+lu(im(c+1.5))*4.);float d=lu(l)-lu(im(c+vec2(1.5)));return l*(1.+${n(k)}*(d*1.6+(p-p2)*1.8));}`,
  puntos: (tam = 9, ang = .4, tinta = '#111111', papel = null) => `vec3 f(vec2 c,vec3 l){vec2 p=gi(${n(ang)})*c/${n(tam)};vec2 g=fract(p)-.5;float k=1.-lu(l);float d=length(g);float m=smoothstep(.06,-.06,d-sqrt(k)*.62);return mix(${papel ? v3(papel) : 'l'},${v3(tinta)},m);}`,
  // cuatricromía: cada tinta con su trama y su ángulo
  cmyk: (tam = 7, k = 1) => `float tr(vec2 c,float a,float v){vec2 g=fract(gi(a)*c/${n(tam)})-.5;return smoothstep(.09,-.09,length(g)-sqrt(v)*.66);}vec3 f(vec2 c,vec3 l){vec3 m=1.-l;float b=min(m.r,min(m.g,m.b));vec3 q=(m-b*.8);vec3 r=vec3(1.);r*=1.-vec3(.95,.25,.02)*tr(c,.26,q.r);r*=1.-vec3(.05,.95,.35)*tr(c,1.31,q.g);r*=1.-vec3(.01,.08,.95)*tr(c,0.,q.b);r*=1.-.88*tr(c,.785,b*.8);return mix(l,r,${n(k)});}`,
  // grabado: líneas que engordan con la sombra
  buril: (sep = 6, ang = .5, tinta = '#1a1714', papel = '#efe6d2', cruz = 1) => `vec3 f(vec2 c,vec3 l){float k=1.-lu(l),o=(fb(c*.004)-.5)*26.;vec2 a=gi(${n(ang)})*c,b=gi(${n(ang + 1.1)})*c;float s=abs(fract((a.y+o)/${n(sep)})-.5)*2.,z=abs(fract((b.y-o)/${n(sep)})-.5)*2.;float m=smoothstep(.12,-.12,s-k*1.15);if(${n(cruz)}>.5)m=max(m,smoothstep(.12,-.12,z-(k-.55)*1.6));m*=step(.045,k);m=max(m,smoothstep(.86,.93,k));return mix(${v3(papel)},${v3(tinta)},m);}`,
  tubo: (k = 1, curva = .1) => `vec3 f(vec2 c,vec3 l){vec2 u=c/R*2.-1.;u*=1.+${n(curva)}*dot(u,u)*.35;if(abs(u.x)>1.||abs(u.y)>1.)return vec3(.01);vec2 p=(u*.5+.5)*R;vec3 a=vec3(im(p+vec2(1.6,0)).r,im(p).g,im(p-vec2(1.6,0)).b);float s=.82+.18*sin(p.y*3.1416/2.);float m=.93+.07*sin(p.x*2.094);a*=mix(1.,s*m,${n(k)});vec2 e=smoothstep(vec2(1.),vec2(.965),abs(u));return a*e.x*e.y*(1.-.35*dot(u,u)*.5);}`,
  vhs: (k = 1) => `vec3 f(vec2 c,vec3 l){float s=floor(t*15.),y=c.y;float o=(ru(vec2(y*.02,s))-.5)*5.*${n(k)}+(h1(vec2(floor(y/3.),s))-.5)*2.2*${n(k)};float b=smoothstep(.0,.012,abs(fract(y/R.y-t*.07)-.5)-.0);o+=(1.-b)*24.;vec2 p=c+vec2(o,0);vec3 a=vec3(im(p+vec2(5.,0)).r,im(p).g,im(p-vec2(5.,0)).b);float g=lu(a);a=mix(vec3(g),a,.82);a+=(h1(floor(c*.5)+s)-.5)*.11;a*=.9+.1*sin(y*3.1416/2.);return a*1.04+.015;}`,
  pixel: (n0 = 6) => `vec3 f(vec2 c,vec3 l){vec2 p=(floor(c/${n(n0)})+.5)*${n(n0)};return im(p);}`,
  // paleta corta con tramado ordenado: colores = lista de hex
  paleta: (cols, tam = 1, k = .12) => `const vec3 P[${cols.length}]=vec3[](${cols.map(v3).join(',')});float by(vec2 p){ivec2 i=ivec2(p)&3;int m[16]=int[](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return float(m[i.x+i.y*4])/16.-.47;}vec3 f(vec2 c,vec3 l){vec3 a=l+by(floor(c/${n(tam)}))*${n(k)};float d=1e9;vec3 r=a;for(int i=0;i<${cols.length};i++){vec3 e=(a-P[i])*vec3(.9,1.1,.8);float q=dot(e,e);if(q<d){d=q;r=P[i];}}return r;}`,
  dos: (claro = '#e9efd8', oscuro = '#0d0f0c', tam = 3) => `float by(vec2 p){ivec2 i=ivec2(p)&3;int m[16]=int[](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[i.x+i.y*4])+.5)/16.;}vec3 f(vec2 c,vec3 l){vec2 k=floor(c/${n(tam)});float g=lu(im((k+.5)*${n(tam)}));float e=mix(by(k),h1(k),.35);return g>e*.92+.03?${v3(claro)}:${v3(oscuro)};}`,
  duo: (oscuro, claro, medio = null) => `vec3 f(vec2 c,vec3 l){float g=lu(l);return ${medio ? `g<.5?mix(${v3(oscuro)},${v3(medio)},g*2.):mix(${v3(medio)},${v3(claro)},g*2.-1.)` : `mix(${v3(oscuro)},${v3(claro)},g)`};}`,
  color: ({ contraste = 1, satura = 1, luz = 0, tinte = '#ffffff' } = {}) => `vec3 f(vec2 c,vec3 l){l=(l-.5)*${n(contraste)}+.5+${n(luz)};float g=lu(l);return mix(vec3(g),l,${n(satura)})*${v3(tinte)};}`,
  pelicula: (k = 1) => `vec3 f(vec2 c,vec3 l){float s=floor(t*18.);vec2 o=vec2(h1(vec2(s,1.))-.5,h1(vec2(s,2.))-.5)*vec2(3.,5.)*${n(k)};l=im(c+o);l*=.93+.1*h1(vec2(s,3.));for(int i=0;i<3;i++){float x=h1(vec2(floor(s/7.)+float(i)*3.1,9.))*R.x,w=abs(c.x-x-sin(c.y*.004+float(i))*6.);l+=smoothstep(1.6,.3,w)*.22*step(.45,h1(vec2(float(i),floor(s/7.))))*${n(k)}*(h1(vec2(floor(c.y/40.),s))>.35?1.:0.);}for(int i=0;i<5;i++){vec2 p=vec2(h1(vec2(s,float(i)+20.)),h1(vec2(s,float(i)+40.)))*R;float d=length((c-p)*vec2(1.,.6+h1(vec2(s,float(i)))));l-=smoothstep(5.*h1(vec2(float(i),s+4.))+1.,.0,d)*.5*${n(k)};}return l+(h1(floor(c*.7)+s*3.)-.5)*.11*${n(k)};}`,
  desenfoca: (r = 6, zona = '0.5', ancho = '0.16') => [`vec3 f(vec2 c,vec3 l){float k=smoothstep(${ancho},.55,abs(c.y/R.y-${zona}))*${n(r)};vec3 s=vec3(0);float w=0.;for(int i=0;i<40;i++){float a=float(i)*2.4,d=sqrt(float(i)/40.)*k;vec3 e=im(c+vec2(cos(a),sin(a))*d);float q=1.+lu(e)*2.;s+=e*q;w+=q;}return s/w;}`],
  // tintas planas desplazadas (registro imperfecto)
  registro: (d = 4) => `vec3 f(vec2 c,vec3 l){return vec3(im(c+vec2(${n(d)},${n(d * .4)})).r,l.g,im(c-vec2(${n(d * .7)},${n(-d * .5)})).b);}`,
  acuarela: (k = 1) => [`vec3 f(vec2 c,vec3 l){vec2 o=(vec2(fb(c*.018),fb(c*.018+50.))-.5)*${n(16 * k)};vec3 s=vec3(0);for(int i=0;i<9;i++){float a=float(i)*2.4;s+=im(c+o+vec2(cos(a),sin(a))*sqrt(float(i))*1.1);}return s/9.;}`, `vec3 f(vec2 c,vec3 l){vec3 s=vec3(0);for(int i=0;i<12;i++){float a=float(i)*.5236;s+=im(c+vec2(cos(a),sin(a))*7.);}s/=12.;float d=lu(s)-lu(l);l*=1.-clamp(d,0.,.4)*1.1;float g=fb(c*.007)*.6+ru(c*.55)*.25;return 1.-(1.-l)*(.72+g*.55);}`],
};
