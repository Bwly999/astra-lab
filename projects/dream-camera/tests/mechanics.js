() => {
 const a=window.testLab,{P,worlds,gates,keys,V,Q}=a;
 const checks=[],issues=[];
 const check=(pass,label,extra=null)=>{checks.push([!!pass,label]);if(!pass)issues.push([label,extra])};
 const crossings=[],errors={position:0,orientation:0};
 for(let g of Object.values(gates)){
   check(g.dest.dest===g,'paired '+g.id);
   for(let [sx,theta] of [[0,0],[.06,.085],[-.06,-.085]]){
     let p=V(sx*g.width,g.w.float?0:1.61-g.at.y,0);
     const [pos,ang]=a.cameraTest(g.id,p.toArray(),theta,.126);
     errors.position=Math.max(errors.position,pos);errors.orientation=Math.max(errors.orientation,ang);
     check(pos<.0031&&ang<1e-6,'projection '+g.id+' @ '+sx,{pos,ang});
   }
   // Bring the moving avatar through off-centre, diagonal and slow paths.
   for(let [sx,theta,strength] of [[0,0,.16],[.329,.144,1],[-.329,-.144,1],[.208,-.111,.81],[-.208,.111,.81]]){
     a.fullResetUI();
     const d=g.id==='little'?.76:.88,offset=g.width*sx;
     const initial=V(offset,g.w.float?0:1.61-g.at.y,d).applyQuaternion(g.qLocal).add(g.at);
     a.pose(g.w.id,...initial.toArray(),g.yaw+theta,0);
     a.input.y=strength;
     let crossed=false;
     for(let j=0;j<640;j++){
       a.walk(1/90);
       if(P.id!==g.w.id||(g.w===g.dest.w&&a.gateLocal(g.dest,P.p).length()<2.77)){crossed=true;break}
     }
     const q=a.gateLocal(g.dest,P.p);
     check(crossed&&P.id===g.dest.w.id&&Math.abs(q.z)<.224&&q.z>0,'approach '+g.id+' '+sx+'/'+theta+'/'+strength,[q.toArray(),a.current()]);
   }
   for(const sprint of [false,true]){
     const relative=V(0,g.w.float?0:1.61-g.at.y,g.id==='little'?2.01:1.27);
     const start=relative.clone().applyQuaternion(g.qLocal).add(g.at);
     a.fullResetUI();a.pose(g.w.id,...start.toArray(),g.yaw,0);
     keys.add('KeyW');if(sprint)keys.add('ShiftLeft');
     const previous=a.paths().history;
     let k;
     for(k=0;k<270;k++){
        a.walk(1/90);
        if(P.id!==g.w.id||a.paths().history!==previous||a.gateLocal(g.dest,P.p).length()<2&&g.w.id===g.dest.w.id)break;
     }
     const final=a.gateLocal(g.dest,P.p);
     check(P.id===g.dest.w.id&&Math.abs(final.z)<.26&&final.z>=0,'walk '+g.id+' sprint='+sprint,[a.current(),final.toArray()]);
     crossings.push([g.id,g.to,sprint,k,P.id,Number(final.z.toFixed(4))]);
     keys.clear();
     a.returnOne();check(P.id===g.w.id,'back '+g.id);
   }
 }
 // Traversing the same lower and upper floor using ONLY movement.
 a.fullResetUI();a.pose(3,0,1.61,8.04,0,0);keys.add('KeyW');
 let samples=[],before=null,peak=0,last=null,worst=0;
 for(let j=0;j<486;j++){
    a.walk(1/90);const cur=a.chart(3,P.p);
    const up=V(0,1,0).applyQuaternion(a.basis(3,P.p.z));
    if(last)worst=Math.max(worst,cur.distanceTo(last));last=cur;
    if(before)peak=Math.max(peak,up.angleTo(before));before=up;
    if(j%40===0)samples.push([P.p.z,up.y,up.z].map(v=>Number(v.toFixed(4))));
 }
 check(P.id===3&&P.p.z< -8&&peak<.01&&worst<.042&&before.z>.999,'gravity bend',{samples,peak,worst});
 keys.clear();
 // A half-metre approach tests the correct scale and a free retreat.
 const small=gates.little;a.pose(1,small.at.x-2.4,1.61,small.at.z+.26,small.yaw,0);
 keys.add('KeyW');let scales=[];
 for(let k=0;k<225;k++){
   a.walk(1/90);
   if(P.id===4)break;scales.push(P.scale);
 }
 const lowest=Math.min(...scales);check(P.id===4&&lowest<.145,'scale down',{lowest,pose:a.current()});
 a.fullResetUI();
 // Negative tests: no crossing via the opaque outside of a frame.
 const gate=gates.silver;
 a.pose(0,2.24,1.61,-3.26,0,0);
 keys.add('KeyW');a.advance(.71);keys.clear();
 check(P.id===0&&P.p.z>gate.at.z,'solid raised frame',a.current());
 a.pose(0,0,1.61,-4.73,Math.PI,0);
 keys.add('KeyW');a.advance(.71);keys.clear();
 check(P.id===0&&P.p.z<gate.at.z,'back of mirror',a.current());
 // The orbit reticle is a parallax test, not just a screen-space button.
 for(const [x,y,z,ok] of [[0,1.61,6.9,false],[0,3.2,5.1,true],[1.8,3.2,5.1,false],[0,4.31,-2.2,false]]){
   a.pose(2,x,y,z,0,0);a.aimAt(worlds[2].subjectPoint());
   check(a.shootability().ready===ok,'parallax '+x+','+y+','+z,a.current())
 }
 a.pose(4,0,1.61,5.86,0,0);a.aimAt(worlds[4].subjectPoint());
 check(!a.shootability().ready,'flower from below');
 keys.add('Space');a.advance(1.32);keys.clear();a.aimAt(worlds[4].subjectPoint());
 check(a.shootability().ready&&P.p.y>=4.16,'lift above flower',a.current());
 a.advance(4.7);check(Math.abs(P.p.y-1.61)<1e-4,'low-gravity landing',a.current());
 a.pose(5,...worlds[5].spawn);a.aimAt(worlds[5].subjectPoint());check(!a.shootability().ready,'ending is locked');
 // Physical constraints measured independently of the photographs.
 a.pose(3,0,1.61,4.8);a.aimAt(worlds[3].subjectPoint());
 check(!a.shootability().ready,'eclipse from the plaza is locked');
 a.pose(3,0,1.61,-11.73);a.aimAt(worlds[3].subjectPoint());
 check(a.shootability().ready,'eclipse from the upper wall');
 a.pose(1,0,1.61,-10.8);a.stage(0);a.aimAt(worlds[1].subjectPoint());
 check(!a.shootability().ready&&a.shootability().reason.includes('遮住'),'occluded whale behind folding gate',a.current());
 a.pose(1,0,1.61,6.8);a.aimAt(worlds[1].subjectPoint());
 check(a.shootability().ready,'whale exposed from a clear perspective');
 a.pose(2,0,2.3,4.1,0,.07);keys.add('Space');a.advance(2);keys.clear();
 check(P.p.y>10,'free ascent in orbit',a.current());
 keys.add('KeyC');a.advance(4.75);keys.clear();
 check(P.p.y< -5.32&&P.p.y>=-5.57,'negative altitude and lower bound',a.current());
 for(let g of [gates.little,gates.brass]){
   const start=V(.03,1.61-g.at.y,.24).applyQuaternion(g.qLocal).add(g.at);
   a.pose(g.w.id,...start.toArray(),g.yaw,0);a.advance(.57);
   const nearScale=P.scale;
   check(nearScale<.18,'miniature scale at '+g.id,a.current());
   keys.add('KeyS');a.advance(2.6);keys.clear();a.advance(.3);
   check(P.id===g.w.id&&P.scale>.994&&P.p.y===g.w.eye,'retreat from '+g.id,a.current());
   const rev=g.dest,aperture=V(0,0,.5).applyQuaternion(rev.qLocal).add(rev.at);
   a.pose(4,...aperture.toArray(),rev.yaw);keys.add('KeyW');
   let exitScale=1;
   for(let j=0;j<220;j++){a.walk(1/90);if(P.id===g.w.id){exitScale=P.scale;break}}
   check(Math.abs(exitScale*g.ratio-1)<1e-5,'inverse scale at '+g.id,a.current());
   a.advance(2.4);keys.clear();a.advance(.34);
   check(P.id===g.w.id&&P.scale===1,'full size after '+rev.id,a.current());
 }
 // Same double-precision state at three fixed display rates.
 let cadence=[];
 for(let rate of [10,30,90]){
   a.fullResetUI();a.pose(0,...worlds[0].spawn);keys.add('KeyW');
   for(let i=0;i<3*rate;i++)a.preflight(1/rate,false);
   keys.clear();cadence.push({rate,room:P.id,z:P.p.z});
   check(P.id===1,'mirror at '+rate+' Hz',a.current());
 }
 check(Math.max(...cadence.map(v=>v.z))-Math.min(...cadence.map(v=>v.z))<.005,'frame-independent movement',cadence);
 // Every pair of rooms has a path in the undirected graph.
 let pairs=0;
 for(let i=0;i<6;i++){
   let seen=new Set([i]),list=[i];
   while(list.length){for(let g of worlds[list.shift()].portals){if(seen.has(g.dest.w.id))continue;seen.add(g.dest.w.id);list.push(g.dest.w.id)}}
   check(seen.size===6,'connected from '+i);pairs+=seen.size-1;
 }
 a.fullResetUI();a.renew();
 return {assertions:checks.length,passed:checks.filter(x=>x[0]).length,issues,crossings,errors,gravity:{samples,peakRadians:peak,worstStep:worst},minScale:lowest,orderedWorldPairs:pairs,cadence}
}
