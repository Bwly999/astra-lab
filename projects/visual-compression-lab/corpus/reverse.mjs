// These artboards are authored directly in page coordinates. They import no
// renderer, styles, mark grammar, or layout solver. They are independent controls,
// not held-out tasks. The literal importer must preserve this paint order.
const rect=(x,y,w,h,fill)=>({type:'rect',x,y,w,h,fill})
const oval=(x,y,w,h,fill)=>({type:'oval',x,y,w,h,fill})
const line=(xy,stroke,width)=>({type:'line',xy,stroke,width})
const poly=(xy,fill)=>({type:'poly',xy,fill})
function label(x,y,w,value,size,fill,bold=false,align='left',font='sans') {
  return {type:'text',x,y,w,h:Math.round(size*116)/100,value,font,size,bold,align,fill}
}
const white='#FFFFFF', ink='#111D23', blue='#142AAF', orange='#F2692A'
const press={
  paper:white,marks:[
    rect(0,0,756,810,blue),
    oval(71,89,599,599,white),oval(189,128,470,470,orange),
    oval(245,190,377,377,ink),oval(348,201,262,262,white),
    rect(0,388,756,366,blue),
    poly([0,624,277,419,491,568,756,398,756,810,0,810],orange),
    poly([0,624,277,419,371,484,0,733],ink),
    line([0,745,440,500,756,630],white,8),
    label(65,32,454,'EXHIBITION   /   03',24,white,true),
    label(821,72,525,'PRINT SERIES',24,blue,true),
    line([821,138,1365,138],ink,2),
    label(811,205,557,'SHIFTS',130,ink,true),
    label(823,370,472,'in daylight',85,ink,false,'left','serif'),
    label(823,547,521,'12–17 JUNE',44,blue,true),
    label(823,641,507,'Open studio  /  West hall',28,ink),
    label(823,709,515,'Admission by timed pass',25,ink),
  ],
}
const network={
  paper:'#121D35',marks:[
    label(78,52,1180,'Listening stations on the north ridge',57,'#FFFFFF',true),
    label(80,145,1090,'SCHEMATIC   /   THE ORANGE LINK IS A DETOUR',22,'#B6C9D4',true),
    poly([54,567,227,383,460,421,727,266,960,354,1050,218,1375,365,1375,697,54,697],'#1D3651'),
    poly([54,683,352,488,584,601,801,372,996,489,1222,347,1375,486,1375,697,54,697],'#2A4A5C'),
    line([122,579,348,442,545,494,814,314,1013,434,1297,320],'#7DE7D8',7),
    line([545,494,678,663,931,641,1013,434],'#FFAC80',7),
  ],
}
for (const [x,y,name,dx,dy] of [[122,579,'01',-25,36],[348,442,'02',-50,-87],
  [545,494,'03',-84,26],[814,314,'04',-50,-88],[1013,434,'05',19,14],[1297,320,'06',-62,-90]]) {
  network.marks.push(oval(x-18,y-18,36,36,'#F6FAFA'),oval(x-9,y-9,18,18,'#121D35'),
    label(x+dx,y+dy,82,name,32,'#FFFFFF',true,'center'))
}
network.marks.push(label(608,716,434,'Temporary relay',25,'#FFAC80',true,'center'))
const weave={
  paper:'#F9F7F0',marks:[
    label(75,58,1255,'A study in alternating diagonals',65,ink,true,'left','serif'),
    label(78,163,1266,'WEAVING LAB    /    16 PAIRS    /    FOUR ROWS',20,blue,true),
  ],
}
for (let j=0;j<4;j++) for (let i=0;i<16;i++) {
  const x=77+i*80,y=240+j*116
  weave.marks.push(poly([x,y,x+36,y+26,x+36,y+102,x,y+76],j%2?orange:blue),
    poly([x+36,y+26,x+72,y,x+72,y+76,x+36,y+102],j%2?blue:ink))
}
weave.marks.push(line([77,731,1349,731],ink,2),label(78,748,1246,'Each neighboring half repeats the same four vertices, translated across the sheet.',22,ink))
export const reverse=[
  {id:'R01',scene:press,description:'Off-center editorial poster and opaque occlusion.'},
  {id:'R02',scene:network,description:'Irregular routes and manually offset labels.'},
  {id:'R03',scene:weave,description:'A translated geometric motif outside the semantic grammar.'},
]
