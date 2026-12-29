/* Business rules shared by calendar, journal, weekly statistics and transfers. */
(function(root){
  'use strict';
  function today(now=new Date()){
    return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  }
  function facts(value){
    const d=value||{}, s=d.sleep||{}, meta=d.diabMeta||{};
    const sport=!!(d.sportSessions?.length || d.sport?.minutes>0 || d.sport?.kcal>0);
    const spend=d.energyExplicit===true && (d.montreRaw>0 || d.montreAdjusted>0);
    const meals=!!(d.meals?.length || (!Array.isArray(d.meals)&&Object.values(d.eaten||{}).some(x=>x>0)));
    const sleep=!!(s.minutes>0||s.hours>0||s.score>0||s.bed||s.wake);
    const body=[d.morningWeight,d.fatPct,d.musclePct,d.boneKg].some(x=>x>0);
    const glucose=!!(d.diabGlucose?.length||d.diabMeals?.length||d.hba1c>0||Object.entries(meta).some(([k,x])=>k!=='updatedAt'&&x&&x!=='0'));
    return {sport,spend,meals,sleep,body,glucose,recorded:sport||spend||meals||sleep||body||glucose};
  }
  /* v27.0.19 (P1-2) : la marge est bornée à 0–50 %. Au-delà de 100 %, « retirer la marge » donnait une dépense négative.
     Même borne pour le champ #errPct, pour normalize() et ici. */
  const ERR_PCT_MAX=50;
  function clampErrPct(value){
    const n=Number(value);
    return Number.isFinite(n)?Math.min(ERR_PCT_MAX,Math.max(0,n)):0;
  }
  function energy(raw,mode,error,pct){
    error=clampErrPct(error);
    const factor=mode==='conservative' ? 1-error/100 : mode==='optimistic' ? 1+error/100 : 1;
    const montreAdjusted=raw*factor;
    return {montreAdjusted,targetKcal:montreAdjusted*(pct/100)};
  }
  /* v27.0.20 (P1-1) : cibles enregistrées d'une journée, à garder telles quelles quand la journée n'est plus celle d'aujourd'hui.
     Rendues seulement si les quatre sont là et lisibles (cible kcal positive) ; sinon null : rien n'est déduit ni complété. */
  function keptTargets(day){
    const d=day||{}, num=k=>typeof d[k]==='number'&&Number.isFinite(d[k]);
    if(!['targetKcal','targetP','targetC','targetF'].every(num))return null;
    if(!(d.targetKcal>0)||d.targetP<0||d.targetC<0||d.targetF<0)return null;
    const out={targetKcal:d.targetKcal,targetP:d.targetP,targetC:d.targetC,targetF:d.targetF};
    if(num('targetCraw'))out.targetCraw=d.targetCraw;
    if(num('bmr')&&d.bmr>0)out.bmr=d.bmr;
    return out;
  }
  function totals(meals){
    const sum={k:0,p:0,c:0,f:0};
    for(const meal of meals) for(const key of Object.keys(sum)) sum[key]+=Math.max(0,Number(meal[key])||0);
    return sum;
  }
  function withTotals(day){
    if(!Array.isArray(day.meals))return day;
    const eaten=totals(day.meals), remaining={};
    for(const [k,target] of Object.entries({k:'targetKcal',p:'targetP',c:'targetC',f:'targetF'})){
      if(Number.isFinite(day[target])) remaining[k]=day[target]-eaten[k];
    }
    return {...day,eaten,remaining};
  }
  /* v27.0.17 (P0-2) : la copie récente reste la base. Une rubrique qu'elle ne porte pas du tout est reprise de l'ancienne ;
     une rubrique présente mais vide ({}, [], agrégat à zéro) est une suppression, respectée. Rien n'est fusionné à l'intérieur
     d'une rubrique : si les deux copies la portent, la récente gagne.
     Mesures du corps : `null` est écrit aussi bien par un effacement que par un simple enregistrement de la journée ;
     il est traité comme « non saisi », champ par champ.
     Dépense et cibles : écrites ensemble par le calcul, reprises ensemble quand la copie récente n'a pas de dépense confirmée
     et que l'ancienne en a une, ou quand la copie récente n'a aucun de ces champs. */
  const SECTIONS=[['sport','sportSessions'],['sleep'],['diabGlucose'],['diabMeals'],['diabMeta'],['diabSettings']];
  const BODY=['morningWeight','fatPct','musclePct','boneKg'];
  const COMPUTED=['watchBrand','montreRaw','montreAdjusted','energyExplicit','errPct','errMode','dietMode','goalPct','protPerKg','fatPerKgEff',
    'targetKcal','targetP','targetC','targetF','targetCraw','carbGoal','carbCapGPerKg','ratioCP','bmr'];
  function inherit(result,newer,older){
    const has=(d,k)=>d[k]!=null;
    for(const keys of SECTIONS){
      if(keys.some(k=>has(newer,k)))continue;
      for(const k of keys)if(has(older,k))result[k]=older[k];
    }
    for(const k of BODY)if(!has(newer,k)&&older[k]>0)result[k]=older[k];
    if(!facts(newer).spend&&(facts(older).spend||!COMPUTED.some(k=>has(newer,k)))){
      for(const k of COMPUTED)if(has(older,k))result[k]=older[k];
    }
  }
  // Old snapshots have no deletion log. The newest explicit list is authoritative.
  // Two tracked lists can merge disjoint additions and honour explicit deletions.
  function reconcile(a,b){
    const [newer,older]=String(b.updatedAt||'')>String(a.updatedAt||'')?[b,a]:[a,b];
    const tracked=Array.isArray(newer.removedMealIds)&&Array.isArray(older.removedMealIds);
    const removed=new Set([...(newer.removedMealIds||[]),...(older.removedMealIds||[])]);
    const result={...newer};
    inherit(result,newer,older);
    if(!Array.isArray(newer.meals)&&!newer.eaten&&Array.isArray(older.meals))result.meals=older.meals;
    else if(!Array.isArray(newer.meals)&&!newer.eaten&&older.eaten)result.eaten=older.eaten; // v27.0.17 : ancien format, total sans liste
    if(Array.isArray(result.meals)){
      const rows=tracked?[...(older.meals||[]),...result.meals]:result.meals;
      const map=new Map(), seen=new Map();
      for(const [i,row] of rows.entries()){
        if(!row||removed.has(row.id))continue;
        if(tracked&&i===(older.meals||[]).length)seen.clear();
        const signature=JSON.stringify([row.name,row.createdAt,row.k,row.p,row.c,row.f]);
        const n=(seen.get(signature)||0)+1;seen.set(signature,n);
        map.set(row.id||('legacy:'+signature+':'+n),row);
      }
      result.meals=[...map.values()].sort((x,y)=>String(x.createdAt||'').localeCompare(String(y.createdAt||''))||String(x.id||'').localeCompare(String(y.id||'')));
      if(tracked||removed.size) result.removedMealIds=[...removed];
    }
    return withTotals(result);
  }
  /* v27.0.2 : sept dates civiles se terminant à `end` (et non les sept dernières saisies).
     Clés AAAA-MM-JJ calculées en UTC : pas d'effet du changement d'heure. */
  function windowDays(end,days,size=7,offset=0){
    const t=Date.parse(end+'T00:00:00Z');
    if(!Number.isFinite(t))return [];
    const key=i=>new Date(t-i*86400000).toISOString().slice(0,10);
    const byDate=new Map((days||[]).filter(d=>d?.date).map(d=>[d.date,d]));
    return Array.from({length:size},(_,i)=>byDate.get(key(offset+size-1-i))).filter(Boolean);
  }
  /* Une ligne à 0 kcal qui porte des macros est incohérente ; une ligne entièrement à zéro (café, eau) est valide. */
  function mealNeedsCheck(m){
    const n=k=>Number(m?.[k])||0;
    return !(n('k')>0) && (n('p')>0||n('c')>0||n('f')>0);
  }
  function eatenKcal(day){
    if(Array.isArray(day?.meals))return totals(day.meals).k;
    return Math.max(0,Number(day?.eaten?.k)||0);
  }
  const TREND_MIN_PAIRED=5, TREND_MIN_WEIGHTS=4, TREND_MIN_PREVIOUS_WEIGHTS=3;
  /* Tendance 7 jours. Dépense : jours confirmés seulement (même règle que la charge D).
     Écart : moyenne des écarts jour par jour, sur les seuls jours qui ont dépense confirmée et calories.
     Projection : négative quand on perd, comme la variation de poids observée. */
  function trend(end,days){
    const rows=windowDays(end,days), previous=windowDays(end,days,7,7);
    const weights=list=>list.map(d=>Number(d.morningWeight)).filter(x=>x>0);
    const mean=list=>list.length?list.reduce((a,b)=>a+b,0)/list.length:null;
    const a=weights(rows), b=weights(previous), avg7=mean(a);
    const realWkKg=a.length>=TREND_MIN_WEIGHTS&&b.length>=TREND_MIN_PREVIOUS_WEIGHTS?avg7-mean(b):null;
    const spend=[],eat=[],paired=[];
    for(const d of rows){
      const adjusted=Number(d.montreAdjusted??d.montreRaw)||0, k=eatenKcal(d);
      const confirmed=facts(d).spend&&adjusted>0;
      if(confirmed)spend.push(adjusted);
      if(k>0)eat.push(k);
      if(confirmed&&k>0)paired.push(adjusted-k);
    }
    const defAvg=mean(paired);
    const projWkKg=paired.length>=TREND_MIN_PAIRED?(-defAvg*7)/7700:null;
    return {n:rows.length,avg7,wkVar:realWkKg==null?null:realWkKg/mean(b)*100,
      spendAvg:mean(spend),eatAvg:mean(eat),defAvg,projWkKg,theoWkKg:projWkKg,realWkKg,
      quality:{days:rows.length,spendDays:spend.length,eatDays:eat.length,weightDays:a.length,previousWeightDays:b.length,paired:paired.length,minPaired:TREND_MIN_PAIRED}};
  }
  const api=Object.freeze({today,facts,ERR_PCT_MAX,clampErrPct,energy,keptTargets,totals,withTotals,reconcile,windowDays,mealNeedsCheck,trend});
  root.DayDomain=api;
  if(typeof module==='object')module.exports=api;
})(globalThis);
