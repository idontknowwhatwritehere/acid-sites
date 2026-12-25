const words='ЛИМОННАЯ БЛЕЙН ПРОПИОНОВАЯ МИНДАЛЬНАЯ ГАЗОНОКОСИЛКА РОКЕ НЕОДИМ ЛАНТАН ЕВРОПИЙ МАЛОНОВАЯ МУРАВЬИНАЯ НИТРАТ ТРИБУТИЛФОСФАТ'.split(' ')
const clues=[
  'Трёхосновная кислота, пищевая добавка E330.',
  'Как звали разумный монорельс, обожавший загадки? («Тёмная башня»)',
  'Какую кислоту используют для предотвращения появления плесени в хлебе под кодом E280?',
  'Какая кислота также известна как фенилгликолевая?',
  'С помощью какого садового инструмента Энни Уилкс убивает полицейского? («Мизери»)',
  'Для какой игры предназначался молоток, ставший орудием безумного отца? («Сияние»)',
  'Какой редкоземельный металл используют для изготовления мощных постоянных магнитов на основе железа и бора?',
  'Название какого химического элемента происходит от древнегреческого слова «скрываться» и дало название целому семейству элементов?',
  'Какой лантаноид назван в честь части света?',
  'Какая дикарбоновая кислота занимает промежуточное положение в гомологическом ряду между щавелевой и янтарной?',
  'Какая кислота была впервые получена в 1671 году путём перегонки насекомых?',
  'Как называется анион, входящий в состав практически всех селитр?',
  'Напишите полное название ТБФ.'
]
const acids=new Set([0,2,3,9,10])
const total=words.length
const columns=16
// Positions follow the question numbers. The last coordinate selects across (0) or down (1).
const layout=[[1, 0, 0], [8, 8, 0], [5, 3, 0], [5, 13, 0], [1, 11, 0], [1, 9, 0], [0, 7, 0], [11, 1, 1], [6, 8, 1], [2, 4, 1], [14, 0, 1], [6, 0, 1], [9, 1, 1]]
const paths=layout.map(([x,y,d],i)=>Array.from(words[i],(_,j)=>x+columns*y+j*(d?columns:1)))
const groups=[0,1].map(d=>layout.flatMap((position,i)=>position[2]===d?[i]:[]))
async function readGift(key){
let bytes=t=>Uint8Array.from(atob(t.replaceAll("-","+").replaceAll("_","/")),x=>x.charCodeAt(0))
let data=bytes('o6/4xqn8XBqcKbveDHKyv6q5Fx3XqLnyIyKZW3fuq/Kq4Lrdo1ON31G6+Grdh0bg4tW+HCpGt3Q491Y6plUBcyuub58IlvH8B3nJoSUzChb1YaoMLDB2ChjqUP1BUGOJ9mmyEcGFmg=='),k=await crypto.subtle.importKey('raw',bytes(key),'AES-GCM',false,['decrypt'])
let url=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},k,data.slice(12)))
return url
}
const $=id=>document.getElementById(id)
const storeKey='santa-cross-27-king-v2'
const root=document.documentElement
const prefs=matchMedia('(prefers-reduced-motion: reduce)')
let animated=true
function remember(name,value){try{localStorage.setItem(name,JSON.stringify(value))}catch{}}
function recall(name,def){try{return JSON.parse(localStorage.getItem(name))??def}catch{return def}}
function setMotion(value){
  animated=value
  root.classList.toggle('still',!value)
  root.classList.toggle('allow',!!value)
  $('motion').setAttribute('aria-pressed',String(value))
  $('motion').title=value?'Остановить анимации':'Включить анимации'
  $('globe').disabled=!value
  document.dispatchEvent(new Event('motionchange'))
}
setMotion(!prefs.matches && recall('winterMotion',true))
prefs.addEventListener('change',()=>setMotion(!prefs.matches))
$('motion').onclick=()=>{setMotion(!animated);remember('winterMotion',animated)}
if(!document.fullscreenEnabled)$('fullscreen').hidden=true
$('fullscreen').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen()}
  catch{$('fullscreen').hidden=true}
}
document.onfullscreenchange=()=>{
  const full=document.fullscreenElement
  $('fullscreen').title=full?'Выйти из полноэкранного режима':'На весь экран'
  $('fullscreen').setAttribute('aria-label',$('fullscreen').title)
  $('fullscreen').querySelector('path').setAttribute('d',full?'M9 4v5H4m16 0h-5V4m0 16v-5h5m-16 0h5v5':'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5')
}
let screenId='home',switching=false,busy=false,opened=false,focused=0
const previous=recall(storeKey,[])
const done=new Set(Array.isArray(previous)?previous.filter(n=>Number.isInteger(n)&&n>=0&&n<total):[])
const hints=new Set(),tiles=new Map(),drafts=Array(total).fill('')
const normalize=(t,n)=>{
  const value=t.toUpperCase().replace(/\s/g,'')
  return acids.has(n)?value.replace(/^КИСЛОТА|КИСЛОТА$/g,''):value
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,animated?ms:0))
function setStart(){
  $('start').querySelector('span').textContent=done.size===total?'К подарку':done.size?'Продолжить':'Принять вызов'
}
setStart()
async function show(id){
  if(switching||screenId===id)return
  switching=true
  const old=$(screenId)
  old.classList.add('leaving')
  await wait(340)
  old.hidden=true
  old.classList.remove('leaving')
  setStart()
  document.body.dataset.view=screenId=id
  const page=$(id)
  page.hidden=false
  window.scrollTo(0,0)
  page.querySelector('h1,h2')?.focus({preventScroll:true})
  switching=false
}
$('brand').onclick=()=>{if(!busy){show('home');window.scrollTo(0,0)}}
$('start').onclick=()=>{
  if(done.size===total)return show(opened?'greeting':'reward')
  panels.forEach(p=>display(p,p.index))
  show('puzzle')
}
function replay(node,animation,duration){
  if(animated)node.animate(animation,{duration,easing:'cubic-bezier(.2,.8,.2,1)'})
}
const direction=n=>layout[n][2]
const number=n=>groups[direction(n)].indexOf(n)+1
const labels=['По горизонтали','По вертикали']
const panels=groups.map((list,d)=>{
  const block=$(d?'down':'across')
  const item=name=>block.querySelector('.'+name)
  const panel={d,block,list,index:list.find(n=>!done.has(n))??list[0],locked:false,
    count:item('count'),nav:item('numbers'),body:item('details'),question:item('question'),
    info:item('info'),form:item('entry'),input:item('answer'),hint:item('hint'),msg:item('message'),
    solved:item('solved'),solution:item('solution'),skip:item('skip')}
  panel.buttons=list.map((n,k)=>{
    const b=document.createElement('button')
    b.textContent=k+1
    b.onclick=()=>choose(n)
    panel.nav.append(b)
    return b
  })
  panel.input.onfocus=()=>{focused=d;render()}
  const autoCheck=()=>{
    if(!panel.locked && normalize(panel.input.value,panel.index)===words[panel.index])check(panel)
  }
  panel.input.oninput=e=>{
    drafts[panel.index]=panel.input.value
    panel.msg.textContent=''
    render()
    if(!e.isComposing)autoCheck()
  }
  panel.input.oncompositionend=autoCheck
  panel.input.onchange=autoCheck
  panel.hint.onclick=()=>hint(panel)
  panel.skip.onclick=()=>advance(panel)
  panel.form.onsubmit=e=>{e.preventDefault();check(panel)}
  block.addEventListener('focusin',()=>{focused=d})
  return panel
})
for(const pos of new Set(paths.flat())){
  const ids=paths.flatMap((p,k)=>p.includes(pos)?[k]:[])
  const start=paths.findIndex(p=>p[0]===pos)
  const cell=document.createElement('button')
  cell.className='tile'
  cell.style.gridArea=(1+Math.floor(pos/columns))+' / '+(1+pos%columns)
  cell.innerHTML=(start>=0?'<sup class="dir'+direction(start)+'">'+number(start)+'</sup>':'')+'<span></span>'
  cell.setAttribute('aria-label',ids.map(k=>labels[direction(k)]+' '+number(k)).join(' или '))
  cell.tabIndex=start>=0?0:-1
  cell.onclick=()=>{
    const active=ids.find(i=>panels[direction(i)].index===i)
    const n=ids.find(k=>k!==active&&k===start)??ids.find(k=>k!==active)??ids[0]
    choose(n)
    const block=panels[direction(n)].block
    if(block.getBoundingClientRect().bottom>innerHeight)block.scrollIntoView({block:'nearest',behavior:animated?'smooth':'instant'})
  }
  $('board').append(cell)
  tiles.set(pos,{cell,ids,letter:words[ids[0]][paths[ids[0]].indexOf(pos)]})
}
function known(pos){return hints.has(pos)||tiles.get(pos).ids.some(n=>done.has(n))}
function render(){
  const draftsNow=panels.map(p=>normalize(drafts[p.index],p.index))
  for(const [pos,{cell,letter}] of tiles){
    const filled=known(pos)
    const a=paths[panels[0].index].indexOf(pos),b=paths[panels[1].index].indexOf(pos)
    cell.classList.toggle('filled',filled)
    cell.classList.toggle('horizontal',a>=0&&!done.has(panels[0].index))
    cell.classList.toggle('vertical',b>=0&&!done.has(panels[1].index))
    const entries=[draftsNow[0][a],draftsNow[1][b]]
    cell.lastElementChild.textContent=filled?letter:entries[focused]||entries[1-focused]||''
  }
  for(const p of panels){
    p.hint.querySelector('span').textContent=paths[p.index].every(known)?'Вписать':'Подсказка'
  }
}
function progress(){
  $('score').textContent=done.size+' / '+total
  $('progress').setAttribute('aria-valuenow',done.size)
  $('progress').firstElementChild.style.width=done.size/total*100+'%'
  for(const p of panels){
    const count=p.list.filter(i=>done.has(i)).length
    p.count.textContent=count+' / '+p.list.length
    p.buttons.forEach((b,k)=>{
      const n=p.list[k]
      b.setAttribute('aria-pressed',String(n===p.index))
      b.setAttribute('aria-label','Вопрос '+(k+1)+(done.has(n)?', разгадан':''))
      b.classList.toggle('answered',done.has(n))
    })
  }
}
function answerInfo(n){
  const length=words[n].length
  const note=acids.has(n)?'Без слова «кислота»':n===1?'Имя':n===5?'Название игры':
    [6,7,8].includes(n)?'Название металла':n===11?'Название аниона':n===12?'Одним словом':'В именительном падеже'
  return length+(length===4?' буквы':' букв')+' · '+note
}
function display(p,n){
  if(p.locked)return
  p.index=n
  p.question.textContent=clues[n]
  p.question.classList.toggle('long',clues[n].length>93)
  p.info.textContent=answerInfo(n)
  p.form.hidden=done.has(n)
  p.solved.hidden=!done.has(n)
  p.solution.textContent=done.has(n)?words[n]:''
  p.skip.hidden=p.list.every(i=>done.has(i))
  p.input.value=drafts[n]
  p.msg.textContent=''
  p.msg.className='message'
  render()
  progress()
  replay(p.body,[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],270)
}
function choose(n){
  focused=direction(n)
  display(panels[focused],n)
}
function advance(p){
  const at=p.list.indexOf(p.index)
  const next=p.list.slice(at+1).concat(p.list.slice(0,at)).find(n=>!done.has(n))
  display(p,next??p.index)
}
function hint(p){
  if(p.locked)return
  const path=paths[p.index],pos=path.find(x=>!known(x))
  if(pos===undefined){
    p.input.value=drafts[p.index]=words[p.index]
    check(p)
    return
  }else{
    hints.add(pos)
    replay(tiles.get(pos).cell,[{transform:'scale(1)'},{transform:'scale(1.17)'},{transform:'scale(1)'}],460)
    if(path.every(known)){
      p.input.value=drafts[p.index]=words[p.index]
      check(p)
      return
    }
    p.msg.textContent=path.map(x=>known(x)?tiles.get(x).letter:'_').join(' ')
  }
  p.msg.className='message ok'
  render()
}
async function check(p){
  const n=p.index
  if(p.locked||switching||done.has(n))return
  const word=words[n],given=normalize(p.input.value,n)
  if(given!==word){
    p.msg.className='message'
    p.msg.textContent=given?'Пока не совпало. Попробуйте ещё раз.':'Сначала введите ответ.'
    for(const [j,pos] of paths[n].entries())if(given[j]&&given[j]!==word[j])replay(tiles.get(pos).cell,[{background:'#ff9090'},{background:'#ff9090'},{}],750)
    replay(p.input,[0,-6,5,-4,2,0].map(x=>({transform:'translateX('+x+'px)'})),350)
    p.input.select()
    return
  }
  p.locked=true
  p.input.readOnly=true
  p.input.blur()
  done.add(n)
  remember(storeKey,[...done])
  progress()
  p.msg.className='message ok'
  p.msg.textContent='Верно! '+word[0]+word.slice(1).toLowerCase()+(acids.has(n)?' кислота.':'.')
  render()
  for(const [j,pos] of paths[n].entries()){
    const {cell}=tiles.get(pos)
    cell.style.setProperty('--t',j*30+'ms')
    cell.classList.add('match')
  }
  await new Promise(resolve=>setTimeout(resolve,animated?980:480))
  for(const pos of paths[n])tiles.get(pos).cell.classList.remove('match')
  p.input.readOnly=false
  p.locked=false
  advance(p)
  if(done.size===total&&!panels.some(o=>o.locked)&&screenId==='puzzle')show('reward')
}
async function unlock(raw){
  try{
    const url=await readGift(raw.trim().split('#').pop())
    if(!url.startsWith('https://goldapple.ru/cards/receive/'))throw Error()
    $('voucher').href=url
    $('voucher').hidden=false
    $('keyForm').hidden=true
    $('key').value=''
  }catch{
    $('keyForm').hidden=false
    if(raw)$('keyMessage').textContent='Проверьте, что ссылка скопирована целиком.'
  }
}
$('keyForm').onsubmit=e=>{e.preventDefault();unlock($('key').value)}
$('unwrap').onclick=async()=>{
  if(switching||busy)return
  busy=true
  const decrypt=unlock(location.hash.slice(1))
  const box=document.querySelector('.parcel')
  box.classList.add('opening')
  await wait(300)
  document.dispatchEvent(new Event('celebrate'))
  await Promise.all([decrypt,wait(600)])
  await show('greeting')
  box.classList.remove('opening')
  opened=true
  busy=false
}
document.querySelector('.parcel').onclick=()=>$('unwrap').click()
$('restart').onclick=()=>$('resetDialog').showModal()
$('resetDialog').onclose=()=>{
  if($('resetDialog').returnValue!=='yes')return
  $('resetDialog').returnValue=''
  done.clear()
  hints.clear()
  drafts.fill('')
  panels.forEach(p=>p.index=p.list[0])
  opened=false
  focused=0
  $('voucher').hidden=true
  $('voucher').removeAttribute('href')
  $('key').value=$('keyMessage').textContent=''
  remember(storeKey,[])
  show('home')
}
document.onkeydown=e=>{
  if(screenId!=='puzzle'||switching||busy||e.target.tagName==='INPUT'||e.altKey||e.ctrlKey||e.metaKey)return
  const p=panels[focused]
  if(p.locked)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    const offset=e.key==='ArrowRight'?1:-1
    const k=(p.list.indexOf(p.index)+offset+p.list.length)%p.list.length
    p.buttons[k].click()
    p.buttons[k].focus({preventScroll:true})
  }
  if(!done.has(p.index)&&/^[а-яё]$/i.test(e.key))p.input.focus()
}
