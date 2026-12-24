/* BeatReply, maquette « Liquide ».
   One canvas behind the page. Pass 1 draws 33 copper strings that change shape
   (wave, vinyl, tracks, dial) and floating dust into a texture. Pass 2 puts it
   on screen and bends it through every glass panel of the page. */
(function () {
  'use strict';

  var N = 33, SEG = 640, MAX = 24;

  var SHAPES = `
  uniform float T, asp, beat;
  uniform vec4 W;        // wave: y, amplitude, spread, brightness
  uniform vec4 V;        // vinyl: x, y, radius, tilt
  uniform vec4 R0;       // tracks: y of the 3 lanes, half height of a lane
  uniform vec2 R1;       // tracks: playhead x, sideways travel
  uniform vec4 K;        // dial: x, y, radius, tone 0..2
  uniform vec2 cam;
  uniform vec3 hit[4];   // clicks: x, age, strength
  const float PI = 3.14159265;

  float env(float x, float g) {
    float a = sin(x * 2.3 + g * 1.7), b = sin(x * 6.1 + g * 2.3), c = sin(x * 15.0 + g * 4.0);
    return .05 + (.22 + .78 * a * a) * (.30 + .70 * b * b) * (.30 + .70 * c * c);
  }
  vec3 wave(float u, float i, out float br) {
    float k = (i - 16.0) / 3.0;
    float x = (u * 2.0 - 1.0) * (asp * 1.25 + .2);
    float s = x / asp * .5 + .5, q = clamp(.34 + asp * .42, .5, 1.);
    float y = W.x - k * .031 * W.z
      + (sin(s * 7.5 * q - T * .55 + i * .035) * .36 + sin(s * 13.0 * q + T * .35) * .07) * W.y
      + sin(s * 3.0 + T * .22 + i * .06) * .05 * W.y;
    y += beat * .05 * sin(s * 24.0 - T * 5.0 + i * .12) * W.y;
    for (int h = 0; h < 4; h++) {
      float d = abs(s - hit[h].x), e = smoothstep(0., .4, hit[h].y);
      y += sin(d * 14. - hit[h].y * 8.) * exp(-hit[h].y * 1.5) * exp(-pow((d - hit[h].y * .2) * 3.5, 2.)) * .14 * hit[h].z * e;
    }
    float z = sin(s * 4.2 * q + T * .3 + i * .075) * .62;
    br = W.w * (.5 + .5 * sin(s * 5.0 - T * .5 + i * .09)) + W.w * .28;
    return vec3(x, y, z);
  }
  vec3 vinyl(float u, float i, out float br) {
    float a = u * 2.0 * PI;
    float r = V.z * (.27 + .73 * pow(i / 32.0, .92));
    r += r * .0019 * sin(a * 46.0 + T * 9.0 + i * 2.0) * (.2 + beat * .8);
    vec2 p = vec2(cos(a), sin(a)) * r;
    float c = cos(V.w), s = sin(V.w);
    float l = pow(abs(cos(a - .75 + sin(T * .3) * .12)), 14.0) + .55 * pow(abs(cos(a + .62)), 22.0);
    br = .13 + 1.15 * l + .12 * sin(a * 3.0 + i * .9 - T * 2.2);
    return vec3(V.x + p.x, V.y + p.y * c + sin(T * .5) * .012, p.y * s);
  }
  vec3 tracks(float u, float i, out float br) {
    float g = floor(i / 11.0), j = (mod(i, 11.0) - 5.0) / 5.0;
    float x = (u * 2.0 - 1.0) * (asp * 1.05 + .1);
    float y = (g < .5 ? R0.x : g < 1.5 ? R0.y : R0.z);
    y += j * env(x * 1.6 + R1.y, g) * R0.w;
    float d = R1.x - x;
    br = mix(.2, .72, smoothstep(-.01, .03, d)) + 1.1 * exp(-abs(d) * 9.0);
    return vec3(x, y, j * .05);
  }
  vec3 dial(float u, float i, out float br) {
    float a = u * 2.0 * PI, k = i / 32.0;
    float f = 1.0 - smoothstep(0., 1., K.w), n = 1.0 - smoothstep(0., 1., abs(K.w - 1.0));
    float amp = f * 1.0 + n * .42 + .03;
    float w = (sin(a * 3.0 + T * 1.5 + k * .9) * .60 + sin(a * 5.0 - T * 1.1 + k * 1.3) * .34 + sin(a * 9.0 + T * 2.0) * .06 * f) * amp;
    float r = K.z * (1.16 + k * 1.5 + w * .25 * (.15 + k));
    br = (1.0 - k * .82) * (.42 + .58 * pow(abs(cos(a * .5 - T * .22 - k)), 3.0));
    return vec3(K.x + cos(a) * r, K.y + sin(a) * r, w * .35 * k);
  }
  vec3 one(int s, float u, float i, out float br) {
    if (s == 0) return wave(u, i, br);
    if (s == 1) return vinyl(u, i, br);
    if (s == 2) return tracks(u, i, br);
    return dial(u, i, br);
  }
  vec3 eye(vec3 p) {
    float f = 2.6 / (2.6 + p.z);
    return vec3((p.xy + cam * (p.z + .25) * .5) * f, p.z);
  }`;

  var LINE_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 at;   // u, side
  uniform int A, B;
  uniform float m, px;               // px: one CSS pixel in clip height
  out float vS, vB, vW;
  ${SHAPES}
  vec3 at3(float u, float i, out float br) {
    float a, b;
    vec3 p = one(A, u, i, a);
    if (m <= 0.0) { br = a; return p; }
    vec3 q = one(B, u, i, b);
    // Each string leaves a little after the one before, from one end to the other.
    float w = clamp(m * 1.7 - (i / 32.0) * .35 - u * .35, 0., 1.);
    w = w * w * (3.0 - 2.0 * w);
    br = mix(a, b, w) * mix(1., smoothstep(0., .10, min(u, 1. - u)), smoothstep(0., .12, w) * smoothstep(1., .88, w));
    vec3 r = mix(p, q, w);
    r.z += sin(w * PI) * .35 * sin(u * 6.0 + i * .2);
    return r;
  }
  void main() {
    float i = float(gl_InstanceID), u = at.x, br, bb;
    vec3 p = eye(at3(u, i, br));
    vec3 q = eye(at3(u + .0012, i, bb));
    vec2 d = normalize(q.xy - p.xy + vec2(1e-6, 0.));
    vec2 n = vec2(-d.y, d.x);
    float lead = mod(i, 3.0) == 1.0 ? 1.0 : .34;
    if (i == 16.0) lead = 1.7;
    bool flatLines = (A == 0 && m < .5) || (B == 0 && m >= .5);
    if (!flatLines) lead = .62 + .38 * step(1.5, mod(i, 4.0));
    vW = .62 + abs(p.z + .05) * 2.3;        // out of focus when far or near
    vB = br * lead / (.55 + vW * .62);
    vS = at.y;
    vec2 c = p.xy + n * at.y * 13.0 * px;
    gl_Position = vec4(c.x / asp, c.y, 0., 1.);
  }`;
  var LINE_FS = `#version 300 es
  precision highp float;
  in float vS, vB, vW; out vec4 o;
  uniform float gain;
  void main() {
    float d = abs(vS) * 13.0;
    float core = exp(-d * d / (vW * vW));
    float glow = exp(-d * .42) * .13 + exp(-d * d * .02) * .035;
    float edge = smoothstep(13.0, 9.0, d);
    o = vec4((vec3(1., .855, .70) * core + vec3(1., .47, .19) * glow * edge) * vB * gain, 1.);
  }`;

  var DISC_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec2 at;
  uniform float px;
  out vec2 q;
  ${SHAPES}
  void main() {
    float a = at.x * 2.0 * PI, r = at.y * 1.015;
    q = vec2(cos(a), sin(a)) * r;
    vec2 p = q * V.z;
    vec3 e = eye(vec3(V.x + p.x, V.y + p.y * cos(V.w) + sin(T * .5) * .012, p.y * sin(V.w)));
    gl_Position = vec4(e.x / asp, e.y, 0., 1.);
  }`;
  var DISC_FS = `#version 300 es
  precision highp float;
  in vec2 q; out vec4 o; uniform float show, T;
  void main() {
    float r = length(q), a = atan(q.y, q.x);
    float sheen = pow(abs(cos(a - .75)), 10.0) * .085 + pow(abs(cos(a + .62)), 16.0) * .04;
    vec3 c = vec3(.030, .024, .020) + vec3(1., .62, .36) * sheen * smoothstep(.2, .5, r);
    float sp = a - T * 1.1;
    if (r < .235) {
      float g = .5 + .5 * sin(sp * 1.0);
      c = mix(vec3(.42, .21, .10), vec3(.98, .73, .50), .28 + .55 * g) * (.55 + r * 1.9);
      c *= 1.0 - .5 * smoothstep(.006, .0, abs(r - .165)) - .35 * smoothstep(.004, .0, abs(r - .10));
      c = mix(c, vec3(.03), smoothstep(.022, .017, r));
      // A notch on the label shows the record turning.
      c = mix(c, vec3(.12, .06, .03), smoothstep(.035, .025, abs(r - .132)) * smoothstep(.22, .17, abs(mod(sp + 3.14159, 6.28318) - 3.14159)));
    }
    float edge = smoothstep(1.013, 1.004, r);
    o = vec4(c, 1.) * edge * show;
  }`;

  var DUST_VS = `#version 300 es
  precision highp float;
  uniform float T, asp, px, travel; uniform vec2 cam; out float b;
  float h(float n) { return fract(sin(n * 91.345) * 47453.545); }
  void main() {
    float i = float(gl_VertexID);
    float z = h(i) * 1.6 - .5;
    vec2 p = vec2((h(i + 7.) * 2. - 1.) * asp * 1.3, h(i + 13.) * 2.6 - 1.3);
    p.x += sin(T * .13 + i) * .06;
    p.y = mod(p.y + T * .012 * (1. + h(i + 3.)) + travel * (1.2 - z) * .5 + 1.3, 2.6) - 1.3;
    float f = 2.6 / (2.6 + z);
    p = (p + cam * z * .6) * f;
    float coc = abs(z) * 9.0;
    gl_PointSize = (1.6 + coc) / px * .0024;
    b = (.35 + .65 * h(i + 21.)) * (.6 + .4 * sin(T * .7 + i * 2.)) / (1. + coc * coc * .10);
    gl_Position = vec4(p.x / asp, p.y, 0., 1.);
  }`;
  var DUST_FS = `#version 300 es
  precision highp float; in float b; out vec4 o;
  void main() { float d = length(gl_PointCoord - .5) * 2.; o = vec4(vec3(1., .74, .5) * b * smoothstep(1., .35, d) * .55, 1.); }`;

  var QUAD_VS = `#version 300 es
  void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;
  var BACK_FS = `#version 300 es
  precision highp float; out vec4 o;
  uniform vec2 res; uniform vec4 glow; uniform float T, one; uniform vec4 head;
  void main() {
    vec2 p = (gl_FragCoord.xy / res * 2. - 1.) * vec2(res.x / res.y, 1.);
    float a = exp(-dot(p - glow.xy, p - glow.xy) * 1.15);
    vec2 g2 = glow.xy * vec2(-.7, -.5) + vec2(sin(T * .1) * .2, .1);
    float b = exp(-dot(p - g2, p - g2) * 1.9);
    o = vec4(vec3(.040, .035, .031) + vec3(.245, .100, .036) * a * glow.z + vec3(.105, .046, .022) * b * glow.w, 1.);
    float d = abs(gl_FragCoord.x - head.x) / one, y = gl_FragCoord.y / res.y;
    float in_ = smoothstep(head.y, head.y + .10, y) * smoothstep(head.z, head.z - .10, y) * head.w;
    o.rgb += (vec3(1., .86, .70) * smoothstep(1.3, .5, d) + vec3(1., .47, .19) * (exp(-d * .22) * .34 + exp(-d * .035) * .10)) * in_;
  }`;

  var GLASS_FS = `#version 300 es
  precision highp float; out vec4 o;
  uniform sampler2D tex; uniform vec2 res; uniform float dpr, T; uniform int count;
  uniform vec4 P[${MAX}], Q[${MAX}]; uniform float lit[${MAX}], dense[${MAX}];
  uniform sampler2D mark; uniform vec4 M; uniform float mo;
  uniform vec4 X[8]; uniform float xo[8]; uniform int veils;
  float sd(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
  vec3 soft(vec2 uv, float l) {
    vec2 s = exp2(l) * .8 / res;
    return textureLod(tex, uv, l).rgb * .28
      + (textureLod(tex, uv + s, l).rgb + textureLod(tex, uv - s, l).rgb + textureLod(tex, uv + vec2(s.x, -s.y), l).rgb + textureLod(tex, uv + vec2(-s.x, s.y), l).rgb) * .18;
  }
  // d: distance to the edge (negative inside); n: which way the edge faces,
  // in the panel; wn: the same on the screen; up: 0 at the bottom, 1 on top.
  vec3 lens(vec2 f, vec2 base, float d, vec2 n, vec2 wn, float bevel, float k, float up, float dense, float glow, float copper) {
    float top = step(1., dense); dense -= top;
    float x = 1. - clamp(-d / bevel, 0., 1.);
    // Straight in the middle, strongly bent close to the rim.
    float bend = x * x * x;
    vec2 to = base - wn * bend * k, sp = wn * bend * k * .13;
    float l = mix(2.6 + dense * 1.9 + top, .4 + top * 3.4, smoothstep(.12, .75, x)) + log2(dpr);
    vec3 g = soft(to / res, max(l - .6, 0.));
    g.r = mix(g.r, textureLod(tex, (to - sp) / res, max(l - 1., 0.)).r, x);
    g.b = mix(g.b, textureLod(tex, (to + sp) / res, max(l - 1., 0.)).b, x);
    g *= 1.32;
    g = mix(g, vec3(.060, .047, .038), dense * (1. - x * .72));
    g += vec3(1., .93, .86) * (.016 + .040 * up * up);
    g += vec3(1., .56, .28) * glow * (.12 + .20 * bend + .08 * up);
    vec3 cu = mix(vec3(.86, .56, .34), vec3(1., .80, .61), up) + g * .22;
    g = mix(g, cu, copper * .93);
    float ln = dot(n, normalize(vec2(-.55, .84)));
    float rim = smoothstep(1.7, .2, abs(d / dpr + 1.05));
    float spec = .15 + 1.0 * pow(max(ln, 0.), 2.2) + .55 * pow(max(-ln, 0.), 3.);
    g += vec3(1., .90, .80) * rim * spec * (.70 + .3 * min(glow, 1.5));
    g += vec3(1., .88, .76) * pow(x, 7.) * .17 * (.35 + max(ln, 0.));
    return g;
  }
  void main() {
    vec2 f = gl_FragCoord.xy, uv = f / res;
    vec3 c = textureLod(tex, uv, 0.).rgb;
    // Behind a text the strings go out of focus.
    float v = 0.;
    for (int i = 0; i < veils; i++) {
      float d = sd(f - X[i].xy, X[i].zw, min(X[i].w, 40. * dpr));
      v = max(v, xo[i] * smoothstep(84. * dpr, -8. * dpr, d));
    }
    if (v > 0.) {
      vec3 far = soft(uv, 5.2 + log2(dpr)) * .5 + soft(uv, 4.2 + log2(dpr)) * .5;
      c = mix(c, mix(textureLod(tex, uv, v * 3.2).rgb, far * .95, smoothstep(.25, .85, v)), smoothstep(0., .5, v));
    }
    if (M.z > 0. && mo > 0.) {
      vec2 q = (f - M.xy) / M.zw;
      if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) {
        vec2 e = 1.6 / vec2(textureSize(mark, 0));
        float s = M.z / float(textureSize(mark, 0).x);
        float d = texture(mark, q).r * s;
        vec2 n = vec2(texture(mark, q + vec2(e.x, 0.)).r - texture(mark, q - vec2(e.x, 0.)).r, texture(mark, q + vec2(0., e.y)).r - texture(mark, q - vec2(0., e.y)).r);
        n /= max(length(n), 1e-4);
        float box = smoothstep(0., 13. * dpr, min(min(q.x, 1. - q.x) * M.z, min(q.y, 1. - q.y) * M.w));
        c *= 1. - .5 * mo * box * exp(-max(texture(mark, q + vec2(0., 14. * dpr / M.w)).r * s, 0.) / (20. * dpr));
        if (d < 1.) {
          float r = M.w * .062;
          vec3 g = lens(f, f, d, n, n, r, r * 2.6, clamp(q.y * 1.25 - .1, 0., 1.), .10, .55, 0.);
          g = g * 1.12 + vec3(1., .66, .40) * .035;
          g = mix(min(g, .50 + (1. - exp(-max(g - .50, 0.) * 1.5)) * vec3(.46, .36, .27)), g, smoothstep(-3.2 * dpr, -1.2 * dpr, d));
          c = mix(c, g, clamp(.5 - d, 0., 1.) * mo);
        }
      }
    }
    for (int i = 0; i < count; i++) {
      vec2 p = f - P[i].xy, b = P[i].zw;
      if (abs(p.x) > b.x + b.y + 90. * dpr || abs(p.y) > b.x + b.y + 110. * dpr) continue;
      float ca = cos(Q[i].y), sa = sin(Q[i].y);
      p = mat2(ca, -sa, sa, ca) * p;
      float r = min(Q[i].x, min(b.x, b.y)), op = Q[i].z;
      float d = sd(p, b, r);
      if (d > 1.) {
        float s = max(sd(p + vec2(0., 20. * dpr), b, r), 0.);
        c *= 1. - .46 * op * exp(-s / (26. * dpr));
        c += vec3(1., .5, .22) * lit[i] * op * .10 * exp(-d / (30. * dpr));
        continue;
      }
      vec2 q = abs(p) - b + r;
      vec2 n = (q.x > 0. && q.y > 0.) ? normalize(q) : (q.x > q.y ? vec2(1., 0.) : vec2(0., 1.));
      n *= vec2(p.x < 0. ? -1. : 1., p.y < 0. ? -1. : 1.);
      vec2 wn = mat2(ca, sa, -sa, ca) * n;
      float bevel = min(max(r, 14. * dpr), min(b.x, b.y) * .92) * (1. - fract(dense[i]) * .42);
      vec3 g = lens(f, P[i].xy + (f - P[i].xy) * .965, d, n, wn, bevel, min(64. * dpr, min(b.x, b.y) * 1.25) * (1. - fract(dense[i]) * .3), p.y / b.y * .5 + .5, dense[i], lit[i], Q[i].w);
      if (dense[i] >= 1.) {
        float x = 1. - clamp(-d / bevel, 0., 1.), up = p.y / b.y * .5 + .5;
        vec3 on = c * .92 + vec3(1., .93, .86) * (.030 + .030 * up) + vec3(1., .52, .24) * lit[i] * (.105 + .06 * up);
        g = mix(on, g, smoothstep(.35, 1., x) * .85);
      }
      c = mix(c, g, clamp(.5 - d, 0., 1.) * op);
    }
    float noise = fract(52.9829189 * fract(dot(f, vec2(.06711056, .00583715))));
    o = vec4(c + (noise - .5) / 170., 1.);
  }`;

  function program(gl, vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var h = gl.createShader(s[0]);
      gl.shaderSource(h, s[1]); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); }
    return { p: p, u: u };
  }

  window.BeatScene = function (canvas) {
    var gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    var line = program(gl, LINE_VS, LINE_FS), disc = program(gl, DISC_VS, DISC_FS), dust = program(gl, DUST_VS, DUST_FS);
    var back = program(gl, QUAD_VS, BACK_FS), glass = program(gl, QUAD_VS, GLASS_FS);

    var strip = new Float32Array((SEG + 1) * 4), i;
    for (i = 0; i <= SEG; i++) strip.set([i / SEG, -1, i / SEG, 1], i * 4);
    var fan = new Float32Array(97 * 4);
    for (i = 0; i <= 96; i++) fan.set([i / 96, 0, i / 96, 1], i * 4);
    function buffer(data) {
      var v = gl.createVertexArray(); gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      return v;
    }
    var vLine = buffer(strip), vDisc = buffer(fan), vNone = gl.createVertexArray();
    var tex = gl.createTexture(), fbo = gl.createFramebuffer(), w = 0, h = 0, dpr = 1;

    function resize(cw, ch, ratio) {
      if (Math.round(cw * ratio) === w && Math.round(ch * ratio) === h) return;
      dpr = ratio; w = canvas.width = Math.round(cw * dpr); h = canvas.height = Math.round(ch * dpr);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }

    function shapes(g, s) {
      gl.uniform1f(g.u.T, s.t); gl.uniform1f(g.u.asp, w / h); gl.uniform1f(g.u.px, 2 * dpr / h);
      gl.uniform1f(g.u.beat, s.beat); gl.uniform4fv(g.u.W, s.W); gl.uniform4fv(g.u.V, s.V);
      gl.uniform4fv(g.u.R0, s.R0); gl.uniform2fv(g.u.R1, s.R1); gl.uniform4fv(g.u.K, s.K);
      gl.uniform2fv(g.u.cam, s.cam); gl.uniform3fv(g.u.hit, s.hits);
    }

    var P = new Float32Array(MAX * 4), Q = new Float32Array(MAX * 4), L = new Float32Array(MAX), D = new Float32Array(MAX), X = new Float32Array(32), XO = new Float32Array(8), markTex = null;
    function draw(s, panes, veils) {
      gl.viewport(0, 0, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.disable(gl.BLEND);
      gl.useProgram(back.p); gl.bindVertexArray(vNone);
      gl.uniform2f(back.u.res, w, h); gl.uniform4fv(back.u.glow, s.glow); gl.uniform1f(back.u.T, s.t);
      gl.uniform1f(back.u.one, dpr); gl.uniform4f(back.u.head, s.head[0] * dpr, s.head[1], s.head[2], s.head[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      var show = (s.A === 1 ? 1 - s.m : 0) + (s.B === 1 ? s.m : 0);
      show = Math.max(0, Math.min(1, show * 2.2 - 1.2));
      if (show > 0) {
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(disc.p); shapes(disc, s); gl.uniform1f(disc.u.show, show);
        gl.bindVertexArray(vDisc); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 97 * 2);
      }
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(line.p); shapes(line, s);
      gl.uniform1i(line.u.A, s.A); gl.uniform1i(line.u.B, s.B); gl.uniform1f(line.u.m, s.m);
      gl.uniform1f(line.u.gain, s.gain);
      gl.bindVertexArray(vLine); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, N);
      gl.useProgram(dust.p); gl.bindVertexArray(vNone);
      gl.uniform1f(dust.u.T, s.t); gl.uniform1f(dust.u.asp, w / h); gl.uniform1f(dust.u.px, 2 * dpr / h);
      gl.uniform2fv(dust.u.cam, s.cam); gl.uniform1f(dust.u.travel, s.travel);
      gl.drawArrays(gl.POINTS, 0, 90);
      gl.disable(gl.BLEND);

      gl.bindTexture(gl.TEXTURE_2D, tex); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(glass.p);
      var n = Math.min(panes.length, MAX);
      for (var i = 0; i < n; i++) {
        var p = panes[i];
        P.set([p.x * dpr, h - p.y * dpr, p.w * dpr / 2, p.h * dpr / 2], i * 4);
        Q.set([p.r * dpr, -p.rot, p.o, p.copper], i * 4); L[i] = p.lit; D[i] = p.dense;
      }
      var vn = Math.min(veils.length, 8);
      for (i = 0; i < vn; i++) { var v = veils[i]; X.set([v.x * dpr, h - v.y * dpr, v.w * dpr / 2, v.h * dpr / 2], i * 4); XO[i] = v.o; }
      gl.uniform1i(glass.u.veils, vn); gl.uniform4fv(glass.u.X, X); gl.uniform1fv(glass.u.xo, XO);
      gl.uniform1i(glass.u.tex, 0); gl.uniform2f(glass.u.res, w, h); gl.uniform1f(glass.u.dpr, dpr);
      gl.uniform1i(glass.u.count, n); gl.uniform4fv(glass.u.P, P); gl.uniform4fv(glass.u.Q, Q); gl.uniform1fv(glass.u.lit, L); gl.uniform1fv(glass.u.dense, D);
      gl.uniform1i(glass.u.mark, 1); gl.uniform1f(glass.u.mo, markTex && s.mark ? s.mark.o : 0);
      if (markTex && s.mark) {
        gl.uniform4f(glass.u.M, s.mark.x * dpr, h - (s.mark.y + s.mark.h) * dpr, s.mark.w * dpr, s.mark.h * dpr);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, markTex); gl.activeTexture(gl.TEXTURE0);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // The signature: a word turned into a map of distances to its outline, so
    // its letters can bend the strings like the panels do. Returns width / height.
    function setMark(word) {
      var size = 250, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      var font = '700 ' + size + 'px Arial, Helvetica, sans-serif', gap = -.062 * size, pad = 14;
      x.font = font;
      var wide = pad * 2 - gap, ch;
      for (ch of word) wide += x.measureText(ch).width + gap;
      c.width = Math.ceil(wide); c.height = Math.ceil(size * .98) + pad;
      x.font = font; x.fillStyle = '#fff';
      var at = pad; for (ch of word) { x.fillText(ch, at, pad + size * .735); at += x.measureText(ch).width + gap; }
      var cw = c.width, hh = c.height, px = x.getImageData(0, 0, cw, hh).data, n = cw * hh, INF = 1e9;
      var inside = new Float64Array(n), out = new Float64Array(n), k;
      for (k = 0; k < n; k++) {
        var a = px[k * 4 + 3] / 255;
        out[k] = a >= 1 ? 0 : a <= 0 ? INF : Math.pow(Math.max(0, .5 - a), 2);
        inside[k] = a <= 0 ? 0 : a >= 1 ? INF : Math.pow(Math.max(0, a - .5), 2);
      }
      function pass(f, start, step, len) {       // Felzenszwalb and Huttenlocher, one line
        var v = new Int32Array(len), z = new Float64Array(len + 1), g = new Float64Array(len), q, r, m = 0;
        for (q = 0; q < len; q++) g[q] = f[start + q * step];
        v[0] = 0; z[0] = -INF; z[1] = INF;
        for (q = 1; q < len; q++) {
          do { r = v[m]; var t = (g[q] - g[r] + q * q - r * r) / (q - r) / 2; } while (t <= z[m] && --m > -1);
          m++; v[m] = q; z[m] = t; z[m + 1] = INF;
        }
        for (q = 0, m = 0; q < len; q++) { while (z[m + 1] < q) m++; r = v[m]; f[start + q * step] = g[r] + (q - r) * (q - r); }
      }
      [inside, out].forEach(function (f) { var i; for (i = 0; i < cw; i++) pass(f, i, cw, hh); for (i = 0; i < hh; i++) pass(f, i * cw, 1, cw); });
      var dist = new Float32Array(n);
      for (k = 0; k < n; k++) { var row = hh - 1 - Math.floor(k / cw); dist[row * cw + k % cw] = Math.sqrt(out[k]) - Math.sqrt(inside[k]); }
      markTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, markTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, cw, hh, 0, gl.RED, gl.FLOAT, dist);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (o) { gl.texParameteri(gl.TEXTURE_2D, o[0], o[1]); });
      gl.activeTexture(gl.TEXTURE0);
      return cw / hh;
    }
    return { resize: resize, draw: draw, setMark: setMark };
  };
})();
