/* Criteria stay outside Elo. The reference is deliberately not generated from the slide data. */
function contrast(ink,paper) {
  const lum=color=>color.match(/[a-f\d]{2}/ig).map(v=>parseInt(v,16)/255)
    .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
    .reduce((sum,v,i)=>sum+[.2126,.7152,.0722][i]*v,0);
  const x=lum(ink), y=lum(paper);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
function inspect(svg){
  const texts=Array.from(svg.querySelectorAll('text'));
  const ref={simulation:'模拟案例',decision:'暂不合并',next:'超大请求待复测',name0:'常规请求',name1:'超大请求',delta0:'−77.7%',delta1:'+40%'};
  if(svg.querySelector('[data-role="values0"]')){
    ref.values0='5.30 → 1.18 ms';
    ref.values1='1.00 → 1.40 ms';
  }else Object.assign(ref,{before0:'5.30',after0:'1.18',before1:'1.00',after1:'1.40',unit:'单位  ms'});
  const missing=Object.entries(ref).filter(([k,v])=>{
    const els=texts.filter(t=>t.dataset.role===k);
    return els.length!==1 || els[0].textContent!==v;
  }).map(([k])=>k);
  const boxes=texts.map(t=>t.getBBox());
  const outside=[],overlap=[];
  boxes.forEach(({x,y,width:w,height:h},i)=>{
    if(x<0||y<0||x+w>1280||y+h>720||!w||!h) outside.push(texts[i].textContent);
    for(let j=0;j<i;j++){
      const z=boxes[j];
      // Ignore font ascender/descender padding, never more than 15% of the smaller box.
      if(Math.min(x+w,z.x+z.width)-Math.max(x,z.x)>1 &&
        Math.min(y+h,z.y+z.height)-Math.max(y,z.y)>Math.min(h,z.height)*.15)
        overlap.push([texts[j].textContent,texts[i].textContent]);
    }
  });
  const minFont=Math.min(...texts.map(t=>Number(t.getAttribute('font-size'))));
  const minContrast=Math.min(...texts.map(t=>contrast(t.getAttribute('fill'),t.dataset.bg)));
  const tests={facts:!missing.length,bounds:!(outside.length+overlap.length),size:minFont>=24,contrast:minContrast>=4.5};
  return {pass:Object.values(tests).every(Boolean),tests,minFont,minContrast:+minContrast.toFixed(2),missing,outside,overlap};
}
async function audit(){
  const fixture=document.getElementById('test');
  fixture.innerHTML=designs.map(d=>slide(d,'test')).join('');
  await document.fonts.ready;
  const checks=Array.from(fixture.querySelectorAll('svg')).map(inspect);
  fixture.replaceChildren();
  return checks;
}
