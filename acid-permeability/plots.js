const hexPlots=[
  ['convergence','Сближение концентраций Cп и Cд','Концентрация, ммоль/л','Расстояние между линиями показывает разность Cд − Cп. Нажмите на точку, чтобы выбрать строку таблицы.'],
  ['conductivity','Электропроводность без фона (κ − κ₀)(t)','κ − κ₀, мкСм/см','Из каждого показания прибора вычтен фон воды κ₀.'],
  ['receiver','Концентрация приёмника Cп(t)','Cп, моль/л','Обратный расчёт по калибровке выбранной кислоты.'],
  ['donor','Концентрация донора Cд(t)','Cд, моль/л','Концентрация в отдающей фазе по балансу вещества.'],
  ['delta','Разность концентраций ΔC(t)','ΔC, ммоль/л','Разность Cд − Cп.'],
  ['intervalP','Интервальная проницаемость P(t)','P, см/с',''],
  ['flux','Поток через мембрану J(t)','J, моль/(м²·мин)','Средний поток по изменению концентрации приёмника между замерами. По оси времени — середина интервала.'],
  ['fraction','Степень переноса E(t)','E, %','Доля начального количества кислоты в доноре, перешедшая в приёмник.'],
  ['moles','Перенесённое вещество n(t)','n, моль','Прирост количества кислоты в приёмнике относительно начала опыта.'],
  ['fluxDelta','Поток J(ΔC)','J, моль/(м²·мин)','Для каждого интервала по X — логарифмическое среднее начальной и конечной ΔC, по Y — средний поток.'],
];
const concentrationSeries=[
  {key:'receiver',label:'Cп · Приёмник',color:'#1c5395',dash:''},
  {key:'donor',label:'Cд · Донор',color:'#087c71',dash:'7 4'}
];
function plotNumber(value){
  return Number.isFinite(value)&&value!==0&&(Math.abs(value)<0.001||Math.abs(value)>=10000)?sci(value):fmt(value,4);
}
function intervalTrendR2(run){
  return fit(Array.from(run.intervals.values(),({x,p})=>({x,y:p})))?.r2??null;
}
function permeabilityTimeLabel(mode){
  return mode==='direct'?'Время конечного замера, мин':'Середина интервала, мин';
}
function hexPlotData(run,id,blank){
  const time='Время, мин';
  const samples=key=>run.rows.filter(r=>r.included&&r.t>=0&&Number.isFinite(r.t)&&Number.isFinite(r[key])&&r.raw>=0)
    .map(r=>({i:r.i,x:r.t,y:r[key],outside:key!=='raw'&&r.outside}));
  if(id==='convergence')return {xlabel:time,series:concentrationSeries,
    points:concentrationSeries.flatMap(series=>samples(series.key).map(p=>({...p,y:millimolar(p.y),series})))};
  if(id==='conductivity')return {points:samples('raw').map(p=>({...p,y:p.y-blank})),xlabel:time};
  const basic={receiver:'receiver',donor:'donor',moles:'transferred'};
  if(id==='delta')return {points:samples('delta').map(p=>({...p,y:millimolar(p.y)})),xlabel:time};
  if(Object.hasOwn(basic,id))return {points:samples(basic[id]),xlabel:time};
  if(id==='fraction')return {points:samples('transferred').map(p=>({...p,y:100*p.y/(run.vd/1000*run.cd)})),xlabel:time};
  return {points:Array.from(run.intervals.values(),interval=>({
    ...interval,x:id==='fluxDelta'?interval.gradient:id==='intervalP'?interval.x:interval.midpoint,y:id==='intervalP'?interval.p:interval.flux
  })),xlabel:id==='fluxDelta'?'Средняя ΔC, ммоль/л':id==='intervalP'?permeabilityTimeLabel(run.mode):time};
}
function showHexPlot(cal,run,isCal){
  const main=el('plot'),other=el('other-plots');
  el('plot-title').textContent=isCal?'График калибровки':'Проницаемость';
  main.replaceChildren();
  other.replaceChildren();
  other.hidden=isCal;
  if(isCal){
    const graph=node('div');graph.className='plot-wrap';
    main.append(graph);
    renderHexPlot(graph,{points:cal.points,line:cal.line,
      xlabel:cal.lambdas?'κ расчётная, мкСм/см':'[H⁺], мкмоль/л'},'κ − κ₀, мкСм/см');
    return;
  }
  const panel=(id,card=false)=>{
    const [,title,ylabel,note]=hexPlots.find(([value])=>value===id);
    const article=node('article');article.className=card?'card hex-plot-panel':'hex-plot-panel';
    const graph=node('div');graph.className='plot-wrap';
    const context=id==='intervalP'?gradientModes[run.mode].description+' R² линейного тренда: '+fmt(intervalTrendR2(run),6)+'.':'';
    const description=node('p',context+note);description.className='hex-foot';
    article.append(node('h3',title),graph,description);
    renderHexPlot(graph,hexPlotData(run,id,cal.blank),ylabel);
    return article;
  };
  main.append(panel('intervalP'));
  const section=node('section');section.className='hex-plot-group';
  const grid=node('div');grid.className='hex-plot-grid';
  const ids=run.mode==='exponential'?['conductivity','receiver','donor','moles','fraction','flux','fluxDelta']:['flux'];
  grid.append(...['convergence','delta',...ids].map(id=>panel(id,true)));
  section.append(node('h2','Измерения и перенос'),grid);
  other.append(section);
}
function renderHexPlot(host,{points,line,references=[],xlabel,series=[],onSelect=point=>choose(point.i)},ylabel){
  const valid=points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(!valid.length){const p=node('p','Недостаточно пригодных точек для этого графика.');p.className='plot-empty';host.append(p);return;}
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  const compare=host.id==='comparison-plot';
  const axis=compare?comparisonAxis(valid.map(p=>p.y)):{label:ylabel,tick:plotNumber};
  svg.setAttribute('viewBox','0 0 680 330');svg.setAttribute('aria-label',compare?'Проницаемость по сериям':ylabel+' — '+xlabel);svg.classList.add('plot');
  function draw(tag,attrs,label){
    const e=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value);
    if(label!==undefined)e.textContent=label;svg.append(e);return e;
  }
  const xmin=Math.min(0,...valid.map(p=>p.x));
  const xmax=Math.max(xmin+1e-14,...valid.map(p=>p.x))*1.05;
  const lineY=line?[line.a*xmin+line.b,line.a*xmax+line.b]:[];
  const ymin=Math.min(0,...valid.map(p=>p.y),...lineY),ymax=Math.max(0,...valid.map(p=>p.y),...lineY);
  const spread=ymax-ymin||1,lo=ymin-spread*.04,hi=ymax+spread*.06;
  const x=v=>103+(v-xmin)*547/(xmax-xmin),y=v=>268-(v-lo)*243/(hi-lo);
  for(let j=0;j<=5;j++){
    const u=xmin+(xmax-xmin)*j/5,v=lo+(hi-lo)*j/5;
    draw('path',{class:'grid',d:'M'+x(u)+' 25V268 M103 '+y(v)+'H650'});
    draw('text',{x:x(u),y:289,'text-anchor':'middle'},plotNumber(u));
    draw('text',{x:97,y:y(v)+4,'text-anchor':'end'},axis.tick(v));
  }
  draw('path',{class:'axis',fill:'none',d:'M103 25V268H650'});
  if(line)draw('line',{class:'trend',x1:x(xmin),y1:y(lineY[0]),x2:x(xmax),y2:y(lineY[1])});
  for(const item of series){
    const samples=valid.filter(p=>!p.excluded&&p.series===item).sort((a,b)=>a.x-b.x);
    if(samples.length>1)draw('polyline',{points:samples.map(p=>x(p.x)+','+y(p.y)).join(' '),
      fill:'none',stroke:item.color,'stroke-width':2,'stroke-dasharray':item.dash});
  }
  for(const ref of references){
    const cy=y(ref.value);
    const medianLine=draw('line',{x1:103,x2:650,y1:cy,y2:cy,stroke:ref.color,'stroke-width':3,
      'stroke-dasharray':'9 5','data-median-value':ref.value,'data-series-index':ref.index});
    const tip=document.createElementNS(ns,'title');tip.textContent=ref.label;medianLine.append(tip);
  }
  for(const p of valid){
    const label=[p.i===undefined?'':('Строка '+(p.i+1)),p.span,p.series?.label,xlabel+' '+plotNumber(p.x),ylabel+' '+(compare?compactP(p.y):plotNumber(p.y)),p.outside?'Экстраполяция':'',p.zInfo].filter(Boolean).join(' · ');
    const attrs={class:'hex-plot-point',cx:x(p.x),cy:y(p.y),r:5,fill:p.series?.color??(p.outside?'#d96913':'#1c5395'),'aria-label':label};
    if(p.i!==undefined)Object.assign(attrs,{tabindex:0,role:'button','data-row':p.i});
    if(p.comparisonIndex!==undefined)attrs['data-comparison-index']=p.comparisonIndex;
    const dot=draw('circle',attrs);
    const tip=document.createElementNS(ns,'title');tip.textContent=label;dot.append(tip);
    if(p.i!==undefined){
      dot.onclick=()=>onSelect(p);
      dot.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(p);}};
    }
  }
  draw('text',{class:'axis-label',x:365,y:319,'text-anchor':'middle'},xlabel);
  draw('text',{class:'axis-label',x:19,y:151,transform:'rotate(-90 19 151)','text-anchor':'middle'},axis.label);
  host.append(svg);
  if(series.length){
    const legend=node('div');legend.className='legend';
    for(const item of series){
      const entry=node('span'),mark=node('i');
      mark.className='line';mark.style.borderTop='2px '+(item.dash?'dashed':'solid')+' '+item.color;
      mark.style.background='transparent';mark.setAttribute('aria-hidden','true');
      entry.append(mark,' '+item.label);legend.append(entry);
    }
    if(!compare)for(const ref of references){
      const entry=node('span'),mark=node('i');
      mark.className='line';mark.style.borderTop='3px dashed '+ref.color;
      mark.style.background='transparent';mark.setAttribute('aria-hidden','true');
      entry.append(mark,' '+ref.label);legend.append(entry);
    }
    host.after(legend);
  }
}
