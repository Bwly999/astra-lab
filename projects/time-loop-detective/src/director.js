import {smooth,lerp,clamp} from './score.js'

// A reward for solving the case. The full negative plays in chronological
// order, and the player can still drag, pause or reverse across every cut.
// [first second, camera, start magnification, end magnification, arc]
export const sequence=[
  [0,'bird',1.22,1.05,.07],
  [8,'Ji',1,1.095,0],
  [15,'Luo',1.08,.98,0],
  [18,'book',1,1.17,-.04],
  [34,'He',1.04,1.14,0],
  [40,'Luo',1.13,1,0],
  [44,'book',.99,1.055,.03],
  [48,'bench',1.07,1.09,-.06],
  [59.5,'He',1,1.02,0],
  [65,'Ji',1.04,1.12,0],
  [74.2,'Luo',1.13,.99,0],
  [82,'hall',1.13,.98,.065],
  [88.5,'dial',1,1.08,.026],
  [106,'Luo',1.11,1,0],
  [112,'He',1.04,1.11,0],
  [119.8,'Luo',1.01,1.11,0],
  [125,'He',1.05,1.068,0],
  [130,'dial',1,1.128,.021],
  [143.5,'dial',1.21,.903,-.075],
  [153,'hall',1.07,.97,.146],
  [161,'Ji',1.05,1.13,0],
  [167,'bench',1,1.06,-.032],
  [182,'bench',1.105,1.15,.019],
  [193,'He',1.12,1,0],
  [204,'hall',.96,1.058,-.088],
  [213,'Luo',1.04,1.11,0],
  [218,'book',1.12,1.04,-.061],
  [227,'Ji',1.13,1.05,0],
  [235,'clock',1.06,1.019,-.15],
  [241,'Ji',1,1.15,0],
  [249,'Luo',1,1.12,0],
  [256,'bird',1.05,1.131,.061],
  [264.95,'bird',1.08,.95,-.046],
  [269.3,'rail',.99,1.13,.044],
  [282.2,'west',1.018,1.146,-.027],
  [294.9,'clock',1.05,1.143,-.074]
]
export function cutAt(t){
  for(let i=sequence.length-1;i>=0;i--)if(t>=sequence[i][0])return i
  return 0
}
export function recordLens(lens,t){
  if(lens.id!=='director')return lens
  const index=cutAt(t),[time,id,a,b,arc]=sequence[index]
  const u=smooth(time,sequence[index+1]?.[0]??300,t)
  return {id,zoom:clamp(lens.zoom*lerp(a,b,u),.55,3.3),yaw:lens.yaw+(u-.5)*arc,tilt:lens.tilt}
}
