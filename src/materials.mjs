import { ShaderMaterial, DoubleSide } from 'three';

// Highlights, grazing transmission and a matte centre follow the rotating surface.
const vertexShader = `
varying vec3 N, eye, local;
void main(){
  local = position;
  vec4 p = modelViewMatrix * vec4(position, 1.);
  eye = -p.xyz;
  N = normalMatrix * normal;
  gl_Position = projectionMatrix * p;
}`;
const vary = 'varying vec3 N, eye, local;\n';
export function cellMembrane() {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader:
      vary +
      `
void main(){
  vec3 n=normalize(N),v=normalize(eye);
  vec3 sun=normalize(vec3(-.42,.77,.5)), fill=normalize(vec3(.65,.38,-.9));
  float w=max(0.,dot(n,v));
  float scatter=pow(1.-w,2.);
  float lobe=clamp(.35+.68*dot(n,sun),.0,1.);
  float red=.18+.67*pow(lobe,.8)+.34*pow(max(0.,dot(n,fill)),2.);
  float rough=sin(local.x*136.+local.y*142.)*sin(local.y*186.+local.z*114.);
  float falloff=smoothstep(.07,.85,length(local));
  vec3 c=mix(vec3(.32,.003,.042),vec3(1.08,.092,.106),red);
  c*=.80+.19*falloff+.014*rough;
  c+=scatter*vec3(.54,.115,.061);
  float h=max(0.,dot(n,normalize(sun+v)));
  c+=vec3(1.,.64,.52)*(.34*pow(h,36.)+.44*pow(h,158.));
  float edge=max(0.,dot(n,normalize(v+fill)));
  c+=vec3(.94,.36,.21)*(.65*pow(edge,28.));
  c+=vec3(.06,.14,.22)*pow(1.-w,4.);
  gl_FragColor=vec4(c,1.);
}`,
  });
}
export function goldMirror() {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader:
      vary +
      `
void main(){
  vec3 n=normalize(N), v=normalize(eye);
  vec3 r=reflect(-v,n);
  float u=r.y+.49*r.x+.14*r.z-.35+local.x*.47;
  float strip=1.-smoothstep(.018,.14,abs(u-.215));
  float fill=smoothstep(-.45,.33,u);
  float dark=smoothstep(-.3,-.19,u)*(1.-smoothstep(-.19,-.015,u));
  float gleam=smoothstep(-.97,-.35,-r.x);
  vec3 col=mix(vec3(.47,.196,.045),vec3(1.,.82,.32),fill);
  col*=.77+.27*gleam;
  col+=vec3(.44,.40,.38)*strip+vec3(.32,.23,.1)*(1.-smoothstep(.0,.24,abs(u+.68)));
  col*=1.-.58*dark;
  vec2 p=abs(local.xz);
  float edge=max(p.x,dot(p,vec2(.5,.866025)));
  col+=vec3(.34,.39,.42)*smoothstep(.163,.171,edge);
  col=mix(vec3(.13,.08,.045),col,smoothstep(.021,.031,abs(local.y)));
  gl_FragColor=vec4(col,1.);
}`,
  });
}
export function shield() {
  return new ShaderMaterial({
    vertexShader,
    side: DoubleSide,
    fragmentShader:
      vary +
      `
void main(){
  vec2 uv=local.xz;
  float s=uv.x+.36*uv.y;
  vec3 r=reflect(-normalize(eye),normalize(N));
  float ripple=sin(30.*s+sin(14.*uv.y))*0.052+sin(181.*s+sin(97.*uv.y))*.016;
  vec3 c=mix(vec3(.17,.21,.31),vec3(.84,.91,.99),smoothstep(-.90,.75,r.y+.4*r.x+uv.x*.42+ripple));
  float shine=1.-smoothstep(.0,.16,abs(r.y+uv.x*.56+ripple));
  gl_FragColor=vec4(c*(.94+ripple)+shine*vec3(.5,.43,.3),1.);
}`,
  });
}
