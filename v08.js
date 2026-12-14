'use strict';
(function LiftLogCalmUI(){
  'use strict';
  const safe=v=>esc(String(v??''));
  const number=v=>fmt(Number(v)||0);
  const isDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
  const asDate=v=>isDate(v)?v:'undated';
  const dateLabel=v=>v==='undated'?'Date not recorded':new Date(v+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
  const monthLabel=v=>v==='undated'?'Undated entries':new Date(v+'-01T12:00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'});
  const lifts=()=>Array.isArray(data.entries)?data.entries:[];
  const cardio=()=>Array.isArray(data.cardio)?data.cardio:[];
  const nameFor=id=>exById(id)?.name||'Unlisted exercise';
  const isUnweighted=r=>Number(r.weight)===0&&(r.exerciseId==='ab-coaster'||exById(r.exerciseId)?.catalogId==='ab-coaster');
  const load=r=>isUnweighted(r)?'Bodyweight':number(r.weight)+' lb';
  const repLine=r=>Number(r.sets)>0&&Number(r.reps)>0?`${r.sets} × ${r.reps}`:'Sets not entered';
  let find='',findExpanded=false,chosenLift=null;
  let graph='activity',strengthMetric='weight',strengthRange='all',chosenDay=null;
  let historySearch='',historyMonth='all',openMonth=null,openDay=null,openedMonths=new Set();
  let noteIndex=Math.floor(Math.random()*5);
  const notes=[
    'Use the same machine when comparing weights between sessions.',
    'An additional controlled rep can be progress even at the same load.',
    'A consistent training log makes long-term trends easier to interpret.',
    'Strength is best compared across several workouts, not one day.',
    'Track recovery alongside training volume when planning increases.'
  ];
  const allDays=()=>{
    const map=new Map(),get=d=>{
      d=asDate(d);
      if(!map.has(d))map.set(d,{date:d,lifts:[],cardio:[]});
      return map.get(d);
    };
    for(const r of lifts())get(r.date).lifts.push(r);
    for(const r of cardio())get(r.date).cardio.push(r);
    return [...map.values()].sort((a,b)=>a.date==='undated'?1:b.date==='undated'?-1:b.date.localeCompare(a.date));
  };
  const latestByExercise=()=>{
    const ids=new Set([...data.exercises.map(x=>x.id),...lifts().map(x=>x.exerciseId)]);
    return [...ids].map(id=>{
      const ex=exById(id)||{id,name:'Unlisted exercise',loadType:'direct',directWeight:0};
      const history=lifts().map((r,i)=>({r,i})).filter(x=>x.r.exerciseId===id)
        .sort((a,b)=>(isDate(b.r.date)?b.r.date:'').localeCompare(isDate(a.r.date)?a.r.date:'')||b.i-a.i);
      const prior=history[0]?.r||null;
      const fallback=ex.loadType==='plates'?Object.entries(ex.plates||{}).reduce((t,[w,c])=>t+Number(w)*Number(c||0),0)*(ex.perSide?2:1):Number(ex.directWeight)||0;
      return {id,ex,history:history.map(x=>x.r),last:prior,weight:prior?Number(prior.weight):fallback};
    }).filter(x=>x.last||x.weight>0)
      .sort((a,b)=>(isDate(b.last?.date)?b.last.date:'').localeCompare(isDate(a.last?.date)?a.last.date:'')||a.ex.name.localeCompare(b.ex.name));
  };
  function findRows(){
    const q=find.trim().toLowerCase();
    const matched=latestByExercise().filter(x=>!q||x.ex.name.toLowerCase().includes(q));
    const visible=findExpanded?matched:matched.slice(0,q?7:4);
    return {matched,visible,q};
  }
  function selectedLift(){
    return latestByExercise().find(x=>x.id===chosenLift)||null;
  }
  function liftInfo(){
    const x=selectedLift();
    if(!x)return '';
    const previous=x.history[1]||null;
    const now=x.last;
    return `<div class="v8-lift-insight">
      <div class="v8-insight-top"><span>LAST RECORDED</span><button type="button" data-v08-close-lift aria-label="Close lift details">×</button></div>
      <h3>${safe(x.ex.name)}</h3>
      <div class="v8-insight-weight">${now?load(now):number(x.weight)+' lb'}</div>
      <p class="v8-insight-caption">${now?dateLabel(asDate(now.date))+' · '+repLine(now):'Saved starting weight — no dated workout yet'}</p>
      ${previous?`<div class="v8-prior"><span>Previous</span><strong>${load(previous)}</strong><small>${dateLabel(asDate(previous.date))} · ${repLine(previous)}</small></div>`:''}
      <div class="v8-insight-actions">
        <button type="button" data-v08-show-trend="${safe(x.id)}">View trend</button>
        <button type="button" data-v08-filter-history="${safe(x.ex.name)}">Find all records</button>
      </div>
    </div>`;
  }
  function finder(){
    const {matched,visible,q}=findRows();
    return `<section class="v8-finder" aria-label="Find your previous lift">
      <div class="v8-block-title"><h2>Find a lift</h2><span>Your last recorded weight</span></div>
      <label class="v8-search"><span aria-hidden="true">⌕</span>
        <input id="v08Find" type="search" value="${safe(find)}" placeholder="Search an exercise…" autocomplete="off" aria-label="Search previous exercises"/></label>
      <div class="v8-lift-list">${visible.length?visible.map(x=>`<button type="button" class="v8-lift-item ${chosenLift===x.id?'v8-selected':''}" data-v08-pick-lift="${safe(x.id)}">
        <span class="v8-lift-name"><strong>${safe(x.ex.name)}</strong><small>${x.last?dateLabel(asDate(x.last.date)):'Saved starting weight'}</small></span>
        <span class="v8-lift-weight">${x.last?load(x.last):number(x.weight)+' lb'}</span><span class="v8-chevron" aria-hidden="true">›</span></button>`).join(''):
        `<p class="v8-empty-inline">No recorded exercise matches “${safe(find)}”.</p>`}</div>
      ${matched.length>visible.length?`<button type="button" class="v8-show-more" data-v08-more-lifts>Show all ${matched.length} exercises</button>`:''}
      ${liftInfo()}
    </section>`;
  }
  function activityGraph(){
    const series=allDays().filter(x=>x.date!=='undated').slice(0,10).reverse();
    if(!series.length)return `<div class="v8-empty-graph">Your training activity will appear here after your first dated workout.</div>`;
    const max=Math.max(1,...series.map(d=>d.lifts.length+d.cardio.length));
    if(!series.some(x=>x.date===chosenDay))chosenDay=series.at(-1).date;
    const day=series.find(x=>x.date===chosenDay)||series.at(-1);
    return `<div class="v8-bars" role="group" aria-label="Workout activity by date">${series.map(d=>{
        const total=d.lifts.length+d.cardio.length,height=Math.max(7,Math.round(total/max*100));
        return `<button type="button" data-v08-chart-day="${safe(d.date)}" class="v8-bar-item ${d.date===chosenDay?'v8-on':''}"
          aria-label="${safe(dateLabel(d.date))}: ${total} logged exercises" aria-pressed="${d.date===chosenDay}">
          <span class="v8-bar-number">${total}</span><span class="v8-bar-area"><span style="height:${height}%"></span></span>
          <span class="v8-bar-date">${safe(d.date.slice(5))}</span></button>`;
      }).join('')}</div>
      <div class="v8-selected-day"><span>${safe(dateLabel(day.date))}</span><strong>${day.lifts.length+day.cardio.length} recorded movements</strong></div>
      <div class="v8-day-preview">${day.lifts.map(r=>`<div><span>${safe(nameFor(r.exerciseId))}</span><strong>${load(r)}</strong></div>`).join('')}
        ${day.cardio.map(r=>`<div><span>${safe(r.type||'Cardio')}</span><strong>${number(r.duration)} min</strong></div>`).join('')}</div>`;
  }
  function chartExercises(){
    const found=new Set(lifts().map(r=>r.exerciseId));
    return [...found].map(id=>exById(id)||{id,name:'Unlisted exercise'})
      .sort((a,b)=>a.name.localeCompare(b.name));
  }
  function strengthPoints(){
    if(!chosenLift)return[];
    let cutoff=null;
    if(strengthRange!=='all'){
      const dt=new Date();dt.setDate(dt.getDate()-Number(strengthRange)+1);
      cutoff=`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
    }
    const groups=new Map();
    for(const r of lifts()){
      if(r.exerciseId!==chosenLift||!isDate(r.date)||(cutoff&&r.date<cutoff))continue;
      const val=strengthMetric==='reps'?Number(r.reps):
        strengthMetric==='volume'?Number(r.weight)*Number(r.sets)*Number(r.reps):Number(r.weight);
      if(!Number.isFinite(val)||(strengthMetric==='reps'&&!(val>0))||
        (strengthMetric==='volume'&&(!(Number(r.sets)>0)||!(Number(r.reps)>0))))continue;
      const earlier=groups.get(r.date);
      groups.set(r.date,strengthMetric==='volume'?(earlier||0)+val:Math.max(earlier??-Infinity,val));
    }
    return [...groups].map(([date,value])=>({date,value})).sort((a,b)=>a.date.localeCompare(b.date));
  }
  function lineChart(){
    const points=strengthPoints();
    if(points.length<2)return `<div class="v8-empty-graph">${points.length?'A second training date will start this trend.':'No entries with this measurement yet.'}</div>`;
    const W=570,H=180,l=40,r=14,t=18,b=28;
    const values=points.map(x=>x.value),low=Math.min(...values),high=Math.max(...values);
    const margin=Math.max(1,(high-low)*.14),min=Math.max(0,low-margin),max=high+margin;
    const x=i=>l+i/(points.length-1)*(W-l-r),y=v=>t+(max-v)/(max-min||1)*(H-t-b);
    const path=points.map((p,i)=>`${i?'L':'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
    return `<svg class="v8-strength-svg" role="img" aria-label="${safe(strengthMetric)} trend for ${safe(nameFor(chosenLift))}" viewBox="0 0 ${W} ${H}">
      <path d="${path}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      ${points.map((p,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="${i===points.length-1?5:3.1}" fill="#fff"/>`).join('')}
      <text x="${l}" y="13" fill="#bdbdbd" font-size="12">${number(high)}</text>
      <text x="${l}" y="${H-6}" fill="#8e8e8e" font-size="11">${safe(points[0].date.slice(5))}</text>
      <text x="${W-r}" y="${H-6}" text-anchor="end" fill="#8e8e8e" font-size="11">${safe(points.at(-1).date.slice(5))}</text></svg>`;
  }
  function strengthGraph(){
    const choices=chartExercises();
    if(!choices.length)return `<div class="v8-empty-graph">Log a lift to begin charting its strength over time.</div>`;
    if(!choices.some(x=>x.id===chosenLift))chosenLift=choices[0].id;
    const p=strengthPoints(),latest=p.at(-1);
    return `<div class="v8-chart-form">
      <label>Exercise<select id="v08ChartExercise">${choices.map(x=>`<option value="${safe(x.id)}" ${x.id===chosenLift?'selected':''}>${safe(x.name)}</option>`).join('')}</select></label>
      <label>Measure<select id="v08Measure">${[['weight','Weight'],['reps','Reps'],['volume','Volume']].map(([key,text])=>`<option value="${key}" ${strengthMetric===key?'selected':''}>${text}</option>`).join('')}</select></label>
      <label>Period<select id="v08Range">${[['all','All time'],['30','30 days'],['90','90 days']].map(([key,text])=>`<option value="${key}" ${strengthRange===key?'selected':''}>${text}</option>`).join('')}</select></label>
    </div>${latest?`<div class="v8-chart-headline"><strong>${number(latest.value)}</strong><span>${strengthMetric==='weight'?'lb':strengthMetric==='reps'?'reps':'lb × reps'} · ${dateLabel(latest.date)}</span></div>`:''}${lineChart()}`;
  }
  function chartSection(){
    return `<section class="v8-chart-card" id="v08TrendPanel"><div class="v8-block-title"><h2>Progress over time</h2></div>
      <div class="v8-tabs" role="group" aria-label="Chart view">
        <button type="button" data-v08-graph="activity" class="${graph==='activity'?'on':''}" aria-pressed="${graph==='activity'}">Workout days</button>
        <button type="button" data-v08-graph="strength" class="${graph==='strength'?'on':''}" aria-pressed="${graph==='strength'}">Strength trend</button>
      </div>${graph==='activity'?activityGraph():strengthGraph()}</section>`;
  }
  function historyDays(){
    const q=historySearch.trim().toLowerCase();
    const byMonth=monthKey=>{
      const matches=allDays().filter(d=>monthKey==='all'||(d.date==='undated'?'undated':d.date.slice(0,7))===monthKey);
      if(!q)return matches;
      return matches.map(d=>{
        const dateMatch=d.date.toLowerCase().includes(q)||dateLabel(d.date).toLowerCase().includes(q);
        return {date:d.date,lifts:d.lifts.filter(r=>dateMatch||nameFor(r.exerciseId).toLowerCase().includes(q)||String(r.notes||'').toLowerCase().includes(q)),
          cardio:d.cardio.filter(r=>dateMatch||String(r.type||'').toLowerCase().includes(q)||String(r.notes||'').toLowerCase().includes(q))};
      }).filter(d=>d.lifts.length||d.cardio.length);
    };
    return byMonth(historyMonth);
  }
  function months(){
    const out=new Map();
    for(const d of historyDays()){
      const key=d.date==='undated'?'undated':d.date.slice(0,7);
      if(!out.has(key))out.set(key,[]);
      out.get(key).push(d);
    }
    return [...out].map(([key,days])=>({key,days}));
  }
  function historyEntry(r){
    return `<div class="v8-entry">
      <div class="v8-entry-main"><strong>${safe(nameFor(r.exerciseId))}</strong><span>${repLine(r)}</span>
        ${r.notes?`<details><summary>Notes</summary><p>${safe(r.notes)}</p></details>`:''}</div>
      <div class="v8-entry-side"><strong>${load(r)}</strong><button data-v08-edit="${safe(r.id)}" type="button">Edit</button></div></div>`;
  }
  function cardioEntry(r){
    return `<div class="v8-entry"><div class="v8-entry-main"><strong>${safe(r.type||'Cardio')}</strong>
      <span>${number(r.duration)} minutes${r.distance?' · '+number(r.distance)+' mi':''}</span></div><div class="v8-entry-side"><strong>Cardio</strong></div></div>`;
  }
  function monthSection(){
    const all=allDays(),allMonths=[...new Set(all.map(d=>d.date==='undated'?'undated':d.date.slice(0,7)))];
    if(openMonth===null&&allMonths.length)openMonth=allMonths[0];
    const groups=months(),forced=!!historySearch.trim()||historyMonth!=='all';
    return `<section class="v8-archive" id="v08Archive" aria-label="Complete workout archive">
      <div class="v8-block-title"><h2>Workout history</h2><span>${all.length} training dates</span></div>
      <div class="v8-history-filters"><label class="v8-search"><span aria-hidden="true">⌕</span><input id="v08HistorySearch" type="search" placeholder="Search all records…" value="${safe(historySearch)}" aria-label="Search workout history"/></label>
        <select id="v08HistoryMonth" aria-label="Filter by month"><option value="all">All months</option>${allMonths.map(key=>`<option value="${safe(key)}" ${historyMonth===key?'selected':''}>${monthLabel(key)}</option>`).join('')}</select></div>
      ${groups.length?groups.map(m=>{
        const show=forced||openMonth===m.key||openedMonths.has(m.key);
        return `<section class="v8-month">
          <button type="button" class="v8-month-btn" data-v08-month="${safe(m.key)}" aria-expanded="${show}">
            <span><strong>${monthLabel(m.key)}</strong><small>${m.days.length} ${m.days.length===1?'training day':'training days'}</small></span><span class="v8-caret">${show?'−':'+'}</span></button>
          ${show?`<div class="v8-month-list">${m.days.map(d=>{
            const total=d.lifts.length+d.cardio.length;
            const expand=forced||openDay===d.date;
            return `<section class="v8-date-group"><button type="button" class="v8-date-btn" data-v08-date="${safe(d.date)}" aria-expanded="${expand}">
                <span>${dateLabel(d.date)}</span><small>${total} ${total===1?'entry':'entries'}</small><span class="v8-caret">${expand?'−':'+'}</span></button>
                ${expand?`<div class="v8-date-entries">${d.lifts.map(historyEntry).join('')}${d.cardio.map(cardioEntry).join('')}</div>`:''}</section>`;
          }).join('')}</div>`:''}</section>`;
      }).join(''):'<p class="v8-empty-inline">No matches. Try another exercise or select All months.</p>'}
      <p class="v8-archive-note">All locally saved entries are included, including older and undated records. You can export or recover a backup in Settings.</p>
    </section>`;
  }
  function progressView(){
    return `<div class="v8-page">
      <div class="v8-heading"><span class="v8-eyebrow">YOUR TRAINING</span><div class="v8-heading-row"><h1>Progress</h1>
        <button type="button" data-v08-nav="exercises" class="v8-cta">+ Log</button></div>
        <p>A clearer view of every workout you've recorded.</p></div>
      ${finder()}
      ${chartSection()}
      ${monthSection()}
    </div>`;
  }
  function homeView(){
    const last=latestByExercise().slice(0,4),days=allDays();
    return `<div class="v8-page v8-home"><div class="v8-heading"><span class="v8-eyebrow">LIFT LOG</span>
      <h1>Your training.</h1><p>Everything you need, without the clutter.</p></div>
      <div class="v8-home-actions"><button type="button" data-v08-nav="exercises">+ Log workout</button>
        <button type="button" data-v08-nav="history">Find previous lift</button></div>
      <section class="v8-home-block"><div class="v8-block-title"><h2>Recently lifted</h2><button type="button" data-v08-nav="history">See progress</button></div>
        ${last.map(x=>`<div class="v8-home-row"><span><strong>${safe(x.ex.name)}</strong><small>${x.last?dateLabel(asDate(x.last.date)):'Saved starting load'}</small></span>
          <strong>${x.last?load(x.last):number(x.weight)+' lb'}</strong></div>`).join('')||'<p class="v8-empty-inline">Your workouts will appear here after logging.</p>'}</section>
      <div class="v8-fact"><span>TRAINING NOTE</span><p>${safe(notes[noteIndex])}</p><button data-v08-note type="button" aria-label="Another training note">↻</button></div>
      <p class="v8-muted-footer">${days.length} training dates in your saved history</p>
    </div>`;
  }
  home=homeView;history=progressView;
  const nav=document.querySelector('.bottomnav');
  if(nav){
    const progress=nav.querySelector('[data-tab="history"]');
    if(progress)progress.innerHTML='<span aria-hidden="true">↗</span>Progress';
  }
  function go(tabName){tab=tabName;render();window.scrollTo({top:0,behavior:'instant'});}
  app.addEventListener('click',event=>{
    const el=event.target.closest('[data-v08-pick-lift],[data-v08-more-lifts],[data-v08-close-lift],[data-v08-show-trend],[data-v08-filter-history],[data-v08-chart-day],[data-v08-graph],[data-v08-month],[data-v08-date],[data-v08-edit],[data-v08-nav],[data-v08-note]');
    if(!el)return;
    event.preventDefault();event.stopImmediatePropagation();
    const ds=el.dataset;
    if('v08Nav'in ds){go(ds.v08Nav);return;}
    if('v08PickLift'in ds){chosenLift=ds.v08PickLift;render();return;}
    if('v08CloseLift'in ds){chosenLift=null;render();return;}
    if('v08MoreLifts'in ds){findExpanded=true;render();return;}
    if('v08ShowTrend'in ds){graph='strength';chosenLift=ds.v08ShowTrend;render();document.getElementById('v08TrendPanel')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    if('v08FilterHistory'in ds){historySearch=ds.v08FilterHistory;render();document.getElementById('v08Archive')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    if('v08Graph'in ds){graph=ds.v08Graph;render();return;}
    if('v08ChartDay'in ds){chosenDay=ds.v08ChartDay;render();return;}
    if('v08Month'in ds){
      if(openMonth===ds.v08Month){openMonth='';openedMonths.delete(ds.v08Month);}else{openMonth=ds.v08Month;openedMonths.add(ds.v08Month);}
      render();return;
    }
    if('v08Date'in ds){openDay=openDay===ds.v08Date?'':ds.v08Date;render();return;}
    if('v08Edit'in ds){window.LiftLogJournalEditor?.editEntry(ds.v08Edit);return;}
    if('v08Note'in ds){noteIndex=(noteIndex+1)%notes.length;render();return;}
  },true);
  app.addEventListener('change',event=>{
    const input=event.target;
    if(input.id==='v08ChartExercise'){chosenLift=input.value;render();}
    else if(input.id==='v08Measure'){strengthMetric=input.value;render();}
    else if(input.id==='v08Range'){strengthRange=input.value;render();}
    else if(input.id==='v08HistoryMonth'){historyMonth=input.value;render();}
  },true);
  function searchChanged(event,id,assign){
    if(event.target.id!==id)return false;
    const position=event.target.selectionStart,scroll=window.scrollY;
    assign(event.target.value);
    render();
    const input=document.getElementById(id);
    if(input){input.focus();if(typeof position==='number')try{input.setSelectionRange(position,position)}catch(_){}}
    window.scrollTo({top:scroll,behavior:'instant'});
    return true;
  }
  app.addEventListener('input',event=>{
    if(searchChanged(event,'v08Find',v=>{find=v;findExpanded=false;}))return;
    searchChanged(event,'v08HistorySearch',v=>{historySearch=v;});
  },true);
  // After a successful save, open that exact month/day instead of making the
  // user search for the workout they just entered. The editor itself is unchanged.
  if(typeof modalRoot!=='undefined'){
    modalRoot.addEventListener('submit',event=>{
      if(event.target.id!=='logForm'&&event.target.id!=='v6EntryForm')return;
      const form=event.target;
      const date=form.querySelector('#logDate')?.value||form.querySelector('#v6EntryDate')?.value;
      queueMicrotask(()=>{
        if(!modalRoot.innerHTML&&isDate(date)){
          openMonth=date.slice(0,7);openedMonths.add(openMonth);
          openDay=date;historySearch='';historyMonth='all';
          tab='history';render();
        }
      });
    },true);
  }
  tab='history';
  render();
})();
