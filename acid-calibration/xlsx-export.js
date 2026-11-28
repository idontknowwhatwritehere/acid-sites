'use strict';

function workbookXmlText(value) {
  return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function zipWorkbook(files) {
  const encoder=new TextEncoder();
  const crcTable=Array.from({length:256},(_,index)=>{
    let crc=index;
    for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    return crc;
  });
  const entries=[];
  const directory=[];
  let offset=0, directorySize=0;
  for(const [filename,xml] of Object.entries(files)){
    const name=encoder.encode(filename);
    const data=encoder.encode(xml);
    let crc=0xffffffff;
    for(const byte of data)crc=(crc>>>8)^crcTable[(crc^byte)&255];
    crc=(crc^0xffffffff)>>>0;

    const local=new Uint8Array(30+name.length);
    const header=new DataView(local.buffer);
    header.setUint32(0,0x04034b50,true);
    header.setUint16(4,20,true);
    header.setUint16(12,33,true);
    header.setUint32(14,crc,true);
    header.setUint32(18,data.length,true);
    header.setUint32(22,data.length,true);
    header.setUint16(26,name.length,true);
    local.set(name,30);
    entries.push(local,data);

    const central=new Uint8Array(46+name.length);
    const index=new DataView(central.buffer);
    index.setUint32(0,0x02014b50,true);
    index.setUint16(4,20,true);
    index.setUint16(6,20,true);
    index.setUint16(14,33,true);
    index.setUint32(16,crc,true);
    index.setUint32(20,data.length,true);
    index.setUint32(24,data.length,true);
    index.setUint16(28,name.length,true);
    index.setUint32(42,offset,true);
    central.set(name,46);
    directory.push(central);
    offset+=local.length+data.length;
    directorySize+=central.length;
  }
  const trailer=new Uint8Array(22);
  const footer=new DataView(trailer.buffer);
  footer.setUint32(0,0x06054b50,true);
  footer.setUint16(8,directory.length,true);
  footer.setUint16(10,directory.length,true);
  footer.setUint32(12,directorySize,true);
  footer.setUint32(16,offset,true);
  return new Blob([...entries,...directory,trailer],{
    type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
}

function calibrationWorkbook(rows) {
  const headers=['Кислота','Концентрация, моль/л','Ожидаемая κ, мкСм/см','Текущая κ, мкСм/см'];
  const data=[headers,...rows].map((row,i)=>{
    const cells=row.map((value,j)=>{
      if(value===null)return '';
      const reference='ABCD'[j]+(i+1);
      if(typeof value==='string'){
        const style=i===0?' s="1"':'';
        return '<c r="'+reference+'" t="inlineStr"'+style+'><is><t xml:space="preserve">'+
          workbookXmlText(value)+'</t></is></c>';
      }
      const style=j>=2&&Math.abs(value)<100?' s="2"':'';
      return '<c r="'+reference+'"'+style+'><v>'+value+'</v></c>';
    }).join('');
    return '<row r="'+(i+1)+'">'+cells+'</row>';
  }).join('');
  return exportWorkbook([{name:'Ошибки калибровки',body:
    '<dimension ref="A1:D'+(rows.length+1)+'"/>'+
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
    '<cols><col min="1" max="1" width="28" customWidth="1"/><col min="2" max="4" width="24" customWidth="1"/></cols>'+
    '<sheetData>'+data+'</sheetData><autoFilter ref="A1:D'+(rows.length+1)+'"/>'}]);
}

const workbookXml='<?xml version="1.0" encoding="UTF-8"?>';
const sheetNs='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeRel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRel='http://schemas.openxmlformats.org/package/2006/relationships';

const drawingNs=officeRel.replace('/officeDocument/2006/relationships','/drawingml/2006/spreadsheetDrawing');
const artNs='http://schemas.openxmlformats.org/drawingml/2006/main';
const chartNs='http://schemas.openxmlformats.org/drawingml/2006/chart';
const xmlnsRel=' xmlns:r="'+officeRel+'"';
const relationship=(id,type,target)=>'<Relationship Id="rId'+id+'" Type="'+officeRel+'/'+type+'" Target="'+target+'"/>';
const relationships=body=>workbookXml+'<Relationships xmlns="'+packageRel+'">'+body+'</Relationships>';
const sheetOverride=(path,type)=>'<Override PartName="/xl/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.'+type+'+xml"/>';

function exportWorkbook(sheets) {
  const xml=workbookXml;
  const files={
    '_rels/.rels':relationships(relationship(1,'officeDocument','xl/workbook.xml')),
    'xl/styles.xml':xml+'<styleSheet xmlns="'+sheetNs+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0"/></numFmts>'+
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'+
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'+
      '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
      '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+
      '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'+
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'+
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
  };
  const sheetTags=[], links=[], overrides=[
    sheetOverride('workbook.xml','spreadsheetml.sheet.main'),
    sheetOverride('styles.xml','spreadsheetml.styles'),
  ];
  const used=new Set();
  for(const [index,sheet] of sheets.entries()){
    const n=index+1;
    const base=sheet.name.replace(/[\\/*?:\[\]\x00-\x1f]/g,' ').trim().replace(/^'+|'+$/g,'')||'Лист';
    let name=base.slice(0,31).replace(/'+$/g,'');
    for(let suffix=2;used.has(name.toLowerCase());suffix++){
      const tail=' ('+suffix+')';
      name=base.slice(0,31-tail.length)+tail;
    }
    used.add(name.toLowerCase());
    sheetTags.push('<sheet name="'+workbookXmlText(name).replace(/"/g,'&quot;')+'" sheetId="'+n+'" r:id="rId'+n+'"/>');
    links.push(relationship(n,'worksheet','worksheets/sheet'+n+'.xml'));
    overrides.push(sheetOverride('worksheets/sheet'+n+'.xml','spreadsheetml.worksheet'));
    files['xl/worksheets/sheet'+n+'.xml']=xml+'<worksheet xmlns="'+sheetNs+'"'+xmlnsRel+'>'+
      sheet.body+(sheet.chart?'<drawing r:id="rId1"/>':'')+'</worksheet>';
    if(sheet.chart){
      overrides.push(sheetOverride('drawings/drawing'+n+'.xml','drawing'),
        sheetOverride('charts/chart'+n+'.xml','drawingml.chart'));
      files['xl/worksheets/_rels/sheet'+n+'.xml.rels']=relationships(relationship(1,'drawing','../drawings/drawing'+n+'.xml'));
      files['xl/drawings/_rels/drawing'+n+'.xml.rels']=relationships(relationship(1,'chart','../charts/chart'+n+'.xml'));
      files['xl/drawings/drawing'+n+'.xml']=calibrationDrawing();
      files['xl/charts/chart'+n+'.xml']=sheet.chart(name);
    }
  }
  files['xl/workbook.xml']=xml+'<workbook xmlns="'+sheetNs+'"'+xmlnsRel+'><bookViews><workbookView/></bookViews><sheets>'+
    sheetTags.join('')+'</sheets><calcPr calcMode="auto" fullCalcOnLoad="1"/></workbook>';
  files['xl/_rels/workbook.xml.rels']=relationships(links.join('')+relationship(sheets.length+1,'styles','styles.xml'));
  files['[Content_Types].xml']=xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
    '<Default Extension="xml" ContentType="application/xml"/>'+overrides.join('')+'</Types>';
  return zipWorkbook(files);
}

function calibrationDrawing() {
  return workbookXml+'<xdr:wsDr xmlns:xdr="'+drawingNs+'" xmlns:a="'+artNs+'">'+
    '<xdr:oneCellAnchor><xdr:from><xdr:col>5</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>'+
    '<xdr:ext cx="5700000" cy="3300000"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Калибровочный график"/>'+
    '<xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>'+
    '<a:graphic><a:graphicData uri="'+chartNs+'"><c:chart xmlns:c="'+chartNs+'"'+xmlnsRel+' r:id="rId1"/></a:graphicData></a:graphic>'+
    '</xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>';
}

function calibrationScatter(points,firstRow,rowCount,sheetName) {
  const title=text=>'<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>'+workbookXmlText(text)+
    '</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>';
  const values=(key,column)=>{
    const quoted="'"+sheetName.replace(/'/g,"''")+"'";
    const range=quoted+'!$'+column+'$'+firstRow+':$'+column+'$'+(firstRow+rowCount-1);
    return '<c:numRef><c:f>'+workbookXmlText(range)+'</c:f><c:numCache><c:formatCode>General</c:formatCode>'+
      '<c:ptCount val="'+rowCount+'"/>'+points.map(point=>
        '<c:pt idx="'+point.i+'"><c:v>'+point[key]+'</c:v></c:pt>').join('')+'</c:numCache></c:numRef>';
  };
  const axis=(id,cross,position,label)=>'<c:valAx><c:axId val="'+id+'"/><c:scaling><c:orientation val="minMax"/></c:scaling>'+
    '<c:delete val="0"/><c:axPos val="'+position+'"/>'+title(label)+'<c:numFmt formatCode="General" sourceLinked="0"/>'+
    '<c:tickLblPos val="nextTo"/><c:crossAx val="'+cross+'"/><c:crosses val="autoZero"/><c:crossBetween val="midCat"/></c:valAx>';
  const trend=points.length>1&&points.some(point=>point.x!==points[0].x)?
    '<c:trendline><c:trendlineType val="linear"/></c:trendline>':'';
  const series=rowCount?'<c:ser><c:idx val="0"/><c:order val="0"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>'+
    '<c:marker><c:symbol val="circle"/><c:size val="5"/></c:marker>'+trend+
    '<c:xVal>'+values('x','L')+'</c:xVal><c:yVal>'+values('y','M')+'</c:yVal></c:ser>':'';
  return workbookXml+'<c:chartSpace xmlns:c="'+chartNs+'" xmlns:a="'+artNs+'"><c:chart>'+title('Калибровочный график')+
    '<c:plotArea><c:scatterChart><c:scatterStyle val="marker"/>'+series+'<c:axId val="10"/><c:axId val="20"/></c:scatterChart>'+
    axis(10,20,'b','[H⁺], мкмоль/л')+axis(20,10,'l','κ − κ₀, мкСм/см')+'</c:plotArea>'+
    '<c:plotVisOnly val="0"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>';
}

function spreadsheetColumn(index) {
  let column='';
  for(let remaining=index+1;remaining;remaining=Math.floor((remaining-1)/26)){
    column=String.fromCharCode(65+(remaining-1)%26)+column;
  }
  return column;
}

function spreadsheetCell(ref,{value,formula,style,error=false}) {
  const attrs=' r="'+ref+'"'+(style?' s="'+style+'"':'');
  if(formula){
    const type=error?' t="e"':Number.isFinite(value)?'':' t="str"';
    const cached=error?'#N/A':Number.isFinite(value)?value:'';
    return '<c'+attrs+type+'><f>'+workbookXmlText(formula)+'</f><v>'+cached+'</v></c>';
  }
  if(Number.isFinite(value))return '<c'+attrs+'><v>'+value+'</v></c>';
  if(typeof value==='string')return '<c'+attrs+' t="inlineStr"><is><t>'+workbookXmlText(value)+'</t></is></c>';
  return '';
}

function balanceParts(h,k1,k2,k3) {
  const first=k1+'*'+h+'^2', second=k1+'*'+k2+'*'+h, third=k1+'*'+k2+'*'+k3;
  return {num:first+'+2*'+second+'+3*'+third,den:h+'^3+'+first+'+'+second+'+'+third};
}

function calibrationSheetsWorkbook(sheets) {
  return exportWorkbook(sheets.map(sheet=>{
    const {name,title,pka,k,blank,rows,points,line}=sheet;
    const first=22;
    const last=first+rows.length-1;
    const worksheetRows=new Map();
    function cell(column,row,value,formula,style,error) {
      const columns=worksheetRows.get(row)??new Map();
      columns.set(column,spreadsheetCell(spreadsheetColumn(column)+row,{value,formula,style,error}));
      worksheetRows.set(row,columns);
    }
    const range=column=>column+first+':'+column+last;
    const weights=range('N'), hRange=range('H'), yRange=range('F');
    const sum=(...ranges)=>'SUMPRODUCT('+[weights,...ranges].join(',')+')';
    cell(0,1,title,undefined,1);
    cell(0,2,'pKₐ₁ · pKₐ₂ · pKₐ₃');
    cell(0,3,'Фон κ₀, мкСм/см');
    cell(1,3,blank);
    cell(0,4,'K₁ · K₂ · K₃, мкмоль/л');
    for(let index=0;index<3;index++){
      const ref=spreadsheetColumn(index+1)+'2';
      cell(index+1,2,pka[index]);
      cell(index+1,4,k?.[index]??(index>=pka.length?0:null),index<pka.length?
        (Number.isFinite(k?.[index])?'10^(6-'+ref+')':undefined):'0');
    }
    const regression=[
      ['Наклон a',line?.a,line?'B11/B9':undefined],
      ['Свободный член b',line?.b,line?'('+sum(yRange)+'-B5*'+sum(hRange)+')/B8':undefined],
      ['R²',line?.r2,Number.isFinite(line?.r2)?'B11^2/(B9*B10)':undefined],
      ['Точек в тренде',points.length,'SUM('+weights+')'],
      ['Sxx',line?.sxx,'MAX(0,'+sum(hRange,hRange)+'-'+sum(hRange)+'^2/MAX(1,B8))'],
      ['Syy',line?.sst,'MAX(0,'+sum(yRange,yRange)+'-'+sum(yRange)+'^2/MAX(1,B8))'],
      ['Sxy',line?.sxy,sum(hRange,yRange)+'-'+sum(hRange)+'*'+sum(yRange)+'/MAX(1,B8)'],
    ];
    for(const [index,[label,value,formula]] of regression.entries()){
      cell(0,index+5,label);
      cell(1,index+5,value,rows.length?formula:undefined);
    }
    cell(0,14,'Входные данные: C, κ из таблицы сайта, pKₐ и фон κ₀.');
    cell(0,15,'Из показания κ вычитается фон κ₀.');
    cell(0,16,'Баланс зарядов без автопротолиза: [H⁺] = C × N / D.');
    cell(0,17,'Goal Seek: установить невязку в I равной 0, изменяя [H⁺] в H той же строки.');
    cell(0,18,'Калибровка: κ − κ₀ = a × [H⁺] + b. График и регрессия используют точки, включённые на сайте.');

    const headers=['№','C, моль/л','Показание κ, мкСм/см','','','κ − κ₀, мкСм/см','C, мкмоль/л','[H⁺], мкмоль/л','Невязка для Goal Seek','',
      '','X графика','Y графика','Вес точки'];
    headers.forEach((label,col)=>cell(col,first-1,label,undefined,1));
    const plotted=new Set(points.map(point=>point.i));
    for(const row of rows){
      const n=first+row.i;
      const active=plotted.has(row.i);
      const hasReading=row.raw!==null&&row.raw>=0&&row.measured!==null;
      const h='H'+n, c='G'+n;
      const constants=['$B$4','$C$4','$D$4'];
      const atH=balanceParts(h,...constants);
      cell(0,n,row.i+1);
      cell(1,n,row.c);
      cell(2,n,hasReading?row.measured:null);
      cell(5,n,hasReading?row.y:null,hasReading?'C'+n+'-$B$3':undefined);
      cell(6,n,row.c>0?row.c*1e6:null,row.c>0?'B'+n+'*10^6':undefined);
      cell(7,n,row.h);
      if(Number.isFinite(row.h)&&k){
        const [k1,k2,k3]=k;
        const num=k1*row.h**2+2*k1*k2*row.h+3*k1*k2*k3;
        const den=row.h**3+k1*row.h**2+k1*k2*row.h+k1*k2*k3;
        cell(8,n,row.h-row.c*1e6*num/den,h+'-'+c+'*('+atH.num+')/('+atH.den+')');
      }
      cell(11,n,active?row.h:null,active?h:undefined);
      cell(12,n,active?row.y:null,active?'F'+n:undefined);
      cell(13,n,Number(active));
    }
    const sheetData=[...worksheetRows.entries()].sort(([a],[b])=>a-b).map(([row,columns])=>
      '<row r="'+row+'">'+[...columns.entries()].sort(([a],[b])=>a-b).map(([,xml])=>xml).join('')+'</row>').join('');
    const body='<dimension ref="A1:N'+Math.max(first-1,last)+'"/>'+
      '<cols><col min="1" max="1" width="31" customWidth="1"/><col min="2" max="3" width="25" customWidth="1"/><col min="4" max="5" width="12" hidden="1" customWidth="1"/><col min="6" max="9" width="25" customWidth="1"/>'+
      '<col min="10" max="14" width="13" hidden="1" customWidth="1"/></cols>'+
      '<sheetData>'+sheetData+'</sheetData>';
    return {name,body,chart:rows.length?sheetName=>calibrationScatter(points,first,rows.length,sheetName):null};
  }));
}
