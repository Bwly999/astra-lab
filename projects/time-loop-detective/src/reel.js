import {clamp,lerp,smooth,timecode} from './score.js'
import {solveCamera,freshLens} from './lenses.js'
import {vec} from './world.js'
import {pose} from './rig.js'

// Cut sheets always use the same model and clock as the investigation.
export const rolls={
 opening:[
   [4.5,296.78,300,'clock','1936.11.17　·　雾港封馆夜','钟响了。接收七号燕的钟巢却是空的。','bell',1.1],
   [4.6,264.94,259.2,'bird','七号信使　/　最后一班','铜燕腹中，封着一段从未投递的声音。','back',1.06],
   [4.4,230,0,'hall','夜班验信员　·　你的最后一项工作','找出谁改变了邮路，燕落在哪里，又为了什么。','wind',1.15],
   [3.5,0,0,'bird','20:55:00　·　第一轮','秒针退了五圈。只有手记留了下来。','tick',1.24]
 ],
 reveal:[
   [4.4,49.8,55,'bench','Ⅰ　工具　/　东翼','离开工桌前，许禾拿走了月牙拨片。','engage',1.35],
   [5.4,136.79,143.18,'dial','Ⅱ　改道　/　20:57:17','罗笙只上了弦。许禾把分流针拨向了西侧。','wind',1.17],
   [3.8,263.72,269.08,'bird','Ⅲ　起飞　/　中央燕台','闪光灯让人错过了一瞬，机芯却没有停。','valve',1.06],
   [5.2,273.9,281.52,'rail','Ⅳ　邮路　/　西向','谁都没抱走它。邮局自己完成了运输。','valve',1.12],
   [4.2,288.6,293.4,'west','Ⅴ　抵达　/　留局待领','七号燕落入西匣。它没有失踪。','engage',1.26],
   [4.9,26,30,'book','Ⅵ　收件人　/　1926','一封给十七岁禾禾的私信，被压在清册里十年。','page',1.21],
   [5,185,189,'bench','Ⅶ　许禾　/　1936','她让那封信赶在封存前，回到自己名下。','page',1.146],
   [4.6,296.8,300,'clock','21:00:00　·　五分钟之后','验信员，钟走过去了。现在轮到你盖章。','bell',1.05]
 ],
 return:[
   [4.3,290.4,294.4,'west','签收　·　验印无误','你盖下「妥投」。许禾旋紧蜡筒，听见久违的海风。','engage',1.24],
   [5.5,178.6,183.33,'bench','第七封口信　·　父亲','「禾禾，爸爸的表总慢五分钟。我没舍得修。」','page',1.39],
   [6.4,3,9,'bird','蜡筒末尾有一段短短的笑声','「多出来的五分钟，刚够我从码头，走回咱们家。」','tick',1.245],
   [4.8,299,300,'hall','终章　/　迟到的回音','次日清晨，旧邮局的钟第一次走准了。','bell',1.132]
 ],
 seal:[
   [4.4,293,296,'west','封存　·　待复核','你照规章封了西匣。许禾没有争辩。','engage',1.185],
   [5.8,195.7,200.7,'bench','次日　·　申领处','她递上小像。复核员把两处「许远舟」并排摆好。','page',1.21],
   [5.5,27,31,'book','补登　/　私人来信','罗笙补上许禾的全名，又在清册里添了一栏「乳名」。','page',1.24],
   [5,299,300,'clock','终章　/　明日再投','这一早，罗笙又找出了三封只写着乳名的信。','bell',1.26]
 ]
}
export const lengths=Object.fromEntries(Object.entries(rolls).map(([id,shots])=>[id,shots.reduce((a,b)=>a+b[0],0)]))
export function cut(roll,seconds){
  const seq=rolls[roll]
  let elapsed=seconds
  for(let i=0;i<seq.length;i++){
    const [duration,a,b,lens,stamp,line,sound,zoom]=seq[i]
    if(elapsed<duration||i===seq.length-1){
      const u=clamp(elapsed/duration)
      const t=lerp(a,b,u*.7+smooth(0,1,u)*.3)
      return {index:i,t,u,lens,stamp,line,sound,zoom,fade:Math.max(1-smooth(0,.31,elapsed),smooth(duration-.35,duration,elapsed))}
    }
    elapsed-=duration
  }
}
export function filmFrame(w,roll,seconds,fx=true){
  const k=cut(roll,seconds),s=pose(w,k.t),lens=freshLens(k.lens)
  lens.zoom=k.zoom*(.969+.076*k.u);lens.yaw=.096*(k.u-.5)
  const q=solveCamera(w,lens,s)
  if(k.lens==='bench'){
    if(k.t>100){
      q.eye.set(3.743,2.382,4.091+.14*k.u);q.at.set(3.611,1.173,2.853)
      q.fov=w.camera.aspect<.85?46:36
    }else{
      q.eye.set(3.746,1.846,4.16-.146*k.u);q.at.set(4.399,1.39,2.299)
      q.fov=w.camera.aspect<.85?48:35
    }
  }
  if(k.lens==='bird'&&k.t>262)q.at.y=1.939+.241*k.u
  w.aim(q.eye,q.at,q.fov)
  if(!fx)w.uniforms.shutter.value=0
  w.draw(k.t,true)
  return k
}
export function titleFrame(w,seconds,animate=true){
  let f=animate?seconds:2
  const t=3.42+Math.sin(f*.172)*3.055
  pose(w,t)
  const a=w.camera.aspect
  if(a>=1){
    const e=vec([.91+.26*Math.sin(f*.15),1.964+.059*Math.sin(f*.319),3.125+.095*Math.cos(f*.192)])
    const camToBird=Math.hypot(e.x,e.z)
    const offset=Math.tan(33*Math.PI/360)*camToBird*a*.49
    const focus=vec([-offset,1.838,.16])
    w.aim(e,focus,33)
  }else{
    w.aim(vec([.87+.16*Math.sin(f*.17),2.121,3.06]),vec([-.083,1.432,0]),clamp(36/a,37,71))
  }
  w.draw(t,true)
}
