// The original series and saved selections match HexBn exactly.
const originalCarrier='HexBn';
const carriers=['Hex','Bu','i‑Bu'].flatMap(prefix=>['Me','Et','Bn'].map(suffix=>prefix+suffix)).concat('ТОФО','ТБФ','Холостые');
const key='hexbn-experiment-v1';
const base={vd:80,vr:30,cd:0.01,cr:0,area:10.57309};
const fields=[['vd','Объём донора, мл'],['vr','Объём приёмника, мл'],['cd','C донора при t = 0, М'],['cr','C приёмника при t = 0, М'],['area','Площадь мембраны, см²']];
const el=id=>document.getElementById(id);
const formatters=new Map();
function fmt(x,d=5){
  if(!Number.isFinite(x))return '—';
  if(!formatters.has(d))formatters.set(d,new Intl.NumberFormat('ru',{maximumSignificantDigits:d}));
  return formatters.get(d).format(x);
}
const sci=x=>Number.isFinite(x)?x.toExponential(4).replace('.',','):'—';
const fmtMillimolar=x=>fmt(millimolar(x));
const val=x=>String(x??'').replace('.',',');
function node(tag,label){const e=document.createElement(tag);if(label!==undefined)e.textContent=label;return e;}
let state={edits:{},params:{},sync:null};
try {const saved=JSON.parse(localStorage.getItem(key));if(saved)state=saved;} catch {}
state.edits=Object.assign(Object.create(null),state.edits);
state.params=Object.assign(Object.create(null),state.params);
state.excluded=Object.assign(Object.create(null),state.excluded);
const legacyExperiment=JSON.parse(JSON.stringify(state));
try{Object.assign(state,JSON.parse(localStorage.getItem(key+'-navigation')||'{}'))}catch{}
let carrier=carriers.includes(state.carrier)?state.carrier:originalCarrier;
let acids=[],acid=state.acid,series=state.series??0,selected=null,
  view=['calibration','comparison'].includes(state.view)?state.view:'permeability';
state.carriers??={};
function carrierData(name){
  return name===originalCarrier?state:(state.carriers[name]??={});
}
function save(){
  Object.assign(state,{acid,series,view,carrier});
  try {localStorage.setItem(key+'-navigation',JSON.stringify({acid,series,view,carrier}));}
  catch {el('sync-status').textContent='Браузер не смог сохранить изменения.';}
}
let selectedGradientMode='direct';
const calibrationSeed={"Щавелевая":{"pka":[1.25,4.27],"rows":[[0.001,300],[0.0007,214],[0.0005,157.9],[0.0003,100.7],[0.0001,39.9],[0.00007,29.5],[0.00005,22.4],[0.00003,15.5],[0.00001,5.4],[0.002,"586.4241381710623"],[0.0025,"725.6402750376884"]],"hexBnPlanVersion":5,"hexBnPlanned":[0.0015,0.002,0.0025],"rowsDeleted":true,"expectedConductivity":{"0.001":319.4104520545268,"0.0007":228.69357303966729,"0.0005":167.4223572559181,"0.0003":105.1357760511468,"0.0001":40.11187063649619,"0.00007":29.58575522100215,"0.00005":22.237197871260307,"0.00003":14.409805875921254,"0.00001":5.562088348390175,"0.002":614.3903816225868,"0.0025":758.2407420230843},"pkaSheetVersion":1},"Янтарная":{"pka":[4.21,5.63],"rows":[[0.001,85.2],[0.0007,69.6],[0.0005,57.3],[0.0003,42.4],[0.0001,21.3],[0.00007,16.8],[0.00005,13.2],[0.00003,9.1],[0.00001,4.3],[0.0015,"108.60765745964878"],[0.002,"126.82017947439233"],[0.0025,"140.36037908744774"]],"hexBnPlanVersion":5,"hexBnPlanned":[0.0015,0.002,0.0025],"expectedConductivity":{"0.001":89.94475033612181,"0.0007":73.57602902484157,"0.0005":60.640234614797166,"0.0003":44.828124560502424,"0.0001":22.36245336446988,"0.00007":17.54671697469781,"0.00005":13.837301240389097,"0.00003":9.48488217242609,"0.00001":3.918853488281716,"0.0015":112.53022957483634,"0.002":131.60460298826717,"0.0025":148.42582166036885},"pkaSheetVersion":1},"Яблочная":{"pka":[3.46,5.05],"rows":[[0.001,179.2],[0.0007,137.4],[0.0005,109.6],[0.0003,76.4],[0.0001,33.4],[0.00007,25.4],[0.00005,19.4],[0.00003,12.8],[0.00001,5.8]],"hexBnPlanVersion":5,"hexBnPlanned":[],"expectedConductivity":{"0.001":184.21892080397998,"0.0007":146.37122103952788,"0.0005":116.90883651331086,"0.0003":81.79244568202212,"0.0001":35.38524004917031,"0.00007":26.440731132100122,"0.00005":19.93545584699485,"0.00003":12.817369233426525,"0.00001":4.629779699467275},"pkaSheetVersion":1},"Глутаровая":{"pka":[4.34,5.27],"rows":[[0.001,"74.94786546381381"],[0.0007,61.9],[0.0005,"51.967667528980314"],[0.0003,38.4],[0.0001,20],[0.00007,16.75],[0.00005,13.2],[0.00003,9.1],[0.00001,"3.242019625661157"],[0.0015,"94.87675080978975"],[0.002,"107.1773546836218"],[0.0025,"123.00603873832038"]],"hexBnPlanVersion":5,"hexBnPlanned":[0.0015,0.002,0.0025],"excludedRows":[8],"expectedConductivity":{"0.001":78.64039147581188,"0.0007":64.8787616704367,"0.0005":53.98763699724143,"0.0003":40.64042677507557,"0.0001":21.505531710647684,"0.00007":17.33461506155974,"0.00005":14.081955444931745,"0.00003":10.188353865241059,"0.00001":4.942326999054234,"0.0015":97.60775039734041,"0.002":113.61537264026033,"0.0025":127.72678685081492},"pkaSheetVersion":1},"Уксусная":{"pka":[4.76],"rows":[[0.001,52],[0.0007,42.2],[0.0005,35.3],[0.0003,26.5],[0.0001,13.8],[0.00007,11.2],[0.00005,9.3],[0.00003,6.7],[0.00001,4],[0.0015,"65.50786714203574"],[0.002,"75.42463305582281"],[0.0025,"84.2925102671901"]],"hexBnPlanVersion":5,"hexBnPlanned":[0.0015,0.002,0.0025],"expectedConductivity":{"0.001":54.610388599756675,"0.0007":45.08705921903486,"0.0005":37.541745304959186,"0.0003":28.276956784294395,"0.0001":14.91211728544971,"0.00007":11.968655326071584,"0.00005":9.657690268188192,"0.00003":6.864681076965769,"0.00001":3.0352471665900413,"0.0015":67.724663751197,"0.002":78.78627567430343,"0.0025":88.53451954318916},"pkaSheetVersion":1},"Муравьиная":{"pka":[3.75],"rows":[[0.001,"135.5927031673578"],[0.0007,111],[0.0005,89.4],[0.0003,"60.16807011153501"],[0.0001,28.9],[0.00007,22.1],[0.00005,18],[0.00003,11.3],[0.00001,4.6],[0.0015,"170.87350497602336"],[0.002,"201.19592382779535"],[0.0025,"230.75551453235298"]],"hexBnPlanVersion":5,"hexBnPlanned":[0.0015,0.002,0.0025],"expectedConductivity":{"0.001":141.6594176120476,"0.0007":114.08066386767594,"0.0005":92.43145037333123,"0.0003":66.27330383016485,"0.0001":30.43621355138733,"0.00007":23.200504814592698,"0.00005":17.833270680777787,"0.00003":11.860616791840176,"0.00001":5.0151411371945755,"0.0015":179.91281712908142,"0.002":212.328483220264,"0.0025":240.96811699164226},"excludedRows":[],"pkaSheetVersion":1},"Миндальная":{"pka":[3.41],"rows":[[0.001,180],[0.0007,136.2],[0.0005,108],[0.0003,72.1],[0.0001,31],[0.00007,23.1],[0.00005,17.4],[0.00003,12.3],[0.00001,3.6],[0.0015,"226.94137379628103"],[0.0025,"319.4342866460258"],[0.004,"409.0665939437166"]],"hexBnPlanVersion":5,"hexBnPlanned":[0.0015,0.0025,0.004],"excludedRows":[],"expectedConductivity":{"0.001":185.21455585344725,"0.0007":146.08505429529094,"0.0005":115.70100241380185,"0.0003":79.63757080515816,"0.0001":32.565785117073155,"0.00007":23.679128477648224,"0.00005":17.305183422849872,"0.00003":10.483711447049666,"0.00001":3.104680530560466,"0.0015":239.97003695257348,"0.0025":328.00506477463375,"0.004":432.4482259099133},"pkaSheetVersion":1},"Лимонная":{"pka":[3.13,4.76,6.4],"rows":[[0.001,220],[0.0007,166],[0.0005,132],[0.0003,89.5],[0.0001,36.4],[0.00007,29.1],[0.00005,21.9],[0.00003,14.3],[0.00001,5.7]],"hexBnPlanVersion":5,"hexBnPlanned":[],"expectedConductivity":{"0.001":227.18052075767366,"0.0007":177.40390199359143,"0.0005":139.28291007292535,"0.0003":94.95032553720803,"0.0001":39.46442232670865,"0.00007":29.36156538458328,"0.00005":22.148259952694204,"0.00003":14.36202871128796,"0.00001":5.446065263327396},"pkaSheetVersion":1},"Малоновая":{"pka":[2.85,5.7],"rows":[[0.001,"271.7575274451264"],[0.0007,203],[0.0005,153],[0.0003,99.8],[0.0001,37.6],[0.00007,26.9],[0.00005,19.7],[0.00003,"10.012119432188868"],[0.00001,"3.242019625661157"],[0.0015,"366.1575106629072"],[0.002,"442.4403253843462"],[0.0025,"526.351421577929"]],"hexBnPlanVersion":5,"hexBnPlanned":[0.0015,0.002,0.0025],"excludedRows":[],"expectedConductivity":{"0.001":283.598244227159,"0.0007":214.960558857604,"0.0005":163.5923528735133,"0.0003":105.77414428196032,"0.0001":38.203796505356415,"0.00007":26.857844297495816,"0.00005":19.062921939541226,"0.00003":11.05568437592633,"0.00001":2.748771771785547,"0.0015":382.8349433952912,"0.002":469.3798379588604,"0.0025":547.1308995155068},"pkaSheetVersion":1},"Пропионовая":{"pka":[4.87],"rows":[[0.001,42.4],[0.0007,35.2],[0.0005,29.3],[0.0003,22.1],[0.0001,"13.349492576251825"],[0.00007,9.9],[0.00005,8.5],[0.00003,6],[0.00001,3.3],[0.0015,"52.25372808418571"],[0.003,"78.28523860787676"],[0.005,"97.06988173303112"]],"hexBnPlanVersion":5,"hexBnPlanned":[0.0015,0.003,0.005],"excludedRows":[10],"expectedConductivity":{"0.001":44.52883050543421,"0.0007":36.96872408940498,"0.0005":30.977285350895233,"0.0003":23.616999136110273,"0.0001":12.981859235799973,"0.00007":10.632255210587216,"0.00005":8.783114095795407,"0.00003":6.5391146373510205,"0.00001":3.4243376924609104,"0.0015":54.93750309156549,"0.003":78.44584183461622,"0.005":101.80997695459533},"pkaSheetVersion":1},"Винная":{"pka":[3.04,4.37],"rows":[[0.001,"235.52319045244292"],[0.0007,186.4],[0.0005,142],[0.0003,98.6],[0.0001,43.9],[0.00007,33.9],[0.00005,26.2],[0.00003,17.3],[0.00001,"6.8654533249295095"]],"hexBnPlanVersion":5,"hexBnPlanned":[],"excludedRows":[],"expectedConductivity":{"0.001":246.3722768870031,"0.0007":192.87280061589647,"0.0005":152.04914539186333,"0.0003":104.74697335415468,"0.0001":45.49256513535858,"0.00007":34.53933661904125,"0.00005":26.620692827457244,"0.00003":17.931765912174658,"0.00001":7.774443257050655},"pkaSheetVersion":1},"Адипиновая":{"pka":[4.26,5.3],"rows":[[0.001,66.6],[0.0007,54.9],[0.0005,45.5],[0.0003,34.6],[0.0001,18.1],[0.00007,14.7],[0.00005,13.1],[0.00003,8.7],[0.00001,4.5],[0.0015,88.3],[0.002,100.2],[0.004,142.6],[0.0025,109.3],[0.003,119.1]],"instrumentReady":[9,10,11],"hexBnPlanVersion":5,"hexBnPlanned":[],"excludedRows":[],"expectedConductivity":{"0.001":69.96523936559954,"0.0007":57.80523295646641,"0.0005":48.17940326272074,"0.0003":36.378163340129284,"0.0001":19.439406104618296,"0.00007":15.740414604974108,"0.00005":12.852690808797458,"0.00003":9.391239686889527,"0.00001":4.718332203152168,"0.0015":86.72198977722844,"0.002":100.86223492137462,"0.004":144.61994428385609,"0.0025":113.32663053849079,"0.003":124.59907814570236},"pkaSheetVersion":1}};
const fallbackSheets=importCalibrations(calibrationSeed,ionData.ions,{cancelled:false}).records;
function updateSheetConstants(sheets){
 for(const [name,r] of Object.entries(sheets)){
   const source=calibrationSeed[name];
   if(source?.pka&&!r.pkaSheetVersion){
     r.pka=source.pka.slice();
     r.pkaSheetVersion=source.pkaSheetVersion;
   }
 }
 return sheets;
}
if(state.sync?.records) updateSheetConstants(state.sync.records);
const records=()=>state.sync?.records??fallbackSheets;
const emptyRun={rows:[]};
function runs(name=carrier,acidName=acid){
  const initial=measurementsByCarrier[name]?.[acidName]??[];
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
// Zero-based measurement rows unchecked on the original HexBn measurements.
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
function setPointIncluded(index,row,included,interval){
  if(interval?.keepKey){
    if(included&&interval.flag)keptZ.add(interval.keepKey);
    else keptZ.delete(interval.keepKey);
  }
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
  acids=[...new Set([...Object.values(measurementsByCarrier).flatMap(Object.keys),...Object.keys(records())])].sort((a,b)=>a.localeCompare(b,'ru'));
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
  el('provenance').textContent=cal?'i‑BuBn':edited?'Изменено в браузере':ref.source||'Нет исходных измерений';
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
    [['№'],['t, мин'],['κ, мкСм/см'],['κ − κ₀','мкСм/см','corrected'],['[H⁺]','мкмоль/л','hydrogen'],['C приёмника','ммоль/л','receiver'],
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
  el('sync-status').textContent=state.sync?'Калибровки из общей базы получены '+new Date(state.sync.at).toLocaleString('ru-RU')+'.':'Показаны исходные калибровки i‑BuBn. Общая база загружается автоматически.';
  if(view==='comparison'){showComparison(comparison);return;}
  selected??=isCal?0:(run.intervals.values().next().value?.i??0);
  el('formula-row-control').hidden=false;
  const rowPicker=el('formula-row');
  rowPicker.disabled=!(isCal?cal.rows:run.rows).length;
  selectOptions(rowPicker,isCal?cal.rows.map(({i,c})=>[i,'№ '+(i+1)+' · '+fmt(c)+' М']):run.rows.map(({i,t})=>[i,'№ '+(i+1)+(t===null?'':' · '+fmt(t)+' мин')]),selected);
  const {count,mean,sd,cv}=run.summary;
  const metric=el('result');
  metric.classList.add('fx-cell');metric.tabIndex=0;metric.setAttribute('role','button');
  metric.onclick=()=>{showEveryFormula=false;formulaChoice=isCal?'R²':'CV';paintDetail();el('formula-block-title').scrollIntoView({block:'center'});};
  metric.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();metric.click()}};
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
    if(id){
      output.id='stat-'+id;
      output.classList.add('fx-cell');output.tabIndex=0;output.setAttribute('role','button');
      output.onclick=()=>{showEveryFormula=false;formulaChoice=({mean:'P̄',sd:'SD',cv:'CV'})[id];paintDetail();el('formula-block-title').scrollIntoView({block:'center'});};
      output.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();output.click();}};
    }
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
      corrected:fmt(Number.isFinite(r.raw)?r.raw-cal.blank:null),hydrogen:fmt(r.back?.h),
      receiver:fmtMillimolar(r.receiver),donor:fmtMillimolar(r.donor),delta:fmtMillimolar(r.delta),
      gradient:fmt(interval?.gradient),receiverDelta:fmt(interval?.receiverDelta),
      flux:fmt(interval?.flux),permeability:fmt(interval?.p)
    };
    cells.forEach((cell,j)=>{
      const value=readings[isCal?j:cell.dataset.column];
      const key=isCal?['[H⁺]','κ − κ₀',cal.lambdas?'X':'[H⁺]','κ − κ₀'][j]:
       ({corrected:'κ − κ₀',hydrogen:'[H⁺]',receiver:'Cп',donor:'Cд',delta:'ΔC',gradient:'Δ̅C̅',receiverDelta:'ΔCₚ',flux:'Jᵢ',permeability:'Pᵢ'})[cell.dataset.column];
      cell.textContent=value;
      if(key){
        cell.classList.add('fx-cell');cell.tabIndex=0;cell.setAttribute('role','button');
        cell.title='Открыть расчёт · '+key;
        cell.onclick=()=>{showEveryFormula=false;formulaChoice=key;choose(i);el('formula-block-title').scrollIntoView({block:'center'});el('fx-pick')?.focus({preventScroll:true});};
        cell.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();cell.click();}};
      }
    });
  });
  showHexPlot(cal,run,isCal);
  el('method').innerHTML=isCal?
    '<h3>Калибровочная прямая</h3><p class="equation">κ − κ₀ = aX + b</p><p>X — '+(cal.lambdas?'расчётная проводимость по сумме вкладов ионов.':'концентрация H⁺ из баланса зарядов с учётом ступеней диссоциации.')+' a — наклон, b — свободный член, κ₀ — фон воды. Для обратного расчёта сначала находят X = (κ − κ₀ − b) / a, затем концентрацию кислоты C из того же равновесия.</p>':
    '<h3>Интервальный расчёт</h3><p>ΔCₚ — разность концентраций приёмника в конце и начале интервала. Для расчёта среднего за интервал потока Jᵢ значение ΔCₚ из таблицы умножают на объём приёмника и делят на площадь мембраны и длительность интервала. Этот поток уже усреднён по времени и не зависит от выбора способа усреднения ΔC. Концентрация в ммоль/л численно равна концентрации в моль/м³.</p><p>Для расчёта Pᵢ поток делят на ΔC выбранного режима и умножают на 100/60 для перевода из м/мин в см/с. Среднее Pᵢ по серии вычисляется с равными весами. Стандартное отклонение выборочное, с делителем N − 1. CV равен 100 × SD / |P̄|.</p>';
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
function importCalibrations(seed,sourceIons,mode){
  const storageKey='ibu-bn-calibration-v1';
  const instrumentFactor = 1.048729;
  const instrumentKey = 'ibu-bn-instrument-correction-cancelled-v1';
  const instrumentCorrectionCancelled=mode.cancelled;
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
  updateSheetConstants(records);
  // Show planned rows even before the first save on the calibration page.
  const planned={'Адипиновая':[0.005,0.010,0.015],'Глутаровая':[0.003,0.004],'Уксусная':[0.003,0.004],'Лимонная':[0.0015]};
  for(const [name,targets] of Object.entries(planned)){
    const r=records[name];
    if(!r||r.extraStandardsVersion===2)continue;
    for(const c of targets){
      if(r.extraStandardsAdded&&c!==0.015)continue;
      if(!r.rows.some(row=>parseNumber(row[0])===c))r.rows.push([c,'']);
    }
  }
  for(const [name,r] of Object.entries(records)){
    r.rows=r.rows.map(([c,value],i)=>[c,instrumentReading(parseNumber(value),r.instrumentReady?.includes(i))??'']);
    r.lambda=r.pka.map((_,i)=>r.lambda?.[i]??sourceIons[name]?.[i]?.[1]??'');
  }
  return {records,water:mode.water===true,ions:mode.ions===true,at:Date.now()};
}

function experimentSnapshot(data){
  const {edits={},params={},excluded={},seriesParams={},deleted={},reproExcluded={},carriers={}}=data;
  return {edits,params,excluded,seriesParams,deleted,reproExcluded,carriers};
}
function loadSharedExperiment(db){
  const prefs=db.permeability.comparison??{};
  // Carry over the old browser preferences only until the first shared selection.
  if(!db.permeability.comparison)try{
    prefs.autoZ=localStorage.getItem('acid-auto-z')!=='off';
    prefs.median=localStorage.getItem('acid-comparison-center')==='median';
  }catch{}
  autoZ=prefs.autoZ!==false;
  medianComparison=prefs.median===true;
  selectedGradientMode=Object.hasOwn(gradientModes,prefs.mode)?prefs.mode:'direct';
  keptZ.clear();
  for(const key of prefs.keptZ??[])keptZ.add(key);
  pinnedFormula=null;
  setupCenter();
  const c=db.calibration;
  state={...experimentSnapshot(db.permeability),sync:importCalibrations(c.records,ionData.ions,c)};
  selected=null;
  mount();
}
initExcelExport();
mount();
const legacyData=experimentSnapshot(legacyExperiment);
const hasLocal=Object.values(legacyData).some(obj=>Object.values(obj).some(v=>v&&Object.keys(v).length));
function sharedExperiment(){
  const comparison={autoZ,median:medianComparison,mode:selectedGradientMode,keptZ:[...keptZ].sort()};
  return {...experimentSnapshot(state),comparison};
}
el('sync').onclick=startAcidSync('permeability',sharedExperiment,loadSharedExperiment,hasLocal?legacyData:null);
