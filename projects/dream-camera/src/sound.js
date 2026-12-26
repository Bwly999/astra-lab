// Web Audio ambience and contact effects. No external recordings.
let audioEngine=null;
class Soundscape{
  constructor(ctx,offline=false){
    this.ctx=ctx;this.offline=offline;this.at=0;this.live=false;this.regionId=-1;
    const c=ctx,bus=this.bus=c.createGain();bus.gain.value=0;
    const safety=c.createDynamicsCompressor();
    safety.threshold.value=-10;safety.knee.value=8;safety.ratio.value=4;
    safety.attack.value=.008;safety.release.value=.2;bus.connect(safety).connect(c.destination);
    const seed=seedRand(9527),noise=this.noise=c.createBuffer(1,Math.round(c.sampleRate*4.2),c.sampleRate);
    const out=noise.getChannelData(0);for(let i=0;i<out.length;i++)out[i]=seed(-1,1);
    this.air=[];
    // Filter centre, resonance and relative level for each acoustic space.
    [[426,.58,.079],[731,.55,.096],[174,.92,.083],[323,1.55,.083],[1640,1.17,.043],[294,.56,.072]].forEach(([freq,q,vol],i)=>{
      const s=c.createBufferSource(),eq=c.createBiquadFilter(),g=c.createGain();
      s.buffer=noise;s.loop=true;eq.type='bandpass';eq.frequency.value=freq;eq.Q.value=q;g.gain.value=0;
      s.connect(eq).connect(g).connect(bus);
      const flutter=c.createOscillator(),depth=c.createGain();
      flutter.frequency.value=i===1?.177:.083+i*.032;depth.gain.value=freq*.27;
      flutter.connect(depth).connect(eq.frequency);flutter.start(0);s.start(0,i*.51);
      this.air.push({g,vol})
    });
  }
  time(){return this.offline?this.at:this.ctx.currentTime}
  async start(id=0){
    const c=this.ctx;if(!this.offline&&c.state==='suspended')await c.resume();
    this.live=true;this.region(id);this.volume(!muted);
  }
  volume(on){this.bus.gain.setTargetAtTime(on?.87:0,this.time(),on?.28:.059)}
  region(i){
    this.regionId=i;const t=this.time();
    this.air.forEach(({g,vol},j)=>g.gain.setTargetAtTime(j===i?vol:0,t,.56));
  }
  hiss(start,duration,from,to,level,q=.94,pan=0,attack=.01){
    const c=this.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
    const t=this.time()+start;s.buffer=this.noise;
    f.type='bandpass';f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+duration);f.Q.value=q;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+min(attack,duration*.35));g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    s.connect(f).connect(g);
    if(c.createStereoPanner&&pan!==0){let p=c.createStereoPanner();p.pan.value=pan;g.connect(p).connect(this.bus)}else g.connect(this.bus);
    s.start(t,(from*.002)%2);s.stop(t+duration+.01)
  }
  foot(id,loud){
    if(id===2)return;
    const wet=id===1;
    this.hiss(0,wet?.39:.14,wet?820:237,wet?1860:82,.23*loud,.78,.08);
    this.hiss(.019,wet?.37:.095,wet?2280:id===4?1683:1069,417,(wet?.135:.079)*loud,.5,-.09);
  }
  shutter(found){
    this.hiss(0,.069,2880,441,.57,.66,-.12,.001);
    this.hiss(.052,.105,910,287,.64,.72,.06,.002);
    this.hiss(.102,.079,3676,945,.31,.95,.15,.001);
    if(found){
      this.hiss(.137,.99,760,4900,.12,1.55,.17,.17);
      this.hiss(.14,1.72,1040,179,.16,1.6,-.19,.25)
    }
  }
  cross(id,lens){
    this.hiss(0,lens?1.21:.94,239,lens?3500:981,.24,.82,.19,.18);
    this.hiss(.081,1.31,1470,127,.18,1.24,-.27,.13)
  }
}
function startSound(){
  if(!audioEngine){
    try{
      const ctx=new (window.AudioContext||window.webkitAudioContext)();
      audioEngine=new Soundscape(ctx);
      audioEngine.start(P.id).catch(()=>{soundIssue=true;syncPrefs()});
    }catch(err){soundIssue=true;syncPrefs()}
  }else{
    if(audioEngine.ctx.state==='suspended')audioEngine.ctx.resume().catch(()=>{});
    if(audioEngine.regionId!==P.id)audioEngine.region(P.id);
    audioEngine.volume(!muted)
  }
}
