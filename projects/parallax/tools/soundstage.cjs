// Run the same noise bursts, filter envelopes and gains as the game on an
// offline Web Audio clock. This lets a recorder take any amount of real time
// between video frames. The embedded MP3 is mixed from its original bytes once.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const sampleRate=44100;
function installFoley({seconds,sampleRate}){
  let mixer,events=0;
  window.AudioContext=class {
    constructor(){
      mixer=new OfflineAudioContext(1,sampleRate*seconds,sampleRate);
      this.sampleRate=sampleRate;this.destination=mixer.destination;this.state='running';
    }
    get currentTime(){return (performance.now()-1000)/1000;}
    decodeAudioData(){/* Music is mixed separately to include the title sequence. */}
    createBuffer(...args){return mixer.createBuffer(...args);}
    createGain(){return mixer.createGain();}
    createBiquadFilter(){return mixer.createBiquadFilter();}
    createBufferSource(){events++;return mixer.createBufferSource();}
    suspend(){return Promise.resolve();}
    resume(){return Promise.resolve();}
  };
  window.renderEvents=async()=>{
    const buffer=await mixer.startRendering(),data=buffer.getChannelData(0);
    const bytes=new Uint8Array(data.length*2),view=new DataView(bytes.buffer);
    let peak=0;
    for(let i=0;i<data.length;i++){
      peak=Math.max(peak,Math.abs(data[i]));
      view.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(data[i]*32767))),true);
    }
    window.getEventBytes=({at,n})=>{
      let s='';
      for(let i=at;i<at+n;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,Math.min(i+16384,at+n)));
      return btoa(s);
    };
    return {events,peak,samples:data.length};
  };
}
async function writeFoley(page,dest,seconds){
  const result=await page.evaluate(()=>window.renderEvents());
  assert.equal(result.samples,sampleRate*seconds);
  assert(result.events>100&&result.peak>.001&&result.peak<1,'missing or clipped event track');
  const chunks=[];
  for(let at=0;at<result.samples*2;at+=262144){
    const payload=await page.evaluate(p=>window.getEventBytes(p),{at,n:262144});
    chunks.push(Buffer.from(payload,'base64'));
  }
  const pcm=Buffer.concat(chunks);
  assert.equal(pcm.length,sampleRate*seconds*2);
  fs.writeFileSync(path.join(dest,'effects.pcm'),pcm);
  console.log('Web Audio',result);
}
function chapters(dest,fps,finish){
  const list=JSON.parse(fs.readFileSync(path.join(dest,'markers.json'),'utf8'));
  const titles=['启航 / Set sail','初潮 / First Tide','折返的风 / Return Wind','引潮石 / Tideglass',
    '转轴花园 / Pivot Garden','正午的影子 / Noon Shadow','天井 / Sky Well',
    '双生星盘 / Twin Dials','归航线 / Home Bearing','归航 / Homecoming'];
  assert.equal(list.length,titles.length);
  const file=path.join(dest,'chapters.txt');
  const rows=[';FFMETADATA1'];
  for(const [i,m] of list.entries()){
    assert.equal(m.chapter,i);
    rows.push('[CHAPTER]','TIMEBASE=1/'+fps,'START='+m.frame,'END='+(list[i+1]?.frame??finish),'title='+titles[i]);
  }
  fs.writeFileSync(file,rows.join('\n')+'\n');
  return file;
}
function soundtrack(root,dest,seconds){
  const pcm=path.join(dest,'effects.pcm');
  assert.equal(fs.statSync(pcm).size,sampleRate*seconds*2,'Record or --check first');
  return ['-i',path.join(root,'art','tide.mp3'),
    '-f','s16le','-ar',String(sampleRate),'-ac','1','-i',pcm,
    '-filter_complex',
    '[1:a]aloop=loop=1:size='+sampleRate*63+',asetpts=N/SR/TB[music];'+
    '[2:a]pan=stereo|c0=c0|c1=c0[fx];'+
    "[music][fx]amix=inputs=2:weights='1.25 1.75':normalize=0:duration=first,"+
    'afade=t=in:st=0:d=1,afade=t=out:st=123.1:d=2.85,alimiter=limit=0.93:level=0:latency=1[mix]'];
}
module.exports={sampleRate,installFoley,writeFoley,chapters,soundtrack};
