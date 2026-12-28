const excelHeader=value=>({value,style:1});
const excelFormula=(formula,value=null,style=0)=>({formula,value,style});
const excelNames=new Map();
function excelName(text){
  const base=text.replace(/[\\/*?:\[\]]/g,' ').trim().replace(/^'+|'+$/g,'')||'Лист';
  let name=base.slice(0,31).replace(/'+$/g,'');
  for(let n=2;excelNames.has(name.toLowerCase());n++){
    const tail=' '+n;
    name=base.slice(0,31-tail.length)+tail;
  }
  excelNames.set(name.toLowerCase(),true);
  return name;
}
const sheetHeaders=values=>values.map(excelHeader);
function excelAcidSheet(carrier,acid,indices,modes,cal,includeExcluded){
  const name=excelName(acid),ionic=Boolean(cal.lambdas);
  const standardX=ionic?'D':'C',standardY=ionic?'E':'D';
  const firstStandard=8,lastStandard=Math.max(firstStandard,firstStandard+cal.rows.length-1);
  const xRange=standardX+firstStandard+':'+standardX+lastStandard;
  const yRange=standardY+firstStandard+':'+standardY+lastStandard;
  const rows=[
    [excelHeader(carrier+' · '+acid)],
    [ionic?'Ионная модель: [H⁺] перенесён с сайта как значение. Для пересчёта [H⁺] после правки κ используйте сайт.':
      'Меняйте измеренные t и κ в строках серий. Интервалы берутся по порядку строк.'],
    ['Фон κ₀',cal.blank,'Наклон a',cal.line?excelFormula('SLOPE('+yRange+','+xRange+')',cal.line.a):null,
      'Пересечение b',cal.line?excelFormula('INTERCEPT('+yRange+','+xRange+')',cal.line.b):null],
    ['K₁, мкмоль/л',cal.k?.[0],'K₂, мкмоль/л',cal.k?.[1],'K₃, мкмоль/л',cal.k?.[2],
      'K воды в расчёте',cal.water?WATER.kw:0],
    ['Скрытые интервалы '+(includeExcluded?'включены в расчёт.':'исключены из расчёта. Исходные замеры сохранены.')],
    [excelHeader('Калибровочные стандарты')],
    sheetHeaders(['C, моль/л','κ, мкСм/см','[H⁺], мкмоль/л',...(ionic?['κ модели']:[]),'κ − κ₀, мкСм/см'])
  ];
  const charts=[];
  for(const [i,row] of cal.rows.entries()){
    const n=firstStandard+i;
    rows.push([row.c,row.raw,row.h,...(ionic?[row.x]:[]),
      row.raw===null?null:excelFormula('B'+n+'-$B$3',row.y)]);
  }
  if(cal.points.length){
    const points=new Map(cal.points.map(p=>[p.i,p]));
    charts.push({title:'Калибровочная прямая',xlabel:ionic?'κ модели, мкСм/см':'[H⁺], мкмоль/л',ylabel:'κ − κ₀, мкСм/см',
      series:[{name:'Стандарты',x:xlsxRef(name,standardX,firstStandard,lastStandard,cal.rows.map(p=>points.get(p.i)?.x)),
        y:xlsxRef(name,standardY,firstStandard,lastStandard,cal.rows.map(p=>points.get(p.i)?.y)),trend:true}],anchorRow:5});
    while(rows.length<27)rows.push([]);
  }
  if(!indices.length)rows.push(['Нет серий для выбранной кислоты.']);
  for(const mode of modes){
    if(!indices.length)break;
    const anchorRow=rows.length,average=mode!=='direct',series=[];
    rows.push([excelHeader(gradientModes[mode].label)]);
    for(const index of indices){
      const run=permeability(cal,mode,carrier,index,acid,{includeExcluded});
      rows.push([excelHeader('Серия '+(index+1))],
        ['Vд, мл',run.vd,'Vп, мл',run.vr,'Cд₀, ммоль/л',millimolar(run.cd),'Cп₀, ммоль/л',millimolar(run.cr),
          'A, см²',run.area],
        sheetHeaders(['t, мин','κ, мкСм/см','κ − κ₀','[H⁺], мкмоль/л','Заряд q','Cп, ммоль/л','ΔC, ммоль/л',
          'ΔCₚ, ммоль/л','Jᵢ, моль/(м²·мин)','Pᵢ, см/с',...(average?['Средняя ΔC','t графика, мин']:[])]));
      const inputs=rows.length-1,first=rows.length+1,times=[],values=[];
      const ordered=run.rows.slice().sort((a,b)=>(a.t??Infinity)-(b.t??Infinity));
      let previous=null;
      for(const row of ordered){
        const n=rows.length+1,interval=run.intervals.get(row.i),h='D'+n;
        const hValue=row.back?.h??null;
        const q=hValue&&cal.k?species(hValue,cal.k).charge:null;
        const w1='$B$4*'+h+'^2',w2='$B$4*$D$4*'+h,w3='$B$4*$D$4*$F$4';
        const oh='$H$4/'+h;
        const cells=[row.t,row.raw,
          row.raw===null?null:excelFormula('B'+n+'-$B$3',row.raw-cal.blank),
          ionic?hValue:hValue===null?null:excelFormula('(C'+n+'-$F$3)/$D$3',hValue),
          q===null?null:excelFormula('('+w1+'+2*'+w2+'+3*'+w3+')/('+h+'^3+'+w1+'+'+w2+'+'+w3+')',q),
          row.receiver===null?null:excelFormula('('+h+'-'+oh+')/(1000*E'+n+')',millimolar(row.receiver)),
          row.donor===null?null:excelFormula('$F$'+inputs+'-$D$'+inputs+'/$B$'+inputs+'*(F'+n+'-$H$'+inputs+')-F'+n,millimolar(row.delta))];
        if(interval&&previous!==null){
          const end='G'+n,start='G'+previous;
          const dt='(A'+n+'-A'+previous+')';
          cells[7]=excelFormula('F'+n+'-F'+previous,interval.receiverDelta);
          cells[8]=excelFormula('$D$'+inputs+'*H'+n+'/(100*$J$'+inputs+'*'+dt+')',interval.flux,2);
          if(average){
            const startDelta=run.rows[interval.start].delta;
            const avg=mode==='linear'||startDelta===row.delta?'AVERAGE('+start+','+end+')':
              '('+start+'-'+end+')/LN('+start+'/'+end+')';
            cells[10]=excelFormula(avg,interval.gradient);
            cells[11]=excelFormula('AVERAGE(A'+previous+',A'+n+')',interval.x);
          }
          const gradient=average?'K'+n:end;
          cells[9]=excelFormula('I'+n+'/'+gradient+'*100/60',interval.p,2);
        }
        rows.push(cells);
        times.push(interval?.x);
        values.push(interval?.p);
        if(Number.isFinite(row.t)&&row.t>=0)previous=n;
      }
      const {count,mean,sd}=run.summary;
      if(count){
        const last=rows.length,pRange='J'+first+':J'+last;
        series.push({name:'Серия '+(index+1),x:xlsxRef(name,average?'L':'A',first,last,times),
          y:xlsxRef(name,'J',first,last,values),line:true,dash:true});
        rows.push(['Средняя P, см/с',excelFormula('AVERAGE('+pRange+')',mean,2),
          'SD, см/с',count>1?excelFormula('STDEV('+pRange+')',sd,2):'—']);
      }
      if(!ordered.length)rows.push(['Нет замеров.']);
      rows.push([]);
    }
    if(series.length){
      charts.push({title:gradientModes[mode].label,xlabel:permeabilityTimeLabel(mode),ylabel:'P, см/с',series,anchorRow});
      while(rows.length<anchorRow+22)rows.push([]);
    }
  }
  return {name,rows,charts,chartColumn:modes.some(mode=>mode!=='direct')?13:12,freeze:1,
    widths:[13,16,16,18,17,18,18,19,21,17,17,18]};
}
function buildPermeabilityExcel(selection){
  excelNames.clear();
  const carrier=selection.carriers[0];
  const sheets=selection.acids.map(acid=>excelAcidSheet(carrier,acid,seriesIndices(carrier,acid).filter(i=>selection.includeExcluded||!excludedFromRepro(carrier,acid).includes(i)),
    selection.modes,calibration(acid),selection.includeExcluded??false));
  return {sheets};
}
function excelPicker(id,choices,selected){
  el(id).replaceChildren(...choices.map(([key,label])=>{
    const entry=node('label'),input=node('input');
    input.type='checkbox';input.value=key;input.checked=selected.includes(key);
    const choice=node('span');choice.className='excel-choice';
    const mark=node('span','✓');mark.className='excel-mark';mark.setAttribute('aria-hidden','true');
    choice.append(mark,node('span',label));
    entry.append(input,choice);
    return entry;
  }));
}
function initExcelExport(){
  const dialog=el('excel-dialog'),form=el('excel-form'),status=el('excel-status');
  const groups=['excel-modes','excel-carriers','excel-acids'];
  const chosen=id=>Array.from(el(id).querySelectorAll('input:checked'),input=>input.value);
  const submit=form.querySelector('[type=submit]');
  function updateDownload(){
    const counts=groups.map(id=>chosen(id).length);
    submit.disabled=counts.some(count=>!count);
    submit.textContent=counts[1]>1?'Скачать ZIP ('+counts[1]+')':'Скачать Excel';
    status.textContent=submit.disabled?'Выберите хотя бы один вариант в каждой группе.':'';
  }
  for(const button of form.querySelectorAll('[data-all]')){
    button.onclick=()=>{
      const checked=button.dataset.all==='true';
      for(const input of el(button.parentElement.dataset.picker).querySelectorAll('input'))input.checked=checked;
      updateDownload();
    };
  }
  form.onchange=updateDownload;
  el('open-excel').onclick=()=>{
    status.textContent='';
    excelPicker('excel-modes',Object.entries(gradientModes).map(([key,value])=>[key,value.label]),[selectedGradientMode]);
    excelPicker('excel-carriers',carriers.map(value=>[value,value]),[carrier]);
    excelPicker('excel-acids',acids.map(value=>[value,value]),[acid]);
    el('excel-include-excluded').checked=false;
    updateDownload();
    dialog.showModal();
  };
  el('cancel-excel').onclick=()=>dialog.close();
  form.onsubmit=event=>{
    event.preventDefault();
    const selection={modes:chosen('excel-modes'),carriers:chosen('excel-carriers'),acids:chosen('excel-acids')};
    if(Object.values(selection).some(values=>!values.length)){
      status.textContent='Выберите хотя бы один режим, переносчик и кислоту.';
      return;
    }
    selection.includeExcluded=el('excel-include-excluded').checked;
    submit.disabled=true;
    status.textContent='Подготавливаю книги Excel…';
    try{
      const single=selection.carriers.length===1;
      const workbooks=selection.carriers.map(name=>{
        const {sheets}=buildPermeabilityExcel({...selection,carriers:[name]});
        return {filename:'Проницаемость · '+name+'.xlsx',contents:xlsxWorkbook(sheets,!single)};
      });
      const blob=single?workbooks[0].contents:
        zipWorkbook(Object.fromEntries(workbooks.map(({filename,contents})=>[filename,contents])),'application/zip');
      const url=URL.createObjectURL(blob),link=node('a');
      link.href=url;
      link.download=single?workbooks[0].filename:'Проницаемость · переносчики.zip';
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      dialog.close();
    }catch(error){
      console.error(error);
      status.textContent='Не удалось сформировать книги Excel.';
    }finally{submit.disabled=false;}
  };
}
