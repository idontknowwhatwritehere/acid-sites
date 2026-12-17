let pinnedFormula=null,formulaChoice='',showEveryFormula=false;
function formulaValue(value,unit=''){
  return Number.isFinite(value)?plotNumber(value)+(unit?' '+unit:''):'—';
}
function formulaTerm(symbol,label,value,unit,source,target=null){
  return {symbol,label,value,unit,source,target};
}
function renderFormulas(cal,run,row,isCal){
  const grid=el('formula-grid'),tooltip=el('formula-tooltip'),caption=el('formula-selection');
  tooltip.hidden=true;
  document.querySelectorAll('.formula-source').forEach(node=>node.classList.remove('formula-source','source-highlight'));
  const number=selected+1;
  const selectedRow=el('sheet').tBodies[0].rows[selected];
  const cell=index=>selectedRow?.cells[index];
  const column=(tableRow,name)=>tableRow?.querySelector('[data-column="'+name+'"]');
  const selectedColumn=name=>column(selectedRow,name);
  const param=id=>el('param-'+id);
  const term=formulaTerm;

  const cards=[];
  const back=term('Cп','концентрация приёмника',millimolar(row?.receiver),'ммоль/л','Концентрация кислоты из обратной калибровки с учётом диссоциации.',selectedColumn('receiver'));
  {
    const calSource=state.sync?'Калибровка от '+new Date(state.sync.at).toLocaleString('ru-RU')+'.':'Исходные стандарты i‑BuBn.';
    const raw=term('κ','показание прибора',row?.raw,'мкСм/см','Строка '+number+' таблицы, столбец κ.',cell(2));
    const blank=term('κ₀','фон воды',cal.blank,'мкСм/см',calSource+' Настройка «Фон воды» для '+acid+'.');
    const signal=term('κ − κ₀','сигнал с поправкой',Number.isFinite(row?.raw)?row.raw-cal.blank:null,'мкСм/см','Из измеренной проводимости вычитается фон воды.',isCal?cell(4):selectedColumn('corrected'));
    const a=term('a','наклон калибровки',cal.line?.a,cal.lambdas?'':'(мкСм/см)/(мкмоль/л)',calSource+' Прямая по '+cal.points.length+' стандартам для '+acid+'.');
    const b=term('b','свободный член',cal.line?.b,'мкСм/см',calSource+' Пересечение калибровочной прямой с осью проводимости.');
    const x=term('X','ось калибровки',isCal?row?.x:row?.back?.x,cal.lambdas?'мкСм/см':'мкмоль/л',
      cal.lambdas?'Расчётная проводимость по сумме вкладов ионов.':'Расчётная концентрация H⁺ из равновесия диссоциации.');
    const fitted=term('ŷ','сигнал по прямой',cal.line&&Number.isFinite(x.value)?cal.line.a*x.value+cal.line.b:null,
      'мкСм/см','Сигнал с поправкой на фон, предсказанный калибровочной прямой.');
    cards.push(
      ['Поправка на фон',[signal,'=',raw,'−',blank]],
      ['Калибровочная прямая',[fitted,'=',a,'×',x,'+',b]]
    );

    const h=term('[H⁺]','ионы водорода',isCal?row?.h:row?.back?.h,'мкмоль/л',
      cal.lambdas?'Найдено численно по проводимости и балансу зарядов.':'Из измеренной κ вычитаем фон κ₀ и свободный член b, затем делим на наклон a.',isCal?null:selectedColumn('hydrogen'));
    const c=isCal?term('C','концентрация стандарта',row?.c,'М',calSource+' Строка '+number+' таблицы стандартов.',cell(1)):back;
    const concentrationMicro=term(isCal?'Cµ':'Cп,µ','кислота в мкмоль/л',Number.isFinite(c.value)?c.value*(isCal?1e6:1000):null,'мкмоль/л',isCal?'Концентрация в моль/л умножается на 10⁶.':'Концентрация в ммоль/л умножается на 1000.');
    const charge=term('q','средний заряд анионов',
      h.value>0&&cal.k?species(h.value,cal.k).charge:null,'',
      'q = α₁ + 2α₂ + 3α₃. Доли форм заданы константами диссоциации. K₁, K₂, K₃: '+(cal.k?.map(k=>formulaValue(k,'мкмоль/л')).join(', ')??'—')+'.');
    const oh=term('[OH⁻]','гидроксид-ионы',h.value>0?WATER.kw/h.value:null,'мкмоль/л','Автопротолиз воды: Kᵥ/[H⁺]. В этой шкале Kᵥ = 0,01 (мкмоль/л)².');
    if(isCal)cards.push(['Баланс зарядов',[h,'=',concentrationMicro,'×',charge,...(cal.water?['+',oh]:[])]]);
    if(!isCal){
      cards.push([cal.lambdas?'Обратная калибровка':'[H⁺] по калибровке',
        [cal.lambdas?x:h,'= (',signal,'−',b,') /',a]]);
    }
    if(cal.lambdas){
      const ions=h.value>0&&c.value>0?ionicConductivity(h.value,isCal?c.value:row.receiver,species(h.value,cal.k),cal.water,cal.lambdas):null;
      const conductance=term('Σλᵢcᵢ','сумма вкладов ионов',ions?(ions.value+ions.pure)*1000:null,'','Ионные проводимости λᵢ и рассчитанные концентрации cᵢ. λ° анионов: '+cal.lambdas.map(v=>fmt(v)).join(', ')+' См·см²/моль.');
      const conversion=term('1000','перевод единиц',1000,'','Множитель переводит произведение λᵢcᵢ в мкСм/см при cᵢ в мкмоль/л.');
      const pure=term('κводы','расчётный вклад воды',(WATER.h+WATER.oh)*Math.sqrt(WATER.kw)/1000,'мкСм/см','Проводимость чистой воды в модели автопротолиза.');
      cards.push(['Проводимость по ионам',[x,'=',conductance,'/',conversion,...(cal.water?['−',pure]:[])]]);
    }
    if(!isCal){
      if(cal.lambdas)cards.push(['[H⁺] по ионной проводимости',[x,'→',h]]);
      const num=term('N(h)','числитель',row?.back?.num,'','K₁h² + 2K₁K₂h + 3K₁K₂K₃. Здесь h = [H⁺], концентрации и константы в мкмоль/л.');
      const den=term('D(h)','знаменатель',row?.back?.den,'','h³ + K₁h² + K₁K₂h + K₁K₂K₃. Для отсутствующих ступеней K = 0.');
      const scale=term('1000','перевод в ммоль/л',1000,'','В одном ммоль содержится 1000 мкмоль.');
      cards.push(['Средний заряд кислотного остатка',[charge,'=',num,'/',den]]);
      if(cal.water)cards.push(['Автопротолиз воды',[oh,'=',term('Kᵥ','ионное произведение воды',WATER.kw,'(мкмоль/л)²','При 25 °C в выбранных единицах.'),'/',h]]);
      cards.push(['Концентрация приёмника из [H⁺]',[back,'=',...(cal.water?['(',h,'−',oh,')']:[h]),'×',den,'/',num,'/',scale]]);
    }
    const L=cal.line, statistic=(symbol,label,value)=>term(symbol,label,value,'','По включённым стандартам для '+acid+' ('+cal.points.length+'). X — ось модели, Y — проводимость за вычетом фона.');
    cards.push(
      ['Наклон калибровки',[a,'=',statistic('Σ(X − X̄)(Y − Ȳ)','сумма произведений отклонений',L?.sxy),'/',statistic('Σ(X − X̄)²','сумма квадратов отклонений X',L?.sxx)]],
      ['Свободный член',[b,'=',statistic('Ȳ','среднее Y',L?.yMean),'−',a,'×',statistic('X̄','среднее X',L?.xMean)]],
      ['Коэффициент детерминации',[statistic('R²','качество калибровки',L?.r2),'= 1 −',statistic('Σ(Y − ŷ)²','сумма квадратов остатков',L?.sse),'/',statistic('Σ(Y − Ȳ)²','общая сумма квадратов',L?.sst)]]
    );
    if(isCal)renderSteps(number,[['Исходный стандарт',[c,raw,blank]],['Расчёт оси X',[h,charge,x]],['Калибровочная прямая',[signal,a,b]]]);
  }
  if(!isCal){
    const interval=run.intervals.get(selected);
    const startRow=run.rows[interval?.start];
    const startTableRow=el('sheet').tBodies[0].rows[interval?.start];
    const {average,description}=gradientModes[run.mode];
    const intervalNote=interval?'Интервал '+interval.span+'.':'Для выбранной строки нет интервала с двумя допустимыми замерами.';
    const deltaStart=term('ΔCнач','разность в начале',millimolar(startRow?.delta),'ммоль/л',intervalNote,column(startTableRow,'delta'));
    const deltaEnd=term('ΔCкон','разность в конце',interval?millimolar(row?.delta):null,'ммоль/л',intervalNote+' Разность концентраций донора и приёмника в конечном замере.',selectedColumn('delta'));
    const gradient=average?term('Δ̅C̅',average.toLowerCase(),interval?.gradient,'ммоль/л',intervalNote+' '+description,selectedColumn('gradient')):deltaEnd;
    const equalGradients=interval&&deltaStart.value===deltaEnd.value;
    const averageFormula=run.mode==='linear'?[gradient,'= (',deltaStart,'+',deltaEnd,') / 2']:
      equalGradients?[gradient,'=',deltaStart,'=',deltaEnd]:[gradient,'= (',deltaStart,'−',deltaEnd,') / ln(',deltaStart,'/',deltaEnd,')'];
    const tStart=term('tнач','начало интервала',startRow?.t,'мин',intervalNote,startTableRow?.cells[1]);
    const tEnd=term('tкон','конец интервала',interval?row?.t:null,'мин',intervalNote,interval?cell(1):null);
    const dt=term('Δt','длительность',interval?.dt,'мин',intervalNote);
    const receiverStart=term('Cп,нач','концентрация приёмника в начале',millimolar(startRow?.receiver),'ммоль/л',intervalNote,column(startTableRow,'receiver'));
    const receiverEnd=term('Cп,кон','концентрация приёмника в конце',interval?back.value:null,'ммоль/л',intervalNote,selectedColumn('receiver'));
    const receiverDelta=term('ΔCₚ','изменение концентрации приёмника',interval?.receiverDelta,'ммоль/л',intervalNote+' Концентрация приёмника в конце минус концентрация в начале.',selectedColumn('receiverDelta'));
    const receiverVolume=term('Vп','объём приёмника',run.receiverVolumeM3,'м³','Объём из входного поля, делённый на 1 000 000.',param('vr'));
    const area=term('A','площадь мембраны',run.areaM2,'м²','Площадь из входного поля, делённая на 10 000.',param('area'));
    const flux=term('Jᵢ','интервальный поток',interval?.flux,'моль/(м²·мин)',intervalNote+' Средний поток за интервал по балансу вещества; дополнительное логарифмическое усреднение не требуется.',selectedColumn('flux'));
    const pi=term('Pᵢ','интервальная проницаемость',interval?.p,'см/с',intervalNote,selectedColumn('permeability'));
    const conversion=term('100/60','перевод м/мин в см/с',100/60,'','В метре 100 см, в минуте 60 с.');
    const intervalCards=[
      ['Интервальная проницаемость',[pi,'=',flux,'/',gradient,'×',conversion]],
      ['Интервальный поток',[flux,'=',receiverVolume,'×',receiverDelta,'/ (',area,'×',dt,')']],
      ...(average?[[average,averageFormula]]:[]),
      ['Длительность интервала',[dt,'=',tEnd,'−',tStart]],
      ['Изменение концентрации в приёмнике',[receiverDelta,'=',receiverEnd,'−',receiverStart]]
    ];
    {
      const {count,sum,mean,squared,sd,cv}=run.summary;
      const countTerm=term('N','число интервалов',count,'','Количество интервалов с рассчитанной проницаемостью.');
      const meanTerm=term('P̄','средняя проницаемость',mean,'см/с','Среднее арифметическое по всем рассчитанным интервалам.',el('stat-mean'));
      const sdTerm=term('SD','стандартное отклонение',sd,'см/с','Выборочное стандартное отклонение по интервалам. Нужны хотя бы два значения.',el('stat-sd'));
      const cvTerm=term('CV','коэффициент вариации',cv,'%','Стандартное отклонение относительно модуля среднего. При нулевом среднем CV не определяется.',el('stat-cv'));
      intervalCards.push(
        ['Средняя проницаемость',[meanTerm,'=',term('ΣPᵢ','сумма проницаемостей',sum,'см/с','Сумма значений Pᵢ из таблицы.'),'/',countTerm]],
        ['Стандартное отклонение',[sdTerm,'= √(',term('Σ(Pᵢ − P̄)²','сумма квадратов отклонений',squared,'(см/с)²','Для каждого интервала берётся квадрат отклонения от среднего.'),' / (',countTerm,'− 1))']],
        ['Коэффициент вариации',[cvTerm,'= 100 ×',sdTerm,'/ |',meanTerm,'|']]
      );
      const donor=term('Cд','концентрация донора',millimolar(row?.donor),'ммоль/л','Баланс вещества для выбранной строки.',selectedColumn('donor'));
      const vd=term('Vд','объём донора',run.vd,'мл','Входное поле «Объём донора».',param('vd'));
      const vr=term('Vп','объём приёмника',run.vr,'мл','Входное поле «Объём приёмника».',param('vr'));
      const cd0=term('Cд,0','донор в начале',millimolar(run.cd),'ммоль/л','Входное поле «C донора при t = 0», умноженное на 1000.',param('cd'));
      const cr0=term('Cп,0','приёмник в начале',millimolar(run.cr),'ммоль/л','Входное поле «C приёмника при t = 0», умноженное на 1000.',param('cr'));
      const delta=term('ΔC','разность концентраций',millimolar(row?.delta),'ммоль/л','Концентрация донора минус концентрация приёмника.',selectedColumn('delta'));
      cards.push(
        ['Баланс вещества в доноре',[donor,'=',cd0,'− (',vr,'/',vd,') × (',back,'−',cr0,')']],
        ['Разность концентраций',[delta,'=',donor,'−',back]]
      );
    }
    cards.push(...intervalCards);
  }
  const hTerm=cards.flatMap(c=>c[1]).find(p=>p.symbol==='[H⁺]');
  const hVal=hTerm?.value;
  const forms=hVal>0&&cal.k?species(hVal,cal.k):null;
  const N=term('N(h)','числитель',forms?.num,'','Сумма вкладов анионов с учётом их заряда.');
  const D=term('D(h)','знаменатель',forms?.den,'','Сумма весов всех форм кислоты.');
  const pk=records()[acid]?.pka??[];
  const kTerms=Array.from({length:3},(_,i)=>{
    const sub='₁₂₃'[i];
    const k=term('K'+sub,'ступень '+(i+1),cal.k?.[i],'мкмоль/л',i<pk.length?'В расчёте используются мкмоль/л.':'Этой ступени нет, поэтому K = 0.');
    if(i<pk.length)cards.push(['Константа диссоциации K'+sub,[k,'= 10 ^ ( 6 −',term('pKₐ'+sub,'показатель константы',parseNumber(pk[i]),'','Значение из калибровки для выбранной кислоты.'),')']]);
    return k;
  });
  const [k1,k2,k3]=kTerms;
  if(isCal)cards.push(['Средний заряд кислотного остатка',[term('q','средний заряд',forms?.charge,'','Среднее число отданных протонов.'),'=',N,'/',D]]);
  cards.push(['Числитель N(h)',[N,'=',k1,'×',hTerm,'²','+ 2 ×',k1,'×',k2,'×',hTerm,'+ 3 ×',k1,'×',k2,'×',k3]],
    ['Знаменатель D(h)',[D,'=',hTerm,'³ +',k1,'×',hTerm,'² +',k1,'×',k2,'×',hTerm,'+',k1,'×',k2,'×',k3]]);
  const keyOf=c=>c[0]==='[H⁺] по ионной проводимости'?'[H⁺]':c[0]==='Проводимость по ионам'?'ions':c[1][0].symbol;
  const keys=cards.map(keyOf);
  if(isCal&&formulaChoice==='X'&&cal.lambdas)formulaChoice='ions';
  if(!keys.includes(formulaChoice))formulaChoice=isCal?'[H⁺]':run.intervals.has(selected)?'Pᵢ':'κ − κ₀';
  const previous=pinnedFormula;
  let matched=false;
  const entries=cards.map(([title,parts])=>{
    const card=node('article');card.className='formula-card';
    const strip=node('div');strip.className='formula-terms';
    const numbers=node('div');numbers.className='numeric-line formula-numbers';
    for(const [i,part] of parts.entries()){
      if(typeof part==='string'){
        strip.append(node('span',part));
        numbers.append(node('span',part));
        continue;
      }
      const id=title+'-'+i;
      const value=fmt(part.value,7)+(Number.isFinite(part.value)&&part.unit?' '+part.unit:'');
      const description=part.symbol+' · '+part.label+' · '+value+'. '+part.source;
      const targets=[];
      const highlight=()=>part.target?.classList.add('source-highlight','formula-source');
      const setup=(button,jump)=>{
        targets.push(button);
        button.type='button';
        button.setAttribute('aria-pressed',String(id===previous));
        const hide=()=>{
          tooltip.hidden=true;
          button.removeAttribute('aria-describedby');
          if(pinnedFormula!==id)part.target?.classList.remove('source-highlight','formula-source');
        };
        const show=()=>{
          tooltip.textContent=description;
          tooltip.hidden=false;
          button.setAttribute('aria-describedby','formula-tooltip');
          highlight();
          const rect=button.getBoundingClientRect();
          const left=Math.max(8,Math.min(rect.left,innerWidth-tooltip.offsetWidth-8));
          const above=rect.top-tooltip.offsetHeight-6;
          tooltip.style.left=left+'px';
          tooltip.style.top=(above>=8?above:Math.max(8,Math.min(rect.bottom+6,innerHeight-tooltip.offsetHeight-8)))+'px';
        };
        button.onpointerenter=show;button.onpointerleave=hide;
        button.onfocus=show;button.onblur=hide;
        button.onkeydown=event=>{if(event.key==='Escape')hide();};
        button.onclick=()=>{
          pinnedFormula=id;
          grid.querySelectorAll('[aria-pressed=true]').forEach(item=>item.setAttribute('aria-pressed','false'));
          targets.forEach(item=>item.setAttribute('aria-pressed','true'));
          document.querySelectorAll('.formula-source').forEach(item=>item.classList.remove('formula-source','source-highlight'));
          caption.textContent=description;
          highlight();
          if(jump&&i>0&&keys.includes(part.symbol)&&part.symbol!==parts[0].symbol){
            hide();formulaChoice=part.symbol;showEveryFormula=false;pinnedFormula=null;paintDetail();el('fx-pick').focus({preventScroll:true});
          } else if(jump&&part.target){
            hide();
            part.target.scrollIntoView({block:'nearest',inline:'nearest',behavior:
              matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
          } else show();
        };
      };
      const symbol=node('button');symbol.className='formula-term';
      symbol.append(node('span',part.symbol));
      
      setup(symbol,false);
      strip.append(symbol);
      {
        const wrapper=node('span');wrapper.className='number-with-label';
        const number=node(Number.isFinite(part.value)?'button':'span',value);
        number.className='num-token';
        number.dataset.tint=part.target?'result':'fixed';
        if(number.tagName==='BUTTON'){
          number.setAttribute('aria-label',value+' · '+part.label+(part.target?' · показать источник':''));
          setup(number,true);
        }
        wrapper.append(number,node('small',part.label));
        numbers.append(wrapper);
      }
      if(id===previous){caption.textContent=description;matched=true;highlight();}
    }
    card.append(node('h3',title),strip);
    card.append(numbers);
    return card;
  });
  if(!matched)caption.textContent=isCal?'Выбери член формулы, чтобы закрепить значение и источник.':
    'Нажмите на символ, чтобы увидеть пояснение, или на число, чтобы показать его источник.';
  const controls=el('fx-controls')??node('div');
  controls.id='fx-controls';
  caption.before(controls);
  const picker=node('select');picker.id='fx-pick';picker.setAttribute('aria-label','Выбрать расчёт');
  cards.forEach(([title],i)=>picker.add(new Option(title,keys[i])));
  picker.value=formulaChoice;
  const all=node('button'),prev=node('button','←'),next=node('button','→');
  prev.title='Предыдущая формула';next.title='Следующая формула';
  const info=node('span',acid+' · pKₐ  '+pk.map(x=>val(x)).join('  ·  '));
  info.className='fx-pk';
  const display=()=>{
    formulaChoice=picker.value;
    const index=picker.selectedIndex;
    entries.forEach((card,i)=>card.hidden=!showEveryFormula&&i!==index);
    grid.classList.toggle('fx-single',!showEveryFormula);
    all.textContent=showEveryFormula?'Одна формула':'Все формулы';
    all.setAttribute('aria-pressed',String(showEveryFormula));
    prev.disabled=index<=0;next.disabled=index===entries.length-1;
    const unavailable=!isCal&&!run.intervals.has(selected)&&['Pᵢ','Jᵢ','Δt','ΔCₚ','Δ̅C̅'].includes(formulaChoice);
    caption.textContent=unavailable?'Для интервала нужны два учтённых замера. Выберите строку с рассчитанным потоком.':'Нажмите на обозначение для пояснения, на число — для перехода к исходной ячейке или расчёту.';
  };
  picker.onchange=()=>{showEveryFormula=false;display()};
  prev.onclick=()=>{picker.selectedIndex--;picker.onchange()};
  next.onclick=()=>{picker.selectedIndex++;picker.onchange()};
  all.onclick=()=>{showEveryFormula=!showEveryFormula;display()};
  controls.replaceChildren(prev,picker,next,all,info);
  grid.replaceChildren(...entries);display();
}
function renderSteps(number,steps){
  el('step-row').textContent='Строка '+number;
  el('calculation-steps').replaceChildren(...steps.map(([label,terms])=>{
    const li=node('li');
    li.append(node('strong',label),node('p',terms.map(t=>t.symbol+' = '+formulaValue(t.value,t.unit)).join(' · ')));
    return li;
  }));
}
