const TAU=Math.PI*2, cos=Math.cos,sin=Math.sin,rand=Math.random;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const offset=(p,a,d)=>({x:p.x+cos(a)*d,y:p.y+sin(a)*d});
const choose=a=>a[Math.floor(rand()*a.length)];
const goal=180;
const passives=[
  ['Живучесть','+25 к запасу здоровья и лечение на 40.','#fc5585'],
  ['Разгон','+12% к скорости бега и −0,3 с до следующего рывка.','#55d1ff'],
  ['Магнит','Радиус сбора опыта растёт на 70, а каждый кристалл даёт на 20% больше опыта.','#a793ff'],
  ['Сила Лоща','Урон всех умений увеличивается на 15%.','#ffcc56'],
  ['Второе дыхание','Восстанавливает половину здоровья.','#fe587d']
];
class Battle{
  constructor(id,event){
    this.id=id;this.map=worlds[id];this.event=event;
    this.t=this.kills=this.defeated=this.spawned=this.bonus=this.shake=this.flash=0;
    this.enemies=[];this.shots=[];this.drops=[];this.fx=[];this.areas=[];this.orbs=[];
    this.p={x:0,y:0,hp:120,max:120,level:1,xp:0,need:5,dir:0,face:1,dash:0,cd:0,inv:0,shield:0,rage:0,slow:0,accel:0};
    this.levels=[1,0,0,0,0,0,0,0,0];this.cool=[.18,0,0,0,0];
    this.spawnCD=.45;this.mapCD=6;this.banner=this.map.name;this.until=2;this.pulse=false;
    this.laneWave=0;this.forestCD=4;
    if(!id){
      for(const side of [-1,1])for(let i=0;i<4;i++)this.creep(i===3?1:0,{x:(156+49*i)*side,y:(i%2?40:-40)+side*33});
      this.creep(3,camp(-1,0));this.creep(4,camp(0,-1));this.spawnCD=2;
    }else for(let i=0;i<10;i++)this.spawn(0,offset(this.p,i*TAU/10+.2,135+rand()*210));
  }
  tell(s,t=2){this.banner=s;this.until=this.t+t}
  sound(s){this.event('sound',s)}
  get score(){return this.kills*10+this.defeated*500+Math.floor(this.t)*2+(this.won?2000:0)}
  get power(){return 1+this.bonus+.15*this.levels[8]}
  get dashTime(){return 3.2-this.levels[6]*.3}
  get boss(){return this.enemies.find(e=>e.boss&&!e.dead)}
  get definition(){return [...this.map.skills,...passives]}
  upgrade(i){
    const p=this.p;
    if(i===9)this.heal(p.max*.5);
    else this.levels[i]++;
    if(i<5)this.cool[i]=0;
    if(i===5){p.max+=25;this.heal(40)}
    p.inv=Math.max(.55,p.inv);
    this.ring(p,90,'#eecb62');
  }
  options(){
    let pool=this.levels.map((l,i)=>i).filter(i=>this.levels[i]<(i<5?5:3));
    const out=[];
    if(this.p.hp<this.p.max*.55)pool.push(9);
    while(pool.length&&out.length<3){
      const active=pool.filter(i=>i<5);
      const i=choose(active.length&&out.length<(this.p.level<5?3:2)?active:pool);
      out.push(i);pool=pool.filter(j=>j!==i);
    }
    return out.length?out:[9];
  }
  dash(x,y){
    const p=this.p;
    if(p.cd>0||this.done)return;
    p.dir=x||y?Math.atan2(y,x):p.dir;p.dash=.18;p.cd=this.dashTime;p.inv=.36;
    this.sound('dash');this.ring(p,50,'#fbe5aa');
  }
  spawn(kind,pos,boss=0,mini=false){
    const t=this.t,index=this.spawned;
    const hp=boss?210+index*132+index**2*24:mini?10:(kind===1?46:kind===2?19:13)*(1+t*.011);
    const speed=boss?95+index*6:mini?120:([77,56,72][kind]+rand()*16+t*.39);
    const e={...pos,hp,max:hp,kind,boss,mini,speed,cd:boss?1.4:1+rand()*2,
      r:boss?28:mini?9:kind===1?20:14,phase:rand()*TAU,flash:0,stun:0,slow:0,mark:0,duel:0,hidden:0,
      dash:0,wind:0,souls:0,face:1};
    this.enemies.push(e);return e;
  }
  creep(unit,at){
    const kind=[0,2,1,0,1,1,1,2,2][unit];
    const e=this.spawn(kind,at);e.unit=unit;
    e.speed*=[1,.92,.8,1.48,1.23,1.15,1,.92,1.4][unit];
    if(unit===2){e.hp*=1.3;e.max=e.hp}
    return e;
  }
  laneStep(dt){
    const p=this.p,t=Math.min(this.t,180);
    this.forestCD-=dt;
    if(this.spawnCD<=0&&this.enemies.length<120){
      const wave=++this.laneWave,side=wave%2?1:-1;
      const x=p.x+side*420,y=laneY(x)+Math.round((p.y-laneY(x))/610)*610;
      for(let i=0;i<4+Math.floor(t/70);i++){
        const e=this.creep(i===3?1:0,{x:x+side*i*34,y:y+((i%3)-1)*36});
        e.lane=side;
      }
      if(wave%3===0)this.creep(2,{x:x+side*145,y});
      this.spawnCD=3.6-t*.011;
    }
    if(this.forestCD<=0&&this.enemies.length<120){
      const i=Math.round((p.x-205)/520)+(rand()<.45?choose([-1,1]):0);
      const j=Math.round((p.y-camp(i,0).y)/610);
      const here=camp(i,j);
      if(dist(here,p)<165)here.y+=here.y>p.y?-610:610;
      const type=choose([3,4,5,6,7,8]);
      this.creep(type,here);
      if(type===3||t>30)this.creep(3,{x:here.x+45,y:here.y+18});
      if(t>75)this.creep(choose([3,6,8]),{x:here.x-45,y:here.y-18});
      this.forestCD=3.8-t*.012;
    }
  }
  waves(dt){
    const p=this.p;
    if(this.spawned<6&&this.t>=15+this.spawned*28){
      const n=this.map.order[this.spawned++];
      this.spawn(1,offset(p,rand()*TAU,270),n);
      this.tell(bossName(this.id,n),2.6);this.sound('boss');
    }
    this.spawnCD-=dt;
    if(this.id===0)this.laneStep(dt);
    else if(this.spawnCD<=0&&this.enemies.length<130){
      this.spawnCD=1/(1.25+Math.min(this.t,180)*.029);
      const a=rand()*TAU,group=rand()<.12&&this.t>25?3:1;
      for(let i=0;i<group;i++){
        let kind=this.t>10&&rand()<.19?1:this.t>18&&rand()<.165?2:0;
        this.spawn(kind,offset(p,a+i*.14,410+rand()*95));
      }
    }
    this.mapCD-=dt;
    if(this.mapCD<0){
      this.mapCD=10;
      if(this.id===1)this.zone('grace',offset(p,rand()*TAU,140),78,5,2,'#fff380');
    }
    if(this.id===4){
      const now=this.t%30>20;
      if(now&&!this.pulse)this.tell('Затмение • Темп боя растёт');
      this.pulse=now;
    }
  }
  effect(type,pos,color,dur,extra={}){
    this.fx.push({type,x:pos.x,y:pos.y,color,dur,left:dur,...extra});
  }
  ring(at,r,color='#ffb42a'){this.effect('ring',at,color,.28,{r})}
  sparks(at,color,n=4){
    for(let i=0;i<n&&this.fx.length<300;i++){
      const a=rand()*TAU,v=rand()*110+35;
      this.effect('spark',at,color,.16+rand()*.26,{vx:cos(a)*v,vy:sin(a)*v,size:2+rand()*4});
    }
  }
  text(at,label,color){this.effect('number',at,color,.62,{label,vx:rand()*24-12,vy:-44})}
  zone(type,pos,r,dur,dmg,color,owner=null){
    this.areas.push({type,x:pos.x,y:pos.y,r,dur,left:dur,dmg,color,owner,tick:0});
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
    if(this.fx.length<180)this.text(e,amount,color||'#ffedb8');
    if(e.hp>0)return;
    e.dead=true;this.kills++;
    this.sparks(e,color||this.map.color,e.boss?24:5);
    const {x,y}=e;
    if(e.boss){
      this.defeated++;this.heal(14);this.shake=.22;
      this.ring(e,130,friends[e.boss][3]);this.sound('level');
      this.tell(friends[e.boss][0]+' повержен  •  '+this.defeated+'/6');
      for(const d of this.drops)d.flying=true;
    }else{
      if(this.id===3&&!e.kind&&!e.mini&&rand()<.38){
        this.spawn(0,{x:x-12,y},0,true);this.spawn(0,{x:x+12,y},0,true);
      }
      const dan=!this.id&&this.enemies.find(f=>f.boss===1&&!f.dead);
      if(dan)dan.souls=Math.min(dan.souls+1,10);
      if(rand()<.012)this.drops.push({x:x+16,y,heart:true});
    }
    this.drops.push({x,y,val:e.boss?10:e.kind===1?3:1,flying:!!e.boss});
    if(e.duel>0){this.bonus+=.04;this.text(this.p,'+4%','#ffc24e')}
    if(this.p.rage>0)this.heal(1.1);
    if(e.mark>0)this.blast(e,115,28+this.levels[1]*10,'#ff314c');
  }
  blast(at,r,dmg,color,stun=0){
    let count=0;this.ring(at,r,color);this.sparks(at,color,8);
    for(const e of this.enemies){
      if(e.dead||dist(e,at)>r+e.r)continue;
      this.hit(e,dmg,color);count++;
      if(stun)e.stun=stun*(e.boss?.45:1);
    }
    return count;
  }
  hurt(dmg){
    const p=this.p;
    if(p.inv>0||p.hp<=0)return false;
    if(p.shield>0){
      p.shield=0;p.inv=.7;
      this.blast(p,120+this.levels[3]*10,24+this.levels[3]*8,'#fff19a',1.2);
      return false;
    }
    if(this.id===4&&this.levels[3]){
      dmg*=1-.11*this.levels[3];
      this.blast(p,95,12*this.levels[3],'#ffffff');
    }
    p.hp=Math.max(0,p.hp-Math.ceil(dmg));p.inv=.74;
    this.flash=.26;this.shake=.14;this.sound('hurt');this.text(p,'−'+Math.ceil(dmg),'#ff4444');
    return true;
  }
  shoot(from,a,v,dmg,color,type='bolt',pierce=1,other={}){
    this.shots.push({x:from.x,y:from.y,a,v,dmg,color,type,pierce,life:1.65,age:0,r:8,seen:new Set(),...other});
  }
  hostile(e,a,v=165){
    this.shoot(e,a,v,e.boss?13:8,e.boss?friends[e.boss][3]:'#ff595e','enemy',1,{hostile:true,life:3.6});
  }
  bossSkill(e,a){
    const p=this.p,color=friends[e.boss][3];
    e.cd=3.7;
    if(this.id)return this.variant(e,a);
    switch(e.boss){
      case 1:{
        const n=10+e.souls;
        for(let i=0;i<n;i++)this.hostile(e,a+TAU*i/n,142);
        e.souls=0;this.ring(e,62,color);break;
      }
      case 2:
        e.wind=.92;e.aim=a;e.cd=4.5;break;
      case 3:
        this.zone('drain',p,94,1.3,15,color,e);
        for(let i=0;i<3;i++)this.creep(0,offset(e,TAU*i/3,52));
        break;
      case 4:
        for(let i=-2;i<=2;i++)this.zone('doom',offset(p,a+.42,i*84),58,1.3+.12*i,14,color,e);
        break;
      case 5:
        e.hidden=.84;e.aim=a;this.zone('leap',p,75,.87,16,color,e);break;
      case 6:
        for(let i=-3;i<=3;i++)for(let j=0;j<2;j++){
          const dir=a+j*1.57;
          this.hostile({...offset(offset(p,dir,-310),dir+1.57,i*89),boss:6},dir,174);
        }
        this.ring(e,95,color);e.cd=4.2;break;
    }
  }
  variant(e,a){
    const p=this.p,c=this.map.color;
    const spray=(n,v,spread=TAU/n,turn=0)=>{
      for(let i=0;i<n;i++)this.hostile(e,a+turn+(i-(n-1)/2)*spread,v);
    };
    const call=(kind,n,at=e,r=75,mini=false)=>{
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
    const rush=()=>{e.wind=.9;e.aim=a;e.cd=4.6};
    const leap=()=>{e.hidden=.83;strike(p,83,.88,'leap')};
    e.cd=4.1;this.ring(e,56,c);
    switch(this.id*10+e.boss){
      case 11:spray(5,195,.24);spray(6,122,.24);break;
      case 12:for(let i=0;i<3;i++)strike(offset(e,a,95+i*95),84,.87+i*.34);break;
      case 13:
        for(const f of this.enemies)if(!f.boss&&dist(e,f)<245){f.hp=f.max;this.ring(f,24,c)}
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
      case 36:spray(12,160);spray(12,103,TAU/12,TAU/24);break;
      case 41:call(0,4);spray(5,185,.2);break;
      case 42:rush();for(let j=0;j<5;j++)strike(offset(e,a,j*92),54,1.1+j*.13);break;
      case 43:strike(p,106,1.18,'drain');call(2,2);break;
      case 44:cross(3,a);break;
      case 45:leap();call(0,4,p,212);break;
      case 46:surround(8,155);spray(12,144);break;
    }
  }
  enemyStep(dt){
    const p=this.p, grid=new Map();
    for(const e of this.enemies){
      if(e.dead)continue;
      e.flash-=dt;e.stun-=dt;e.slow-=dt;e.mark-=dt;e.duel-=dt;e.hidden-=dt;e.cd-=dt;
      if(e.hidden>0||e.stun>0)continue;
      const d=dist(e,p);
      let a=angle(e,p),v=e.speed*(this.pulse?1.33:1)*(e.slow>0?.38:1);
      if(d>950){Object.assign(e,offset(p,a+rand()*2-1,485));continue}
      if(e.wind>0){
        e.wind-=dt;if(e.wind<=0)e.dash=.66;continue;
      }else if(e.dash>0){e.dash-=dt;v=730;a=e.aim}
      else if(e.boss){
        if(e.cd<=0&&d<410)this.bossSkill(e,a);
        if(d>360)v*=1.85;
        if(e.duel>0)v*=.18;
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
          this.hostile(e,a);e.cd=3.1+rand()*.8;
          if(this.id===2){this.hostile(e,a+.23);this.hostile(e,a-.23)}
          if(e.unit===7){this.hostile(e,a+.25);this.hostile(e,a-.25)}
          if(e.unit===8)e.cd=2.45;
        }
      }else if(this.id===3)v*=.92+.73*cos(e.phase+this.t*6);
      else if(this.id===4&&!e.kind)a+=.6*sin(e.phase+this.t*4);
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
      if(dist(p,e)<e.r+13)this.hurt(e.boss?18:e.kind===1?13:9);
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
  cast(i,l){
    const p=this.p, foe=this.closest(p,540,[2,9,21].includes(this.id*5+i)),color=this.map.skills[i][2];
    if(!foe)return .1;
    const a=angle(p,foe), dmg=12+7*l, rapid=1-.07*(l-1);
    if(!i&&this.id!==4)this.sound('shot');
    switch(this.id*5+i){
      case 0:
        for(let j=0;j<1+(l>=3)+(l===5);j++)this.shoot(p,a+[0,-.24,.24][j],465,dmg,color,'phoenix',1,{blast:45+6*l});
        return .61*rapid;
      case 1:return 1;
      case 2:
        foe.duel=2+l*.45;this.effect('beam',p,color,.36,{to:foe});
        this.hit(foe,38+l*32,color);return 6.2*rapid;
      case 3:
        this.blast(p,120+15*l,24+14*l,color,.85+l*.22);return 3.7*rapid;
      case 4:
        this.shoot(p,a,650,20+11*l,color,'arrow',6+l,{r:12});return 1.5*rapid;
      case 5:
        this.shoot(p,a,438,dmg+6,color,'arc',4+l,{r:22+5*l});return .62*rapid;
      case 6:
        this.heal(Math.min(8,this.blast(p,116+14*l,dmg+12,color)*1.4));return 3.6*rapid;
      case 7:{
        let from=p,next=foe;const used=new Set();
        for(let j=0;j<l+2&&next;j++){
          this.effect('beam',from,color,.25,{to:next});this.hit(next,dmg+11,color);used.add(next);
          from=next;next=this.closest(from,178,false,used);
        }
        return 2.4*rapid;
      }
      case 8:case 13:
        p.shield=1;this.ring(p,90,color);
        if(this.id===2)this.shots=this.shots.filter(s=>!s.hostile||dist(s,p)>320);
        return 10*rapid;
      case 9:
        this.zone('meteor',foe,98+l*8,.57,65+l*24,color);return 3.8*rapid;
      case 10:
        this.shoot(p,a,540,dmg+12,color,'shell',1,{blast:68+l*6});return .79*rapid;
      case 11:
        for(let j=-1;j<=l;j++)this.shoot(p,a+j*.16,645,dmg*.84,color,'round',2);
        return 1.3*rapid;
      case 12:
        this.zone('mine',p,88+l*9,8,40+l*23,color);return 2.6*rapid;
      case 14:
        for(let j=0;j<1+Math.floor(l/2);j++){
          const at=offset(p,this.t*1.7+j*TAU/(1+Math.floor(l/2)),72);
          this.shoot(at,angle(at,foe),560,dmg*.63,color,'round');
        }return .65;
      case 15:
        this.shoot(p,a,415,dmg+4,color,'leaf',99,{life:1.65,r:24+3*l});return .64*rapid;
      case 16:
        this.zone('spores',foe,75+l*8,3.4,6+4*l,color);return 2.7*rapid;
      case 17:{
        const targets=this.enemies.filter(e=>!e.dead&&dist(e,p)<460);
        for(let j=0;j<l+1;j++)this.zone('star',choose(targets)||foe,60,.36+.08*j,dmg+14,color);
        return 2.55*rapid;
      }
      case 18:
        for(let j=0;j<6+l*2;j++)this.shoot(p,a+j*TAU/(6+l*2),395,dmg,color,'shard',3);
        return 2.3*rapid;
      case 19:
        this.zone('pet',foe,82,.36,dmg+20,color);
        this.effect('leap',p,color,.36,{to:{x:foe.x,y:foe.y}});return 1.58*rapid;
      case 20:{
        const radius=144+15*l;
        if(dist(foe,p)>radius+foe.r)return .05;
        this.sound('shot');this.effect('swing',p,color,.26,{a,r:radius});
        for(const e of this.enemies){
          const d=dist(e,p),dir=angle(p,e);
          if(d>radius+e.r||(d>60&&cos(dir-a)<-.26))continue;
          this.hit(e,32+17*l,color);
          if(!e.boss)Object.assign(e,offset(e,dir,46));
        }
        return .83*rapid;
      }
      case 21:
        foe.mark=4;this.effect('beam',p,color,.3,{to:foe});this.hit(foe,8+l*7,color);return 3.7*rapid;
      case 22:
        this.zone('vortex',offset(p,a,85),140+l*8,2.6,7+l*5,color);return 4.4*rapid;
      case 23:return 1;
      case 24:p.rage=2+l*.65;this.ring(p,116,color);return 11*rapid;
    }
  }
  spells(dt){
    const p=this.p,speed=(p.slow>0?.65:1)*(p.rage>0?1.7:1)*(this.pulse?1.32:1);
    for(let i=0;i<5;i++){
      if(!this.levels[i])continue;
      this.cool[i]-=dt*speed;
      if(this.cool[i]<=0)this.cool[i]=this.cast(i,this.levels[i]);
    }
    this.orbs.length=0;
    const l=this.id===0?this.levels[1]:0;
    if(l)for(let j=0;j<=l;j++){
      const at=offset(p,this.t*3+j*TAU/(l+1),91+14*sin(this.t*4));
      this.orbs.push(at);
      for(const e of this.enemies)if(!e.dead&&dist(e,at)<e.r+17&&!(e.ghost>this.t)){
        this.hit(e,11+5*l,'#7afed4');e.ghost=this.t+.38;this.heal(.48);
      }
    }
    for(const s of this.shots){
      s.life-=dt;s.age+=dt;
      if(s.type==='leaf'&&s.age>.64){
        if(!s.back){s.back=true;s.seen.clear()}
        s.a=angle(s,p);s.v=560;
        if(dist(p,s)<20){s.life=0;continue}
      }
      s.x+=cos(s.a)*dt*s.v;s.y+=sin(s.a)*dt*s.v;
      if(s.hostile){
        if(dist(s,p)<s.r+13){this.hurt(s.dmg);s.life=0}
        continue;
      }
      for(const e of this.enemies){
        if(e.dead||e.hidden>0||s.seen.has(e)||dist(s,e)>s.r+e.r)continue;
        s.seen.add(e);
        if(s.blast)this.blast(s,s.blast,s.dmg,s.color);
        else this.hit(e,s.dmg*(s.type==='arrow'?1+s.age*1.8:1),s.color);
        if(--s.pierce<=0){s.life=0;break}
      }
    }
    this.shots=this.shots.filter(s=>s.life>0);
    for(const z of this.areas){
      z.left-=dt;z.tick-=dt;
      const d=dist(z,p),e=z.owner;
      if(z.type==='mine'&&this.closest(z,52))z.left=0;
      if(z.type==='vortex')for(const f of this.enemies){
        if(!f.dead&&dist(f,z)<z.r&&dist(f,z)>20)Object.assign(f,offset(f,angle(f,z),(f.boss?55:180)*dt));
      }
      if(z.tick<=0){
        z.tick=.42;
        if(z.type==='grace'&&d<z.r)this.heal(2);
        if(z.type==='spores'||z.type==='vortex')for(const f of this.enemies){
          if(!f.dead&&dist(f,z)<z.r+f.r)this.hit(f,z.dmg,z.color);
        }
      }
      if(z.left>0)continue;
      if(['lava','drain','doom','leap'].includes(z.type)){
        if(e&&e.dead)continue;
        if(z.type==='leap'){e.x=z.x;e.y=z.y;e.hidden=0}
        this.ring(z,z.r,z.color);this.sparks(z,z.color,12);
        if(d<z.r&&this.hurt(z.dmg)){
          if(z.type==='drain'||z.type==='leap')e.hp=Math.min(e.max,e.hp+z.dmg*2);
          if(z.type==='doom')p.slow=2.4;
        }
      }else if(['mine','meteor','pet','star'].includes(z.type)){
        this.blast(z,z.r,z.dmg,z.color);
        if(z.type==='pet')for(const f of this.enemies)if(dist(f,z)<z.r)f.slow=1.6;
      }
    }
    this.areas=this.areas.filter(z=>z.left>0);
  }
  collect(dt){
    const p=this.p;
    for(const d of this.drops){
      const r=dist(p,d);
      if(r>1150){d.used=true;continue}
      if(r<112+70*this.levels[7])d.flying=true;
      if(!d.flying)continue;
      if(r>23){Object.assign(d,offset(d,angle(d,p),Math.min(r,510*dt)));continue}
      d.used=true;
      if(d.heart)this.heal(12);else p.xp+=d.val*(1+.2*this.levels[7]);
      this.sound('gem');
    }
    this.drops=this.drops.filter(d=>!d.used);
  }
  step(dt,x=0,y=0){
    if(this.done)return;
    const p=this.p;this.t+=dt;
    this.shake=Math.max(0,this.shake-dt);this.flash=Math.max(0,this.flash-dt);
    p.cd=Math.max(0,p.cd-dt);p.inv-=dt;p.rage-=dt;p.slow-=dt;
    const move=Math.min(1,Math.hypot(x,y));
    p.accel=this.id===2&&move?Math.min(1,p.accel+dt*.72):0;
    if(move&&p.dash<=0)p.dir=Math.atan2(y,x);
    if(x)p.face=x>0?1:-1;
    const v=p.dash>0?840:move*(185+45*p.accel)*(1+.12*this.levels[6]);
    p.x+=cos(p.dir)*v*dt;p.y+=sin(p.dir)*v*dt;p.moving=!!v;
    if(p.dash>0){p.dash-=dt;this.sparks(p,'#fff1cf',2)}
    for(const f of this.fx){
      f.left-=dt;
      if(f.vx!==undefined){f.x+=f.vx*dt;f.y+=f.vy*dt}
    }
    this.fx=this.fx.filter(f=>f.left>0);
    this.waves(dt);this.enemyStep(dt);this.spells(dt);
    this.enemies=this.enemies.filter(e=>!e.dead);
    this.collect(dt);
    if(p.hp<=0||(this.t>=goal&&this.defeated===6)){
      this.done=true;this.won=p.hp>0;this.event('finish',this.won);return;
    }
    if(p.xp>=p.need&&p.level<38){
      p.xp-=p.need;p.level++;const n=p.level-1;p.need=Math.round(5+3*n+.14*n*n);
      this.heal(2);this.sound('level');this.event('upgrade',this.options());
    }
  }
}
