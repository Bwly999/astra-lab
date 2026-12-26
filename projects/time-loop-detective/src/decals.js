import * as T from 'three'
const dark='#532c22',gold='#cca258',navy='#172c32',ivory='#ffebbf'
const serif='Harbour,"Songti SC","Noto Serif CJK SC",serif'
const plates=new Map()
const documentNodes={ledger:'Ledger',family:'Portrait',slip:'Receipt'}
export function originalPrint(id){
  const image=plates.get(documentNodes[id])?.canvas
  return image?.toDataURL('image/png')||''
}
export function exportPrints(){
  return Object.fromEntries([...plates].map(([name,{canvas,...props}])=>[name,{...props,image:canvas.toDataURL('image/png')}]))
}
export function printAssets(o,paper){
  function decal(parent,p,w,h,angle,paint,width=768){
    const texture=paper(width,Math.round(width*h/w),paint)
    plates.set(parent,{p,w,h,angle,canvas:texture.image})
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=4
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
    plane.position.set(...p);plane.rotation.x=angle;plane.userData.pass=true
    o[parent].add(plane)
    return plane
  }
  function label(c,x,y,s,t,color=ivory,font=serif,weight=600){
    c.font=weight+' '+s+'px '+font;c.textBaseline='middle';c.textAlign='center';c.fillStyle=color;c.fillText(t,x,y)
  }
  function ruling(c,x,y,w,h,co=gold){c.strokeStyle=co;c.lineWidth=4;c.strokeRect(x,y,w,h)}
  for(const [key,en,zh] of [['Claims','REGISTRY','收 发 · 西'],['Bench','ATELIER','机 务 · 东']]){
    decal(key,[0,.494,.755],1.01,.41,0,(c,w,h)=>{
      label(c,w/2,108,94,zh);label(c,w/2,227,45,en,gold,'Georgia')
      for(let s of [-1,1])label(c,w/2+s*277,h/2,48,'✦',gold)
    })
  }
  decal('Ledger',[0,.079,0],.76,.563,-Math.PI/2,(c,w,h)=>{
    c.fillStyle='#ebd4a5';c.fillRect(0,0,w,h);ruling(c,19,19,w-38,h-38,'#aa6841')
    label(c,w/2,74,48,'雾 港 · 封 存 清 册',dark)
    label(c,w/2,135,28,'REGISTRY     /     17 NOV 1936',dark,'Georgia')
    c.fillStyle='#935436';c.fillRect(54,170,w-108,4)
    label(c,w/2,223,38,'07　铜燕私信蜡筒　寄件人许远舟',dark)
    label(c,w/2,301,53,'致 禾禾　十七岁亲启',dark)
    label(c,w/2,384,43,'1926.11.17　未投递',dark)
    label(c,w/2,478,38,'今夜归巢后随馆封存','#9e322b')
    c.translate(654,434);c.rotate(-.22);ruling(c,-73,-52,146,104,'#af382c')
    label(c,0,0,42,'未领','#af382c')
  })
  decal('Portrait',[0,.045,0],.461,.457,-Math.PI/2,(c,w,h)=>{
    c.fillStyle='#efdcaf';c.fillRect(0,0,w,h);ruling(c,19,19,w-38,h-38,'#9a653f')
    label(c,w/2,113,68,'禾禾 · 十七岁',dark)
    label(c,w/2,246,70,'1926.11.17',dark,'Georgia')
    label(c,w/2,391,53,'第一副护目镜',dark)
    label(c,w/2,489,52,'给我的女儿许禾',dark)
    label(c,w/2,628,57,'爸爸　许远舟','#9e4a2d')
  })
  decal('Receipt',[0,.009,0],.437,.201,-Math.PI/2,(c,w,h)=>{
    ruling(c,11,10,w-22,h-20,dark)
    label(c,w/2,107,71,'留局待领凭单',dark)
    label(c,w/2,243,58,'西匣 · 凭本人印取件','#a3362e')
  })
  // Clock nest receives a bronze inscription under the doors.
  decal('Nest',[0,2.357,-3.834],2.11,.108,0,(c,w,h)=>{
    c.fillStyle=navy;c.fillRect(0,0,w,h)
    label(c,w/2,h/2,28,'归 巢    •    THE  ROOST    •    07',ivory)
  },768)
}
