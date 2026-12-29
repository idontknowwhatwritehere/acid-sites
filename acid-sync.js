'use strict';
function startAcidSync(section,read,apply,legacy){
 const owner='idontknowwhatwritehere', branch='experiment-data',file='measurements.json';
 const api='https://api.github.com/repos/'+owner+'/acid-sites/contents/'+file;
 const bar=document.createElement('div');
 bar.style.cssText='display:flex;align-items:center;justify-content:flex-end;gap:10px;flex-wrap:wrap;padding:6px 3%;background:#eef5f7;color:#284757;font:13px system-ui';
 bar.innerHTML='<span role="status">Загрузка данных…</span><button type="button">Обновить</button><button type="button">Вход для правок</button><button type="button" hidden>Перенести с устройства</button><button type="button" hidden>Сохранить в GitHub</button>';
 document.body.prepend(bar);
 const status=bar.firstChild,[refresh,login,restore,publish]=bar.querySelectorAll('button');
 const dialog=document.createElement('dialog');
 dialog.style.cssText='max-width:min(420px,90vw);border:1px solid #bfced5;border-radius:16px;padding:24px;color:#183748;font:15px/1.5 system-ui';
 dialog.innerHTML='<strong>Вход владельца</strong><p>Создай <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">Fine-grained token</a> для репозитория acid-sites. В Repository permissions выбери Contents → Read and write. Страница хранит токен в памяти до выхода или перезагрузки и отправляется только на api.github.com.</p><input type="password" aria-label="Токен GitHub" autocomplete="off" placeholder="github_pat_…" style="width:100%;padding:10px"><p role="alert"></p><button type="button">Отмена</button> <button type="button">Войти</button>';
 document.body.append(dialog);
 const input=dialog.querySelector('input'),[cancel,enter]=dialog.querySelectorAll('button'),error=dialog.querySelector('[role=alert]');
 let token='',doc,sha,base,busy=false,dirty=false,timer,conflict=false;
 const say=t=>status.textContent=t;
 const pointSelector='input[type=checkbox]:is([aria-label^="Учитывать интервал"],[aria-label^="Учитывать точку"],[aria-label^="Использовать стандарт"],#repro-series input,.series-toggle)';
 const reset=document.createElement('button');
 reset.type='button';reset.hidden=true;reset.textContent='Сбросить выбор';
 bar.insertBefore(reset,refresh);
 const ready=()=>say(token?'Все изменения сохранены · GitHub':reset.hidden?'Точки можно выбирать без входа':'Выбор действует только в этой вкладке');
 reset.onclick=()=>{if(!token&&doc){apply(structuredClone(doc));reset.hidden=true;lock();ready()}};
 document.addEventListener('change',e=>{
   if(!token&&e.target.matches(pointSelector)){reset.hidden=false;ready()}
 },true);
 if(section==='permeability')document.addEventListener('click',e=>{
   if(!token&&e.target.closest('#auto-z,[data-center],#gradient-modes button')){
     reset.hidden=false;ready();
   }
 },true);
 const request=async(url,key,opts={})=>{
   const res=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(18000),...opts,headers:{Accept:'application/vnd.github+json',...(key?{Authorization:'Bearer '+key}:{}),...opts.headers}});
   if(!res.ok)throw Error(String(res.status));
   return res.json();
 };
 async function get(key){
   const data=await request(api+'?ref='+branch,key);
   const value=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(data.content),c=>c.charCodeAt(0))));
   if(!value.calibration?.records||!value.permeability?.edits||!Number.isInteger(value.version))throw Error('format');
   return {value,hash:data.sha};
 }
 function lock(){
   const selector='input:not(dialog input):not(#probe),#color-dialog button[type=submit],#add,#add-series,#paste,#add-acid,#add-row,#reset,#save-sheet,.remove-row,[aria-label^="Удалить строку"],#delete-acid,#reset-color,#tab-color,#cancel-color + button';
   for(const e of document.querySelectorAll(selector)){
     if(!token&&e.matches(pointSelector))continue;
     if(!token&&!e.disabled){e.disabled=true;e.dataset.cloudLock='1'}
     else if(token&&e.dataset.cloudLock){e.disabled=false;delete e.dataset.cloudLock}
   }
   restore.hidden=!token||!legacy;
   publish.hidden=!token||!dirty;
   const label=token?'Выйти':'Вход для правок';if(login.textContent!==label)login.textContent=label;
 }
 new MutationObserver(lock).observe(document.body,{subtree:true,childList:true});
 function install({value,hash}){
   if(section==='permeability'&&!token&&!reset.hidden&&doc&&value.version===doc.version&&sha!==null){
     ready();return;
   }
   if(hash!==sha&&(!doc||value.version>=doc.version)){
     const keepSelection=section==='permeability'&&!token&&!reset.hidden&&doc&&sha!==null&&
       JSON.stringify(value.permeability)===JSON.stringify(doc.permeability);
     const incoming=structuredClone(value);
     if(keepSelection)incoming.permeability=structuredClone(read());
     apply(incoming);
     if(!keepSelection)reset.hidden=true;
     doc=value;sha=hash;base=JSON.stringify(read());
     try{localStorage.setItem('acid-public-cache-v1',JSON.stringify(value))}catch{}
   }
   lock();ready();
 }
 async function pull(){
   if(busy||dirty)return;
   busy=true;
   try{const data=await get(token);if(!dirty)install(data)}
   catch{
     if(!token){
       try{const value=await request('https://raw.githubusercontent.com/'+owner+'/acid-sites/'+branch+'/'+file,'');if(!doc||value.version>doc.version)install({value,hash:'mirror'+value.version});say('Общие данные · Копия GitHub');return}catch{}
       try{const value=JSON.parse(localStorage.getItem('acid-public-cache-v1'));if(value&&!doc)install({value,hash:'cache'})}catch{}
     }
     say('Нет обновления · Показана последняя доступная версия');
   }finally{busy=false}
 }
 function change(){
   if(!token||!doc)return;
   const now=JSON.stringify(read());
   if(now===base&&!dirty)return;
   dirty=true;publish.hidden=false;clearTimeout(timer);
   if(!conflict){say('Изменения ожидают сохранения…');timer=setTimeout(push,1800)}
 }
 async function push(){
   if(!dirty||!token)return;
   if(busy){timer=setTimeout(push,1000);return}
   busy=true;clearTimeout(timer);say('Сохранение…');
   try{
     const fresh=await get(token);
     if(JSON.stringify(fresh.value[section])!==JSON.stringify(doc[section])){
       conflict=true;say('На другом устройстве новая версия. Твои правки не отправлены.');
       if(!confirm('Этот раздел изменён на другом устройстве. Заменить его своими данными? Отмена сохранит правки только на этой странице.'))return;
     }
     const snapshot=JSON.stringify(read());
     const next={...fresh.value,version:fresh.value.version+1,[section]:JSON.parse(snapshot)};
     let binary='';for(const b of new TextEncoder().encode(JSON.stringify(next)))binary+=String.fromCharCode(b);
     const result=await request(api,token,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'Данные · '+section,content:btoa(binary),sha:fresh.hash,branch})});
     base=snapshot;dirty=false;conflict=false;
     const otherChanged=section==='permeability'&&JSON.stringify(doc.calibration)!==JSON.stringify(next.calibration);
     doc=next;sha=otherChanged?'refresh':result.content.sha;
     try{localStorage.setItem('acid-public-cache-v1',JSON.stringify(next))}catch{}
     ready();lock();change();
     if(otherChanged&&!dirty)setTimeout(pull,0);
   }catch(e){say('Не сохранено · '+(e.message==='409'?'Версия изменилась': 'Проверь сеть и права GitHub')+'. Повтори сохранение.')}
   finally{busy=false}
 }
 login.onclick=()=>{
   if(token){if(dirty||busy){say('Сначала сохрани правки');return}token='';lock();ready();return}
   error.textContent='';dialog.showModal();input.focus();
 };
 cancel.onclick=()=>dialog.close();
 dialog.onclose=()=>input.value='';
 enter.onclick=async()=>{
   if(busy){error.textContent='Дождись завершения загрузки';return}
   const key=input.value.trim();input.value='';
   if(!key.startsWith('github_pat_')){error.textContent='Нужен Fine-grained token GitHub';return}
   busy=true;enter.disabled=true;
   try{
     const user=await request('https://api.github.com/user',key);
     if(user.login.toLowerCase()!==owner)throw Error('owner');
     const data=await get(key);
     if(!dialog.open)return;
     const shared=section==='permeability';
     const pending=shared&&!reset.hidden;
     if(pending&&(!doc||JSON.stringify(data.value.permeability)!==JSON.stringify(doc.permeability))){
       error.textContent='Общие данные изменились. Обнови страницу и проверь выбор перед входом.';
       return;
     }
     if(!shared&&!reset.hidden&&!confirm('При входе загрузится общий выбор точек. Продолжить?'))return;
     // Keep the draft only when based on the same measurements. Never import local edits.
     const draft=pending?structuredClone(read()):null;
     sha=null;
     install(data);
     if(draft){
       const merged=structuredClone(doc);
       const target=merged.permeability;
       target.comparison=draft.comparison;
       for(const field of ['excluded','reproExcluded']){
         target[field]=draft[field];
         for(const [name,series] of Object.entries(draft.carriers)){
           if(series[field])((target.carriers??={})[name]??={})[field]=series[field];
         }
       }
       apply(merged);
     }
     token=key;dialog.close();lock();say('Владелец · Автосохранение включено');
     if(shared){
       if(!doc.permeability.comparison)base=null;
       change();
     }
   }catch{error.textContent='Не удалось войти. Проверь владельца, токен и доступ к acid-sites.'}
   finally{busy=false;enter.disabled=false}
 };
 input.onkeydown=e=>{if(e.key==='Enter')enter.click()};
 restore.onclick=()=>{if(token&&!busy&&confirm('Заменить общие данные этого раздела локальной копией, которая была в этом браузере до синхронизации? Изменения будут публичными.')){apply({...structuredClone(doc),[section]:structuredClone(legacy)});change()}};
 refresh.onclick=()=>dirty?push():pull();publish.onclick=push;
 for(const ev of ['input','change','click','submit'])document.addEventListener(ev,e=>{if(!bar.contains(e.target)&&!dialog.contains(e.target)&&token)setTimeout(change,0)},true);
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull();else if(dirty&&!conflict)push()});
 setInterval(()=>{if(!document.hidden)pull()},150000);
 window.addEventListener('focus',()=>{if(!dirty&&(token||(section==='permeability'&&reset.hidden)))pull()});
 if(section==='permeability'){
   // The other tab writes the public cache only after a successful load or save.
   window.addEventListener('storage',event=>{
     if(event.key!=='acid-public-cache-v1'||!event.newValue)return;
     let version;
     try{version=JSON.parse(event.newValue).version}catch{return}
     if(!Number.isInteger(version))return;
     const check=async(attempt=0)=>{
       if(dirty||conflict||doc?.version>=version)return;
       await pull();
       if(attempt<3&&!(doc?.version>=version))setTimeout(()=>check(attempt+1),1500*(attempt+1));
     };
     check();
   });
 }
 lock();pull();
 return pull;
}