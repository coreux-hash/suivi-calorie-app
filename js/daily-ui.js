/* The selected date belongs to the Journal and the archive. Today is always local. */
window.DailyUI=(()=>{
  const el=id=>document.getElementById(id);
  const mobile=()=>Viewport.matches('mobile');
  const fmt=d=>new Intl.DateTimeFormat('fr-BE',{day:'numeric',month:'short',year:'numeric'}).format(new Date(d+'T12:00:00'));
  const current=()=>el('dayDate')?.value||DayDomain.today();
  let binding='', previousDate='', previousProfile='', ready=false;
  /* v27.0.21 (lot 5 bis) : seule règle qui remplit la dépense du formulaire (#montre et #todaySpendEdit).
     La journée active garde sa dépense : confirmée, ou déjà notée si ce n'est pas aujourd'hui. Sinon, l'estimation par défaut
     du profil. Appelée par bindDay et juste après chaque chargement des réglages d'un profil (phase6-boundaries.js), qui
     remet #montre à la valeur par défaut. Rien n'est enregistré ici, aucun événement n'est émis. */
  function bindSpend(date=current()){
    const day=getDay(date), kept=DayDomain.facts(day).spend||date!==DayDomain.today();
    el('montre').value=(kept?day?.montreRaw:null)??el('watchDefault').value;
    el('todaySpendEdit').value=el('montre').value;
  }
  function bindDay(date){
    const profile=getActiveProfile();
    const key=JSON.stringify([profile,date]);
    if(binding===key)return;
    if(binding){
      for(const id of ['mealName','mealK','mealC','mealF','mealP','qKcal100','qWeight','qP100','qF100','qC100','diab_gValue','diab_gTime','diab_gNote','diab_dayActivity','diab_dayNoteFree','diab_dayStress','diab_daySleepH','diab_hba1c','diab_hba1cDate']){
        const field=el(id);
        if(field)field.value=field.defaultValue;
      }
      el('mealName')?.dispatchEvent(new Event('input',{bubbles:true}));
      window.resetSportEditorState?.();
      window.clearSportInputs?.();
      if(previousProfile===profile && previousDate!==DayDomain.today())window.loadProfileSettings?.();
    }
    previousProfile=profile;previousDate=date;binding=key;
    bindSpend(date);
    if(el('diabHistDate')) el('diabHistDate').value=date;
    window.__scaEnergyExplicitCommitDate='';
  }
  function enter(tab){
    if(!ready)return;
    if((tab==='today'||tab==='settings')&&current()!==DayDomain.today()){
      el('dayDate').value=DayDomain.today();
      el('histMonth').value=current().slice(0,7);
      el('dayDate').dispatchEvent(new Event('change',{bubbles:true}));
    }
  }
  function show(tab){
    if(!ready)return;
    if(mobile())window.__MobileDailySurface?.setView(tab,{runLegacy:false,scroll:false});
    refresh();
  }
  function refresh(){
    if(!ready)return;
    const date=current(), day=getDay(date)||{}, facts=DayDomain.facts(day);
    const profile=el('profileSelect')?.selectedOptions?.[0]?.textContent || getActiveProfile();
    const tab=document.body.dataset.tab;
    el('activeDate').textContent=fmt(date);
    el('activePerson').textContent=profile;el('activePerson').title=profile;
    el('activeContext').classList.toggle('archive',date!==DayDomain.today());
    el('editArchive').textContent='Modifier le '+fmt(date)+' dans le Journal';
    el('btnClearMeals').textContent='Vider les repas du '+fmt(date);
    if(document.activeElement!==el('todaySpendEdit'))el('todaySpendEdit').value=el('montre').value;
    const v=window.dayBalance;
    if(!v||v.date!==date)return;
    const rnd=Math.round;
    const spend=rnd(v.montreAdjusted)+' kcal · '+(facts.spend?'confirmée':'estimée');
    document.querySelectorAll('[data-spend]').forEach(x=>{x.textContent=spend;x.dataset.confirmed=String(facts.spend)});
    /* v26.3 : deux niveaux de lecture. Premier niveau (#dayOverview) : consommé, statut de la dépense,
       reste par macro. Second niveau (#daySecondary, volet fermé par défaut) : sport et sommeil.
       Mêmes valeurs qu'avant (window.dayBalance, DayDomain.facts) ; seule la répartition change. */
    const eaten=rnd(v.eatenK)+' kcal', mealCount=day.meals?.length||0;
    const tile=([key,label,n,confirmed,note])=>'<div data-metric="'+key+'"'+(confirmed==null?'':' data-confirmed="'+confirmed+'"')+'><small>'+label+'</small><b>'+escapeHtml(String(n))+'</b>'+(note?'<small>'+note+'</small>':'')+'</div>';
    el('dayOverview').innerHTML=[['k','Consommé'+(mealCount?' · '+mealCount+' repas':''),eaten],['k','Dépense',spend,facts.spend],['p','Protéines',rnd(v.remP)+' g',null,'reste'],['c','Glucides',rnd(v.remC)+' g',null,'reste'],['f','Lipides',rnd(v.remF)+' g',null,'reste']].map(tile).join('');
    el('daySecondary').innerHTML=[['sport','Sport',facts.sport?(day.sport?.minutes?day.sport.minutes+' min':'Séance notée'):'Non renseigné'],['sleep','Sommeil',facts.sleep?(day.sleep.hours?day.sleep.hours+' h':'Noté'):'Non renseigné']].map(tile).join('');
    document.querySelectorAll('[data-eaten]').forEach(x=>{x.textContent=eaten});
    el('todaySpendLink').hidden=facts.spend;
    for(const id of ['desktopConfirm','mobileDailySpendConfirm']) if(el(id))el(id).textContent=facts.spend?'Dépense confirmée ✓':'Confirmer la dépense';
    if(el('diabQuickDetails'))el('diabQuickDetails').hidden=!el('diabEnabled').checked;
  }
  function write(action){
    setActiveTab('journalEntry');
    const small=mobile();
    if(small){
      if(action==='sleep'){el('mobileDailyMore').open=true;}
      else window.__MobileDailySurface.setAction(action);
    }
    const selector={meals:'#journalMealsSlot',spend:small?'#mobileDailySpendCard':'#journalSpend',activity:'#journalActivitySlot',sleep:'#journalSleepSlot'}[action];
    requestAnimationFrame(()=>document.querySelector(selector)?.scrollIntoView({block:'start'}));
  }
  function start(){
    ready=true;
    const ctx=el('activeContext');
    document.querySelector('.appbar__inner').insertBefore(ctx,el('btnHeaderOpenPilotageGuide'));
    el('desktopConfirm').onclick=()=>el('todaySpendEdit').dispatchEvent(new Event('change',{bubbles:true}));
    el('watchDefault').onchange=()=>{
      if(!el('watchDefault').checkValidity()||!(+el('watchDefault').value>0)){
        el('watchDefault').value=phase6GetActiveSettingsPayload().montre||2600;
        return;
      }
      if(!DayDomain.facts(getDay(current())).spend)el('montre').value=el('watchDefault').value;
      saveProfileSettings();compute(false);
    };
    document.addEventListener('click',event=>{
      const btn=event.target.closest('[data-write]');
      if(btn)write(btn.dataset.write);
      if(event.target.closest('.tabBtn, .menuItem'))window.scrollTo(0,0);
    });
    document.addEventListener('change',()=>setTimeout(refresh,50));
    // A profile selected in another tab must not receive the current form.
    window.addEventListener('storage',e=>{
      if(e.key===AppStorage.keys.activeProfile&&getActiveProfile()!==previousProfile)location.reload();
    });
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden && document.body.dataset.tab==='today')enter('today');
    });
    const tools=document.createElement('div');
    tools.className='dataTools';
    for(const [label,id] of [['Sauvegarde et synchronisation','btnMenuOpenCloudModal'],['Aide et lexique','btnMenuOpenHelpModal'],['Conditions','btnMenuOpenTermsGate']]){
      const button=document.createElement('button');
      button.type='button';button.textContent=label;
      button.addEventListener('click',()=>el(id).click());
      tools.append(button);
    }
    function place(){
      (mobile()?el('mobileDailySettings'):document.querySelector('[data-tabsection=settings]')).append(tools);
      const host=mobile()?el('mobileReading'):el('todayMainSlot');
      for(const id of ['diabQuickDetails','calFlowCard']){
        const node=el(id);if(node)host.append(node);
      }
      refresh();
    }
    function checkMidnight(){
      const now=new Date();
      const next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
      setTimeout(()=>{
        if(document.body.dataset.tab==='today')enter('today');
        checkMidnight();
      },next-now+500);
    }
    checkMidnight();
    Viewport.list('mobile').addEventListener('change',place);
    place();
    setTimeout(place,400);
  }
  document.addEventListener('DOMContentLoaded',()=>setTimeout(start,180));
  return {enter,bindDay,bindSpend,show,refresh,fmt};
})();
