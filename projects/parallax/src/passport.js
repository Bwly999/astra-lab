// Portable progress for file viewers without persistent localStorage.
// A short, human-readable record with two check digits. No account, device
// identifier, network request or clipboard permission is involved.
const letters='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const has=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
const visits=new WeakMap();
function validStop(l,state){
  if(!state||typeof state.at!=='string'||state.at==='O'||!has(l.nodes,state.at))return false;
  if(![0,1,2,3].includes(state.k)||![0,1].includes(state.t)||![0,1].includes(state.r)||![0,1,2,3].includes(state.bits))return false;
  if(!visits.has(l)){
    const start=state0(l),seen=new Set([stateKey(start)]),queue=[start];
    for(const s of queue)for(const [,q] of choices(l,s)){
      const key=stateKey(q);
      if(!seen.has(key)){seen.add(key);queue.push(q);}
    }
    visits.set(l,seen);
  }
  return visits.get(l).has(stateKey(state));
}
function ticket(won,index,state){
  const n=Object.keys(levels[index].nodes).indexOf(state.at);
  const data=(5<<17)|(won<<13)|(index<<10)|(n<<6)|(state.k<<4)|(state.t<<3)|(state.r<<2)|state.bits;
  const a=[15,10,5,0].map(shift=>(data>>shift)&31);
  const x=(a[0]+3*a[1]+11*a[2]+15*a[3]+7)&31;
  const y=(5*a[0]+13*a[1]+a[2]+3*a[3]+19)&31;
  const code=[...a,x,y].map(i=>letters[i]).join('');
  return 'T-'+code.slice(0,3)+'-'+code.slice(3);
}
function readTicket(text){
  const code=text.replace(/[\s-]/g,'').toUpperCase();
  if(!/^T[2-9A-HJ-NP-Z]{6}$/.test(code))return null;
  let data=0;
  for(const c of code.slice(1,5))data=data*32+letters.indexOf(c);
  const won=(data>>13)&15,index=(data>>10)&7,l=levels[index];
  if((data>>17)!==5||won>8||index>won)return null;
  const stop={at:Object.keys(l.nodes)[(data>>6)&15],k:(data>>4)&3,t:(data>>3)&1,r:(data>>2)&1,bits:data&3};
  if(!validStop(l,stop)||ticket(won,index,stop).replace(/-/g,'')!==code)return null;
  return {won,index,stop};
}
