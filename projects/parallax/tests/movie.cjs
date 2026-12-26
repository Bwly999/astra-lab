// Validate an exported walkthrough independently of the capture page.
'use strict';
const {execFileSync,spawnSync}=require('node:child_process');
const {browser,root}=require('./browser.cjs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const sample=process.argv.includes('--segment');
const film=process.env.MOVIE_FILE||path.join(root,'work',sample?'film/01.mp4':'PARALLAX-Walkthrough.mp4');
const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_chapters','-show_format','-of','json',film]));
const v=info.streams.find(s=>s.codec_type==='video'),a=info.streams.find(s=>s.codec_type==='audio');
assert.equal(v.width,720);assert.equal(v.height,1280);assert.equal(v.avg_frame_rate,'24/1');
assert.equal(v.codec_name,'h264');assert.equal(v.pix_fmt,'yuv420p');
if(!sample){
  assert.equal(a.codec_name,'aac');assert.equal(a.channels,2);
  assert(Math.abs(+a.duration-126)<.05);assert.equal(+v.nb_frames,3024);
  assert(Math.abs(+v.duration-126)<.001);assert.equal(info.chapters.length,10);
  let last=0;
  for(const chapter of info.chapters){
    assert.equal(+chapter.start_time,last);assert(+chapter.end_time>last);
    assert(chapter.tags.title.includes(' / '));last=+chapter.end_time;
  }
  assert(Math.abs(last-126)<.005);
}
const data=fs.readFileSync(film);
assert(data.indexOf('moov')>0&&data.indexOf('moov')<data.indexOf('mdat'),'movie must support fast start');
const decoded=spawnSync('ffmpeg',['-nostdin','-hide_banner','-nostats','-xerror','-threads','2','-i',film,
  '-map','0:v:0','-map','0:a:0?','-filter_threads','1',
  '-vf','blackdetect=d=0.35:pix_th=0.05,freezedetect=n=0.0003:d=6',
  ...(sample?[]:['-af','silencedetect=noise=-70dB:d=2.25,volumedetect']),'-f','null','-'],{encoding:'utf8'});
assert.equal(decoded.status,0,decoded.stderr);
assert(!/black_start:|freeze_start:|silence_start:/.test(decoded.stderr),'blackout, long freeze or missing audio');
if(!sample){
  const mean=Number(decoded.stderr.match(/mean_volume: (-?[0-9.]+) dB/)?.[1]);
  const peak=Number(decoded.stderr.match(/max_volume: (-?[0-9.]+) dB/)?.[1]);
  assert(mean>-45&&peak<0,'silent or clipped soundtrack');
  console.log('Audio dBFS',JSON.stringify({mean,peak}));
}
console.log('Decoded every frame',JSON.stringify({frames:+v.nb_frames,seconds:+v.duration,chapters:info.chapters?.length}));
(async()=>{
  const b=await browser();
  try{
    const ctx=await b.newContext({offline:true,viewport:{width:450,height:800}});
    const p=await ctx.newPage(),errors=[];
    p.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))errors.push(r.url());});
    const codec=await p.evaluate(()=>document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001F"'));
    if(!codec){
      console.log('This Chromium build lacks H.264. Use an H.264-enabled browser or media player to test playback.');
      return;
    }
    await p.goto(pathToFileURL(path.resolve(film)).href,{waitUntil:'domcontentloaded'});
    const video=p.locator('video');
    await video.waitFor({state:'attached'});
    await video.evaluate(q=>{q.muted=true;return q.play();});
    await p.waitForFunction(()=>document.querySelector('video').currentTime>.25);
    await video.evaluate(q=>q.pause());
    const seeks=sample?[2.5,6.5]:info.chapters.map(c=>+c.start_time+Math.min(2,(+c.end_time- +c.start_time)/2)).concat(125.8);
    for(const second of seeks){
      await video.evaluate((q,s)=>q.currentTime=s,second);
      await p.waitForFunction(t=>{
        const q=document.querySelector('video');
        return q.readyState>=2&&!q.seeking&&Math.abs(q.currentTime-t)<.08;
      },second,{timeout:40000});
      const ready=await video.evaluate(q=>[q.videoWidth,q.videoHeight,q.error?.message||null]);
      assert.deepEqual(ready,[720,1280,null]);
    }
    await p.screenshot({path:path.join(root,'work',sample?'segment-playback.png':'movie-playback.png')});
    assert.deepEqual(errors,[]);
    console.log('Chromium played the offline MP4 and sought to',seeks.length,'positions.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
