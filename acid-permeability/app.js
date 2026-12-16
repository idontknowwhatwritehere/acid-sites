const originalCarrier='i‑BuBn';
const carriers=['Hex','Bu','i‑Bu'].flatMap(prefix=>['Me','Et','Bn'].map(suffix=>prefix+suffix));
const key='hexbn-experiment-v1';
const base={vd:80,vr:30,cd:0.01,cr:0,area:10.57309};
const fields=[['vd','Объём донора, мл'],['vr','Объём приёмника, мл'],['cd','C донора при t = 0, М'],['cr','C приёмника при t = 0, М'],['area','Площадь мембраны, см²']];
const el=id=>document.getElementById(id);
const fmt=(x,d=5)=>Number.isFinite(x)?new Intl.NumberFormat('ru',{maximumSignificantDigits:d}).format(x):'—';
const sci=x=>Number.isFinite(x)?x.toExponential(4).replace('.',','):'—';
const fmtMillimolar=x=>fmt(millimolar(x));
const val=x=>String(x??'').replace('.',',');
function node(tag,label){const e=document.createElement(tag);if(label!==undefined)e.textContent=label;return e;}
let state={edits:{},params:{},sync:null};
try {const saved=JSON.parse(localStorage.getItem(key));if(saved)state=saved;} catch {}
state.edits=Object.assign(Object.create(null),state.edits);
state.params=Object.assign(Object.create(null),state.params);
state.excluded=Object.assign(Object.create(null),state.excluded);
let carrier=carriers.includes(state.carrier)?state.carrier:originalCarrier;
let acids=[],acid=state.acid,series=state.series??0,selected=null,
  view=['calibration','comparison'].includes(state.view)?state.view:'permeability';
state.carriers??={};
function carrierData(name){
  return name===originalCarrier?state:(state.carriers[name]??={});
}
function save(){
  Object.assign(state,{acid,series,view,carrier});
  try {localStorage.setItem(key,JSON.stringify(state));}
  catch {el('sync-status').textContent='Браузер не смог сохранить изменения.';}
}
let selectedGradientMode='direct';
const records=()=>state.sync?.records??defaults;
const emptyRun={rows:[]};
function runs(name=carrier,acidName=acid){
  const initial=name===originalCarrier&&Object.hasOwn(experiments,acidName)?experiments[acidName]:[];
  const edits=carrierData(name).edits?.[acidName];
  return Array.from({length:Math.max(1,initial.length,edits?.length??0)},(_,i)=>initial[i]??emptyRun);
}
function deletedSeries(name=carrier,acidName=acid){return carrierData(name).deleted?.[acidName]??[];}
function seriesIndices(name=carrier,acidName=acid){
  const edits=carrierData(name).edits?.[acidName];
  const deleted=new Set(deletedSeries(name,acidName));
  return runs(name,acidName).flatMap((run,index)=>!deleted.has(index)&&(run!==emptyRun||Array.isArray(edits?.[index]))?[index]:[]);
}
function nextSeries(){return Math.max(-1,...seriesIndices(),...deletedSeries())+1;}
function params(name=carrier,index=series,acidName=acid){
  const data=carrierData(name);
  return {...base,...data.params?.[acidName],...data.seriesParams?.[acidName]?.[index]};
}
function rawRows(name=carrier,index=series,acidName=acid){
  return carrierData(name).edits?.[acidName]?.[index]??runs(name,acidName)[index]?.rows??[];
}
// Zero-based measurement rows unchecked on the original i-BuBn site.
const initialExclusions={"Адипиновая":[[],[0,1,2,3],[0,1,2]],"Винная":[[3],[6],[]],"Глутаровая":[[11],[5,6],[11]],"Лимонная":[[1,2,3,4,5,6,7,8],[3],[0,1,2,8],[]],"Малоновая":[[],[],[7,8,9,10,11]],"Миндальная":[[1,10,11],[1,2,3],[1,2,3]],"Муравьиная":[[1,2,3],[11],[]],"Пропионовая":[[7,8],[8],[1,2,3,4,5,6,7,8,9,10,11]],"Уксусная":[[9,10,11],[10],[1,8,9,10,11]],"Щавелевая":[[],[],[]],"Яблочная":[[],[5,6,7,11],[10,11]],"Янтарная":[[1],[1,2]]};
function excludedRows(name=carrier,index=series,acidName=acid){
  const data=carrierData(name);
  const local=data.excluded?.[acidName]?.[index];
  if(local!=null)return local;
  if(name!==originalCarrier||data.edits?.[acidName]?.[index])return [];
  return initialExclusions[acidName]?.[index]??[];
}
function saveExcludedRows(rows,index=series){
  const data=carrierData(carrier);
  const all=(data.excluded??=Object.create(null));
  (all[acid]??=[])[index]=rows;
}
function setPointIncluded(index,row,included){
  const updated=new Set(excludedRows(carrier,index));
  if(included)updated.delete(row);
  else updated.add(row);
  saveExcludedRows([...updated],index);save();refresh();
}
function storeRows(rows){
  const all=(carrierData(carrier).edits??=Object.create(null));
  return (all[acid]??=[])[series]=rows;
}
function editRows(){return carrierData(carrier).edits?.[acid]?.[series]??storeRows(structuredClone(rawRows()));}
function selectOptions(select,options,value){
  select.replaceChildren(...options.map(([key,text])=>new Option(text,key)));
  select.value=value;
}
function mountHeaderOptions(id,options,pick){
  const host=el(id);
  if(host.children.length===options.length&&options.every(([key],i)=>host.children[i].dataset.key===String(key)))return;
  host.replaceChildren(...options.map(([key,label])=>{
    const button=node('button',label);
    button.className='action header-option';button.type='button';button.dataset.key=key;
    button.onclick=()=>{
      if(button.getAttribute('aria-pressed')==='true'&&!(id==='series-tabs'&&view==='comparison'))return;
      pick(key);selected=null;save();mount();
    };
    return button;
  }));
}
function mount(){
  acids=[...new Set([...Object.keys(experiments),...Object.keys(records())])].sort((a,b)=>a.localeCompare(b,'ru'));
  if(!acids.includes(acid))acid=acids[0];
  comparisonSelection=null;
  const indices=seriesIndices();
  if(!indices.includes(series))series=indices[0]??nextSeries();
  mountHeaderOptions('carrier-tabs',carriers.map(name=>[name,name]),name=>{carrier=name;series=0;});
  mountHeaderOptions('acid-tabs',acids.map(name=>[name,name]),name=>{acid=name;series=0;});
  mountHeaderOptions('series-tabs',(indices.length?indices:[series]).map(index=>[index,'Серия '+(index+1)]),index=>{
    series=index;
    if(view==='comparison')view='permeability';
  });
  const cal=view==='calibration',compare=view==='comparison';
  el('compare-view').setAttribute('aria-pressed',String(compare));
  el('experiment-content').hidden=compare;
  el('comparison').hidden=!compare;
  el('add-series').hidden=cal;
  const mode=selectedGradientMode;
  for(const button of el('gradient-modes').children)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
  el('gradient-description').textContent=gradientModes[mode].description;
  el('parameters').hidden=cal;
  el('actions').hidden=cal;
  el('calibration-view').setAttribute('aria-pressed',String(cal));
  el('permeability-view').setAttribute('aria-pressed',String(!cal&&!compare));
  const ref=runs()[series]??emptyRun;
  const edited=Array.isArray(carrierData(carrier).edits?.[acid]?.[series]);
  el('provenance').textContent=cal?'i‑BuBn':edited?'Изменено в браузере':ref.start?'Кислоты1.xlsx · A'+ref.start+':B'+ref.end:'Нет исходных измерений';
  el('sheet-title').textContent=cal?'Калибровочные стандарты':'Измерения '+carrier;
  el('parameters').replaceChildren(...fields.map(([id,label])=>{
    const field=node('label',label), input=node('input');
    input.value=val(params()[id]);input.inputMode='decimal';input.id='param-'+id;
    input.oninput=()=>{setSeriesParam(id,input.value);};
    field.append(input);return field;
  }));
  buildTable();
  refresh();
  for(const nav of document.querySelectorAll('.header-options')){
    const active=nav.querySelector('[aria-pressed=true]');
    if(!active)continue;
    const viewport=nav.getBoundingClientRect(),button=active.getBoundingClientRect();
    if(button.right>viewport.right)nav.scrollLeft+=button.right-viewport.right+2;
    else if(button.left<viewport.left)nav.scrollLeft+=button.left-viewport.left-2;
  }
}
function setSeriesParam(id,value){
  const all=(carrierData(carrier).seriesParams??=Object.create(null));
  (((all[acid]??=[])[series])??={})[id]=value;
  save();refresh();
}
function calibration(acidName=acid){
  const record=Object.hasOwn(records(),acidName)?records()[acidName]:null;
  const k=record?constants(record.pka):null;
  const blank=record?Math.max(0,parseNumber(record.blank??1.7)??0):0;
  const water=state.sync?.water===true;
  const entries=Object.hasOwn(ionData.ions,acidName)?ionData.ions[acidName]:
    (record?.pka??[]).map(()=>[null,null]);
  const values=entries.map((entry,i)=>parseNumber(record?.lambda?.[i]??entry[1]));
  const lambdas=state.sync?.ions&&values.length&&values.every(v=>v>0)?values:null;
  const rows=(record?.rows??[]).map(([concentration,reading],i)=>{
    const c=parseNumber(concentration), raw=parseNumber(reading);
    const h=k&&c>0?hydrogen(c,k,water):null;
    const x=h>0&&lambdas?ionicConductivity(h,c,species(h,k),water,lambdas).value:h;
    return {i,c,raw,h,x,y:raw===null?null:raw-blank};
  });
  const points=rows.filter(p=>!record.excludedRows?.includes(p.i)&&Number.isFinite(p.x)&&p.x>0&&p.raw!==null&&p.raw>=0);
  return {rows,points,line:fit(points),blank,k,water,lambdas,
    min:Math.min(...points.map(p=>p.raw)),max:Math.max(...points.map(p=>p.raw))};
}
function permeability(cal,mode=selectedGradientMode,name=carrier,index=series,acidName=acid,{includeExcluded=false}={}){
  const p=params(name,index,acidName);
  const [vd,vr,cd,cr,area]=fields.map(([id])=>parseNumber(p[id]));
  const valid=vd>0&&vr>0&&area>0&&cr!==null&&cr>=0&&cd>cr;
  const excluded=new Set(includeExcluded?[]:excludedRows(name,index,acidName));
  const rows=rawRows(name,index,acidName).map(([time,reading],i)=>{
    const t=parseNumber(time), raw=parseNumber(reading);
    const outside=raw!==null&&cal.points.length>0&&(raw<cal.min||raw>cal.max);
    const back=raw!==null&&raw>=0?invert(raw-cal.blank,cal.line,cal.k,cal.water,cal.lambdas):null;
    const receiver=back?.c??null;
    const donor=valid&&receiver!==null?cd-vr/vd*(receiver-cr):null;
    const delta=donor!==null?donor-receiver:null;
    const included=!excluded.has(i);
    const eligible=valid&&t!==null&&t>=0&&Number.isFinite(delta)&&delta>0;
    const transferred=valid&&receiver!==null?vr/1000*(receiver-cr):null;
    return {i,t,raw,outside,back,receiver,donor,delta,eligible,included,transferred};
  });
  const areaM2=valid?area/10_000:null;
  const receiverVolumeM3=valid?vr/1e6:null;
  const intervals=measureIntervals(rows,areaM2,receiverVolumeM3,mode);
  return {rows,intervals,summary:summarizeIntervals(intervals),valid,vd,vr,cd,cr,area,areaM2,receiverVolumeM3,mode};
}
function buildTable(){
  const cal=view==='calibration', table=el('sheet');
  const mode=selectedGradientMode,{average}=gradientModes[mode];
  table.classList.toggle('has-intervals',!cal);
  table.dataset.mode=cal?'':mode;
  table.caption.hidden=cal;
  const header=node('tr');
  const columns=cal?
    [['№'],['C, М'],['κ, мкСм/см'],['X модели'],['κ − κ₀']]:
    [['№'],['t, мин'],['κ, мкСм/см'],['C приёмника','ммоль/л','receiver'],
      ...(mode==='exponential'?[['C донора','ммоль/л','donor']]:[]),
      ['ΔC','ммоль/л','delta'],
      ...(average?[['Средняя разность концентраций Δ̅C̅','ммоль/л','gradient']]:[]),
      ['Прирост в приёмнике ΔCₚ','ммоль/л','receiverDelta'],
      ['Интервальный поток Jᵢ','моль/(м²·мин)','flux'],['Интервальная проницаемость Pᵢ','см/с','permeability'],['Учёт',null,'include']];
  const outputs=columns.slice(cal?1:3);
  for(const [label,unit,field] of columns){
    const th=node('th',label);th.scope='col';
    if(field)th.dataset.column=field;
    if(unit){
      const unitLabel=node('span',unit);unitLabel.className='unit';
      th.className='column-with-unit';
      th.append(' ',unitLabel);
    }
    header.append(th);
  }
  table.tHead.replaceChildren(header);
  const rows=cal?calibration().rows:rawRows();
  const excluded=new Set(excludedRows());
  table.tBodies[0].replaceChildren(...rows.map((r,i)=>{
    const tr=node('tr'),th=node('th');th.scope='row';
    const pick=node('button',i+1);pick.type='button';pick.title='Показать подстановку';pick.onclick=()=>choose(i);
    th.append(pick);tr.append(th);
    if(!cal){
      for(const j of [0,1]){
        const td=node('td'),input=node('input');
        input.value=val(r[j]);input.inputMode='decimal';
        input.setAttribute('aria-label',(j===0?'Время':'Проводимость')+' · строка '+(i+1));
        input.onfocus=()=>choose(i);
        input.oninput=()=>{editRows()[i][j]=input.value;save();refresh();};
        td.append(input);tr.append(td);
      }
    }
    for(const [,,field] of outputs){
      const td=node('td');
      if(field==='include'){
        td.className='point-use';
        const include=node('input');include.type='checkbox';include.checked=!excluded.has(i);
        include.setAttribute('aria-label','Учитывать интервал, заканчивающийся в строке '+(i+1));
        include.onchange=()=>setPointIncluded(series,i,include.checked);
        td.append(include);
      }else{
        td.className='output';
        if(field)td.dataset.column=field;
      }
      tr.append(td);
    }
    if(!cal){
      const remove=node('button','×');remove.type='button';remove.className='remove-row';
      remove.setAttribute('aria-label','Удалить строку '+(i+1));remove.onclick=()=>{
        if(rawRows()[i].some(v=>String(v).trim())&&!confirm('Удалить строку '+(i+1)+'?'))return;
        saveExcludedRows(excludedRows().filter(index=>index!==i).map(index=>index>i?index-1:index));
        editRows().splice(i,1);selected=Math.max(0,Math.min(i,rawRows().length-1));save();mount();
      };
      th.append(remove);
    }
    return tr;
  }));
}
let current;
function choose(i){selected=i;paintDetail();}
function paintDetail(){
  if(!current)return;
  const {cal,run}=current, isCal=view==='calibration';
  if(view==='comparison'){showComparisonPoint(current.comparison);return;}
  const r=(isCal?cal.rows:run.rows)[selected];
  for(const [i,tr] of [...el('sheet').tBodies[0].rows].entries())tr.dataset.selected=String(i===selected);
  for(const point of document.querySelectorAll('#plot [data-row], #other-plots [data-row]'))point.setAttribute('aria-pressed',String(+point.dataset.row===selected));
  el('formula-row').value=selected;
  renderFormulas(cal,run,r,isCal);
  el('steps-panel').hidden=!isCal;
  el('calibration-detail').hidden=!isCal;
  if(!isCal)return;
  el('detail-title').textContent=r?'Подстановка · строка '+(selected+1):'Подстановка для точки';
  if(!r){el('detail').textContent='Выбери точку графика или номер строки.';return;}
  const calibrationText='κ − κ₀ = '+fmt(r.raw)+' − '+fmt(cal.blank)+' = '+fmt(r.raw===null?null:r.raw-cal.blank)+' мкСм/см';
  const parts=[
    'C стандарта = '+sci(r.c)+' М',calibrationText,
    (cal.lambdas?'κ расчётная':'[H⁺]')+' = '+fmt(r.x)+(cal.lambdas?' мкСм/см':' мкмоль/л')
  ];
  el('detail').textContent=parts.join('\n');
}
function refresh(){
  const isCal=view==='calibration',cal=calibration(),run=permeability(cal);
  current={cal,run};
  const comparison=paintHeaderTabs(cal);
  current.comparison=comparison;
  el('sync-status').textContent=state.sync?'Калибровки с GitHub Pages получены '+new Date(state.sync.at).toLocaleString('ru-RU')+'.':'Исходные калибровки i‑BuBn. Чтобы учесть правки из своего браузера, подтяни калибровки.';
  if(view==='comparison'){showComparison(comparison);return;}
  selected??=isCal?0:(run.intervals.values().next().value?.i??0);
  el('formula-row-control').hidden=isCal;
  const rowPicker=el('formula-row');
  rowPicker.disabled=!run.rows.length;
  selectOptions(rowPicker,isCal?[]:run.rows.map(({i,t})=>[i,'№ '+(i+1)+(t===null?'':' · '+fmt(t)+' мин')]),selected);
  const {count,mean,sd,cv}=run.summary;
  const metric=el('result');
  metric.textContent=isCal?'R² '+fmt(cal.line?.r2,6):'CV '+(Number.isFinite(cv)?fmt(cv)+'%':'—');
  metric.title=isCal?'R² калибровочной прямой':'Внутрисерийный коэффициент вариации';
  const seriesStats=isCal?[
    ['Точек',cal.points.length],['Наклон a',fmt(cal.line?.a)],['Свободный член b',fmt(cal.line?.b)],['Фон κ₀',fmt(cal.blank)]
  ]:[
    ['Средняя Pᵢ, см/с',formulaValue(mean),'mean'],
    ['Стандартное отклонение, см/с',formulaValue(sd),'sd'],
    ['CV, %',fmt(cv),'cv']
  ];
  el('statistics').replaceChildren(...seriesStats.map(([label,value,id])=>{
    const wrap=node('div'),output=node('dd',value);
    if(id)output.id='stat-'+id;
    wrap.append(node('dt',label),output);
    return wrap;
  }));
  const messages=[];
  if(!cal.line||!(cal.line.a>0))messages.push('Для обратного расчёта нужна калибровка с положительным наклоном.');
  if(!isCal){
    if(!run.valid)messages.push('Проверь объёмы, площадь и начальные концентрации.');
    if(count===0)messages.push('Нет интервалов с двумя допустимыми замерами и положительной ΔC.');
    if(count===1)messages.push('Для стандартного отклонения и CV нужны хотя бы два интервала.');
    if(count>1&&mean===0)messages.push('При нулевом среднем CV не определяется.');
    if(run.rows.some(r=>r.outside))messages.push('Оранжевые строки выходят за диапазон калибровки '+fmt(cal.min)+'–'+fmt(cal.max)+' мкСм/см.');
  }
  el('fit-note').textContent=messages.join(' ');
  (isCal?cal.rows:run.rows).forEach((r,i)=>{
    const tr=el('sheet').tBodies[0].rows[i];
    const cells=tr.querySelectorAll('.output');
    tr.dataset.outside=String(!isCal&&r.outside);
    const interval=run.intervals.get(i);
    const readings=isCal?[sci(r.c),fmt(r.raw),fmt(r.x),fmt(r.y)]:{
      receiver:fmtMillimolar(r.receiver),donor:fmtMillimolar(r.donor),delta:fmtMillimolar(r.delta),
      gradient:fmt(interval?.gradient),receiverDelta:fmt(interval?.receiverDelta),
      flux:fmt(interval?.flux),permeability:fmt(interval?.p)
    };
    cells.forEach((cell,j)=>cell.textContent=readings[isCal?j:cell.dataset.column]);
  });
  showHexPlot(cal,run,isCal);
  el('method').innerHTML=isCal?
    '<h3>Калибровочная прямая</h3><p class="equation">κ − κ₀ = aX + b</p><p>X — '+(cal.lambdas?'расчётная проводимость по сумме вкладов ионов.':'концентрация H⁺ из баланса зарядов с учётом ступеней диссоциации.')+' a — наклон, b — свободный член, κ₀ — фон воды. Для обратного расчёта сначала находят X = (κ − κ₀ − b) / a, затем концентрацию кислоты C из того же равновесия.</p>':
    '<h3>Интервальный расчёт</h3><p>ΔCₚ — разность концентраций приёмника в конце и начале интервала. Для расчёта потока Jᵢ значение ΔCₚ из таблицы умножают на объём приёмника и делят на площадь мембраны и длительность интервала. Концентрация в ммоль/л численно равна концентрации в моль/м³.</p><p>Для расчёта Pᵢ поток делят на ΔC выбранного режима и умножают на 100/60 для перевода из м/мин в см/с. Среднее Pᵢ по серии вычисляется с равными весами. Стандартное отклонение выборочное, с делителем N − 1. CV равен 100 × SD / |P̄|.</p>';
  paintDetail();
}
for(const [mode,{label}] of Object.entries(gradientModes)){
  const button=node('button',label);
  button.className='action';
  button.type='button';
  button.dataset.mode=mode;
  button.onclick=()=>{
    if(mode===selectedGradientMode)return;
    el('mode-settings').open=false;
    el('mode-settings-button').focus();
    selectedGradientMode=mode;
    pinnedFormula=null;
    mount();
  };
  el('gradient-modes').append(button);
}
el('formula-row').onchange=e=>choose(Number(e.target.value));
const modeSettings=el('mode-settings');
document.addEventListener('click',event=>{
  if(modeSettings.open&&!modeSettings.contains(event.target))modeSettings.open=false;
});
modeSettings.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&modeSettings.open){
    modeSettings.open=false;
    el('mode-settings-button').focus();
  }
});
el('compare-view').onclick=()=>{view='comparison';selected=null;save();mount();};
el('add-series').onclick=()=>{
  series=nextSeries();
  storeRows([['','']]);
  selected=0;view='permeability';save();mount();
  el('sheet').tBodies[0].rows[0].querySelector('input').focus();
};
el('permeability-view').onclick=()=>{view='permeability';selected=null;save();mount();};
el('calibration-view').onclick=()=>{view='calibration';selected=null;save();mount();};
el('add').onclick=()=>{const rows=editRows();rows.push(['','']);selected=rows.length-1;save();mount();el('sheet').tBodies[0].rows[selected].querySelector('input').focus();};
el('paste').onclick=()=>{el('paste-form').reset();el('paste-error').textContent='';el('paste-dialog').showModal();};
el('paste-cancel').onclick=()=>el('paste-dialog').close();
el('paste-form').onsubmit=e=>{
  e.preventDefault();
  const rows=el('paste-text').value.trim().split(/\r?\n/).filter(s=>s.trim()).map(s=>s.split(/\t|;/).slice(0,2).map(v=>v.trim()));
  if(rows[0]?.length===2&&rows[0].every(v=>parseNumber(v)===null)&&rows[0].every(v=>/\p{L}/u.test(v)))rows.shift();
  if(!rows.length||rows.some(r=>r.length!==2||r.some(v=>parseNumber(v)===null))){
    el('paste-error').textContent='Нужны два числовых столбца. Проверь время и проводимость во всех строках.';return;
  }
  storeRows(rows);
  saveExcludedRows([]);
  selected=null;save();el('paste-dialog').close();mount();
};
function importCalibrations(seed,sourceIons){
  const storageKey='ibu-bn-calibration-v1';
  const instrumentFactor = 1.048729;
  const instrumentKey = 'ibu-bn-instrument-correction-cancelled-v1';
  let instrumentCorrectionCancelled = false;
  try { instrumentCorrectionCancelled = localStorage.getItem(instrumentKey)==='true'; } catch {}
  const tenthsReading = new Intl.NumberFormat('en-US',{maximumFractionDigits:1,useGrouping:false});
  const wholeReading = new Intl.NumberFormat('en-US',{maximumFractionDigits:0,useGrouping:false});
  function instrumentReading(value,alreadyCorrected=false) {
    if(value===null||value<0)return value;
    // Remove binary floating-point noise before rounding the scaled reading.
    const measured=instrumentCorrectionCancelled||alreadyCorrected?value:Number((value*instrumentFactor).toPrecision(15));
    if(!Number.isFinite(measured))return null;
    return roundReading(measured);
  }
  function roundReading(value) {
    return Number((Math.abs(value)<100?tenthsReading:wholeReading).format(value));
  }
  const records = Object.assign(Object.create(null),structuredClone(seed));
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch {}
  for (const [name,candidate] of Object.entries(stored)) {
    if (!candidate || !Array.isArray(candidate.rows) ||
        (Object.hasOwn(seed,name) && candidate.rowsDeleted!==true && candidate.rows.length<(name==='Адипиновая'?9:seed[name].rows.length)) ||
        !candidate.rows.every(row=>Array.isArray(row)&&row.length===2) ||
        !Array.isArray(candidate.pka) || candidate.pka.length<1 || candidate.pka.length>3) continue;
  
    if(name==='Адипиновая'&&!Array.isArray(candidate.instrumentReady)){
      const adipic=seed[name];
      candidate.instrumentReady=[];
      const updated=adipic.rows.filter(([c])=>c>=0.001);
      for(const row of updated){
        const existing=candidate.rows.findIndex(([c])=>parseNumber(c)===row[0]);
        const index=existing<0?candidate.rows.length:existing;
        candidate.rows[index]=[...row];
        const seedIndex=adipic.rows.indexOf(row);
        if(adipic.instrumentReady.includes(seedIndex))candidate.instrumentReady.push(index);
      }
    }
    if(name==='Глутаровая' && candidate.pka.length===2 && Number(String(candidate.pka[1]).replace(',','.'))===5.27) candidate.pka[1]=5.42;
    records[name]=candidate;
  }
  for(const [name,r] of Object.entries(records)){
    r.rows=r.rows.map(([c,value],i)=>[c,instrumentReading(parseNumber(value),r.instrumentReady?.includes(i))??'']);
    r.lambda=r.pka.map((_,i)=>r.lambda?.[i]??sourceIons[name]?.[i]?.[1]??'');
  }
  let mode={};
  try {mode=JSON.parse(localStorage.getItem('ibu-bn-model-v1'))||{};} catch {}
  return {records,water:mode.water===true,ions:mode.ions===true,at:Date.now()};
}
async function refreshCalibrations(){
  const button=el('sync');
  if(button.disabled)return;
  button.disabled=true;
  el('sync-status').textContent='Загружаю калибровки…';
  try {
    const response=await fetch('../acid-calibration/',{cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error(response.status);
    const page=new DOMParser().parseFromString(await response.text(),'text/html');
    const data=id=>JSON.parse(page.getElementById(id).textContent);
    const seed=data('seed');
    if(!Object.keys(defaults).every(name=>Array.isArray(seed[name]?.rows)&&Array.isArray(seed[name]?.pka)))throw Error('Incomplete calibration data');
    const next=importCalibrations(seed,data('ion-data').ions);
    const previous=state.sync;
    state.sync=next;
    try {mount();} catch(error){state.sync=previous;mount();throw error;}
    save();
  } catch(error){
    console.error(error);
    el('sync-status').textContent='Не удалось обновить калибровки. Используются '+(state.sync?'последние сохранённые':'исходные')+' данные.';
  } finally {button.disabled=false;}
}
el('sync').onclick=refreshCalibrations;
initExcelExport();
mount();
refreshCalibrations();
