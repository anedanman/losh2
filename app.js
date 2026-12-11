'use strict';
const menu=$('#menu'),game=$('#game'),panel=$('#panel'),cover=$('#cover'),renderer=new Painter($('#arena'));
let battle=null,view='',stack=[],focusBack,toastTimer,choices=[],touch=null,activeKeys=new Set(),lastUI=0;
const button=(a,label,css='secondary')=>'<button class="'+css+'" data-action="'+a+'">'+label+'</button>';
const picture=i=>i===4?'background-image:url('+asset('assets/art/eclipse.webp')+');background-size:cover;background-position:center':'background-image:url('+asset('assets/art/worlds.webp')+');background-size:200% 200%;background-position:'+(i%2)*100+'% '+Math.floor(i/2)*100+'%';
function spell(world,i,l){
  if(i>=5)return '<i class="spell passive" style="--tone:'+passives[i-5][2]+'">'+['♥','»','✦','✹','+'][i-5]+'</i>';
  const col=world===4?i%3*50:i*25,row=world===4?Math.floor(i/3)*100:world*100/3;
  return '<i class="spell '+(world===4?'dark':'')+'" style="--tone:'+worlds[world].skills[i][2]+';background-position:'+col+'% '+row+'%">'+(l?'<em>'+l+'</em>':'')+'</i>';
}
let codexMap=0;
function portrait(id,i){
  const file=i?'boss'+id:id===2?'tanks':id?'skins':'friends1';
  const n=i?i-1:id===2?0:Math.max(id-1,0);
  const cols=i?3:2;
  return 'background-image:url('+asset('assets/art/'+file+'.webp')+');background-size:'+cols*100+'% 200%;background-position:'+n%cols*100/(cols-1)+'% '+Math.floor(n/cols)*100+'%';
}
function roster(id){
  return '<div class="browse">'+button('prevWorld',icon('prev'),'step')+'<span>'+worlds[id].name+'</span>'+button('nextWorld',icon('next'),'step')+'</div>'+
    friends.map(([name,t,d,color],i)=>{
      if(i)[t,d]=role(id,i);
      else d=worlds[id].rule;
      return '<div class="entry"><i class="portrait" style="'+portrait(id,i)+'"></i><div><b style="color:'+color+'">'+name+'</b><small>'+t+'</small><p>'+d+'</p></div></div>';
    }).join('');
}
function toast(msg){
  clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').hidden=false;
  toastTimer=setTimeout(()=>$('#toast').hidden=true,2300);
}
function initMenu(){
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
  $('#worlds').innerHTML=worlds.map((w,i)=>'<button class="world" data-world="'+i+'" aria-pressed="false" style="--pos:'+i%2*100+'% '+Math.floor(i/2)*100+'%"><span class="picture"></span><i class="badge">'+icon('check')+'</i><strong>'+w.name+'</strong></button>').join('');
  selectWorld(prefs.world);radio.refresh();resize();
}
function selectWorld(i){
  prefs.world=(i+worlds.length)%worlds.length;
  document.querySelectorAll('.world').forEach((el,j)=>el.setAttribute('aria-pressed',prefs.world===j));save();
}
function launch(){
  stack=[];view='';cover.hidden=true;menu.hidden=true;game.hidden=false;
  clearInput();battle=new Battle(prefs.world,receive);renderer.resize();radio.auto();refreshHUD();renderer.draw(battle);
  $('.status .portrait').style.cssText=portrait(battle.id,0);
}
function backToMenu(){
  battle=null;view='';stack=[];clearInput();cover.hidden=true;game.hidden=true;menu.hidden=false;
  radio.refresh();
}
function receive(type,data){
  if(type==='sound')return radio.sound(data);
  if(type==='upgrade'){choices=data;show('upgrade');return}
  const b=battle,rec=prefs.records[b.id]||{best:0,wins:0,runs:0,kills:0};
  rec.runs++;rec.wins+=data?1:0;rec.best=Math.max(b.score,rec.best);rec.kills=Math.max(rec.kills,b.kills);
  prefs.records[b.id]=rec;save();radio.sound(data?'win':'lose');show('end');
}
function refreshHUD(){
  if(!battle)return;
  const b=battle,p=b.p,boss=b.boss;
  $('#level').textContent='УР. '+p.level;
  $('.hp div').style.width=100*p.hp/p.max+'%';$('#health').textContent=Math.ceil(p.hp)+' / '+p.max;
  $('.xp div').style.width=Math.min(p.xp/p.need*100,100)+'%';
  $('#clock').innerHTML=timeStr(b.t)+'<small>'+(b.t<goal?'Цель 03:00  ·  ':'Добей боссов  ·  ')+'Боссы '+b.defeated+'/6</small>';
  $('#kills span').textContent=b.kills;
  $('#boss').hidden=!boss;
  if(boss){
    $('#boss span').textContent=bossName(b.id,boss.boss);
    $('#boss b').style.width=100*boss.hp/boss.max+'%';
  }
  $('#notice').textContent=b.t<b.until?b.banner:'';
  const loadout=$('#loadout'),signature=b.id+'-'+b.levels.join('');
  if(loadout.dataset.key!==signature){
    loadout.innerHTML=b.levels.slice(0,5).map((l,i)=>l?spell(b.id,i,l):'').join('');
    loadout.dataset.key=signature;
  }
  $('#dash').disabled=p.cd>0;
  $('#dash span').textContent=p.cd>0?p.cd.toFixed(1):matchMedia('(pointer:coarse)').matches?'Рывок':'Пробел';
}
const headings={guide:'Как играть',records:'Рекорды',settings:'Настройки',pause:'Пауза',codex:'Герои',tracks:'Музыка',upgrade:'Новый уровень',skills:'Способности',creeps:'Крипы и нейтралы'};
function show(which,back=false){
  clearInput();
  if(!view)focusBack=document.activeElement;
  if(view&&!back&&view!==which)stack.push(view);
  view=which;cover.hidden=false;
  const b=battle,id=b?.id??prefs.world,map=worlds[id];
  let title=headings[which],html='';
  const slider=(name,text)=>'<label class="row">'+text+'<input type="range" min="0" max="100" data-pref="'+name+'" value="'+Math.round(prefs[name]*100)+'"></label>';
  const toggle=(name,text)=>'<label class="row">'+text+'<input type="checkbox" data-pref="'+name+'" '+(prefs[name]?'checked':'')+'></label>';
  switch(which){
    case 'guide':
      html='<div class="helptext"><p>Продержись три минуты и победи шестерых боссов. Если кто-то из них уцелел, бой продолжится.</p><p><kbd>WASD</kbd> или <kbd>↑ ← ↓ →</kbd> — движение. На телефоне веди пальцем по арене.</p><p><kbd>Пробел</kbd> — рывок сквозь толпу. Во время рывка Лощ неуязвим.</p><p>Лощ атакует сам. Собирай голубые кристаллы и выбирай улучшение мышью или клавишами <kbd>1–3</kbd>. Сердца лечат.</p><p><kbd>Esc</kbd> — пауза. <kbd>M</kbd> — плеер. Клавиши <kbd>[</kbd> и <kbd>]</kbd> меняют трек без паузы.</p></div><p class="rule">'+map.name+'. '+map.rule+'</p>'+button('skills','Способности этого мира');
      break;
    case 'skills':
      html='<p class="sub">'+map.name+'</p>'+map.skills.map(([n,d],i)=>'<div class="entry">'+spell(id,i)+'<div><b>'+n+'</b>'+(!id?'<small>'+abilityOwners[i]+'</small>':'')+'<p>'+d+'</p></div></div>').join('');
      break;
    case 'codex':
      if(!back)codexMap=id;
      html=roster(codexMap)+(!codexMap?button('creeps','Крипы и нейтралы','secondary army'):'' );
      break;
    case 'settings':
      html=slider('music','Музыка')+slider('sfx','Звуки игры')+toggle('shake','Тряска экрана')+toggle('nums','Цифры урона')+button('tracks','Выбор ремикса')+button('full',document.fullscreenElement?'Выйти из полного экрана':'На весь экран');
      break;
    case 'creeps':
      html='<div class="garrison">'+worlds[0].mobs.map((name,i)=>'<div class="unit"><canvas data-unit="'+i+'" width="144" height="144"></canvas><small>'+(i<3?'Линия':'Лес')+'</small><h3>'+name+'</h3><p>'+creepNotes[i]+'</p></div>').join('')+'</div>';break;
    case 'records':
      html=worlds.map((w,i)=>{
        const r=prefs.records[i];
        return '<div class="row record"><i style="'+picture(i)+'"></i><div>'+w.name+'<span>'+(r?'Побед '+r.wins+' из '+r.runs+' · Макс. убийств '+r.kills:'Нет забегов')+'</span></div><span>'+(r?r.best+' очк.':'—')+'</span></div>';
      }).join('')+'<p>За врага дают 10 очков, за босса ещё 500, за секунду выживания 2 и за победу 2000.</p>';break;
    case 'pause':
      html='<p class="sub">'+map.name+' • '+timeStr(b.t)+'</p>'+button('close','Продолжить','primary')+button('guide','Как играть')+button('settings','Настройки')+button('tracks','Музыка')+button('menu','Выйти в меню');
      break;
    case 'tracks':
      html='<p class="sub">'+setNames[0]+'</p>'+radio.names.map((t,i)=>'<button class="trackrow" data-mix="'+i+'"><b>0'+(i+1)+'</b>'+t+'<small>'+(i===5?'1× · ':i===6?'1,125× · ':'')+radio.bpm[i]+' BPM</small></button>').join('')+
        '<div class="seek"><span id="at">0:00</span><input id="seek" aria-label="Позиция трека" type="range" min="0" max="1000" value="0"><span id="total">0:00</span></div>'+
        $('.soundtrack .transport').outerHTML+slider('music','Громкость');
      break;
    case 'upgrade':
      html='<p class="sub">Лощ • Уровень '+b.p.level+' • Выбери усиление</p><div class="choices">'+choices.map((i,j)=>{
        const [n,d]=b.definition[i],l=b.levels[i]||0;
        return '<button class="upgrade" data-choice="'+j+'">'+spell(id,i)+'<strong>'+n+'</strong><small>'+(!id&&i<5?abilityOwners[i]+' · ':'')+(i===9?'Лечение':l?'Ур. '+(l+1):i<5?'Новое':'Бонус')+'</small><p>'+d+'</p></button>';
      }).join('')+'</div>';break;
    case 'end':
      title=b.won?'Победа!':'Лощ пал';
      html='<p class="sub">'+map.name+' • Уровень '+b.p.level+'</p><div class="summary">'+[['Время',timeStr(b.t)],['Убийства',b.kills],['Боссы',b.defeated+'/6'],['Очки',b.score]].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div>'+button('start','Ещё раз','primary')+button('menu','Выбрать мир');
      break;
  }
  panel.classList.toggle('codex',which==='codex');
  panel.classList.toggle('wide',['upgrade','codex','creeps'].includes(which));
  panel.innerHTML=(!['end','upgrade'].includes(which)?button('close',icon('close'),'close'):'')+'<h2 id="panelTitle">'+title+'</h2>'+html;
  if($('.close'))$('.close').setAttribute('aria-label','Назад');
  if(view==='codex'){
    $('.browse button:first-child').setAttribute('aria-label','Предыдущий мир');
    $('.browse button:last-child').setAttribute('aria-label','Следующий мир');
  }
  if(view==='creeps'){
    document.querySelectorAll('[data-unit]').forEach(el=>{
      const draw=()=>{const sprite=renderer.cell('creeps',+el.dataset.unit,3);if(sprite)el.getContext('2d').drawImage(sprite,0,0)};
      if(renderer.sheets.creeps.complete)draw();else renderer.sheets.creeps.addEventListener('load',draw,{once:true});
    });
  }
  panel.scrollTop=0;panel.tabIndex=-1;panel.focus({preventScroll:true});radio.refresh();
}
function dismiss(chosen=false){
  if(!view||view==='end'||view==='upgrade'&&!chosen)return;
  if(stack.length){show(stack.pop(),true);return}
  view='';cover.hidden=true;clearInput();panel.innerHTML='';
  if(!battle&&focusBack?.isConnected)focusBack.focus({preventScroll:true});
}
function pick(j){
  if(view!=='upgrade'||choices[j]===undefined)return;
  battle.upgrade(choices[j]);dismiss(true);refreshHUD();
}
function full(){
  try{
    const a=document.documentElement;
    const p=document.fullscreenElement?document.exitFullscreen():a.requestFullscreen?a.requestFullscreen():a.webkitRequestFullscreen();
    p?.catch(()=>toast('Браузер не разрешил полный экран'));
  }catch{toast('Полный экран недоступен в этом браузере')}
}
function action(a){
  switch(a){
    case 'start':launch();break;
    case 'menu':backToMenu();break;
    case 'close':dismiss();break;
    case 'music':radio.toggle();break;
    case 'prev':case 'next':radio.select(prefs.mix+(a==='prev'?-1:1));break;
    case 'prevWorld':case 'nextWorld':
      codexMap=(codexMap+worlds.length+(a==='prevWorld'?-1:1))%worlds.length;
      show('codex',true);break;
    case 'full':full();break;
    case 'dash':if(battle&&!view)battle.dash(...movement());break;
    default:show(a);
  }
}
document.addEventListener('click',ev=>{
  const el=ev.target.closest('button');
  if(!el){if(ev.target===cover)dismiss();return}
  radio.unlock();
  const d=el.dataset;
  if(d.action!=='music')radio.sound('click');
  if(d.world!==undefined)selectWorld(+d.world);
  if(d.mix!==undefined)radio.select(+d.mix);
  if(d.choice!==undefined)pick(+d.choice);
  if(d.action)action(d.action);
});
let seeking=false;
document.addEventListener('input',ev=>{
  const el=ev.target,key=el.dataset.pref;
  if(key){
    prefs[key]=el.type==='checkbox'?el.checked:el.value/100;
    if(key==='music')radio.volume();if(key==='sfx')radio.sound('click');save();
  }
  if(el.id==='seek'&&isFinite(radio.audio.duration)){seeking=true;radio.audio.currentTime=radio.audio.duration*el.value/1000}
});
document.addEventListener('change',()=>seeking=false);
document.addEventListener('keydown',ev=>{
  if(ev.metaKey||ev.ctrlKey||ev.altKey)return;
  const k=ev.code;
  if(k==='Tab'&&view){
    const items=[...panel.querySelectorAll('button,input')],idx=items.indexOf(document.activeElement);
    ev.preventDefault();items[(idx+(ev.shiftKey?-1:1)+items.length)%items.length]?.focus();return;
  }
  if(view&&k!=='Escape'&&k!=='KeyM'){
    if(view==='codex'&&(k==='ArrowRight'||k==='ArrowLeft'))action(k==='ArrowLeft'?'prevWorld':'nextWorld');
    if(view==='upgrade'&&!ev.repeat&&/^Digit[123]$/.test(k))pick(+k.slice(-1)-1);
    return;
  }
  if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Space'].includes(k))ev.preventDefault();
  if(ev.repeat)return;
  radio.unlock();
  if(k==='Escape'||(k==='KeyP'&&battle)){
    if(view)dismiss();else if(battle)show('pause');return;
  }
  if(k==='KeyM'){if(view==='tracks')dismiss();else if(!view)show('tracks');return}
  if(k==='KeyF'){full();return}
  if(k==='BracketLeft'||k==='BracketRight'){
    radio.select(prefs.mix+(k==='BracketLeft'?-1:1));toast(radio.names[prefs.mix]);return;
  }
  if(battle){
    activeKeys.add(k);
    if(k==='Space')battle.dash(...movement());
  }else if(k==='ArrowLeft'||k==='ArrowRight'){
    selectWorld(prefs.world+(k==='ArrowLeft'?-1:1));
  }else if(k==='Space'||k==='Enter'&&(!ev.target.closest('button')||ev.target.closest('.world'))){
    ev.preventDefault();launch();
  }
});
document.addEventListener('keyup',ev=>activeKeys.delete(ev.code));
function clearInput(){
  activeKeys.clear();touch=null;$('#stick').hidden=true;seeking=false;
}
function movement(){
  if(touch)return [touch.dx,touch.dy];
  const down=(a,b)=>activeKeys.has(a)||activeKeys.has(b);
  return [down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),down('KeyS','ArrowDown')-down('KeyW','ArrowUp')];
}
$('#arena').addEventListener('pointerdown',ev=>{
  if(view||!battle||touch)return;
  touch={id:ev.pointerId,x:ev.clientX,y:ev.clientY,dx:0,dy:0};
  ev.currentTarget.setPointerCapture(ev.pointerId);
  const s=$('#stick');s.hidden=false;s.style.left=touch.x+'px';s.style.top=touch.y+'px';s.firstElementChild.style.transform='none';
});
document.addEventListener('pointermove',ev=>{
  if(!touch||touch.id!==ev.pointerId)return;
  const x=ev.clientX-touch.x,y=ev.clientY-touch.y,d=Math.max(38,Math.hypot(x,y));
  touch.dx=x/d;touch.dy=y/d;
  $('#stick b').style.transform='translate('+touch.dx*38+'px,'+touch.dy*38+'px)';
});
for(const name of ['pointercancel','pointerup','lostpointercapture'])document.addEventListener(name,ev=>{if(touch?.id===ev.pointerId)clearInput()});
function pauseOnBlur(){
  clearInput();if(battle&&!view)show('pause');
}
window.addEventListener('blur',pauseOnBlur);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseOnBlur()});
const ember=$('#embers'),glow=ember.getContext('2d'),idle=matchMedia('(prefers-reduced-motion: reduce)');
function resize(){renderer.resize();ember.width=innerWidth;ember.height=innerHeight}
window.addEventListener('resize',resize);
function particles(t){
  if(idle.matches)return;
  glow.clearRect(0,0,ember.width,ember.height);
  for(let i=1;i<=62;i++){
    const x=(i*.618+sin(i+t*.00064)*.015)%1*ember.width,y=(i*.173-t*.000047%1+1)%1*ember.height,s=i%3+1;
    glow.globalAlpha=(.45+sin(i+t*.002)*.36)*Math.min(1,(1-y/ember.height)*3);
    glow.fillStyle=i%3?'#ffaa42':'#ffea9a';glow.fillRect(x,y,s,s);
    if(i%3===0)glow.fillRect(x+2,y-2,s*.6,s*.6);
  }
}
let last=performance.now(),lastDraw=0;
function loop(now){
  const dt=clamp((now-last)/1000,0,.08);last=now;
  if(battle&&!view){
    const m=movement(),steps=Math.ceil(dt*60);
    for(let i=0;i<steps&&!view;i++)battle.step(dt/steps,...m);
    renderer.draw(battle);
    if(now-lastUI>80||view){refreshHUD();lastUI=now}
  }else if(!battle&&now-lastDraw>32){particles(now);lastDraw=now}
  if(view==='tracks'&&now-lastUI>110&&isFinite(radio.audio.duration)){
    const a=radio.audio;lastUI=now;
    $('#at').textContent=timeStr(a.currentTime);$('#total').textContent=timeStr(a.duration);
    if(!seeking)$('#seek').value=1000*a.currentTime/a.duration;
  }
  requestAnimationFrame(loop);
}
initMenu();requestAnimationFrame(loop);
