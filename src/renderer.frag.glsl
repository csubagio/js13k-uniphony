#version 300 es
precision highp float;
uniform lowp int k;
uniform sampler2D ft;
uniform mat4 vw;
uniform vec3 c, d, s;
in vec3 w;
in vec4 a, u;
out vec4 o;
// Oklab reference matrices: https://bottosson.github.io/posts/oklab/ (public domain/MIT).
void main() {
  vec3 r=normalize(w+transpose(mat3(vw))*vw[3].xyz);
  vec3 l=vec3(c.x*(k==0?smoothstep(-.2,.2,r.y*.35):u.w),mix(c.yz,.3*vec2(cos(u.y),sin(u.y)),u.z));
  float f=.8+.2*min(1.,abs(w.y+4.)*99.);
  if (k==5) {
    float t=texture(ft,u.xy).r;
    l.x+=max(0.,t*.5-.3);
    f=smoothstep(0.,.1,t);
  }
  float v=1.-smoothstep(.1,.38+sin(u.x*-2.+abs(w.x)/70.)*.04,r.y);
  float z=k==0?r.z*500.:w.z;
  l=mix(l,d,smoothstep(0.,500.,z)*v);
  l=mix(l,s,smoothstep(50.,500.,-z)*v);
  l=mat3(1,1,1,.3963,-.1056,-.0895,.2158,-.0639,-1.29)*l;
  l*=l*l;
  vec3 g=mat3(4.077,-1.268,-.004,-3.308,2.6,-.7034,.23,-.3413,1.708)*l;
  o=vec4(mix(g*12.92,1.055*pow(max(g,0.),vec3(1./2.4))-.055,step(.0031,g)),f*a.w);
}
