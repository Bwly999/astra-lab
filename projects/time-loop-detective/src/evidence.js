import {cast,separation,frameAt,mechanism,recorded} from './score.js'

// Captions describe facts. They never tell the player which verdict to file.
// Each fact has a geometric test in addition to the mechanical event window.
export const facts={
 jewel:{
  title:'一对朱钉',node:'Seven',offset:[0,0,.324],front:[0,0,1],near:.231,
  active:f=>f.bird.stage==='platform'&&f.bird.folded<.18,
  text:'七号燕胸前有红色菱晶，两翼前缘各嵌一对朱钉。若在别处见到同一组标记，就能辨认出它。',
  lens:'bird',span:[0,258],focus:8,hint:'先认清开场那只燕的标记，再找它的下落。'},
 ledger:{
  title:'封存清册',node:'Ledger',offset:[.11,.084,.078],front:[0,1,0],dot:.285,near:.279,
  active:f=>f.ledger>.925,
  text:'07 铜燕，内藏私信蜡筒，寄件人许远舟。收信栏写着「禾禾，十七岁亲启」，1926 年 11 月 17 日未投递。今夜归巢后将随馆封存。',
  lens:'book',span:[21,40],focus:27,hint:'罗笙在西侧柜台登记馆藏。看看她翻开的那一页。'},
 part:{
  title:'指间的月牙',node:'Cam',offset:[-.064,.035,.027],front:[0,0,1],near:.284,
  active:f=>f.instrument==='hand'&&f.t>=49.6&&f.t<=58.22,
  text:'许禾从东翼工桌拿起一枚青色月牙拨片。两端有金点，中心是短轴。她袖口有两道浅绿色条纹，桌上的衬垫空了。',
  lens:'bench',span:[50,58],focus:53,hint:'看东翼工作台。许禾出门前，曾把一件工具举到眼前。'},
 flash:{
  title:'第一次镁闪',node:'Camera',offset:[.142,.293,.072],near:.199,front:[0,0,-1],dot:.031,
  active:f=>f.camera>.69&&f.t>66&&f.t<75.11,
  text:'纪闻的两只手都托着相机。镁光灯碗朝向燕台。留意后来那次闪光，看看燕翼是什么时候开始收拢的。',
  lens:'Ji',span:[69,74],focus:71.8,hint:'第一次镁闪前，从摄影师正面看他的双手。'},
 wind:{
  title:'三角上弦孔',node:'Winder',offset:[-.054,0,-.054],near:.269,front:[0,0,-1],dot:.22,slack:.195,
  active:f=>f.wind>.001&&f.wind<.999&&f.hatch>.98,
  text:'罗笙在红底三角孔给机芯上弦。小柄在转，旁边的分流针仍指向上方的金色标记。',
  lens:'dial',span:[96.5,103.8],focus:99.2,hint:'局长也碰过燕台。看清她转的是哪一边。'},
 turn:{
  title:'转动的分流针',node:'Cam',offset:[-.055,.029,-.034],front:[0,0,-1],dot:.20,near:.254,slack:.088,
  active:f=>f.instrument==='dial'&&f.hatch>.98&&f.t>=137&&f.t<=142,
  text:'青色月牙卡进燕台背板的圆孔。双道浅绿袖边掠过，金针从钟巢位转向红色标记。三角孔的小柄没动。',
  lens:'dial',span:[137,142],focus:140,hint:'第二次卷盖声后，那根金针只会转五秒。去燕台北面慢看。'},
 after:{
  title:'卷盖落下前',node:'Arrow',offset:[0,.137,-.015],near:.253,front:[0,0,-1],slack:.102,
  active:f=>f.route===1&&f.hatch>.96&&f.t>=144,
  text:'手已经离开，月牙还留在孔内。金针停在红点。改变留在分流器上，无须有人一直按着它。',
  lens:'dial',span:[144,150],focus:147.2,hint:'把第二次检修动作多看几秒，等手移开。'},
 family:{
  title:'十七岁的小像',node:'Portrait',offset:[.04,.049,.059],front:[0,1,0],dot:.28,near:.268,
  active:f=>f.portrait>.943,
  text:'东翼工桌上的纪念盒里刻着「禾禾 · 十七岁」「1926.11.17」「第一副护目镜，给我的女儿许禾」。落款是「爸爸　许远舟」。',
  lens:'bench',span:[174,201],focus:185,hint:'同一张工桌上还有只方盒。等主人回来把它打开。'},
 lift:{
  title:'闭罩起飞',node:'Seven',offset:[.05,.007,.215],near:.152,
  active:f=>f.bird.stage==='rising'&&f.bird.y>1.79&&f.bird.y<2.56,
  text:'第二次闪光后，已经收起双翼的七号燕离开红垫。玻璃罩全程没有开启，燕脚下也没有托住它的手。',
  lens:'bird',span:[265.9,267.5],focus:267,hint:'倒看第二次闪光之后燕脚离开底座的瞬间。'},
 transit:{
  title:'铜环间的红光',node:'Seven',offset:[0,.189,.276],near:.063,
  active:f=>f.bird.stage==='pipe'&&f.bird.x<-.815&&f.bird.x>-4.82,
  text:'红菱晶随收翼的铜燕穿过分流口。它沿透明气送管朝月牙徽记那侧移动，经过一圈又一圈铜环。',
  lens:'rail',span:[275.3,280.9],focus:278.1,hint:'离整点还剩二十多秒时，换到空中邮路。盯住管道里移动的红光。'},
 arrived:{
  title:'月牙窗内',node:'Seven',offset:[0,.037,.294],near:.208,front:[0,0,1],dot:.3,
  active:f=>f.west>.91&&f.bird.stage==='return',
  text:'西退信匣只开了几秒。红垫上有一只铜燕，红菱晶、双朱钉都对得上。窗外还有一道玻璃，只能凭本人印取走。',
  lens:'west',span:[288.3,296.4],focus:292.61,hint:'沿着铜环追到终点。最后十秒，有一扇交接窗会打开。'},
 nest:{
  title:'空着的钟巢',node:'Nest',offset:[0,3.11,-4.166],near:.167,front:[0,0,1],
  active:f=>f.nest>.84,
  text:'正北钟巢开门，里面只有空托盘。交接窗本身能开，燕却没有沿默认邮路送来。',
  lens:'clock',span:[299.3,300],focus:300,hint:'停在整点，到北墙钟下查验原本的接收处。'},
 slip:{
  title:'留局待领凭单',node:'Receipt',offset:[0,.01,0],near:.279,front:[0,1,0],dot:.27,
  active:()=>true,
  text:'柜台旁一张待领凭单印着「西匣 · 凭本人印取件」。退信匣能把物件交还私人，和收藏用的东匣不同。',
  lens:'book',span:[45,213],focus:92,hint:'细看柜台另一边的小纸条。清册合上后，纸条还在那里。'}
}
export const factIds=Object.keys(facts)
export const cues=[
  [19,'翻页声'],[49,'金属碰响'],[72,'第一次快门'],[96,'发条转动'],[132,'卷盖升起'],[142,'齿轮咬合'],
  [173,'盒扣轻响'],[218,'第二次翻页'],[260,'气阀长鸣'],[264.35,'第二次快门'],[277,'管路振动'],[287,'闷响'],[300,'封馆钟']
]
// An observation is stamped at exposure time. Later claims use those stamps,
// rather than inheriting the answer from a camera name or unlock order.
export const chapters=[
 {title:'改道的人',question:'谁在什么时间、什么地方，动了哪件工具？',short:'回查分流器',lines:[
   ['person','经手人',['许禾','罗笙','纪闻']],
   ['when','转针时刻',[]],
   ['place','操作处',['东翼工桌','燕台背板','西侧柜台','北墙钟巢']],
   ['tool','所用器件',['三角上弦柄','相机镁光灯','月牙拨片','黄铜钥匙串']]
 ],slots:[['工具从何而来','part'],['转针的一刻','turn']]},
 {title:'消失的路径',question:'怎样确认离开燕台的就是落在终点的那一只？',short:'追踪邮路',lines:[
   ['mark','个体标记',['红菱晶与双朱钉','双月牙与白羽','翡翠色脚环']],
   ['carrier','离开方式',['摄影皮包','地下传送带','透明气送管','人工搬运']],
   ['end','最终落点',['北墙钟巢','西退信匣','东典藏匣','西翼出口']]
 ],slots:[['出发前的标记','jewel'],['途中目击','transit'],['抵达时的标记','arrived']]},
 {title:'迟到的收信人',question:'如果这不是一场寻常盗窃，改道能替谁做什么？',short:'核对旧信',lines:[
   ['owner','信件归属',['报社纪闻','邮局公藏','许禾本人','代局长罗笙']],
   ['why','动机',['拍下一场失踪','取回父亲寄来的私信','转卖馆藏','掩饰上弦失误']],
   ['year','原定投递年',['1916','1926','1936']]
 ],slots:[['投递记录','ledger'],['姓名与日期','family']]}
]
export const required=chapters.flatMap(c=>c.slots.map(s=>s[1]))
export function newForm(){
  return chapters.map(c=>({fields:{},proof:c.slots.map(()=>null)}))
}
export function validStamp(id,t){
  return Number.isFinite(t)&&t>=0&&t<=300&&Object.hasOwn(facts,id)&&facts[id].active(frameAt(t))
}
export function assess(index,form,notes){
  const chapter=chapters[index],a=form.fields,proof=form.proof
  let empty=chapter.lines.filter(([key])=>a[key]==null).map(v=>v[1])
  if(empty.length)return '还有空白栏，请填写「'+empty.join('、')+'」。'
  if(chapter.slots.some((_,i)=>!proof[i]))return '把对应的现场照片夹到下方，每个位置都需要一份依据。'
  if(new Set(proof).size!==proof.length)return '一张照片不能单独证明两个环节，换一条独立证据。'
  const stamps=proof.map(id=>notes[id]?.t)
  if(proof.some((id,i)=>!validStamp(id,stamps[i])))return '这些照片还没有从现场取到，或错过了动作发生的时段。'
  if(index!==2&&stamps.some((s,i)=>i>0&&stamps[i-1]>=s))return '时间顺序颠倒了。按事情发生的先后重新放置照片。'
  for(let i=0;i<chapter.slots.length;i++){
    if(chapter.slots[i][1]!==proof[i])return '第 '+(i+1)+' 个证据位需要能证明「'+chapter.slots[i][0]+'」的画面。'
  }
  if(index===0){
    const f=frameAt(a.when)
    if(typeof a.when!=='number'||!facts.turn.active(f))return '这个时刻没有发生分流针转动。用动作照片的时间重新校准。'
    const who=cast[a.person],p=f.people[who]
    if(!p||separation(p)>.98)return '这个人当时离分流器太远，伸手碰不到它。跟随此人再核对一次。'
    const measured=frameAt(stamps[1])
    const replay=mechanism(278,{...recorded,cam:a.tool===2})
    if(a.place!==1||replay.outlet!==mechanism(278).outlet||measured.instrument!=='dial')return '照片里的孔形、台面或器件与这份说法不一致。区分给钟上弦和给燕改道。'
  }else if(index===1){
    const via=frameAt(stamps[1]),end=frameAt(stamps[2])
    if(a.mark!==0)return '请比对两张近照，找同时出现在胸前和两翼的细节。'
    if(a.carrier!==2||via.bird.stage!=='pipe')return '途中那张照片的高度和环境与这条运输方式对不上。'
    const claimed=['north','west','east','exit'][a.end]
    if(claimed!==via.outlet||claimed!==end.outlet||end.bird.x>=-4.7||end.west<.9)return '终点的徽记和分流针的颜色不吻合，核对东西方位。'
  }else{
    if(a.year!==1||a.owner!==2)return '小像上的全名、昵称和十七岁的日期必须与清册同时吻合。'
    if(a.why!==1)return '这个动机解释不了为什么要在封存之前把私信送到可领取的地方。'
  }
  return null
}
