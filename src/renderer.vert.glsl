#version 300 es

uniform lowp int k;
uniform mat4 pr, vw, md;
uniform vec3 l, tr[128];
uniform vec4 h;

out vec4 a, u;
out vec3 w;

/** hash */
float hs(vec2 p) {
  p=fract(p*vec2(23.3,56.2));
  p+=dot(p,p+45.32);
  return fract(p.x*p.y);
}

/** noise */
float ns(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  return mix(
    mix(hs(i), hs(i + vec2(1, 0)), f.x),
    mix(hs(i + vec2(0, 1)), hs(i + 1.), f.x),
    f.y
  );
}

/** fractal noise */
float fr(vec2 p) {
  float h = .5 * ns(p/37.);
  h += .25 * ns(p/19.+7.);
  return h + .1 * ns(p/9.+3.);
}

void main() {
  vec4 t;
  vec3 p;
  a = vec4(1);
  u = vec4(0,0,0,1);
  vec2 g = vec2(gl_VertexID >> 1, gl_InstanceID + (gl_VertexID & 1)) / l.y;

  /*sky*/
  if (k == 0) {
    p = vec3(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., .999);
    mat3 iv = transpose(mat3(vw));
    // Keep this unnormalized: interpolation then reconstructs the exact ray per fragment.
    w = -iv * vw[3].xyz + iv * vec3(
      (pr[2][0] - p.x * pr[2][3]) / pr[0][0],
      (pr[2][1] - p.y * pr[2][3]) / pr[1][1],
      -1.
    ) * 400.;
    u.x = l.x;
    gl_Position = vec4(p, 1);
    return;

  /*terrain*/
  } else if (k == 1) {
    u.xy=g-.5;
    t.w=pow(abs(u.x * 2.), 1.5)+.05;
    u.xy*=vec2(300., 1000.);
    t.x=1000./l.y;
    t.y=l.x*47.;
    t.z=floor(t.y/t.x);
    p.xz=u.xy;
    p.z+=t.y-t.z*t.x;
    t.w=fr(u.xy-vec2(0.,t.z*t.x))*t.w;
    p.y=max(0., -10.+115.*t.w);
    u.w=.4+t.w*3.3;

  /*carpet*/
  } else if (k == 2) {
    u.xy = g-.5;
    t.x = pow(g.y, .6);
    t.w = sin(t.x * 14. - l.x * 9.) * pow(length(u.xy),3.);
    u.w = .6 + t.w * .4;
    p = vec3(u.x, t.w * .6, u.y) * .7;

  /*capsulite*/
  } else if (k == 3) {
    t.x = g.y * 4. - 2.;
    t.y = clamp(t.x, -1., 1.);
    t.z = t.x - t.y;
    t.x = mix(h.x, h.y, t.x * .25 + .5);
    t.w = pow(max(1. - t.z * t.z, 0.), h.w * .5);
    p.xy = vec2(cos(g.x * 6.2832), sin(g.x * 6.2832));
    p.xy = sign(p.xy) * pow(abs(p.xy), h.ww);
    t.z = sign(t.z) * pow(abs(t.z), h.w);
    t.y = t.y * h.z + t.x * t.z;
    t.x = mix(h.x, h.y, clamp((t.y + h.z + h.x) / (2. * h.z + h.x + h.y), 0., 1.));
    p = vec3(t.x * t.w * p.xy, t.y);

  /*trail*/
  } else if (k == 4) {
    int i = gl_VertexID >> 1;
    t.x = float(i) / l.z;
    p = mix((tr[i * 2] + tr[i * 2 + 1]) * .5, tr[gl_VertexID], h.x * (.5 + .5 * t.x));
    u.y = t.x*6.+l.x*5.;
    u.z = 1.;
    a.w = t.x;

  /*label*/
  } else {
    u.xy = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    t.x = float(gl_InstanceID);
    t.y = clamp(h.w - t.x,0.,6.3);
    t.z = min(t.y,1.);
    u.w = 7.3-t.y;
    p.xy = (u.xy-.5)*t.z;
    p.y += sin(t.y)*.2+sin(l.x*2.+t.x)*.05;
    p.x += tr[gl_InstanceID].z-h.y;
    p.z = 0.;
    u.y = 1. - u.y;
    u.xy += tr[gl_InstanceID].xy;
    u.xy /= 16.;
  }

  w = (md * vec4(p, 1.)).xyz;
  u.w *= smoothstep(-5.,1.,normalize((md * vec4(p, 0.))).y);
  gl_Position = pr * vw * vec4(w, 1.);
}
