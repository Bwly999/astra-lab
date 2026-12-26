const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const code=['logic','levels','passport'].map(f=>fs.readFileSync(path.join(__dirname,'../src/'+f+'.js'),'utf8')).join('\n');
const {ticket,readTicket,letters,levels,state0,stateKey,choices,validStop}=new Function(code+'\nreturn {ticket,readTicket,letters,levels,state0,stateKey,choices,validStop}')();
let valid=0,rejected=0;
for(const [i,l] of levels.entries()){
  const queue=[state0(l)],seen=new Set([stateKey(queue[0])]);
  for(const s of queue){
    for(const [,next] of choices(l,s)){
      const key=stateKey(next);
      if(!seen.has(key)){queue.push(next);seen.add(key);}
    }
    if(s.at==='O'){assert(!validStop(l,s));continue;}
    for(const won of [i,8]){
      const text=ticket(won,i,s);
      assert.deepEqual(readTicket(' '+text.toLowerCase().replaceAll('-',' ')+' '),{won,index:i,stop:s});
      valid++;
      for(const k of [2,3,4,6,7,8]){
        const other=letters[(letters.indexOf(text[k])+1)%32];
        assert.equal(readTicket(text.slice(0,k)+other+text.slice(k+1)),null);
        rejected++;
      }
    }
  }
}
for(const input of ['','T-222-222','prototype','T-A05-I9S','PARALLAX'])assert.equal(readTicket(input),null);
console.log({roundTrips:valid,singleDigitErrorsCaught:rejected});
