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
function paintCarrierTabs(cal){
  const comparison=[];
  [...el('carrier-tabs').children].forEach((button,i)=>{
    const name=carriers[i];
    const qualities=seriesIndices(name).map(index=>{
      const run=permeability(cal,selectedGradientMode,name,index);
      if(name===carrier)comparison.push({index,run});
      return seriesQuality(run).color;
    });
    const quality=qualities.includes(2)?2:qualities.includes(1)?1:qualities.includes(3)?3:0;
    const [background,border]=qualityColors[quality];
    const status=['Нет пригодных интервалов','Мало интервалов','Есть серии для проверки','Нет явных предупреждений'][quality];
    button.style.setProperty('--tab-color',background);
    button.style.setProperty('--tab-border',border);
    button.setAttribute('aria-pressed',String(name===carrier));
    button.title=status+' · '+acid;
    button.setAttribute('aria-description',status+' · '+acid);
  });
  return comparison;
}
let comparisonSelection=null;
function showComparison(groups){
  const plot=el('comparison-plot');
  if(plot.nextElementSibling?.classList.contains('legend'))plot.nextElementSibling.remove();
  plot.replaceChildren();
  const mode=gradientModes[selectedGradientMode];
  el('comparison-mode').textContent=mode.label;
  const lines=groups.filter(({run})=>run.intervals.size).map(({index,run})=>{
    const series={label:'Серия '+(index+1),color:seriesColor(index),
      dash:(4+2*(index%6))+' '+(3+2*Math.floor(index/6))};
    const points=Array.from(run.intervals.values(),p=>({...p,y:p.p,series,comparisonIndex:index}));
    return {series,points};
  });
  renderHexPlot(plot,{
    points:lines.flatMap(line=>line.points),series:lines.map(line=>line.series),xlabel:permeabilityTimeLabel(selectedGradientMode),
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
  const remove=node('button','Удалить');remove.className='action';remove.type='button';
  remove.setAttribute('aria-label','Удалить серию '+(index+1));
  remove.onclick=()=>removeSeries(index);
  const title=node('h3','Серия '+(index+1));title.className='series-label';
  head.append(title,remove);
  const scroller=node('div');scroller.className='scroller';
  const table=node('table');table.className='comparison-series-table';
  table.setAttribute('aria-label','Замеры серии '+(index+1));
  const headers=['t, мин','Pᵢ, см/с','Учёт'];
  const heading=table.createTHead().insertRow();
  heading.append(...headers.map(label=>{const cell=node('th',label);cell.scope='col';return cell;}));
  const body=table.createTBody();
  const rows=[...run.intervals.values()];
  const ordered=run.rows.filter(row=>Number.isFinite(row.t)&&row.t>=0).sort((a,b)=>a.t-b.t);
  for(const row of run.rows.filter(row=>!row.included)){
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
    tr.append(time,node('td',fmt(interval.p)));
    const include=node('input');include.type='checkbox';include.checked=!interval.excluded;
    include.setAttribute('aria-label','Учитывать точку для интервала до замера '+(interval.i+1)+' в серии '+(index+1));
    include.onchange=()=>{
      const focused=document.activeElement===include;
      setPointIncluded(index,interval.i,include.checked);
      if(focused)el('comparison-tables').querySelector('[data-index="'+index+'"] [data-row="'+interval.i+'"] input')?.focus({preventScroll:true});
    };
    tr.insertCell().append(include);
  }
  if(!rows.length){
    const cell=body.insertRow().insertCell();cell.colSpan=headers.length;cell.textContent='Нет точек на графике.';
  }
  scroller.append(table);
  const {count,mean,sd,cv}=run.summary;
  const note=node('p','Интервалы '+count+' · Среднее P '+formulaValue(mean,'см/с')+' · SD '+formulaValue(sd,'см/с')+' · CV '+formulaValue(cv,'%')+'. '+seriesQuality(run).message);
  note.className='hex-foot';
  section.append(head,scroller);
  section.append(note);
  return section;
}
function showComparisonPoint(groups){
  const index=comparisonSelection?.index,row=comparisonSelection?.row;
  const interval=groups.find(group=>group.index===index)?.run.intervals.get(row);
  for(const point of el('comparison-plot').querySelectorAll('[data-row]')){
    point.setAttribute('aria-pressed',String(Boolean(interval)&&Number(point.dataset.comparisonIndex)===index&&Number(point.dataset.row)===row));
  }
  for(const tr of el('comparison-tables').querySelectorAll('[data-row]')){
    tr.dataset.selected=String(Number(tr.closest('[data-index]').dataset.index)===index&&Number(tr.dataset.row)===row);
  }
  el('comparison-point').textContent=interval?
    'Серия '+(index+1)+' · '+interval.span+' · Pᵢ '+formulaValue(interval.p,'см/с'):
    'Снятие галочки исключает только точку выбранного интервала.';
}
