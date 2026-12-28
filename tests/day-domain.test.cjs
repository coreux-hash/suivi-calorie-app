const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../js/day-domain.js');
const meal={id:'a',k:500,p:30,c:50,f:15};
const older={date:'2026-12-01',updatedAt:'2026-12-01',meals:[meal]};
const latest={...older,updatedAt:'2026-12-02',meals:[],targetKcal:2210};
test('Jour civil belge, hiver, été et fin de mois',()=>{
 const tz=process.env.TZ;
 try{
  process.env.TZ='Europe/Brussels';
  for(const [stamp,day] of [['2026-12-23T23:30Z','2026-12-24'],['2026-06-30T22:30Z','2026-07-01'],['2026-06-30T21:59Z','2026-06-30'],['2026-12-31T23:30Z','2027-01-01']])assert.equal(D.today(new Date(stamp)),day);
 }finally{if(tz)process.env.TZ=tz;else delete process.env.TZ}
});
test('Montre, repas et activité restent indépendants',()=>{
 const d={montreAdjusted:2600,meals:[meal]};
 assert.equal(D.facts(d).sport,false);assert.equal(D.facts(d).spend,false);
 assert.equal(D.facts({...d,energyExplicit:true}).sport,false);
 assert.equal(D.facts({sportSessions:[{minutes:45}]}).sport,true);
 assert.equal(D.facts({sport:{minutes:30}}).sport,true);
});
test('Présence de données sans repas',()=>{
 for(const item of [{morningWeight:80},{fatPct:15},{sleep:{minutes:410}},{energyExplicit:true,montreRaw:1800},{diabGlucose:[{mgdl:100}]}])assert.ok(D.facts(item).recorded);
 for(const item of [{},{montreRaw:2500},{energyExplicit:false,montreRaw:2500},{diabSettings:{unit:'mgdl'}}])assert.equal(D.facts(item).recorded,false);
});
test('Cible corrigée et solde recalculé',()=>{
 assert.equal(D.energy(2600,'conservative',0,85).targetKcal,2210);
 assert.equal(D.energy(3000,'conservative',10,80).targetKcal,2160);
 assert.ok(Math.abs(D.energy(3000,'optimistic',10,80).targetKcal-2640)<1e-9);
 assert.equal(D.withTotals({...older,targetKcal:2210}).remaining.k,1710);
});
test('Ancienne sauvegarde, suppression et égalité',()=>{
 for(const [x,y] of [[older,latest],[latest,older],[latest,{...older,updatedAt:latest.updatedAt}]]){
  const merged=D.reconcile(x,y);assert.deepEqual(merged.meals,[]);assert.equal(merged.eaten.k,0);assert.equal(merged.remaining.k,2210);
 }
});
test('Ajouts concurrents, suppression et réimportation',()=>{
 const a={...older,removedMealIds:[],meals:[meal,{id:'b',k:220}]};
 const b={...latest,removedMealIds:['a'],meals:[{id:'c',k:100}]};
 const out=D.reconcile(a,b);assert.equal(out.eaten.k,320);assert.equal(out.remaining.k,1890);
 assert.deepEqual(D.reconcile(out,b),out);
 assert.deepEqual(D.reconcile(out,a),out);
});
test('Repas sans identifiant et doublons légitimes conservés',()=>{
 const d={...latest,meals:[{k:160},{k:160}]};
 assert.equal(D.reconcile(d,older).eaten.k,320);
});
/* v27.0.17 (P0-2) : rubriques absentes de la copie récente reprises de l'ancienne. */
const day='2027-01-11';
const mealA={id:'a1',name:'Midi',k:450,p:30,c:40,f:15,createdAt:'2027-01-11T12:00:00.000Z'};
const mealB={id:'b1',name:'Soir',k:300,p:20,c:30,f:10,createdAt:'2027-01-11T19:00:00.000Z'};
const session={id:'s1',type:'Course',minutes:40,kcal:400,createdAt:'2027-01-11T08:00:00.000Z'};
const sportOf=list=>({minutes:list.reduce((s,x)=>s+x.minutes,0),kcal:list.reduce((s,x)=>s+x.kcal,0),type:list.length===1?list[0].type:list.length?'Multi':''});
const sleep420={minutes:420,hours:0,score:0,bed:'',wake:''};
const copyA={date:day,updatedAt:'2027-01-11T13:00:00.000Z',sportSessions:[session],sport:sportOf([session]),meals:[mealA],removedMealIds:[]};
const copyB={date:day,updatedAt:'2027-01-11T20:00:00.000Z',sleep:sleep420,meals:[mealB],removedMealIds:[]};
const both=(x,y,check)=>{for(const out of [D.reconcile(x,y),D.reconcile(y,x)])check(out)};
test('P0-2 · séance, sommeil et deux repas conservés, dans les deux sens',()=>{
 both(copyA,copyB,out=>{
  assert.deepEqual(out.sportSessions,[session]);assert.deepEqual(out.sport,{minutes:40,kcal:400,type:'Course'});
  assert.deepEqual(out.sleep,sleep420);assert.deepEqual(out.meals.map(m=>m.id),['a1','b1']);assert.equal(out.eaten.k,750);
  assert.equal(out.updatedAt,copyB.updatedAt);assert.ok(D.facts(out).sport&&D.facts(out).sleep&&D.facts(out).meals);
  assert.deepEqual(D.reconcile(out,copyA),out);assert.deepEqual(D.reconcile(out,copyB),out);assert.deepEqual(D.reconcile(copyA,out),out);assert.deepEqual(D.reconcile(copyB,out),out);
 });
 const before=JSON.stringify([copyA,copyB]);D.reconcile(copyA,copyB);assert.equal(JSON.stringify([copyA,copyB]),before,'les copies d\'entrée ne sont pas modifiées');
});
test('P0-2 · une suppression dans la copie récente reste une suppression',()=>{
 const full={...copyA,sleep:sleep420,diabGlucose:[{id:'g1',mgdl:110}],diabMeta:{note:'ok'},diabMeals:[{id:'d1',carb:30}],diabSettings:{glucoseUnit:'mmol'}};
 const noSession={...copyB,sportSessions:[],sport:sportOf([])};            // deleteSportSession : liste vide, agrégat à zéro
 both(full,noSession,out=>{assert.deepEqual(out.sportSessions,[]);assert.deepEqual(out.sport,{minutes:0,kcal:0,type:''});assert.equal(D.facts(out).sport,false)});
 const noSleep={...copyB,sleep:{}};                                         // deleteSleepForDay : objet vide
 both(full,noSleep,out=>{assert.deepEqual(out.sleep,{});assert.equal(D.facts(out).sleep,false);assert.deepEqual(out.sportSessions,[session])});
 const noGlucose={...copyB,diabGlucose:[],diabMeta:{},diabMeals:[],diabSettings:{}};  // suppression diabète depuis la 27.0.17
 both(full,noGlucose,out=>{assert.deepEqual([out.diabGlucose,out.diabMeta,out.diabMeals,out.diabSettings],[[],{},[],{}]);assert.equal(D.facts(out).glucose,false)});
 const oneLeft={...copyB,diabGlucose:[]};                                   // dernière mesure retirée : la liste vide gagne, les notes absentes reviennent
 both(full,oneLeft,out=>{assert.deepEqual(out.diabGlucose,[]);assert.deepEqual(out.diabMeta,{note:'ok'})});
});
test('P0-2 · même rubrique des deux côtés : la récente gagne, sans mélange',()=>{
 const other={id:'s2',type:'Vélo',minutes:90,kcal:700,createdAt:'2027-01-11T17:00:00.000Z'};
 const a={...copyA,sleep:{minutes:300,hours:0,score:55,bed:'01:00',wake:'06:00'},morningWeight:81,diabGlucose:[{id:'g1',mgdl:110}],energyExplicit:true,montreRaw:3000,montreAdjusted:3000,targetKcal:2550};
 const b={...copyB,sportSessions:[other],sport:sportOf([other]),morningWeight:80.2,diabGlucose:[{id:'g2',mgdl:95}],energyExplicit:true,montreRaw:2700,montreAdjusted:2700,targetKcal:2295};
 both(a,b,out=>{
  assert.deepEqual(out.sportSessions,[other]);assert.equal(out.sport.minutes,90);assert.deepEqual(out.sleep,sleep420);
  assert.equal(out.morningWeight,80.2);assert.deepEqual(out.diabGlucose,[{id:'g2',mgdl:95}]);
  assert.equal(out.montreRaw,2700);assert.equal(out.targetKcal,2295);assert.equal(out.remaining.k,2295-750);
 });
 const legacySport={...copyB,sport:{minutes:25,kcal:200,type:'Marche'}};   // ancien format sans liste de séances : rubrique présente, pas complétée
 both(copyA,legacySport,out=>{assert.deepEqual(out.sport,{minutes:25,kcal:200,type:'Marche'});assert.equal('sportSessions' in out,false)});
});
test('P0-2 · poids et mesures du corps, champ par champ',()=>{
 const a={...copyA,morningWeight:80.4,fatPct:18};
 both(a,copyB,out=>{assert.equal(out.morningWeight,80.4);assert.equal(out.fatPct,18);assert.equal('musclePct' in out,false)});
 const computed={...copyB,morningWeight:null,fatPct:null,musclePct:44,boneKg:null}; // null : écrit par tout enregistrement de la journée
 both(a,computed,out=>{assert.equal(out.morningWeight,80.4);assert.equal(out.fatPct,18);assert.equal(out.musclePct,44);assert.equal(out.boneKg,null)});
 both({...copyA,morningWeight:null},copyB,out=>assert.equal(D.facts(out).body,false));
});
test('P0-2 · dépense confirmée dans l\'ancienne copie',()=>{
 const block={watchBrand:'polar',montreRaw:3100,montreAdjusted:2480,energyExplicit:true,errPct:20,errMode:'conservative',dietMode:'cut_standard',goalPct:85,protPerKg:2,fatPerKgEff:0.9,targetKcal:2108,targetP:160,targetC:230,targetF:72,targetCraw:230,carbGoal:'sport',carbCapGPerKg:4,ratioCP:2.2,bmr:1750};
 const a={...copyA,...block};
 both(a,copyB,out=>{                                                         // copie récente sans aucun champ de calcul
  for(const [k,v] of Object.entries(block))assert.equal(out[k],v,k);
  assert.ok(D.facts(out).spend);assert.equal(out.remaining.k,2108-750);assert.equal(out.remaining.p,160-50);
 });
 const estimated={...copyB,watchBrand:'none',montreRaw:2600,montreAdjusted:2600,energyExplicit:false,errPct:0,errMode:'subtract',goalPct:85,targetKcal:2210,targetP:150,targetC:250,targetF:68,bmr:1760};
 both(a,estimated,out=>{                                                     // copie récente avec une dépense seulement estimée
  for(const [k,v] of Object.entries(block))assert.equal(out[k],v,k);
  assert.equal(out.remaining.k,2108-750);assert.deepEqual(out.sleep,sleep420);
 });
 both({...copyA,...estimated,updatedAt:copyA.updatedAt},{...copyB,...block},out=>{assert.equal(out.montreRaw,3100);assert.equal(out.targetKcal,2108)}); // confirmée du côté récent : rien ne change
 const olderEstimate={...copyA,...estimated,updatedAt:copyA.updatedAt,montreRaw:2400,montreAdjusted:2400,targetKcal:2040};
 both(olderEstimate,estimated,out=>{assert.equal(out.montreRaw,2600);assert.equal(out.targetKcal,2210);assert.equal(D.facts(out).spend,false)}); // deux estimations : la récente gagne
 both({date:day,updatedAt:copyA.updatedAt,montreRaw:2500},copyB,out=>assert.equal(D.facts(out).spend,false)); // une valeur par défaut ne devient pas une dépense confirmée
});
test('P0-2 · repas : mécanisme existant inchangé',()=>{
 const a={...copyA,meals:[mealA,{id:'a2',name:'Goûter',k:150,p:5,c:20,f:5,createdAt:'2027-01-11T16:00:00.000Z'}]};
 const b={...copyB,removedMealIds:['a1']};
 both(a,b,out=>{assert.deepEqual(out.meals.map(m=>m.id),['a2','b1']);assert.deepEqual(out.removedMealIds,['a1']);assert.equal(out.eaten.k,450);
  assert.deepEqual(D.reconcile(D.reconcile(out,a),b),out)});                 // double import
 both({...copyA,removedMealIds:undefined},{...copyB,removedMealIds:undefined,meals:[]},out=>{assert.deepEqual(out.meals,[]);assert.deepEqual(out.sportSessions,[session])}); // liste sans suivi : la récente fait foi
 both({date:day,updatedAt:copyA.updatedAt,eaten:{k:1800,p:120,c:200,f:60}},{date:day,updatedAt:copyB.updatedAt,sleep:sleep420},out=>{assert.equal(out.eaten.k,1800);assert.ok(D.facts(out).meals)}); // ancien format : total sans liste
});
test('P0-2 · anciennes sauvegardes sans date de modification',()=>{
 const local={date:day,sleep:sleep420,meals:[mealB]}, incoming={date:day,sportSessions:[session],sport:sportOf([session]),morningWeight:80,meals:[mealA]};
 const out=D.reconcile(local,incoming);                                       // à égalité, la première copie (locale) reste la base
 assert.deepEqual(out.meals,[mealB]);assert.deepEqual(out.sleep,sleep420);assert.deepEqual(out.sportSessions,[session]);assert.equal(out.morningWeight,80);
 const dated=D.reconcile(local,{...incoming,updatedAt:copyB.updatedAt});      // une copie datée est plus récente qu'une copie sans date
 assert.deepEqual(dated.meals,[mealA]);assert.deepEqual(dated.sleep,sleep420);assert.deepEqual(dated.sportSessions,[session]);
 const sportOnly={date:day,sport:{minutes:50,kcal:0}};                        // très ancien format : agrégat seul
 assert.deepEqual(D.reconcile(local,sportOnly).sport,{minutes:50,kcal:0});
});
test('P0-2 · présence de sport et de dépense sur sept jours après fusion',()=>{
 const date=i=>'2027-01-'+String(5+i).padStart(2,'0');
 const phone=[],pc=[];
 for(let i=0;i<7;i++){
  phone.push({date:date(i),updatedAt:date(i)+'T09:00:00.000Z',sportSessions:[{...session,id:'p'+i}],sport:sportOf([session]),montreRaw:3000,montreAdjusted:3000,energyExplicit:true,bmr:1750});
  pc.push({date:date(i),updatedAt:date(i)+'T21:00:00.000Z',sleep:sleep420,meals:[{...mealB,id:'m'+i}],removedMealIds:[],montreRaw:2600,montreAdjusted:2600,energyExplicit:false,bmr:1760});
 }
 const merged=pc.map((d,i)=>D.reconcile(d,phone[i])), window7=D.windowDays(date(6),merged);
 assert.equal(window7.length,7);assert.equal(window7.reduce((s,d)=>s+d.sportSessions.reduce((t,x)=>t+x.minutes,0),0),280);
 assert.equal(window7.filter(d=>D.facts(d).spend&&d.montreAdjusted>0&&d.bmr>0).length,7);
 const six=pc.map((d,i)=>D.reconcile(d,i===3?{date:d.date,updatedAt:phone[i].updatedAt}:phone[i]));
 assert.equal(D.windowDays(date(6),six).filter(d=>D.facts(d).spend).length,6);assert.equal(six[3].montreRaw,2600);
 assert.equal(D.trend(date(6),merged).quality.spendDays,7);assert.equal(D.trend(date(6),merged).spendAvg,3000);
});
