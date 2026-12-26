// A frame does not advance time while the notebook is open or the document
// is hidden. Render at most one simulation slice after a tab is resumed.
let lastTime=0,dirty=true,rafId=0;
function frame(stamp){
  const dt=clamp((stamp-lastTime)*.001,.0001,.107);
  lastTime=stamp;
  if(!document.hidden&&(state!=='menu'||dirty)){
    advance(dt);draw(state==='title'||(state==='menu'&&previous==='title')?worlds[0]:nowWorld());dirty=false;
    if(pendingShot&&state==='play')expose();
    updateHUD();
    if(state==='play'&&finishedAt>=0&&sceneTime-finishedAt>2.97){finishedAt=-1;openPanel('ending')}
  }
  rafId=requestAnimationFrame(frame);
}
function showError(message){
  $('splash').hidden=false;$('splash').style.opacity=1;$('status').textContent=message;
  $('retry').hidden=false
}
function boot(){
  try{
    loadProgress();initRenderer();buildWorlds();
    bindUI();syncPrefs();refreshWorldState();resolutionChange();
    for(let i=0;i<5;i++)if(photos[i])framePhoto(worlds[5],i,photos[i].url);
    setPose(0);sceneTime=.6;advance(.01);draw(worlds[0]);
    $('title').hidden=false;cameraReady=true;
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(rafId);showError('图形上下文中断。已收集的底片会尽量保留，请重新载入。')});
    $('splash').style.opacity=0;
    setTimeout(()=>{$('splash').hidden=true},620);
    lastTime=performance.now();rafId=requestAnimationFrame(frame);
  }catch(err){console.error(err);showError('未能启动三维画面。请用启用 WebGL 的新版 Chrome 打开完整 HTML 文件，或关闭其他占用图形内存的页面后重试。')}
}
requestAnimationFrame(()=>requestAnimationFrame(boot));
