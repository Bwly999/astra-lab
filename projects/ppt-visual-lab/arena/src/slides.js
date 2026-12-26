/* Scene IR and deterministic SVG renderer. Coordinates on a 1280 × 720 artboard.
   Each visible text node records its intended ink/paper pair and role for DOM QA. */
const caseData = {
  id:'latency-synthetic-v1', synthetic:true, unit:'ms', direction:'lower-is-better',
  series:[
    {name:'常规请求', before:'5.30', after:'1.18', delta:'−77.7%'},
    {name:'超大请求', before:'1.00', after:'1.40', delta:'+40%'}
  ], decision:'暂不合并', next:'超大请求待复测'
};
const styles = [
  {id:'folio', name:'铅字年鉴', bg:'#f7f1df', ink:'#27271f', sub:'#605d49', a:'#145340', b:'#9e3320', on:'#fff8e6',
   face:'Yearbook',num:'Yearbook',furniture:'细双线 · 菱形铅印 · 宋体', corner:'花饰', stamp:'The Latency Review'},
  {id:'grid', name:'国际主义', bg:'#f8f9fc', ink:'#12141f', sub:'#474d61', a:'#1938ce', b:'#bb2b13', on:'#ffffff',
   face:'Foundry',num:'Grotesk',furniture:'粗标尺 · 实心几何 · 无衬线',corner:'方阵',stamp:'PERFORMANCE'},
  {id:'scope', name:'夜航仪表', bg:'#091b23', ink:'#e7f6fa', sub:'#a1bac4', a:'#8af5bb', b:'#ff9569', on:'#071b21',
   face:'Foundry',num:'Terminal',furniture:'断续线 · 游标 · 等宽数字',corner:'准星',stamp:'SYS / LATENCY'},
  {id:'speed', name:'竞速特刊', bg:'#fbef54', ink:'#191915', sub:'#4b4519', a:'#123f39', b:'#942323', on:'#fffbe0',
   face:'Foundry',num:'Sprint',furniture:'斜切图形 · 速度线 · 窄斜体',corner:'赛旗',stamp:'FAST / TRACK'}
];
const plots = [
  {id:'diverge',name:'变化分岔',title:'请求耗时，一降一升',scale:'带符号变化率，同一零线，每 1% 为 8.4 单位', topology:'headline / signed bars / decision'},
  {id:'poster',name:'对页海报',title:'请求耗时',scale:'并置数字，装饰箭头仅表示方向',topology:'two fields / direction glyphs / decision'},
  {id:'slope',name:'指数折线',title:'超大请求变慢',scale:'两组各自以改动前为 100，纵轴 0–160，向上为慢',topology:'decision column / indexed lines / labels'},
  {id:'bars',name:'毫秒标尺',title:'改动前后，耗时对照',scale:'共同零起点，横轴 0–6 ms，前为改动前，后为改动后',topology:'headline / paired durations / verdict'},
  {id:'dial',name:'双弧表盘',title:'耗时变化幅度',scale:'共同起点，满圆 100%，圆弧表示变化率绝对值，正负号表示方向',topology:'headline / two arcs / decision'}
];
const designs = plots.flatMap((g,i)=>styles.map((s,j)=>({
  id:g.id+'-'+s.id, key:i*4+j, name:g.name+' · '+s.name, plot:g, style:s
})));
const scene = d => ({
  type:'PerformanceSlide', caseId:caseData.id, viewBox:[0,0,1280,720], language:'zh-CN',
  layout:d.plot.id, styleId:d.style.id, ...caseData, id:d.id,
  heading:d.plot.title, marks:d.plot.topology.split(' / '), encoding:d.plot.scale,
  font:[d.style.face,d.style.num],
  palette:[d.style.bg,d.style.ink,d.style.a,d.style.b], detail:d.style.furniture
});
function tag(d){
  return `<PerformanceSlide id="${d.id}" size={[1280,720]} simulated
    layout="${d.plot.id}" styleId="${d.style.id}" unit="ms">
  ${caseData.series.map(r=>`<Timing name="${r.name}" before="${r.before}" after="${r.after}" delta="${r.delta}" />`).join('\n  ')}
  <Decision action="${caseData.decision}" reason="${caseData.next}" />
</PerformanceSlide>`;
}
function slide(d, uid='full'){
  const {style:s,plot:g}=d, {bg,ink,a,b,sub,on,face,num}=s;
  const [A,B]=caseData.series;
  const fol=s.id==='folio', grid=s.id==='grid', dark=s.id==='scope', race=s.id==='speed';
  const roman=fol?'Yearbook':dark?'Terminal':race?'Sprint':'Grotesk';
  const id='p'+uid+'-'+d.id;
  const rep=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const r=(x,y,w,h,c,op=1,rad=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="${c}" opacity="${op}"/>`;
  const p=(path,c,op=1)=>`<path d="${path}" fill="${c}" opacity="${op}"/>`;
  const l=(x,y,u,v,c,w=1,o=1,more='')=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" stroke-width="${w}" opacity="${o}" ${more}/>`;
  const circle=(x,y,rad,c,o=1)=>`<circle cx="${x}" cy="${y}" r="${rad}" fill="${c}" opacity="${o}"/>`;
  const T=(x,y,t,z,c=ink,align='start',font=face,role='',paper=bg,spacing=0)=>`<text x="${x}" y="${y}" text-anchor="${align}" font-family="${font},Foundry,sans-serif" font-size="${z}" fill="${c}" letter-spacing="${spacing}" data-bg="${paper}" data-role="${role}">${t}</text>`;
  const D=(x,y,i,z,align='start',c=i?b:a,paper=bg)=>T(x,y,[A,B][i].delta,z,c,align,num,'delta'+i,paper,race?-1:dark?-z*.048:-z*.035);
  const V=(x,y,i,z=32,align='start',c=ink,paper=bg)=>{
    const row=[A,B][i];
    return T(x,y,`${row.before} → ${row.after} ms`,z,c,align,fol?'Yearbook':dark?'Terminal':'Grotesk','values'+i,paper);
  };
  const N=(x,y,i,z=35,align='start',c=ink,paper=bg)=>T(x,y,[A,B][i].name,z,c,align,face,'name'+i,paper);
  const S=(x,y,c=ink,align='start',paper=bg)=>T(x,y,'模拟案例',24,c,align,face,'simulation',paper);
  const decision=(x,y,z,c,align='start',paper=bg)=>T(x,y,caseData.decision,z,c,align,face,'decision',paper);
  const next=(x,y,z,c,align='start',paper=bg)=>T(x,y,caseData.next,z,c,align,face,'next',paper);
  function mark(x,y,c){
    if(fol) return p(`M${x} ${y-18}q1 17 17 18q-16 1 -17 18q-1 -17 -17 -18q16 -1 17 -18`,c)+circle(x,y,3,bg);
    if(grid) return r(x-15,y-15,30,30,c)+circle(x,y,8,bg);
    if(dark) return l(x-17,y,x+17,y,c,2)+l(x,y-17,x,y+17,c,2)+r(x-5,y-5,10,10,c);
    return rep(3,i=>p(`M${x-22+i*13} ${y+13}l12 -26h9l-12 26z`,c));
  }
  const rule=(y,c=ink,x=56,end=1224)=>fol?l(x,y,end,y,c,2)+l(x,y+5,end,y+5,c):
    dark?l(x,y,end,y,c,1,.65,'stroke-dasharray="4 5"')+r(x,y-2,22,4,c)+r(end-22,y-2,22,4,c):
    race?l(x,y,end,y,c,6)+rep(8,i=>l(end-110+i*15,y+3,end-106+i*15,y-3,bg,5)):
    l(x,y,end,y,c,4);
  function header(title=g.title,hint='耗时越低越好'){
    if(fol) return rule(31)+S(58,83,sub)+mark(184,75,b)+
      T(640,97,title,52,ink,'middle',face,'headline')+T(1222,83,hint,24,sub,'end',face,'unit')+l(56,128,1224,128,ink,1);
    if(dark) return mark(72,75,a)+T(110,93,title,51,ink,'start',face,'headline')+
      T(1067,86,hint,25,sub,'end',face,'unit')+l(1090,58,1090,93,sub,2)+S(1224,85,a,'end')+rule(129,sub);
    if(race) return p('M0 0H1280V125H904L875 100H0Z',ink)+mark(78,52,bg)+
      T(120,75,title,55,bg,'start',face,'headline',ink)+T(1060,75,hint,25,bg,'end',face,'unit',ink)+S(1224,75,bg,'end',ink);
    return mark(74,69,a)+T(110,91,title,56,ink,'start',face,'headline')+
      T(1060,84,hint,24,sub,'end',face,'unit')+S(1224,84,sub,'end')+rule(125);
  }
  function footer(){
    if(fol) return rule(599)+mark(76,653,b)+next(113,666,36,ink)+l(403,652,941,652,ink,1,.42)+decision(1224,677,58,b,'end');
    if(dark) return rule(595,sub)+r(56,629,7,47,b)+r(71,629,7,47,b)+decision(102,670,47,b)+
      next(1224,666,35,ink,'end')+rep(26,i=>l(369+i*19,664,380+i*19,641,b,3,.28));
    if(race) return p('M0 587H769L803 609H1280V720H0Z',ink)+mark(81,654,bg)+decision(125,680,66,bg,'start',ink)+
      next(1224,672,38,bg,'end',ink)+rep(15,i=>p(`M${461+i*23} 680l26 -51h14l-26 51z`,bg,.14+i*.045));
    return r(0,596,1280,124,ink)+r(57,637,12,43,bg)+r(80,637,12,43,bg)+decision(121,681,59,bg,'start',ink)+next(1224,672,37,bg,'end',ink);
  }
  function divergence(){
    const axis=782;
    function bar(i,y,len,color){
      const x=i?axis:axis-len;
      if(fol) return r(x,y,len,36,color)+r(x,y+41,len,3,color)+circle(i?x+len:x,y+18,12,bg)+circle(i?x+len:x,y+18,7,color);
      if(race) return i?p(`M${x} ${y}h${len-31}l31 31 -31 31h-${len-31}z`,color):p(`M${x} ${y}h${len}v62h-${len-31}l-31 -31z`,color);
      if(dark) return r(x,y,len,50,color,.15)+r(x,y,len,50,`url(#${id}${i})`)+r(x,y,len,3,color)+r(i?x+len-5:x,y,5,50,color);
      return r(x,y,len,58,color);
    }
    return header()+rep(7,k=>l(axis+(k-4)*168,168,axis+(k-4)*168,553,ink,1,.16,dark?'stroke-dasharray="4 6"':''))+
      bar(0,294,77.7*8.4,a)+bar(1,487,40*8.4,b)+l(axis,166,axis,554,ink,3)+
      D(114,267,0,fol?112:race?138:116)+D(819,460,1,race?139:116)+
      N(828,238,0,36)+V(828,292,0,35)+N(733,425,1,36,'end')+V(733,479,1,35,'end')+
      T(752,190,'0',24,sub,'end',roman);
  }

  function poster(){
    const first=fol?bg:dark?bg:a, second=fol?b:dark?'#352024':race?bg:'#ffe8da';
    const left=fol?a:dark?a:on, right=fol?on:b;
    const boundary=race?'M765 0H1280V720H590Z':'M696 0H1280V720H696Z';
    function logo(x,y,c,dir){
      const down=dir===0;
      const motif=fol?rep(11,i=>`<ellipse cx="0" cy="0" rx="${72-i*5}" ry="72" transform="rotate(${i*14})" stroke="${c}" stroke-width="1.9" fill="none"/>`):
        grid?rep(3,i=>p(`M-80 ${-90+i*53}l80 39 80 -39v34l-80 39 -80 -39z`,c)):
        dark?rep(10,i=>l(-82,-55+i*12,82,-55+i*12,c,2,.15+.06*i))+p('M-78 -5H-45V-48H-6V38H30V10H71V18H37V46H-14V-40H-37V3H-78Z',c):
        rep(6,i=>p(`M${-80+i*26} -55l-30 75h17l30 -75z`,c,.23+i*.14));
      return `<g transform="translate(${x} ${y}) rotate(${down?0:180})">${motif}${fol||dark||race?p('M-23 1H23V49H53L0 99 -53 49H-23Z',c):''}</g>`;
    }
    return r(0,0,1280,720,first)+p(boundary,second)+
      S(58,69,left,'start',first)+T(200,69,'/   请求耗时',26,left,'start',face,'headline',first)+
      T(1224,69,s.stamp,fol?28:race?34:24,right,'end',roman,'',second,1)+
      l(57,95,641,95,left,2,.65)+l(762,95,1224,95,right,2,.65)+
      logo(548,223,left,0)+logo(1144,223,right,1)+
      N(56,199,0,45,'start',left,first)+N(762,199,1,45,'start',right,second)+
      V(58,264,0,36,'start',left,first)+V(762,264,1,dark?30:35,'start',right,second)+
      D(42,517,0,fol?162:dark?167:race?201:163,'start',left,first)+D(743,517,1,fol?165:dark?169:race?209:163,'start',right,second)+
      (fol?r(0,581,1280,139,bg):dark?r(0,581,1280,139,bg):'');
  }
  function slope(){
    const x=584,end=1158, y=k=>564-k*2.65;
    const Y0=y(100);
    const Y1=y(+A.after/+A.before*100), Y2=y(140);
    const point=(x,y,c)=>fol?p(`M${x} ${y-13}l13 13 -13 13 -13 -13z`,c):grid?r(x-12,y-12,24,24,c):
      dark?circle(x,y,16,c,.2)+circle(x,y,9,c):p(`M${x-16} ${y+11}l10 -22h22l-10 22z`,c);
    const bar=(y1,y2,c)=>race?rep(4,k=>l(x,Y0+k*5,end,y2+k*5,c,3,.4+k*.17)):
      l(x,y1,end,y2,c,fol?4:dark?5:13)+(dark?l(x,y1,end,y2,c,20,.10):'');
    const panel=dark?'#102c37':fol?'#eae0c7':race?ink:a, fg=fol?ink:dark?ink:race?bg:on;
    return p(race?'M0 0H526L436 720H0Z':'M0 0H476V720H0Z',panel)+S(52,68,fg,'start',panel)+
      T(52,171,g.title,52,fg,'start',face,'headline',panel)+
      l(53,214,410,214,fg,fol?1:3,.65)+
      next(52,283,37,fg,'start',panel)+decision(49,375,73,fg,'start',panel)+
      (fol?rep(6,i=>l(54,509+i*8,410,509+i*8,fg,1,.25)):grid?rep(2,i=>r(54+i*54,475,35,92,fg)):dark?rep(15,i=>r(54+i*24,505,15,48,i<5?b:fg,i<5?1:.22)):rep(10,i=>p(`M${95+i*32} 460l-39 90h19l39 -90z`,fg,.2+i*.08)))+
      T(52,658,s.stamp,fol?30:race?37:25,fg,'start',roman,'',panel,1)+
      T(557,69,'耗时指数',34,ink,'start',face)+T(1222,67,'各组改动前 = 100',26,sub,'end',face)+
      l(556,94,1224,94,ink,fol?1:3)+
      l(x,564,end,564,ink,1,.28)+
      l(x,Y0,842,Y0,ink,2,.35,'stroke-dasharray="4 7"')+l(x,140,x,564,ink,1,.35)+l(end,140,end,564,ink,1,.35)+
      bar(Y0,Y1,a)+bar(Y0,Y2,b)+point(x,Y0,ink)+point(end,Y1,a)+point(end,Y2,b)+
      T(x-18,Y0+8,'100',24,ink,'end',roman)+
      T(end+18,Y1+8,'22.3',24,a,'start',roman)+T(end+18,Y2+8,'140',24,b,'start',roman)+
      D(607,213,1,race?105:88)+D(620,534,0,race?103:82)+
      N(1139,269,1,30,'end')+V(1139,307,1,29,'end')+
      N(1139,351,0,30,'end')+V(1139,389,0,29,'end')+
      T(x,640,'改动前',27,sub,'middle')+T(end,640,'改动后',27,sub,'middle');
  }
  function bars(){
    const x=333,end=1173;
    function track(y,ms,c,prior,i){
      const w=+ms*140, h=fol?14:race?29:25;
      const fill=prior?sub:c;
      let q=r(x,y-h/2,w,h,fill,prior?.28:1);
      if(dark||prior) q=r(x,y-h/2,w,h,fill,.1)+r(x,y-h/2,w,h,'url(#'+id+(prior?2:c===a?0:1)+')')+r(x+w-4,y-h/2,4,h,fill);
      if(fol) q=l(x,y,x+w,y,fill,prior?3:5)+circle(x+w,y,10,fill)+circle(x+w,y,4,bg);
      if(race) q+=rep(Math.max(0,Math.round(w/36)-1),k=>l(x+w-26-k*36,y+h/2,x+w-15-k*36,y-h/2,bg,5));
      return q+T(x+w+19,y+11,ms,33,prior?ink:c,'start',num,(prior?'before':'after')+i,bg);
    }
    function row(i,y){
      const {before,after}=[A,B][i],c=i?b:a;
      return N(56,y-23,i,32)+D(52,y+64,i,race?76:64)+T(311,y-21,'前',24,sub,'end')+T(311,y+42,'后',24,sub,'end')+
        track(y-30,before,c,true,i)+track(y+33,after,c,false,i);
    }
    return header(g.title,'单位  ms')+
      rep(7,i=>l(x+i*140,205,x+i*140,555,ink,i?1:2,i?.18:.75)+T(x+i*140,185,i,24,sub,'middle',roman))+
      row(0,285)+row(1,475)+l(55,380,1224,380,ink,1,.25);
  }
  function dials(){
    function dial(x,y,i){
      const val=i?40:77.7, c=i?b:a, rad=145, circ=2*Math.PI*rad, dir=i?1:-1;
      let out=`<g transform="translate(${x} ${y}) scale(${dir*.92} .92) rotate(-90)">`;
      const ring=(R,w,f,o,dash='')=>`<circle cx="0" cy="0" r="${R}" fill="none" stroke="${f}" stroke-width="${w}" opacity="${o}" stroke-dasharray="${dash||'none'}"/>`;
      out+=ring(rad,fol?8:grid?31:23,c,.13)+ring(rad,fol?9:grid?31:23,c,1,`${circ*val/100} ${circ}`);
      if(fol) out+=ring(134,1,c,1)+ring(158,2,c,.6);
      if(dark) out+=ring(160,1.7,c,.85);
      if(!grid) out+=rep(100,k=>`<g transform="rotate(${k*3.6})">${l(fol?165:race?129:133,0,fol?(k%5?171:178):race?161:157,0,fol?c:bg,race?3:dark?2:1.4)}</g>`);
      const t=val/50*Math.PI;
      if(!race) out+=circle(rad*Math.cos(t),rad*Math.sin(t),grid?10:6,grid?bg:c);
      out+='</g>';
      return out+D(x,y+23,i,race?81:dark?61:60,'middle')+N(x,y+209,i,34,'middle')+V(x,y+255,i,36,'middle');
    }
    return header(g.title,'整圆为 100%')+l(640,177,640,543,ink,1,.28)+
      dial(340,307,0)+dial(940,307,1);
  }
  const shapes=[a,b,sub].map((col,k)=>`<pattern id="${id}${k}" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M-3 3L3 -3M0 10L10 0M7 13L13 7" fill="none" stroke="${col}" stroke-width="${dark?4:2}"/></pattern>`).join('');
  let out={diverge:divergence,poster,slope,bars,dial:dials}[g.id]();
  if(g.id!=='slope') out+=footer();
  const base=dark?rep(32,i=>l(i*40,0,i*40,720,ink,1,.026))+rep(18,i=>l(0,i*40,1280,i*40,ink,1,.026)):'';
  return `<svg class="slide" viewBox="0 0 1280 720" role="img" aria-label="模拟案例。请求耗时，常规请求从 5.30 降至 1.18 毫秒，下降 77.7%。超大请求从 1.00 增至 1.40 毫秒，上升 40%。超大请求待复测，暂不合并。" xmlns="http://www.w3.org/2000/svg"><defs>${shapes}</defs>${r(0,0,1280,720,bg)}${base}${out}</svg>`;
}
