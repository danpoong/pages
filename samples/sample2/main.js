/* 안지홍의 획 여덟 개에 ㅠ 하나를 더하면 황유진이 된다.
   화면에 있는 조각은 처음부터 끝까지 이 아홉 개뿐이고, 장면마다 다시 짜인다. */
(function () {
'use strict';
var root = document.documentElement;
var $ = function (s, el) { return (el || document).querySelector(s); };
var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
var lerp = function (a, b, t) { return a + (b - a) * t; };
var seg = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
var io = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

forms();
var viewer = makeViewer();

/* ── 무대를 열 수 있는지 먼저 확인하고, 안 되면 문서 그대로 둔다 ── */
var canvas = $('#c'), gl = null, prog, U = {};
try { gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); } catch (e) {}
if (/[?&]plain\b/.test(location.search)) gl = null;

var O1 = 0, A = 1, N = 2, J = 3, I = 4, H = 5, O = 6, O2 = 7, UU = 8;
var RANGE = [[0, 1], [1, 3], [3, 5], [5, 8], [8, 9], [9, 12], [12, 14], [14, 15], [15, 18]], PRIMS = 18;

if (!gl || !setupGL()) { root.classList.remove('wait'); root.classList.add('doc'); return; }
root.classList.remove('wait'); root.classList.add('stage');

function setupGL() {
  var vs = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var body = '';
  [5, 3, 2, 4, 0, 1, 6, 7, 8].forEach(function (i) {
    var r = RANGE[i];
    if (i === 2) return; // ㄴ은 시곗바늘이라 맨 위에 그린다
    body += one(r, i);
  });
  body += one(RANGE[2], 2);
  function one(r, i) {
    var f = function (p) { var s = ''; for (var k = r[0]; k < r[1]; k++) s = s ? 'min(' + s + ',prim(' + p + ',' + k + '))' : 'prim(' + p + ',' + k + ')'; return s; };
    return '{float z=Z[' + i + '];if(z>-.5){' +
      'if(soft>0.){float ds=' + f('p-vec2(.45,1.)*z') + '-G;col*=1.-soft*.34*(1.-smoothstep(-z*.9-1.,z*1.1+1.,ds));}' +
      'float d=' + f('p') + '-G;float cv=clamp(.5-d*R,0.,1.);' +
      'if(cv>0.){vec4 c=C[' + i + '];vec3 b=mix(c.rgb,ph,c.a);' +
      'vec2 g=vec2(dFdx(d),-dFdy(d));float l=dot(g/(length(g)+1e-5),vec2(-.6,-.8));' +
      'b+=soft*l*smoothstep(-2.4,-.2,d)*.17;' +
      'col=mix(col,b,cv*mix(1.,fr,c.a));}}}\n';
  }
  var fs = '#version 300 es\nprecision highp float;precision highp int;out vec4 o;' +
    'uniform vec4 Aa[' + PRIMS + '],Bb[' + PRIMS + '],C[9];uniform float Z[9];uniform vec2 S;uniform float R,G,soft,W,M,On;' +
    'uniform vec3 bgA,bgB;uniform vec4 MA,MB,RA,RB,F;uniform vec2 night;uniform sampler2D TA,TB;' +
    'float prim(vec2 p,int i){vec4 a=Aa[i],b=Bb[i];vec2 q=p-a.xy;q=vec2(q.x*b.x+q.y*b.y,q.y*b.x-q.x*b.y);' +
    'vec2 d=abs(q)-a.zw+b.z;float s=length(max(d,0.))+min(max(d.x,d.y),0.)-b.z;return b.w>0.?max(s,-(s+b.w)):s;}' +
    'float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}' +
    'vec3 city(vec2 u,vec3 c){float n=h1(floor(u*vec2(290.,199.)));float far=length((u-vec2(.53,.7))*vec2(1.4,.9))*.75;' +
    'float k=smoothstep(0.,.12,On*1.14-clamp(n*.45+far*.6,0.,1.));float l=max(c.r,max(c.g,c.b));' +
    'float two=1.-smoothstep(.75,1.,length((u-vec2(.47,.82))/vec2(.19,.24)));' +
    'float k0=smoothstep(0.,.5,On*1.5-far);return c*mix(1.,mix(.42,1.,k0)*mix(1.,mix(.2,1.,k),smoothstep(.3,.55,l)),1.-two);}' +
    'vec3 tex(sampler2D t,vec4 m,vec4 r,vec2 p,float ni){vec2 u=(p-m.xy)/m.zw;vec3 c=texture(t,(u-r.xy)/(r.zw-r.xy)).rgb;return ni>.5&&On<1.?city(u,c):c;}' +
    'void main(){vec2 p=vec2(gl_FragCoord.x,S.y*R-gl_FragCoord.y)/R;' +
    'vec3 col=mix(bgA,bgB,clamp((p.y-W)*R+.5,0.,1.));' +
    'vec3 ph=M<.001?tex(TA,MA,RA,p,night.x):M>.999?tex(TB,MB,RB,p,night.y):mix(tex(TA,MA,RA,p,night.x),tex(TB,MB,RB,p,night.y),M);' +
    'vec2 fa=clamp((p-F.xy)*R+.5,0.,1.)*clamp((F.zw-p)*R+.5,0.,1.);float fr=fa.x*fa.y;' +
    'if(soft<-.5){o=vec4(mix(col,ph,fr),1.);return;}\n' + body + 'o=vec4(col,1.);}';
  function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { if (window.console && !gl.isContextLost()) console.warn(gl.getProgramInfoLog(prog)); return false; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  'Aa Bb C Z S R G soft W M On bgA bgB MA MB RA RB F night TA TB'.split(' ').forEach(function (n) { U[n] = gl.getUniformLocation(prog, n) || gl.getUniformLocation(prog, n + '[0]'); });
  gl.uniform1i(U.TA, 0); gl.uniform1i(U.TB, 1);
  return true;
}

/* ── 색: 다섯 장의 사진에서 가져왔다 ── */
var hex = function (h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; };
var INK = hex('#16204a'), WHITE = hex('#ffffff'), PINK = hex('#f4b9c1'), GREEN = hex('#0f4334'), SKY = hex('#b9d5ea'), SUN = hex('#f5bd3d'), RED = hex('#f26d4c'), DUSK = hex('#dc9d22');

/* ── 화면 크기 ── */
var stage = $('#stage'), bar = $('#bar'), Wd = 0, Ht = 0, V = 0, wide = false, typing = false;

/* ── 사진 ── */
var SIZE = { night: 2324 / 1594, salon: 1.5, lap: 2 / 3, shades: 1.5, garden: 2 / 3 };
var TALL = { night: [.28, .80], salon: [.22, .88], shades: [.14, .76] };
var texs = {};
function photo(name) {
  var tall = !wide && TALL[name], key = name + (tall ? '-tall' : ''), t = texs[key];
  if (!t) {
    t = texs[key] = { ready: false, a: 0, tex: null, r: tall ? [tall[0], 0, tall[1], 1] : [0, 0, 1, 1], name: name };
    var im = new Image(), tries = 0;
    var url = tall ? '/assets/sample2/' + key + '.webp' : '/assets/photos/' + name + '-' + (SIZE[name] > 1 ? 1600 : wide || name === 'garden' ? 1568 : 1080) + '.webp';
    im.onload = function () {
      var up = function () {
        t.im = im; upload(t); t.ready = true; kick();
      };
      im.decode ? im.decode().then(up, up) : up();
    };
    im.onerror = function () { if (tries++ < 2) setTimeout(function () { im.src = url + '?r=' + tries; }, 800 * tries); };
    im.src = url;
  }
  return t;
}
function upload(t) {
  t.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, t.im);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
/* 사진의 (fx,fy)를 틀의 (ax,ay)에 두고 빈틈없이 덮는다. 반환: 사진 전체가 놓이는 자리 */
function cover(name, f, fx, fy, ax, ay, zoom) {
  var as = SIZE[name], fw = f[2] - f[0], fh = f[3] - f[1], h = Math.max(fh, fw / as) * (zoom || 1), w = h * as;
  return [clamp(f[0] + fw * ax - w * fx, f[2] - w, f[0]), clamp(f[1] + fh * ay - h * fy, f[3] - h, f[1]), w, h];
}

/* ── 조각의 기본꼴 ── */
function pc(x, y, w, h, t, o) {
  var p = { x: x, y: y, w: w, h: h, t: t, r: 0, s: 1, k: 0, q: 0, g: .2, c: INK, f: 0, show: 1 };
  if (o) for (var i in o) p[i] = o[i];
  return p;
}
var bx = function (x0, y0, x1, y1, t, o) { return pc((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, t, o); };

/* 음절 상자 안에 낱자를 앉힌다 */
function syl(kind, X, Y, W, H_, T, out) {
  var b = function (i, x0, y0, x1, y1, t) { out[i] = bx(X + x0 * W, Y + y0 * H_, X + x1 * W, Y + y1 * H_, t || T); };
  var th = Math.min(T, H_ * .19), tt = Math.min(th * .84, H_ * .1); // 획이 많은 홍·황은 받침 ㅇ의 구멍이 막히지 않게 가늘게
  if (kind === '안') { b(O1, 0, 0, .63, .60); b(A, .73, 0, 1, .65); b(N, .05, .685, .98, 1); }
  if (kind === '지') { b(J, 0, .02, .74, 1); out[I] = bx(X + W * .985 - T, Y, X + W * .985, Y + H_, T); }
  if (kind === '홍') { b(H, .1, 0, .9, .475, tt); b(O, 0, .505, 1, .685, tt); b(O2, .14, .715, .86, 1, tt); }
  if (kind === '황') { b(H, .02, 0, .66, .455, tt); b(O, 0, .485, .68, .665, tt); b(A, .745, 0, 1, .665, Math.min(T, tt * 1.2)); b(O2, .1, .70, .9, 1, tt); }
  if (kind === '유') { b(O1, .17, 0, .83, .53, th); b(UU, 0, .60, 1, 1, th); }
  if (kind === '진') { b(J, 0, .0, .74, .65); out[I] = bx(X + W * .985 - T, Y, X + W * .985, Y + H_ * .65, T); b(N, .05, .69, .985, 1); }
}
function name(which) {
  var out = [], s = which ? ['황', '유', '진'] : ['안', '지', '홍'];
  if (wide) {
    var w = Math.min(Wd * .27, V * .58), g = w * .17, h = Math.min(V * .66, w * 1.16), x = (Wd - w * 3 - g * 2) / 2, y = (V - h) / 2 + 26;
    s.forEach(function (k, i) { syl(k, x + i * (w + g), y, w, h, w * .125, out); });
  } else {
    var top = nameTop(), full = V - top - Math.max(14, V * .025), gg = Math.max(12, V * .026), wt = which ? [1.26, .89, .94] : [.95, .80, 1.32], sum = wt[0] + wt[1] + wt[2];
    var W = Math.min(Wd - 2 * Math.max(18, Wd * .06), full * .56), u = (full - gg * 2) / sum, yy = top;
    s.forEach(function (k, i) { syl(k, (Wd - W) / 2, yy, W, u * wt[i], Math.min(W * .118, u * .2), out); yy += u * wt[i] + gg; });
  }
  if (!which) out[UU] = pc(Wd * .5, -V * .25, wide ? V * .5 : Wd * .85, V * .13, Wd * .09, { r: -.5 });
  return out;
}
function nameTop() { return Math.max(66, V * .105); }
function away() { // 이번 장면에 나오지 않는 조각들이 물러나 있는 자리
  var out = [], t = 26, L = -90, Rr = Wd + 90;
  out[O1] = pc(L, V * .2, 80, 80, t); out[A] = pc(Rr, V * .25, 50, 130, t); out[N] = pc(L, V * .85, 110, 90, t);
  out[J] = pc(Rr, V * .9, 110, 100, t); out[I] = pc(Rr, V * .55, 26, 140, t); out[H] = pc(L, V * .5, 100, 110, t);
  out[O] = pc(L, V * .7, 110, 50, t); out[O2] = pc(Rr, V * .1, 80, 80, t); out[UU] = pc(Wd / 2, -120, 150, 110, t);
  return out;
}
/* ㅇ은 머리, ㅏ는 팔을 내민 몸 */
function pair(turn) {
  var out = away(), u = wide ? Math.min(V * .60, 520) : Math.min(V * .50, Wd * .98), gy = V * (wide ? .86 : .90), t = u * .135, bh = u * .67, hd = u * .29, arm = u * .335;
  var cx = Wd * (wide ? .69 : .5), gap = u * .035, hy = gy - bh - hd * .5 - u * .03, L, R_;
  if (!turn) { L = cx - gap / 2 - arm + t / 2; R_ = cx + gap / 2 + arm - t / 2; }
  else { var all = arm * 2 + u * .13; L = cx - all / 2 + t / 2; R_ = L + arm + u * .13; }
  out[A] = bx(L - t / 2, gy - bh, L - t / 2 + arm, gy, t);
  out[O1] = pc(L + u * .03, hy, hd, hd, hd * .30);
  out[O] = pc(turn ? R_ - t / 2 + arm / 2 : R_ + t / 2 - arm / 2, gy - bh / 2, bh, arm, t, { r: -Math.PI / 2, s: turn ? -1 : 1, c: WHITE }); // 몸은 그대로, 팔만 반대편으로 돈다
  out[O2] = pc(R_ + (turn ? 1 : -1) * u * .03, hy, hd, hd, hd * .30, { c: WHITE });
  out[I] = pc(Wd / 2, gy + t * .32, t * .64, Wd + 80, t * .64, { r: Math.PI / 2 });
  return out;
}
/* 두 몸이 나란히 붙으면 ㅠ가 된다 */
function walk() {
  var out = away(), u = wide ? Math.min(V * .60, 520) : Math.min(V * .50, Wd * .98), gy = V * (wide ? .86 : .90), t = u * .145, hd = u * .29, cx = Wd * (wide ? .69 : .5), half = u * .36, leg = u * .60;
  out[A] = pc(cx - half / 2, gy - leg / 2, leg, half + .6, t, { r: Math.PI / 2, leg: 1 });
  // ㅏ를 눕히면 ㅜ
  out[A].w = leg; out[A].h = half + .6;
  out[O] = pc(cx + half / 2, gy - leg / 2, half + .6, leg, t, { s: -1, leg: 1, c: WHITE });
  out[O1] = pc(cx - half * .5, gy - leg - hd * .5 - u * .035, hd, hd, hd * .30);
  out[O2] = pc(cx + half * .5, gy - leg - hd * .5 - u * .035, hd, hd, hd * .30, { c: WHITE });
  out[I] = pc(Wd / 2, gy + t * .3, t * .6, Wd + 80, t * .6, { r: Math.PI / 2 });
  out[H] = pc(Wd + 90, gy - u * .2, u * .3, u * .4, u * .085, { c: DUSK });
  out[J] = pc(Wd + 90, gy - u * .17, u * .34, u * .34, u * .095, { c: DUSK });
  return out;
}
/* 글자 사람이 사진 속 실제 두 사람 자리에 가서 선다 */
function onto(m, he, she) {
  var out = away(), at = function (q) { return [m[0] + q[0] * m[2], m[1] + q[1] * m[3]]; }, s = m[3];
  [[he, O1, A], [she, O2, O]].forEach(function (a) {
    var q = a[0]; if (!q) return; var c = at(q), d = q[2] * s, hh = d * 1.9;
    out[a[1]] = pc(c[0], c[1], d, d, d * .5);
    out[a[2]] = a[2] === A ? pc(c[0] + d * .12, c[1] + d * .62 + hh / 2, d * .8, hh, d * .42) : pc(c[0] - d * .12, c[1] + d * .62 + hh / 2, hh, d * .8, d * .42, { r: -Math.PI / 2, s: 1 });
  });
  out.forEach(function (p, i) { p.f = 1; if ([O1, A, O, O2].indexOf(i) < 0) p.x += p.x < Wd / 2 ? -Wd : Wd; }); // 나머지는 멀리 두어 사진이 두 사람에게서만 번지게
  return out;
}
function rectOf(el) { var a = el.getBoundingClientRect(), b = stage.getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.right - b.left, a.bottom - b.top]; }

function datePose() {
  var out = away(), c = rectOf($('#clock')), D = Math.min(c[2] - c[0], c[3] - c[1]), cx = (c[0] + c[2]) / 2, cy = (c[1] + c[3]) / 2, t = D * .1;
  out[O1] = pc(cx, cy, D, D, t);
  var up = D * .33, rt = D * .245, ht = t * .82; // ㄴ의 꺾인 점이 시계 한가운데. 긴 바늘은 12, 짧은 바늘은 3
  out[N] = bx(cx - ht / 2, cy - up, cx - ht / 2 + rt + ht / 2, cy + ht / 2, ht, { c: WHITE });
  var d = rectOf($('#d13')), dd = Math.min(d[3] - d[1], d[2] - d[0]) + 10;
  out[O2] = pc((d[0] + d[2]) / 2, (d[1] + d[3]) / 2, dd, dd, Math.max(3.5, dd * .11), { c: WHITE });
  return out;
}
function gatePose() { // ㅠ는 문이 되고, 나머지는 문을 향해 선다
  var out = away(), g = rectOf($('#gate')), h = g[3] - g[1], w = g[2] - g[0], gy = g[3] - 7, k = Math.min(h / 128, w / 330), t = 15 * k, gw = 122 * k, v = clamp(h / 128, k, k * 1.75);
  var gx = g[2] - gw / 2;
  out[UU] = pc(gx, gy - 59 * v, gw, 118 * v, 17 * k, { c: WHITE, g: .35 });
  out[O1] = pc(gx - 15.5 * k, gy - 15 * k, 30 * k, 30 * k, 9 * k, { c: PINK });
  out[O2] = pc(gx + 15.5 * k, gy - 15 * k, 30 * k, 30 * k, 9 * k, { c: PINK });
  var x = gx - gw / 2 - 12 * k, space = (x - g[0] - 126 * k) / 3;
  out[H] = pc(x - 19 * k, gy - 48 * v, 36 * k, 46 * v, 9 * k, { c: SUN });
  [[O, 38, 23, 9], [J, 36, 40, 10], [N, 29, 38, 10], [A, 23, 50, 10]].forEach(function (a) {
    out[a[0]] = pc(x - a[1] * k / 2, gy - a[2] * v / 2, a[1] * k, a[2] * v, a[3] * k, { c: SUN }); x -= a[1] * k + Math.min(space, 26 * k);
  });
  out[I] = pc(Wd / 2, gy + 3.500, 7, Wd + 80, 7, { r: Math.PI / 2, c: WHITE });
  return out;
}
var FR = [[I, 'night'], [A, 'lap'], [UU, 'garden'], [O1, 'salon'], [O2, 'shades']];
function albumPose() {
  var out = away();
  $$('#album a').forEach(function (a, i) { var r = rectOf(a); out[FR[i][0]] = bx(r[0], r[1], r[2], r[3], 20, { q: 1, c: [SKY, GREEN, PINK, SUN, WHITE][i] }); });
  return out;
}
function rowPose() {
  var out = [], g = rectOf($('#row')), w = g[2] - g[0], h = g[3] - g[1], k = w / 330, v = clamp(h / 42, .6 * k, 3.6 * k), gy = g[3], x = g[0] + 1;
  [[H, 34, 42, 7], [O, 38, 30, 9], [A, 22, 42, 9], [O2, 32, 32, 9], [O1, 32, 32, 9], [UU, 40, 32, 9], [J, 38, 36, 9], [I, 9, 42, 9], [N, 34, 36, 9]].forEach(function (a) {
    out[a[0]] = pc(x + a[1] * k / 2, gy - a[2] * v / 2, a[1] * k, a[2] * v, a[3] * k, { c: a[0] === UU ? WHITE : INK }); x += (a[1] + 6.200) * k;
  });
  return out;
}

/* ── 장면 ── */
var full = function () { return [0, 0, Wd, V]; };
var right = function (as) { return [Math.max(Wd * .42, Wd - V * as), 0, Wd, V]; };
var fillAll = function (o, f) { o.forEach(function (p) { p.f = f; }); return o; };
var scenes = [
  { id: 'name', bg: PINK, hold: 1700, pose: function () { var o = name(0); o[UU].c = WHITE; return o; } },
  { id: 'name', bg: GREEN, ph: 'garden', hold: 3000, slow: 1, map: function () { return wide ? cover('garden', full(), .5, 1, .5, 1) : cover('garden', full(), .42, 1, .5, 1, 2.36); },
    pose: function () { var o = fillAll(name(1), 1); o[UU].f = 0; o[UU].c = WHITE; return o; } },
  { id: 'garden', bg: GREEN, ph: 'garden', big: 1, hold: 2600, frame: full, map: function (f) { return cover('garden', f, .56, wide ? .47 : .5, .5, .5); },
    pose: function () { return fillAll(name(1), 1); } },
  { id: 'v1', bg: PINK, hold: 3000, pose: function () { return pair(0); } },
  { id: 'v2', bg: SKY, hold: 3400, pose: function () { return pair(1); } },
  { id: 'shades', bg: SKY, ph: 'shades', big: 1, hold: 2600, frame: full, map: function (f) { return cover('shades', f, .455, wide ? .42 : .5, .5, wide ? .44 : .5); },
    pose: function (m) { return onto(m, [.387, .19, .15], [.512, .19, .13]); } },
  { id: 'v3', bg: PINK, ph: 'lap', big: 1, hold: 3800, frame: function () { return wide ? right(.92) : full(); }, map: function (f) { return cover('lap', f, .52, wide ? .57 : .5, .5, .5); },
    pose: function (m) { return onto(m, [.60, .675, .1], [.565, .47, .12]); } },
  { id: 'v4', bg: SUN, hold: 4600, pose: walk },
  { id: 'v5', bg: SUN, ph: 'night', big: 1, hold: 6000, lights: 1, frame: full, map: function (f) { return wide ? cover('night', f, .5, 1, .5, 1) : cover('night', f, .47, .5, .5, .5); },
    pose: function (m) { return onto(m, [.541, .636, .042], [.522, .652, .036]); } },
  { id: 'family', bg: GREEN, ph: 'salon', big: 1, hold: 5000, frame: function () { return wide ? [Wd * .4, 0, Wd, V] : [0, 0, Wd, Math.round(rectOf($('#family .who'))[1]) - 22]; }, map: function (f) { return cover('salon', f, .545, .5, .5, .5); },
    pose: function (m) { return onto(m, [.614, .29, .12], [.513, .49, .13]); } },
  { id: 'date', bg: RED, hold: 0, pose: datePose },
  { id: 'place', bg: GREEN, hold: 0, pose: gatePose },
  { id: 'album', bg: INK, hold: 0, pose: albumPose },
  { id: 'guest', bg: PINK, hold: 0, pose: rowPose }
];
var idx = function (id) { for (var i = 0; i < scenes.length; i++) if (scenes[i].id === id) return i; return -1; };
scenes.forEach(function (s, i) { s.i = i; s.el = document.getElementById(s.id); });
var DATE = idx('date'), LAST = scenes.length - 1;

function measure() {
  var r = stage.getBoundingClientRect();
  Wd = r.width; Ht = r.height; V = Ht - bar.offsetHeight; wide = Wd > 760 && Wd > V * 1.05;
  root.classList.toggle('wide', wide);
  layoutAlbum();
  scenes.forEach(function (s) { s.f = s.frame ? s.frame() : [0, 0, Wd, V]; s.m = s.map ? s.map(s.f) : null; s.p = s.pose(s.m); });
}
function layoutAlbum() {
  var W = Wd - 24, g = 6, vh = V - 24, a = $$('#album a'), P = [];
  if (wide) {
    var h = Math.min((vh - g) / 2, (Math.min(W, 1300) - 2 * g) / (SIZE.night + 4 / 3), (Math.min(W, 1300) - g) / 3), w1 = h * (SIZE.night + 4 / 3) + 2 * g, x = (Wd - w1) / 2, y = (V - 2 * h - g) / 2;
    P = [[x, y, h * SIZE.night, h], [x + h * SIZE.night + g, y, h * 2 / 3, h], [x + h * (SIZE.night + 2 / 3) + 2 * g, y, h * 2 / 3, h]];
    var hw = (w1 - g) / 2, h2 = hw / 1.5; if (h2 > V - y - h - g - 8) { h2 = V - y - h - g - 8; hw = h2 * 1.5; }
    var x2 = (Wd - hw * 2 - g) / 2; P.push([x2, y + h + g, hw, h2], [x2 + hw + g, y + h + g, hw, h2]);
  } else {
    var w = Math.min(W, (vh - 2 * g) / (1 / SIZE.night + .75 + 1 / 3)), hf = (w - g) / 2, X = (Wd - w) / 2, hs = [w / SIZE.night, hf * 1.5, hf / 1.5], Y = (V - hs[0] - hs[1] - hs[2] - 2 * g) / 2;
    P = [[X, Y, w, hs[0]], [X, Y + hs[0] + g, hf, hs[1]], [X + hf + g, Y + hs[0] + g, hf, hs[1]], [X, Y + hs[0] + hs[1] + 2 * g, hf, hs[2]], [X + hf + g, Y + hs[0] + hs[1] + 2 * g, hf, hs[2]]];
  }
  a.forEach(function (e, i) { e.style.cssText = 'left:' + P[i][0] + 'px;top:' + P[i][1] + 'px;width:' + P[i][2] + 'px;height:' + P[i][3] + 'px'; });
}

/* ── 진행 상태: lo와 hi 사이의 q. 손가락이 직접 q를 움직인다 ── */
var st = { lo: 0, hi: 1, q: 0, goal: null, from: 0, t0: 0, dur: 1, ease: io }, cur = 0, queue = null, drag = null;
var bodies = [], live = 0, lights = 1, lightT = 0, grab = null;

function begin(a, b) { st.lo = Math.min(a, b); st.hi = Math.max(a, b); st.q = a < b ? 0 : 1; }
function duration(a, b) {
  var s = scenes[a], t = scenes[b];
  if (a + b === 1) return 2700;
  if (s.big && t.big) return 2000;
  if (s.big || t.big) return 1650;
  return 1350;
}
function run(goal, quick) {
  st.goal = goal; st.from = st.q; st.t0 = 0; st.quick = quick;
  var left = Math.abs(goal - st.q); st.dur = Math.max(260, duration(st.lo, st.hi) * Math.pow(left, .8) * (quick ? .42 : 1));
  st.ease = left < .97 ? function (t) { return 1 - Math.pow(1 - t, 2.4); } : io;
  kick();
}
function go(to, quick) {
  to = clamp(to, 0, LAST); if (typing) blurForm();
  if (calm) { if (to !== cur) { root.classList.add('blink'); setTimeout(function () { cur = to; begin(to, to === LAST ? to - 1 : to + 1); settle(); snap(); root.classList.remove('blink'); }, 130); } return; }
  if (st.goal === null && !drag) { if (to === cur) return; begin(cur, to); scenes[to].ph && photo(scenes[to].ph); run(to > cur ? 1 : 0, quick); mark(to); return; }
  if (to === st.hi) run(1, quick); else if (to === st.lo) run(0, quick);
  else { queue = to; if (st.goal !== null) run(Math.abs(to - st.hi) < Math.abs(to - st.lo) ? 1 : 0, true); }
  mark(to);
}
function dest() { return queue !== null ? queue : st.goal === null ? cur : st.goal ? st.hi : st.lo; }
function step(d, quick) { var to = dest() + d; if (to > LAST) to = 0; go(Math.max(0, to), quick || st.goal !== null); }
function settle() {
  st.goal = null; paintText(); mark(cur);
  scenes.forEach(function (s) { var on = s.el === scenes[cur].el; if ('inert' in s.el) s.el.inert = !on; s.el.setAttribute('aria-hidden', !on); s.el.classList.toggle('on', on); });
  [1, 2, -1].forEach(function (d) { var s = scenes[cur + d]; if (s && s.ph) photo(s.ph); });
  if (scenes[cur].id === 'album' || scenes[cur + 1] && scenes[cur + 1].id === 'album') warmAlbum();
  live = 0; schedule();
}
function mark(i) {
  var id = scenes[i].id;
  $$('#bar a').forEach(function (a) { var on = a.getAttribute('href') === '#' + id; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
  $('#next').setAttribute('aria-label', i === LAST ? '처음으로' : '다음'); $('#next').classList.toggle('back', i === LAST);
}

/* ── 글: 색지가 올라오는 선을 따라 드러난다 ── */
function textAt(s) { // 0 = 아래로 덮임, 1 = 다 보임, 2 = 위로 덮임
  if (s.i !== st.lo && s.i !== st.hi) return [0, 0];
  var L = scenes[st.lo], Hh = scenes[st.hi], q = st.q;
  if (L.el === Hh.el) return [0, 1];
  var plain = !L.big && !Hh.big, w = 1 - io(seg(q, .06, .94));
  if (s === L) return plain ? [0, w] : [0, 1 - io(seg(q, 0, L.big ? .34 : .5))];
  return plain ? [w, 1] : [1 - io(seg(q, Hh.big ? .66 : .5, 1)), 1];
}
function paintText() {
  var done = [];
  scenes.forEach(function (s) {
    if (done.indexOf(s.el) >= 0) return;
    if (s.i !== st.lo && s.i !== st.hi && scenes.some(function (o) { return o.el === s.el && (o.i === st.lo || o.i === st.hi); })) return;
    done.push(s.el);
    var r = textAt(s), e = s.el, on = r[1] - r[0] > .002;
    e.style.visibility = on ? 'visible' : 'hidden';
    var clip = on && (r[0] > 0 || r[1] < 1) ? 'inset(' + (r[0] * 100).toFixed(2) + '% 0 ' + ((1 - r[1]) * 100).toFixed(2) + '% 0)' : 'none';
    e.style.webkitClipPath = clip; e.style.clipPath = clip;
  });
  root.style.setProperty('--fg', st.hi === 1 && st.q > .86 || st.lo === 1 && st.q < .5 ? '#fff' : '#16204a');
}

/* ── 목표 자세 ── */
var FULL = 0;
function target(time) {
  var L = scenes[st.lo], Hh = scenes[st.hi], q = st.q, a = L.p, b = Hh.p, out = [], T = {};
  FULL = Math.sqrt(Wd * Wd + V * V);
  var both = L.big && Hh.big, a0 = both ? .26 : L.big ? .36 : 0, b1 = both ? .74 : Hh.big ? .66 : 1;
  T.G = 0;
  if (L.big) T.G = Math.max(T.G, FULL * Math.pow(1 - seg(q, 0, both ? .4 : .52), 2.6));
  if (Hh.big) T.G = Math.max(T.G, FULL * Math.pow(seg(q, both ? .6 : .48, 1), 2.6));
  var slow = L.i === 0 && Hh.i === 1;
  for (var i = 0; i < 9; i++) {
    var ord = slow ? [5, 2, 6, 3.4, 3.4, 0, 0, 0, 8][i] / 8 : ((i * 5) % 9) / 8, sp = slow ? .42 : .24, u0 = lerp(a0, b1, ord * sp), u1 = lerp(a0, b1, ord * sp + (1 - sp)), u = io(seg(q, u0, u1));
    var x = a[i], y = b[i], arc = Math.sin(Math.PI * u) * (i % 2 ? 1 : -1) * Math.min(60, Math.abs(y.y - x.y) * .16 + Math.abs(y.x - x.x) * .1);
    var o = { w: lerp(x.w, y.w, u), h: lerp(x.h, y.h, u), t: lerp(x.t, y.t, u), r: lerp(x.r, y.r, u), s: lerp(x.s, y.s, u), q: lerp(x.q, y.q, u), g: lerp(x.g, y.g, u), k: 0 };
    o.x = lerp(x.x, y.x, u) + arc; o.y = lerp(x.y, y.y, u);
    o.lift = Math.sin(Math.PI * u);
    if (slow && i === UU) { o.r = lerp(-.5, 0, u); }
    if (L.id === 'date' || Hh.id === 'date') if (i === N) o.r += Math.PI * 2 * (Hh.id === 'date' ? u - 1 : u);
    o.c = [lerp(x.c[0], y.c[0], u), lerp(x.c[1], y.c[1], u), lerp(x.c[2], y.c[2], u)]; o.f = lerp(x.f, y.f, u);
    out.push(o);
  }
  if (L.id === 'v4') alive(out, (1 - seg(q, 0, .3)), time); else if (Hh.id === 'v4') alive(out, seg(q, .7, 1), time);
  T.p = out;
  T.M = L.ph && Hh.ph ? seg(q, L.ph === Hh.ph ? .02 : .44, L.ph === Hh.ph ? .9 : .56) : L.ph ? 0 : 1;
  T.W = L.big ? -10 : Hh.big ? V + 10 : V * (1 - io(seg(q, .06, .94))) ;
  return T;
}
var walkFor = 0;
function alive(o, w, time) { // 함께 걷기
  if (calm) w = 0;
  var fade = clamp((14 - walkFor) / 1.5, 0, 1), a = time * 5.4, k = w * fade, u = o[A].w;
  o[A].k = Math.sin(a) * .34 * k; o[O].k = -Math.sin(a) * .34 * k;
  var bob = Math.abs(Math.cos(a)) * u * .035 * k - u * .035 * k * .2;
  [A, O].forEach(function (i) { o[i].y += bob * .6; });
  o[O1].y += bob + Math.sin(a * 2) * 1.2 * k; o[O2].y += bob - Math.sin(a * 2) * 1.2 * k;
  o[O1].x += Math.sin(a) * 1.4 * k; o[O2].x += Math.sin(a) * 1.4 * k;
  var span = Wd + 220; // 곁을 지나가는 것들
  if (k > .02) [H, J].forEach(function (i, n) { o[i].x = lerp(o[i].x, Wd + 110 - ((time * 62 + n * span / 2 + 40) % span), k > .5 ? 1 : 0); o[i].hard = 1; });
}

/* ── 물리: 조각마다 무게가 조금씩 다른 용수철 ── */
var K = ['x', 'y', 'w', 'h', 't', 'r', 's', 'q', 'g'];
function snap() { var T = target(clock); bodies = T.p.map(function (p) { var b = { v: {}, z: 5, imp: 0 }; K.forEach(function (k) { b[k] = p[k]; b.v[k] = 0; }); b.k = p.k; return b; }); kick(); }
function sim(T, dt) {
  var move = 0, n = Math.max(1, Math.ceil(dt / .009)), h = dt / n;
  for (var i = 0; i < 9; i++) {
    var b = bodies[i], p = T.p[i], om = 21 + ((i * 7) % 5) * 2.2, sp = 0;
    var tx = p.x, ty = p.y, lift = 0;
    if (grab) {
      if (grab.i === i) { tx = grab.x + grab.dx; ty = grab.y + grab.dy; lift = 16; }
      else { var ex = p.x - grab.x, ey = p.y - grab.y, d = Math.sqrt(ex * ex + ey * ey) + 1, f = Math.max(0, 1 - d / 190) * 46 * grab.e; tx += ex / d * f; ty += ey / d * f; }
    }
    if (p.hard && Math.abs(b.x - tx) > Wd * .7) { b.x = tx; b.v.x = 0; }
    for (var s = 0; s < n; s++) for (var j = 0; j < K.length; j++) {
      var k = K[j], g = k === 'x' ? tx : k === 'y' ? ty : p[k], z = k === 'x' || k === 'y' || k === 'r' ? .62 : .95, w = grab && grab.i === i && j < 2 ? 34 : om;
      b.v[k] += (w * w * (g - b[k]) - 2 * z * w * b.v[k]) * h; b[k] += b.v[k] * h;
    }
    b.k = p.k; b.c = p.c; b.f = p.f;
    K.forEach(function (k) { var c = k === 'r' || k === 's' || k === 'q' || k === 'g' ? 120 : 1; sp = Math.max(sp, Math.abs(b.v[k]) * c, Math.abs((k === 'x' ? tx : k === 'y' ? ty : p[k]) - b[k]) * c * 4); });
    var zt = 5 + p.lift * 9 + lift; b.z += (zt - b.z) * Math.min(1, dt * 14);
    if (Math.abs(zt - b.z) > .1) sp = Math.max(sp, 2);
    move = Math.max(move, sp);
  }
  return move;
}
function poke(x, y, f) {
  bodies.forEach(function (b, i) { var dx = b.x - x, dy = b.y - y, d = Math.sqrt(dx * dx + dy * dy) + 20, e = f * Math.max(0, 1 - d / (V * .55)); b.v.x += dx / d * e * 520; b.v.y += dy / d * e * 520; b.v.r += (i % 2 ? 1 : -1) * e * 3.2; });
  kick();
}
function hop(i, f) { var b = bodies[i]; b.v.y -= f; b.v.r += (i % 2 ? 1 : -1) * f * .008; kick(); }

/* ── 조각 → 도형 열여덟 개 ── */
var Af = new Float32Array(PRIMS * 4), Bf = new Float32Array(PRIMS * 4), Cf = new Float32Array(36), Zf = new Float32Array(9);
function shapes(b, i) {
  var w = Math.max(b.w, 1), h = Math.max(b.h, 1), t = Math.min(b.t, w, h), o = [];
  var L = -w / 2, T = -h / 2, R = w / 2, B = h / 2;
  var rc = function (x0, y0, x1, y1) { o.push([(x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, 0]); };
  var ln = function (x0, y0, x1, y1, t) { var dx = x1 - x0, dy = y1 - y0; o.push([(x0 + x1) / 2, (y0 + y1) / 2, Math.sqrt(dx * dx + dy * dy) / 2, t / 2, Math.atan2(dy, dx), 0, 0]); };
  var ring = function (x0, y0, x1, y1) { o.push([(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 0, Math.min(x1 - x0, y1 - y0) / 2, t]); };
  if (i === O1 || i === O2) ring(L, T, R, B);
  else if (i === I) rc(L, T, R, B);
  else if (i === N) { rc(L, T, L + t, B); rc(L, B - t, R, B); }
  else if (i === A || i === O) {
    // ㅏ와 ㅗ는 같은 꼴이다. 기둥에서 한 획이 나온다 (s: 어느 쪽으로, k: 걸을 때 다리의 각)
    if (i === A) { rc(L, T, L + t, B); stub(L + t / 2, 0, w - t / 2, 0); }
    else { var yb = b.s >= 0 ? B - t / 2 : lerp(B - t / 2, T + t / 2, Math.min(1, -b.s * 1)); yb = lerp(T + t / 2, B - t / 2, (b.s + 1) / 2); rc(L, yb - t / 2, R, yb + t / 2); stub(0, yb, (h - t / 2) * Math.abs(b.s), b.s >= 0 ? -Math.PI / 2 : Math.PI / 2); }
  }
  else if (i === UU) { rc(L, T, R, T + t); rc(-w * b.g - t / 2, T + t * .5, -w * b.g + t / 2, B); rc(w * b.g - t / 2, T + t * .5, w * b.g + t / 2, B); }
  else if (i === J) { rc(L, T, R, T + t); ln(0, T + t * .55, L + t * .42, B - t * .36, t); ln(0, T + t * .55, R - t * .42, B - t * .36, t); }
  else if (i === H) { var g = Math.max(2, h * .05), t2 = Math.min(t, h * .19); rc(-w * .2, T, w * .2, T + t2); rc(L, T + t2 + g, R, T + t2 * 2 + g); ring(L + w * .1, T + t2 * 2 + g * 2, R - w * .1, B); o[2][6] = t2; }
  function stub(x, y, len, an) { an += b.k; o.push([x + Math.cos(an) * len / 2, y + Math.sin(an) * len / 2, len / 2, t / 2, an, 0, 0]); }
  if (b.q > .001) o.forEach(function (p) { p[0] = lerp(p[0], 0, b.q); p[1] = lerp(p[1], 0, b.q); p[2] = lerp(p[2], w / 2, b.q); p[3] = lerp(p[3], h / 2, b.q); p[4] = lerp(p[4], 0, b.q); p[5] = lerp(p[5], 0, b.q); if (p[6]) p[6] = lerp(p[6], Math.min(w, h) / 2 + 1, b.q); });
  return o;
}
function pack() {
  for (var i = 0; i < 9; i++) {
    var b = bodies[i], sh = shapes(b, i), cr = Math.cos(b.r), sr = Math.sin(b.r), reach = Math.sqrt(b.w * b.w + b.h * b.h) / 2 + 40;
    var off = b.x < -reach || b.x > Wd + reach || b.y < -reach || b.y > V + reach;
    for (var j = 0; j < sh.length; j++) {
      var p = sh[j], n = (RANGE[i][0] + j) * 4, an = b.r + p[4];
      Af[n] = b.x + p[0] * cr - p[1] * sr; Af[n + 1] = b.y + p[0] * sr + p[1] * cr; Af[n + 2] = p[2]; Af[n + 3] = p[3];
      Bf[n] = Math.cos(an); Bf[n + 1] = Math.sin(an); Bf[n + 2] = p[5] || Math.min(2, p[2], p[3]); Bf[n + 3] = p[6];
    }
    Zf[i] = off ? -1 : b.z;
    Cf.set(b.c, i * 4); Cf[i * 4 + 3] = b.f;
  }
}
function hit(x, y) {
  for (var i = 8; i >= 0; i--) { var b = bodies[i], dx = x - b.x, dy = y - b.y, c = Math.cos(b.r), s = Math.sin(b.r), u = dx * c + dy * s, v = dy * c - dx * s; if (Math.abs(u) < b.w / 2 + 8 && Math.abs(v) < b.h / 2 + 8 && Math.abs(b.w) < Wd) return i; }
  return -1;
}

/* ── 그리기 ── */
var ratio = 1, cap = Math.min(window.devicePixelRatio || 1, 2), raf = 0, last = 0, clock = 0, slowN = 0, frames = 0, still = 0;
function size() { var w = Math.round(Wd * cap), h = Math.round(V * cap); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); } canvas.style.height = V + 'px'; ratio = cap; }
function bind(unit, t) { gl.activeTexture(unit ? gl.TEXTURE1 : gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t && t.tex || blank); }
var blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([22, 32, 74]));

function draw(T, dt) {
  var L = scenes[st.lo], Hh = scenes[st.hi], a = L.ph ? photo(L.ph) : null, b = Hh.ph ? photo(Hh.ph) : null, busy = 0;
  if (!a) a = b; if (!b) b = a;
  var ma = L.m || Hh.m || [0, 0, 1, 1], mb = Hh.m || L.m || ma, M = T.M;
  if (L.ph && L.ph === Hh.ph) { var e = io(M); ma = mb = ma.map(function (v, i) { return lerp(ma[i], mb[i], e); }); M = 0; }
  [a, b].forEach(function (t) { if (t && t.ready && t.a < 1) { t.a = calm ? 1 : Math.min(1, t.a + dt * 2.2); busy = 1; } });
  pack();
  var fa = a ? a.a : 0, fb = b ? b.a : 0, fade = lerp(fa, fb, M);
  if (fade < 1) for (var i = 0; i < 9; i++) Cf[i * 4 + 3] *= fade;
  var full_ = T.G >= FULL * .999 && fade >= 1;
  var f = L.big && (!Hh.big || st.q < .5) ? L.f : Hh.big ? Hh.f : [-1e4, -1e4, 1e4, 1e4];
  var soft = clamp(1 - T.G / 14, 0, 1);
  gl.uniform4fv(U.Aa, Af); gl.uniform4fv(U.Bb, Bf); gl.uniform4fv(U.C, Cf); gl.uniform1fv(U.Z, Zf);
  gl.uniform2f(U.S, Wd, canvas.height / ratio); gl.uniform1f(U.R, ratio); gl.uniform1f(U.G, T.G); gl.uniform1f(U.soft, full_ ? -1 : soft); gl.uniform1f(U.W, T.W); gl.uniform1f(U.M, M);
  var ga = L.bg, gb = Hh.bg, part = function (s) { return s.big && (s.f[0] > 1 || s.f[3] < V - 1); }, mixc = function (t) { return L.bg.map(function (v, i) { return lerp(v, Hh.bg[i], t); }); };
  if (part(L)) ga = gb = mixc(seg(st.q, .04, .4)); // 사진이 화면을 다 덮지 않는 장면은 어느 쪽에서 들어와도 제 바탕색으로 멈춘다
  else if (part(Hh) && !L.big) ga = gb = mixc(seg(st.q, .5, .85));
  gl.uniform3fv(U.bgA, ga); gl.uniform3fv(U.bgB, gb);
  gl.uniform4fv(U.MA, ma); gl.uniform4fv(U.MB, mb); gl.uniform4fv(U.RA, a ? a.r : [0, 0, 1, 1]); gl.uniform4fv(U.RB, b ? b.r : [0, 0, 1, 1]); gl.uniform4fv(U.F, f);
  gl.uniform2f(U.night, L.lights || !L.ph && Hh.lights ? 1 : 0, Hh.lights ? 1 : 0); gl.uniform1f(U.On, lights);
  bind(0, a); bind(1, b);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return busy;
}
function frame(now) {
  raf = 0; if (document.hidden) { last = 0; return; }
  var real = last ? (now - last) / 1000 : .016, dt = Math.min(real, .05); last = now; clock += dt;
  if (st.goal !== null) {
    st.t0 += dt * 1000; var t = clamp(st.t0 / st.dur, 0, 1); st.q = lerp(st.from, st.goal, st.ease(t));
    if (t >= 1) { cur = st.goal ? st.hi : st.lo; st.goal = null; if (queue !== null && queue !== cur) { var to = queue; queue = null; begin(cur, to); run(to > cur ? 1 : 0, true); } else { queue = null; settle(); } }
    paintText();
  } else if (drag && drag.nav) paintText();
  var near = Math.max(scenes[st.lo].lights ? 1 - st.q : 0, scenes[st.hi].lights ? st.q : 0), busy = st.goal !== null || (drag && drag.nav) || grab ? 1 : 0;
  if (near > .55 && !calm) { if (lightT < 1) { lightT = Math.min(1, lightT + dt / 3.4); busy = 1; } } else if (near < .4) lightT = calm ? 1 : 0;
  lights = lightT < 1 ? 1 - Math.pow(1 - lightT, 1.4) : 1;
  var walking = scenes[cur].id === 'v4' && !calm || (st.goal !== null && (scenes[st.lo].id === 'v4' || scenes[st.hi].id === 'v4'));
  if (walking) { walkFor += dt; if (walkFor < 14) busy = 1; } else walkFor = 0;
  var T = target(clock), mv = sim(T, dt); if (mv > 1.2) busy = 1;
  if (draw(T, dt)) busy = 1;
  /* 느린 기기에서는 해상도를 한 단계씩 낮춘다 */
  if (busy && real < .2) { frames++; if (real > .026) slowN++; if (frames > 45) { if (slowN > 24 && cap > 1.05) { cap = Math.max(1, cap - .35); size(); } frames = slowN = 0; } }
  still = busy ? 0 : still + 1;
  if (still < 3) raf = requestAnimationFrame(frame); else last = 0;
}
function kick() { still = 0; if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }

/* ── 가만히 보는 사람에게는 날짜까지 저절로 흘러간다. 한 번이라도 만지면 멈춘다 ── */
var auto = !calm, timer = 0;
function schedule() { clearTimeout(timer); if (auto && cur < DATE && !document.hidden) timer = setTimeout(function () { if (auto && st.goal === null && !drag) step(1); }, scenes[cur].hold); }
function touched() { auto = false; clearTimeout(timer); }

/* ── 손가락 ── */
var busyEl = function (t) { return t.closest && t.closest('a,button,input,textarea,label,summary'); };
function room(t, dy) { // 안쪽에서 더 읽을 글이 남아 있으면 화면을 넘기지 않는다
  for (var e = t; e && e !== stage; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) { if (dy < 0 ? e.scrollTop + e.clientHeight < e.scrollHeight - 2 : e.scrollTop > 1) return true; }
  return false;
}
function down(x, y, t) {
  touched(); drag = { x: x, y: y, x0: x, y0: y, t0: performance.now(), target: t, last: [], nav: false, base: 0 };
  if (!busyEl(t) && st.goal === null && !scenes[cur].big && cur < 5 + 3) { var i = hit(x, y); if (i >= 0) { drag.piece = i; drag.hold = setTimeout(function () { if (drag && !drag.nav) pick(); }, 260); } }
}
function pick() { if (drag.piece === undefined || calm) return; clearTimeout(drag.hold); var b = bodies[drag.piece]; grab = { i: drag.piece, x: drag.x, y: drag.y, dx: b.x - drag.x, dy: b.y - drag.y, e: 1 }; drag.moved = true; if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {} kick(); }
function moveTo(x, y) { // true면 브라우저 기본 동작을 막는다
  var d = drag; if (!d) return false; var dx = x - d.x0, dy = y - d.y0; d.x = x; d.y = y; d.last.push([performance.now(), y, x]); if (d.last.length > 6) d.last.shift();
  if (grab) { grab.x = x; grab.y = y; kick(); return true; }
  if (d.free) return false;
  if (!d.nav) {
    if (Math.abs(dx) < 9 && Math.abs(dy) < 9) return false;
    clearTimeout(d.hold); d.moved = true;
    if (Math.abs(dx) > Math.abs(dy) * 1.15) { if (d.piece !== undefined && d.x0 > 26 && d.x0 < Wd - 26) { pick(); return true; } d.free = true; return false; }
    if (typing || room(d.target, dy)) { d.free = true; return false; }
    if (calm) { d.free = true; d.calm = dy; return true; }
    d.nav = true; d.y0 = y; dy = 0;
    if (st.goal !== null) { d.base = st.q; d.mid = st.goal; d.then = queue; st.goal = null; }
    else { d.fresh = true; }
    queue = null;
  }
  if (d.fresh) { if (Math.abs(dy) < 2) return true; var up = dy < 0; var to = cur + (up ? 1 : -1); d.edge = to < 0 || to > LAST; if (!d.edge) { begin(cur, to); d.base = st.q; } d.fresh = false; }
  if (d.edge) { bodies.forEach(function (b, i) { b.v.y += dy * .5 * (1 + (i % 3) * .3) * .12; }); kick(); return true; }
  var q = d.base - dy / (V * .82);
  /* 되돌리다가 지금 장면을 지나치면 반대편 장면으로 이어진다 */
  if (q < 0 && st.lo === cur && cur > 0) { begin(cur - 1, cur); st.q = 1; d.base = 1; d.y0 = y; q = 1; }
  else if (q > 1 && st.hi === cur && cur < LAST) { begin(cur, cur + 1); st.q = 0; d.base = 0; d.y0 = y; q = 0; }
  st.q = clamp(q, 0, 1); kick(); return true;
}
function up(cancel) {
  var d = drag; if (!d) return; drag = null; clearTimeout(d.hold);
  if (grab) { grab = null; kick(); return; }
  if (d.calm) { step(d.calm < 0 ? 1 : -1); return; }
  if (d.nav) {
    if (d.edge || d.fresh) { kick(); return; }
    var l = d.last, a = l[0], b = l[l.length - 1], v = l.length > 1 && performance.now() - b[0] < 80 ? (b[1] - a[1]) / Math.max(8, b[0] - a[0]) : 0;
    var was = cur === st.lo ? 0 : cur === st.hi ? 1 : st.q, g = Math.abs(v) > .28 ? (v < 0 ? 1 : 0) : Math.abs(st.q - was) > .22 ? (st.q > was ? 1 : 0) : was;
    g = g >= .5 ? 1 : 0;
    if (d.mid === g && Math.abs(v) > .28) { // 넘어가는 도중에 같은 쪽으로 또 넘기면 그만큼 더 간다
      queue = clamp((d.then !== null ? d.then : g ? st.hi : st.lo) + (g ? 1 : -1), 0, LAST); run(g, true); mark(queue); return;
    }
    run(g, false); mark(g ? st.hi : st.lo); return;
  }
  if (!cancel && !d.moved && !busyEl(d.target) && !typing && performance.now() - d.t0 < 500 && (scenes[cur].i < 8 || st.goal !== null) && !inPanel(d.target)) { poke(d.x, d.y, .7); step(1); }
}
function inPanel(t) { return t.closest('#date,#place,#album,#guest'); }
stage.addEventListener('touchstart', function (e) { if (e.touches.length > 1) { up(true); return; } var t = e.touches[0]; down(t.clientX, t.clientY, e.target); }, { passive: true });
stage.addEventListener('touchmove', function (e) { if (e.touches.length > 1) return; var t = e.touches[0]; if (moveTo(t.clientX, t.clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
stage.addEventListener('touchend', function () { var d = drag; up(false); if (d) lastTouch = Date.now(); });
stage.addEventListener('touchcancel', function () { up(true); });
var lastTouch = 0, swallow = false;
stage.addEventListener('mousedown', function (e) { if (e.button || Date.now() - lastTouch < 800) return; swallow = false; down(e.clientX, e.clientY, e.target); });
window.addEventListener('mousemove', function (e) { if (drag && Date.now() - lastTouch > 800) { if (!(e.buttons & 1)) { up(true); return; } moveTo(e.clientX, e.clientY); } });
window.addEventListener('mouseup', function () { if (drag && Date.now() - lastTouch > 800) { swallow = !!drag.moved; up(false); } });
stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
stage.addEventListener('click', function (e) { if (swallow) { e.preventDefault(); e.stopPropagation(); swallow = false; } }, true);
var wheelAt = 0, wheelSum = 0, wheelLock = 0;
stage.addEventListener('wheel', function (e) {
  if (e.ctrlKey) return; touched(); if (room(e.target, -e.deltaY)) { wheelLock = e.timeStamp + 250; return; } e.preventDefault();
  var now = e.timeStamp; if (now - wheelAt > 160) wheelSum = 0; wheelAt = now;
  if (now < wheelLock) return; wheelSum += e.deltaY * (e.deltaMode ? 30 : 1);
  if (Math.abs(wheelSum) > 40) { step(wheelSum > 0 ? 1 : dest() > 0 ? -1 : 0, false); wheelSum = 0; wheelLock = now + 620; }
}, { passive: false });
addEventListener('keydown', function (e) {
  if (viewer.open() || e.altKey || e.ctrlKey || e.metaKey) return; var t = e.target, k = e.key; touched();
  if (/INPUT|TEXTAREA/.test(t.tagName)) return; if ((k === ' ' || k === 'Enter') && busyEl(t)) return;
  var d = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ' ': 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[k];
  if (t.getAttribute('role') === 'tab' && /Left|Right/.test(k)) return;
  if (d) { e.preventDefault(); if (d < 0 && dest() === 0) return; step(d); } else if (k === 'Home') go(0); else if (k === 'End') go(LAST);
});
bar.addEventListener('click', function (e) { var a = e.target.closest('a'); touched(); if (a) { e.preventDefault(); go(idx(a.getAttribute('href').slice(1))); } else if (e.target.closest('#next')) step(1); });
bar.addEventListener('touchmove', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });

/* ── 방명록에 글을 쓰면 조각들이 하나씩 뛴다 ── */
var tapN = 0;
$('#guest').addEventListener('input', function () { hop([H, O, A, O2, O1, UU, J, I, N][tapN++ % 9], 210); });
document.addEventListener('guest:sent', function () { [H, O, A, O2, O1, UU, J, I, N].forEach(function (i, n) { setTimeout(function () { hop(i, 420); }, n * 70); }); });
$('#guest').addEventListener('focusin', function (e) { if (/INPUT|TEXTAREA/.test(e.target.tagName)) { typing = true; root.classList.add('typing'); setTimeout(function () { if (e.target.scrollIntoView) e.target.scrollIntoView({ block: 'center' }); }, 320); } });
$('#guest').addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) return; typing = false; root.classList.remove('typing'); window.scrollTo(0, 0); $('#guest').scrollTop = 0; relayout(); }, 60); });
function blurForm() { var a = document.activeElement; if (a && a.blur) a.blur(); typing = false; root.classList.remove('typing'); }

function relayout() { if (typing) return; var w0 = Wd; measure(); size(); if (Math.abs(w0 - Wd) > 2) snap(); paintText(); kick(); }
/* 글의 높이가 바뀌거나 안쪽이 밀리면 조각도 제자리를 다시 잡는다 */
$('#place').addEventListener('click', function () { setTimeout(relayout, 30); setTimeout(relayout, 260); });
['date', 'place', 'guest'].forEach(function (id) { document.getElementById(id).addEventListener('scroll', function () { if (typing) return; var c = scenes[idx(id)]; c.p = c.pose(c.m); if (cur === c.i && st.goal === null && !(drag && drag.nav)) snap(); }, { passive: true }); });
addEventListener('resize', relayout); addEventListener('orientationchange', function () { setTimeout(relayout, 250); });
document.addEventListener('visibilitychange', function () { if (document.hidden) clearTimeout(timer); else { last = 0; kick(); schedule(); } });
addEventListener('pageshow', function () { kick(); });
canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); raf = 1; });
canvas.addEventListener('webglcontextrestored', function () { location.reload(); });

function warmAlbum() { $$('#album img[data-src]').forEach(function (m) { m.src = m.getAttribute('data-src'); m.removeAttribute('data-src'); }); }
document.addEventListener('viewer', function (e) { touched(); });

begin(0, 1); measure(); size(); lightT = 1; snap(); settle();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
var h = idx(location.hash.slice(1)); if (h > 0) { auto = false; cur = h; begin(h, h === LAST ? h - 1 : h + 1); snap(); settle(); }
if (/[?&]t=1/.test(location.search)) window.__s2 = { shapes: shapes, st: st, go: go, cur: function () { return cur; }, idle: function () { return !raf; }, cap: function () { return cap; }, bodies: function () { return bodies; } };

/* ═════════ 아래는 무대가 없어도 그대로 쓰는 기능들 ═════════ */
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
  /* 교통편 탭 */
  var tabs = $$('.way h3'), list = $('.ways'), bar = document.createElement('div'); bar.className = 'tabs'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', '교통편');
  var btn = tabs.map(function (h, i) { var b = document.createElement('button'), p = h.parentNode; b.type = 'button'; b.textContent = h.textContent; b.id = 'tab' + i; p.id = 'way' + i; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', p.id); p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); bar.appendChild(b);
    b.addEventListener('click', function () { sel(i); }); b.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); sel((i + d + 4) % 4); btn[(i + d + 4) % 4].focus(); } }); return b; });
  function sel(n) { btn.forEach(function (b, i) { b.setAttribute('aria-selected', i === n); b.tabIndex = i === n ? 0 : -1; tabs[i].parentNode.classList.toggle('on', i === n); }); }
  list.parentNode.insertBefore(bar, list); list.classList.add('tabbed'); sel(0);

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
      pending = null; status.textContent = '덕담을 잘 받았어요. 따뜻한 마음 고맙습니다!'; document.dispatchEvent(new CustomEvent('guest:sent'));
    } catch (err) { status.textContent = '아직 저장을 확인하지 못했어요. 적은 글은 그대로 있으니 다시 눌러 주세요.'; }
    finally { clearTimeout(timeout); button.disabled = false; }
  });
}

/* ── 사진 크게 보기: 넘기기, 두 손가락·두 번 눌러 확대, 뒤로가기로 닫기 ── */
function makeViewer() {
  var list = $$('#album a'), box = $('#view'), track = $('#track'), num = $('#num'), n = 0, isOpen = false, z = 1, px = 0, py = 0, from = null, imgs = [], T = null, sx = 0;
  list.forEach(function (a) { var d = document.createElement('div'), m = new Image(); d.className = 'pane'; m.alt = $('img', a).alt; m.draggable = false; d.appendChild(m); track.appendChild(d); imgs.push(m); });
  function load(i) { var a = list[i]; if (a && !imgs[i].src) { imgs[i].src = a.href; } }
  function place(anim, dx) { track.style.transition = anim && !calm ? 'transform .34s cubic-bezier(.2,.8,.2,1)' : 'none'; track.style.transform = 'translate3d(' + (-n * box.clientWidth + (dx || 0)) + 'px,0,0)'; }
  function zoom(anim) { var m = imgs[n]; m.style.transition = anim && !calm ? 'transform .26s cubic-bezier(.2,.8,.2,1)' : 'none'; m.style.transform = z === 1 ? 'none' : 'translate3d(' + px + 'px,' + py + 'px,0) scale(' + z + ')'; }
  function limit() { var m = imgs[n], w = box.clientWidth, h = box.clientHeight, mx = Math.max(0, (m.clientWidth * z - w) / 2), my = Math.max(0, (m.clientHeight * z - h) / 2); px = clamp(px, -mx, mx); py = clamp(py, -my, my); }
  function show(i, anim) { z = 1; px = py = 0; zoom(false); n = clamp(i, 0, list.length - 1); load(n); load(n + 1); load(n - 1); num.textContent = (n + 1) + ' / ' + list.length; $('#pv').disabled = n === 0; $('#nx').disabled = n === list.length - 1; place(anim); }
  function open(i, el) { if (isOpen) return; isOpen = true; from = el; box.hidden = false; show(i, false); root.classList.add('viewing'); if (!calm && box.animate) box.animate([{ opacity: 0 }, { opacity: 1 }], 180); try { history.pushState({ view: 1 }, ''); } catch (e) {} $('#cl').focus({ preventScroll: true }); document.dispatchEvent(new CustomEvent('viewer')); }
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
  return { open: function () { return isOpen; } };
}
})();
