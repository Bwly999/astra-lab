// Orthographic WebGL 1 pipeline. One shadow pass, one beauty pass, no libraries.
// The 2D fallback below projects the same triangles on devices without WebGL.
function viewAt(eye,center,sx,sy,x=0,y=0,z=.047){
  const {right:r,up:u,front:f}=eye;
  return new Float32Array([
    r[0]*sx,u[0]*sy,-f[0]*z,0,
    r[1]*sx,u[1]*sy,-f[1]*z,0,
    r[2]*sx,u[2]*sy,-f[2]*z,0,
    x-dot(center,r)*sx,y-dot(center,u)*sy,dot(center,f)*z,1
  ]);
}
const vertexSource=`
attribute vec3 pos;
attribute vec3 normal;
attribute vec4 tint;
uniform mat4 view;
uniform mat4 lightSpace;
uniform vec3 origin;
uniform vec4 turn;
uniform vec2 axle;
varying vec4 color;
varying vec3 surface;
varying vec3 world;
varying vec3 occlusion;
vec3 orient(vec3 p){p.xy=vec2(axle.x*p.x-axle.y*p.y,axle.y*p.x+axle.x*p.y);return vec3(turn.x*p.x+turn.y*p.z,p.y,-turn.y*p.x+turn.x*p.z);}
void main(){
  world=orient(pos)*turn.z+origin;
  surface=orient(normal);
  color=vec4(tint.rgb,tint.a+turn.w);
  gl_Position=view*vec4(world,1.);
  occlusion=(lightSpace*vec4(world,1.)).xyz*.5+.5;
}`;
const shadowSource=`
precision highp float;
void main(){
  float z=gl_FragCoord.z*255.;
  gl_FragColor=vec4(floor(z)/255.,fract(z),0.,1.);
}`;
const fragmentSource=`
precision highp float;
varying vec4 color;
varying vec3 surface;
varying vec3 world;
varying vec3 occlusion;
uniform sampler2D chart;
uniform vec3 sunlight;
uniform vec3 observer;
uniform vec3 haze;
uniform vec3 fill;
uniform vec3 direct;
uniform float texel;
uniform float floorY;
float compare(vec2 off, float bias){
  vec2 two=texture2D(chart,occlusion.xy+off*texel).rg;
  float z=two.x+two.y/255.;
  return smoothstep(occlusion.z-bias-.00032,occlusion.z-bias+.00032,z);
}
float visibility(float d){
  if (texel<=0. || d<=.005 || min(occlusion.x,occlusion.y)<.002 || max(occlusion.x,occlusion.y)>.998) return 1.;
  float b=.0006+texel*.55*(1.-d)/max(.33,d);
  return .25*(compare(vec2(.6,.23),b)+compare(vec2(-.23,.6),b)+compare(vec2(-.6,-.23),b)+compare(vec2(.23,-.6),b));
}
void main(){
  vec3 n=gl_FrontFacing?surface:-surface;
  float d=max(0.,dot(n,sunlight));
  float v=visibility(d);
  // Cool skylight, bounced light from the water and a warm direct disk.
  float sky=n.y*.5+.5;
  float lateral=dot(n,vec3(.55,.12,-.75));
  vec3 ambient=fill*(.73+.27*sky+.13*lateral)+vec3(.012,.036,.05)*(1.-sky);
  vec3 light=ambient+direct*(d*v*.6+.055*max(n.y,0.));
  vec3 c=color.rgb*light+vec3(.019,.012,.014);
  float rim=pow(1.-abs(dot(n,observer)),3.)*.115;
  c+=vec3(1.,.78,.53)*rim*(.25+.75*v);
  float glint=pow(max(0.,dot(n,normalize(sunlight+observer))),24.);
  c+=glint*v*vec3(.105,.076,.034);
  c=mix(c,color.rgb*1.18+vec3(.11,.085,.045),clamp(color.a,0.,1.));
  float mist=(1.-smoothstep(floorY-1.,floorY+3.6,world.y))*.5;
  c=mix(c,haze,mist);
  vec3 u=max(c-.748,0.);
  c=min(c,.748)+u/(1.+u*1.58);
  c+=.027*(fract(sin(dot(gl_FragCoord.xy,vec2(7.248,3.983)))*15291.13)-.5);
  gl_FragColor=vec4(c,1.);
}`;
class Projector{
  constructor(canvas,software=false){
    this.canvas=canvas;
    this.gl=!software&&canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:false,premultipliedAlpha:true,powerPreference:'low-power'});
    if(!this.gl){this.cpu=new Paper(canvas);return;}
    const gl=this.gl;
    this.program=(vs,fs)=>{
      const p=gl.createProgram();
      for(const [code,type] of [[vs,gl.VERTEX_SHADER],[fs,gl.FRAGMENT_SHADER]]){
        const s=gl.createShader(type);
        gl.shaderSource(s,code);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(p,s);gl.deleteShader(s);
      }
      for(const [i,name] of ['pos','normal','tint'].entries())gl.bindAttribLocation(p,i,name);
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      const q={p};
      for(const name of ['view','lightSpace','origin','turn','axle','sunlight','observer','chart','texel','haze','fill','direct','floorY'])q[name]=gl.getUniformLocation(p,name);
      return q;
    };
    this.depth=this.program(vertexSource,shadowSource);
    this.beauty=this.program(vertexSource,fragmentSource);
    this.atlas=gl.createTexture();
    this.frame=gl.createFramebuffer();
    this.zbuffer=gl.createRenderbuffer();
    this.buffers=new Map();
    this.resolution=0;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    for(let i=0;i<3;i++)gl.enableVertexAttribArray(i);
    gl.clearDepth(1);
  }
  resizeShadow(res){
    if(res===this.resolution)return;
    const gl=this.gl;this.resolution=res;
    gl.bindTexture(gl.TEXTURE_2D,this.atlas);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,res,res,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.atlas,0);
    gl.bindRenderbuffer(gl.RENDERBUFFER,this.zbuffer);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,res,res);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.zbuffer);
    this.shadows=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  clear(){
    if(!this.gl)return;
    for(const b of this.buffers.values())this.gl.deleteBuffer(b);
    this.buffers.clear();
  }
  draw(scene,cam,theme,low){
    if(this.cpu){this.cpu.draw(scene,cam,theme);return;}
    const gl=this.gl;
    if(gl.isContextLost())return;
    this.resizeShadow(low?512:1024);
    const {s,k,eye,center,w,h,cx,cy,floorY}=cam;
    const sunDir=sun(k),right=unit(cross(Y,sunDir)),up=cross(sunDir,right);
    const shadowView=viewAt({right,up,front:sunDir},cam.focus,.094,.094,0,0,.045);
    const view=viewAt(eye,center,2*s/w,2*s/h,cx*2/w-1,1-cy*2/h);
    const run=(q,mat)=>{
      gl.useProgram(q.p);gl.uniformMatrix4fv(q.view,false,mat);
      for(const m of scene){
        if(!m.mesh||!m.mesh.v.length||m.size<=.0001)continue;
        const data=m.mesh.v;
        if(!this.buffers.has(m.mesh)){
          const b=gl.createBuffer();this.buffers.set(m.mesh,b);
          gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
        }else gl.bindBuffer(gl.ARRAY_BUFFER,this.buffers.get(m.mesh));
        gl.vertexAttribPointer(0,3,gl.FLOAT,false,40,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,40,12);
        gl.vertexAttribPointer(2,4,gl.FLOAT,false,40,24);
        gl.uniform3fv(q.origin,m.p);gl.uniform2f(q.axle,cos(m.roll),sin(m.roll));gl.uniform4f(q.turn,cos(m.a),sin(m.a),m.size,m.glow);
        gl.drawArrays(gl.TRIANGLES,0,data.length/10);
      }
    };
    if(this.shadows){
      gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame);
      gl.viewport(0,0,this.resolution,this.resolution);
      gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      run(this.depth,shadowView);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const q=this.beauty;gl.useProgram(q.p);
    gl.bindTexture(gl.TEXTURE_2D,this.atlas);gl.uniform1i(q.chart,0);
    gl.uniform3fv(q.sunlight,sunDir);gl.uniform3fv(q.observer,eye.front);
    gl.uniform3fv(q.haze,rgb(theme.water));gl.uniform3fv(q.fill,theme.fill);gl.uniform3fv(q.direct,theme.direct);
    gl.uniformMatrix4fv(q.lightSpace,false,shadowView);
    gl.uniform1f(q.texel,this.shadows?1/this.resolution:0);gl.uniform1f(q.floorY,floorY);
    run(q,view);
  }
}
// Orthographic CPU rasterizer for a browser with WebGL disabled. Depth is
// affine across each triangle. A real Z-buffer also resolves crossing arches
// and the tiny faces of the courier without sorting or painting through roofs.
class Paper{
  constructor(canvas){this.ctx=canvas.getContext('2d',{alpha:true});}
  draw(scene,cam,theme){
    const ctx=this.ctx,W=ctx.canvas.width,H=ctx.canvas.height;
    if(!this.image||this.image.width!==W||this.image.height!==H){
      this.image=ctx.createImageData(W,H);this.depth=new Float32Array(W*H);
    }
    const pixels=this.image.data,depth=this.depth;
    pixels.fill(0);depth.fill(-1000);
    const light=sun(cam.k),{right,up,front}=cam.eye,scale=W/cam.w,zoom=cam.s*scale;
    const centerX=cam.cx*scale,centerY=cam.cy*scale,haze=rgb(theme.water);
    const shade=(val)=>Math.round(255*(Math.min(val,.748)+Math.max(0,val-.748)/(1+1.58*Math.max(0,val-.748))));
    const proj=new Float64Array(12);
    for(const {mesh,p,a,size,glow,roll} of scene){
      if(!mesh||size<.001)continue;
      const v=mesh.v,co=cos(a),si=sin(a),cr=cos(roll),sr=sin(roll),offset=sub(p,cam.center);
      for(let i=0;i<v.length;i+=30){
        let ySum=0;
        for(let k=0;k<3;k++){
          const j=i+k*10,x=v[j]*cr-v[j+1]*sr,y=v[j]*sr+v[j+1]*cr;
          const X=offset[0]+(co*x+si*v[j+2])*size,Y=offset[1]+y*size,Z=offset[2]+(co*v[j+2]-si*x)*size;
          ySum+=Y+cam.center[1];
          proj[3*k]=centerX+(X*right[0]+Z*right[2])*zoom-.5;
          proj[3*k+1]=centerY-(X*up[0]+Y*up[1]+Z*up[2])*zoom-.5;
          proj[3*k+2]=X*front[0]+Y*front[1]+Z*front[2];
        }
        const x=proj[0],y=proj[1],z=proj[2],u=proj[3]-x,vv=proj[4]-y,u2=proj[6]-x,v2=proj[7]-y;
        const determinant=u*v2-vv*u2;
        if(abs(determinant)<.002)continue;
        const minX=Math.max(0,Math.ceil(Math.min(x,proj[3],proj[6]))),maxX=Math.min(W-1,Math.floor(Math.max(x,proj[3],proj[6])));
        const minY=Math.max(0,Math.ceil(Math.min(y,proj[4],proj[7]))),maxY=Math.min(H-1,Math.floor(Math.max(y,proj[4],proj[7])));
        if(maxX<minX||maxY<minY)continue;
        const ax=v[i+3]*cr-v[i+4]*sr,sgn=determinant<0?1:-1;
        const nx=sgn*(co*ax+si*v[i+5]),ny=sgn*(v[i+3]*sr+v[i+4]*cr),nz=sgn*(co*v[i+5]-si*ax);
        const d=Math.max(0,nx*light[0]+ny*light[1]+nz*light[2]),direct=d*.6+.055*Math.max(0,ny);
        const sky=.5*ny+.5,amb=.73+.27*sky+.13*(.55*nx+.12*ny-.75*nz);
        const mist=(1-ease(clamp((ySum/3-cam.floorY+1)/4.6)))*.5,em=clamp(v[i+9]+glow);
        const red=shade(mix(mix(v[i+6]*(theme.fill[0]*amb+theme.direct[0]*direct+.012*(1-sky))+.019,v[i+6]*1.18+.11,em),haze[0],mist));
        const green=shade(mix(mix(v[i+7]*(theme.fill[1]*amb+theme.direct[1]*direct+.036*(1-sky))+.012,v[i+7]*1.18+.085,em),haze[1],mist));
        const blue=shade(mix(mix(v[i+8]*(theme.fill[2]*amb+theme.direct[2]*direct+.05*(1-sky))+.014,v[i+8]*1.18+.045,em),haze[2],mist));
        const dx=v2/determinant,dy=-vv/determinant,dz1=proj[5]-z,dz2=proj[8]-z;
        for(let row=minY;row<=maxY;row++){
          let a=((minX-x)*v2-(row-y)*u2)/determinant,b=((row-y)*u-(minX-x)*vv)/determinant;
          for(let col=minX,at=row*W+minX;col<=maxX;col++,at++,a+=dx,b+=dy){
            if(a<-.00001||b<-.00001||a+b>1.00001)continue;
            const t=z+a*dz1+b*dz2;
            if(t<depth[at])continue;
            depth[at]=t;
            const idx=at*4;
            pixels[idx]=red;pixels[idx+1]=green;pixels[idx+2]=blue;pixels[idx+3]=255;
          }
        }
      }
    }
    ctx.putImageData(this.image,0,0);
  }
}
