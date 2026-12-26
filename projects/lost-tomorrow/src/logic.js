/* Pure rules. No DOM, random number generator, timers or remote calls. */
function makeRules(site) {
  const seq = n => Array.from({length:n},(_,i)=>i)
  const mod = (n,m) => ((n%m)+m)%m
  const eq = (a,b) => a.length === b.length && a.every((n,i)=>n===b[i])
  const pair = (a,b) => [a,b].sort((x,y)=>x-y).join('-')
  const sameSet = (a,b) => a.length===b.length && b.every(x=>a.includes(x))
  const digits = site.code.plates.map(([bars,dots]) => bars*site.code.bundle+dots)
  if(site.code.start==='right') digits.reverse()
  const adjacent = (a,b) => site.chart.edges.some(e=>e.includes(a)&&e.includes(b)&&a!==b)
  function waterRoute(route) {
    if(route.length!==5 || route[0]!==0 || new Set(route).size!==route.length) return false
    const way = route.map(i=>site.chart.nodes[i]?.[2])
    return route.slice(1).every((v,i)=>adjacent(route[i],v)) &&
      eq(way.slice(1,4),digits) && ['west','east'].includes(way.at(-1))
  }
  function angle(day,key) {
    const [first,period] = site.sky[key]
    return 360*mod(day-first,period)/period
  }
  const aligned = (day,bearing) =>
    day>=1 && day<=site.sky.cycle && ['red','white'].every(k=>angle(day,k)===site.sky.bearing[bearing])
  function joins(order) {
    if(!sameSet(order,seq(4))) return [-1]
    const {seams,first,last}=site.mural
    const broken=[]
    let prev=first
    for(let i=0;i<order.length;i++) {
      const [l,r]=seams[order[i]]
      if(l!==prev) broken.push(i)
      prev=r
    }
    if(prev!==last) broken.push(4)
    return broken
  }
  const rotMask = (m,t) => ((m << t) | (m >> (4-t))) & 15
  const neighbor = (id,d) => {
    const x=id%3+[0,1,0,-1][d], y=Math.floor(id/3)+[-1,0,1,0][d]
    return x<0||x>2||y<0||y>2 ? -1 : y*3+x
  }
  // N=1 E=2 S=4 W=8. Traverse only wetted passages, count a leak on the wet side.
  function trace(turns) {
    const {mask,docks,mouth,fresh}=site.gate
    const pipe=mask.map((m,i)=>rotMask(m,turns[i]))
    const [first,source]=mouth
    const inlet=!!(pipe[first]&source)
    const wet=inlet?[first]:[], leaks=[], exits=[]
    let salt=false
    for(let j=0;j<wet.length;j++) {
      const i=wet[j]
      for(let d=0;d<4;d++) {
        const port=1<<d
        if(!(pipe[i]&port))continue
        if(i===first && port===source)continue
        const next=neighbor(i,d)
        if(next===-1) {
          if(docks.some(([n,p])=>n===i&&p===port))exits.push(i)
          else if(fresh.some(([n,p])=>n===i&&p===port))salt=true
          else leaks.push([i,d])
        } else if(!(pipe[next] & (1<<((d+2)%4))))leaks.push([i,d])
        else if(!wet.includes(next))wet.push(next)
      }
    }
    return {wet,pipe,leaks,exits,inlet,salt,ok:inlet&&!salt&&!leaks.length&&exits.length===docks.length}
  }
  // The argument requires two distinct primary sources per claim.
  // Card indices are stable even when the two investigations are played in reverse order.
  const briefs=[{choice:1,proof:[2,5]},{choice:2,proof:[3,6]},{choice:0,proof:[4,7]}]
  function argue(row,choice,proof) {
    const req=briefs[row]
    return req && choice===req.choice && sameSet(proof,req.proof)
  }
  function fresh() {
    return {
      format:'LT/1', started:false, muted:true, calm:false,
      seen:[0,0,0,0,0,0], solved:[], hints:[0,0,0,0,0,0], attempts:[0,0,0,0,0,0],
      note:'', links:[], last:-1, returnTo:'map',
      dials:[0,0,0], route:[0], bearing:'east', day:1, panels:site.mural.loose.slice(),
      reading:-1, pipes:site.gate.initial.slice(), lifted:false,
      claims:[-1,-1,-1], proofs:[[],[],[]], filed:0, turn:2, seal:false,
      title:-1, memory:[], highContrast:false
    }
  }
  const available = (s,i) => !!site.requires[i] && site.requires[i].every(j=>s.solved.includes(j))
  const nextSites = s=>seq(6).filter(i=>available(s,i)&&!s.solved.includes(i))
  const earned = s=>[
    s.solved.includes(0),s.solved.includes(1),s.solved.includes(1),s.solved.includes(2),
    s.solved.includes(3),s.solved.includes(4),s.solved.includes(4),!!(s.seen[5]&1)
  ].flatMap((ok,i)=>ok?[i]:[])
  const observe = (s,i,spot) => {
    if(available(s,i)&&Number.isInteger(spot)&&spot>=0&&spot<3)s.seen[i]|=1<<spot
  }
  function test(i,s) {
    if(!available(s,i)||s.seen[i]!==7)return '先把三处观察点的拓片收齐。'
    switch(i) {
      case 0:
        if(eq(digits,s.dials))return ''
        if(eq(digits,s.dials.slice().reverse()))return '三组刻数都认出来了。再看双缺，从哪一侧起读？'
        if(s.dials.some(n=>n>=8))return '盘背没有出现两道束纹。检查每束所含的数目。'
        return '刻数未吻合。把每格的束纹和散钉合在一起算。'
      case 1:
        if(waterRoute(s.route))return ''
        if(s.route.length<5)return '从潮口出发，经过三个水深标，再接到一处终点。'
        if(typeof site.chart.nodes[s.route.at(-1)][2]==='number')return '三个水标已经足够。最后一步要落到坞口或水池，点上一个标退回。'
        if(s.route.at(-1)===9)return '东池这条路的水标与铜盘不合。每一段都要对应。'
        return '有一处水深与铜盘不合。相邻不代表可以跳过中间的水标。'
      case 2:
        if(s.bearing!==site.chart.nodes[s.route.at(-1)]?.[2])return '方位和你在导潮图上找到的出水口不同。'
        if(aligned(s.day,s.bearing))return ''
        if(['red','white'].some(k=>angle(s.day,k)===site.sky.bearing[s.bearing]))return '只有一颗月过标。另一颗还要多久才会经过这里？'
        return '两个轨道都有偏差。先从一颗月的首夜按周期向后推。'
      case 3: {
        const gaps=joins(s.panels)
        if(gaps.length)return '斜光下有 '+gaps.length+' 处断纹未接上，别漏看左右两端的边框。'
        if(s.reading===-1)return '水纹已接通。再辨认画中屋与舟的组合字。'
        if(s.reading!==1)return '画里的屋顶随同船肋移动。留意这个字两部分的上下位置。'
        return ''
      }
      case 4: {
        const t=trace(s.pipes)
        if(!t.inlet)return '海潮被挡在第一块转芯外。先让上缘的接口朝向来水。'
        if(t.salt)return '盐水进了东池。保留净水，切断这条支路。'
        if(t.leaks.length)return '水从橙色缺口漏出。让湿管的两端彼此相接。'
        if(!t.ok)return '只有一池受水。桥还连着两边，不能单独抬起。'
        if(!s.lifted)return '两池已经接通。先试水，让水位托起连桥。'
        return ''
      }
      case 5: {
        const r=s.filed
        if(r>=briefs.length)return ''
        if(s.claims[r]===-1 || s.proofs[r].length!==2)return '选择一项判断和两份彼此独立的佐证。'
        if(s.claims[r]!==briefs[r].choice)return [
          '这项判断无法解释井底和每天的配给变化。请重新审视迁离的原因。',
          '那一夜的水位和闸机的流向，能同时支持这个过程吗？',
          '再看数字左侧的组合字。这里究竟在清点什么？'
        ][r]
        if(!argue(r,s.claims[r],s.proofs[r]))return [
          '一份证据需要指向水质，另一份需要指向剩余供应。',
          '两条证据应分别证明时机和实际的进水方式。',
          '需要一份能辨认单位的图像，和一份使用这单位的记录。'
        ][r]
        return ''
      }
      default:return '未发现这处遗址。'
    }
  }
  function submit(s,i) {
    if(s.solved.includes(i))return {solved:true}
    const error=test(i,s)
    if(error) {
      if(available(s,i))s.attempts[i]++
      return {error}
    }
    if(i===5&&s.filed<3) {
      const key=pair(...s.proofs[s.filed])
      if(!s.links.includes(key))s.links.push(key)
      s.filed++
      if(s.filed<3)return {filed:s.filed}
    }
    s.solved.push(i)
    return {solved:true}
  }

  // Copy known values only. A save may be supplied as untrusted text by the player.
  function restore(raw) {
    const invalid=()=>{ throw new Error('存档格式或调查进度无效。原存档已保留。') }
    if(typeof raw!=='string'||raw.length>60000)invalid()
    let o
    try{o=JSON.parse(raw)}catch{invalid()}
    if(o?.format!=='LT/1')invalid()
    const s=fresh()
    const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max?v:invalid()
    const arr=(a,n,min,max,unique=false)=>{
      if(!Array.isArray(a)||(n!==null&&a.length!==n)||a.length>32||
        (unique&&new Set(a).size!==a.length))invalid()
      return a.map(v=>integer(v,min,max))
    }
    for(const k of ['started','muted','calm','lifted','seal','highContrast']){
      if(typeof o[k]!=='boolean')invalid()
      s[k]=o[k]
    }
    s.seen=arr(o.seen,6,0,7)
    s.hints=arr(o.hints,6,0,3)
    s.attempts=arr(o.attempts,6,0,Number.MAX_SAFE_INTEGER)
    s.dials=arr(o.dials,3,0,8)
    s.route=arr(o.route,null,0,9,true)
    if(s.route[0]!==0||s.route.length>5||!s.route.slice(1).every((n,i)=>adjacent(s.route[i],n)))invalid()
    s.day=integer(o.day,1,site.sky.cycle)
    s.bearing=['west','east'].includes(o.bearing)?o.bearing:invalid()
    s.panels=arr(o.panels,4,0,3,true)
    s.reading=integer(o.reading,-1,2)
    s.pipes=arr(o.pipes,9,0,3)
    if(s.lifted&&!trace(s.pipes).ok)invalid()
    s.claims=arr(o.claims,3,-1,2)
    if(!Array.isArray(o.proofs)||o.proofs.length!==3)invalid()
    s.proofs=o.proofs.map(a=>Array.isArray(a)&&a.length<=2?arr(a,null,0,7,true):invalid())
    s.filed=integer(o.filed,0,3)
    for(let i=0;i<s.filed;i++)if(!argue(i,s.claims[i],s.proofs[i]))invalid()
    s.turn=integer(o.turn,0,3)
    s.title=integer(o.title,-1,1)
    s.memory=arr(o.memory,null,0,5,true)
    for(const i of arr(o.solved,null,0,5,true)){
      if(test(i,s)||(i===5&&s.filed!==3))invalid()
      s.solved.push(i)
    }
    if(s.memory.some(i=>!s.solved.includes(i))||s.seen.some((bits,i)=>bits&&!available(s,i))||
       (s.filed&&s.seen[5]!==7)||(s.filed===3&&!s.solved.includes(5))||
       (s.seal&&(!s.solved.includes(5)||s.turn!==0))||(s.title!==-1&&!s.seal))invalid()
    s.note=typeof o.note==='string'&&o.note.length<=5000?o.note:invalid()
    const cards=earned(s)
    if(!Array.isArray(o.links)||o.links.length>28)invalid()
    s.links=[...new Set(o.links)].map(k=>{
      if(typeof k!=='string'||!/^[0-7]-[0-7]$/.test(k))invalid()
      const [a,b]=k.split('-').map(Number)
      return a<b&&cards.includes(a)&&cards.includes(b)?k:invalid()
    })
    if(s.proofs.flat().some(i=>!cards.includes(i)))invalid()
    s.last=integer(o.last,-1,5)
    if(s.last!==-1&&!available(s,s.last))invalid()
    s.returnTo=['map','inspect','work','brief','seal','ending','report'].includes(o.returnTo)?o.returnTo:'map'
    return s
  }
  return {seq,eq,mod,pair,sameSet,digits,adjacent,waterRoute,angle,aligned,joins,rotMask,trace,argue,
    fresh,available,nextSites,observe,earned,test,submit,restore}
}
if(typeof module!=='undefined' && module.exports) module.exports = makeRules
