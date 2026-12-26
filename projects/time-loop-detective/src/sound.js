// Original diegetic Foley only. No tracks, tunes, samples or network requests.
// Synthesised rain, escapement, shutters, winding ratchet, pressure and one bell.
import {shots} from './score.js'
export class Foley{
  constructor(on=true){this.enabled=on}
  unlock(context=null){
    if(!this.enabled)return
    if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});return}
    const Audio=window.AudioContext||window.webkitAudioContext
    if(!Audio)return
    try{
      this.ctx=context||new Audio()
      const a=this.ctx
      this.bus=a.createGain();this.bus.gain.value=.68;this.bus.connect(a.destination)
      this.noise=a.createBuffer(1,a.sampleRate*3,a.sampleRate)
      const data=this.noise.getChannelData(0)
      let s=184
      for(let i=0;i<data.length;i++){s=(Math.imul(1664525,s)+1013904223)>>>0;data[i]=2*s/4294967296-1}
      const rain=a.createBufferSource();rain.buffer=this.noise;rain.loop=true
      const filter=a.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1140
      this.room=a.createGain();this.room.gain.value=.034
      rain.connect(filter);filter.connect(this.room);this.room.connect(this.bus);rain.start()
    }catch{this.ctx=null;this.enabled=false}
  }
  set(v){
    this.enabled=v
    if(v)this.unlock()
    if(this.bus)this.bus.gain.setTargetAtTime(v?.68:0,this.ctx.currentTime,.045)
  }
  muteBackground(v){
    if(this.bus)this.bus.gain.setTargetAtTime(v?0:this.enabled?.68:0,this.ctx.currentTime,.045)
  }
  fx(type,delay=0,reverse=false){
    if(!this.ctx||!this.enabled)return
    const a=this.ctx
    const hit=(f,power,d,dt=0,noise=false,end=0)=>{
      const t=a.currentTime+delay+dt,g=a.createGain()
      let osc
      if(noise){
        osc=a.createBufferSource();osc.buffer=this.noise
        const bp=a.createBiquadFilter();bp.type='bandpass';bp.frequency.value=f;bp.Q.value=.86
        osc.connect(bp);bp.connect(g)
      }else{
        osc=a.createOscillator();osc.type='sine';osc.frequency.value=reverse&&end?end:f
        if(end)osc.frequency.exponentialRampToValueAtTime(reverse?f:end,t+d)
        osc.connect(g)
      }
      g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(power,t+(reverse?d-.005:.005))
      g.gain.exponentialRampToValueAtTime(.00001,t+d)
      g.connect(this.bus);osc.start(t);osc.stop(t+d+.03)
    }
    switch(type){
      case 'tick':hit(1386,.022,.053);hit(3890,.043,.05,0,true);break
      case 'wind':for(let i=0;i<4;i++)hit(3445-i*212,.148,.09,i*.056,true);break
      case 'shutter':hit(4617,.46,.139,0,true);hit(1160,.185,.222,.054,true);hit(113,.09,.184,.046);break
      case 'page':hit(2320,.158,.52,0,true);hit(972,.094,.234,.216,true);break
      case 'valve':hit(1445,.23,2.61,0,true);hit(113,.073,1.79,0,false,69);break
      case 'engage':hit(574,.072,.237);hit(1696,.054,.36);hit(730,.31,.19,0,true);break
      case 'bell':for(const [f,g,d] of [[198,.126,5.4],[398,.064,4.3],[545,.037,3.66],[855,.039,2.59],[1398,.021,1.91]])hit(f,g,d)
        hit(846,.23,.22,0,true);break
      case 'back':hit(2411,.072,.42,0,true);hit(277,.043,.247,0,false,83);break
      default:hit(1654,.084,.112,0,true);hit(633,.041,.114)
    }
  }
  follow(prev,next){
    if(!this.enabled||prev===next)return
    const reverse=next<prev
    const crosses=t=>reverse?prev>=t&&next<t:prev<t&&next>=t
    // At high scan speeds do not replay a burst of skipped sounds at once.
    if(!reverse&&crosses(300))this.fx('bell')
    if(Math.abs(prev-next)>2.2)return
    const event=name=>this.fx(name,0,reverse)
    if(Math.floor(prev)!==Math.floor(next))event('tick')
    if(shots.some(crosses))event('shutter')
    if([18.6,40.6,216.4,237.4].some(crosses))event('page')
    if([93,96.38,97.67,98.96,100.25,101.54,102.83,131,137,138.5,140,151,274.2,275.6,277,278.4,279.8].some(crosses))event('wind')
    if([49,59.9,105.6,136.78,142,173.6,204,265.4,287.8,296.7].some(crosses))event('engage')
    if([260,266.7,271.6,284.85].some(crosses))event('valve')
  }
}
