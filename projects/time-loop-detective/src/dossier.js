// Notes are deductions the player can actually support with two timestamps.
// They appear only for a pair the player has already photographed.
const relations=[
 ['jewel','arrived','两处的胸前红菱和两翼朱钉吻合。若有人换了一只仿品，还得解释中间那段运输。'],
 ['part','turn','短轴外的月牙都有一对金点，拿工具的人和操作背板的人也都穿双条纹袖口。'],
 ['part','after','月牙两端的金点相同。工桌的衬垫后来空着，拨片最后留在圆孔内。'],
 ['wind','turn','三角孔只带动小柄。另一只手后来碰的是圆盘，两次操作有不同的机械结果。'],
 ['wind','after','上弦时指针指金点，第二次卷盖落下前却指红点。变化发生在两张照片之间。'],
 ['turn','after','手离开后指针仍然停在红点。改道不需要在起飞时继续按住机关。'],
 ['turn','transit','先拨动分流针，后通过气送管。金针选中的红标与管上的红色箭头在同一侧。'],
 ['turn','arrived','分流针选中的红标，与西侧交接窗的红漆、月牙徽记相符。'],
 ['flash','lift','第一次快门没有让燕离台。再倒看第二次闪光，机芯在亮光之前就已开始收翼。'],
 ['flash','wind','第一次快门发生在上弦之前。相机与发条是两个独立声源。'],
 ['lift','transit','双翼先贴拢，燕才穿得过管口。它在分流箱里侧转，随后沿横管移动。'],
 ['transit','arrived','两张照片的方向连得起来。管道末端是带月牙标记的红色交接窗。'],
 ['arrived','nest','钟巢开门时已经错过了七号燕。即使钟巢的门没坏，空巢也完全可能发生。'],
 ['ledger','family','两处都写着「禾禾、十七岁、1926.11.17」。纪念盒把乳名连到了全名，父亲的署名也和寄件人一致。'],
 ['slip','ledger','清册上的馆藏会封存，另一种去处却允许凭本人印领取。两条规程处理同一封私信，会得出不同的结果。'],
 ['slip','arrived','凭单和匣子都指向西侧。交接窗负责报到，信仍在玻璃后，取件还需要验印。'],
 ['family','slip','纪念盒能把乳名和全名连起来。它是身份证明的线索，并不能代替验信印。'],
 ['ledger','jewel','清册里的 07 是铜燕的编号。它腹中的蜡筒才是需要投递的东西。'],
 ['lift','nest','机芯已经启动，钟巢也能开门。要解释空巢，得查中段的分流。']
]
export function comparison(a,b,notes){
  const first=notes[a]?.t,second=notes[b]?.t
  if(!Number.isFinite(first)||!Number.isFinite(second))return null
  if(a===b)return {title:'同一帧',text:'选另一张照片，核对前后变化。'}
  const r=relations.find(([q,w])=>q===a&&w===b||q===b&&w===a)
  const delta=Math.abs(first-second)
  const title='相隔 '+(delta>=60?Math.floor(delta/60)+' 分 ':'')+(delta%60).toFixed(1)+' 秒'
  return {title,text:r?.[2]||'两张照片没有直接的物件联系。试着对照相同的形状、字迹，或同一个部件的前后状态。'}
}
export const archives=[
 {time:0,speaker:'罗笙',title:'封馆令',line:'北墙钟巢一锁，馆藏就跟这楼一起封了。'},
 {time:8,speaker:'纪闻',title:'最后一次试飞',line:'卡了十年的燕，今晚总算能飞了。'},
 {time:15,speaker:'罗笙',title:'交接规程',line:'照旧，九点前四十秒，机芯自动送它归巢。'},
 {time:22,speaker:'罗笙',title:'首次清点',line:'刚拆封的名册……七号，寄给十七岁的禾禾。'},
 {time:28,speaker:'罗笙',title:'原件日期',line:'一九二六年十一月十七日。今天，整十年。'},
 {time:34,speaker:'许禾',title:'问话',line:'私信为什么要跟着楼一起封？'},
 {time:40,speaker:'罗笙',title:'只写了乳名',line:'名册没有全名。我无权给馆藏改籍。'},
 {time:112,speaker:'许禾',title:'待领',line:'罗局，西边那只箱子，还能取信吧？'},
 {time:120,speaker:'罗笙',title:'验印',line:'只要落进西匣，就由夜班验信员核印。'},
 {time:162,speaker:'纪闻',title:'旧镜子',line:'十年了。你还戴着这副旧镜子？'},
 {time:174,speaker:'许禾',title:'临行礼物',line:'十七岁生日那天，他送我这副护目镜，出海去了。'},
 {time:185,speaker:'许禾',title:'等信',line:'他说，燕子会把他的声音送回来。'}
]
// Unlocked by the six optional observations, after the case is solved.
export const coda=[
  '照相馆把两次镁闪的底片都送来了。第一张里，罗笙正抬手遮光。第二张里，燕翼已经收拢。',
  '纪闻在背面写道，「我还以为自己拍到了一场失窃。洗出来才知道，我只拍到一封信出发。」',
  '第三张不是当晚拍的。清早，旧邮局门前挂着一只走得很准的钟。钟下有三个喝热茶的人，第四把椅子留给你。'
]
