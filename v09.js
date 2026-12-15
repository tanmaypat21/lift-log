/* Lift Log v0.9 — lively Home, still local-first. No workout data writes. */
'use strict';
(() => {
  const tips=[
    {kind:'strength',tag:'TRAINING',title:'One clean rep counts',body:'A controlled extra rep at the same load can be progress. Record reps alongside weight.'},
    {kind:'nutrition',tag:'NUTRITION',title:'Fuel the work',body:'Carbohydrates help replenish muscle glycogen used during training.'},
    {kind:'recovery',tag:'RECOVERY',title:'Sleep is part of training',body:'Consistent sleep helps support recovery and performance between workouts.'},
    {kind:'cardio',tag:'CARDIO',title:'Measure more than distance',body:'Time, pace and how hard it felt help tell the story of an endurance session.'},
    {kind:'strength',tag:'TRAINING',title:'Repeat to improve',body:'Keeping a few key exercises consistent makes strength changes easier to measure.'},
    {kind:'nutrition',tag:'NUTRITION',title:'Protein across your day',body:'Including protein-rich foods in meals helps support muscle repair and adaptation.'},
    {kind:'recovery',tag:'RECOVERY',title:'Not every day is a PR',body:'A lighter workout can be useful when energy and recovery are lower.'},
    {kind:'cardio',tag:'CARDIO',title:'Build your base',body:'Comfortable, repeatable sessions can help you build endurance gradually.'},
    {kind:'strength',tag:'TRAINING',title:'Give hard sets room',body:'Enough rest between challenging sets can help maintain strength and technique.'},
    {kind:'nutrition',tag:'NUTRITION',title:'Hydration counts',body:'Remember fluids throughout the day, especially around long or sweaty sessions.'},
    {kind:'recovery',tag:'RECOVERY',title:'Trends beat soreness',body:'Muscle soreness by itself is not a reliable score for how effective a workout was.'},
    {kind:'cardio',tag:'CARDIO',title:'Easy movement matters',body:'Moderate activity can complement lifting and support your overall fitness.'}
  ];
  const imageFor=tip=>'./assets/insights/'+tip.kind+'.svg';
  const safe=v=>esc(String(v??''));
  const num=v=>fmt(Number(v)||0);
  const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
  const readableDate=v=>validDate(v)?new Date(v+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'}):'Saved load';
  let index=Math.floor(Date.now()/86400000)%tips.length,paused=false,manualPauseUntil=0,touchStart=null,hovered=false;
  const reducedMotion=(()=>{try{return window.matchMedia('(prefers-reduced-motion: reduce)').matches}catch{return false}})();
  const ROTATION_MS=8000;
  function recentLifts(max=3){
    const matches=[...data.exercises].map(ex=>{
      const entries=(Array.isArray(data.entries)?data.entries:[]).map((item,order)=>({item,order})).filter(x=>x.item.exerciseId===ex.id)
        .sort((a,b)=>(validDate(b.item.date)?b.item.date:'').localeCompare(validDate(a.item.date)?a.item.date:'')||b.order-a.order);
      const last=entries[0]?.item;
      const defaultLoad=ex.loadType==='plates'
        ?Object.entries(ex.plates||{}).reduce((sum,[w,count])=>sum+Number(w)*Number(count||0),0)*(ex.perSide?2:1)
        :Number(ex.directWeight)||0;
      return {ex,last,weight:last?Number(last.weight):defaultLoad};
    }).filter(x=>x.last||x.weight>0)
      .sort((a,b)=>(validDate(b.last?.date)?b.last.date:'').localeCompare(validDate(a.last?.date)?a.last.date:'')||a.ex.name.localeCompare(b.ex.name));
    return matches.slice(0,max);
  }
  function recentWeek(){
    const now=new Date(),todayLocal=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    const since=new Date(todayLocal);since.setDate(since.getDate()-6);
    const key=date=>date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
    const start=key(since),end=key(todayLocal),done=new Set();
    for(const entry of [...(Array.isArray(data.entries)?data.entries:[]),...(Array.isArray(data.cardio)?data.cardio:[])]){
      if(validDate(entry.date)&&entry.date>=start&&entry.date<=end)done.add(entry.date);
    }
    return done.size;
  }
  function featured(){
    const tip=tips[index];
    return `<section class="v09-featured v09-${tip.kind}" id="v09Featured" data-kind="${tip.kind}" aria-label="Rotating fitness tips">
      <div class="v09-feature-head">
        <span class="v09-feature-label">THE DAILY ROTATION</span>
        <div class="v09-feature-meta"><span id="v09TipCount">${String(index+1).padStart(2,'0')} / ${tips.length}</span>
          <button type="button" data-v09-pause aria-label="Pause rotating tips" aria-pressed="${paused}">${paused?'▶':'Ⅱ'}</button></div>
      </div>
      <div class="v09-feature-main">
        <div class="v09-feature-copy">
          <span id="v09TipTag" class="v09-category">${tip.tag}</span>
          <h2 id="v09TipTitle">${tip.title}</h2>
          <p id="v09TipBody">${tip.body}</p>
        </div>
        <div class="v09-feature-art"><img id="v09TipImage" src="${imageFor(tip)}" alt="${tip.tag.toLowerCase()} illustration" decoding="async" loading="eager" /></div>
      </div>
      <div class="v09-feature-footer">
        <span class="v09-feature-caption">A little knowledge for your next session</span>
        <div class="v09-feature-controls">
          <button type="button" data-v09-prev aria-label="Previous fitness tip">‹</button>
          <button type="button" data-v09-next aria-label="Next fitness tip">›</button>
        </div>
      </div>
      <div class="v09-timer-track" aria-hidden="true"><span id="v09Timer" class="v09-timer" style="animation-duration:${ROTATION_MS}ms"></span></div>
    </section>`;
  }
  function recentCards(){
    const lifted=recentLifts();
    if(!lifted.length)return `<section class="v09-recent">
      <div class="v09-section-head"><h2>Pick up where you left off</h2></div>
      <p class="v09-empty">Your recent exercises will appear here when you start logging.</p></section>`;
    return `<section class="v09-recent" aria-label="Recent working weights">
      <div class="v09-section-head"><h2>Pick up where you left off</h2><button type="button" data-v08-nav="history">All lifts <span aria-hidden="true">↗</span></button></div>
      <div class="v09-recent-list">${lifted.map(({ex,last,weight})=>`<button type="button" data-v09-find="${safe(ex.id)}" class="v09-recent-item" aria-label="Find ${safe(ex.name)} in your Progress">
        <span class="v09-recent-icon" aria-hidden="true">${safe(ex.category==='Legs'?'◈':ex.category==='Back'?'≋':ex.category==='Chest'?'◎':ex.category==='Arms'?'⌁':ex.category==='Core'?'✳':'↗')}</span>
        <span class="v09-recent-name"><strong>${safe(ex.name)}</strong><small>${last?readableDate(last.date):'Saved starting load'}</small></span>
        <strong class="v09-recent-load">${weight===0&&ex.id==='ab-coaster'?'Bodyweight':num(weight)+' lb'}</strong>
        <span class="v09-recent-chevron" aria-hidden="true">›</span>
      </button>`).join('')}</div>
    </section>`;
  }
  function homeV09(){
    const days=recentWeek();
    return `<div class="v09-home">
      <header class="v09-home-intro">
        <span class="v09-eyebrow">LIFT LOG / TODAY</span>
        <h1>Keep the momentum<span class="v09-period">.</span></h1>
        <p>Lift. Fuel. Recover. Repeat.</p>
      </header>
      ${featured()}
      <div class="v09-quick-actions">
        <button type="button" class="v09-action-primary" data-v6-quick-log><span>＋</span> Log a workout</button>
        <button type="button" class="v09-action-secondary" data-v08-nav="history"><span>⌕</span> Find last lift</button>
      </div>
      <section class="v09-week" aria-label="Activity during the last seven days">
        <div><span class="v09-week-number">${days}</span><span class="v09-week-copy"><strong>active ${days===1?'day':'days'}</strong><small>in the last 7 days</small></span></div>
        <button type="button" data-v08-nav="history">View progress <span aria-hidden="true">↗</span></button>
      </section>
      ${recentCards()}
      <footer class="v09-home-footer">Your workouts stay on this device. Export a JSON backup periodically from Settings.</footer>
    </div>`;
  }
  function updateSlide(){
    const card=document.querySelector('#v09Featured');if(!card||tab!=='home')return;
    const tip=tips[index];
    card.className='v09-featured v09-'+tip.kind;
    card.dataset.kind=tip.kind;
    const text=(id,content)=>{const el=card.querySelector('#'+id);if(el)el.textContent=content;};
    text('v09TipCount',String(index+1).padStart(2,'0')+' / '+tips.length);
    text('v09TipTag',tip.tag);text('v09TipTitle',tip.title);text('v09TipBody',tip.body);
    const img=card.querySelector('#v09TipImage');
    if(img){img.src=imageFor(tip);img.alt=tip.tag.toLowerCase()+' illustration';}
    const bar=card.querySelector('#v09Timer');
    if(bar){bar.style.animation='none';void bar.offsetWidth;bar.style.animation='v09fill '+ROTATION_MS+'ms linear both';bar.style.animationPlayState=paused||reducedMotion?'paused':'running';}
    const pause=card.querySelector('[data-v09-pause]');
    if(pause){pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-pressed',String(paused));pause.setAttribute('aria-label',paused?'Resume rotating tips':'Pause rotating tips');}
  }
  function shift(delta,manual=true){
    if(manual)manualPauseUntil=Date.now()+20000;
    index=(index+delta+tips.length)%tips.length;
    updateSlide();
  }
  const previousHome=home;
  home=homeV09;
  app.addEventListener('click',e=>{
    const target=e.target.closest('[data-v09-next],[data-v09-prev],[data-v09-pause],[data-v09-find]');
    if(!target)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(target.hasAttribute('data-v09-next')){shift(1);return;}
    if(target.hasAttribute('data-v09-prev')){shift(-1);return;}
    if(target.hasAttribute('data-v09-pause')){paused=!paused;manualPauseUntil=Date.now()+25000;updateSlide();return;}
    if(target.hasAttribute('data-v09-find')){
      const id=target.dataset.v09Find;
      tab='history';render();window.scrollTo({top:0,behavior:'instant'});
      const query=document.querySelector('#v08Find');
      if(query){
        const ex=exById(id);
        query.value=ex?.name||'';
        query.dispatchEvent(new Event('input',{bubbles:true}));
      }
    }
  },true);
  app.addEventListener('touchstart',e=>{
    if(!e.target.closest('#v09Featured')||!e.touches?.length)return;
    touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY};
  },{passive:true});
  app.addEventListener('touchend',e=>{
    if(!touchStart||!e.target.closest('#v09Featured')||!e.changedTouches?.length){touchStart=null;return;}
    const dx=e.changedTouches[0].clientX-touchStart.x,dy=e.changedTouches[0].clientY-touchStart.y;
    touchStart=null;
    if(Math.abs(dx)>54&&Math.abs(dx)>Math.abs(dy)*1.25)shift(dx<0?1:-1);
  },{passive:true});
  app.addEventListener('focusin',e=>{
    if(e.target.closest('#v09Featured'))manualPauseUntil=Date.now()+15000;
  });
  app.addEventListener('pointerenter',e=>{
    if(e.target.closest('#v09Featured')){hovered=true;manualPauseUntil=Date.now()+12000;}
  },true);
  app.addEventListener('pointerleave',e=>{
    if(e.target.closest('#v09Featured'))hovered=false;
  },true);
  if(!reducedMotion){
    window.setInterval(()=>{
      if(paused||hovered||Date.now()<manualPauseUntil||tab!=='home'||document.hidden||
        document.activeElement?.closest?.('#v09Featured'))return;
      shift(1,false);
    },ROTATION_MS);
  }
  // Launch the new Home screen. Progress remains a dedicated tab.
  tab='home';
  render();
})();