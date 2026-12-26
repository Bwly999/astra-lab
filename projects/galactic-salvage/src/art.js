/* Hand-drawn vector graphics for the shop, equipment and all local life forms.
   The 3D sprites are produced separately in Blender by art/foundry.py. */
'use strict';
const Art = (() => {
  const icons = {
    bench:'M3 16h18v4H3z M5 16v-4c0-4 2.8-7 7-7s7 3 7 7v4 M12 3v5 M8 11h8 M7 18h1',
    hammer:'M3 19h10v2H3z M7 4l4-2 5 9-4 2z M5 5l3-2m3 11 6-3 M13 7l8 7-2 3-7-8',
    shop:'M3 10l2-7h14l2 7a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-6 0 M5 13v8h14v-8 M10 21v-6h4v6 M10 3l-1 7m5-7 1 7',
    task:'M5 5h14v16H5z M9 3h6v4H9z M8 12l2 2 5-4 M8 18h8',
    gear:'M9 4l1-2h4l1 3 2 1 3-.3 2 3-2 2v2l2 2-2 3-3-.3-2 1-1 3h-4l-1-3-2-1-3 .3-2-3 2-2v-2l-2-2 2-3 3 .3z M15.5 12a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0',
    coin:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0119 0 M15 8a5 5 0 10-.2 8 M6 12h7 M12 5v2m0 10v2',
    part:'M7 3h10l5 9-5 9H7l-5-9z M16 12a4 4 0 11-8 0 4 4 0 018 0',
    bolt:'M14 2L4 14h7l-1 8 10-13h-7z',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    sun:'M17 12a5 5 0 11-10 0 5 5 0 0110 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    moon:'M21 14a9.5 9.5 0 11-11-11 9 9 0 0011 11 M17 3v6m-3-3h6',
    cal:'M3 5h18v16H3z M7 3v5m10-5v5M3 10h18 M8 15h2m4 0h2',
    help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0119 0 M9.1 9a3.1 3.1 0 116.2.3c0 2.4-3.3 2.3-3.3 5 M12 17.5h.1',
    sound:'M3 9h4l6-5v16l-6-5H3z M16 9a4 4 0 010 6 M19 5a9 9 0 010 14',
    mute:'M3 9h4l6-5v16l-6-5H3z M17 10l5 5m-5 0 5-5',
    left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',down:'M5 9l7 7 7-7',next:'M3 12h17m-7-7 7 7-7 7',
    close:'M5 5l14 14M19 5L5 19',plus:'M4 12h16M12 4v16',minus:'M4 12h16',ok:'M4 12l5 5L20 6',
    zoom:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M12 8v8m-4-4h8',
    eye:'M2 12q10-15 20 0-10 15-20 0 M15 12a3 3 0 11-6 0 3 3 0 016 0',
    turn:'M7 7l4 3-4 3 M10 10c-11 1-10 8 2 8s13-7 3-8 M12 3v3',
    scan:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5 M6 8v8m4-8v8m3-8v8m5-8v8',
    loupe:'M17 10a7 7 0 11-14 0 7 7 0 0114 0 M15 15l6 6 M7 10h6m-3-3v6',
    wave:'M2 12h5l3-9 4 18 3-9h5',tool:'M13 5a6 6 0 00-1.5 6.5L3 19l2 2 8-8a6.1 6.1 0 007.5-7l-4 4-3-3 4-4a6 6 0 00-4.5 2',
    fuse:'M9 3h6v3h-1v4l6 9a1.4 1.4 0 01-1 2H5a1.4 1.4 0 01-1-2l6-9V6H9z M8 14h8 M18 7h4m-2-2v4M5 5h.1',
    box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5v3',
    tag:'M3 3h9l10 10-9 9L3 12z M9 8a1.1 1.1 0 11-2 0 1.1 1.1 0 012 0',
    recycle:'M8 7l3-5h2l4 7m-5-1 5 1 1-5M20 12l2 5-1 2h-8m3-4-3 4 3 3 M9 19H3l-1-2 4-7m2 5-2-5-5 1',
    rocket:'M7 13C9 4 17 3 21 3c0 6-2 11-10 14z M7 13H3l3-5 5-2m0 11v4l5-3 2-5M4 17l-2 5 5-2 M16 9a1.4 1.4 0 11-2.8 0 1.4 1.4 0 012.8 0',
    radio:'M4 8h16v13H4z M5 8l12-6 M7 12h10 M12 16h5m-9 0h.1',
    cup:'M4 9h13v4a6.5 6.5 0 01-13 0z M17 10h2a3 3 0 010 6h-2 M6 22h10 M8 6V3m5 3V2',
    leaf:'M20 3C8 5 1 5 5 18c13 5 15-4 15-15 M3 21L15 9 M9 15l6-1',
    lock:'M5 10h14v11H5z M8 10V7a4 4 0 018 0v3M12 14v3',
    users:'M16 8a4 4 0 11-8 0 4 4 0 018 0 M5 21v-1a7 6 0 0114 0v1M19 5q5 3 0 6M3 5q-4 3 1 6',
    bell:'M3 18l2-3V9a7 7 0 0114 0v6l2 3zM10 21h4 M11 2h2',
    list:'M7 6h14M7 12h14M7 18h14M3 6h.1M3 12h.1M3 18h.1',
    spark:'M12 2Q11 11 2 12q9 1 10 10 1-9 10-10-9-1-10-10 M19 2v4m-2-2h4',
    save:'M3 3h14l4 4v14H3z M8 3v6h7V3M8 21v-7h8v7',
    out:'M4 16v5h16v-5M12 3v13m-5-5 5 5 5-5',
    in:'M4 16v5h16v-5M12 16V3m-5 5 5-5 5 5',
    chart:'M3 3v18h18M6 15l5-6 4 3 6-8m-6 0h6v6',
    ticket:'M3 5h18v5a2 2 0 000 4v5H3v-5a2 2 0 000-4z M14 5v3m0 3v2m0 3v3',
    shield:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5z M8 12l3 3 5-6',
    medal:'M18 9a6 6 0 11-12 0 6 6 0 0112 0 M8 14l-2 8 6-3 6 3-2-8 M12 7v4m-2-2h4',
    book:'M12 6C9 4 5 4 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    chat:'M3 4h18v13H10l-5 4v-4H3z M7 10h.1m5 0h.1m5 0h.1',
    refresh:'M20 9a8.3 8.3 0 10-1 8 M20 3v6h-6',
    skip:'M5 4l11 8-11 8z M19 4v16'
  };
  const icon=(id,size=20)=>'<svg class="ico" width="'+size+'" height="'+size+'" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-'+id+'"/></svg>';
  const logo='<svg aria-hidden="true" viewBox="0 0 64 58" class="logo"><g transform="rotate(-21 32 30)" stroke="#10212e" stroke-width="2.5" stroke-linejoin="round"><circle cx="32" cy="30" r="21.5" fill="#ff8250" stroke="#ffce62" stroke-width="3"/><path d="M15 18q13 1 22 11t10 17A21 21 0 0 0 15 18" fill="#ffad47" stroke="none"/><path d="M14 23Q1 25 2 31C2 40 62 40 62 30Q62 25 51 24" stroke="#feecbb" stroke-width="4.5" fill="none"/><path d="M21 24a6 6 0 0 1 0-7l4 4 4-2-4-6a7 7 0 0 1 8 8l12 13-4 4-13-12q-5 1-7-2" fill="#132633" stroke-width="1.5"/></g><path d="M50 2l2.3 6 6 2.3-6 2.3-2.3 6-2-6-6-2.3L48 8zM10 36l1.4 3.6L15 41l-3.6 1.4L10 46l-1.4-3.6L5 41l3.6-1.4z" fill="#ffedba"/></svg>';
  const face=(id,size=68,emotion='')=>'<svg class="face '+emotion+'" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 120 120"><use href="#alien-'+id+'"/></svg>';
  function install(){
    const root=document.getElementById('vectors');
    root.innerHTML=Object.entries(icons).map(([id,d])=>'<symbol id="i-'+id+'" viewBox="0 0 24 24"><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/></symbol>').join('')+portraits()+hangar();
  }

  function portraits(){
    const eye=(x,y,r=9,c='#fff4ce')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x+1}" cy="${y+1}" r="${r*.53}" fill="#142634" stroke="none"/><circle cx="${x+3}" cy="${y-2}" r="${r*.19}" fill="#fff" stroke="none"/>`;
    const coat=(c='#384468')=>`<path d="M14 120Q14 89 50 85h20q33 3 36 35" fill="${c}"/><path d="M44 88l16 19 15-19-2 32H49z" fill="#ffeac5"/><path d="M35 89l7 16-8 1 16 14h20l16-14-8-1 7-16" fill="${c}"/><path d="M60 109v11" fill="none"/>`;
    const shine=`<path d="M33 38q5-9 18-10" fill="none" stroke="white" stroke-width="5" opacity=".6"/>`;
    const robot=(apron)=>`${coat(apron?'#24877d':'#e36c38')}
      <path d="M60 33V15" stroke-width="5"/><circle cx="60" cy="13" r="7" fill="#fa6251"/>
      <rect x="8" y="50" width="104" height="22" rx="6" fill="#db6142"/>
      <rect x="15" y="28" width="90" height="66" rx="20" fill="${apron?'#ffbd50':'#9aaaba'}"/>
      <path d="M18 64q2 22 18 22h45q20 0 23-25v13q0 20-20 20H36Q16 94 18 64" fill="#b15839" stroke="none" opacity=".55"/>
      <rect x="25" y="41" width="70" height="40" rx="15" fill="#193440"/>
      ${[44,76].map(x=>`<rect x="${x-4}" y="51" width="8" height="14" rx="4" stroke="none" fill="#83fff2"/>`).join('')}
      <path d="M53 68q7 9 14 0" fill="none" stroke="#83fff2" stroke-width="3"/>
      <path d="M30 33h20" stroke="#ffeeae"/>
      ${apron?'<path d="M21 32L24 9l20 18M76 28L96 9l3 24" fill="#ffb440"/>':'<path d="M21 38q1-27 39-27t39 27zM16 39h88M53 13v17m14-17v17" fill="#ffb43d"/>'}`;
    const faces={
      guide:robot(true),
      bolt:robot(false),
      snail:`${coat('#c77f43')}<path d="M44 87Q6 86 10 58T45 33q25 3 20 24T38 74q-19-3-12-19 6-11 17-3" fill="#ed8c53"/>
        <path d="M31 89q-3-15 2-29L24 29l12-5L48 52q13-4 22 0l10-28 13 4-8 31q24 28-14 38-24 7-40-8" fill="#77c6a3"/>
        ${eye(31,29,18)}${eye(87,29,18)}
        <path d="M16 29h30q0 18-14 18T16 29M72 29h30q0 18-14 18T72 29M47 30q12-10 24 0" fill="#5d8a9a" fill-opacity=".26" stroke="#733e28"/>
        <path d="M42 67q5-8 17-4 12-4 18 4l-9 5-9-6-8 6z" fill="#fff1d2"/><path d="M50 79q9 7 18 0" fill="none"/>
        <path d="M7 21L34 7l29 7-29 11z" fill="#273754"/><path d="M8 21v18" stroke="#ffc34b"/>`,
      jelly:`<path d="M28 67Q1 93 24 109t24-8Q62 130 77 104q26 21 30-5t-17-33" fill="#ac537e"/>
        <path d="M37 59q-7 36-17 23 3 31 20 16t9-32m8 6q10 29-3 36 20 4 19-17L72 66m6 2q6 37 27 23-17-5-11-35" fill="#ff90bc"/>
        <path d="M10 67q4-55 47-55t53 55q-5 14-23 4-14 18-29 4-17 12-28-4-14 8-20-4" fill="#f17ead"/>
        ${shine}${eye(42,50,11)}${eye(77,50,11)}
        <path d="M48 62q10 20 23-1-14 6-23 1" fill="#7b3752"/>
        <path d="M26 37l5 6m57-6-5 6M34 33l3 6m44-6-3 6" fill="none"/>
        <path d="M89 8l5 10 10 5-10 5-5 10-5-10-10-5 10-5z" fill="#ffe183"/>`,
      twin:`${coat('#465593')}<path d="M34 92L16 42l32 4 11 24 13-17 28-4-11 46-22 9z" fill="#97ce74"/>
        <path d="M12 36q-2-18 16-22t20 21m31 6q4-32 25-17l3 15" fill="none" stroke-width="5"/>
        <circle cx="46" cy="18" r="7" fill="#ffa345"/><circle cx="107" cy="27" r="7" fill="#f3838f"/>
        <ellipse cx="33" cy="55" rx="28" ry="33" fill="#c3df68"/><ellipse cx="86" cy="63" rx="28" ry="33" fill="#6cd2b7"/>
        ${eye(34,50,17)}${eye(86,58,17)}
        <path d="M24 72q8 10 19 0M77 83q8-11 19-1" fill="none"/>
        <path d="M42 93l17 7 19-5-2 19-17-7-19 5z" fill="#fe715b"/>`,
      pilot:`${coat('#345572')}
        <path d="M22 55L4 37l1 29 18 15M98 55l18-18-1 28-20 15" fill="#7ad7cd"/>
        <path d="M18 54Q24 19 61 19t41 35l-5 29q-9 19-38 17T20 81z" fill="#54bbac"/>
        <path d="M15 52l42 4q-1 20-19 18T15 52M62 56l43-4Q99 76 80 74T62 56" fill="#2e4155"/>
        <path d="M27 56l6 8m43-6 5 6" stroke="#b3f3ed"/>
        <path d="M12 34L7 15 56 5l56 11-4 19z" fill="#fff0d1"/><path d="M11 35q58-13 98 0Q80 58 11 35" fill="#315571"/>
        <path d="M49 16h22L59 31z" fill="#ffb537"/>
        <path d="M46 82q17 12 34-5l-14 13z" fill="#fff3bd"/>`,
      sprout:`${coat('#c9724f')}<path d="M57 42Q24 40 19 7q27-1 38 21Q62 4 97 5 88 36 57 42" fill="#58ae66"/>
        <path d="M36 17l20 17 21-18" fill="none"/>
        <path d="M17 67q-6-23 19-30 29-13 52 1 24 8 13 32 10 18-19 25-25 19-47 1Q9 92 17 67" fill="#b9d86b"/>
        <path d="M31 52q11-9 19 0m18 0q11-9 19 1" fill="none"/>
        ${eye(39,65,10)}${eye(79,65,10)}
        <path d="M50 83q8 7 18 0" fill="none"/><path d="M25 78h8m53 0h8" stroke="#f38c6f" stroke-width="6"/>
        <path d="M6 45q40-22 108-2M80 34q16-23 22 0-12 14-22 0" fill="#e77f47"/>`,
      crown:`${coat('#8a4283')}<path d="M23 51Q9 21 27 23l17 24V17q8-19 15 1l5 27 9-26q11-12 15 3l-4 29 11-13q16-10 14 9L96 79q-5 23-35 23T27 85L9 61q-5-19 14-10" fill="#ffe8b2"/>
        <path d="M29 43l-4-25 22 13L59 6l15 25 20-13-5 26z" fill="#ffba48"/>
        <path d="M54 31l6-7 6 7-6 9z" fill="#f26568"/>${eye(45,64,10)}${eye(78,64,10)}
        <path d="M57 74q-6-5-10 1-6 7-13 1 3 15 23 5 19 12 29-5-12 7-14-1-5-6-15-1" fill="#583948"/>`,
      puff:`<path d="M13 55L3 32l21 3 4-23 20 13L61 2l13 22 20-15 2 22 21-1-10 22 11 10-13 11 8 23-26-1-1 21-24-13-20 12-5-18-25 6 5-23L1 69z" fill="#ac8bea"/>
        <ellipse cx="60" cy="61" rx="39" ry="34" fill="#8569b6"/>
        ${eye(38,56,11)}${eye(81,56,11)}${eye(59,40,12)}
        <path d="M36 73q24 9 48-3-4 23-25 22T36 73" fill="#442e51"/>
        <path d="M46 76l5 9 6-7m9 0 6 7 3-11" fill="#fff9d4"/>`
    };
    return Object.entries(faces).map(([id,code])=>`<symbol id="alien-${id}" viewBox="0 0 120 120"><g stroke="#152637" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.8">${code}</g></symbol>`).join('');
  }
  function hangar(){
    let seed=4471;
    function rand(n){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296*n;
    }
    const list=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
    const screw=(x,y,r=6)=>`<g transform="translate(${x} ${y})"><circle r="${r}" fill="#557686" stroke="#0b1a2c" stroke-width="2"/><path d="M-3 2l6-4" stroke="#0a2030" stroke-width="2"/></g>`;
    const stars=list(185,i=>{
      const x=rand(1000)|0,y=rand(430)|0;
      const color=['#fcf5cf','#63deed','#edf7ff','#72a3e8'][i%4];
      return i%16===0?`<path d="M${x} ${y-7}l1 6 5 1-5 1-1 6-1-6-5-1 5-1z" fill="${color}"/>`:
        `<circle cx="${x}" cy="${y}" r="${.5+rand(1.6)}" fill="${color}" opacity="${.32+rand(.64)}"/>`;
    });
    const jag=(x,y,r,fill)=>`<path transform="translate(${x} ${y}) scale(${r}) rotate(${rand(360)})" d="M-1 .2l.17-.73 .72-.44 .67.23 .35.69-.17.56-.47.3L-.46.77z" fill="${fill}" stroke="#4981a4" stroke-width=".065"/>`;
    function towers(layer){
      let x=-15;
      const far=layer===0;
      return list(25,()=>{
        const w=23+rand(53)|0,peak=rand(65)|0,h=(far?360:387)+Math.sin(x/1000*pi())*65+rand(46)-peak;
        const color=far?'#1b4968':'#102b46';
        const b=`<g transform="translate(${x} ${h})"><rect x="3" y="0" width="${w}" height="160" fill="${color}" stroke="#34617b" stroke-width="2"/><path d="M8 0v-13h${w-12}v13M12-13v-19" fill="${color}" stroke="#30576f" stroke-width="4"/><circle cx="12" cy="-32" r="2.6" fill="${far?'#ff9054':'#9ed3eb'}"/>
          ${list(4,j=>`<rect x="9" y="${j*12+6}" width="${(w-12)*(.28+rand(.7))}" height="4" fill="${j===0?'#69c0c7':rand(1)>.6?'#fc9743':'#4793b1'}" opacity=".66"/>`)}
          <rect x="${w-7}" y="0" width="8" height="160" fill="#071d31" opacity=".5"/></g>`;
        x+=w+2;return b;
      });
    }
    function pi(){return Math.PI}
    const planet=`<g transform="translate(199 201) rotate(-20)">
      <ellipse rx="196" ry="36" fill="none" stroke="#f59875" stroke-width="13" opacity=".52"/>
      <ellipse rx="217" ry="42" fill="none" stroke="#fbca9a" stroke-width="2" opacity=".78"/>
      <circle r="134" fill="url(#gs-halo)" opacity=".62"/>
      <circle r="93" fill="url(#gs-ball)" stroke="#ffcf86" stroke-width="2"/>
      <g clip-path="url(#gs-clip)" fill="none" stroke-linecap="round">
        <path d="M-86-47Q-30-29 94-50M-100 0q93 19 201-6M-67 63q60 10 137-11" stroke="#d65751" opacity=".48" stroke-width="12"/>
        <path d="M-88-29q59 13 187-7M-90 12q55 6 137 1M-94-6h59m7 0h16M-64-70q77 7 115 0" stroke="#ffce92" opacity=".67" stroke-width="4"/>
        <path d="M23-100Q70-7-100 25L0 136l146-98-49-131z" fill="#39326a" opacity=".36"/>
      </g>
      <path d="M-196 0a196 36 0 0 0 392 0" fill="none" stroke="#fda574" stroke-width="13" opacity=".88"/>
      <path d="M-196 0a196 36 0 0 0 392 0m-413 0a217 42 0 0 0 434 0" fill="none" stroke="#ffdfae" stroke-width="2"/>
      <circle cx="115" cy="53" r="13" fill="#bc6172" stroke="#ffa368" stroke-width="3"/>
    </g>`;
    const posts=list(2,i=>`<g transform="${i?'translate(1000 0) scale(-1 1)':''}">
      <path d="M0 0h178v29l-73 49-39 132v126l31 43v121H0z" fill="#0e2135" stroke="#07131e" stroke-width="6"/>
      <path d="M0 0h132L64 66 44 223v137L0 390z" fill="url(#gs-metal)" stroke="#092236" stroke-width="4"/>
      <path d="M142 10L88 67 59 215v119l44 66" stroke="#53859a" stroke-width="5" fill="none"/>
      <rect x="0" y="117" width="40" height="199" rx="8" fill="#1b3e53" stroke="#0b1b2d" stroke-width="3"/>
      ${list(9,j=>`<path d="M7 ${135+19*j}l25-5" stroke="#0d2336" stroke-width="8"/>`)}
      <path d="M12 93L61 38h26L38 93z" fill="url(#gs-warning)"/>
      <path d="M21 401l36-41" stroke="#ee7951" stroke-width="11"/>
      <path d="M61 169l9-48" stroke="#73f4ed" stroke-width="5"/>
      ${screw(22,104)}${screw(20,334)}${screw(52,52)}
      <path d="M0 0H238Q95 28 61 178H0" fill="none" stroke="#111c2e" stroke-width="10"/>
      <path d="M-20 14Q85 179 219-26M-41 18Q113 123 232-44M109 0Q209 147 354-14" stroke="#0c1526" stroke-width="7" fill="none"/>
      <path d="M-20 14Q85 179 219-26" stroke="#ba613a" stroke-width="3" fill="none"/>
    </g>`);
    const junk=`<g stroke="#091d31" stroke-linejoin="round" stroke-width="5">
      <path d="M-4 376l79-16 26 40 113 1v94l-219 4z" fill="#1c3448"/>
      <path d="M27 426V322q0-24 25-24h11q25 0 25 25v102z" fill="#3d566b"/>
      <path d="M24 337h68v17H24zM24 386h68v16H24z" fill="#df8154"/>
      <path d="M47 298v-19h27v19" fill="#b37248"/>
      <g transform="translate(85 383) rotate(-12)"><rect width="124" height="86" rx="9" fill="#a95341"/><rect y="14" width="124" height="56" fill="#723949"/>
        <path d="M11 12l100 59m0-59L11 71" stroke="#cb7553" stroke-width="8"/><path d="M52 33h26v15H52z" fill="#ffb555"/></g>
      <path d="M7 457h248v79H7z" fill="#263e54"/><path d="M0 455h246" stroke="#608193" stroke-width="8"/>
      <g transform="translate(862 378) rotate(9)"><rect width="145" height="105" rx="12" fill="#315879"/>
        <rect width="145" height="21" rx="6" fill="#d07848"/><rect x="11" y="33" width="87" height="44" rx="5" fill="#123246"/>
        <path d="M32 46h47m-47 16h25" stroke="#5fcabf"/><circle cx="121" cy="54" r="10" fill="#ffa450"/></g>
      <path d="M966 369v-53h-58v31h-38v39z" fill="#2b4966"/>
      <path d="M883 368v-48q0-22 25-22t25 22v13" fill="none" stroke="#bd633f" stroke-width="11"/>
      <path d="M802 463h210v82H802z" fill="#203e58"/>
    </g>`;
    const claw=`<g transform="translate(820 -8) rotate(8)" stroke="#0a192d" stroke-linecap="round" stroke-linejoin="round">
      <path d="M-13 0v159M13 0v159" stroke-width="8"/>
      <path d="M-10 0v159M16 0v159" stroke-width="2" stroke="#658297"/>
      <path d="M-20 142h40l18 30-14 30h-48l-14-30z" fill="#db7843" stroke-width="5"/>
      <circle cy="173" r="17" fill="#254157" stroke-width="4"/><circle cy="173" r="9" fill="#a6b3a6" stroke-width="4"/>
      <rect x="-25" width="50" y="199" height="19" fill="url(#gs-warning)" stroke-width="4"/>
      <path d="M-12 219l-33 35 23 36 5-10-9-23 26-19 23 23-9 20 4 9 25-35-31-36z" fill="#7191a2" stroke-width="5"/>
      <path d="M-13 228l-21 25m48-25 18 25" stroke="#bcd0cb" stroke-width="3"/>
    </g>`;
    const deck=`<path d="M0 468l204-16 592-2 204 17v170H0z" fill="url(#gs-floor)" stroke="#0a1d30" stroke-width="6"/>
      <path d="M0 507l303-51M1000 507L697 456M190 600l158-141m455 141L669 455M0 548h1000" fill="none" stroke="#0f2438" stroke-width="4"/>
      <path d="M0 533l169-21 62 34-115 54H0M1000 532l-169-24-55 41 124 51h100" fill="#0f2236" stroke="#2e4e60" stroke-width="5"/>
      <ellipse cx="500" cy="527" rx="350" ry="61" fill="#071a28" opacity=".9"/>
      <path d="M188 478v38a312 62 0 0 0 624 0v-38" fill="#183147" stroke="#071b2c" stroke-width="7"/>
      <path d="M195 491a305 63 0 0 0 610 0" fill="none" stroke="#3a5369" stroke-width="18" stroke-dasharray="21 7"/>
      <path d="M197 499a303 60 0 0 0 606 0" fill="none" stroke="#66eee2" stroke-width="5" stroke-dasharray="33 87"/>
      <ellipse cx="500" cy="477" rx="312" ry="63" fill="#3c6274" stroke="#0b2136" stroke-width="5"/>
      <ellipse cx="500" cy="478" rx="290" ry="54" fill="#102f45" stroke="#7b99a3" stroke-width="4"/>
      <ellipse cx="500" cy="477" rx="266" ry="46" fill="url(#gs-pad)" stroke="#71f8ed" stroke-width="5"/>
      <ellipse cx="500" cy="477" rx="239" ry="39" fill="none" stroke="#27adae" stroke-width="2.5" stroke-dasharray="23 7"/>
      <ellipse cx="500" cy="477" rx="157" ry="27" fill="#0d3149" stroke="#37c5bd" stroke-width="2"/>
      <path d="M258 477h484m-242-43v85" fill="none" stroke="#61eee5" opacity=".49" stroke-width="2"/>
      <path d="M240 460l-36-3M762 461l31-3M276 514l-28 4M728 514l28 4" stroke="#fbc155" stroke-width="9"/>
      <path d="M310 478c-21-75-51-204-83-335h546L690 478" fill="url(#gs-beam)"/>
      <ellipse cx="500" cy="461" rx="245" ry="89" fill="url(#gs-glow)"/>`;

    return `<defs>
      <linearGradient id="gs-sky" x2=".2" y2="1"><stop stop-color="#111a39"/><stop offset=".45" stop-color="#183359"/><stop offset=".79" stop-color="#387d90"/><stop offset="1" stop-color="#db917a"/></linearGradient>
      <linearGradient id="gs-ball" x1=".25" y1=".06" x2=".77" y2=".9"><stop stop-color="#ffc775"/><stop offset=".47" stop-color="#e47857"/><stop offset="1" stop-color="#893c67"/></linearGradient>
      <linearGradient id="gs-metal"><stop stop-color="#192e42"/><stop offset=".6" stop-color="#406780"/><stop offset="1" stop-color="#17293e"/></linearGradient>
      <linearGradient id="gs-floor" x2="0" y2="1"><stop stop-color="#46667b"/><stop offset="1" stop-color="#112237"/></linearGradient>
      <linearGradient id="gs-beam" x2="0" y2="1"><stop stop-color="#5cffff" stop-opacity="0"/><stop offset="1" stop-color="#55eced" stop-opacity=".2"/></linearGradient>
      <radialGradient id="gs-pad"><stop stop-color="#3b989f"/><stop offset="1" stop-color="#14425d"/></radialGradient>
      <radialGradient id="gs-halo"><stop stop-color="#f28a7a"/><stop offset="1" stop-color="#f18c80" stop-opacity="0"/></radialGradient>
      <radialGradient id="gs-glow"><stop stop-color="#25efee" stop-opacity=".7"/><stop offset="1" stop-color="#2ef4d8" stop-opacity="0"/></radialGradient>
      <clipPath id="gs-clip"><circle r="93"/></clipPath>
      <pattern id="gs-warning" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="28" height="28" fill="#162839"/><rect width="13" height="28" fill="#eb9c47"/></pattern>
    </defs>
    <symbol id="hangar" viewBox="0 0 1000 600" preserveAspectRatio="none">
      <path fill="url(#gs-sky)" d="M0 0h1000v600H0z"/>
      <g opacity=".23"><path d="M-100 401Q200 205 440 235T1044 60" fill="none" stroke="#6f6593" stroke-width="58"/>
        <path d="M-90 404Q160 194 440 230T1044 47" fill="none" stroke="#9483a2" stroke-width="21"/></g>
      ${stars}
      <path d="M586 138l157-77M638 137l33-16M203 329l51-23" stroke="#b8d2d6" stroke-width="2" opacity=".6"/>
      <circle cx="587" cy="138" r="3.5" fill="#fffad7"/>
      ${planet}
      <g opacity=".8">${list(17,()=>jag(160+rand(749),267+rand(179),2+rand(12),'#28415b'))}
      ${jag(695,137,13,'#2f4662')}${jag(711,122,5,'#374e6c')}${jag(308,98,10,'#294461')}</g>
      ${towers(0)}${towers(1)}
      <path d="M2 437q490-22 997 0v95H2z" fill="#10273d"/>
      <path d="M2 437q490-22 997 0" stroke="#478695" stroke-width="5" fill="none"/>
      ${posts}${claw}${junk}${deck}
      <path d="M0 0h1000v31h-297l-27 27H323l-27-27H0z" fill="#14293d" stroke="#0a1c30" stroke-width="6"/>
      <path d="M241 12h72l28 30h318l28-30h72" stroke="#4a7282" fill="none" stroke-width="6"/>
      <path d="M363 51h274" stroke="#19394e" stroke-width="20"/><path d="M363 51h274" stroke="#95fff8" stroke-dasharray="62 6" stroke-width="7"/>
      <path d="M377 61L258 362h494L623 61" fill="url(#gs-beam)" opacity=".25" transform="rotate(180 500 204)"/>
      ${list(8,i=>screw(361+40*i,21,5))}
      <path d="M0 579l68-10 61 31H0zM1000 579l-68-10-61 31h129z" fill="url(#gs-warning)"/>
    </symbol>`;
  }
  // The installed tools occupy physical space around the workbench.
  function fittings(kit){
    if(!kit.length)return '';
    const parts={
      scope:`<g transform="translate(101 372) rotate(-8)" stroke="#091c31" stroke-width="5">
        <rect width="116" height="84" rx="11" fill="#c4b886"/><rect x="9" y="9" width="78" height="54" rx="7" fill="#133b44"/>
        <path d="M14 35h13l8-12 11 29 9-34 7 18h17" fill="none" stroke="#6cf5d1" stroke-width="4"/>
        <circle cx="100" cy="21" r="7" fill="#fb6849"/><circle cx="100" cy="47" r="7" fill="#feb855"/>
        <path d="M17 73h61" stroke="#415062"/></g>`,
      shelf:`<g transform="translate(80 300)" stroke="#0e2331" stroke-width="5">
        <rect y="14" width="78" height="64" rx="7" fill="#467e88"/><path d="M0 32h78M24 14v61M50 14v61"/><rect x="21" y="35" width="36" height="20" fill="#edc571"/>
        <rect x="68" y="51" width="51" height="38" rx="5" fill="#af5140"/><path d="M68 64h51"/></g>`,
      lamp:`<g><ellipse cx="500" cy="30" rx="210" ry="114" fill="url(#gs-halo)" opacity=".45"/>
        <path d="M399-6h202l-28 63-29 9h-88l-29-9z" fill="#b96336" stroke="#122436" stroke-width="6"/>
        <path d="M437 14h126l-17 34h-92z" fill="#ffd675" stroke="#663837" stroke-width="5"/>
        <path d="M461 30h78" stroke="#fff0b2" stroke-width="14" stroke-dasharray="13 5"/></g>`,
      tea:`<g transform="translate(765 390)" stroke="#092737" stroke-width="5">
        <path d="M14 46L-8 19l-13 2-7-11h26l18 12" fill="#d69852"/>
        <path d="M52 21q34-17 30 12t-36 10" stroke="#fba360" fill="none" stroke-width="10"/>
        <ellipse cx="33" cy="35" rx="33" ry="30" fill="#38a29f"/><rect x="9" y="1" width="47" height="11" rx="6" fill="#f2ad56"/>
        <circle cx="31" cy="-3" r="7" fill="#e86747"/>
        <path d="M-14 3q-11-13-3-27t-5-28" stroke="#dbfff9" stroke-opacity=".6" stroke-width="4" fill="none"/></g>`,
      press:`<g transform="translate(878 342)" stroke="#081c30" stroke-width="5">
        <rect x="9" y="0" width="18" height="107" fill="#728999"/><rect x="82" y="0" width="18" height="107" fill="#728999"/>
        <rect width="110" height="29" rx="5" fill="#e08941"/><rect x="42" y="29" width="27" height="33" fill="#84a9b1"/>
        <path d="M32 60h47v21H32z" fill="url(#gs-warning)"/><path d="M0 98h110v23H0z" fill="#b35b3f"/></g>`,
      dock:`<g transform="translate(662 145) rotate(-12)" stroke="#0c2037" stroke-width="4">
        <path d="M14 10h-53" stroke="#66e6e2" stroke-width="5"/>
        <path d="M0 23L-4-8 38 1l35 17-42 8z" fill="#acb8bf"/><path d="M13 17L2 37l42-18" fill="#ff8c58"/>
        <path d="M24 1l12-12 17 16" fill="#44ccd6"/></g>`
    };
    return `<svg class="space additions" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">${kit.map(i=>parts[i]).join('')}</svg>`;
  }
  const cache=new Map();
  function sprite(k,view=0){
    const n=k*12+view;
    if(!cache.has(n)){
      const raw=atob(IMAGES[n]);
      const b=new Uint8Array(raw.length);
      for(let i=0;i<b.length;i++)b[i]=raw.charCodeAt(i);
      cache.set(n,URL.createObjectURL(new Blob([b],{type:'image/webp'})));
    }
    return cache.get(n);
  }
  function prop(k,view=0,cls=''){
    const x=typeof k==='object'?k:null;
    if(x)k=x.k;
    const tint=x&&x.id>3&&k<12?[0,0,-13,19,-24,37][Math.floor(x.pattern/73)%6]:0;
    const patina=x&&x.hp<42 ? .79 : 1;
    return `<img class="prop ${cls}" style="--tint:${tint}deg;--patina:${patina}" src="${sprite(k,view)}" draggable="false" alt="${Catalog.goods[k].name}">`;
  }
  return {install,icon,logo,face,sprite,prop,fittings};
})();
