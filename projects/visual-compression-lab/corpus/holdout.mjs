import { task, view } from './brief.mjs'

// The recipe is public at freeze time. Actual choices and values depend on a later
// seed. No example-ID branches are present in the compiler or the scoring engine.
export function holdout(seed) {
  if (!Number.isSafeInteger(seed) || seed<0 || seed>0xffffffff) throw new Error('Expected uint32 seed')
  let state=seed
  const sample=()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return state/4294967296
  }
  const num=(a,b)=>a+Math.floor(sample()*(b-a+1))
  const pick=list=>list[num(0,list.length-1)]
  const shuffle=list=>{
    const out=[...list]
    for (let i=out.length-1;i>0;i--) {
      const k=num(0,i)
      ;[out[k],out[i]]=[out[i],out[k]]
    }
    return out
  }
  const cases=[]
  const rows=(count,make)=>Array.from({length:count},(_,i)=>make(i))
  {
    const names=shuffle(['Southwest transfer concourse','Stadium and convention center','University research precinct',
      'Old harbor maintenance yard','Uptown museum and arts district','East river passenger terminal',
      'Northern wholesale market','Hillside rehabilitation campus'])
    const a=names.slice(0,num(6,8)).map((s,i)=>[s,90-i*9-num(0,6)])
    const title=pick(['The busiest transfer points are still waiting for more frequent evening service',
      'Where longer evening queues persist after the regional service change',
      'A longer evening queue calls for more frequent connections at the busiest interchange'])
    cases.push(task('H01',title,'REGIONAL SERVICE     /     EXTENDED LABELS',
      'Synthetic evening passenger queues  ·  Maximum observed headcount by location',pick(['linen','iris','press']),{a},
      [view('bar','a',{hot:1})],[],'Rank long location names vertically. Highlight the first row.',
      'plot bar @a hot=1'))
  }
  {
    const names=shuffle(['Rope','Dye','Cotton','Canvas','Timber','Steel','Paper'])
    const a=shuffle([0,-num(2,9),num(3,8),-num(10,17),num(115,170),num(9,14),-num(1,4)]).map((x,i)=>[names[i],x])
    cases.push(task('H02','One return outweighs every shortfall','DEPOT     /     STOCK AUDIT',
      'Synthetic units above or below inventory. The zero row is an exact match.',pick(['dusk','grove']),{a},
      [view('bar+dot','a',{hot:a.findIndex(r=>r[1]>100)+1})],[],
      'Signed diverging bars with dots, include zero and highlight the positive outlier.',
      'plot bar+dot @a hot={a.imax.2}','side'))
  }
  {
    const count=num(7,10),gap=num(2,count-3)
    const a=rows(count,i=>[String(i+8).padStart(2,'0')+':00',i===gap?'?':num(14,38)])
    cases.push(task('H03','A missing reading interrupts the trace','SENSORS     /     AIR TEMPERATURE',
      'Synthetic hourly readings  ·  n/a marks a lost sample. The gap is left open.',pick(['rust','press','dusk']),{a},
      [view('line+dot','a',{min:10,max:40,unit:'°C',hot:gap+2})],[],
      'Break at the missing reading. Accent the first point after the gap.',
      'plot line+dot @a min=10 max=40 unit=°C hot='+(gap+2),'band'))
  }
  {
    const a=rows(num(6,8),i=>{
      const low=num(10,30)
      return ['Lot '+String.fromCharCode(65+i),low,low+num(1,12),low+num(30,49)]
    })
    const hot=num(1,a.length), caption='Observation window   /   minimum, estimate, maximum'
    cases.push(task('H04','The upper tail is longer in every lot','SAMPLING     /     ASYMMETRIC INTERVALS',
      'Illustrative ranges  ·  All measurements use the same unit and scale.',pick(['grove','iris','linen']),{a},
      [view('range+dot','a',{min:0,max:80,hot,caption})],[],
      'Full-width horizontal interval plot, emphasize the specified lot.',
      'plot range+dot @a min=0 max=80 hot='+hot+' caption="'+caption+'"'))
  }
  {
    const path=pick([['Library','Room','Shelf','Box','Folder','Sheet'],['Estate','Garden','Bed','Tray','Cell','Seed'],
      ['District','Station','Bay','Rack','Case','Item']])
    const a=path.slice(1).map((v,i)=>[path[i],v])
    const branch=num(1,3)
    a.push([path[branch],pick(['Reserve','Annex','Remote'])])
    const hot=path[branch]
    cases.push(task('H05','A single branch reaches six levels','FIELD INDEX     /     HIERARCHY',
      'Synthetic index structure  ·  Each arrow leads from a parent to a child.',pick(['rust','press','iris']),{a},
      [view('flow','a',{hot})],[],
      'Six horizontal levels with a short offshoot. Accent the fork.',
      'flow @a hot='+hot,'quiet'))
  }
  {
    const [a0,b,c,d,e,f,g]=pick([['Start','Route','Check','Weigh','Seal','Log','Close'],
      ['Read','Edit','Proof','Index','Print','Bind','Store'],['Plan','Cut','Sand','Drill','Fit','Paint','Pack']])
    const a=shuffle([[a0,b],[b,c],[b,d],[c,e],[d,e],[e,f],[f,g],[a0,e]])
    cases.push(task('H06','One handoff bypasses the parallel checks','ROUTING     /     DEPENDENCY REVIEW',
      'Fictional workflow  ·  The overhead route connects two nonadjacent stages.',pick(['dusk','linen','grove']),{a},
      [view('flow','a',{hot:e})],[],'Show all dependency edges including the shortcut. Emphasize the three-input join.',
      'flow @a hot='+e))
  }
  {
    const cols=num(6,8),count=num(5,8)
    const names=shuffle(['Bridge','Cove','Hill','South','Yard','North','West','Arch'])
    const a=[['Zone',...rows(cols,i=>'W'+(i+1))],...rows(count,i=>[names[i],...rows(cols,()=>num(8,94))])]
    cases.push(task('H07','Weekly field coverage varies across zones','INDEX     /     WEEKLY COVERAGE',
      'Simulated share of sites inspected  ·  All cells use one scale.',pick(['iris','press','grove']),{a},
      [view('matrix','a',{unit:'%'})],[],
      'Labeled matrix with all weeks ordered from left to right.',
      'matrix @a unit=%','band'))
  }
  {
    const a=rows(num(4,6),i=>[['Elm','Fir','Pine','Ash','Yew','Oak'][i],num(21,42),num(56,79)])
    const b=rows(num(5,7),i=>['W'+(i+1),num(12,39)])
    const ca='Survival   /   spring to fall',cb='Rain   /   millimetres'
    cases.push(task('H08','Higher survival across every plot','MIGRATION     /     TWO MEASURES',
      'Synthetic nursery records  ·  Open and solid dots show the first and second surveys. Rain is shown by week.',
      pick(['rust','linen','press']),{a,b},
      [view('pair','a',{caption:ca,min:0,max:100,unit:'%'}),view('line+dot','b',{caption:cb,min:0,max:45})],[],
      'Paired comparisons on the left and an independent line plot on the right, in one row.',
      `row 6:5 gap=56
  plot pair @a unit=% min=0 max=100 caption="${ca}"
  plot line+dot @b min=0 max=45 caption="${cb}"`))
  }
  {
    const x=num(246,341),y=num(40,109),z=num(600,702)
    const [label1,label2,label3]=pick([['Inlet','Baffle','Outlet'],['Feed','Divider','Drain'],['Source','Gate','Return']])
    cases.push(task('H09','A baffle redirects the flow','BLUEPRINT     /     SECTION B',
      'Conceptual section  ·  Synthetic geometry. Leader lines identify the three parts.',pick(['linen','iris','press']),
      {},[],[label1,label2,label3],
      'Draw an irregular channel with an angled baffle. Label the inlet, interior and outlet.',
      `draw 1250 470
  poly soft 50 185 ${x} 185 ${x+115} ${y} ${z} ${y} 940 185 1180 185 1180 348 878 348 ${z-90} 284 408 389 50 348
  poly accent ${x+160} ${y} ${x+244} ${y} ${z-93} 233 ${z-148} 250
  wire ink 5 50 185 ${x} 185 ${x+115} ${y} ${z} ${y} 940 185 1180 185
  wire ink 5 50 348 408 389 ${z-90} 284 878 348 1180 348
  wire warn 5 71 245 345 245 436 304 709 230 1116 259
  poly warn 1116 247 1143 261 1116 273
  wire sub 2 143 182 143 99
  wire sub 2 ${x+206} ${y+28} 798 31 900 31
  wire sub 2 1095 184 1095 131
  text 43 33 200 55 31 center ink ${label1} bold=yes
  text 915 1 251 56 31 left ink ${label2} bold=yes
  text 993 65 205 55 31 center ink ${label3} bold=yes`,'quiet'))
  }
  {
    const a=shuffle(['河湾','山口','城东','西街','南桥','北站']).map((name,i)=>[name,90-9*i-num(0,6)])
    const caption='当日完成率',label='个百分点的差距',body='优先核查完成率最低的'+a.at(-1)[0]+'站点。'
    cases.push(task('H10','各站点的完成率仍有差距','区域复核     /     工作进度',
      '合成记录  ·  当日完成率按站点从高到低排列',pick(['iris','linen','press']),{a},
      [view('bar','a',{hot:1,unit:'%',caption})],[String(a[0][1]-a.at(-1)[1]),label,body],
      'Use the transit composition with new content. Bar view left, dark statistic on the right.',
      `row 8:5 gap=54
  plot bar @a hot={a.imax.2} unit=% caption=${caption}
  panel deep pad=40
    stat {a.span.2} ${label} 优先核查完成率最低的{a.argmin.2}站点。`))
  }
  {
    const labels=shuffle([['Site report','Add sketches and field observations.'],['Vendor review','Confirm the delivery window.'],
      ['Open studio','Invite the other teams to visit.'],['Public preview','Record comments from visitors.'],
      ['Team briefing','Explain the access arrangements.'],['Archive check','Confirm names and permissions.']])
    const months=['Feb','Mar','May','Aug','Sep','Dec']
    const a=rows(num(5,6),i=>[num(10,26)+' '+months[i],...labels[i]])
    const hot=num(1,a.length)
    cases.push(task('H11','Studio events are spaced unevenly through the year','CALENDAR     /     RESIDENCY',
      'Synthetic residency calendar  ·  Positions encode sequence, independent of elapsed time.',
      pick(['rust','grove','press']),{a},[view('time','a',{hot})],[],
      'Show all dated events alternating around a shared spine. Emphasize the indicated event.',
      'time @a hot='+hot,'quiet'))
  }
  {
    const a=rows(4,i=>[['Red','Blue','Gold','Green'][i],num(12,54)])
    const b=rows(5,i=>['D'+(i+1),num(3,18)])
    const c=[['Crew','A','B','C'],...rows(3,i=>[['Port','Vale','Lake'][i],num(1,9),num(1,9),num(1,9)])]
    const ca='Shifts   /   hours',cb='Daily checks',cc='Station loads'
    cases.push(task('H12','Three views of a field rotation','MOSAIC     /     CREW ASSIGNMENTS',
      'Simulated shifts, inspection counts and station loads  ·  The three displays use independent scales.',
      pick(['press','iris','linen']),{a,b,c},[
        view('bar','a',{caption:ca}),view('line+dot','b',{caption:cb,min:0,max:20}),view('matrix','c',{caption:cc})],[],
      'Full-height bars at left. Stack a line and matrix at right.',
      `row 5:6 gap=58
  plot bar @a caption="${ca}"
  col 11:10 gap=26
    plot line+dot @b caption="${cb}" min=0 max=20
    matrix @c caption="${cc}"`))
  }
  return cases
}
