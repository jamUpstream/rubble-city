import * as T from "three";
// A camera-centred dome keeps the horizon stable across the city.
const geometry = new T.SphereGeometry(210, 48, 24);
const material = new T.ShaderMaterial({
  side: T.BackSide,
  depthWrite: false,
  vertexShader: `
 varying vec3 direction;
 void main(){
 direction=position;
 gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
 }`,
  fragmentShader: `
 varying vec3 direction;
 void main(){
 vec3 d=normalize(direction);
 float sun=dot(d,normalize(vec3(-.14,.23,-1.)));
 vec3 sky=mix(vec3(1.,.596,.34),vec3(.16,.395,.655),smoothstep(.0,.91,d.y));
 sky+=vec3(.68,.42,.18)*pow(max(0.,sun),18.);
 sky+=vec3(1.,.9,.65)*smoothstep(.9974,.9977,sun);
 float ridge=.052+.03*sin(d.x*21.+d.z*12.)+.012*sin(d.x*54.+d.z*39.);
 if(d.y<ridge)sky=mix(vec3(.79,.45,.34),vec3(.99,.62,.38),smoothstep(.0,.12,ridge-d.y));
 gl_FragColor=vec4(sky,1.);
 #include <colorspace_fragment>
 }`,
});
export function sky() {
  const dome = new T.Mesh(geometry, material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}
