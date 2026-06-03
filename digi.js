const SEGS=['a','b','c','d','e','f','g'];
const DM={0:[1,1,1,1,1,1,0],1:[0,1,1,0,0,0,0],2:[1,1,0,1,1,0,1],3:[1,1,1,1,0,0,1],
          4:[0,1,1,0,0,1,1],5:[1,0,1,1,0,1,1],6:[1,0,1,1,1,1,1],7:[1,1,1,0,0,0,0],
          8:[1,1,1,1,1,1,1],9:[1,1,1,1,0,1,1]};
const PINS=[
  {s:'A',pin:'Pin 7',pos:'Top Horizontal',desc:'Forms the top bar of digits like 0,2,3,5,7,8,9'},
  {s:'B',pin:'Pin 6',pos:'Top-Right Vertical',desc:'Right upper bar — used in 0,1,2,3,4,7,8,9'},
  {s:'C',pin:'Pin 4',pos:'Bottom-Right Vertical',desc:'Right lower bar — used in 0,1,3,4,5,6,7,8,9'},
  {s:'D',pin:'Pin 2',pos:'Bottom Horizontal',desc:'Bottom bar — used in 0,2,3,5,6,8,9'},
  {s:'E',pin:'Pin 1',pos:'Bottom-Left Vertical',desc:'Left lower bar — used in 0,2,6,8'},
  {s:'F',pin:'Pin 9',pos:'Top-Left Vertical',desc:'Left upper bar — used in 0,4,5,6,8,9'},
  {s:'G',pin:'Pin 10',pos:'Middle Horizontal',desc:'Middle bar — used in 2,3,4,5,6,8,9'},
  {s:'COM',pin:'Pin 3/8',pos:'Common Pin',desc:'Common Anode (+Vcc) or Common Cathode (GND) shared by all segments'},
];
const EDU=[
  {icon:'💡',title:'WHAT IS A 7-SEGMENT DISPLAY?',body:`A 7-segment display uses <strong>seven LED segments</strong> arranged in a figure-8 to display digits 0–9 and some letters. Each segment is labeled <strong>a through g</strong>. Turning specific segments ON or OFF forms any digit. A decimal point (dp) segment may also be included.`,code:`Segments: a(top) b(top-right) c(bot-right)\n          d(bottom) e(bot-left) f(top-left)\n          g(middle)  dp(decimal point)`},
  {icon:'🔴',title:'COMMON ANODE (CA)',body:`In Common Anode mode, all LED <strong>anodes share +Vcc</strong>. To light a segment, its cathode pin must be driven <strong>LOW (Logic 0)</strong>. Driving it HIGH keeps the segment OFF. Most common in older TTL circuits.`,code:`Segment ON  → LOW  (0V)\nSegment OFF → HIGH (+Vcc)\nCommon pin  → +Vcc`},
  {icon:'🔵',title:'COMMON CATHODE (CC)',body:`In Common Cathode mode, all LED <strong>cathodes share GND</strong>. A segment lights when its anode pin is driven <strong>HIGH (Logic 1)</strong>. This is the standard type used with microcontrollers like <strong>Arduino</strong> and STM32.`,code:`Segment ON  → HIGH (Logic 1)\nSegment OFF → LOW  (Logic 0)\nCommon pin  → GND`},
  {icon:'🔧',title:'BCD DECODER IC (CD4511)',body:`A <strong>BCD-to-7-segment decoder</strong> IC takes a 4-bit BCD input (0000–1001) and automatically drives the correct 7 segment outputs. This saves 3 I/O pins vs direct segment driving. The <strong>CD4511</strong> is a CMOS latch/decoder/driver IC.`,code:`Inputs  : B3 B2 B1 B0 (4 lines)\nOutputs : a  b  c  d  e  f  g (7 lines)\nIC      : CD4511 / 74HC4511\nLogic   : CMOS 4000 series`},
  {icon:'⚡',title:'CURRENT LIMITING RESISTORS',body:`Each LED segment needs a <strong>series resistor</strong> to prevent excess current. Typical LED forward voltage = 2V, operating current = 15mA. For 5V supply, use <strong>R = (Vs − Vf) / If = (5−2)/0.015 ≈ 200Ω</strong>. Use 220Ω standard value.`,code:`R  = (Vsupply − Vforward) / Iforward\n   = (5V − 2V) / 15mA\n   = 200Ω  →  use 220Ω\nPower: P = I²R = 0.015² × 220 ≈ 50mW`},
  {icon:'🔢',title:'MULTIPLEXED DISPLAYS',body:`To drive <strong>multiple digit displays</strong> (e.g., 4-digit clock), multiplexing rapidly switches each digit ON/OFF at &gt;50Hz. The eye perceives them as all lit simultaneously. This reduces pin count from <strong>7×N to 7+N</strong> — a huge saving for MCU designs.`,code:`Without mux : 7 × N segment pins\nWith mux    : 7 + N pins (N = digits)\nRefresh rate: > 50 Hz (no flicker)\nDuty cycle  : 1/N per digit`},
];

/* ─── STATE ─── */
let curDigit=null,isCA=true,autoTimer=null,soundOn=true;
let qScore={c:0,w:0,t:0},qAns=null,qDone=false;
let audioCtx=null;

/* ─── AUDIO ─── */
function getACtx(){if(!audioCtx)audioCtx=new(window.AudioContext||window.webkitAudioContext)();return audioCtx;}
function beep(freq=880,dur=0.05,vol=0.08,type='square'){
  if(!soundOn)return;
  try{const ac=getACtx();const o=ac.createOscillator();const g=ac.createGain();
    o.connect(g);g.connect(ac.destination);o.type=type;o.frequency.value=freq;
    g.gain.setValueAtTime(vol,ac.currentTime);g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+dur);
    o.start(ac.currentTime);o.stop(ac.currentTime+dur);}catch(e){}
}
function toggleSound(){soundOn=!soundOn;document.getElementById('soundBtn').textContent=soundOn?'🔊':'🔇';}

/* ─── THEME ─── */
function toggleTheme(){
  const t=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';
  document.documentElement.setAttribute('data-theme',t);
  beep(660,0.04,0.06);
}

/* ─── MENU ─── */
function toggleMenu(){
  const m=document.getElementById('mobileMenu');
  m.style.display=m.style.display==='flex'?'none':'flex';
}

/* ─── BUILD DIGIT BUTTONS ─── */
(function(){
  const w=document.getElementById('digitBtns');
  for(let i=0;i<10;i++){
    const b=document.createElement('button');
    b.className='dbtn no-sel';b.textContent=i;b.id=`db${i}`;
    b.addEventListener('mouseenter',()=>beep(400+i*40,0.03,0.04,'sine'));
    b.onclick=()=>{selectDigit(i);beep(600+i*30,0.07,0.1,'square');};
    w.appendChild(b);
  }
})();

/* ─── BUILD SEG CHIPS ─── */
(function(){
  const w=document.getElementById('segChips');
  SEGS.forEach(s=>{
    const c=document.createElement('div');c.className='schip';c.id=`sc-${s}`;c.textContent=s.toUpperCase();w.appendChild(c);
  });
})();

/* ─── SET DISPLAY ─── */
function setDisplay(n){
  const map=n!==null?DM[n]:null;
  SEGS.forEach((s,i)=>{
    const on=map?!!map[i]:false;
    document.getElementById(`ms-${s}`).classList.toggle('on',on);
    document.getElementById(`sc-${s}`).classList.toggle('lit',on);
  });
  // BCD
  const ids=['bv3','bv2','bv1','bv0'];
  if(n!==null){
    const b=n.toString(2).padStart(4,'0');
    ids.forEach((id,i)=>{
      const el=document.getElementById(id);el.textContent=b[i];
      el.classList.toggle('b1',b[i]==='1');
    });
  }else{ids.forEach(id=>{const el=document.getElementById(id);el.textContent='–';el.classList.remove('b1');});}
  document.getElementById('curDig').textContent=n!==null?n:'–';
  // btn
  for(let i=0;i<10;i++)document.getElementById(`db${i}`).classList.toggle('active',i===n);
  // truth table
  document.querySelectorAll('#ttBody tr').forEach(r=>r.classList.remove('hl'));
  if(n!==null){const r=document.getElementById(`tr${n}`);if(r)r.classList.add('hl');}
}

function selectDigit(n){curDigit=n;setDisplay(n);}
function resetSim(){curDigit=null;setDisplay(null);stopAuto();}

/* ─── AUTO RUN ─── */
let autoIdx=0;
function toggleAuto(){
  const btn=document.getElementById('autoBtn');
  if(autoTimer){stopAuto();}
  else{btn.textContent='⏹ Stop';btn.classList.add('running');autoIdx=0;
    autoTimer=setInterval(()=>{selectDigit(autoIdx);beep(500+autoIdx*20,0.06,0.08);autoIdx=(autoIdx+1)%10;},600);}
}
function stopAuto(){clearInterval(autoTimer);autoTimer=null;const btn=document.getElementById('autoBtn');btn.textContent='▶ Auto Run';btn.classList.remove('running');}

/* ─── MODE CHANGE ─── */
function onModeChange(){
  isCA=!document.getElementById('modeChk').checked;
  const pill=document.getElementById('modePill'),exp=document.getElementById('modeExplain');
  const lca=document.getElementById('lCA'),lcc=document.getElementById('lCC');
  if(isCA){
    pill.className='mode-pill ca';pill.textContent='ACTIVE: COMMON ANODE (CA)';
    exp.textContent='In CA mode, all anodes share +Vcc. A segment turns ON when its pin is driven LOW (Logic 0).';
    lca.classList.add('on');lca.classList.remove('off');lcc.classList.add('off');lcc.classList.remove('on');
  }else{
    pill.className='mode-pill cc';pill.textContent='ACTIVE: COMMON CATHODE (CC)';
    exp.textContent='In CC mode, all cathodes share GND. A segment turns ON when its pin is driven HIGH (Logic 1).';
    lcc.classList.add('on');lcc.classList.remove('off');lca.classList.add('off');lca.classList.remove('on');
  }
  beep(440,0.05,0.07,'triangle');
  if(curDigit!==null)setDisplay(curDigit);
}

/* ─── TRUTH TABLE ─── */
(function(){
  const tb=document.getElementById('ttBody');
  for(let n=0;n<10;n++){
    const segs=DM[n],b=n.toString(2).padStart(4,'0');
    const tr=document.createElement('tr');tr.id=`tr${n}`;
    let h=`<td style="font-family:var(--font-d);font-weight:900;font-size:.9rem">${n}</td>`;
    b.split('').map(bit=>`<td style="font-family:var(--font-m);color:${bit==='1'?'var(--amber)':'var(--text3)'}">${bit}</td>`).forEach(x=>h+=x);
    segs.forEach(s=>h+=`<td><span class="tdot${s?' on':''}"></span></td>`);
    const active=SEGS.filter((_,i)=>segs[i]).map(x=>x.toUpperCase()).join(' ');
    h+=`<td style="font-family:var(--font-m);font-size:.68rem;color:var(--red);letter-spacing:.08em">${active}</td>`;
    tr.innerHTML=h;tb.appendChild(tr);
  }
})();

/* ─── PIN GRID ─── */
(function(){
  const g=document.getElementById('pinGrid');
  PINS.forEach(p=>{
    const d=document.createElement('div');d.className='glass-card pin-card';
    d.innerHTML=`<div class="pin-letter">${p.s}</div><div class="pin-num">${p.pin}</div><div class="pin-num" style="margin-bottom:6px;color:var(--text2)">${p.pos}</div><div class="pin-desc">${p.desc}</div>`;
    d.addEventListener('mouseenter',()=>beep(380,0.03,0.04,'sine'));
    g.appendChild(d);
  });
})();

/* ─── EDUCATION ─── */
(function(){
  const g=document.getElementById('eduGrid');
  EDU.forEach(e=>{
    const d=document.createElement('div');d.className='glass-card edu-card';
    d.innerHTML=`<div class="edu-icon">${e.icon}</div><div class="edu-title">${e.title}</div><div class="edu-body">${e.body}</div><div class="code-block">${e.code}</div>`;
    g.appendChild(d);
  });
})();

/* ─── QUIZ ─── */
const QTYPES=['identify','segments','bcd','ca_cc','cc_ca','total_segs','decoder','resistor'];
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a;}

function setQuizSeg(n){
  const m=DM[n];
  SEGS.forEach((s,i)=>document.getElementById(`qs-${s}`).classList.toggle('on',!!m[i]));
  document.getElementById('quizSeg').style.display='block';
}
function hideQuizSeg(){SEGS.forEach(s=>document.getElementById(`qs-${s}`).classList.remove('on'));document.getElementById('quizSeg').style.display='none';}

function nextQ(){
  qDone=false;
  document.getElementById('quizFb').textContent='';document.getElementById('quizFb').className='quiz-fb';
  document.getElementById('quizNextBtn').style.display='none';
  document.getElementById('quizOpts').innerHTML='';

  const type=QTYPES[Math.floor(Math.random()*QTYPES.length)];
  let question='',choices=[],ans='';

  if(type==='identify'){
    const d=Math.floor(Math.random()*10);setQuizSeg(d);ans=String(d);
    question='What digit is displayed on the 7-segment display?';
    const pool=shuffle([...Array(10).keys()].filter(x=>x!==d)).slice(0,4);
    choices=shuffle([d,...pool]).map(String);
    document.getElementById('quizOpts').style.gridTemplateColumns='repeat(5,1fr)';
  }else if(type==='segments'){
    const d=Math.floor(Math.random()*10);setQuizSeg(d);
    const cnt=DM[d].filter(Boolean).length;ans=String(cnt);
    question=`How many segments are active for digit ${d}?`;
    const pool=shuffle([1,2,3,4,5,6,7].filter(x=>x!==cnt)).slice(0,4);
    choices=shuffle([cnt,...pool]).map(String);
    document.getElementById('quizOpts').style.gridTemplateColumns='repeat(5,1fr)';
  }else if(type==='bcd'){
    const d=Math.floor(Math.random()*10);setQuizSeg(d);
    ans=d.toString(2).padStart(4,'0');
    question=`What is the BCD (binary) value for digit ${d}?`;
    const pool=[];while(pool.length<4){const x=Math.floor(Math.random()*10);const v=x.toString(2).padStart(4,'0');if(v!==ans&&!pool.includes(v))pool.push(v);}
    choices=shuffle([ans,...pool]);
    document.getElementById('quizOpts').style.gridTemplateColumns='repeat(2,1fr)';
  }else if(type==='ca_cc'){
    hideQuizSeg();ans='LOW (0)';
    question='In Common Anode mode, an active segment is driven:';
    choices=shuffle(['LOW (0)','HIGH (1)','Floating','DC only']);
    document.getElementById('quizOpts').style.gridTemplateColumns='repeat(2,1fr)';
  }else if(type==='cc_ca'){
    hideQuizSeg();ans='HIGH (1)';
    question='In Common Cathode mode, an active segment is driven:';
    choices=shuffle(['LOW (0)','HIGH (1)','Not connected','AC only']);
    document.getElementById('quizOpts').style.gridTemplateColumns='repeat(2,1fr)';
  }else if(type==='total_segs'){
    hideQuizSeg();ans='7';
    question='How many segments does a standard 7-segment display have?';
    choices=shuffle(['5','6','7','8']);
    document.getElementById('quizOpts').style.gridTemplateColumns='repeat(4,1fr)';
  }else if(type==='decoder'){
    hideQuizSeg();ans='CD4511';
    question='Which IC is a BCD-to-7-segment decoder?';
    choices=shuffle(['CD4511','LM741','NE555','74HC00']);
    document.getElementById('quizOpts').style.gridTemplateColumns='repeat(2,1fr)';
  }else{
    hideQuizSeg();ans='Limit current';
    question='Why are resistors used in series with LED segments?';
    choices=shuffle(['Limit current','Amplify signal','Store charge','Block AC']);
    document.getElementById('quizOpts').style.gridTemplateColumns='repeat(2,1fr)';
  }

  qAns=ans;
  document.getElementById('quizQ').textContent=question;
  choices.forEach(c=>{
    const btn=document.createElement('button');btn.className='qopt no-sel';btn.textContent=c;
    btn.addEventListener('mouseenter',()=>beep(360,0.02,0.04,'sine'));
    btn.onclick=()=>checkQ(btn,c);
    document.getElementById('quizOpts').appendChild(btn);
  });
}

function checkQ(btn,choice){
  if(qDone)return;qDone=true;qScore.t++;document.getElementById('qT').textContent=qScore.t;
  document.querySelectorAll('.qopt').forEach(b=>{b.disabled=true;if(b.textContent===qAns)b.classList.add('right');});
  const fb=document.getElementById('quizFb');
  if(choice===qAns){qScore.c++;document.getElementById('qC').textContent=qScore.c;
    btn.classList.add('right');fb.textContent='✓ CORRECT!';fb.className='quiz-fb ok';beep(880,0.12,0.1,'sine');
  }else{qScore.w++;document.getElementById('qW').textContent=qScore.w;
    btn.classList.add('wrong');fb.textContent=`✗ Wrong — Answer: ${qAns}`;fb.className='quiz-fb bad';beep(160,0.15,0.08,'sawtooth');
  }
  document.getElementById('quizNextBtn').style.display='block';
}

/* ─── SCROLL REVEAL ─── */
const ro=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting)e.target.classList.add('visible');});},{threshold:0.08});
document.querySelectorAll('.reveal').forEach(el=>ro.observe(el));

/* ─── LOADING SCREEN ─── */
window.addEventListener('load',()=>{
  setTimeout(()=>{
    document.getElementById('loader').classList.add('gone');
    // intro animation 0→8
    let idx=0;const t=setInterval(()=>{setDisplay(idx);beep(400+idx*30,0.05,0.06,'square');idx++;if(idx>8){clearInterval(t);setTimeout(()=>{resetSim();},400);}},180);
  },2400);
});

// init quiz
nextQ();

