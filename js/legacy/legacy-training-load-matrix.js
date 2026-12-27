(function(){
  function $(id){ return document.getElementById(id); }
  function toNum(v){ const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; }
  function getSelectedDateSafe(){
    try { return (typeof getSelectedDate === 'function' ? getSelectedDate() : ($('dayDate')?.value || DayDomain.today())) || DayDomain.today(); }
    catch(_) { return DayDomain.today(); }
  }
  function isoAddDays(dateStr, delta){ const raw=String(dateStr||'').slice(0,10); const match=raw.match(/^(\d{4})-(\d{2})-(\d{2})$/); if(!match) return dateStr; const d=new Date(Date.UTC(Number(match[1]),Number(match[2])-1,Number(match[3]))); d.setUTCDate(d.getUTCDate()+Number(delta||0)); return d.toISOString().slice(0,10); }
  const LOAD_LEVELS={L0:{minHours:0,maxHours:3,label:'L0 · peu de sport'},L1:{minHours:3,maxHours:5,label:'L1 · un peu de sport'},L2:{minHours:5,maxHours:8,label:'L2 · du vrai sport'},L3:{minHours:8,maxHours:10,label:'L3 · beaucoup de sport'},L4:{minHours:10,maxHours:999,label:'L4 · énormément / bloc perf'}};
  const ENERGY_LOAD_LEVELS={D0:{minPal:0,maxPal:1.45,level:'L0',label:'D0 · dépense basse'},D1:{minPal:1.45,maxPal:1.70,level:'L1',label:'D1 · dépense standard'},D2:{minPal:1.70,maxPal:1.95,level:'L2',label:'D2 · dépense active'},D3:{minPal:1.95,maxPal:2.20,level:'L3',label:'D3 · dépense élevée'},D4:{minPal:2.20,maxPal:999,level:'L4',label:'D4 · dépense très élevée'}};
  const MATRIX={
    eq_global:{L0:{status:'allowed',ratio:'on',carbGoalRecommended:'maintain_active'},L1:{status:'allowed',ratio:'on',carbGoalRecommended:'maintain_active'},L2:{status:'allowed',ratio:'on',carbGoalRecommended:'maintain_active'},L3:{status:'allowed',ratio:'on',carbGoalRecommended:'maintain_active'},L4:{status:'warn',ratio:'on',carbGoalRecommended:'maintain_active'}},
    simple_maintain:{L0:{status:'allowed',ratio:'on',carbGoalRecommended:'maintain_active'},L1:{status:'allowed',ratio:'on',carbGoalRecommended:'maintain_active'},L2:{status:'warn',ratio:'on',carbGoalRecommended:'maintain_active'},L3:{status:'warn',ratio:'on',carbGoalRecommended:'maintain_active'},L4:{status:'blocked',ratio:'on',carbGoalRecommended:'maintain_active'}},
    gly_satiety:{L0:{status:'allowed',ratio:'on',carbGoalRecommended:'recomp'},L1:{status:'allowed',ratio:'on',carbGoalRecommended:'recomp'},L2:{status:'allowed',ratio:'on',carbGoalRecommended:'recomp'},L3:{status:'warn',ratio:'on',carbGoalRecommended:'recomp'},L4:{status:'blocked',ratio:'on',carbGoalRecommended:'recomp'}},
    recomp:{L0:{status:'allowed',ratio:'on',carbGoalRecommended:'recomp'},L1:{status:'allowed',ratio:'on',carbGoalRecommended:'recomp'},L2:{status:'allowed',ratio:'on',carbGoalRecommended:'recomp'},L3:{status:'allowed',ratio:'on',carbGoalRecommended:'recomp'},L4:{status:'warn',ratio:'on',carbGoalRecommended:'recomp'}},
    simple_recomp:{L0:{status:'allowed',ratio:'on',carbGoalRecommended:'maintain_active'},L1:{status:'allowed',ratio:'on',carbGoalRecommended:'maintain_active'},L2:{status:'allowed',ratio:'on',carbGoalRecommended:'maintain_active'},L3:{status:'allowed',ratio:'on',carbGoalRecommended:'maintain_active'},L4:{status:'warn',ratio:'on',carbGoalRecommended:'maintain_active'}},
    protect_cut:{L0:{status:'warn',ratio:'on',carbGoalRecommended:'recomp'},L1:{status:'allowed',ratio:'on',carbGoalRecommended:'recomp'},L2:{status:'allowed',ratio:'on',carbGoalRecommended:'recomp'},L3:{status:'allowed',ratio:'on',carbGoalRecommended:'recomp'},L4:{status:'warn',ratio:'on',carbGoalRecommended:'recomp'}},
    recovery:{L0:{status:'warn',ratio:'on',carbGoalRecommended:'dry_sport'},L1:{status:'allowed',ratio:'on',carbGoalRecommended:'dry_sport'},L2:{status:'allowed',ratio:'on',carbGoalRecommended:'dry_sport'},L3:{status:'allowed',ratio:'soft',carbGoalRecommended:'dry_sport'},L4:{status:'allowed',ratio:'soft',carbGoalRecommended:'dry_sport'}},
    cut_sport:{L0:{status:'warn',ratio:'on',carbGoalRecommended:'dry_sport'},L1:{status:'allowed',ratio:'on',carbGoalRecommended:'dry_sport'},L2:{status:'allowed',ratio:'on',carbGoalRecommended:'dry_sport'},L3:{status:'warn',ratio:'on',carbGoalRecommended:'dry_sport'},L4:{status:'blocked',ratio:'on',carbGoalRecommended:'dry_sport'}},
    cut_fast:{L0:{status:'warn',ratio:'on',carbGoalRecommended:'dry_strict'},L1:{status:'warn',ratio:'on',carbGoalRecommended:'dry_strict'},L2:{status:'warn',ratio:'on',carbGoalRecommended:'dry_strict'},L3:{status:'blocked',ratio:'on',carbGoalRecommended:'dry_strict'},L4:{status:'blocked',ratio:'on',carbGoalRecommended:'dry_strict'}},
    endurance_volume:{L0:{status:'blocked',ratio:'on',carbGoalRecommended:'endurance_volume'},L1:{status:'warn',ratio:'on',carbGoalRecommended:'endurance_volume'},L2:{status:'allowed',ratio:'off',carbGoalRecommended:'endurance_volume'},L3:{status:'allowed',ratio:'off',carbGoalRecommended:'endurance_volume'},L4:{status:'allowed',ratio:'off',carbGoalRecommended:'endurance_volume'}},
    endurance_comp:{L0:{status:'blocked',ratio:'off',carbGoalRecommended:'carb_loading'},L1:{status:'blocked',ratio:'off',carbGoalRecommended:'carb_loading'},L2:{status:'warn',ratio:'off',carbGoalRecommended:'carb_loading'},L3:{status:'allowed',ratio:'off',carbGoalRecommended:'carb_loading'},L4:{status:'allowed',ratio:'off',carbGoalRecommended:'carb_loading'}}
  };
  const CARB_GOAL_LABELS={maintain_active:'Maintien actif (4–6 g/kg/j)',recomp:'Recomposition (4–5 g/kg/j)',dry_sport:'Sèche progressive (3–4 g/kg/j)',dry_strict:'Sèche stricte (2–3 g/kg/j)',endurance_volume:'Endurance / volume (6–8 g/kg/j)',carb_loading:'Carb-loading (8–12 g/kg/j)'};
  const STATUS_LABELS={allowed:'Ça colle avec ce que ton corps encaisse.',warn:'Possible, mais pas idéal en ce moment.',blocked:'Pas le meilleur choix en ce moment.'};
  const RATIO_LABELS={on:'ON',soft:'SOFT',off:'OFF'};
  const BLOCK_NOTE={simple_maintain:'Quand le volume grimpe, ce choix peut te priver des glucides dont l’effort a besoin.',gly_satiety:'Possible, mais à ce niveau le glycogène passe avant la stabilité de la glycémie.',cut_fast:'Avec ce volume, ce choix complique la récupération.',endurance_volume:'Le choix endurance a peu de sens avec peu de sport.',endurance_comp:'Le carb-loading, c’est pour une courte fenêtre avant un gros effort.'};
  function sumSportMinutes(day){ if(!day||typeof day!=='object') return 0; const sessions=Array.isArray(day.sportSessions)?day.sportSessions:[]; if(sessions.length){ return sessions.reduce((sum,s)=>sum+Math.max(0,toNum(s?.minutes)),0);} return Math.max(0,toNum(day?.sport?.minutes)); }
  function getWeeklySportMinutes(dateStr){ let days=[]; try{ days=Array.isArray(loadDays?.())?loadDays():[]; }catch(_){ days=[]; } const end=String(dateStr||getSelectedDateSafe()).slice(0,10); const start=isoAddDays(end,-6); return days.reduce((sum,day)=>{ const d=String(day?.date||'').slice(0,10); if(!d||d<start||d>end) return sum; return sum+sumSportMinutes(day); },0); }
  function getLoadLevel(hours){ const h=Math.max(0,Number(hours)||0); if(h<LOAD_LEVELS.L1.minHours) return 'L0'; if(h<LOAD_LEVELS.L2.minHours) return 'L1'; if(h<LOAD_LEVELS.L3.minHours) return 'L2'; if(h<LOAD_LEVELS.L4.minHours) return 'L3'; return 'L4'; }
  function getLoadIndex(level){ const m=String(level||'').match(/^L([0-4])$/); return m?Number(m[1]):0; }
  function levelFromIndex(index){ return `L${Math.max(0,Math.min(4,Math.round(Number(index)||0)))}`; }
  function getWeeklyEnergyLoad(dateStr){
    let days=[];
    try{ days=Array.isArray(loadDays?.())?loadDays():[]; }catch(_){ days=[]; }
    const end=String(dateStr||getSelectedDateSafe()).slice(0,10);
    const start=isoAddDays(end,-6);
    const byDate=new Map();
    days.forEach((day)=>{
      const d=String(day?.date||'').slice(0,10);
      if(d>=start&&d<=end) byDate.set(d,day);
    });
    let validDays=0;
    let totalSpend=0;
    let totalBmr=0;
    for(let offset=0;offset<7;offset+=1){
      const day=byDate.get(isoAddDays(start,offset));
      if(!DayDomain.facts(day).spend) continue;
      const spend=Math.max(0,toNum(day?.montreAdjusted ?? day?.montreRaw));
      const bmr=Math.max(0,toNum(day?.bmr));
      if(!(spend>0&&bmr>0)) continue;
      validDays+=1;
      totalSpend+=spend;
      totalBmr+=bmr;
    }
    const complete=window.__SCAStateNavigation.computeEnergyLoadComplete({
      energyValidDays:validDays,
      energyRequiredDays:7
    });
    if(!complete){
      return {id:null,level:null,index:null,label:'D— · il manque des jours',spend:null,bmr:null,pal:null,validDays,requiredDays:7,complete:false,startDate:start,endDate:end,text:`D— · ${validDays}/7 jours`};
    }
    const spend=totalSpend/7;
    const bmr=totalBmr/7;
    const pal=totalSpend/totalBmr;
    let id='D4';
    if(pal<ENERGY_LOAD_LEVELS.D0.maxPal) id='D0';
    else if(pal<ENERGY_LOAD_LEVELS.D1.maxPal) id='D1';
    else if(pal<ENERGY_LOAD_LEVELS.D2.maxPal) id='D2';
    else if(pal<ENERGY_LOAD_LEVELS.D3.maxPal) id='D3';
    const def=ENERGY_LOAD_LEVELS[id];
    return {id,level:def.level,index:getLoadIndex(def.level),label:def.label,spend,bmr,pal,validDays,requiredDays:7,complete:true,startDate:start,endDate:end,text:`${id} · ${Math.round(spend)} kcal/j en moyenne · PAL ${pal.toFixed(2)} · 7/7 j`};
  }
  function combineSportAndEnergyLoad(sportLevel,energyLoad){ const s=getLoadIndex(sportLevel); const hasEnergy=!!energyLoad?.complete; const d=hasEnergy?getLoadIndex(energyLoad.level):null; const finalIndex=hasEnergy?Math.max(s,d):s; let source='sport'; if(hasEnergy&&d>s) source='energy'; else if(hasEnergy&&d===s) source='equal'; return {level:levelFromIndex(finalIndex),source,sportIndex:s,energyIndex:d,finalIndex,boosted:false,rule:'max'}; }
  function getLoadSourceText(state){ if(state?.combined?.source==='equal') return `niveau commun (${state.sportLevel} / ${state.energyLoad?.id||'D?'})`; if(state?.combined?.source==='energy') return `c’est ce que tu brûles qui compte (${state.energyLoad?.id||'D?'})`; if(!state?.energyLoad?.complete) return `le sport compte (${state.sportLevel}) · D incomplet`; return `c’est le sport qui compte (${state.sportLevel})`; }
  function getLoadDetailText(state){ const parts=[]; if(state?.hoursText) parts.push(state.hoursText); if(state?.energyLoad) parts.push(state.energyLoad.text); return parts.join(' · '); }
  function getCurrentCompromiseId(){ return String($('compromiseSelect')?.value||''); }
  function getEntry(compromiseId,level){ return MATRIX?.[compromiseId]?.[level]||null; }
  function ensureAdvisorBox(){ let box=$('compromiseLoadAdvisor'); if(box) return box; const anchor=$('compromiseSummary'); if(!anchor||!anchor.parentNode) return null; box=document.createElement('div'); box.id='compromiseLoadAdvisor'; box.className='muted mt-025'; box.style.padding='.6rem .75rem'; box.style.border='1px solid rgba(255,255,255,.14)'; box.style.borderRadius='12px'; box.style.background='rgba(255,255,255,.04)'; box.style.lineHeight='1.4'; anchor.insertAdjacentElement('afterend',box); return box; }
  function decorateOptions(level,currentId){ const sel=$('compromiseSelect'); if(!sel) return; Array.from(sel.options||[]).forEach((opt)=>{ const value=String(opt.value||''); if(!value||!MATRIX[value]) return; const entry=getEntry(value,level); const original=opt.dataset.originalText||opt.textContent; opt.dataset.originalText=original; if(!entry){ opt.textContent=original; opt.disabled=false; opt.title=''; return; } const prefix=entry.status==='warn'?'⚠ ':(entry.status==='blocked'?'⛔ ':''); opt.textContent=prefix+original; opt.title=`${STATUS_LABELS[entry.status]||''} · ratio ${RATIO_LABELS[entry.ratio]||entry.ratio} · ${CARB_GOAL_LABELS[entry.carbGoalRecommended]||entry.carbGoalRecommended}`; opt.disabled=(entry.status==='blocked' && value!==currentId); }); }
  function updateQuickLoadButton(state){ const btn=$("settingsQuickLoadBtn"); const label=$("settingsQuickStatusLoad"); if(!btn||!label) return; const dText=state.energyLoad?.complete?state.energyLoad.id:`D— (${state.energyLoad?.validDays||0}/7)`; btn.setAttribute('data-ready',state.availability.loadAvailable?'ready':'missing'); label.innerHTML=`<em class="phase2HeroQuickNav__stateLine">${escapeHtml(`${state.sportLevel} · ${dText}`)}</em><em class="phase2HeroQuickNav__stateSub">Niveau ${escapeHtml(state.level)}</em>`; btn.title=`Sport ${state.sportLevel} · Dépense ${dText} · Niveau retenu ${state.level}`; }

  function updateOnboarding(state){
    const seed=$('loadSeedNudge');
    const pilotageSeed=$('pilotageSettingsLoadNudge');
    if(!seed&&!pilotageSeed) return;
    [seed,pilotageSeed].filter(Boolean).forEach((nudge)=>{
      nudge.setAttribute('data-onboarding-visible',state.availability.showLoadNudge?'1':'0');
      nudge.setAttribute('aria-label','Ouvrir Historique et le calendrier pour compléter les 7 derniers jours');
      nudge.setAttribute('title','Compléter les 7 derniers jours dans l’historique');
    });
  }

function getLoadPublicLabel(state){
    const raw=String(state?.levelLabel||state?.level||'Ce que ton corps encaisse');
    return raw.replace(/^L[0-4]\s*·\s*/,'').replace(/^./,(c)=>c.toUpperCase());
  }
  function getStatusPublicLabel(status){
    if(status==='blocked') return 'non prioritaire';
    if(status==='warn') return 'à surveiller';
    return 'cohérent';
  }
  function getAdvisorNote(compromiseId,entry){
    return BLOCK_NOTE[compromiseId] || (entry.status==='blocked' ? 'Ce choix reste possible, mais ce n’est pas le plus adapté en ce moment.' : entry.status==='warn' ? 'Possible, mais garde un œil.' : 'Cohérent avec tes 7 derniers jours.');
  }
  function buildExpertLoadDetails(state,entry){
    const rows=[
      ['L · sport sur 7 j', `${state.sportLevelLabel || state.sportLevel || '—'} · ${state.hoursText}`],
      ['D · ce que tu brûles sur 7 j', state.energyLoad?.text || 'D— · 0/7 jours'],
      ['Niveau retenu', state.levelLabel || state.level || '—'],
      ['Source', state.loadSourceText || '—'],
      ['Règle', state.energyLoad?.complete ? 'maximum de L et D' : 'L seul tant que D est incomplet']
    ];
    if(entry){
      rows.push(['Statut interne', entry.status || '—']);
      rows.push(['Ratio', RATIO_LABELS[entry.ratio] || entry.ratio || '—']);
      rows.push(['Glucides conseillés', CARB_GOAL_LABELS[entry.carbGoalRecommended] || entry.carbGoalRecommended || '—']);
    }
    return rows.map(([label,value])=>`<div><b>${escapeHtml(label)}</b> : ${escapeHtml(value)}</div>`).join('');
  }
  function updateAdvisor(state){
    const box=ensureAdvisorBox();
    if(!box) return;
    const loadPublic=escapeHtml(getLoadPublicLabel(state));
    const expertDetails=buildExpertLoadDetails(state,state.entry);
    if(!state.compromiseId||!state.entry){
      box.innerHTML=`<div class="uxAdvisorDecision"><b>Ce que ton corps encaisse</b><span>${loadPublic}</span></div><div class="muted mt-025">Choisis ce que tu vises pour voir si ton corps peut suivre.</div><details class="uxExpertDisclosure mt-025"><summary class="muted" style="cursor:pointer; user-select:none">Détail charge</summary><div class="muted mt-025">${expertDetails}</div></details>`;
      return;
    }
    const entry=state.entry;
    const note=getAdvisorNote(state.compromiseId,entry);
    const tone=entry.status==='blocked'?'⛔':(entry.status==='warn'?'⚠':'✓');
    const statusPublic=escapeHtml(getStatusPublicLabel(entry.status));
    const carbGoal=escapeHtml(CARB_GOAL_LABELS[entry.carbGoalRecommended]||entry.carbGoalRecommended||'—');
    /* v27.0.6 : en low-carb, c'est la cible low-carb qui s'applique, pas le repère de l'objectif : on le dit. */
    const lowCarbGoal=$('lowCarbEnabled')?.checked?window.__LegacyCompatUI?.LOW_CARB_GOALS?.[$('lowCarbLevel')?.value||'moderate']:null;
    const carbLine=lowCarbGoal?`Glucides : <b>${escapeHtml(lowCarbGoal.label)}</b>, à la place du repère ${carbGoal}.`:`Glucides conseillés : <b>${carbGoal}</b>.`;
    box.innerHTML=`<div class="uxAdvisorDecision"><b>${tone} Choix ${statusPublic}</b><span>${loadPublic}</span></div><div class="mt-025">${carbLine}</div><div class="muted mt-025">${escapeHtml(note)}</div><details class="uxExpertDisclosure mt-025"><summary class="muted" style="cursor:pointer; user-select:none">Détail expert</summary><div class="muted mt-025">${expertDetails}</div></details>`;
  }
  function ensureRatioModeNote(){ let note=$('ratioCPModeNote'); if(note) return note; const ratio=$('ratioCP'); if(!ratio||!ratio.parentNode) return null; note=document.createElement('div'); note.id='ratioCPModeNote'; note.className='muted mt-025'; note.style.marginTop='.25rem'; note.style.fontSize='.92em'; note.style.display='none'; ratio.insertAdjacentElement('afterend',note); return note; }
  function setRatioVisualState(mode){
    const ratio=$('ratioCP');
    const ratioExample=$('ratioCPExample');
    if(!ratio) return;
    const shell = ratio.closest('div');
    if(shell){
      shell.style.opacity = (mode==='off' || mode==='soft') ? '0.62' : '';
      shell.style.filter = (mode==='off' || mode==='soft') ? 'saturate(.7)' : '';
    }
    ratio.style.opacity = (mode==='off' || mode==='soft') ? '0.78' : '';
    ratio.style.cursor = (mode==='off') ? 'not-allowed' : '';
    if (ratioExample){
      ratioExample.style.display = (mode==='off' || mode==='soft') ? 'none' : '';
      ratioExample.setAttribute('aria-hidden', (mode==='off' || mode==='soft') ? 'true' : 'false');
    }
    const tapContent = document.querySelector('#settingsCalcPanel .phaseEllipsisTap__content, #settingsCalcPanel .phaseEllipsisTap__text');
    if (tapContent && tapContent.textContent && tapContent.textContent.includes('1.0 = autant') /* v24.2 : texte réécrit en v24.0 */){
      const tapTarget = tapContent.closest('.phaseEllipsisTapTarget');
      if (tapTarget){
        tapTarget.style.display = (mode==='off' || mode==='soft') ? 'none' : '';
        tapTarget.setAttribute('aria-hidden', (mode==='off' || mode==='soft') ? 'true' : 'false');
      }
    }
  }

  function reflectRatioModeInUi(entry){ const ratio=$('ratioCP'); const ratioText=$('ratioCPText'); const hint=$('carbGuardExplain'); const note=ensureRatioModeNote(); if(!ratio||!entry) return; ratio.dataset.trainingLoadRatioMode=entry.ratio; ratio.dataset.trainingLoadManaged='1'; if(ratioText) ratioText.dataset.trainingLoadRatioMode=entry.ratio; if(hint) hint.dataset.trainingLoadRatioMode=entry.ratio; setRatioVisualState(entry.ratio); if(entry.ratio==='off'){ ratio.disabled=true; ratio.readOnly=true; ratio.setAttribute('aria-disabled','true'); ratio.title='Sans effet pour ce choix'; if(note){ note.textContent='Sans effet pour ce choix.'; note.style.display=''; } return; } ratio.readOnly=false; ratio.removeAttribute('aria-disabled'); ratio.title=''; if(note){ if(entry.ratio==='soft'){ note.textContent='Ratio adapté à la charge récente.'; note.style.display=''; } else { note.textContent=''; note.style.display='none'; } } if(entry.ratio==='soft'){ ratio.disabled=true; ratio.setAttribute('aria-disabled','true'); ratio.title='Assoupli vu ton volume'; return; } if(!$('lowCarbEnabled')?.checked){ const carbGuard=!!$('carbGuardEnabled')?.checked; const mode=String($('dietMode')?.value||'none'); const rawGoal=String($('carbGoal')?.value||'none'); const noObjective=(mode==='none' || rawGoal==='none'); ratio.disabled=!!(carbGuard && !noObjective); } }

  function buildState(){ const dateStr=getSelectedDateSafe(); const minutes=getWeeklySportMinutes(dateStr); const hours=minutes/60; const sportLevel=getLoadLevel(hours); const energyLoad=getWeeklyEnergyLoad(dateStr); const availability=window.__SCAStateNavigation.computeLoadAvailability({sportMinutes:minutes,energyValidDays:energyLoad.validDays,energyRequiredDays:energyLoad.requiredDays}); const combined=combineSportAndEnergyLoad(sportLevel,energyLoad); const level=combined.level; const compromiseId=getCurrentCompromiseId(); const entry=getEntry(compromiseId,level); const state={dateStr,minutes,hours,hoursText:`${hours.toFixed(1).replace(/\.0$/,'')} h sport / 7 j`,sportLevel,sportLevelLabel:LOAD_LEVELS[sportLevel]?.label||sportLevel,energyLoad,availability,combined,level,levelLabel:LOAD_LEVELS[level]?.label||level,compromiseId,entry}; state.loadSourceText=getLoadSourceText(state); state.loadDetailText=getLoadDetailText(state); return state; }
  function sync(){ const state=buildState(); decorateOptions(state.level,state.compromiseId); updateAdvisor(state); updateQuickLoadButton(state); updateOnboarding(state); reflectRatioModeInUi(state.entry); window.__TrainingLoadMatrix.__state=state; return state; }
  /* v27.0.6 : bas de la fourchette de l'objectif glucidique (g/kg), quand les repères sont actifs. 0 sinon. */
  function getCarbGoalMinGPerKg(ctx={}){ if(!ctx.carbGuardEnabled||ctx.lowCarbEnabled) return 0; const ui=window.__LegacyCompatUI||{}; const key=typeof ui.normCarbGoalKey==='function'?ui.normCarbGoalKey(ctx.carbGoal):''; const range=ui.CARB_GOALS?.[key]?.range; return Array.isArray(range)?Math.max(0,toNum(range[0])):0; }
  function getRuntimeRatioPolicy(ctx={}){ const state=window.__TrainingLoadMatrix?.__state || sync(); const compromiseId=String(ctx.compromiseId||state.compromiseId||''); const entry=getEntry(compromiseId,state.level); const minCapGPerKg=getCarbGoalMinGPerKg(ctx); if(!entry) return {mode:'on',effectiveRatio:Math.max(0,toNum(ctx.ratioCP)),minCapGPerKg}; if(entry.ratio==='off') return {mode:'off',effectiveRatio:0}; if(entry.ratio==='soft'){ const current=Math.max(0,toNum(ctx.ratioCP)); return {mode:'soft',effectiveRatio:Math.max(current,2.2),minCapGPerKg}; } return {mode:'on',effectiveRatio:Math.max(0,toNum(ctx.ratioCP)),minCapGPerKg}; }
  function bind(){ const watchedIds=['profileSelect','compromiseSelect','dayDate','sportHh','sportMm','sportKcal','sportType','btnSportSave','calcSpendBtn','todaySpendEdit','montre','errPct','errMode','sex','age','height','weight','carbGoal','dietMode','ratioCP','lowCarbEnabled','lowCarbLevel','useMode']; watchedIds.forEach((id)=>{ const el=$(id); if(!el) return; const fn=()=>setTimeout(sync,0); el.addEventListener('change',fn); el.addEventListener('input',fn); el.addEventListener('click',fn); }); const sportList=$('sportSessionsList'); if(sportList && typeof MutationObserver!=='undefined'){ const mo=new MutationObserver(()=>setTimeout(sync,0)); mo.observe(sportList,{childList:true,subtree:true}); } document.addEventListener('click',(e)=>{ const btn=e.target?.closest?.('[data-sportdel], [data-date]'); if(btn) setTimeout(sync,0); }); window.addEventListener('storage',()=>setTimeout(sync,0)); setTimeout(sync,60); }
  window.__TrainingLoadMatrix={LOAD_LEVELS,ENERGY_LOAD_LEVELS,MATRIX,sync,buildState,getRuntimeRatioPolicy,getLoadLevel,getWeeklySportMinutes,getWeeklyEnergyLoad,combineSportAndEnergyLoad,__state:null};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bind); else bind();
})();
