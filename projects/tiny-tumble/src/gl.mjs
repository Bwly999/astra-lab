import { LIMIT } from './physics.mjs';
import { meshFor } from './mesh.mjs';
import { rgb, toyModel, trayModel } from './models.mjs';

// WebGL 2. All toys sharing a primitive draw in a single instanced batch.
// The same transform stream drives the studio light and eye passes.
const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 corner;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 offset;
layout(location=3) in vec3 dimensions;
layout(location=4) in vec4 paint;
layout(location=5) in vec3 motion;
uniform vec4 pose[${LIMIT + 1}];
uniform vec4 viewport;
uniform vec3 rightAxis, upAxis, eye;
uniform float time, picked;
out vec3 N, baseColor, lightCoord, pos;
out float glow, deck;
const vec3 lightDir = normalize(vec3(-.58,.97,.59));
const vec3 sunX = normalize(vec3(.59,0,.58));
const vec3 sunY = cross(lightDir,sunX);
mat2 turn(float a) {
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
void main() {
  vec4 p=pose[int(motion.x)];
  deck=motion.x==${LIMIT}.0?1.:0.;
  if(p.x>90.) { gl_Position=vec4(4.,4.,4.,1.); return; }
  float r=paint.a;
  vec3 v=corner*(dimensions*.5-r)+normal*r;
  mat2 world=mat2(p.w,p.z,-p.z,p.w);
  mat2 rot=turn(motion.z*time);
  mat2 basis=world*rot*turn(motion.y);
  vec3 n=r>0.?normal:normalize(normal/dimensions);
  N=vec3(basis*n.xy,n.z);
  vec2 local=basis*v.xy+world*rot*offset.xy;
  glow=abs(motion.x-picked)<.25?1.:0.;
  pos=vec3(p.xy+local*(1.+glow*.033),v.z+offset.z+glow*.13);
  baseColor=paint.rgb;
  vec3 rel=pos-vec3(0.,4.,0.);
  vec3 sun=vec3(dot(rel,sunX)/10.,dot(rel,sunY)/12.,-dot(rel,lightDir)/20.);
  lightCoord=sun*.5+.5;
#ifdef SHADOW
  gl_Position=vec4(sun,1.);
#else
  vec2 xy=vec2(dot(pos,rightAxis),dot(pos,upAxis));
  gl_Position=vec4(xy*viewport.xy+viewport.zw,-dot(pos,eye)*.033,1.);
#endif
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 N,baseColor,lightCoord,pos;
in float glow, deck;
out vec4 frag;
uniform vec3 eye;
uniform sampler2DShadow shade;
uniform float texel;
uniform vec4 contact[32];
const vec3 key=normalize(vec3(-.58,.97,.59));
float lit(float d){
  if(d<.025) return 0.;
  vec3 coord=lightCoord-vec3(0.,0.,.00049+.0012*(1.-d));
  float p=0.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
    p+=texture(shade,coord+vec3(float(i),float(j),0.)*texel*1.48);
  }
  return p/9.;
}
void main() {
  vec3 n=normalize(N);
  float direct=max(dot(n,key),0.);
  float light=lit(direct);
  float ground=1.-.23*exp(-max(pos.y,0.)*6.4)*step(.01,pos.y);
  float up=n.y*.5+.5;
  vec3 sky=mix(vec3(.558,.522,.62),vec3(.978,1.,1.01),up);
  vec3 lambert=sky+vec3(.425,.385,.291)*direct*light;
  vec3 col=baseColor*lambert*ground;
  float h=max(dot(n,normalize(key+eye)),0.);
  float edge=1.-max(dot(n,eye),0.);
  vec3 reflection=reflect(-eye,n);
  float strip=smoothstep(.35,.48,reflection.y)*(1.-smoothstep(.51,.7,reflection.y));
  float glint=(.28*pow(h,55.)+.37*pow(h,168.))*light;
  float rim=pow(edge,3.)*(.2+.16*up);
  float blue=pow(max(dot(n,normalize(vec3(.75,.46,-.47))),0.),6.);
  col+=vec3(.99,.98,.925)*glint + vec3(.79,.93,1.)*(rim+.184*blue);
  col+=vec3(.86,.96,1.)*strip*.108*up;
  col+=vec3(.036,.046,.052)*up*up;
  if(deck>.5&&pos.y>-.019){
    // Shadows from the soft area light under each toy. Samples along
    // the tray are packed four per uniform to stay inside WebGL limits.
    float f=clamp(pos.x*8.+63.5,0.,126.999);
    int l=int(f),r=l+1;
    float foot=mix(contact[l/4][l%4],contact[r/4][r%4],fract(f));
    col*=1.-foot*(1.-smoothstep(.38,1.42,abs(pos.z)));
  }
  col=mix(col,vec3(1.,.88,.34),glow*(.135+.61*pow(edge,2.)));
  frag=vec4(col,1.);
}`;

function pipeline(gl, shadow) {
  const program = gl.createProgram();
  const sources = [
    [
      gl.VERTEX_SHADER,
      shadow ? VERTEX.replace('precision highp float;', '#define SHADOW\nprecision highp float;') : VERTEX,
    ],
    [gl.FRAGMENT_SHADER, shadow ? '#version 300 es\nprecision highp float;void main(){}' : FRAGMENT],
  ];
  for (const [type, source] of sources) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  const u = {};
  for (const key of [
    'pose',
    'rightAxis',
    'upAxis',
    'viewport',
    'eye',
    'picked',
    'time',
    'texel',
    'shade',
    'contact',
  ])
    u[key] = gl.getUniformLocation(program, key);
  return { program, u };
}

function meshBatch(gl, shape, detail) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  function attrib(loc, size, stride, start, divisor = 0) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, start * 4);
    gl.vertexAttribDivisor(loc, divisor);
  }
  const mesh = meshFor(shape, detail);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
  attrib(0, 3, 6, 0);
  attrib(1, 3, 6, 3);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
  const instances = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instances);
  attrib(2, 3, 13, 0, 1);
  attrib(3, 3, 13, 3, 1);
  attrib(4, 4, 13, 6, 1);
  attrib(5, 3, 13, 10, 1);
  gl.bindVertexArray(null);
  return { vao, instances, count: 0, indices: mesh.index.length };
}

export class Studio {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      depth: true,
      powerPreference: 'low-power',
    });
    if (!gl) throw Error('WebGL 2 unavailable');
    this.gl = gl;
    this.contact = new Float32Array(128);
    this.stream = new Float32Array((LIMIT + 1) * 4);
    this.stream[LIMIT * 4 + 3] = 1;
    this.lit = pipeline(gl, false);
    this.shadow = pipeline(gl, true);
    this.batches = new Map();
    this.mapSize = 1024;
    this.depth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.mapSize, this.mapSize);
    for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, param, gl.LINEAR);
    for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Depth target unavailable');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
  }
  load(pieces) {
    const gl = this.gl,
      groups = new Map();
    const collect = (parts, id) => {
      for (const p of parts) {
        const detail = Math.max(p.w, p.h) > 1.02 && (p.shape !== 'box' || p.r > 0.068) ? 2 : 1;
        const key = p.shape + detail;
        if (!this.batches.has(key)) this.batches.set(key, meshBatch(gl, p.shape, detail));
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(p.x, p.y, p.z, p.w, p.h, p.d, ...rgb(p.color), p.r, id, p.a, p.rate);
      }
    };
    collect(trayModel(), LIMIT);
    pieces.forEach((s, id) => collect(toyModel(s), id));
    for (const [key, b] of this.batches) {
      const items = groups.get(key);
      b.count = items ? items.length / 13 : 0;
      if (b.count) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.instances);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(items), gl.STATIC_DRAW);
      }
    }
  }
  draw(toys, cam, time, picked = -1) {
    const gl = this.gl,
      m = this.stream;
    const bank = this.contact;
    bank.fill(0);
    for (const p of toys) {
      const i = p.id * 4;
      m[i] = p.alive ? p.x : 100;
      m[i + 1] = p.y;
      m[i + 2] = Math.sin(p.a);
      m[i + 3] = Math.cos(p.a);
      if (!p.alive) continue;
      const { w, h, round } = p.spec;
      const x = Math.abs(m[i + 3]),
        y = Math.abs(m[i + 2]);
      const gap = Math.max(0, p.y - (round ? h : w * y + h * x) / 2);
      if (gap > 2.6) continue;
      const span = round ? w * 0.165 : Math.max(0, (w * x + h * y) * 0.438);
      const power = 0.37 / (1 + 2 * gap);
      for (let k = 0; k < 128; k++) {
        const d = Math.max(0, Math.abs((k - 63.5) / 8 - p.x) - span);
        bank[k] = Math.max(bank[k], power / (1 + 12 * d * d));
      }
    }
    for (const pass of [this.shadow, this.lit]) {
      const { program, u } = pass;
      gl.useProgram(program);
      gl.uniform4fv(u.pose, m);
      gl.uniform1f(u.picked, picked);
      gl.uniform1f(u.time, time);
      if (pass === this.lit) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.bindTexture(gl.TEXTURE_2D, this.depth);
        gl.uniform1i(u.shade, 0);
        gl.uniform1f(u.texel, 1 / this.mapSize);
        gl.uniform4fv(u.contact, bank);
        gl.uniform3fv(u.rightAxis, cam.right);
        gl.uniform3fv(u.upAxis, cam.up);
        gl.uniform3fv(u.eye, cam.eye);
        gl.uniform4f(
          u.viewport,
          (cam.unit * 2) / cam.w,
          (cam.unit * 2) / cam.h,
          (cam.cx * 2) / cam.w - 1,
          1 - (cam.cy0 * 2) / cam.h
        );
      } else {
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
        gl.viewport(0, 0, this.mapSize, this.mapSize);
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const b of this.batches.values()) {
        if (!b.count) continue;
        gl.bindVertexArray(b.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, b.indices, gl.UNSIGNED_SHORT, 0, b.count);
      }
    }
    gl.bindVertexArray(null);
  }
}
