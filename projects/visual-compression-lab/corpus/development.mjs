import { task, view } from './brief.mjs'

// Synthetic content. No real-world observations or third-party illustrations.
export const development=[
  task('D01','The longest wait is at the quay','01   /   TRANSIT     •     MORNING PEAK',
    'Simulated arrivals  ·  Median wait in minutes  ·  Six stops','linen',
    {a:[['Old Quay',18],['Hill Gate',14],['Harbor',11],['Market',8],['Foundry',6],['Orchard',4]]},
    [view('bar','a',{unit:' min',hot:1,caption:'Wait by stop'})],
    ['14 min','from first to last','Start the next service trial at Old Quay, where riders wait the longest.'],
    'Descending bars left, gap statistic in a dark inset on the right. Highlight the maximum.',
    `row 8:5 gap=54
  plot bar @a hot={a.imax.2} unit=" min" caption="Wait by stop"
  panel deep pad=40
    stat "{a.span.2} min" "from first to last" "Start the next service trial at {a.argmax.2}, where riders wait the longest."`),

  task('D02','The evening shift runs above plan','02   /   POWER BALANCE',
    'Synthetic shift totals in MWh. Negative values indicate spare capacity.','dusk',
    {a:[['02:00',-19],['06:00',-9],['10:00',0],['14:00',6],['18:00',31],['22:00',12]]},
    [view('bar+dot','a',{min:-24,max:36,caption:'Actual minus planned demand   /   MWh'})],[],
    'Diverging horizontal bars with endpoint dots, full-height title at left, include zero.',
    'plot bar+dot @a min=-24 max=36 caption="Actual minus planned demand   /   MWh"','side'),

  task('D03','By August the reservoir had recovered','03   /   FIELD LOG     •     INTAKE BASIN',
    'Synthetic monthly readings  ·  Water level above the intake  ·  Metres','grove',
    {a:[['Jan',7.2],['Feb',6.9],['Mar',5.1],['Apr',3.8],['May',4.2],['Jun',5.8],['Jul',7.1],['Aug',8.4]]},
    [view('line+dot','a',{unit:' m',min:3,max:9,hot:4})],[],
    'Single wide line with dots, emphasize the trough. Use a quiet editorial header.',
    'plot line+dot @a unit=" m" min=3 max=9 hot={a.imin.2}','quiet'),

  task('D04','The southern forecast has the widest range','04   /   PLANNING     •     PREDICTION INTERVALS',
    'Synthetic forecast  ·  Weekly parcel volume in thousands  ·  Common scale from 0 to 100','press',
    {a:[['North',30,42,58],['South',19,53,89],['West',28,37,51],['East',46,63,80],['Central',50,58,71]]},
    [view('range+dot','a',{hot:2,min:0,max:100,caption:'Weekly parcels     /     low, median, high'})],[],
    'Full-width whiskers, center dot and three aligned numeric columns. Emphasize South.',
    'plot range+dot @a hot=2 min=0 max=100 caption="Weekly parcels     /     low, median, high"','band'),

  task('D05','Two depots lost ground','05   /   EXCHANGE     •     SERVICE LEVEL',
    'Synthetic on-time share  ·  Open circle and first column show April  ·  Filled circle and second column show May','rust',
    {a:[['North Dock',58,77],['Marina',83,72],['Overlook',67,82],['Canal',79,72],['Depot 5',69,93]]},
    [view('pair','a',{min:50,max:100,unit:'%',caption:'On-time deliveries     /     April to May'})],[],
    'Horizontal dumbbells. Keep paired values and their order, including the two declines.',
    'plot pair @a min=50 max=100 unit=% caption="On-time deliveries     /     April to May"'),

  task('D06','The print room peaks on Wednesdays','06   /   STUDIO     •     WEEKLY PATTERNS',
    'Simulated desk occupancy  ·  Share of available hours  ·  Stronger color indicates higher occupancy','iris',
    {a:[['Workspace','Mon','Tue','Wed','Thu','Fri'],['Print',58,61,94,51,47],['Ceramics',36,42,54,62,73],
      ['Textile',67,72,68,55,49],['Wood',31,38,45,38,24],['Photo',72,51,43,62,68],['Sound',21,39,48,56,82]]},
    [view('matrix','a',{unit:'%'})],[],
    'Six workspaces by five days. Shade each cell by a shared scale and label all values.',
    'matrix @a unit=%','quiet'),

  task('D07','A second pair of eyes before assembly','07   /   WORKSHOP     •     HANDOFFS',
    'Fictional assembly process  ·  The review is the only stage that needs a second operator.','press',
    {a:[['Prepare','Lay out the pieces in build order.'],['Dry fit','Check that the joints sit flush.'],
      ['Peer review','Ask a partner to inspect both faces.'],['Assemble','Fasten the parts and sign the log.']]},
    [view('steps','a',{hot:3})],[],
    'Four numbered stages connected in order. Emphasize peer review.',
    'steps @a hot=3','band'),

  task('D08','One survey, four field teams','08   /   CANOPY',
    'Fictional survey plan. Arrows connect regions to sites.','linen',
    {a:[['Survey','Coast'],['Survey','Inland'],['Coast','Dunes'],['Coast','Lagoon'],['Inland','Ridge'],['Inland','Valley']]},
    [view('flow','a',{hot:'Coast'})],[],
    'Place the title in a left rail. Branch left to right in three levels. Accent Coast.',
    'flow @a hot=Coast','side'),

  task('D09','Dispatch needs both checks to clear','09   /   OPERATIONS     •     DEPENDENCIES',
    'Fictional order path  ·  Arrows indicate prerequisites. Both checks feed Release.','dusk',
    {a:[['Order','Pack'],['Order','Invoice'],['Pack','Release'],['Invoice','Release'],['Release','Courier'],['Release','Pickup']]},
    [view('flow','a',{hot:'Release'})],[],
    'Four ranks, a fork, a join at Release and two delivery paths. Accent the join.',
    'flow @a hot=Release'),

  task('D10','How a recording enters the archive','10   /   SOUND ARCHIVE     •     ACCESSION 27',
    'Synthetic accession history  ·  Events shown in sequence, spacing is ordinal.','rust',
    {a:[['03 Feb','Intake','Log the reel and its condition.'],['11 Feb','Transfer','Capture the tape in real time.'],
      ['19 Feb','Review','Compare the digital copy to the reel.'],['02 Mar','Index','Add names, dates and a summary.'],
      ['18 Mar','Release','Open the listening copy.']]},
    [view('time','a',{hot:3})],[],
    'Five dated events above and below one ordinal spine. Highlight review.',
    'time @a hot=3','quiet'),

  task('D11','The final hour belongs to night readers','11   /   READING ROOM     •     AFTER SUNSET',
    'Fictional door count  ·  144 of 200 late visits began after 21:00.','grove',{},[],
    ['72%','arrive after nine','Extend the staffed desk through closing time for a one-month trial.','21:00','22:00'],
    'Large left statistic. Right illustration of a moon over an angular ridge with two time annotations.',
    `row 9:11 gap=64
  stat 72% "arrive after nine" "Extend the staffed desk through closing time for a one-month trial."
  draw 650 470
    oval 198 24 244 244 accent
    oval 251 13 209 209 paper
    wire sub 2 64 65 64 372 593 372
    poly soft 64 344 203 171 370 307 496 136 593 243 593 372 64 372
    poly deep 64 295 171 256 315 359 469 221 593 293 593 372 64 372
    wire accent 4 64 295 171 256 315 359 469 221 593 293
    oval 55 286 18 18 accent
    oval 584 284 18 18 accent
    text 31 390 115 40 23 left ink 21:00
    text 512 390 115 40 23 right ink 22:00`,'quiet'),

  task('D12','The bindery has the largest open balance','12   /   LEDGER     •     APRIL CLOSE',
    'Synthetic work orders  ·  Open balance equals orders received less orders completed.','press',
    {a:[['Area','Received','Completed','Open','Owner'],['Intake',82,75,7,'Day crew'],['Press',118,101,17,'Blue crew'],
      ['Bindery',96,63,33,'Night crew'],['Packing',71,68,3,'Day crew'],['Dispatch',88,70,18,'Green crew']]},
    [view('table','a',{hot:3})],[],
    'Ledger with a header rule, aligned numeric columns and a highlighted Bindery row.',
    'table @a hot=3'),

  task('D13','Two domes, one patch of clear sky','13   /   OBSERVATORY     •     SIX NIGHTS',
    'Synthetic observations  ·  Both sites use the same 0–10 hour scale. Each dot is one night.','dusk',
    {a:[['M',3],['Tu',2],['W',5],['Th',8],['F',6],['Sa',2]],b:[['M',1],['Tu',3],['W',4],['Th',9],['F',5],['Sa',3]]},
    [view('line+dot','a',{min:0,max:10,caption:'West dome   /   clear hours',hot:4}),
      view('line+dot','b',{min:0,max:10,caption:'East dome   /   clear hours',hot:4})],[],
    'Two equally wide line plots with common domain. Highlight Thursday in both.',
    `row gap=72
  use dome @a "West dome   /   clear hours"
  use dome @b "East dome   /   clear hours"`,'top',
    `def dome series name
  plot line+dot $series min=0 max=10 hot=4 caption=$name`),

  task('D14','Three layers beneath the ridge','14   /   STRATA     •     SECTION A',
    'Illustrative cross section  ·  Geometry and thickness are synthetic.','linen',{},[],
    ['Topsoil','Sandstone','Bedrock','A','B'],
    'Oblique block diagram. Three colored geological layers with leader lines and labels. A and B denote the ends.',
    `draw 1260 470
  poly deep 94 248 638 323 820 216 820 327 638 433 94 358
  poly #224E55 638 323 820 216 820 327 638 433
  poly #D78149 94 158 638 233 820 126 820 216 638 323 94 248
  poly #A8542D 638 233 820 126 820 216 638 323
  poly #70A488 94 116 638 191 820 84 820 126 638 233 94 158
  poly #31725E 638 191 820 84 820 126 638 233
  poly #A5CBA0 94 116 277 9 820 84 638 191
  wire paper 3 94 158 638 233 820 126
  wire paper 3 94 248 638 323 820 216
  wire paper 2 277 9 401 89 638 191
  wire sub 2 792 118 916 118 946 87 992 87
  wire sub 2 772 202 922 202 946 213 992 213
  wire sub 2 773 312 923 312 946 339 992 339
  oval 785 111 14 14 ink
  oval 765 195 14 14 ink
  oval 766 305 14 14 ink
  text 1013 58 234 58 32 left ink Topsoil bold=yes
  text 1013 184 234 58 32 left ink Sandstone bold=yes
  text 1013 310 234 58 32 left ink Bedrock bold=yes
  text 35 90 50 50 28 left accent A bold=yes
  text 837 48 50 50 28 left accent B bold=yes`),

  task('D15','Practice time varies by workshop','15   /   WORKSHOP     •     THREE SESSIONS',
    'Synthetic participant logs  ·  Minutes spent on setup, practice and review  ·  Shared 0–60 minute scale','rust',
    {a:[['Setup',15],['Practice',42],['Review',14]],b:[['Setup',10],['Practice',55],['Review',12]],
      c:[['Setup',21],['Practice',34],['Review',20]]},
    [view('bar','a',{min:0,max:60,hot:2,caption:'01   /   Print'}),view('bar','b',{min:0,max:60,hot:2,caption:'02   /   Metal'}),
      view('bar','c',{min:0,max:60,hot:2,caption:'03   /   Wood'})],[],
    'Three repeated small multiples, aligned in one row. Highlight practice in each.',
    `auto gap=48
  use session @a "01   /   Print"
  use session @b "02   /   Metal"
  use session @c "03   /   Wood"`,'band',
    `def session series label
  plot bar $series min=0 max=60 hot=2 caption=$label`),

  task('D16','雨季过后，北坡仍是水库的主要补给区','16   /   水文观察     •     入库水量',
    '模拟数据  ·  六月至八月累计  ·  四个汇水区的入库水量合计为 100 万立方米','linen',
    {a:[['北坡',46],['西谷',27],['南溪',18],['东岸',9]]},
    [view('bar','a',{hot:1,caption:'各汇水区的入库水量（万立方米）'})],
    ['46%','来自北坡','西谷与南溪合计贡献了 45%，仍略低于北坡。'],
    'Chinese headline and narrative. Left statistic with right ranked bar comparison.',
    `row 4:7 gap=72
  stat {a.1.2}% 来自北坡 "西谷与南溪合计贡献了 45%，仍略低于北坡。"
  plot bar @a hot=1 caption=各汇水区的入库水量（万立方米）`),
]
