// Each plan is drawn in world coordinates. A bridge records the two
// physical docking faces, never a bearing or a sequence of solution moves.
function plan(start,points,runs,bridges,opts={}){
  const nodes={},edges=[];
  for(const [id,p] of Object.entries(points))nodes[id]={id,p};
  for(const run of runs){
    for(let i=1;i<run.length;i++)edges.push({a:run[i-1],b:run[i],lock:0});
  }
  for(const [a,u,b,v,lock=0] of bridges)edges.push({a,u,b,v,lock});
  if(opts.door){
    const e=edges.find(e=>(e.a+e.b)===opts.door[0]);
    e.lock=opts.door[1];
  }
  return {start,nodes,edges,arms:[],switches:[],tilt:false,...opts};
}
const levels=[
  plan(3,{
    S:[0,0,0],J:[0,.4,-1],A:[0,.8,-2],B:[3,2.8,0],C:[4,2.8,0],D:[4,3.2,-1],O:[4,3.6,-2]
  },['SJA','BCDO'],[['A','e','B','w']]),
  plan(0,{
    S:[0,0,0],A:[1,.4,0],B:[3,2.4,-3],C:[4,2.4,-3],D:[4,2.8,-4],
    E:[1,4.8,-6],F:[0,4.8,-6],O:[0,5.2,-5]
  },['SA','BCD','EFO'],[['A','n','B','s'],['D','w','E','e']]),
  plan(2,{
    S:[0,0,0],C:[0,.4,-1],D:[0,.4,-2],A:[1,.4,-1],B:[4,2.4,-3],
    K:[4,2.8,-2],E:[-3,2.4,-4],F:[-4,2.4,-4],O:[-5,2.8,-4]
  },['SCD','CA','BK','EFO'],[['A','e','B','w'],['D','w','E','e',1]],{key:'K'}),
  plan(1,{
    S:[-2,.2,0],J:[-1,.6,0],R:[0,1,0],A:[1,1,0],B:[4,3,2],K:[4,3.4,3],D:[-2,3,-4],O:[-2,3.4,-5]
  },['SJRA','BK','DO'],[['A','e','B','w'],['A','e','D','s',1]],
    {key:'K',arms:[['A','R',1]],switches:['R']}),
  plan(3,{
    S:[0,0,0],A:[0,.4,-1],B:[3,2.4,-3],P:[4,2.4,-3],C:[5,2.4,-3],D:[3,4.4,0],O:[3,4.8,1]
  },['SA','BPC','DO'],[['A','e','B','w'],['C','s','D','n',2]],{sundial:['P',0,-1.42]}),
  plan(3,{
    S:[0,0,0],A:[1,.4,0],B:[-.5,3.4,-2.5],C:[-.5,3.4,-3.5],R:[.5,3.8,-3.5],
    D:[1.5,3.8,-3.5],E:[2.5,5.8,-7.5],O:[3.5,6.2,-7.5]
  },['SA','BCRD','EO'],[['A','n','B','s'],['D','e','E','s']],
    {tilt:true,arms:[['D','R',1]],switches:['R']}),
  plan(2,{
    S:[-2,.2,0],J:[-1,.6,0],R:[0,1,0],U:[0,1,-1],T:[0,1,-2],A:[1,1,0],C:[1,1,-2],
    B:[-1.5,4,3.5],K:[-2.5,4,3.5],D:[4,3,-4],P:[5,3,-4],O:[6,3.4,-4]
  },['SJRA','RUTC','BK','DPO'],[['A','e','B','n'],['C','e','D','w',1]],
    {tilt:true,key:'K',sundial:['P',0,1.42],arms:[['A','R',-1],['C','T',1]],switches:['R','T'],door:['PO',2]}),
  plan(3,{
    S:[0,0,0],A:[0,.4,-1],B:[3,2.4,1],R:[4,2.4,1],D:[5,2.4,1],U:[4,2.8,0],T:[4,3.2,-1],
    C:[5,3.2,-1],E:[5.5,5.4,4.5],P:[6.5,5.4,4.5],F:[8,5.2,-3],K:[8,5.6,-4],
    G:[2.5,6.2,-4.5],O:[2.5,6.6,-5.5]
  },['SA','BRD','RUTC','EP','FK','GO'],[['A','e','B','w'],['D','e','E','n'],['C','e','F','w'],['C','e','G','s',3]],
    {tilt:true,key:'K',sundial:['P',-1.42,0],arms:[['D','R',-1],['C','T',1]],switches:['R','T']})
];
