/* 스크롤 위치가 곧 베일의 위치다. 스크롤은 브라우저에 맡기고, 여기서는 읽기만 한다. */
(function () {
'use strict';
var root = document.documentElement;
var $ = function (s, el) { return (el || document).querySelector(s); };
var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
var seg = function (v, a, b) { return clamp((v - a) / (b - a), 0, 1); };
var soft = function (t) { return t * t * (3 - 2 * t); };
var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
window.veilReady = 1; forms(); viewer(); links();

var canvas = $('#veil'), gl = null;
if (!calm && !root.classList.contains('page')) try { gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); } catch (e) {}
if (!gl) return page();
root.classList.remove('page'); root.classList.add('live');
var hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');

/* ── 셰이더 ── */
var QUAD = 'out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}';
var HASH = 'float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}';
function program(v, f) {
  var p = gl.createProgram();
  [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) { var x = gl.createShader(s[0]); gl.shaderSource(x, '#version 300 es\nprecision highp float;precision highp int;\n' + s[1]); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn(gl.getShaderInfoLog(x)); gl.attachShader(p, x); });
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } p.u = u; return p;
}
var W = 97, H = 129, SUB = 2, GW = (W - 1) * SUB + 1, GH = (H - 1) * SUB + 1;
/* 가만히 드리운 천: 머리 위 한 점에서 모아 퍼지는 주름. 폭도 간격도 깊이도 고르지 않다. x 두께, y 빛 */
var DRAPE = 'float fold(vec2 u){float a=n(vec2(u.x*2.6+4.,u.y*.55)),b=n(vec2(u.x*6.3+a*1.6+9.,u.y*.8+3.)),c=n(vec2(u.x*15.+b*2.2,u.y*1.1+7.)),d=n(vec2(u.x*41.+c*1.4,u.y*1.7));return a*a*.52+b*b*.34*(.35+a)+c*.13*b+d*.05*(.3+b);}' +
  'vec2 drape(vec2 p){vec2 u=vec2((p.x-.22)/(1.9+(1.06-p.y))*2.4,p.y*.9+p.x*.2);float h=fold(u),s=(fold(u+vec2(.022,0.))-h)/.022;return vec2(h*2.1-.12,clamp(s*.105,-.3,.34)+.10*(h-.3));}' +
  'float near(vec2 w,vec3 f){vec2 d=(w-f.xy)*vec2(asp,1.)/f.z;return exp(-dot(d,d));}';
/* 얇은 천은 비스듬히 볼수록 실이 겹쳐 진해진다. 겹친 두께를 그대로 더해 나간다. */
var cloth = program(
  'uniform highp sampler2D T;uniform float A,up,t,sway;out vec3 N,X;out vec2 st;out float mv;' +
  'vec4 g(ivec2 i){return texelFetch(T,clamp(i,ivec2(0),ivec2(' + (W - 1) + ',' + (H - 1) + ')),0);}' +
  'vec4 cr(float t){float a=t*t,b=a*t;return vec4(-.5*b+a-.5*t,1.5*b-2.5*a+1.,-1.5*b+2.*a+.5*t,.5*b-.5*a);}' +
  'vec4 dr(float t){float a=t*t;return vec4(-1.5*a+2.*t-.5,4.5*a-5.*t,-4.5*a+4.*t+.5,1.5*a-t);}' +
  'void main(){ivec2 q=ivec2(gl_VertexID%' + GW + ',gl_VertexID/' + GW + ');vec2 u=vec2(q)/' + SUB + '.;ivec2 i=ivec2(u);vec2 f=fract(u);vec4 cx=cr(f.x),cy=cr(f.y),dx=dr(f.x),dy=dr(f.y);vec4 p=vec4(0),a=p,b=p;' +
  'for(int j=0;j<4;j++){vec4 r=vec4(0),d=r;for(int m=0;m<4;m++){vec4 s=g(i+ivec2(m-1,j-1));r+=s*cx[m];d+=s*dx[m];}p+=r*cy[j];a+=d*cy[j];b+=r*dy[j];}' +
  'st=u/vec2(' + (W - 1) + '.,' + (H - 1) + '.);float k=sway*st.y*st.y;p.x+=k*.016*sin(t*.55+st.y*2.6+st.x*2.);p.z+=k*.05*sin(t*.42+st.x*5.+st.y*1.7);a.z+=k*.05*cos(t*.42+st.x*5.+st.y*1.7)*5./96.;' +
  'N=normalize(cross(a.xyz,b.xyz)+vec3(0,0,1e-7));mv=clamp(p.w,0.,1.);X=p.xyz;float w=3.6/(3.6-p.z);p.y+=up;gl_Position=vec4(p.xy*w*2.*vec2(1.,A),0.,1.);}',
  'in vec3 N,X;in vec2 st;in float mv;out vec4 o;uniform vec3 L;uniform float K,asp;uniform vec2 px;uniform vec3 F1,F2;uniform float hush,turn;' + HASH + DRAPE +
  'void main(){vec2 w=gl_FragCoord.xy/px;w.y=1.-w.y;float f=max(near(w,F1),near(w,F2))*(1.-turn),k=1.-.9*f;k*=1.-.75*hush*(1.-smoothstep(.56,.80,w.x))*(1.-smoothstep(.27,.40,w.y));' +
  'vec2 d=drape(X.xy);float e=.40+k*.62*d.x,l=.70+k*d.y;e*=1.-.42*f;float g1=n(st*vec2(820.,46.))*.5+n(st*vec2(58.,980.))*.5;' +
  'if(mv>0.){float a=st.x+.012*sin(st.y*5.+st.x*9.),g=(.6+.4*sin(st.x*23.+1.))*(.55+.45*st.y);vec3 m=normalize(normalize(N)+vec3(g*(.34*cos(a*71.+2.1*sin(a*19.))+.2*cos(a*133.+1.7*sin(a*31.))),0.,0.)),V=normalize(vec3(-X.xy,3.6-X.z));m*=sign(dot(m,V)+1e-5);float c=abs(dot(m,V));' +
  'float d=dot(m,L),q=.44+.50*max(d,0.)+.20*max(-d,0.)+.10*(1.-c)+.28*pow(max(dot(reflect(-L,m),V),0.),14.);e=mix(e,.36/sqrt(c*c+.05),mv);l=mix(l,q,mv);}' +
  'e+=smoothstep(.9885,.9915,st.y)*.30*mv;e*=.9+.2*g1;o=vec4(e*K,e*l*K,0.,1.);}');
var mix_ = program(QUAD,
  'in vec2 v;out vec4 o;uniform sampler2D C,TA,TB,SA,SB;uniform vec4 MA,MB;uniform vec2 px;uniform float K,D,none,dim,lum,day;uniform vec3 tint;uniform float asp,mx,mist,bare;' + HASH + DRAPE +
  'vec3 sf(sampler2D t,vec2 u){vec2 s=1.15/vec2(textureSize(t,0));vec3 c=texture(t,u).rgb*.25;c+=(texture(t,u+vec2(s.x,0)).rgb+texture(t,u-vec2(s.x,0)).rgb+texture(t,u+vec2(0,s.y)).rgb+texture(t,u-vec2(0,s.y)).rgb)*.125;c+=(texture(t,u+s).rgb+texture(t,u-s).rgb+texture(t,u+vec2(s.x,-s.y)).rgb+texture(t,u-vec2(s.x,-s.y)).rgb)*.0625;return c;}' +
  'vec3 far(sampler2D t,vec2 u,float L){vec2 s=exp2(L)*1.1/vec2(textureSize(t,0));vec3 c=textureLod(t,u,L).rgb*.2;for(int i=0;i<8;i++){float a=float(i)*.785;c+=textureLod(t,u+s*vec2(cos(a),sin(a))*(i%2==0?1.:1.7),L).rgb*.1;}return c;}' +
  'void main(){vec4 q=texture(C,v);float e=q.r/K,l=q.g/max(q.r,1e-4);float a=1.-exp(-e*D);vec2 w=vec2(v.x,1.-v.y);vec2 ua=w*MA.zw+MA.xy,ub=w*MB.zw+MB.xy;' +
  'float on=smoothstep(.04,.16,e)*(1.-bare);vec3 A=texture(TA,ua).rgb;vec3 b=A;if(on>0.){vec3 S=mix(mx<.5?sf(SA,ua):sf(SB,ub),tint*.82,none);vec3 B=mix(mx<.5?A:texture(TB,ub).rgb,S,mix(.46,1.,none));if(mist>0.){float L=mix(3.6,7.4,mist);vec3 F=mix(far(TA,ua,L),far(TB,ub,L),smoothstep(.34,.66,mx));float k=smoothstep(0.,.3,mist);S=mix(S,F,k);B=mix(B,F,k);}b=mix(A,mix(B,S,smoothstep(.3,1.1,e)),on);' +
  // 천의 흰빛에 뒤쪽 색이 스민다
  'vec3 f=tint*mix(mix(.52,.80,none),mix(1.16,1.08,none),smoothstep(.36,1.06,l))*lum;f=mix(f,f*(.45+S*1.05),.55*(1.-none));b=mix(b*(1.-.12*a),f,a*mix(.80,.97,none));}' +
  // 글을 읽는 동안에는 빛만 남은 천
  'if(day>0.){vec2 D2=drape(vec2(v.x-.5,(v.y-.5)/max(asp,.47)));vec3 q2=vec3(.978,.974,.970)*(1.+.085*D2.y-.020*D2.x)+vec3(.012,.008,.002)*(v.y-.3);b=mix(b,q2,day);}' +
  'b*=1.-dim*smoothstep(.52,.88,v.y);b+=(h(gl_FragCoord.xy)-.5)/100.;o=vec4(b,1.);}');
if (!cloth || !mix_) return page();

/* ── 사진 ── */
var PIC = { night: { a: 2324 / 1594, r: [.28, .80], fx: .47, fy: .5, f: [[.525, .645], [.56, .64]] }, salon: { a: 1.5, r: [.22, .88], fx: .545, fy: .5, f: [[.61, .30], [.51, .50]] }, lap: { a: 2 / 3, fx: .52, fy: .5, f: [[.57, .50], [.59, .68]] } };
var tex = {}, wide = false, VW = 1, VH = 1;
function texture(src, mip) {
  var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
}
function pic(name) {
  var c = PIC[name], tall = !wide && c.r, key = name + (tall ? 1 : 0) + (wide ? 'w' : ''), t = tex[key];
  if (!t) {
    t = tex[key] = { ok: 0, r: tall ? c.r : [0, 1], c: c }; var im = new Image(), n = 0;
    var url = tall ? '/assets/sample2/' + name + '-tall.webp' : '/assets/photos/' + name + '-' + (c.r ? 1600 : wide ? 1568 : 1080) + '.webp';
    im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).catch(function () {}).then(function () {
      var s = document.createElement('canvas'), x; s.width = Math.round(150 * Math.sqrt(im.width / im.height)); s.height = Math.round(150 / Math.sqrt(im.width / im.height)); x = s.getContext('2d');
      var h = document.createElement('canvas'); h.width = s.width * 3; h.height = s.height * 3; h.getContext('2d').drawImage(im, 0, 0, h.width, h.height); x.drawImage(h, 0, 0, s.width, s.height); h.width = s.width / 2; h.height = s.height / 2; h.getContext('2d').drawImage(s, 0, 0, h.width, h.height);
      t.t = texture(im, true); t.s = texture(h); t.ok = 1; kick(); setTimeout(fetchVeil, 60);
    }); };
    im.onerror = function () { if (n++ < 2) setTimeout(function () { im.src = url + '?r=' + n; }, 900 * n); }; im.src = url;
  }
  return t;
}
function faces(t) { // 얼굴 자리. 굵은 주름이 지나지 않는다
  var m = map(t), s = t.r[1] - t.r[0]; return t.c.f.map(function (p) { return [((p[0] - t.r[0]) / s - m[0]) / m[2], (p[1] - m[1]) / m[3], .085 / m[3]]; });
}
function map(t) { // 화면을 빈틈없이 덮으면서 얼굴이 가운데 오게
  var a = VW / VH, c = t.c, w = Math.min(1, a / c.a), h = Math.min(1, c.a / a), x = clamp(c.fx - w / 2, 0, 1 - w), y = clamp((wide ? c.wy === undefined ? c.fy : c.wy : c.fy) - h / 2, 0, 1 - h), s = t.r[1] - t.r[0];
  return [(x - t.r[0]) / s, y, w / s, h];
}
PIC.night.wy = 1; PIC.salon.wy = .46; PIC.lap.wy = .575;

/* ── 미리 계산해 둔 천의 움직임. 첫 사진이 보인 뒤에 받는다 ── */
var veil = null, asked = false, pos = new Float32Array(W * H * 3), out4 = new Float32Array(W * H * 4), P = gl.createTexture(), flat = null;
function wave(n) { var m = new Float32Array(n * n); for (var k = 0; k < n; k++) for (var x = 0; x < n; x++) m[k * n + x] = Math.cos(Math.PI * (x + .5) * k / n) * Math.sqrt((k ? 2 : 1) / n); return m; }
function fetchVeil() {
  if (asked) return; asked = true;
  fetch('/assets/sample2/veil.txt').then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (s) {
    var cut = s.indexOf('\n'), d = JSON.parse(s.slice(0, cut)), parts = s.slice(cut + 1).split('~'), MW = wave(W), MH = wave(H), order = [], at = 0;
    for (var g = 0; g < W + H - 1; g++) for (var j = Math.max(0, g - W + 1); j <= Math.min(H - 1, g); j++) order.push(j * W + g - j);
    d.b = [];
    var step = function () { // 화면이 멈칫하지 않게 조금씩 푼다
      var until = performance.now() + 7;
      while (at < parts.length && performance.now() < until) {
        var c = at % 3, f = c ? d.b[d.b.length - 1] : (d.b.push(new Float32Array(W * H * 3)), d.b[d.b.length - 1]), q = parts[at++], rows = [], o = 0, i, x, y;
        for (i = 0; i < q.length; i++) {
          var z = q.charCodeAt(i); if (z < 95) { o += z - 34; continue; } z -= z < 126 ? 94 : 160;
          var v = (z & 1 ? (z + 1) / 2 : -z / 2) * d.q, r = order[o] / W | 0, k = (order[o++] - r * W) * W, t = rows[r] || (rows[r] = new Float32Array(W)); for (x = 0; x < W; x++) t[x] += v * MW[k + x];
        }
        rows.forEach(function (t, r) { for (y = 0; y < H; y++) { var a = MH[r * H + y], n = (y * W) * 3 + c; for (x = 0; x < W; x++, n += 3) f[n] += a * t[x]; } });
      }
      if (at < parts.length) return setTimeout(step, 0);
      flat = new Float32Array(W * H * 3); var m = d.b[0]; // 주름을 편 자리. 주름은 셰이더가 그린다
      for (y = 0; y < H; y++) { var L = y * W * 3, R = L + (W - 1) * 3, my = 0; for (x = 0; x < W; x++) my += m[L + x * 3 + 1] / W; for (x = 0; x < W; x++) { flat[L + x * 3] = m[L] + (m[R] - m[L]) * x / (W - 1); flat[L + x * 3 + 1] = my; } }
      veil = d; intro = scroll() < .5 ? 1 : 0; root.classList.add('ready'); kick();
    }; step();
  }).catch(function () { page(); });
}
function pose(kind, t) { // t: 0 드리움, 1 걷힘
  var d = veil, x = t * (d.n - 1), i = Math.min(d.n - 2, Math.floor(x)), f = x - i, K = d.k, m = d.b[0], N = pos.length;
  var row = function (j) { j = clamp(j, 0, d.n - 1); return (kind && j ? d.n - 1 + j : j) * K; };
  var f2 = f * f, f3 = f2 * f, w = [-.5 * f3 + f2 - .5 * f, 1.5 * f3 - 2.5 * f2 + 1, -1.5 * f3 + 2 * f2 + .5 * f, .5 * f3 - .5 * f2], r = [row(i - 1), row(i), row(i + 1), row(i + 2)];
  if (pose.k === kind && pose.t === t) return; pose.k = kind; pose.t = t;
  var c = d.b, g = new Float32Array(K); for (var k = 0; k < K; k++) g[k] = w[0] * d.c[r[0] + k] + w[1] * d.c[r[1] + k] + w[2] * d.c[r[2] + k] + w[3] * d.c[r[3] + k];
  for (var e = 0; e < K; e += 6) { // 여섯 겹씩 한 번에 더한다
    var a1 = g[e], a2 = g[e + 1], a3 = g[e + 2], a4 = g[e + 3], a5 = g[e + 4], a6 = g[e + 5], b1 = c[e + 1], b2 = c[e + 2], b3 = c[e + 3], b4 = c[e + 4], b5 = c[e + 5], b6 = c[e + 6], base = e ? pos : m;
    for (var n = 0; n < N; n++) pos[n] = base[n] + a1 * b1[n] + a2 * b2[n] + a3 * b3[n] + a4 * b4[n] + a5 * b5[n] + a6 * b6[n];
  }
  for (n = 0, k = 0; n < N; n += 3, k += 4) { // 움직이지 않은 자리는 편 천으로
    var x0 = pos[n] - m[n], y0 = pos[n + 1] - m[n + 1], z0 = pos[n + 2] - m[n + 2], h = clamp((Math.sqrt(x0 * x0 + y0 * y0 + z0 * z0) - .035) / .27, 0, 1); h = h * h * (3 - 2 * h);
    out4[k] = pos[n] + (flat[n] - m[n]) * (1 - h); out4[k + 1] = pos[n + 1] + (flat[n + 1] - m[n + 1]) * (1 - h); out4[k + 2] = pos[n + 2] - m[n + 2] * (1 - h); out4[k + 3] = h;
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, P);
  if (!P.made) { P.made = 1; gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.FLOAT, out4);
}
var ix = new Uint32Array((GW - 1) * (GH - 1) * 6), o = 0;
for (var j = 0; j < GH - 1; j++) for (var i = 0; i < GW - 1; i++) { var a = j * GW + i; ix[o++] = a; ix[o++] = a + 1; ix[o++] = a + GW; ix[o++] = a + 1; ix[o++] = a + GW + 1; ix[o++] = a + GW; }
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);

/* ── 화면 크기 ── */
var cap = Math.min(window.devicePixelRatio || 1, 2), ms, rs, FMT = hdr ? gl.RGBA16F : gl.RGBA8, SC = hdr ? 1 : .16;
function size() {
  VW = canvas.clientWidth; VH = canvas.clientHeight; wide = VW > VH; root.classList.toggle('wide', wide);
  var w = Math.round(VW * cap), h = Math.round(VH * cap); if (canvas.width === w && canvas.height === h && rs) return;
  canvas.width = w; canvas.height = h; if (rs) { gl.deleteTexture(rs.t); gl.deleteFramebuffer(rs); gl.deleteRenderbuffer(ms.r); gl.deleteFramebuffer(ms); }
  ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); ms.r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, ms.r);
  var n = gl.getInternalformatParameter(gl.RENDERBUFFER, FMT, gl.SAMPLES); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, n && n[0] || 0), FMT, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.r);
  rs = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, rs); rs.t = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rs.t); gl.texStorage2D(gl.TEXTURE_2D, 1, FMT, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rs.t, 0);
  gl.viewport(0, 0, w, h);
}

/* ── 순서: [시작, 끝, 걷힘(1)·드리움(0), 천의 결, 맨사진, 천 너머] 단위는 화면 높이 ── */
var ACTS = [[0.027, 0.612, 1, 0, 'night'], [0.756, 1.116, 0, 1, 'night'], [1.386, 2.016, 1, 1, 'salon'], [2.178, 2.538, 0, 0, 'salon'], [2.808, 3.438, 1, 0, 'lap'], [3.618, 3.978, 0, 1, 'lap']];
/* 천이 다 내려온 뒤에만 사진이 바뀐다. 초점이 풀렸다가 다음 장면에 맞는다. */
var TURN = [[1.116, 1.386, 'night', 'salon'], [2.538, 2.808, 'salon', 'lap']];
var DAY = [3.71, 4.12], END = 4.42; // 흰 천이 되는 구간. END 뒤로는 마지막 장면
var LINES = [['#l1', 0.342, 0.468, 0.756, 0.882], ['#l2', 1.278, 1.395, 1.602, 1.764], ['#l3', 2.7, 2.817, 3.024, 3.186]];
var lines = LINES.map(function (l) { return $(l[0]); }), hero = $('#hero'), top_ = $('#top');
function state(s) {
  if (s > END) return { t: soft(seg(s, END + .27, END + .74)), k: 0, A: 'night', B: 'night', x: 0, m: 0, end: 0 };
  var a = ACTS[0], i; for (i = 0; i < ACTS.length; i++) if (s >= ACTS[i][0]) a = ACTS[i];
  var u = seg(s, a[0], a[1]), q = { t: a[2] ? u : 1 - u, k: a[3], A: a[4], B: a[4], x: 0, m: 0, end: seg(s, DAY[0] - .1, DAY[1]) };
  TURN.forEach(function (c) { if (s > c[0] && s < c[1]) { var v = seg(s, c[0], c[1]); q.A = c[2]; q.B = c[3]; q.x = v; q.m = Math.sin(Math.PI * v); q.t = 0; } }); return q;
}
var lit = 0, paper = $('#cloth'), good = null;
var now = null, seen = -1, raf = 0, prev = 0, clock = 0, awake = 0, held = false, slow = 0, cnt = 0, unit = 1;
var tail = 99, intro = 0, sheer = 0;
function scroll() { return (window.pageYOffset || root.scrollTop || 0) / unit; }
function where() { var s = scroll(); return s < END ? s : END + Math.max(0, s - tail); }
function white(v) { return soft(seg(v, DAY[0], DAY[1])) * (1 - soft(seg(v, END, END + .28))); }
function say(s) { return LINES.reduce(function (m, l) { return Math.max(m, soft(Math.min(seg(s, l[1], l[2]), 1 - seg(s, l[3], l[4])))); }, 0); }
function words(s) {
  lines.forEach(function (e, i) { var l = LINES[i], o = Math.min(seg(s, l[1], l[2]), 1 - seg(s, l[3], l[4])); e.style.opacity = soft(o).toFixed(3); e.style.visibility = o > 0 ? 'visible' : 'hidden'; });
  var h = 1 - seg(s, .1, .42); hero.style.opacity = soft(h).toFixed(3); hero.style.visibility = h > 0 ? 'visible' : 'hidden'; hero.style.transform = 'translate3d(0,' + (-s * 26).toFixed(2) + 'vh,0)';
  root.classList.toggle('day', s > DAY[0] + .13 && s < tail + .14);
}
function draw(s) {
  var q = state(s), A = pic(q.A), B = pic(q.B); if (!A.ok || !B.ok) { if (!lit || !good) return false; A = B = good; } good = q.x > .5 ? B : A;
  var e = Math.max(q.t, s < .75 ? 1 - soft(1 - intro) : 0), u, f = faces(q.x > .5 ? B : A); if (!veil) e = 1; else if (e < .995) pose(q.k, e);
  var up = Math.pow(seg(e, .42, 1), 2) * 1.95 * Math.max(1, .47 / (VW / VH));
  gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  if (e < .995) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(cloth); u = cloth.u; var z = seg(s, 0, END), x = -.78 + z * .5, y = .34 + z * .32, l = Math.sqrt(x * x + y * y + .3);
    gl.uniform1i(u.T, 0); gl.uniform1f(u.A, Math.max(VW / VH, .47)); gl.uniform1f(u.up, up); gl.uniform1f(u.t, clock); gl.uniform1f(u.sway, soft(awake)); gl.uniform3f(u.L, x / l, y / l, .5477 / l); gl.uniform1f(u.K, SC); gl.uniform1f(u.asp, VW / VH); gl.uniform2f(u.px, canvas.width, canvas.height); gl.uniform3fv(u.F1, f[0]); gl.uniform3fv(u.F2, f[1]); gl.uniform1f(u.turn, Math.min(1, q.m * 2.5)); gl.uniform1f(u.hush, Math.max(1 - seg(s, .1, .5), say(s)) * (s < END ? 1 : 0));
    gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND);
  }
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, rs); gl.blitFramebuffer(0, 0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(mix_); u = mix_.u; if (e >= .995) { gl.uniform1f(u.bare, 1); } else gl.uniform1f(u.bare, 0);
  [rs.t, A.t, B.t, A.s, B.s].forEach(function (t, i) { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
  gl.uniform1i(u.C, 1); gl.uniform1i(u.TA, 2); gl.uniform1i(u.TB, 3); gl.uniform1i(u.SA, 4); gl.uniform1i(u.SB, 5); gl.uniform4fv(u.MA, map(A)); gl.uniform4fv(u.MB, map(B));
  gl.uniform1f(u.mx, q.x); gl.uniform1f(u.mist, q.m); gl.uniform1f(u.K, SC); gl.uniform1f(u.D, 1 + 1.2 * soft(q.end)); gl.uniform1f(u.none, .35 * soft(q.end)); gl.uniform1f(u.dim, (.34 + .34 * say(s)) * (1 - q.end) * (1 - lit)); gl.uniform1f(u.day, lit); gl.uniform1f(u.asp, VW / VH); gl.uniform1f(u.lum, .96); gl.uniform3f(u.tint, .905 + .03 * q.end, .892 + .035 * q.end, .9 + .025 * q.end);
  gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
}
function frame(t) {
  raf = 0; if (document.hidden) { prev = 0; return; }
  var real = prev ? (t - prev) / 1000 : .016, dt = Math.min(real, .05); prev = t; clock += dt;
  var s = where(), d = s - now; if (now === null) now = s; else now = Math.abs(d) < .0006 ? s : now + d * (1 - Math.exp(-dt * 9)); // 천의 무게만큼만 늦게 따라온다
  if (Math.abs(d) > 1.6) now = s - (d > 0 ? 1.6 : -1.6);
  var moving = Math.abs(s - now) > .0006; if (moving) held = 0; else held += Math.min(real, .3);
  // 빛은 천보다 먼저 온다. 아무리 빨리 넘겨도 글 아래는 늘 밝다
  var day = white(s), was = lit; lit += (day - lit) * (1 - Math.exp(-Math.min(real, .15) * 13)); if (Math.abs(day - lit) < .003) lit = day; if (lit !== was) { moving = true; }
  var want = held < 7 && (now < DAY[1] || now > END) ? 1 : 0; awake += clamp(want - awake, -dt / 2.2, dt / 1.2);
  if (veil && intro > 0) { intro = s > .75 ? 0 : Math.max(0, intro - Math.min(real, .1) / 3.2); moving = true; }
  if (moving || awake > 0 || seen !== now) { if (draw(now)) { seen = now; canvas.style.opacity = 1; paper.style.opacity = clamp(lit * 2.2 - .7, 0, 1).toFixed(3); } }
  if (real < .2) { cnt++; if (real > .027) slow++; if (cnt > 50) { if (slow > 25 && cap > 1.05) { cap = Math.max(1, cap - .3); size(); } cnt = slow = 0; } }
  if (moving || awake > 0 || want) raf = requestAnimationFrame(frame); else prev = 0;
}
function kick() { held = 0; seen = -1; if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
function onScroll() { var s = scroll(); words(s); if (s < END || now < END || s > tail - .1 || now > END) { held = 0; if (!raf) raf = requestAnimationFrame(frame); } if (s > .3) pic('salon'); if (s > 1.2) pic('lap'); }
function measure() { size(); unit = $('#unit').offsetHeight || VH; tail = ($('#end').getBoundingClientRect().top + window.pageYOffset) / unit - .62; words(scroll()); seen = -1; if (rs && now !== null) { draw(where()); } kick(); }
addEventListener('scroll', onScroll, { passive: true });
var rw = 0; addEventListener('resize', function () { if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && innerWidth === rw) return; rw = innerWidth; measure(); });
document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); page(); });
rw = innerWidth; measure(); onScroll(); setTimeout(fetchVeil, 4000);
addEventListener('load', function () { measure(); setTimeout(function () { pic('salon'); pic('lap'); }, 4500); });
if (window.ResizeObserver) new ResizeObserver(function () { tail = ($('#end').getBoundingClientRect().top + window.pageYOffset) / unit - .62; }).observe($('#cloth'));

function page() { root.classList.remove('live', 'ready', 'day'); root.classList.add('page'); [$('#hero'), $('#cloth')].concat($$('.line')).forEach(function (e) { e.removeAttribute('style'); }); removeEventListener('scroll', onScroll); measure = function () {}; cancelAnimationFrame(raf); raf = -1; }

function forms() {
  var address = '서울특별시 강남구 언주로126길 23';
  $('#copy').addEventListener('click', function () {
    var out = $('#copied'), ok = function () { out.textContent = '주소를 복사했어요.'; };
    var old = function () {
      var t = document.createElement('textarea'), y = false; t.value = address; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; document.body.appendChild(t);
      t.select(); t.setSelectionRange(0, address.length); try { y = document.execCommand('copy'); } catch (e) {} t.remove();
      if (y) ok(); else { out.textContent = '주소를 길게 눌러 복사해 주세요.'; var r = document.createRange(); r.selectNodeContents($('#addr')); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(address).then(ok, old); else old();
  });
  function guestId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    var bytes = crypto.getRandomValues(new Uint8Array(16)); bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    var x = Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    return [x.slice(0, 8), x.slice(8, 12), x.slice(12, 16), x.slice(16, 20), x.slice(20)].join('-');
  }
  var pending = null, form = $('#form');
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var button = $('#send'), status = $('#sent'), timeout; if (button.disabled) return;
    var name = $('#gname').value.trim(), message = $('#gmsg').value.trim(), edition = 'sample2';
    if (!name || !message) { status.textContent = '이름과 덕담을 모두 적어 주세요.'; return; }
    button.disabled = true; status.textContent = '덕담을 보내고 있어요…';
    try {
      if (!pending || pending.name !== name || pending.message !== message) pending = { name: name, message: message, edition: edition, id: guestId() };
      var ctl = new AbortController(); timeout = setTimeout(function () { ctl.abort(); }, 15000);
      var res = await fetch('/api/guestbook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({}, pending, { website: $('#gweb').value })), signal: ctl.signal });
      if (res.status === 429) { status.textContent = '잠시 후 다시 시도해 주세요. 적은 글은 그대로 남아 있어요.'; return; }
      var data = await res.json(); if (!res.ok || data.saved !== true) throw Error('save');
      if ($('#gname').value.trim() === name && $('#gmsg').value.trim() === message) form.reset();
      pending = null; status.textContent = '덕담을 잘 받았어요. 따뜻한 마음 고맙습니다!';
    } catch (err) { status.textContent = '아직 저장을 확인하지 못했어요. 적은 글은 그대로 있으니 다시 눌러 주세요.'; }
    finally { clearTimeout(timeout); button.disabled = false; }
  });
}

/* ── 위쪽 두 바로가기 ── */
function links() {
  $$('#nav a').forEach(function (a) { a.addEventListener('click', function (e) { var t = $(a.getAttribute('href')); if (!t) return; e.preventDefault(); window.scrollTo(0, t.getBoundingClientRect().top + window.pageYOffset - 24); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }); });
}
/* ── 사진 크게 보기: 넘기기, 두 손가락·두 번 눌러 확대, 뒤로가기로 닫기 ── */
function viewer() {
  var list = $$('#album a'), box = $('#view'), track = $('#track'), num = $('#num'), n = 0, isOpen = false, z = 1, px = 0, py = 0, from = null, imgs = [], T = null, sx = 0;
  list.forEach(function (a) { var d = document.createElement('div'), m = new Image(); d.className = 'pane'; m.alt = $('img', a).alt; m.draggable = false; d.appendChild(m); track.appendChild(d); imgs.push(m); });
  function load(i) { var a = list[i]; if (a && !imgs[i].src) { imgs[i].src = a.href; } }
  function place(anim, dx) { track.style.transition = anim && !calm ? 'transform .34s cubic-bezier(.2,.8,.2,1)' : 'none'; track.style.transform = 'translate3d(' + (-n * box.clientWidth + (dx || 0)) + 'px,0,0)'; }
  function zoom(anim) { var m = imgs[n]; m.style.transition = anim && !calm ? 'transform .26s cubic-bezier(.2,.8,.2,1)' : 'none'; m.style.transform = z === 1 ? 'none' : 'translate3d(' + px + 'px,' + py + 'px,0) scale(' + z + ')'; }
  function limit() { var m = imgs[n], w = box.clientWidth, h = box.clientHeight, mx = Math.max(0, (m.clientWidth * z - w) / 2), my = Math.max(0, (m.clientHeight * z - h) / 2); px = clamp(px, -mx, mx); py = clamp(py, -my, my); }
  function show(i, anim) { z = 1; px = py = 0; zoom(false); n = clamp(i, 0, list.length - 1); load(n); load(n + 1); load(n - 1); num.textContent = (n + 1) + ' / ' + list.length; $('#pv').disabled = n === 0; $('#nx').disabled = n === list.length - 1; place(anim); }
  function open(i, el) { if (isOpen) return; isOpen = true; from = el; box.hidden = false; show(i, false); root.classList.add('viewing'); if (!calm && box.animate) box.animate([{ opacity: 0 }, { opacity: 1 }], 180); try { history.pushState({ view: 1 }, ''); } catch (e) {} $('#cl').focus({ preventScroll: true }); }
  function shut() { if (!isOpen) return; isOpen = false; box.hidden = true; root.classList.remove('viewing'); if (from) from.focus({ preventScroll: true }); }
  function close() { if (history.state && history.state.view) history.back(); else shut(); }
  addEventListener('popstate', function () { shut(); });
  if (history.state && history.state.view) try { history.replaceState(null, ''); } catch (e) {}
  $$('a[data-photo]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); open(+a.getAttribute('data-photo'), a); }); });
  $('#cl').addEventListener('click', close); $('#pv').addEventListener('click', function () { show(n - 1, true); }); $('#nx').addEventListener('click', function () { show(n + 1, true); });
  addEventListener('keydown', function (e) { if (!isOpen) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') show(n + 1, true); else if (e.key === 'ArrowLeft') show(n - 1, true); else if (e.key === 'Tab') { var f = $$('button', box).filter(function (b) { return !b.disabled; }), k = f.indexOf(document.activeElement); e.preventDefault(); f[(k + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); } });
  addEventListener('resize', function () { if (isOpen) { limit(); place(false); zoom(false); } });
  var dist = function (e) { return Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }, tapAt = 0;
  function dbl(x, y) { if (z > 1) { z = 1; px = py = 0; } else { z = 2.4; px = (box.clientWidth / 2 - x) * (z - 1); py = (box.clientHeight / 2 - y) * (z - 1); limit(); } zoom(true); }
  box.addEventListener('touchstart', function (e) {
    if (e.target.closest('button')) { T = null; return; }
    if (e.touches.length === 2) T = { two: 1, d: dist(e), z: z, px: px, py: py, cx: (e.touches[0].clientX + e.touches[1].clientX) / 2 - box.clientWidth / 2, cy: (e.touches[0].clientY + e.touches[1].clientY) / 2 - box.clientHeight / 2 };
    else if (e.touches.length === 1) T = { x: e.touches[0].clientX, y: e.touches[0].clientY, px: px, py: py, t: Date.now(), dx: 0, dy: 0 };
  }, { passive: true });
  box.addEventListener('touchmove', function (e) {
    if (e.cancelable) e.preventDefault(); if (!T) return;
    if (T.two && e.touches.length === 2) { var nz = clamp(T.z * dist(e) / T.d, 1, 5); px = T.cx - (T.cx - T.px) * nz / T.z; py = T.cy - (T.cy - T.py) * nz / T.z; z = nz; limit(); zoom(false); return; }
    if (T.two) return; T.dx = e.touches[0].clientX - T.x; T.dy = e.touches[0].clientY - T.y;
    if (z > 1.01) { px = T.px + T.dx; py = T.py + T.dy; limit(); zoom(false); }
    else if (Math.abs(T.dy) > Math.abs(T.dx)) place(false, 0);
    else place(false, (n === 0 && T.dx > 0) || (n === list.length - 1 && T.dx < 0) ? T.dx * .25 : T.dx);
  }, { passive: false });
  box.addEventListener('touchend', function (e) {
    if (!T) return; if (T.two) { if (z < 1.05) { z = 1; px = py = 0; zoom(true); } T = null; return; }
    var t = T; T = null; if (Math.abs(t.dx) < 8 && Math.abs(t.dy) < 8) { var now = Date.now(); if (now - tapAt < 320) { dbl(t.x, t.y); tapAt = 0; } else tapAt = now; e.preventDefault(); return; }
    if (z > 1.01) return; if (Math.abs(t.dy) > Math.abs(t.dx)) { if (t.dy > 90) close(); return; }
    var w = box.clientWidth, d = t.dx < -w * .18 || (t.dx < -30 && Date.now() - t.t < 260) ? 1 : t.dx > w * .18 || (t.dx > 30 && Date.now() - t.t < 260) ? -1 : 0; if (n + d >= 0 && n + d < list.length && d) show(n + d, true); else place(true);
  });
  box.addEventListener('dblclick', function (e) { if (!e.target.closest('button')) dbl(e.clientX, e.clientY); });
  box.addEventListener('wheel', function (e) { e.preventDefault(); if (Date.now() - sx < 420 || Math.abs(e.deltaX) + Math.abs(e.deltaY) < 12) return; sx = Date.now(); show(n + ((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) > 0 ? 1 : -1), true); }, { passive: false });
}
})();
