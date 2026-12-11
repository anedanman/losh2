const TAU=Math.PI*2, cos=Math.cos,sin=Math.sin,rand=Math.random;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const offset=(p,a,d)=>({x:p.x+cos(a)*d,y:p.y+sin(a)*d});
const choose=a=>a[Math.floor(rand()*a.length)];
const wrap=a=>Math.atan2(sin(a),cos(a));
const goal=3600, slots=6, talents=5, peak=8;
// Kits differ in strength between worlds. This factor on enemy health evens them out.
const grit=[1.25,.7,.72,1,1.4];
const roman=n=>['','I','II','III','IV','V','VI','VII','VIII'][n]||'';
// Talents take one of five slots and stop at level 5.
const passives=[
  ['Живучесть','+30 к запасу здоровья и лечение на 40.','#fc5585','♥'],
  ['Разгон','+10% к скорости бега и −0,3 с до следующего рывка.','#55d1ff','»'],
  ['Магнит','Радиус сбора опыта растёт на 70, а каждый кристалл даёт на 10% больше опыта.','#a793ff','✦'],
  ['Сила Лоща','Урон всех умений увеличивается на 15%.','#ffcc56','✹'],
  ['Скорострел','Все умения перезаряжаются на 9% быстрее.','#7dffb0','↯'],
  ['Регенерация','Восстанавливает 1 здоровья в секунду.','#ff8fb0','✚'],
  ['Броня','Получаемый урон снижается на 7%.','#c9d4e8','❖'],
  ['Дубль','Шанс 9%, что умение сразу сработает второй раз.','#ffa94d','⁑']
];
// Boosts have no limit. They fill the choice once the build is complete.
const boosts=[
  ['Мощь','+5% к урону всех умений. Без предела.','#ffcc56','▲'],
  ['Закалка','+30 к запасу здоровья. Без предела.','#fc5585','♥'],
  ['Темп','Умения перезаряжаются ещё на 4% быстрее. Без предела.','#7dffb0','↯']
];
class Battle{
  constructor(id,event){
    this.id=id;this.map=worlds[id];this.event=event;
    this.t=this.kills=this.defeated=this.spawned=this.bonus=this.shake=this.flash=this.wave=this.hostiles=this.depth=this.allies=0;
    this.enemies=[];this.shots=[];this.drops=[];this.fx=[];this.areas=[];this.orbs=[];this.casts=[];this.beams=[];
    this.p={x:0,y:0,hp:120,max:120,level:1,xp:0,need:5,dir:0,face:1,dash:0,cd:0,inv:0,shield:0,rage:0,slow:0,accel:0};
    this.kit=[0,1,2,3,4].map(i=>id*5+i).concat(25,26,27,28);
    this.arms=[{key:id*5,l:1,cd:.18}];this.perks=passives.map(()=>0);this.boost=boosts.map(()=>0);this.rerolls=3;
    this.spawnCD=.45;this.mapCD=6;this.banner=this.map.name;this.until=2;this.pulse=false;
    this.laneWave=0;this.forestCD=4;this.lzTick=0;
    this.nextBoss=35;this.shadowAt=600;this.eliteCD=70;this.hordeCD=100;this.stormCD=80;
    if(!id){
      for(const side of [-1,1])for(let i=0;i<4;i++)this.creep(i===3?1:0,{x:(156+49*i)*side,y:(i%2?40:-40)+side*33});
      this.creep(3,camp(-1,0));this.creep(4,camp(0,-1));this.spawnCD=2;
    }else for(let i=0;i<10;i++)this.spawn(0,offset(this.p,i*TAU/10+.2,135+rand()*210));
  }
  tell(s,t=2){this.banner=s;this.until=this.t+t}
  sound(s){this.event('sound',s)}
  get score(){return this.kills*10+this.defeated*500+Math.floor(this.t)*5+(this.won?50000:0)}
  get power(){return 1+this.bonus+.15*this.perks[3]+.05*this.boost[0]}
  get haste(){return 1+.09*this.perks[4]+.04*this.boost[2]}
  get dashTime(){return 3.2-this.perks[1]*.3}
  get boss(){return this.enemies.find(e=>e.boss&&!e.dead)}
  get bosses(){return this.enemies.filter(e=>e.boss&&!e.dead)}
  // Difficulty curves. Everything grows with the minute of the run.
  get minute(){return this.t/60}
  get tier(){return Math.min(8,1+Math.floor(this.t/450))}
  get tough(){const m=this.t/60;return (1+.4*m+.02*m*m+.0008*m*m*m)*grit[this.id]}
  get bossHP(){const m=this.t/60;return (300+260*m+20*m*m)*1.01**m*grit[this.id]}
  get pain(){const m=this.t/60;return 1+.07*m+.0015*m*m}
  get cap(){return Math.min(430,120+this.t*.27)}
  // A weapon the player owns, alone or inside a fusion.
  arm(key){
    for(const w of this.arms){
      if(w.key===key)return {l:w.l,amp:1,F:false};
      if(w.fuse!==undefined&&(fusions[w.fuse][0]===key||fusions[w.fuse][1]===key))return {l:peak,amp:1.5+.3*(w.l-1),F:true};
    }
    return null;
  }
  options(){
    const p=this.p,pool=[],sure=[],have=new Set();
    for(const w of this.arms){
      if(w.fuse!==undefined){have.add(fusions[w.fuse][0]);have.add(fusions[w.fuse][1]);pool.push({t:'star',f:w.fuse})}
      else{have.add(w.key);if(w.l<peak)pool.push({t:'up',key:w.key})}
    }
    fusions.forEach((f,i)=>{
      const a=this.arms.find(w=>w.key===f[0]),b=this.arms.find(w=>w.key===f[1]);
      if(a&&b&&a.l>=peak&&b.l>=peak)sure.push({t:'fuse',f:i});
    });
    if(this.arms.length<slots)for(const key of this.kit)if(!have.has(key))pool.push({t:'new',key});
    const owned=this.perks.filter(Boolean).length;
    this.perks.forEach((l,i)=>{if(l?l<5:owned<talents)pool.push({t:'perk',i})});
    if(p.hp<p.max*.55)pool.push({t:'heal'});
    const out=sure.slice(0,2);
    let rest=pool;
    while(rest.length&&out.length<3){
      const arms=rest.filter(o=>o.t!=='perk'&&o.t!=='heal');
      const o=choose(arms.length&&out.length<(p.level<5?3:1)?arms:rest);
      out.push(o);rest=rest.filter(x=>x!==o);
    }
    const first=Math.floor(rand()*boosts.length);
    // A grown hero is regularly offered an endless boost next to the usual picks.
    if(p.level>=30&&out.length===3&&rand()<.5)out[2]={t:'boost',i:first};
    for(let i=1;out.length<3;i++)out.push({t:'boost',i:(first+i)%boosts.length});
    return out;
  }
  // Text and icon data for one choice. The interface only renders what it gets here.
  describe(o){
    switch(o.t){
      case 'new':case 'up':{
        const [name,desc,color]=skillInfo(o.key),w=this.arms.find(w=>w.key===o.key),f=fusionOf(o.key);
        return {name,desc,color,key:o.key,tag:(o.key<5?abilityOwners[o.key]+' · ':'')+(w?'Ур. '+(w.l+1)+(w.l===peak-1?' · макс.':''):'Новое оружие'),
          hint:f?'Слияние с «'+skillInfo(f[0]===o.key?f[1]:f[0])[0]+'» → '+f[2]:''};
      }
      case 'fuse':case 'star':{
        const f=fusions[o.f],w=this.arms.find(w=>w.fuse===o.f);
        return {name:f[2],desc:o.t==='fuse'?f[3]:'Урон слияния растёт ещё на 30%. Без предела.',color:f[4],key:f[0],key2:f[1],gold:true,
          tag:o.t==='fuse'?'Слияние':'★ '+(w.l+1),hint:o.t==='fuse'?skillInfo(f[0])[0]+' + '+skillInfo(f[1])[0]+'. Освобождает ячейку оружия.':''};
      }
      case 'perk':{
        const [name,desc,color,glyph]=passives[o.i],l=this.perks[o.i];
        return {name,desc,color,glyph,tag:l?'Талант · Ур. '+(l+1):'Новый талант',hint:''};
      }
      case 'boost':{
        const [name,desc,color,glyph]=boosts[o.i];
        return {name,desc,color,glyph,tag:'Усиление · '+(this.boost[o.i]+1),hint:''};
      }
      default:return {name:'Второе дыхание',desc:'Восстанавливает половину здоровья.',color:'#fe587d',glyph:'+',tag:'Лечение',hint:''};
    }
  }
  upgrade(o){
    const p=this.p;
    switch(o.t){
      case 'new':if(!this.arm(o.key)&&this.arms.length<slots)this.arms.push({key:o.key,l:1,cd:0});break;
      case 'up':{const w=this.arms.find(w=>w.key===o.key);if(w&&w.l<peak){w.l++;w.cd=0}break}
      case 'fuse':{
        const f=fusions[o.f];
        if(!this.arms.some(w=>w.key===f[0])||!this.arms.some(w=>w.key===f[1]))break;
        this.arms=this.arms.filter(w=>w.key!==f[0]&&w.key!==f[1]);
        this.arms.push({fuse:o.f,l:1,cd:[0,0]});
        this.tell('Слияние  •  '+f[2],2.6);this.ring(p,190,f[4]);this.sound('boss');break;
      }
      case 'star':{const w=this.arms.find(w=>w.fuse===o.f);if(w)w.l++;break}
      case 'perk':this.perks[o.i]++;if(!o.i){p.max+=30;this.heal(40)}break;
      case 'boost':this.boost[o.i]++;if(o.i===1){p.max+=30;this.heal(30)}break;
      default:this.heal(p.max*.5);
    }
    p.inv=Math.max(.55,p.inv);
    this.ring(p,90,'#eecb62');
  }
  reroll(){
    if(this.rerolls<=0)return null;
    this.rerolls--;return this.options();
  }
  dash(x,y){
    const p=this.p;
    if(p.cd>0||this.done)return;
    p.dir=x||y?Math.atan2(y,x):p.dir;p.dash=.18;p.cd=this.dashTime;p.inv=.36;
    this.sound('dash');this.ring(p,50,'#fbe5aa');
  }
  spawn(kind,pos,boss=0,mini=false){
    const t=this.t,m=t/60,k=this.tier;
    const hp=boss?this.bossHP*(boss===7?1.7:1):(mini?7:kind===1?46:kind===2?19:13)*this.tough;
    const speed=boss?Math.min(150,96+k*6):mini?120+m:[77,56,72][kind]+rand()*16+Math.min(t*.39,74)+m*.4;
    const e={...pos,hp,max:hp,kind,boss,mini,speed,cd:boss?1.4:1+rand()*2,
      r:boss?28:mini?9:kind===1?20:14,phase:rand()*TAU,flash:0,stun:0,slow:0,mark:0,duel:0,hidden:0,
      dash:0,wind:0,souls:0,face:1,tier:k};
    // Late in the run a share of ordinary enemies arrives enraged.
    // They also get faster with time, until nobody can simply outrun them.
    if(!boss&&!mini&&m>9&&rand()<Math.min(.32,(m-9)*.012)){e.fury=1;e.hp=e.max=hp*2.2;e.speed*=1.18+Math.min(.42,(m-9)*.012);e.r*=1.15}
    // Summons and hordes may exceed the wave limit a little, but never without bound.
    if(!boss&&this.enemies.length>=this.cap+90)e.dead=true;
    else this.enemies.push(e);
    return e;
  }
  creep(unit,at){
    const kind=[0,2,1,0,1,1,1,2,2][unit];
    const e=this.spawn(kind,at);e.unit=unit;
    e.speed*=[1,.92,.8,1.48,1.23,1.15,1,.92,1.4][unit];
    if(unit===2){e.hp*=1.3;e.max=e.hp}
    return e;
  }
  // The basic melee enemy of the current world.
  mob(at){return this.id?this.spawn(0,at):this.creep(0,at)}
  // A giant champion of an ordinary enemy type with its own attack.
  elite(at){
    const kind=choose([0,1,2]);
    const e=this.id?this.spawn(kind,at):this.creep(choose([[0,3],[4,5,6],[1,7,8]][kind]),at);
    e.elite=1;e.fury=0;e.max=e.hp=this.bossHP*(kind===1?.4:.28);e.r=(kind===1?20:14)*1.65;e.speed*=.85;e.cd=1.6;
    return e;
  }
  laneStep(dt){
    const p=this.p,t=Math.min(this.t,180),m=this.t/60,cap=this.cap;
    this.forestCD-=dt;
    if(this.spawnCD<=0&&this.enemies.length<cap){
      const wave=++this.laneWave,side=wave%2?1:-1;
      const x=p.x+side*420,y=laneY(x)+Math.round((p.y-laneY(x))/610)*610;
      const n=Math.min(40,4+Math.floor(t/70)+Math.floor(m*.6));
      for(let i=0;i<n;i++){
        const e=this.creep(i%4===3?1:0,{x:x+side*Math.floor(i/3)*34,y:y+((i%3)-1)*38});
        e.lane=side;
      }
      if(wave%3===0)this.creep(2,{x:x+side*145,y});
      this.spawnCD=Math.max(1.1,3.6-t*.011-m*.012);
    }
    if(this.forestCD<=0&&this.enemies.length<cap){
      const i=Math.round((p.x-205)/520)+(rand()<.45?choose([-1,1]):0);
      const j=Math.round((p.y-camp(i,0).y)/610);
      const here=camp(i,j);
      if(dist(here,p)<165)here.y+=here.y>p.y?-610:610;
      const type=choose([3,4,5,6,7,8]);
      this.creep(type,here);
      if(type===3||t>30)this.creep(3,{x:here.x+45,y:here.y+18});
      if(t>75)this.creep(choose([3,6,8]),{x:here.x-45,y:here.y-18});
      for(let n=Math.min(12,Math.floor(m/3));n>0;n--)this.creep(choose([3,4,5,6,7,8]),offset(here,n*1.1,62+n*4));
      this.forestCD=Math.max(1.1,3.8-t*.012-m*.012);
    }
  }
  bossWave(){
    const p=this.p,m=this.t/60,wave=this.wave++,final=this.t>=goal-180,names=[];
    let n=final?6:wave<6?1:m<15?2:m<30?3:m<45?4:5,last=0;
    n=Math.min(n,(final?13:8)-this.bosses.length);
    for(let i=0;i<n;i++){
      last=this.map.order[this.spawned++%6];
      this.spawn(1,offset(p,rand()*TAU,300+rand()*70),last);names.push(friends[last][0]);
    }
    if(final){this.spawn(1,offset(p,rand()*TAU,330),7);this.tell('Финал  •  Все против Лоща',4)}
    else if(n===1)this.tell(bossName(this.id,last)+(this.tier>1?' '+roman(this.tier):''),2.6);
    else if(n)this.tell(names.join(' + ')+(this.tier>1?'  •  '+roman(this.tier):''),2.8);
    if(n||final)this.sound('boss');
    this.nextBoss=final?Infinity:Math.min(goal-180,this.t+(wave<5?55:75));
  }
  waves(dt){
    const p=this.p,m=this.t/60,cap=this.cap;
    if(this.t>=this.nextBoss)this.bossWave();
    if(this.t>=this.shadowAt&&this.t<goal-180){
      this.shadowAt+=600;
      this.spawn(1,offset(p,rand()*TAU,320),7);
      this.tell(bossName(this.id,7)+' '+roman(this.tier),3);this.sound('boss');
    }
    this.spawnCD-=dt;
    if(this.id===0)this.laneStep(dt);
    else if(this.spawnCD<=0&&this.enemies.length<cap){
      const t=this.t;
      this.spawnCD=1/(1.25+.029*Math.min(t,100)+.008*clamp(t-100,0,500)+.004*Math.max(0,t-600));
      const a=rand()*TAU,group=t>25&&rand()<.12+m*.006?3+Math.floor(m/8):1;
      for(let i=0;i<group;i++){
        const kind=t>10&&rand()<.19?1:t>18&&rand()<Math.min(.3,.165+m*.004)?2:0;
        this.spawn(kind,offset(p,a+i*.14,410+rand()*95));
      }
    }
    this.eliteCD-=dt;
    if(this.eliteCD<=0){
      this.eliteCD=Math.max(15,42-m*.6);
      if(this.enemies.filter(e=>e.elite).length<8)
        for(let n=Math.min(4,1+Math.floor(m/12));n>0;n--)this.elite(offset(p,rand()*TAU,430+rand()*60));
    }
    this.hordeCD-=dt;
    if(this.hordeCD<=0){
      this.hordeCD=Math.max(32,58-m*.5);
      const n=Math.min(60,16+Math.floor(m*2)),turn=rand()*TAU;
      if(this.enemies.length<cap+60){
        for(let i=0;i<n;i++)this.mob(offset(p,turn+i*TAU/n,440));
        if(this.t>this.until)this.tell('Орда окружает Лоща',1.8);
      }
    }
    this.stormCD-=dt;
    if(this.stormCD<=0){this.stormCD=Math.max(15,44-m*.55);this.storm()}
    this.mapCD-=dt;
    if(this.mapCD<0){
      this.mapCD=10;
      if(this.id===1)this.zone('grace',offset(p,rand()*TAU,140),78,5,2,'#fff380');
    }
    if(this.id===4){
      const now=this.t%30>20;
      if(now&&!this.pulse&&this.t>this.until)this.tell('Затмение • Темп боя растёт');
      this.pulse=now;
    }
  }
  effect(type,pos,color,dur,extra={}){
    this.fx.push({type,x:pos.x,y:pos.y,color,dur,left:dur,...extra});
  }
  ring(at,r,color='#ffb42a'){if(this.fx.length<420)this.effect('ring',at,color,.28,{r})}
  sparks(at,color,n=4){
    for(let i=0;i<n&&this.fx.length<300;i++){
      const a=rand()*TAU,v=rand()*110+35;
      this.effect('spark',at,color,.16+rand()*.26,{vx:cos(a)*v,vy:sin(a)*v,size:2+rand()*4});
    }
  }
  text(at,label,color){this.effect('number',at,color,.62,{label,vx:rand()*24-12,vy:-44})}
  zone(type,pos,r,dur,dmg,color,owner=null,extra=null){
    this.areas.push({type,x:pos.x,y:pos.y,r,dur,left:dur,dmg,color,owner,tick:0,...extra});
  }
  heal(n){
    if(this.p.hp<=0)return;
    const p=this.p, gain=Math.min(p.max-p.hp,n);
    if(gain<=0)return;
    p.hp+=gain;
    if(gain>=2)this.text(p,'+'+Math.ceil(gain),'#73ffae');
  }
  hit(e,dmg,color){
    if(e.dead||e.hidden>0)return;
    const amount=Math.round(dmg*this.power*(e.mark>0?2:1));
    e.hp-=amount;e.flash=.09;
    if(this.fx.length<180)this.text(e,amount>=1e4?Math.round(amount/1e3)+'k':amount,color||'#ffedb8');
    if(e.hp>0)return;
    e.dead=true;this.kills++;
    this.sparks(e,color||this.map.color,e.boss?24:5);
    const {x,y}=e,worth=1;
    if(e.boss){
      this.defeated++;this.heal(14+this.p.max*.06);this.shake=.22;
      this.rerolls=Math.min(9,this.rerolls+1);
      this.ring(e,130,friends[e.boss][3]);this.sound('level');
      this.tell(friends[e.boss][0]+' повержен  •  Боссов: '+this.defeated);
      for(const d of this.drops)d.flying=true;
      this.drops.push({x:x+18,y,heart:true});
    }else{
      if(this.id===3&&!e.kind&&!e.mini&&!e.shade&&rand()<.38){
        this.spawn(0,{x:x-12,y},0,true);this.spawn(0,{x:x+12,y},0,true);
      }
      const dan=!this.id&&this.enemies.find(f=>f.boss===1&&!f.dead);
      if(dan)dan.souls=Math.min(dan.souls+1,10);
      if(rand()<(e.elite?.6:.012))this.drops.push({x:x+16,y,heart:true});
    }
    this.drops.push({x,y,val:(e.boss?12:e.elite?8:e.kind===1?3:1)*worth*(e.fury?2:1),flying:!!e.boss});
    // Gems left far behind fly to Losh by themselves, so the field never overflows.
    if(this.drops.length>260)this.drops[this.drops.length-261].flying=true;
    if(e.duel>0&&this.bonus<1){this.bonus+=.02;this.text(this.p,'+2%','#ffc24e')}
    if(this.p.rage>0)this.heal(.12);
    if(e.mark>0&&this.depth<10){
      const mk=this.arm(21);
      this.depth++;this.blast(e,115,(28+(mk?mk.l:1)*10)*(mk?mk.amp:1),'#ff314c');this.depth--;
    }
  }
  blast(at,r,dmg,color,stun=0){
    let count=0;this.ring(at,r,color);this.sparks(at,color,8);
    for(const e of this.enemies){
      if(e.dead||dist(e,at)>r+e.r)continue;
      this.hit(e,dmg,color);count++;
      if(stun&&!(e.lock>this.t)){
        e.stun=stun*(e.boss||e.elite?.45:1);e.lock=this.t+e.stun+(e.boss?3:1.2);
      }
    }
    return count;
  }
  // Remove hostile projectiles around a point.
  clear(at,r){
    for(const s of this.shots)if(s.hostile&&!s.gone&&dist(s,at)<r){
      s.gone=true;
      if(this.fx.length<260)this.sparks(s,s.color,1);
    }
  }
  hurt(dmg){
    const p=this.p;
    if(p.inv>0||p.hp<=0)return false;
    if(p.shield>0){
      const sh=this.arm(8)||this.arm(13)||{l:1,amp:1};
      p.shield=0;p.inv=.7;
      this.blast(p,120+Math.min(5,sh.l)*10,(24+sh.l*8)*sh.amp,'#fff19a',1.2);this.clear(p,130);
      return false;
    }
    dmg*=this.pain*(1-.07*this.perks[6]);
    const ar=this.arm(23);
    if(ar){
      dmg*=1-.05*Math.min(5,ar.l);
      this.blast(p,95,12*ar.l*ar.amp,'#ffffff');
    }
    dmg=Math.max(1,Math.round(dmg));
    p.hp=Math.max(0,p.hp-dmg);p.inv=.74;
    this.flash=.26;this.shake=.14;this.sound('hurt');this.text(p,'−'+dmg,'#ff4444');
    this.clear(p,115);
    return true;
  }
  shoot(from,a,v,dmg,color,type='bolt',pierce=1,other={}){
    this.shots.push({x:from.x,y:from.y,a,v,dmg,color,type,pierce,life:1.65,age:0,r:8,seen:new Set(),...other});
  }
  // One enemy projectile. Options: r, life, spin (curve), split (burst into a ring when it ends).
  hostile(e,a,v=165,o){
    if(this.hostiles>=620)return;
    this.hostiles++;
    this.shots.push({x:e.x,y:e.y,a,v,dmg:e.boss?13:8,color:e.boss?friends[e.boss][3]:e.color||'#ff595e',
      type:'enemy',pierce:1,life:3.6,age:0,r:8,hostile:true,...o});
  }
  fan(e,a,n,spread,v,o){for(let i=0;i<n;i++)this.hostile(e,a+(i-(n-1)/2)*spread,v,o)}
  nova(e,n,v,turn=0,o){for(let i=0;i<n;i++)this.hostile(e,turn+i*TAU/n,v,o)}
  // Repeats fn every `rate` seconds for `dur` seconds while its owner is alive.
  channel(e,dur,rate,fn){this.casts.push({e,left:dur,rate,tick:0,i:0,fn})}
  channels(dt){
    for(const c of this.casts){
      c.left-=dt;c.tick-=dt;
      if(c.e&&c.e.dead)c.left=0;
      else if(c.left>0&&c.tick<=0&&!(c.e&&(c.e.hidden>0||c.e.stun>0))){c.tick=c.rate;c.fn(c.i++)}
    }
    this.casts=this.casts.filter(c=>c.left>0);
  }
  bossSkill(e,a){
    const k=e.tier,moves=Math.min(4,1+k);
    let pick=e.casts?Math.floor(rand()*moves):0;
    if(e.casts&&pick===e.last)pick=(pick+1)%moves;
    e.last=pick;e.casts=(e.casts||0)+1;
    e.cd=Math.max(1.3,3.1-.22*(k-1))*(.9+rand()*.2);
    this.move(e,a,pick);
    // Strong bosses chain a second attack.
    if(k>=4&&rand()<.22*(k-3))
      this.channel(e,.75,.7,i=>i&&this.move(e,angle(e,this.p),(pick+1+Math.floor(rand()*(moves-1)))%moves));
  }
  move(e,a,pick){
    if(e.dead)return;
    const k=e.tier;
    this.ring(e,56,friends[e.boss][3]);
    if(pick===1)this.solo(e,a,k);
    else if(pick>1)this.theme(e,a,k,pick-2);
    else if(e.boss===7){e.wind=.8;e.aim=a;e.cd+=.7;this.nova(e,10+2*k,125,a)}
    else if(this.id)this.variant(e,a,k);
    else this.signature(e,a,k);
  }
  // Signature attacks of the six friends in the first world.
  signature(e,a,k){
    const p=this.p,color=friends[e.boss][3];
    switch(e.boss){
      case 1:{
        const n=10+e.souls+2*(k-1);
        this.nova(e,n,142,a);
        if(k>=3)this.channel(e,.6,.5,i=>i&&this.nova(e,n,112,a+Math.PI/n));
        e.souls=0;this.ring(e,62,color);break;
      }
      case 2:
        e.wind=.92;e.aim=a;e.cd+=.8;break;
      case 3:
        this.zone('drain',p,94,1.3,15,color,e);
        for(let i=0;i<3+Math.floor(k/2);i++)this.creep(0,offset(e,TAU*i/3+i*.4,52));
        break;
      case 4:{
        const n=2+(k>3);
        for(let i=-n;i<=n;i++)this.zone('doom',offset(p,a+.42,i*84),58,1.3+.12*i,14,color,e);
        break;
      }
      case 5:
        e.hidden=.84;e.aim=a;this.zone('leap',p,75,.87,16,color,e);break;
      case 6:
        for(let i=-3;i<=3;i++)for(let j=0;j<2;j++){
          const dir=a+j*1.57;
          this.hostile({...offset(offset(p,dir,-310),dir+1.57,i*89),boss:6},dir,174);
        }
        this.ring(e,95,color);e.cd+=.5;break;
    }
  }
  // Signature attacks in the other four worlds.
  variant(e,a,k){
    const p=this.p,c=this.map.color,more=Math.floor((k-1)/2);
    const spray=(n,v,spread,turn=0)=>{
      n+=more;
      if(spread===undefined)spread=TAU/n;
      for(let i=0;i<n;i++)this.hostile(e,a+turn+(i-(n-1)/2)*spread,v);
    };
    const call=(kind,n,at=e,r=75,mini=false)=>{
      n+=Math.floor(k/3);
      for(let i=0;i<n;i++)this.spawn(kind,offset(at,a+i*TAU/n,r),0,mini);
    };
    const strike=(at,r,delay,type='lava')=>this.zone(type,at,r,delay,14,c,e);
    const cross=(n,dir)=>{
      for(let i=-n;i<=n;i++){
        strike(offset(p,dir,i*86),56,1.2+i*.07);
        if(i)strike(offset(p,dir+TAU/4,i*86),56,1.25+i*.07);
      }
    };
    const surround=(n,r,skip=false)=>{
      for(let j=skip?1:0;j<n;j++)strike(offset(p,a+j*TAU/n,r),51,1.25);
    };
    const rush=()=>{e.wind=.9;e.aim=a;e.cd+=.9};
    const leap=()=>{e.hidden=.83;strike(p,83,.88,'leap')};
    switch(this.id*10+e.boss){
      case 11:spray(5,195,.24);spray(6,122,.24);break;
      case 12:for(let i=0;i<3+more;i++)strike(offset(e,a,95+i*95),84,.87+i*.34);break;
      case 13:
        for(const f of this.enemies)if(!f.boss&&!f.elite&&dist(e,f)<245){f.hp=f.max;this.ring(f,24,c)}
        call(0,4);break;
      case 14:for(let i=-2;i<=2;i++)strike(offset(p,a+1.57,92*i),65,1.38+i*.17,'doom');break;
      case 15:call(2,2);spray(3,225,.22);break;
      case 16:surround(8,175);strike(p,81,1.62);break;
      case 21:spray(7,210,.265);break;
      case 22:rush();call(0,2);break;
      case 23:call(0,3,p,244);break;
      case 24:cross(2,a+.6);break;
      case 25:
        Object.assign(e,offset(p,a,260));e.hidden=.63;e.wind=.78;e.aim=a+Math.PI;
        spray(3,179,.28,Math.PI);break;
      case 26:for(let i=-3;i<=3;i++)strike(offset(p,a+1.57,i*67),70,1.4);break;
      case 31:spray(10,145);call(1,2);break;
      case 32:surround(7,108,true);strike(p,57,1.25);break;
      case 33:call(0,7,e,82,true);break;
      case 34:rush();call(2,2);break;
      case 35:leap();spray(9,135);break;
      case 36:spray(12,160);spray(12,103,undefined,TAU/24);break;
      case 41:call(0,4);spray(5,185,.2);break;
      case 42:rush();for(let j=0;j<5;j++)strike(offset(e,a,j*92),54,1.1+j*.13);break;
      case 43:strike(p,106,1.18,'drain');call(2,2);break;
      case 44:cross(3,a);break;
      case 45:leap();call(0,4,p,212);break;
      case 46:surround(8,155);spray(12,144);break;
    }
  }
  // A personal second attack. Each friend keeps it in every world.
  solo(e,a,k){
    const p=this.p,c=friends[e.boss][3];
    switch(e.boss){
      case 1: // three blasts in a row toward Losh
        for(const turn of k>=4?[-.5,0,.5]:k>=2?[-.28,.28]:[0])
          for(let i=1;i<=3;i++)this.zone('lava',offset(e,a+turn,i*105),66,.65+i*.22,14,c,e);
        break;
      case 2: // shock rings
        this.channel(e,.5*Math.ceil(k/3)+.3,.5,i=>this.nova(e,11+2*k,150+i*18,i*.2));break;
      case 3:{ // tombstone that spins out a slow spiral
        const at={x:e.x,y:e.y,boss:3},arms=1+(k>2)+(k>5);
        this.zone('turret',at,30,5,0,c);
        this.channel(e,5,.16,i=>{for(let j=0;j<arms;j++)this.hostile(at,i*.33+j*TAU/arms,105,{life:4.2})});
        for(let i=0;i<2;i++)this.mob(offset(e,a+i*Math.PI,60));
        break;
      }
      case 4: // burning seals rain around Losh
        this.channel(e,2.4,Math.max(.09,.22-.016*k),()=>this.zone('doom',offset(p,rand()*TAU,rand()*270),54,1.15,14,c,e));break;
      case 5: // rapid aimed burst
        this.channel(e,1.1+.12*k,.11,()=>this.hostile(e,angle(e,p)+(rand()-.5)*.24,255));break;
      case 6: // slow orbs that burst into rings
        this.fan(e,a,1+Math.floor(k/3),.5,96,{r:15,life:1.25,split:9+2*k});break;
      case 7: // illusions and a fast fan
        for(let i=0;i<2+Math.floor(k/3);i++){
          const f=this.mob(offset(e,a+1.2+i*2.1,70));
          f.shade=1;f.fury=0;f.lane=0;f.max=f.hp=e.max*.06;f.speed=150;f.r=16;
        }
        this.fan(e,a,5+k,.17,235);break;
    }
  }
  // Two bullet patterns per world. Bosses learn them at ranks II and III.
  theme(e,a,k,which){
    const p=this.p,c=this.map.color,from=at=>({x:at.x,y:at.y,boss:e.boss});
    switch(this.id*2+which){
      case 0:{ // spiral
        const arms=2+(k>3)+(k>6);
        this.channel(e,2+.15*k,.09,i=>{for(let j=0;j<arms;j++)this.hostile(e,a+i*.26+j*TAU/arms,150)});break;
      }
      case 1:{ // wall with a gap
        const wall=()=>{
          const g=Math.floor(rand()*9)-4,dir=angle(e,p);
          for(let i=-7;i<=7;i++)if(Math.abs(i-g)>1)this.hostile(from(offset(e,dir+TAU/4,i*44)),dir,135+7*k,{life:5});
        };
        this.channel(e,k>=5?1.3:.2,1.1,wall);break;
      }
      case 2: // two curving rings
        this.nova(e,9+2*k,132,a,{spin:.6,life:4.2});this.nova(e,9+2*k,132,a,{spin:-.6,life:4.2});break;
      case 3: // seals around Losh, then one in the middle
        for(let j=0;j<6+k;j++)this.zone('lava',offset(p,a+j*TAU/(6+k),150),52,1.2,14,c,e);
        this.zone('lava',p,70,1.75,14,c,e);break;
      case 4: // shotgun volleys
        this.channel(e,.95,.3,()=>this.fan(e,angle(e,p),4+k,.12,225+rand()*50));break;
      case 5: // creeping barrage
        for(let j=0;j<6+k;j++){
          this.zone('lava',offset(e,a,90+j*78),58,.8+j*.15,14,c,e);
          if(k>=4)this.zone('lava',offset(offset(e,a+TAU/4,125),a,90+j*78),58,1+j*.15,14,c,e);
        }
        break;
      case 6: // spore bombs
        this.nova(e,3+Math.floor(k/2),88,a,{r:15,life:1.15,split:8+k});break;
      case 7: // weaving vines
        this.channel(e,2+.1*k,.1,i=>{
          const aim=angle(e,p),turn=sin(i*.55)*.62;
          this.hostile(e,aim+turn,172);
          if(k>=3)this.hostile(e,aim-turn,172);
        });break;
      case 8:{ // ring closing on Losh
        const n=16+2*k,g=Math.floor(rand()*n),at={x:p.x,y:p.y};
        for(let i=0;i<n;i++){
          const d=(i-g+n)%n;
          if(d<3||(k<5&&Math.abs(d-n/2)<1.5))continue;
          const pos=offset(at,a+i*TAU/n,390);
          this.hostile(from(pos),angle(pos,at),100+4*k,{life:6.5});
        }
        break;
      }
      case 9: // two counter-rotating spirals
        this.channel(e,2.2+.1*k,.1,i=>{
          for(let j=0;j<1+(k>4);j++){
            this.hostile(e,a+i*.3+j*Math.PI,140);this.hostile(e,a-i*.3+Math.PI/2+j*Math.PI,140);
          }
        });break;
    }
  }
  champion(e,a){
    const k=this.tier,p=this.p;
    e.cd=Math.max(1.9,3.5-.17*k);
    this.ring(e,48,'#ff8a5c');
    if(e.kind===0)this.nova(e,8+2*k,128,a);
    else if(e.kind===1){
      this.zone('lava',e,112,1,13,'#ffba55',e);
      for(let i=1;i<=2+Math.floor(k/2);i++)this.zone('lava',offset(e,a,70+i*85),56,.7+i*.2,13,'#ffba55',e);
    }else this.channel(e,.9,.28,()=>this.fan(e,angle(e,p),3+Math.floor(k/2)*2,.2,180));
  }
  // Arena-wide bullet patterns that do not depend on any enemy.
  storm(){
    const p=this.p,k=this.tier,c=this.map.color,src=at=>({x:at.x,y:at.y,color:c});
    const kind=choose(this.t<240?[0,1]:[0,1,2,3,4]);
    switch(kind){
      case 0:{
        const turn=rand()*TAU;
        const wall=i=>{
          const dir=turn+i*TAU/4,n=12,g=Math.floor(rand()*(2*n-5))-n+2,base=offset(p,dir,-700);
          for(let j=-n;j<=n;j++)if(Math.abs(j-g)>1)this.hostile(src(offset(base,dir+TAU/4,j*46)),dir,150+6*k,{life:9});
        };
        this.channel(null,k>=6?2.8:k>=3?1.5:.2,1.3,wall);break;
      }
      case 1:
        this.channel(null,3,Math.max(.07,.2-.02*k),()=>this.zone('lava',offset(p,rand()*TAU,40+rand()*300),52,1.15,14,c));break;
      case 2:{
        const n=Math.min(5,2+Math.floor(k/2)),turn=rand()*TAU;
        for(let i=0;i<n;i++){
          const at=src(offset(p,turn+i*TAU/n,240+rand()*60)),phase=rand()*TAU;
          this.zone('turret',at,30,5.2,0,c);
          this.channel(null,5.2,.2,j=>{
            if(j<4)return;
            this.hostile(at,phase+j*.42,120,{life:3.2});
            if(k>=4)this.hostile(at,phase+j*.42+Math.PI,120,{life:3.2});
          });
        }
        break;
      }
      case 3:{
        const n=20+2*k,g=Math.floor(rand()*n),at={x:p.x,y:p.y},turn=rand()*TAU;
        for(let i=0;i<n;i++){
          const d=(i-g+n)%n;
          if(d<3||Math.abs(d-n/2)<1.5)continue;
          const pos=offset(at,turn+i*TAU/n,430);
          this.hostile(src(pos),angle(pos,at),95+3*k,{life:8});
        }
        break;
      }
      case 4:
        for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
          const at=src({x:p.x+x*420,y:p.y+y*300});
          this.zone('turret',at,30,4.6,0,c);
          this.channel(null,4.6,Math.max(.3,.55-.03*k),j=>j>1&&this.hostile(at,angle(at,p),200,{life:4}));
        }
        break;
    }
    if(this.t>this.until)this.tell('Шторм  •  '+stormNames[kind],1.8);
  }
  enemyStep(dt){
    const p=this.p, grid=new Map(),m=this.t/60,k=this.tier;
    for(const e of this.enemies){
      if(e.dead)continue;
      e.flash-=dt;e.stun-=dt;e.slow-=dt;e.mark-=dt;e.duel-=dt;e.hidden-=dt;e.cd-=dt;
      if(e.hidden>0||e.stun>0)continue;
      const d=dist(e,p);
      let a=angle(e,p),v=e.speed*(this.pulse?1.33:1)*(e.slow>0?.38:1);
      if(d>950){Object.assign(e,offset(p,p.moving?p.dir+rand()*2.4-1.2:rand()*TAU,520));continue}
      if(e.wind>0){
        e.wind-=dt;if(e.wind<=0)e.dash=.66;continue;
      }else if(e.dash>0){e.dash-=dt;v=730;a=e.aim}
      else if(e.boss){
        if(e.cd<=0&&d<520)this.bossSkill(e,a);
        if(d>360)v*=1.85;
        if(e.duel>0)v*=.18;
      }else if(e.elite){
        if(e.cd<=0&&d<440)this.champion(e,a);
      }else if(e.lane&&d>345&&Math.abs(p.x-e.x)>200){
        const dir=-e.lane;
        a=Math.atan2(Math.cos(e.x/295)*.23*dir,dir);
      }else if(e.unit===2){
        if(d<285)v=0;
        if(d<396&&e.cd<=0){this.zone('lava',p,67,1.3,14,'#ff832b',e);e.cd=3.6}
      }else if(e.unit===4||e.unit===5||e.unit===6){
        if(d<112&&e.cd<=0){
          this.zone('lava',e,103,1.05,12,'#ffba55',e);e.cd=3.5;
        }
      }else if(e.kind===2){
        if(d<235)v*=.1;
        if(d<350&&e.cd<=0){
          // Ranged enemies fire wider fans as the run goes on.
          const side=(this.id===2||e.unit===7?1:0)+Math.min(2,Math.floor(k/3));
          for(let i=-side;i<=side;i++)this.hostile(e,a+i*.23);
          e.cd=(e.unit===8?2.45:3.1+rand()*.8)*Math.max(.6,1-m*.012);
        }
      }else{
        if(e.kind===1&&this.id&&m>6&&d<105&&e.cd<=0){this.zone('lava',e,92,1.05,12,'#ffba55',e);e.cd=4}
        if(this.id===3)v*=.92+.73*cos(e.phase+this.t*6);
        else if(this.id===4&&!e.kind)a+=.6*sin(e.phase+this.t*4);
      }
      e.face=cos(a)>0?1:-1;e.x+=cos(a)*v*dt;e.y+=sin(a)*v*dt;
      // Separate only local neighbors, even in large waves.
      const gx=Math.floor(e.x/54),gy=Math.floor(e.y/54),key=gx+gy*100000;
      for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++){
        const cell=grid.get(key+x+y*100000);if(!cell)continue;
        for(const f of cell){
          const delta=dist(e,f)||1,over=(e.r+f.r)*.94-delta;
          if(over>0){
            const mult=over*.38/delta,dx=(e.x-f.x)*mult,dy=(e.y-f.y)*mult;
            e.x+=dx;e.y+=dy;f.x-=dx;f.y-=dy;
          }
        }
      }
      if(!grid.has(key))grid.set(key,[]);grid.get(key).push(e);
      if(dist(p,e)<e.r+13)this.hurt(e.boss?18:e.elite?15:e.kind===1?13:9);
    }
  }
  closest(from=this.p,range=570,strong=false,exclude=null){
    let best=null,score=Infinity;
    for(const e of this.enemies){
      if(e.dead||e.hidden>0||exclude?.has(e))continue;
      const d=dist(e,from);
      if(d>range)continue;
      const s=strong?d-e.max*4:d-(e.duel>0?300:0);
      if(s<score){score=s;best=e}
    }
    return best;
  }
  // One row of the striped shirt: everything in a long thin band takes damage.
  stripe(x,y,reach,upright,dmg,color){
    const from=upright?{x,y:y-reach}:{x:x-reach,y},to=upright?{x,y:y+reach}:{x:x+reach,y};
    this.effect('beam',from,color,.22,{to,w:20});
    for(const e of this.enemies){
      if(e.dead)continue;
      const along=upright?e.y-y:e.x-x,across=upright?e.x-x:e.y-y;
      if(Math.abs(along)<reach&&Math.abs(across)<e.r+20)this.hit(e,dmg,color);
    }
  }
  // Fires one weapon. `amp` scales its damage, F marks a weapon inside a fusion.
  cast(key,l,amp=1,F=false){
    const p=this.p,q=Math.min(l,5),color=skillInfo(key)[2];
    const foe=this.closest(p,540,key===2||key===9||key===21);
    if(!foe)return .1;
    const a=angle(p,foe),dmg=(12+7*l)*amp,rapid=1-.07*(q-1);
    if(key<20&&key%5===0)this.sound('shot');
    switch(key){
      case 0:{
        const n=1+(l>=3)+(l>=5)+(l>=7);
        for(let j=0;j<n;j++)this.shoot(p,a+(j%2?-1:1)*Math.ceil(j/2)*.24,465,dmg,color,'phoenix',F?3:1,{blast:45+6*q});
        return .61*rapid;
      }
      case 2:
        foe.duel=2+q*.45;this.effect('beam',p,color,.36,{to:foe});
        this.hit(foe,(38+l*32)*amp,color);return 6.2*rapid;
      case 3:
        this.blast(p,120+15*q,(24+14*l)*amp,color,.85+q*.22);
        if(F)for(let j=0;j<14;j++)this.shoot(p,j*TAU/14,395,dmg,color,'shard',3);
        return 3.7*rapid;
      case 4:
        this.shoot(p,a,650,(20+11*l)*amp,color,'arrow',6+l,{r:12,burst:F?72:0});return 1.5*rapid;
      case 5:
        for(const turn of F?[0,2.09,-2.09]:[0])this.shoot(p,a+turn,438,dmg+6*amp,color,'arc',4+l,{r:22+5*q});
        return .62*rapid;
      case 6:
        this.heal(Math.min(F?16:8,this.blast(p,116+14*q,dmg+12*amp,color)*1.4));return 3.6*rapid;
      case 7:{
        let from=p,next=foe;const used=new Set();
        for(let j=0;j<l+2&&next;j++){
          this.effect('beam',from,color,.25,{to:next});this.hit(next,dmg+11*amp,color);used.add(next);
          if(F)this.zone('star',next,60,.3,dmg,color);
          from=next;next=this.closest(from,178,false,used);
        }
        return 2.4*rapid;
      }
      case 8:case 13:
        p.shield=1;this.ring(p,90,color);
        if(key===13)this.clear(p,320);
        return 10*rapid;
      case 9:
        this.zone('meteor',foe,98+q*8,.57,(65+l*24)*amp,color);return 3.8*rapid;
      case 10:
        this.shoot(p,a,540,dmg+12*amp,color,'shell',1,{blast:68+q*6});return .79*rapid;
      case 11:
        for(let j=-1;j<=l;j++)this.shoot(p,a+(j-(l-1)/2)*.16,645,dmg*.84,color,'round',2,F?{blast:42}:{});
        return 1.3*rapid;
      case 12:
        this.zone('mine',p,88+q*9,8,(40+l*23)*amp,color,null,F?{chain:1}:null);return 2.6*rapid;
      case 14:
        for(let j=0;j<this.allies;j++){
          const at=offset(p,this.t*1.7+j*TAU/this.allies,72);
          this.shoot(at,angle(at,foe),560,dmg*.63,color,'round');
        }
        return .65;
      case 15:
        for(const turn of F?[-.35,.35]:[0])this.shoot(p,a+turn,415,dmg+4*amp,color,'leaf',99,{life:1.65,r:24+3*q,thorn:F?dmg*.5:0});
        return .64*rapid;
      case 16:
        this.zone('spores',foe,75+q*8,3.4,(6+4*l)*amp,color);return 2.7*rapid;
      case 17:{
        const targets=this.enemies.filter(e=>!e.dead&&dist(e,p)<460);
        for(let j=0;j<l+1;j++)this.zone('star',choose(targets)||foe,60,.36+.08*j,dmg+14*amp,color,null,F?{spore:(6+4*l)*amp}:null);
        return 2.55*rapid;
      }
      case 18:{
        const n=6+l*2;
        for(let j=0;j<n;j++)this.shoot(p,a+j*TAU/n,395,dmg,color,'shard',F?5:3);
        return 2.3*rapid;
      }
      case 19:
        this.zone('pet',foe,82,.36,dmg+20*amp,color);
        this.effect('leap',p,color,.36,{to:{x:foe.x,y:foe.y}});return 1.58*rapid;
      case 20:{
        const radius=144+15*q;
        if(dist(foe,p)>radius+foe.r)return .05;
        this.sound('shot');this.effect('swing',p,color,.26,{a,r:radius,full:F});
        let n=0;
        for(const e of this.enemies){
          const d=dist(e,p),dir=angle(p,e);
          if(e.dead||d>radius+e.r||(!F&&d>60&&cos(dir-a)<-.26))continue;
          this.hit(e,(27+14*l)*amp,color);n++;
          if(!e.boss&&!e.elite&&!e.fury)Object.assign(e,offset(e,dir,22));
        }
        if(F)this.heal(Math.min(1,n*.06));
        return .83*rapid;
      }
      case 21:
        foe.mark=4;this.effect('beam',p,color,.3,{to:foe});this.hit(foe,(8+l*7)*amp,color);return 3.7*rapid;
      case 22:
        this.zone('vortex',offset(p,a,85),140+q*8,2.6,(7+l*5)*amp,color,null,F?{brand:1}:null);return 4.4*rapid;
      case 24:p.rage=2+q*.65;this.ring(p,116,color);return 11*rapid;
      case 25:{
        const r=135+18*q;
        this.blast(p,r,(18+11*l)*amp,color);this.ring(p,r*.6,color);
        for(const e of this.enemies)if(!e.dead&&!e.boss&&!e.elite&&dist(e,p)<r+e.r)Object.assign(e,offset(e,angle(p,e),38));
        if(F)this.clear(p,r);
        return 2.9*rapid;
      }
      case 26:{
        const reach=300+30*q,rows=1+Math.floor(l/3);
        for(let j=0;j<rows;j++){
          const shift=(j-(rows-1)/2)*46,tone=j%2?'#ffffff':color;
          this.stripe(p.x,p.y+shift,reach,false,(15+9*l)*amp,tone);
          if(F)this.stripe(p.x+shift,p.y,reach,true,(15+9*l)*amp,tone);
        }
        return 1.9*rapid;
      }
      case 28:{
        const reach=215+22*q,half=F?4:.62;
        this.effect('shout',p,color,.3,{a,r:reach,half:Math.min(half,Math.PI)});
        for(const e of this.enemies){
          if(e.dead)continue;
          const d=dist(e,p),dir=angle(p,e);
          if(d>reach+e.r||(d>40&&Math.abs(wrap(dir-a))>half))continue;
          this.hit(e,(24+13*l)*amp,color);
          if(!e.boss&&!e.elite)Object.assign(e,offset(e,dir,55));
        }
        for(const s of this.shots)if(s.hostile&&dist(s,p)<reach&&Math.abs(wrap(angle(p,s)-a))<=half)s.gone=true;
        return 2.5*rapid;
      }
      // Exorcism, Black armor and the glasses work all the time and have no cast.
      default:return 1;
    }
  }
  spells(dt){
    const p=this.p,speed=(p.slow>0?.65:1)*(p.rage>0?1.7:1)*(this.pulse?1.32:1)*this.haste,twice=.09*this.perks[7];
    const ally=this.arm(14);
    this.allies=ally?(1+Math.floor(ally.l/2))*(ally.F?2:1):0;
    for(const w of this.arms){
      if(w.fuse!==undefined){
        const f=fusions[w.fuse],amp=1.5+.15*(w.l-1);
        for(let j=0;j<2;j++){
          w.cd[j]-=dt*speed;
          if(w.cd[j]<=0)w.cd[j]=rand()<twice?.12:this.cast(f[j],peak,amp,true)*.85;
        }
      }else{
        w.cd-=dt*speed;
        if(w.cd<=0)w.cd=rand()<twice?.12:this.cast(w.key,w.l);
      }
    }
    this.orbs.length=0;
    const ex=this.arm(1);
    if(ex){
      const n=(ex.l+1)*(ex.F?2:1);
      for(let j=0;j<n;j++){
        const outer=ex.F&&j%2;
        const at=offset(p,(outer?-2.2:3)*this.t+j*TAU/n,(outer?152:91)+14*sin(this.t*4));
        this.orbs.push(at);
        for(const e of this.enemies)if(!e.dead&&dist(e,at)<e.r+17&&!(e.ghost>this.t)){
          this.hit(e,(11+5*ex.l)*ex.amp,'#7afed4');e.ghost=this.t+.38;this.heal(.48);
        }
      }
    }
    this.beams.length=0;
    const lz=this.arm(27);
    if(lz){
      const n=lz.F?3:1,reach=175+22*Math.min(lz.l,5);
      this.lzTick-=dt;
      const fire=this.lzTick<=0;
      if(fire)this.lzTick=.14;
      for(let j=0;j<n;j++){
        const a=this.t*2.3+j*TAU/n,ux=cos(a),uy=sin(a);
        this.beams.push({a,r:reach});
        if(fire)for(const e of this.enemies){
          if(e.dead)continue;
          const dx=e.x-p.x,dy=e.y-p.y,along=dx*ux+dy*uy;
          if(along>0&&along<reach+e.r&&Math.abs(dy*ux-dx*uy)<e.r+10)this.hit(e,(6+4*lz.l)*lz.amp,gear[2][2]);
        }
      }
    }
    for(const s of this.shots){
      if(s.gone){s.life=0;continue}
      s.life-=dt;s.age+=dt;
      if(s.type==='leaf'){
        if(s.age>.64){
          if(!s.back){s.back=true;s.seen.clear()}
          s.a=angle(s,p);s.v=560;
          if(dist(p,s)<20){s.life=0;continue}
        }
        if(s.thorn&&(s.tick=(s.tick||0)-dt)<=0){
          s.tick=.2;this.shoot(s,rand()*TAU,395,s.thorn,'#66fff8','shard',2);
        }
      }
      if(s.spin){s.a+=s.spin*dt;s.spin*=1-dt}
      s.x+=cos(s.a)*dt*s.v;s.y+=sin(s.a)*dt*s.v;
      if(s.hostile){
        if(dist(s,p)<s.r*.7+9){this.hurt(s.dmg);s.life=0}
        else if(s.life<=0&&s.split)
          for(let i=0;i<s.split&&this.hostiles<620;i++,this.hostiles++)this.shots.push({x:s.x,y:s.y,a:s.a+i*TAU/s.split,v:135,dmg:s.dmg,color:s.color,type:'enemy',pierce:1,life:3,age:0,r:8,hostile:true});
        continue;
      }
      for(const e of this.enemies){
        if(e.dead||e.hidden>0||s.seen.has(e)||dist(s,e)>s.r+e.r)continue;
        s.seen.add(e);
        if(s.blast)this.blast(s,s.blast,s.dmg,s.color);
        else this.hit(e,s.dmg*(s.type==='arrow'?1+s.age*1.8:1),s.color);
        if(s.burst)this.blast(s,s.burst,s.dmg*.5,'#ff9829');
        if(--s.pierce<=0){s.life=0;break}
      }
    }
    this.hostiles=0;
    this.shots=this.shots.filter(s=>{
      if(s.life<=0||s.gone)return false;
      if(!s.hostile)return true;
      if(Math.abs(s.x-p.x)>1050||Math.abs(s.y-p.y)>1050)return false;
      this.hostiles++;return true;
    });
    for(const z of this.areas){
      z.left-=dt;z.tick-=dt;
      const d=dist(z,p),e=z.owner;
      if(z.type==='mine'&&this.closest(z,52))z.left=0;
      if(z.type==='vortex')for(const f of this.enemies){
        if(!f.dead&&dist(f,z)<z.r&&dist(f,z)>20)Object.assign(f,offset(f,angle(f,z),(f.boss?55:180)*dt));
      }
      if(z.tick<=0){
        z.tick=.42;
        if(z.type==='grace'&&d<z.r)this.heal(2+p.max*.012);
        if(z.type==='spores'||z.type==='vortex')for(const f of this.enemies){
          if(f.dead||dist(f,z)>z.r+f.r)continue;
          if(z.brand)f.mark=1;
          this.hit(f,z.dmg,z.color);
        }
      }
      if(z.left>0)continue;
      if(['lava','drain','doom','leap'].includes(z.type)){
        if(e&&e.dead)continue;
        if(z.type==='leap'){e.x=z.x;e.y=z.y;e.hidden=0}
        this.ring(z,z.r,z.color);this.sparks(z,z.color,12);
        if(d<z.r&&this.hurt(z.dmg)){
          if(z.type==='drain'||z.type==='leap')e.hp=Math.min(e.max,e.hp+e.max*.04);
          if(z.type==='doom')p.slow=2.4;
        }
      }else if(['mine','meteor','pet','star'].includes(z.type)){
        this.blast(z,z.r,z.dmg,z.color);
        if(z.type==='pet')for(const f of this.enemies)if(dist(f,z)<z.r)f.slow=1.6;
        if(z.chain)for(const y of this.areas)if(y.type==='mine'&&y.left>.12&&dist(y,z)<240)y.left=.12;
        if(z.spore)this.zone('spores',z,72,2.2,z.spore,'#ff5141');
      }
    }
    this.areas=this.areas.filter(z=>z.left>0);
  }
  collect(dt){
    const p=this.p;
    for(const d of this.drops){
      const r=dist(p,d);
      if(r>1150){d.used=true;continue}
      if(r<112+70*this.perks[2])d.flying=true;
      if(!d.flying)continue;
      if(r>23){Object.assign(d,offset(d,angle(d,p),Math.min(r,(510+r*.5)*dt)));continue}
      d.used=true;
      if(d.heart)this.heal(12+p.max*.05);else p.xp+=d.val*(1+.1*this.perks[2]);
      this.sound('gem');
    }
    this.drops=this.drops.filter(d=>!d.used);
  }
  step(dt,x=0,y=0){
    if(this.done)return;
    const p=this.p;this.t+=dt;
    this.shake=Math.max(0,this.shake-dt);this.flash=Math.max(0,this.flash-dt);
    p.cd=Math.max(0,p.cd-dt);p.inv-=dt;p.rage-=dt;p.slow-=dt;
    if(this.perks[5]&&p.hp>0)p.hp=Math.min(p.max,p.hp+this.perks[5]*dt);
    const move=Math.min(1,Math.hypot(x,y));
    p.accel=this.id===2&&move?Math.min(1,p.accel+dt*.72):0;
    if(move&&p.dash<=0)p.dir=Math.atan2(y,x);
    if(x)p.face=x>0?1:-1;
    const v=p.dash>0?840:move*(185+45*p.accel)*(1+.1*this.perks[1]);
    p.x+=cos(p.dir)*v*dt;p.y+=sin(p.dir)*v*dt;p.moving=!!v;
    if(p.dash>0){p.dash-=dt;this.sparks(p,'#fff1cf',2)}
    for(const f of this.fx){
      f.left-=dt;
      if(f.vx!==undefined){f.x+=f.vx*dt;f.y+=f.vy*dt}
    }
    this.fx=this.fx.filter(f=>f.left>0);
    this.waves(dt);this.enemyStep(dt);this.channels(dt);this.spells(dt);
    this.enemies=this.enemies.filter(e=>!e.dead);
    this.collect(dt);
    if(p.hp<=0||this.t>=goal){
      this.done=true;this.won=p.hp>0;this.event('finish',this.won);return;
    }
    if(p.xp>=p.need){
      p.xp-=p.need;p.level++;const n=p.level-1;p.need=Math.round(5+3*n+.11*n*n);
      this.heal(2+p.max*.02);this.sound('level');this.event('upgrade',this.options());
    }
  }
}
