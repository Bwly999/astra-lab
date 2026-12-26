// A decoded local MP3 is looped by the audio hardware. Physical UI sounds
// use short, non-melodic noise impulses through a resonant bandpass.
class TideSound{
  constructor(){this.ctx=null;this.enabled=true;this.failed=false;}
  wake(){
    if(!this.enabled||this.failed)return;
    try{
      if(!this.ctx){
        const ac=this.ctx=new (window.AudioContext||window.webkitAudioContext)();
        const master=this.master=ac.createGain();master.gain.value=.78;master.connect(ac.destination);
        const bytes=Uint8Array.from(atob(SCORE),s=>s.charCodeAt(0));
        ac.decodeAudioData(bytes.buffer,a=>{
          const track=this.track=ac.createBufferSource();
          track.buffer=a;track.loop=true;
          const level=ac.createGain();level.gain.value=.00001;level.gain.exponentialRampToValueAtTime(.48,ac.currentTime+1.6);
          track.connect(level);level.connect(master);track.start();
        },()=>{this.failed=true;});
        const grain=this.grain=ac.createBuffer(1,Math.round(ac.sampleRate*.32),ac.sampleRate),d=grain.getChannelData(0),rng=randOf(187);
        for(let i=0;i<d.length;i++)d[i]=rng()*2-1;
      }
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    }catch{this.failed=true;}
  }
  set(on){
    this.enabled=on;
    if(on)this.wake();
    if(this.ctx)this.master.gain.setTargetAtTime(on?.78:0,this.ctx.currentTime,.037);
  }
  fx(id){
    if(!this.ctx||!this.enabled||!this.grain)return;
    const ac=this.ctx,now=ac.currentTime;
    const hit=(hz,amp,dur,when,q)=>{
      const t=now+when,b=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
      b.buffer=this.grain;f.type='bandpass';f.frequency.value=hz;f.Q.value=q;
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.004);
      g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      b.connect(f);f.connect(g);g.connect(this.master);b.start(t);b.stop(t+dur+.01);
    };
    if(id==='foot'){hit(1090,.23,.087,0,2.6);hit(460,.18,.061,.014,2);}
    if(id==='tick')hit(1730,.17,.115,0,3);
    if(id==='shift'){for(let t=0;t<.24;t+=.059)hit(419+t*1300,.115,.122,t,3);}
    if(id==='join'||id==='win'){
      hit(2411,.45,.293,0,19);hit(693,.31,.255,.025,5);
      if(id==='win')for(let i=0;i<4;i++)hit(1750+i*289,.24,.3,i*.106+.084,28);
    }
  }
}
