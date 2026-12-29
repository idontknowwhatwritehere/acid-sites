// Display only. All calculations use unrounded interval values.
function powerLabel(e){
  return '10'+String(e).replace(/./g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹⁻'['0123456789-'.indexOf(c)]);
}
function compactP(value,unit=''){
  if(!Number.isFinite(value))return '—';
  const rounded=Number(value.toPrecision(3));
  const [m,e]=rounded.toExponential().split('e');
  const label=+e<=-3||+e>=4?m.replace('.',',')+' × '+powerLabel(+e):fmt(rounded,3);
  return label+(unit?' '+unit:'');
}
function compactPercent(value){
  if(!Number.isFinite(value))return '—';
  if(value!==0&&Math.abs(value)<0.01)return compactP(value);
  return Number(value.toFixed(Math.abs(value)<1?2:1)).toString().replace('.',',');
}
function compactPair(mean,sd){
  if(!Number.isFinite(sd)||!Number.isFinite(mean))return compactP(mean,'см/с');
  const e=Number(Math.max(Math.abs(mean),sd).toPrecision(3)).toExponential().split('e')[1]*1;
  if(e>-3&&e<4)return compactP(mean)+' ± '+compactP(sd,'см/с');
  const a=mean/10**e,b=sd/10**e;
  if([a,b].some(v=>v!==0&&Math.abs(v)<0.001))return compactP(mean)+' ± '+compactP(sd,'см/с');
  return '('+fmt(a,3)+' ± '+fmt(b,2)+') × '+powerLabel(e)+' см/с';
}
function comparisonAxis(values){
  const max=Math.max(...values.map(Math.abs))||1;
  const e=Math.floor(Math.log10(max));
  const scale=e<=-3||e>=4?10**e:1;
  return {label:scale===1?'P, см/с':'P, '+powerLabel(e)+' см/с',tick:v=>fmt(v/scale,3)};
}
let autoZ=true;
try{autoZ=localStorage.getItem('acid-auto-z')!=='off'}catch{}
const keptZ=new Set();
function comparisonRun(cal,name,index,acidName){
  if(view!=='comparison')return permeability(cal,selectedGradientMode,name,index,acidName);
  const run=permeability(cal,selectedGradientMode,name,index,acidName,{includeExcluded:true});
  const manual=new Set(excludedRows(name,index,acidName));
  const values=Array.from(run.intervals.values(),p=>p.p);
  const m=seriesMedian(values),mad=seriesMedian(values.map(p=>Math.abs(p-m)));
  const key=JSON.stringify([name,acidName,index,run.mode,values]);
  run.allIntervals=run.intervals;
  run.intervals=new Map();
  for(const p of run.allIntervals.values()){
    p.z=mad>0?0.6745*(p.p-m)/mad:null;
    p.flag=Math.abs(p.z)>3.5;
    p.keepKey=key+':'+p.i;
    p.manual=manual.has(p.i);
    p.auto=!p.manual&&autoZ&&p.flag&&!keptZ.has(p.keepKey);
    p.excluded=p.manual||p.auto;
    if(!p.excluded)run.intervals.set(p.i,p);
    const status=p.manual?'Исключена вручную':p.auto?'Исключена по Z':p.flag?'Потенциальный выброс · учтена':'Учтена';
    p.zInfo=(p.z===null?'Z не определён (MAD = 0)':'Z = '+zNumber(p.z)+' · |Z| '+(p.flag?'>':'≤')+' 3,5')+
      ' · '+status+'\nM = '+compactP(m,'см/с')+' · MAD = '+compactP(mad,'см/с');
  }
  for(const row of run.rows)row.included=!manual.has(row.i);
  run.summary=summarizeIntervals(run.intervals);
  return run;
}
function zNumber(z){
  return compactP(z);
}
function updateZControls(){
  const button=el('auto-z');
  button.setAttribute('aria-pressed',String(autoZ));
  button.textContent='Автоисключение · '+(autoZ?'вкл.':'выкл.');
  button.onclick=()=>{
    autoZ=!autoZ;
    try{localStorage.setItem('acid-auto-z',autoZ?'on':'off')}catch{}
    refresh();
  };
}
function seriesColor(index){return 'hsl('+Math.round(index*137.508%360)+' 63% 34%)';}
const qualityColors=[
  ['#edf2f6','#c9d6e0'],
  ['#fff3d2','#d6aa42'],
  ['#ffe3df','#d77d70'],
  ['#dcf3e8','#70af91']
];
function seriesQuality(run){
  const {intervals,summary}=run;
  if(!summary.count)return {color:0,message:'Нет пригодных интервалов для оценки.'};
  const problems=[];
  if([...intervals.values()].some(p=>p.p<=0))problems.push('есть неположительная P');
  if([...intervals.values()].some(p=>p.outside))problems.push('есть экстраполяция');
  if(summary.cv>20)problems.push('CV выше 20%');
  if(problems.length)return {color:2,message:'Стоит проверить серию: '+problems.join(', ')+'.'};
  if(summary.count<3)return {color:1,message:'Мало интервалов для предварительной оценки.'};
  return {color:3,message:'По показанным признакам явных предупреждений нет.'};
}
function paintHeaderOption(button,active,qualities,description){
  const quality=qualities.includes(2)?2:qualities.includes(1)?1:qualities.includes(3)?3:0;
  const [background,border]=qualityColors[quality];
  const status=description??['Нет пригодных интервалов','Мало интервалов','Есть данные для проверки','Нет явных предупреждений'][quality];
  button.style.setProperty('--tab-color',background);
  button.style.setProperty('--tab-border',border);
  button.setAttribute('aria-pressed',String(active));
  button.title=status;
  button.setAttribute('aria-description',status);
}
function headerRuns(name,acidName,cal){
  return seriesIndices(name,acidName).map(index=>({
    index,run:comparisonRun(cal,name,index,acidName)
  }));
}
function seriesCVColor({count,cv}){
  if(!count)return 0;
  if(!Number.isFinite(cv))return 1;
  return cv<=15?3:cv<=20?1:2;
}
function paintHeaderTabs(cal){
  const current=headerRuns(carrier,acid,cal);
  const colors=(groups,name)=>selectedReproGroups(groups,new Set(excludedFromRepro(name,acid))).map(({run})=>seriesQuality(run).color);
  for(const button of el('carrier-tabs').children){
    const name=button.dataset.key;
    paintHeaderOption(button,name===carrier,colors(name===carrier?current:headerRuns(name,acid,cal),name));
  }
  for(const button of el('acid-tabs').children){
    const name=button.dataset.key;
    const groups=name===acid?current:headerRuns(carrier,name,calibration(name));
    const selected=selectedReproGroups(groups,new Set(excludedFromRepro(carrier,name)));
    const stats=reproducibilityStats(selected.map(({run})=>run.summary.mean));
    const status=Number.isFinite(stats.cv)?'Межсерийный CV '+compactPercent(stats.cv)+'%':
      stats.count===0?'Нет выбранных серий с данными':'Межсерийный CV недоступен';
    paintHeaderOption(button,name===acid,[seriesCVColor(stats)],status);
  }
  const seriesColors=new Map(current.map(({index,run})=>{
    const {count,cv}=run.summary;
    const color=seriesCVColor({count,cv});
    return [index,{color,cv}];
  }));
  for(const button of el('series-tabs').children){
    const index=Number(button.dataset.key);
    const entry=seriesColors.get(index);
    const label=Number.isFinite(entry?.cv)?'Внутрисерийный CV '+compactPercent(entry.cv)+'%':'Внутрисерийный CV недоступен';
    paintHeaderOption(button,index===series,[entry?.color??0],label);
  }
  return current;
}
let comparisonSelection=null;
function showComparison(groups){
  const excludedSeries=new Set(excludedFromRepro());
  const active=selectedReproGroups(groups,excludedSeries);
  if(excludedSeries.has(comparisonSelection?.index))comparisonSelection=null;
  updateZControls();
  const plot=el('comparison-plot');
  if(plot.nextElementSibling?.classList.contains('legend'))plot.nextElementSibling.remove();
  plot.replaceChildren();
  const mode=gradientModes[selectedGradientMode];
  el('comparison-mode').textContent=mode.label;
  el('comparison-cv').replaceChildren(...active.map(({index,run})=>{
    const cv=run.summary.cv;
    const badge=node('span','Серия '+(index+1)+' · CV '+(Number.isFinite(cv)?compactPercent(cv)+'%':'—'));
    badge.className='metric';badge.title='Внутрисерийный коэффициент вариации';
    return badge;
  }));
  const lines=active.map(({index,run})=>{
    const series={label:'Серия '+(index+1)+' · R² '+fmt(intervalTrendR2(run),3),color:seriesColor(index),
      dash:(4+2*(index%6))+' '+(3+2*Math.floor(index/6))};
    const points=Array.from(run.intervals.values(),p=>({...p,y:p.p,series,comparisonIndex:index}));
    return {series,points};
  });
  const points=lines.flatMap(line=>line.points);

  const references=lines.flatMap(({series,points})=>{
    const index=points[0].comparisonIndex;
    if(excludedSeries.has(index))return [];
    const values=points.filter(p=>!p.excluded&&Number.isFinite(p.x)&&Number.isFinite(p.y)).map(p=>p.y);
    if(!values.length)return [];
    const center=medianComparison?seriesMedian(values):values.reduce((sum,value)=>sum+value,0)/values.length;
    const statistic=medianComparison?'медиана':'среднее арифметическое';
    return Number.isFinite(center)?[{index,value:center,count:values.length,color:series.color,
      label:'Серия '+(index+1)+': '+statistic+' '+compactP(center,'см/с')}]:[];
  });
  renderHexPlot(plot,{
    points,references,series:lines.map(line=>line.series),xlabel:permeabilityTimeLabel(selectedGradientMode),
    onSelect:point=>{
      comparisonSelection={index:point.comparisonIndex,row:point.i};
      showComparisonPoint(groups);
      el('comparison-tables').querySelector('tr[data-selected=true]')?.scrollIntoView({block:'nearest'});
    }
  },'P, см/с');
  el('comparison-tables').replaceChildren(...groups.map(({index,run})=>comparisonTable(index,run)));
  showComparisonPoint(groups);
  showReproducibility(groups);
}
function comparisonTable(index,run){
  const section=node('section');section.className='comparison-series';section.dataset.index=index;
  section.style.setProperty('--series-color',seriesColor(index));
  const head=node('div');head.className='card-head formula-card-header';
  const title=node('h3','Серия '+(index+1));title.className='series-label';
  const enabled=!excludedFromRepro().includes(index);
  const toggle=node('input');toggle.type='checkbox';toggle.className='series-toggle';
  toggle.checked=enabled&&run.summary.count>0;
  toggle.disabled=!run.summary.count;
  toggle.setAttribute('aria-label','Учитывать серию '+(index+1));
  toggle.onchange=()=>{
    const focused=document.activeElement===toggle;
    const picker=el('repro-series').querySelector('input[data-index="'+index+'"]');
    if(picker&&picker.checked!==toggle.checked)picker.click();
    if(focused)el('comparison-tables').querySelector('[data-index="'+index+'"] .series-toggle')?.focus({preventScroll:true});
  };
  const label=node('label');label.className='series-switch';
  label.append(toggle,node('span',!run.summary.count?'Нет интервалов':enabled?'Учитывать':'Исключена'));
  section.classList.toggle('series-off',!enabled);
  head.append(title,label);
  const source=runs()[index]?.source;
  if(source)head.append(Object.assign(node('small',source),{className:'series-source'}));
  const scroller=node('div');scroller.className='scroller';
  const table=node('table');table.className='comparison-series-table';
  table.setAttribute('aria-label','Замеры серии '+(index+1));
  const headers=['t, мин','Pᵢ, см/с','Учёт'];
  const heading=table.createTHead().insertRow();
  heading.append(...headers.map(label=>{const cell=node('th',label);cell.scope='col';return cell;}));
  const body=table.createTBody();
  const rows=[...run.allIntervals.values()];
  const ordered=run.rows.filter(row=>Number.isFinite(row.t)&&row.t>=0).sort((a,b)=>a.t-b.t);
  for(const row of run.rows.filter(row=>!row.included&&!run.allIntervals.has(row.i))){
    const position=ordered.indexOf(row);
    const start=ordered[position-1];
    const x=start&&run.mode!=='direct'?start.t+(row.t-start.t)/2:row.t;
    rows.push({i:row.i,x,excluded:true});
  }
  rows.sort((a,b)=>(a.x??Infinity)-(b.x??Infinity));
  for(const interval of rows){
    const tr=body.insertRow();
    tr.dataset.row=interval.i;
    tr.dataset.excluded=String(Boolean(interval.excluded));
    tr.title=interval.span??'Точка интервала исключена';
    const time=node('th',fmt(interval.x));time.scope='row';
    tr.append(time,node('td',compactP(interval.p)));
    const include=node('input');include.type='checkbox';include.checked=enabled&&!interval.excluded;include.disabled=!enabled;
    include.setAttribute('aria-label','Учитывать точку для интервала до замера '+(interval.i+1)+' в серии '+(index+1));
    include.onchange=()=>{
      const focused=document.activeElement===include;
      if(autoZ&&interval.flag){
        if(include.checked)keptZ.add(interval.keepKey);
        else keptZ.delete(interval.keepKey);
        if(!interval.manual)refresh();
        else setPointIncluded(index,interval.i,true);
      }else setPointIncluded(index,interval.i,include.checked);
      if(focused)el('comparison-tables').querySelector('[data-index="'+index+'"] [data-row="'+interval.i+'"] input')?.focus({preventScroll:true});
    };
    tr.insertCell().append(include);
  }
  if(!rows.length){
    const cell=body.insertRow().insertCell();cell.colSpan=headers.length;cell.textContent='Нет точек на графике.';
  }
  scroller.append(table);
  section.append(head,scroller);
  return section;
}
function showComparisonPoint(groups){
  const index=comparisonSelection?.index,row=comparisonSelection?.row;
  const interval=groups.find(group=>group.index===index)?.run.intervals.get(row);
  for(const point of el('comparison-plot').querySelectorAll('[data-row]')){
    point.setAttribute('aria-pressed',String(Boolean(interval)&&Number(point.dataset.comparisonIndex)===index&&Number(point.dataset.row)===row));
  }
  for(const tr of el('comparison-tables').querySelectorAll('[data-row]')){
    tr.dataset.selected=String(Boolean(interval)&&Number(tr.closest('[data-index]').dataset.index)===index&&Number(tr.dataset.row)===row);
  }
  const detail=el('comparison-point');
  detail.hidden=!interval;
  detail.textContent=interval?'Серия '+(index+1)+' · '+interval.span+' · Pᵢ '+compactP(interval.p,'см/с'):'';
}
