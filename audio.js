const radio=(()=>{
  const audio=$('#music'), files=['original','dnb','dubstep','chip','shadow','syndicate-live','syndicate'], bpm=[140,174,140,156,169,105,105],names=['Оригинал',...setNames.slice(1)];
  // Source vocal time is the shared timeline. Each marker adds a cumulative
  // number of instrumental bars before the following phrase.
  const arrangements={
    'syndicate-live':{speed:1,cuts:[[48.005,1],[89.13,3],[109.51,4],[137.175,6],[178.335,8],[205.73,10]]},
    syndicate:{speed:9/8,cuts:[[102.66,2],[123.285,4],[205.73,8]]}
  };
  function lyricTime(i,t){
    const edit=arrangements[files[i]];
    if(!edit)return t*bpm[i]/140;
    let extra=0;
    for(const [at,bars] of edit.cuts){
      if(t<at/edit.speed+extra)break;
      extra=bars*240/105;
      if(t<at/edit.speed+extra)return at;
    }
    return Math.min(246.98,(t-extra)*edit.speed);
  }
  function trackTime(i,t){
    const edit=arrangements[files[i]];
    if(!edit)return t*140/bpm[i];
    let extra=0;
    for(const [at,bars] of edit.cuts)if(at<=t)extra=bars*240/105;
    return t/edit.speed+extra;
  }
  let ctx, position=0, intent=null, waiting=false;
  function refresh(){
    document.body.classList.toggle('playing',!audio.paused);
    document.querySelectorAll('[data-action="music"]').forEach(b=>{
      b.innerHTML=icon(audio.paused?'play':'pause');
      b.title=audio.paused?'Слушать':'Остановить музыку';b.setAttribute('aria-label',b.title);
    });
    document.querySelectorAll('.mixname').forEach(el=>el.textContent=names[prefs.mix]);
    document.querySelectorAll('[data-mix]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.mix===prefs.mix));
  }
  function volume(){
    audio.volume=prefs.music;
    audio.muted=!prefs.music;
  }
  function start(){
    intent=true;
    audio.play().catch(err=>{if(err.name!=='AbortError'){toast('Не удалось включить трек');refresh()}});
  }
  function toggle(){
    if(audio.paused)start();else{intent=false;audio.pause()}
  }
  function select(i,play=true){
    if(!waiting)position=lyricTime(prefs.mix,audio.currentTime);
    prefs.mix=(i+files.length)%files.length;
    waiting=true;
    audio.src=asset('assets/audio/'+files[prefs.mix]+'.mp3');
    audio.onloadedmetadata=()=>{
      if(position>0&&isFinite(audio.duration))audio.currentTime=Math.min(trackTime(prefs.mix,position),audio.duration-.1);
      waiting=false;
    };
    if(play)start();
    volume();save();refresh();
  }
  function unlock(){
    if(!window.AudioContext)return;
    if(!ctx)ctx=new AudioContext();
    if(ctx.state==='suspended')ctx.resume();
  }
  const last={};
  function sound(kind){
    if(!ctx||!prefs.sfx)return;
    const now=ctx.currentTime;
    if(now-(last[kind]??-5)<(kind==='gem'?.07:.04))return;
    last[kind]=now;
    const sounds={
      click:[[460,640,.06,'square',.075]],
      shot:[[680,176,.11,'triangle',.08]],
      hit:[[125,48,.09,'sawtooth',.043]],
      hurt:[[204,48,.21,'sawtooth',.08]],
      gem:[[990,1440,.09,'sine',.075]],
      dash:[[350,940,.17,'triangle',.13]],
      level:[0,4,7,12].map((n,i)=>[330*2**(n/12),330*2**(n/12),.24,'square',.07,.074*i]),
      boss:[[136,65,.6,'sawtooth',.075],[138,62,.55,'triangle',.09,.16]],
      win:[0,4,7,12,7,12,16,19].map((n,i)=>[294*2**(n/12),294*2**(n/12),.36,'triangle',.16,.125*i]),
      lose:[[330,287,.35,'triangle',.16],[280,208,.38,'triangle',.15,.26],[200,62,.68,'triangle',.19,.5]]
    };
    for(const [a,b,d,type,v,delay=0] of sounds[kind]||[]){
      const osc=ctx.createOscillator(),gain=ctx.createGain(),t=now+delay;
      osc.type=type;osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+d);
      gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(v*prefs.sfx,t+.007);gain.gain.exponentialRampToValueAtTime(.0001,t+d);
      osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+d+.01);
    }
  }
  audio.onplay=audio.onpause=refresh;
  select(prefs.mix,false);
  return {select,volume,start,toggle,refresh,unlock,sound,names,bpm,audio,lyricTime,trackTime,auto:()=>{if(intent===null&&prefs.music)start()}};
})();
