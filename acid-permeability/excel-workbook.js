'use strict';

function workbookXmlText(value) {
  return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function zipWorkbook(files,mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',asBytes=false) {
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
    const data=typeof xml==='string'?encoder.encode(xml):xml;
    let crc=0xffffffff;
    for(const byte of data)crc=(crc>>>8)^crcTable[(crc^byte)&255];
    crc=(crc^0xffffffff)>>>0;

    const local=new Uint8Array(30+name.length);
    const header=new DataView(local.buffer);
    header.setUint32(0,0x04034b50,true);
    header.setUint16(4,20,true);
    header.setUint16(6,0x800,true);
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
    index.setUint16(8,0x800,true);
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
  const parts=[...entries,...directory,trailer];
  if(!asBytes)return new Blob(parts,{type:mime});
  const bytes=new Uint8Array(offset+directorySize+trailer.length);
  let position=0;
  for(const part of parts){bytes.set(part,position);position+=part.length;}
  return bytes;
}

const xlsxXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const xlsxSheetNs='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const xlsxRel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const xlsxChartNs='http://schemas.openxmlformats.org/drawingml/2006/chart';
const xlsxArtNs='http://schemas.openxmlformats.org/drawingml/2006/main';
const xlsxRelNs=' xmlns:r="'+xlsxRel+'"';
const xlsxAttr=value=>workbookXmlText(value).replace(/"/g,'&quot;');
function xlsxColumn(index){
  let name='';
  for(let n=index+1;n>0;n=Math.floor((n-1)/26))name=String.fromCharCode(65+(n-1)%26)+name;
  return name;
}
function xlsxRows(rows){
  return rows.map((cells,index)=>{
    const row=index+1;
    return '<row r="'+row+'">'+cells.map((entry,col)=>{
      if(entry===null||entry===undefined)return '';
      const cell=typeof entry==='object'?entry:{value:entry};
      const ref=' r="'+xlsxColumn(col)+row+'"'+(cell.style?' s="'+cell.style+'"':'');
      if(cell.formula){
        const error=cell.value==='#N/A';
        const cached=Number.isFinite(cell.value)||error?'<v>'+cell.value+'</v>':'';
        return '<c'+ref+(error?' t="e"':'')+'><f>'+workbookXmlText(cell.formula)+'</f>'+cached+'</c>';
      }
      if(Number.isFinite(cell.value))return '<c'+ref+'><v>'+cell.value+'</v></c>';
      if(cell.value===null||cell.value===undefined)return '';
      return '<c'+ref+' t="inlineStr"><is><t xml:space="preserve">'+workbookXmlText(cell.value)+'</t></is></c>';
    }).join('')+'</row>';
  }).join('');
}
function xlsxRef(sheet,column,first,last,values){
  return {formula:"'"+sheet.replace(/'/g,"''")+"'!$"+column+'$'+first+':$'+column+'$'+last,values};
}
function xlsxChartTitle(text){
  return '<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>'+workbookXmlText(text)+
    '</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>';
}
function xlsxChartRef(ref){
  return '<c:numRef><c:f>'+workbookXmlText(ref.formula)+'</c:f><c:numCache><c:formatCode>General</c:formatCode>'+
    '<c:ptCount val="'+ref.values.length+'"/>'+ref.values.map((v,i)=>Number.isFinite(v)?
      '<c:pt idx="'+i+'"><c:v>'+v+'</c:v></c:pt>':'').join('')+'</c:numCache></c:numRef>';
}
function xlsxScatter(chart){
  const axis=(id,cross,position,label)=>'<c:valAx><c:axId val="'+id+'"/><c:scaling><c:orientation val="minMax"/></c:scaling>'+
    '<c:delete val="0"/><c:axPos val="'+position+'"/>'+xlsxChartTitle(label)+'<c:numFmt formatCode="General" sourceLinked="0"/>'+
    '<c:tickLblPos val="nextTo"/><c:crossAx val="'+cross+'"/><c:crosses val="autoZero"/></c:valAx>';
  const series=chart.series.map((item,i)=>{
    const color=item.color??['1C5395','087C71','A14719','703F95','9F375F'][i%5];
    const line=item.line?'<a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill>'+
      (item.dash?'<a:prstDash val="dash"/>':''):'<a:noFill/>';
    const trend=item.trend?'<c:trendline><c:trendlineType val="linear"/></c:trendline>':'';
    const bars=item.sd?'<c:errBars><c:errDir val="y"/><c:errBarType val="both"/><c:errValType val="cust"/>'+
      '<c:plus>'+xlsxChartRef(item.sd)+'</c:plus><c:minus>'+xlsxChartRef(item.sd)+'</c:minus></c:errBars>':'';
    return '<c:ser><c:idx val="'+i+'"/><c:order val="'+i+'"/><c:tx><c:v>'+workbookXmlText(item.name)+'</c:v></c:tx>'+
      '<c:spPr><a:ln>'+line+'</a:ln></c:spPr><c:marker><c:symbol val="'+(item.marker===false?'none':'circle')+'"/><c:size val="5"/>'+
      '<c:spPr><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill></c:spPr></c:marker>'+trend+bars+
      '<c:xVal>'+xlsxChartRef(item.x)+'</c:xVal><c:yVal>'+xlsxChartRef(item.y)+'</c:yVal><c:smooth val="0"/></c:ser>';
  }).join('');
  return xlsxXml+'<c:chartSpace xmlns:c="'+xlsxChartNs+'" xmlns:a="'+xlsxArtNs+'"><c:chart>'+xlsxChartTitle(chart.title)+
    '<c:plotArea><c:scatterChart><c:scatterStyle val="lineMarker"/>'+series+'<c:axId val="10"/><c:axId val="20"/></c:scatterChart>'+
    axis(10,20,'b',chart.xlabel)+axis(20,10,'l',chart.ylabel)+'</c:plotArea>'+
    (chart.series.length>1?'<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>':'')+
    '<c:plotVisOnly val="0"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>';
}
function xlsxWorkbook(sheets,asBytes=false){
  const rel=(id,type,target)=>'<Relationship Id="rId'+id+'" Type="'+xlsxRel+'/'+type+'" Target="'+target+'"/>';
  const rels=body=>xlsxXml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+body+'</Relationships>';
  const override=(path,type)=>'<Override PartName="/xl/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.'+type+'+xml"/>';
  const files={'_rels/.rels':rels(rel(1,'officeDocument','xl/workbook.xml'))};
  const types=[override('workbook.xml','spreadsheetml.sheet.main'),override('styles.xml','spreadsheetml.styles')];
  files['xl/styles.xml']=xlsxXml+'<styleSheet xmlns="'+xlsxSheetNs+'">'+
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="0.0000E+00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF153F55"/><name val="Calibri"/></font></fonts>'+
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F0F1"/><bgColor indexed="64"/></patternFill></fill></fills>'+
    '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
    '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/>'+
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'+
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const tags=[],links=[];
  let chartId=0;
  for(const [index,sheet] of sheets.entries()){
    const n=index+1,charts=sheet.charts??[];
    const main='worksheets/sheet'+n+'.xml';
    types.push(override(main,'spreadsheetml.worksheet'));
    tags.push('<sheet name="'+xlsxAttr(sheet.name)+'" sheetId="'+n+'"'+(sheet.hidden?' state="hidden"':'')+' r:id="rId'+n+'"/>');
    links.push(rel(n,'worksheet',main));
    const views=sheet.freeze?'<sheetViews><sheetView workbookViewId="0"><pane ySplit="'+sheet.freeze+
      '" topLeftCell="A'+(sheet.freeze+1)+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>':'';
    const widths=sheet.widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('');
    const hidden=sheet.hiddenEnd?'<col min="27" max="'+sheet.hiddenEnd+'" width="10" hidden="1" customWidth="1"/>':'';
    files['xl/'+main]=xlsxXml+'<worksheet xmlns="'+xlsxSheetNs+'"'+xlsxRelNs+'>'+views+'<cols>'+widths+hidden+
      '</cols><sheetData>'+xlsxRows(sheet.rows)+'</sheetData>'+(charts.length?'<drawing r:id="rId1"/>':'')+'</worksheet>';
    if(!charts.length)continue;
    const drawing='drawings/drawing'+n+'.xml';
    types.push(override(drawing,'drawing'));
    files['xl/worksheets/_rels/sheet'+n+'.xml.rels']=rels(rel(1,'drawing','../'+drawing));
    const graphLinks=[];
    const anchors=charts.map((chart,i)=>{
      const id=++chartId,local=i+1,path='charts/chart'+id+'.xml';
      types.push(override(path,'drawingml.chart'));
      files['xl/'+path]=xlsxScatter(chart);
      graphLinks.push(rel(local,'chart','../'+path));
      return '<xdr:oneCellAnchor><xdr:from><xdr:col>'+sheet.chartColumn+'</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>'+
        (chart.anchorRow??i*21)+'</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="5900000" cy="3600000"/>'+
        '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="'+local+'" name="'+xlsxAttr(chart.title)+'"/>'+
        '<xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>'+
        '<a:graphic><a:graphicData uri="'+xlsxChartNs+'"><c:chart xmlns:c="'+xlsxChartNs+'"'+xlsxRelNs+
        ' r:id="rId'+local+'"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>';
    });
    files['xl/'+drawing]=xlsxXml+'<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="'+
      xlsxArtNs+'">'+anchors.join('')+'</xdr:wsDr>';
    files['xl/drawings/_rels/drawing'+n+'.xml.rels']=rels(graphLinks.join(''));
  }
  files['xl/workbook.xml']=xlsxXml+'<workbook xmlns="'+xlsxSheetNs+'"'+xlsxRelNs+
    '><bookViews><workbookView/></bookViews><sheets>'+tags.join('')+'</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';
  files['xl/_rels/workbook.xml.rels']=rels(links.join('')+rel(sheets.length+1,'styles','styles.xml'));
  files['[Content_Types].xml']=xlsxXml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
    '<Default Extension="xml" ContentType="application/xml"/>'+types.join('')+'</Types>';
  return zipWorkbook(files,undefined,asBytes);
}
