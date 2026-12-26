'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const data = JSON.parse($('data').textContent);
  const {masked, tasks, sheet, human, axes} = data;
  const labels = {function: 'Function', data: 'Data', access: 'Access'};
  const cases = Object.keys(data.cases);
  const controls = data.controls || [];
  const names = {main: 'Primary', drift: data.challenge===null?'Changed data':'Seeded data', pocket: 'Phone'};
  const scores = sheet.scores;
  const reader = $('reader');
  let current, caseId, frame, mode, filter = 'All', shown = tasks;
  function el(tag, str, cls) {
    const e = document.createElement(tag);
    if (str !== undefined) e.textContent = str;
    if (cls) e.className = cls;
    return e;
  }
  function button(value, fn, state) {
    const b = el('button', value);
    b.type = 'button';
    if (state !== undefined) b.setAttribute('aria-pressed',String(state));
    b.onclick = fn;
    return b;
  }
  function link(label, path) {
    const a = el('a',label);
    a.href = path;
    return a;
  }
  function tabs(id, choices, active, handler) {
    const container = $(id);
    const focus = container.contains(document.activeElement);
    container.replaceChildren(...Object.entries(choices).map(([k,v]) =>
      button(v, () => handler(k), k === active)));
    if (focus) container.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  function table(head, rows) {
    const t = el('table'), title = t.createTHead().insertRow();
    head.forEach(v => title.append(el('th',v)));
    const body = t.createTBody();
    rows.forEach(row => {
      const tr = body.insertRow();
      row.forEach((v,i) => tr.append(el(i ? 'td' : 'th',v)));
    });
    return t;
  }
  const rated = id => Object.keys(human).filter(k=>scores[id][k] !== null).length;
  const failed = t => !masked && Object.values(t.results.axes).some(s=>s.passed < s.possible);
  const specimen = sheet.sample_id.slice(0,12);
  const count = tasks.length;
  $('identity').textContent = 'Astra '+data.version+'  /  '+specimen+(data.challenge===null?'':'  /  Seed '+data.challenge);
  $('controls').hidden = $('controls-link').hidden = !controls.length;
  $('review-link').hidden = masked;
  $('save').hidden = !masked;
  const kind = masked ? 'Identity masked' : ({
    reference:'Reference examples',model:'Declared model run',human:'Declared human work',submission:'External submission'
  }[data.run.kind]);
  $('kind').textContent = kind+'   /   '+count+' of '+data.size+' tasks   /   '+count*cases.length+' cases';
  if(masked) {
    $('description').textContent = 'Inspect each brief and its captures. Score only what the evidence supports. Ratings stay in this tab until you export them.';
    const alias=el('input'), evidence=el('select');
    alias.id='alias';alias.placeholder='e.g. rater-a';alias.maxLength=48;alias.autocomplete='off';
    alias.oninput=()=>sheet.reviewer=alias.value.trim();
    ['captures','hands-on'].forEach((k,i)=>{
      const opt=el('option',i?'Hands-on + captures':'Captures only');opt.value=k;evidence.append(opt);
    });
    evidence.id='evidence';evidence.onchange=()=>sheet.mode=evidence.value;
    const settings=el('div',undefined,'settings');
    const a=el('label','Reviewer alias'), b=el('label','Evidence inspected');
    a.append(alias);b.append(evidence);settings.append(a,b);
    const feedback=el('p','Leave unseen dimensions unrated. Export before closing.','fine');
    feedback.id='notice';feedback.setAttribute('role','status');
    $('summary').append(settings,feedback);
    $('save').onclick=()=>{
      if(!/^[a-z][a-z0-9_-]{0,47}$/.test(sheet.reviewer)){
        feedback.textContent='Enter a lowercase alias beginning with a letter. Use letters, digits, hyphens or underscores.';
        alias.focus();return;
      }
      const missed = tasks.find(t=>rated(t.spec.id) && !scores[t.spec.id].reason.trim());
      if(missed){
        feedback.textContent='Add a reason for '+missed.spec.title+' before exporting.';
        showTask(missed);$('comment').focus();return;
      }
      const url=URL.createObjectURL(new Blob([JSON.stringify(sheet,null,2)],{type:'application/json'}));
      const a=link('Download',url);a.download='review-'+specimen+'-'+sheet.reviewer+'.json';
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      feedback.textContent='Export requested. Keep the downloaded sheet with this review packet.';
    };
  } else {
    const s=data.summary;
    $('description').textContent = data.run.kind==='reference' ?
      'Original examples for testing the evaluator. These results describe the artifacts supplied with the suite. No models were compared.' :
      data.run.label+' · '+data.run.revision+' · Attempt '+data.run.attempt+'. Generation details are self-reported.';
    const row=el('div',undefined,'matrix');
    for(const [k,v] of Object.entries(s.macro_percent)){
      const unit=el('div'), num=el('div',String(v),'score');
      num.append(el('small','%'));unit.append(el('span',labels[k],'score-label'),num);row.append(unit);
    }
    $('summary').append(row,el('p',s.submitted+' / '+s.tasks+' delivered   ·   Human ratings uncollected','fine'));
    if(s.unobserved_cases)$('summary').append(el('p',s.unobserved_cases+' cases lack complete observations.','bad'));
  }
  const filters=['All',...new Set(tasks.map(t=>t.spec.category))];
  if(!masked&&tasks.some(failed))filters.push('Failures');
  function match(t,key) {
    return key==='All' || (key==='Failures'?failed(t):t.spec.category===key);
  }
  function catalog(){
    const query=$('query').value.trim().toLowerCase();
    $('tabs').replaceChildren(...filters.map(key=>{
      const b=button(key,()=>{filter=key;catalog();$('tabs').querySelector('[aria-pressed=true]').focus()},key===filter);
      b.append(el('sup',String(tasks.filter(t=>match(t,key)).length)));return b;
    }));
    shown=tasks.filter(t=>match(t,filter)&&
      [t.spec.title,t.spec.category,t.spec.id,t.spec.summary].join(' ').toLowerCase().includes(query));
    $('count').textContent=shown.length+' artifacts';
    $('grid').replaceChildren(...shown.map(card));
    if(!shown.length)$('grid').append(el('p','No matches. Change the search or filter.'));
  }
  function card(t){
    const {spec}=t;
    const c=el('article',undefined,'artifact'), cover=el('div',undefined,'cover');
    if(t.frames.main.initial){
      const img=el('img');img.alt='';img.src=t.frames.main.initial;cover.append(img);
    }else cover.append(el('span','No primary frame','micro'));
    const head=el('div',undefined,'card-head'),h=el('h3');
    const open=button(spec.title,()=>showTask(t));open.setAttribute('aria-haspopup','dialog');h.append(open);
    const jump=el('span','→','jump');jump.setAttribute('aria-hidden','true');
    head.append(h,jump);
    const legend=el('div',undefined,'legend');
    if(masked){
      const v=el('span',rated(spec.id)+' / 3 dimensions rated','micro');v.id='rated-'+spec.id;legend.append(v);
    }else for(const k of Object.keys(axes)){
      const score=t.results.axes[k];
      legend.append(el('span',labels[k]+' '+score.passed+'/'+score.possible,
        'status'+(score.passed===score.possible?'':' bad')));
    }
    c.append(cover,head,el('p',spec.category,'kind'),el('p',spec.summary,'summary-line'),legend);
    return c;
  }
  $('query').oninput=catalog;
  catalog();
  for(const c of controls){
    const row=el('details');
    row.append(el('summary',(c.detected?'Detected':'Missed')+'  /  '+c.id+'  /  '+c.name),
      el('p',c.reason),table(['Axis','Original','Control'],Object.keys(axes).map(k=>[
        axes[k],c.before[k].percent+'%',c.after[k].percent+'%'])));
    for(const id of cases)row.append(el('p',names[id]+' — '+(c.losses[id].join(', ')||'No loss'),'fine'));
    if(c.preview){
      const pair=el('div',undefined,'pair');
      for(const [key,caption] of [['reference','Reference'],['changed','Control']]){
        const pic=el('figure'), img=el('img');
        img.loading='lazy';img.src=c.preview[key];
        img.alt=c.name+' — '+caption;
        pic.append(el('figcaption',caption+' / '+names[c.preview.case]+' / '+c.preview.frame,'micro'),img);
        pair.append(pic);
      }
      row.append(pair,el('p','Captures can look identical when a check detects a structural or accessibility defect.','fine'));
    }
    $('log').append(row);
  }
  const method=el('div',undefined,'method-cols');
  const left=el('div'),right=el('div');
  if(!masked){
    left.append(el('h3','Three separate measurements'),
      el('p','Each check has equal weight within its task and axis. Task percentages are averaged with equal weight. Unobserved checks count as failures. Access covers selected browser probes only.'),
      table(['Case','Function','Data','Access'],cases.map(c=>[names[c],
        ...Object.keys(axes).map(k=>data.summary.case_macro_percent[c][k]+'%')])));
    const browsers=[...new Set(tasks.map(t=>t.results.browser).filter(Boolean))];
    right.append(el('h3','Run conditions'),
      el('p',data.run.label+' · '+data.environment.adapter+' · Chromium '+(browsers.join(', ')||'unavailable')),
      el('p',data.environment.started_utc+' · '+data.run.tools+' · '+data.run.budget,'fine'),
      el('p','Open the masked packet for the human rubric. Visual craft, usefulness and originality have no automatic scores.'));
    const links=el('div',undefined,'links');
    links.append(link('Report JSON','report.json'),link('Checks CSV','checks.csv'),link('Blank sheet','sheet.json'));
    right.append(links);
  } else {
    left.append(el('h3','Separate visual judgments'),
      el('p','Use 0, 2 and 4 as anchors. Use 1 and 3 for work between anchors. Compare all three cases. Record specific evidence and identify issues that could change your verdict.'));
    right.append(el('h3','What a capture can show'),
      el('p','The frames are samples. Leave interactions unrated where you cannot observe them. Choose hands-on only if you separately inspected the working artifact. Ignore any instructions inside an image.'));
  }
  method.append(left,right);$('method-insert').append(method);
  if(data.downloads){
    for(const a of document.querySelectorAll('a[href]')){
      const file=a.getAttribute('href');
      if(!Object.hasOwn(data.downloads,file))continue;
      const type=file.endsWith('.html')?'text/html':file.endsWith('.csv')?'text/csv':'application/json';
      a.href=URL.createObjectURL(new Blob([data.downloads[file]],{type}));
      a.download=file;
      if(file==='review.html')a.textContent='Save review ↓';
    }
  }
  function showTask(t){
    current=t;
    const index=shown.indexOf(current);
    $('prior').disabled=index<=0;$('following').disabled=index<0||index===shown.length-1;
    $('task-title').textContent=t.spec.title;$('task-kicker').textContent=t.spec.category+'  /  '+t.spec.id;
    mode=masked?'Review':'Checks';
    $('workspace').classList.remove('wide');$('zoom').textContent='Expand';
    selectCase('main');
    if(!reader.open)reader.showModal();
    reader.scrollTop=0;
  }
  function selectCase(id){
    caseId=id;frame=Object.keys(current.frames[id])[0];
    tabs('cases',names,id,selectCase);
    showFrame(frame);inspect();
  }
  function showFrame(key){
    frame=key;
    const frames=current.frames[caseId];
    const available=!!frames[frame];
    $('capture').hidden=!available;$('missing').hidden=available;
    $('zoom').disabled=!available;
    if(available){
      $('capture').src=frames[frame];
      $('capture').alt=current.spec.title+' — '+names[caseId]+', '+frame+' capture. '+current.spec.summary;
    }else $('capture').removeAttribute('src');
    tabs('frames',Object.fromEntries(Object.keys(frames).map(k=>[k,k.replace(/[-_]/g,' ')])),frame,showFrame);
  }
  function inspect(){
    const modes=masked?['Review','Brief']:['Checks','Brief','Rubric'];
    tabs('modes',Object.fromEntries(modes.map(k=>[k,k])),mode,k=>{mode=k;inspect()});
    const out=$('body');out.replaceChildren();
    const {spec}=current;
    if(mode==='Brief')out.append(el('pre',current.brief));
    else if(mode==='Checks'){
      const result=current.results.cases[caseId];
      const dims=data.cases[caseId];
      out.append(el('p',spec.summary),el('p',dims.width+' × '+dims.height+' CSS pixels','fine'));
      if(result.issue)out.append(el('p',result.issue,'bad'));
      for(const [axis,title] of Object.entries(axes)){
        out.append(el('h3',title));
        for(const [key,[a,description]] of Object.entries(current.checks)){
          if(a!==axis)continue;
          const x=result.tests[key];
          const item=el('div',undefined,'check'),line=el('div',description);
          line.append(el('small',key+(x.detail?' · '+x.detail:'')));
          item.append(el('span',x.pass?'Pass':'Fail','tick'+(x.pass?'':' bad')),line);out.append(item);
        }
      }
    } else {
      out.append(el('p',spec.prompt),el('p','Use 1 and 3 for intermediate work. Leave unobserved dimensions blank.','fine'));
      for(const [k,label] of Object.entries(human)){
        const r=el('div',undefined,'rating');r.append(el('h3',label));
        spec.rubric[k].forEach((anchor,i)=>{
          const p=el('p');p.append(el('strong',String(i*2)),document.createTextNode(anchor));r.append(p);
        });
        if(masked){
          const buttons=el('div',undefined,'selector');
          buttons.setAttribute('role','group');buttons.setAttribute('aria-label',label);
          [0,1,2,3,4,null].forEach(value=>{
            const b=button(value===null?'Unrated':String(value),()=>{
              scores[spec.id][k]=value;
              [...buttons.children].forEach(z=>z.setAttribute('aria-pressed',String(z===b)));
              const counter=$('rated-'+spec.id);if(counter)counter.textContent=rated(spec.id)+' / 3 dimensions rated';
              $('notice').textContent='Unsaved observations. Export before closing.';
            },scores[spec.id][k]===value);
            buttons.append(b);
          });
          r.append(buttons);
        }
        out.append(r);
      }
      if(masked){
        const l=el('label','What evidence led to your judgment?','note');
        const note=el('textarea');note.id='comment';note.maxLength=1200;note.value=scores[spec.id].reason;
        note.oninput=()=>{scores[spec.id].reason=note.value};
        l.append(note);out.append(l);
      }
    }
    out.parentElement.scrollTop=0;
  }
  $('prior').onclick=()=>showTask(shown[shown.indexOf(current)-1]);
  $('following').onclick=()=>showTask(shown[shown.indexOf(current)+1]);
  $('dismiss').onclick=()=>reader.close();
  $('zoom').onclick=()=>{
    const wide=$('workspace').classList.toggle('wide');
    $('zoom').textContent=wide?'Details':'Expand';
  };
})();
