// Indexed Blender forms and procedural architecture share one flat-shaded
// vertex stream. Colors are authored in sRGB. Fourth channel is emission.
const palette={
  salt:'fff0ca',lime:'f9d8ac',marl:'dfb288',chalk:'fff8e1',sand:'e8bd8c',
  peach:'ed9772',brick:'bd5b48',terracotta:'cf624d',pink:'ffbaa0',red:'f54132',
  shell:'ffc290',coral:'fe714e',rose:'e84549',plum:'912b43',burgundy:'612a42',
  gold:'efab47',foil:'ffdc78',brass:'b87533',copper:'88513b',
  deep:'153e53',blue:'26546b',navy:'173449',ink:'0f2638',sea:'126575',jade:'23877e',
  celadon:'4ba791',mint:'8dd6be',aqua:'53e8cd',white:'fffdf3',amber:'ffb52e',
  shadow:'5a6162',wood:'6e3c35',sage:'5c8663',leaf:'a5ba65',moss:'648555'
};
const hex=c=>palette[c]||c;
const colors=new Map;
function rgb(c){
  if(Array.isArray(c))return c;
  if(!colors.has(c)){
    const x=parseInt(hex(c),16);
    colors.set(c,[(x>>16)/255,((x>>8)&255)/255,(x&255)/255]);
  }
  return colors.get(c);
}
function randOf(seed){
  let state=seed>>>0;
  return ()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296;};
}
const move=(p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
const dy=(p,y)=>[p[0],p[1]+y,p[2]];
class Mesh{
  constructor(){this.data=[];}
  tri(a,b,c,color,e=0){
    const n=unit(cross(sub(b,a),sub(c,a))),col=rgb(color);
    for(const p of [a,b,c])this.data.push(...p,...n,...col,e);
  }
  quad(a,b,c,d,col,e){this.tri(a,b,c,col,e);this.tri(a,c,d,col,e);}
  poly(points,c,e){
    for(let i=2;i<points.length;i++)this.tri(points[0],points[i-1],points[i],c,e);
  }
  layers(a,b,c,e){
    for(let i=0,j=a.length-1;i<a.length;j=i++)this.quad(a[j],a[i],b[i],b[j],c,e);
  }
  box(p,w,h,d,c,angle=0,e=0){
    const u=[cos(angle)*w*.5,0,-sin(angle)*w*.5],v=[sin(angle)*d*.5,0,cos(angle)*d*.5];
    const a=[sub(sub(p,u),v),add(sub(p,v),u),add(add(p,u),v),add(sub(p,u),v)].map(q=>dy(q,-h*.5));
    const b=a.map(q=>dy(q,h));
    this.layers(a,b,c,e);this.poly(a,c,e);this.poly(b,c,e);
  }
  // A bevel at both the silhouette and the upper edge catches the sunlight.
  block(p,w,h,d,c,corner=.07,bevel=.024){
    const row=(y,b)=>{
      const x=w*.5-b,z=d*.5-b,k=Math.max(.004,corner-b*.45);
      return [[-x+k,-z],[x-k,-z],[x,-z+k],[x,z-k],[x-k,z],[-x+k,z],[-x,z-k],[-x,-z+k]].map(([i,j])=>move(p,i,y,j));
    };
    const a=row(-h/2,0),b=row(h/2-bevel,0),top=row(h/2,bevel);
    this.layers(a,b,c);this.layers(b,top,c);this.poly(top,c);this.poly(a,c);
  }
  pipe(a,b,r,c,n=8,r2=r,e=0){
    const dir=unit(sub(b,a)),u=unit(cross(dir,abs(dir[2])>.9?X:Z)),v=cross(dir,u);
    const circ=(p,r)=>Array.from({length:n},(_,i)=>add(p,add(mul(u,r*cos(i*TAU/n)),mul(v,r*sin(i*TAU/n)))));
    const A=circ(a,r),B=circ(b,r2);
    this.layers(A,B,c,e);this.poly(A,c,e);this.poly(B,c,e);
  }
  disk(p,r,h,c,n=16,r2=r,e=0){this.pipe(dy(p,-h/2),dy(p,h/2),r,c,n,r2,e);}
  arc(p,u,v,r,w,c,a=0,b=TAU,n=32,e=0){
    const pt=(a,r)=>add(p,add(mul(u,cos(a)*r),mul(v,sin(a)*r)));
    for(let i=0;i<n;i++){
      const x=mix(a,b,i/n),y=mix(a,b,(i+1)/n);
      this.quad(pt(x,r-w),pt(x,r),pt(y,r),pt(y,r-w),c,e);
    }
  }
  ball(p,w,h,d,c,n=6,m=4,e=0){
    let row;
    for(let j=0;j<=m;j++){
      const a=(j/m-.5)*PI;
      const b=Array.from({length:n},(_,i)=>move(p,w*cos(a)*cos(i*TAU/n),h*sin(a),d*cos(a)*sin(i*TAU/n)));
      if(row)this.layers(row,b,c,e);
      row=b;
    }
  }
  diamond(p,r,h,c,e=0){
    this.pipe(dy(p,-h),p,.002,c,4,r,e);
    this.pipe(p,dy(p,h),r,c,4,.002,e);
  }
  asset(name,p=O,angle=0,scale=1){
    const [coords,parts]=FORMS[name],v=[];
    for(let i=0;i<coords.length;i+=3)v.push(add(p,rotate(mul(coords.slice(i,i+3),scale*.001),angle)));
    for(const [col,idx] of Object.entries(parts))for(let i=0;i<idx.length;i+=3){
      this.tri(v[idx[i]],v[idx[i+1]],v[idx[i+2]],col,col==='fff183'?.82:0);
    }
    return this;
  }
  finish(){this.v=new Float32Array(this.data);this.data=null;return this;}
}
function models(){
  const out={};
  for(const key in FORMS)out[key]=new Mesh().asset(key).finish();
  return Object.assign(out,timepieces());
}
const item=(mesh,p=O,a=0,size=1,glow=0,roll=0)=>({mesh,p,a,size,glow,roll});
