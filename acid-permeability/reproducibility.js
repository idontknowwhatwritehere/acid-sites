function seriesMedian(values){
  const v=values.filter(Number.isFinite).sort((a,b)=>a-b);
  const mid=Math.floor(v.length/2);
  return !v.length?null:v.length%2?v[mid]:(v[mid-1]+v[mid])/2;
}
let medianComparison=false;
try{medianComparison=localStorage.getItem('acid-comparison-center')==='median'}catch{}
function setupCenter(){
  const controls=document.getElementById('center-controls');
  if(!controls)return;
  for(const button of controls.querySelectorAll('button')){
    const median=button.dataset.center==='median';
    button.setAttribute('aria-pressed',String(median===medianComparison));
    button.onclick=()=>{
      medianComparison=median;
      try{localStorage.setItem('acid-comparison-center',median?'median':'mean')}catch{}
      setupCenter();
      el('mode-settings').open=false;
      el('mode-settings-button').focus();
      if(view==='comparison')refresh();
    };
  }
}
setupCenter();
const defaultReproLimits={excellent:5,good:10,acceptable:15,low:20,within:20};
const convergenceLabels=['Отличная','Хорошая','Удовлетворительная','Низкая','Неудовлетворительная'];
// Квантили t(0,975) для 1–30 степеней свободы. При больших df — разложение по 1/df.
const t975=[12.7062,4.30265,3.18245,2.77645,2.57058,2.44691,2.36462,2.306,2.26216,2.22814,
  2.201,2.179,2.160,2.145,2.131,2.120,2.110,2.101,2.093,2.086,2.080,2.074,2.069,2.064,
  2.060,2.056,2.052,2.048,2.045,2.042];
function tCritical95(df){
  if(df<=t975.length)return t975[df-1];
  const z=1.95996398454;
  return z+(z**3+z)/(4*df)+(5*z**5+16*z**3+3*z)/(96*df**2)+
    (3*z**7+19*z**5+17*z**3-15*z)/(384*df**3);
}
function reproducibilityStats(means){
  const stats=summarizeValues(means);
  const margin=stats.count>1?tCritical95(stats.count-1)*stats.sd/Math.sqrt(stats.count):null;
  return {...stats,ci:margin===null?null:[stats.mean-margin,stats.mean+margin]};
}
function convergenceRating(cv,limits){
  if(!Number.isFinite(cv))return '—';
  const grade=[limits.excellent,limits.good,limits.acceptable,limits.low].findIndex(limit=>cv<=limit);
  return convergenceLabels[grade<0?4:grade];
}
function excludedFromRepro(name=carrier,acidName=acid){return carrierData(name).reproExcluded?.[acidName]??[];}
function selectedReproGroups(groups,excluded){
  return groups.filter(({index,run})=>!excluded.has(index)&&run.summary.count>0);
}
function renderMedianSteps(groups){
  const host=el('median-steps');
  if(!host)return;
  host.replaceChildren();
  const values=groups.map(({index,run})=>({index,p:run.summary.mean}))
    .filter(v=>Number.isFinite(v.p)).sort((a,b)=>a.p-b.p||a.index-b.index);
  const n=values.length;
  host.hidden=!n;
  if(!n)return;
  const left=Math.floor((n-1)/2),right=Math.floor(n/2);
  const median=seriesMedian(values.map(v=>v.p));
  const exponent=Math.floor(Math.log10(Math.abs(median)||Math.max(...values.map(v=>Math.abs(v.p)))||1));
  const scale=10**exponent;
  const display=p=>fmt(p/scale,3);
  const title=node('div');title.className='median-heading';
  const unit=node('span','P, ×10');unit.append(node('sup',String(exponent).replace('-','−')),' см/с');
  title.append(node('strong','Медиана средних значений серий'),unit);
  const list=node('ol');list.setAttribute('aria-label','Средние P по возрастанию');
  values.forEach(({index,p},i)=>{
    const item=node('li');
    const chosen=i===left||i===right;
    item.dataset.middle=String(chosen);
    const label=node('span','Серия '+(index+1));
    const dot=node('i');dot.style.background=seriesColor(index);label.prepend(dot);
    item.append(label,node('b',display(p)));
    if(chosen)item.setAttribute('aria-label',label.textContent+', '+display(p)+', центральное значение');
    list.append(item);
  });
  const result=node('div');result.className='median-result';
  const a=values[left],b=values[right];
  const lead=n===1?'Одна серия':left===right?'В центре серия '+(a.index+1):'В центре серии '+(a.index+1)+' и '+(b.index+1);
  result.append(node('span',lead),node('strong',left===right?'Медиана = '+display(median):
    'Медиана = ('+display(a.p)+' + '+display(b.p)+') / 2 × 10'+String(exponent).replace(/./g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹⁻'['0123456789-'.indexOf(c)])+' ≈ '+display(median)));
  const power=node('sup',String(exponent).replace('-','−'));
  result.lastChild.append(' × 10',power,' см/с');
  if(left!==right)result.title='Расчёт выполнен до округления средних значений.';
  host.append(title,list,result);
}
function showReproducibility(groups){
  const limits=defaultReproLimits;
  const excluded=new Set(excludedFromRepro());
  const selectedGroups=selectedReproGroups(groups,excluded);
  const stats=reproducibilityStats(selectedGroups.map(({run})=>run.summary.mean));
  renderMedianSteps(selectedGroups);
  const means=selectedGroups.map(({run})=>run.summary.mean);
  const center=medianComparison?seriesMedian(means):stats.mean;
  const mad=means.length>1?seriesMedian(means.map(p=>Math.abs(p-center))):null;
  const spread=medianComparison?mad:stats.sd;
  const picker=el('repro-series');
  picker.replaceChildren(...groups.map(({index,run})=>{
    const label=node('label'), input=node('input');
    const name=node('span','Серия '+(index+1)+(run.summary.count?'':' · нет интервалов'));
    name.className='series-label';name.style.setProperty('--series-color',seriesColor(index));
    input.type='checkbox';input.checked=!excluded.has(index)&&run.summary.count>0;
    input.disabled=run.summary.count===0;
    input.dataset.index=index;
    label.append(input,name);
    input.onchange=()=>{
      const focused=document.activeElement===input;
      if(input.checked)excluded.delete(index);
      else excluded.add(index);
      const settings=(carrierData(carrier).reproExcluded??=Object.create(null));
      Object.defineProperty(settings,acid,{value:[...excluded],enumerable:true,writable:true,configurable:true});
      save();refresh();
      if(focused)picker.querySelector('[data-index="'+index+'"]')?.focus({preventScroll:true});
    };
    return label;
  }));
  if(!groups.length)picker.append(node('span','Нет серий для выбранной кислоты.'));
  const meanSd=compactPair(stats.mean,stats.sd);
  const cv=compactPercent(stats.cv),convergence=convergenceRating(stats.cv,limits);
  const label=medianComparison?'Медиана средних серий':'Итоговая P ± SD';
  const result=medianComparison?compactP(center,'см/с'):meanSd;
  el('comparison-summary-value').previousElementSibling.textContent=label;
  el('comparison-summary-value').textContent=result;
  const legend=el('repro-key').children;
  legend[0].lastChild.textContent=medianComparison?' ± MAD':' ± межсерийное SD';
  legend[0].hidden=spread===null;
  legend[1].lastChild.textContent=medianComparison?' Медиана средних серий':' Общее среднее';
  el('comparison-summary-cv').textContent=cv;
  el('comparison-summary-convergence').textContent=convergence;
  const ci=stats.ci?compactP(stats.ci[0])+' … '+compactP(stats.ci[1],'см/с'):'—';
  el('repro-stats').replaceChildren(...[
    ['Серий в расчёте',stats.count],[label,result],['Межсерийный CV, %',cv],
    medianComparison?['MAD',compactP(mad,'см/с')]:['95% ДИ',ci],['Сходимость',convergence,Number.isFinite(stats.cv)?(stats.cv<=limits.acceptable?'green':stats.cv<=limits.low?'amber':'red'):null]
  ].map(([label,value,color])=>{const box=node('div');if(color)box.dataset.convergence=color;box.append(node('dt',label),node('dd',value));return box;}));
  drawReproPlot(selectedGroups,{mean:center,sd:spread});
  drawReproDeviations(groups,center);
  const extrapolated=selectedGroups.filter(({run})=>[...run.intervals.values()].some(p=>p.outside));
  const high=selectedGroups.filter(({run})=>run.summary.cv>limits.within);
  const extrapolation=el('repro-extrapolation'),highCV=el('repro-high-cv');
  extrapolation.hidden=!extrapolated.length;
  extrapolation.textContent=extrapolated.length?'Экстраполяция: '+extrapolated.map(({index})=>'серия '+(index+1)).join(', ')+'.':'';
  highCV.hidden=!high.length;
  highCV.textContent=high.length?'Высокий внутрисерийный CV: '+high.map(({index,run})=>'серия '+(index+1)+' ('+compactPercent(run.summary.cv)+'%)').join(', ')+'.':'';

}
function drawReproDeviations(groups,mean){
  const host=el('repro-deviations');
  host.replaceChildren();
  if(!groups.length)return;
  const table=node('table');table.className='comparison-series-table';
  table.setAttribute('aria-label','Отклонения средних проницаемостей серий');
  const header=table.createTHead().insertRow();
  for(const label of ['Учёт','Серия','Среднее P, см/с','Внутрисерийное SD, см/с',medianComparison?'От медианы, %':'От среднего, %']){
    const th=node('th',label);th.scope='col';header.append(th);
  }
  const body=table.createTBody();
  for(const {index,run} of groups){
    const tr=body.insertRow(),th=node('th','Серия '+(index+1));th.scope='row';
    th.className='series-label';th.style.setProperty('--series-color',seriesColor(index));
    const source=el('repro-series').querySelector('input[data-index="'+index+'"]');
    const toggle=node('input');
    toggle.type='checkbox';
    toggle.className='series-toggle';
    toggle.dataset.index=index;
    toggle.checked=source.checked;
    toggle.disabled=source.disabled;
    toggle.setAttribute('aria-label','Включить серию '+(index+1)+' в расчёт');
    toggle.onchange=()=>{
      const focused=document.activeElement===toggle;
      if(source.checked!==toggle.checked)source.click();
      if(focused)host.querySelector('input[data-index="'+index+'"]')?.focus({preventScroll:true});
    };
    tr.dataset.off=String(!toggle.checked);
    tr.insertCell().append(toggle);
    const delta=!toggle.checked||!Number.isFinite(mean)||mean===0?null:100*(run.summary.mean-mean)/Math.abs(mean);
    tr.append(th,node('td',compactP(run.summary.mean)),node('td',compactP(run.summary.sd)),
      node('td',delta>0?'+'+compactPercent(delta):compactPercent(delta)));
  }
  host.append(table);
}
function drawReproPlot(groups,stats){
  const host=el('repro-chart');
  host.replaceChildren();
  const key=el('repro-key');
  key.hidden=!groups.length;
  if(!groups.length){
    host.append(node('p','Выберите серию с рассчитанной проницаемостью.'));
    return;
  }
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  const width=Math.max(640,130+groups.length*64),left=112,right=width-22,top=20,bottom=215;
  svg.setAttribute('viewBox','0 0 '+width+' 270');
  svg.classList.add('plot');
  svg.style.minWidth=Math.max(370,groups.length*48+80)+'px';
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',medianComparison?'Средние серий, медиана и полоса MAD':'Средние проницаемости серий, внутрисерийные планки SD и межсерийная полоса SD');
  const draw=(tag,attrs,text,parent=svg)=>{
    const element=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs))element.setAttribute(key,value);
    if(text!==undefined)element.textContent=text;
    parent.append(element);
    return element;
  };
  const values=groups.flatMap(({run})=>[run.summary.mean-(run.summary.sd??0),run.summary.mean+(run.summary.sd??0)]);
  values.push(stats.mean-(stats.sd??0),stats.mean+(stats.sd??0));
  const axis=comparisonAxis(values);
  const min=Math.min(...values),max=Math.max(...values),pad=(max-min||Math.abs(max)||1)*0.08;
  const low=min-pad,high=max+pad;
  const x=i=>left+(i+0.5)*(right-left)/groups.length;
  const y=v=>bottom-(v-low)*(bottom-top)/(high-low);
  if(stats.sd!==null)draw('rect',{x:left,y:y(stats.mean+stats.sd),width:right-left,
    height:y(stats.mean-stats.sd)-y(stats.mean+stats.sd),fill:'#d9eee8'});
  for(let j=0;j<=4;j++){
    const value=low+j*(high-low)/4,height=y(value);
    draw('line',{x1:left,x2:right,y1:height,y2:height,class:'grid'});
    draw('text',{x:left-9,y:height+4,'text-anchor':'end'},axis.tick(value));
  }
  draw('path',{class:'axis',fill:'none',d:'M'+left+' '+top+'V'+bottom+'H'+right});
  draw('line',{x1:left,x2:right,y1:y(stats.mean),y2:y(stats.mean),stroke:'#087c71','stroke-width':2});
  groups.forEach(({index,run},i)=>{
    const cx=x(i),cy=y(run.summary.mean),sd=run.summary.sd,color=seriesColor(index);
    const g=draw('g',{});
    draw('title',{},'Серия '+(index+1)+' · '+compactPair(run.summary.mean,sd),g);
    if(sd!==null){
      const a=y(run.summary.mean-sd),b=y(run.summary.mean+sd);
      draw('path',{d:'M'+cx+' '+a+'V'+b+'M'+(cx-6)+' '+a+'h12M'+(cx-6)+' '+b+'h12',
        fill:'none',stroke:color,'stroke-width':2},undefined,g);
    }
    draw('circle',{cx,cy,r:5,fill:color},undefined,g);
    draw('text',{x:cx,y:bottom+18,'text-anchor':'middle',style:'fill:'+color},String(index+1));
  });
  draw('text',{x:(left+right)/2,y:259,'text-anchor':'middle',class:'axis-label'},'Серия');
  draw('text',{transform:'translate(20 120) rotate(-90)','text-anchor':'middle',class:'axis-label'},axis.label);
  host.append(svg);
}
