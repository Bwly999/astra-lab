import * as T from 'three'
import { inflateSync } from 'fflate'
import glb from '../assets/garden.glb'

// Read just the static Blender layout built by art/forge.py. No external URIs,
// extensions or user-supplied meshes are loaded.
export function sculptures() {
  const bytes = inflateSync(glb)
  const u = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (u.getUint32(0, true) !== 0x46546c67 || u.getUint32(4, true) !== 2) throw Error('GLB header')
  const length = u.getUint32(12, true)
  const doc = JSON.parse(new TextDecoder().decode(bytes.subarray(20, length + 20)))
  const makeAttr = (i) => {
    const a = doc.accessors[i],
      view = doc.bufferViews[a.bufferView]
    const offset = bytes.byteOffset + 28 + length + (view.byteOffset || 0) + (a.byteOffset || 0)
    const C = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[
      a.componentType
    ]
    const size = { VEC3: 3, VEC4: 4, SCALAR: 1 }[a.type]
    return new T.BufferAttribute(new C(bytes.buffer, offset, size * a.count), size, !!a.normalized)
  }
  const assets = {}
  for (const m of doc.meshes) {
    const p = m.primitives[0],
      geo = new T.BufferGeometry()
    geo.setAttribute('position', makeAttr(p.attributes.POSITION))
    geo.setAttribute('color', makeAttr(p.attributes.COLOR_0))
    geo.setIndex(makeAttr(p.indices))
    geo.computeBoundingSphere()
    assets[m.name] = geo
  }
  return assets
}
// Each familiar is a single geometry with procedural eyes, ears, blush and
// a forehead sigil. Geometry and shader are shared across the entire garden.
export function familiarGeometry(low = false) {
  const position = [],
    normal = [],
    part = [],
    index = []
  function ball(kind, x, y, z, w, h, d, angle = 0, detail = 10, taper = 0) {
    const start = part.length,
      seg = low ? Math.max(6, Math.floor(detail * 0.68)) : detail
    const geo = new T.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.7)))
    const coords = geo.attributes.position
    for (let i = 0; i < coords.count; i++) {
      const u = coords.getX(i),
        v = coords.getY(i),
        q = coords.getZ(i)
      coords.setXYZ(i, u * w * (1 - v * taper), v * h, q * d * (1 - v * taper))
    }
    geo.computeVertexNormals()
    geo.rotateZ(angle)
    geo.translate(x, y, z)
    position.push(...geo.attributes.position.array)
    normal.push(...geo.attributes.normal.array)
    for (let i = 0; i < coords.count; i++) part.push(kind)
    for (const i of geo.index.array) index.push(start + i)
    geo.dispose()
  }
  ball(0, 0, 0, 0, 1.04, 0.97, 0.99, 0, 28)
  for (const sign of [-1, 1]) {
    ball(1, sign * 0.608, 0.856, -0.03, 0.295, 0.615, 0.31, -sign * 0.44, 13, 0.56)
    ball(2, sign * 0.612, 0.894, 0.138, 0.181, 0.379, 0.13, -sign * 0.44, 10, 0.4)
    ball(3, sign * 0.48, -0.754, 0.31, 0.25, 0.19, 0.32, sign * 0.38, 10)
    ball(4, sign * 0.945, -0.21, 0.28, 0.215, 0.157, 0.207, -sign * 0.43, 10)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  g.setAttribute('part', new T.Float32BufferAttribute(part, 1))
  g.setIndex(index)
  return g
}

const petVert = `attribute float part;
varying vec3 p;
varying vec3 n;
varying float k;
void main(){
  n=normalize(normalMatrix*normal);
  p=position;
  k=part;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const petFrag = `uniform vec3 ink;
uniform float tone,phase,ice,blink,yawn;
varying vec3 p;
varying vec3 n;
varying float k;
float oval(vec2 pos, vec2 center, vec2 size){
  return 1.-smoothstep(.8,1.07,length((pos-center)/size));
}
void main(){
  vec3 N=normalize(n);
  float lit=max(0.,dot(N,normalize(vec3(-.48,.85,.38))));
  float rim=pow(1.-max(0.,N.z),2.);
  vec3 milk=vec3(1.,.979,.87);
  vec3 col=mix(ink*.65,ink,lit+.14);
  vec3 edge=tone>2.5?vec3(.72,.38,1.):vec3(1.,.97,.74);
  col=mix(col,edge,.21*lit*lit+rim*.91);
  col+=.21*pow(max(0.,dot(N,normalize(vec3(-.45,.74,.72)))),29.);
  if(k>1.5&&k<2.5)col=mix(ink,milk,.62);
  if(k>2.5)col=mix(col,edge,.21);
  float front=step(.0,p.z);
  float face=0.;
  if(k<.5&&front>.5){
    vec2 xy=p.xy;
    vec2 q=vec2(abs(xy.x),xy.y);
    float mask=1.-smoothstep(.76,.93,length((q-vec2(.18,-.265))/vec2(1.,.82)));
    col=mix(col,tone>2.5?vec3(.165,.088,.34):mix(ink,milk,.85),mask*.99);
    vec3 dark=tone>2.5?vec3(.99,.85,1.):vec3(.145,.083,.18);
    float blush=oval(q,vec2(.536,-.287),vec2(.19,.095));
    col=mix(col,vec3(1.,.336,.41),blush*.49);
    float eye=oval(q,vec2(.308,-.08),vec2(.094,.155-blink*.135));
    col=mix(col,dark,eye);
    col=mix(col,milk,oval(q,vec2(.285,-.017),vec2(.037,.048))*(1.-blink)*eye);
    float mouth=abs(length(q-vec2(.085,-.24))-.089);
    float smile=(1.-smoothstep(.013,.035,mouth))*step(q.y,-.239)*step(q.x,.186);
    smile=mix(smile,oval(q,vec2(.0,-.298),vec2(.075,.096)),yawn);
    col=mix(col,dark,smile);
    float mark=0.;
    vec2 d=vec2(q.x,q.y-.552);
    if(tone<.5)mark=abs(d.x)+abs(d.y)*.6;
    else if(tone<1.5)mark=length(d*vec2(1.,.74))+.21*d.y;
    else mark=sqrt(abs(d.x))*.35+sqrt(abs(d.y))*.31;
    col=mix(col,milk,1.-smoothstep(.117,.147,mark));
    face=max(eye,smile);
  }
  if(phase>.5&&rim<.22&&face<.5){
    if(fract((gl_FragCoord.x+gl_FragCoord.y)*.12)>.2)discard;
    col=mix(ink,vec3(.66,.96,1.),.63);
  }
  if(ice>.5)col=mix(col,vec3(.588,.963,1.),.3);
  gl_FragColor=vec4(col,1.);
}`
export function petMaterial() {
  return new T.ShaderMaterial({
    vertexShader: petVert,
    fragmentShader: petFrag,
    uniforms: {
      ink: { value: new T.Vector3() },
      eye: { value: 1 },
      tone: { value: 0 },
      phase: { value: 0 },
      ice: { value: 0 },
      blink: { value: 0 },
      yawn: { value: 0 },
    },
    side: T.FrontSide,
  })
}
export function updatePet(mesh, b, v, time, shadow, turn = 0) {
  const u = mesh.material.uniforms
  const i = shadow ? 3 : { r: 0, b: 1, g: 2 }[b.color]
  u.tone.value = i
  u.ink.value.fromArray(
    [
      [1, 0.235, 0.32],
      [0.105, 0.714, 1],
      [1, 0.647, 0.102],
      [0.24, 0.103, 0.395],
    ][i],
  )
  const t = time + 1.822 * b.id
  u.phase.value = b.phase ? 1 : 0
  u.ice.value = b.locked && !shadow ? 1 : 0
  u.blink.value = Math.max(0, 1 - Math.abs((t % 4) - 2) * 10)
  u.yawn.value = Math.min(1, Math.abs(b.vy) * 0.15)
  const dy = b.locked ? 0 : 0.023 + 0.023 * Math.sin(t * 3.1)
  mesh.position.set(b.x, b.y + dy, b.z)
  const lean = shadow ? 0.85 : 1
  mesh.scale.set(b.radius * (1 + 0.13 * v), b.radius * (1 - 0.2 * v) * lean, b.radius)
  mesh.rotateZ(turn)
  mesh.rotateY(0.115 * Math.sin(t * 1.53))
}

export function waterfall() {
  const g = new T.PlaneGeometry(1.04, 4.68, 10, 16)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = 0.5 - p.getY(i) / 4.68
    p.setXYZ(
      i,
      p.getX(i) * (1 - 0.28 * t),
      p.getY(i) - 2.34,
      0.22 + t * 0.19 + Math.sqrt(Math.max(0, t)) * 0.7,
    )
  }
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;
uniform float time;
void main(){
  float u=v.x+.013*cos(6.*v.y+time);
  float stream=sin(u*130.+sin(v.y*3.))*.16+sin(u*31.)*.19;
  float line=smoothstep(.45,.99,sin(u*41.+2.*cos(v.y*5.+time*6.)));
  float a=(1.-smoothstep(.23,.498,abs(u-.5)))*smoothstep(.06,.79,v.y+stream*.57);
  vec3 col=mix(vec3(.24,.66,.935),vec3(.86,1.,.98),.41+stream+line*.27);
  gl_FragColor=vec4(col,a*(.68+.15*line));
}`,
  })
  return new T.Mesh(g, m)
}
