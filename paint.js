// Atlas cells are decoded once. Drawing mirrored floor tiles keeps the world continuous.
class Painter{
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});
    this.sheets={};this.tiles=[];this.cells={};this.dots={};
    for(const name of ['friends1','mobs','darkmobs','floors','skins','tanks','jungle','creeps','boss0','boss1','boss2','boss3','boss4']){
      const im=this.sheets[name]=new Image();
      im.src=asset('assets/art/'+name+'.webp');
    }
    this.resize();
  }
  resize(){
    const w=innerWidth,h=innerHeight,ratio=Math.min(devicePixelRatio||1,2,2200/Math.max(w,h));
    this.canvas.width=Math.round(w*ratio);this.canvas.height=Math.round(h*ratio);
    this.zoom=Math.min(this.canvas.width/490,this.canvas.height/590,Math.max(this.canvas.width/1380,this.canvas.height/810));
    this.w=this.canvas.width/this.zoom;this.h=this.canvas.height/this.zoom;
    const g=this.ctx.createRadialGradient(0,0,Math.min(this.w,this.h)*.27,0,0,Math.hypot(this.w,this.h)*.54);
    g.addColorStop(0,'#07021400');g.addColorStop(1,'#08041baa');this.shade=g;
  }
  cell(name,i,cols){
    const key=name+i,im=this.sheets[name];
    if(this.cells[key])return this.cells[key];
    if(!im.naturalWidth)return;
    const size=im.naturalWidth/cols,box=document.createElement('canvas');
    box.width=box.height=144;const c=box.getContext('2d');
    c.imageSmoothingQuality='high';
    if(name==='creeps'){
      const rows=[0,402,793,1254],j=Math.floor(i/3);
      c.drawImage(im,size*(i%cols)+1,rows[j],size-2,rows[j+1]-rows[j],0,0,144,144);
    }else c.drawImage(im,Math.round(size*(i%cols))+1,Math.round(size*Math.floor(i/cols))+1,Math.floor(size)-2,Math.floor(size)-2,0,0,144,144);
    this.cells[key]=box;
    return box;
  }
  // A cell covered with one color. Used for the shadow of Losh and its illusions.
  tinted(name,i,cols,tone){
    const key=name+i+tone,src=this.cell(name,i,cols);
    if(this.cells[key]||!src)return this.cells[key];
    const box=this.cells[key]=document.createElement('canvas');
    box.width=box.height=144;const c=box.getContext('2d');
    c.drawImage(src,0,0);c.globalCompositeOperation='source-atop';c.fillStyle=tone;c.fillRect(0,0,144,144);
    return box;
  }
  // Enemy bullets are drawn once per color and size, then stamped.
  dot(color,r){
    const key=color+r;let im=this.dots[key];
    if(!im){
      const half=Math.ceil(r*1.75)+1;
      im=this.dots[key]=document.createElement('canvas');im.width=im.height=half*2;
      const g=im.getContext('2d');
      for(const [size,fill] of [[1.75,'#ff1c2857'],[1.25,'#300718'],[1,color],[.5,'#fff1bf']]){
        g.beginPath();g.arc(half,half,r*size,0,TAU);g.fillStyle=fill;g.fill();
      }
    }
    return im;
  }
  sprite(name,i,x,y,size,flip=1,opacity=1,tone=null){
    const cols=name==='mobs'?4:name.startsWith('boss')||name==='creeps'?3:2;
    const im=tone?this.tinted(name,i,cols,tone):this.cell(name,i,cols);
    if(!im)return;
    const c=this.ctx;
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(flip,1);c.globalAlpha*=opacity;
    c.drawImage(im,-size/2,-size/2,size,size);c.restore();
  }
  friend(id,i,x,y,s,face=1){
    if(!i||i===7){
      // Boss 7 is the shadow of Losh: his own sprite of this world, dyed violet.
      const tone=i?'#2a0b52d9':null,big=i?s/69:1;
      if(id===2)this.sprite('tanks',0,x,y,94*big,face,1,tone);
      else if(id)this.sprite('skins',id-1,x,y,78*big,id===1?-face:face,1,tone);
      else this.sprite('friends1',0,x,y,s,face,1,tone);
    }else this.sprite('boss'+id,i-1,x,y,s,id===2||i===1?-face:face);
  }
  mob(id,k,x,y,s,face=1,opacity=1){
    if(id===2&&k<3)return this.sprite('tanks',k+1,x,y,s,face,opacity);
    this.sprite(id===4?'darkmobs':'mobs',id===4?k:id*4+k,x,y,s,id===2||id===4&&k===0?face:-face,opacity);
  }
  circle(x,y,r,col,fill=false,lw=2){
    const c=this.ctx;
    c.beginPath();c.arc(x,y,r,0,TAU);
    if(fill){c.fillStyle=col;c.fill()}else{c.lineWidth=lw;c.strokeStyle=col;c.stroke()}
  }
  line(x,y,x2,y2,col,w){
    const c=this.ctx;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  shadow(x,y,s){
    const c=this.ctx;c.beginPath();c.ellipse(x,y+s*.38,s*.38,s*.125,0,0,TAU);c.fillStyle='#05020b85';c.fill();
  }
  jungle(left,top,p){
    const c=this.ctx,r=left+this.w+145;
    const start=Math.floor((top-150)/610),end=Math.ceil((top+this.h+300)/610);
    for(let j=start;j<=end;j++){
      c.beginPath();
      for(let x=left;x<=r+16;x+=16)c.lineTo(x,laneY(x)+610*j);
      c.strokeStyle='#130d14ac';c.lineWidth=210;c.stroke();
      c.strokeStyle='#6246359c';c.lineWidth=194;c.stroke();
      c.strokeStyle='#8f735222';c.lineWidth=163;c.stroke();
      for(let i=Math.floor(left/520)-1;i<=Math.ceil(r/520);i++){
        const base=i*520;
        for(let k=0;k<16;k++){
          const x=base+32*k,y=laneY(x)+610*j;
          c.fillStyle=k%2?'#bd9f643f':'#49322066';
          for(const side of [-1,1])c.fillRect(x,y+side*(90+4*sin(i+k*3)),28,7);
        }
        const plant=(n,x,y,s)=>{
          if(y<top-130||y>top+this.h+240)return;
          this.shadow(x,y,s);
          this.sprite('jungle',n,x,y,s,1,dist(p,{x,y})<s*.78?.27:.87);
        };
        const spot=camp(i,j);
        plant(1,spot.x,spot.y,140);
        const tower=base+372;
        plant(2,tower,laneY(tower)+j*610-132,145);
        for(let k=0;k<10;k++){
          const x=base+((k*143)%512),y=laneY(x)+j*610+143+(k*172%322);
          if(dist(spot,{x,y})<104)continue;
          plant(y-j*610<280?0:3,x,y,96+35*cos(i+k*5));
        }
      }
    }
  }
  ground(b){
    const c=this.ctx,p=b.p,floor=this.sheets.floors;
    if(!this.tiles[b.id]&&floor.naturalWidth){
      const tile=this.tiles[b.id]=document.createElement('canvas');
      tile.width=tile.height=1024;
      const g=tile.getContext('2d'),size=floor.naturalWidth/2,id=b.id===0?3:b.id%4;
      if(b.id===0)g.filter='saturate(72%) brightness(110%)';
      if(b.id===4)g.filter='grayscale(100%) brightness(169%) contrast(105%)';
      for(let i=0;i<4;i++){
        g.setTransform(i%2?-1:1,0,0,i<2?1:-1,i%2?1024:0,i<2?0:1024);
        g.drawImage(floor,(id%2)*size+2,Math.floor(id/2)*size+2,size-4,size-4,0,0,512,512);
      }
    }
    const left=p.x-this.w/2-60,top=p.y-this.h/2-60;
    c.fillStyle='#17101e';c.fillRect(left,top,this.w+120,this.h+120);
    if(this.tiles[b.id]){
      for(let x=Math.floor(left/1024)*1024;x<left+this.w+120;x+=1024)
        for(let y=Math.floor(top/1024)*1024;y<top+this.h+120;y+=1024)c.drawImage(this.tiles[b.id],x,y,1025,1025);
    }
    if(b.id===4){
      c.fillStyle=b.pulse?'#9c00163d':'#04020829';c.fillRect(left,top,this.w+120,this.h+120);
      c.strokeStyle='#08080c45';c.lineWidth=1;c.beginPath();
      for(let y=top-200;y<top+this.h+400;y+=5){c.moveTo(left,y);c.lineTo(left+this.w+120,y-180)}
      c.stroke();
    }
    const hash=(x,y)=>{const n=sin(x*91.47+y*42.34)*9823.64;return n-Math.floor(n)};
    if(!b.id)this.jungle(left,top,p);
    else for(let i=Math.floor(left/245)-1;i<=(left+this.w+150)/245;i++)for(let j=Math.floor(top/220)-1;j<=(top+this.h+150)/220;j++){
      const n=hash(i,j),x=i*245+hash(j+73,i)*204,y=j*220+n*186;
      if(n<.21)continue;
      const s=54+42*hash(i-15,j);
      const alpha=dist({x,y},p)<95?.28:.76;
      this.shadow(x,y,s);this.mob(b.id,3,x,y,s,n>.52?1:-1,alpha);
      if(n>.68)this.mob(b.id,3,x+43,y+24,s*.49,-1,alpha);
    }
    for(let i=0;i<76;i++){
      const u=i*613.2+b.t*(b.id===2?22:8)-p.x*.14,v=i*101.1+b.t*(b.id===2?45:-15)-p.y*.14;
      const x=left+((u%this.w+this.w)%this.w)+60,y=top+((v%this.h+this.h)%this.h)+60;
      c.globalAlpha=.37+.27*sin(b.t*3+i);c.fillStyle=b.id===2?'#fff':b.map.color;c.fillRect(x,y,2+i%3,3);
    }
    c.globalAlpha=1;
  }
  area(z,b){
    const c=this.ctx,{x,y,r,color,type}=z,q=1-z.left/z.dur;
    c.save();c.translate(x,y);
    const danger=['doom','leap','lava','drain'].includes(type);
    if(type==='mine'){
      this.circle(0,0,16,'#1b1224',true);this.circle(0,0,13,'#ffa155',false,3);this.circle(0,0,7,sin(b.t*16)>0?'#ff243b':'#800416',true);
    }else if(type==='turret'){
      const pulse=r*(1+.14*sin(b.t*10));
      this.circle(0,0,pulse,color+'33',true);this.circle(0,0,pulse,'#ff8177',false,2);
      c.rotate(b.t*3);c.fillStyle='#1b1224';c.fillRect(-12,-12,24,24);
      c.fillStyle=color;c.fillRect(-8,-8,16,16);c.fillStyle='#fff1bf';c.fillRect(-3,-3,6,6);
    }else{
      this.circle(0,0,r,color+'25',true);this.circle(0,0,r,danger?'#ff8177':color,false,2);
      if(danger){
        this.circle(0,0,r*q,'#ff292e42',true);this.circle(0,0,r*q,'#ff4040',false,3);
        this.line(0,-16,0,5,'#ffcec6',6);this.line(0,10,0,16,'#ffcec6',6);
      }else if(type==='meteor'||type==='star'){
        const height=(1-q)*360;
        this.line(height*.34,-height,height*.34+40,-height-130,color,9);
        this.circle(height*.34,-height,16,color,true);this.circle(height*.34,-height,8,'#fff',true);
      }else{
        if(type==='spores')this.mob(3,3,0,0,38);
        for(let j=0;j<12;j++){
          const a=b.t*2+j*TAU/12,d=r*(.64+.31*sin(j*3+b.t*4));
          this.circle(cos(a)*d,sin(a)*d,4,color,true);
        }
        if(type==='grace'){this.line(-14,0,14,0,color,8);this.line(0,-14,0,14,color,8)}
      }
    }
    c.restore();
  }
  gem(d,t){
    const c=this.ctx,x=Math.round(d.x),y=Math.round(d.y+sin(t*4+d.x)*2),s=d.val>2?1.55:1;
    c.save();c.translate(x,y);c.scale(s,s);
    if(d.heart){
      c.fillStyle='#fd356e';c.fillRect(-9,-6,18,8);c.fillRect(-6,2,12,4);c.fillRect(-3,6,6,3);c.fillRect(-7,-9,5,4);c.fillRect(2,-9,5,4);c.fillStyle='#ffe6f5';c.fillRect(-6,-6,4,3);
    }else{
      this.circle(0,0,11,'#06e1ff27',true);
      c.rotate(Math.PI*.25);c.fillStyle='#151028';c.fillRect(-6,-6,12,12);
      c.fillStyle=s>1?'#fdac20':'#17c9f9';c.fillRect(-5,-5,10,10);c.fillStyle=s>1?'#fff5a1':'#adffff';c.fillRect(-4,-4,6,6);
    }
    c.restore();
  }
  person(b,e){
    const p=b.p,c=this.ctx,hero=e===p,x=e.x;
    const base=hero?69:e.boss?b.id===2?116:96:e.mini?27:e.kind===1?70:b.id===2?55:49;
    const s=e.boss?base*(1+.03*(e.tier-1)):e.elite?base*1.7:e.shade?56:e.fury?base*1.16:base;
    const bob=b.id===2?sin(b.t*15):hero?p.moving?Math.abs(sin(b.t*12))*5:sin(b.t*3)*1.3:Math.abs(sin(b.t*6+e.phase))*5;
    const y=e.y-bob-(hero?8:3);
    if(e.hidden>0)return;
    c.save();this.shadow(x,e.y,s);
    if(hero){
      c.save();c.translate(x,e.y+18);c.scale(1,.44);this.circle(0,0,38,'#ffcd56',false,4);c.restore();
      if(e.shield||e.rage>0||e.slow>0){
        const color=e.rage>0?'#fd223c':e.shield?'#6fdfff':'#ff6c23';
        this.circle(x,y,44,color+'21',true);this.circle(x,y,44,color,false,3);
      }
      if(p.inv>0&&sin(b.t*44)>0)c.globalAlpha=.56;
      this.friend(b.id,0,x,y,s,p.face);
    }else{
      // A hit flashes the sprite by drawing it twice. A canvas filter here costs whole frames in a crowd.
      const lit=draw=>{draw();if(e.flash>0){c.globalCompositeOperation='lighter';c.globalAlpha=.6;draw();c.globalCompositeOperation='source-over';c.globalAlpha=1}};
      if(e.boss){
        if(e.wind>0){
          const end=offset(e,e.aim,490);
          this.line(x,y,end.x,end.y,'#4eafff44',49);this.line(x,y,end.x,end.y,'#8ddaff',3);
        }
        lit(()=>this.friend(b.id,e.boss,x,y,s,e.face));
        if(e.tier>1){
          c.font='12px Russo, sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#100815';
          c.strokeText(roman(e.tier),x,y-s*.58-5);c.fillStyle=friends[e.boss][3];c.fillText(roman(e.tier),x,y-s*.58-5);
        }
      }else{
        if(e.elite||e.fury){
          // Champions stand in a gold ring, enraged enemies in a red one.
          c.save();c.translate(x,e.y+s*.36);c.scale(1,.44);
          this.circle(0,0,s*.5,e.elite?'#ffb347':'#ff3046',false,e.elite?5:3);c.restore();
        }
        lit(()=>e.shade?this.friend(b.id,7,x,y,s,e.face):b.id?this.mob(b.id,e.kind,x,y,s,e.face):this.sprite('creeps',e.unit??0,x,y,s,e.face));
      }
      // In a big crowd only bosses and champions keep a health bar, otherwise the bars hide the fight.
      if(e.boss||e.hp<e.max&&(e.elite||b.enemies.length<160)){
        c.fillStyle='#130917';c.fillRect(x-s*.4,y-s*.58,s*.8,6);
        c.fillStyle=e.boss?friends[e.boss][3]:'#f94856';c.fillRect(x-s*.4+1,y-s*.58+1,(s*.8-2)*e.hp/e.max,4);
      }
      if(e.duel>0||e.mark>0)this.circle(x,y,s*.6,'#ff3442',false,3);
      if(e.stun>0)for(let i=0;i<3;i++)this.circle(x+cos(b.t*8+i*2)*16,y-s*.69,3,'#ffdc39',true);
    }
    c.restore();
  }
  projectile(s,b){
    const c=this.ctx,{x,y,r,type,color}=s;
    if(s.hostile){
      const im=this.dot(color,r);
      c.drawImage(im,Math.round(x-im.width/2),Math.round(y-im.height/2));return;
    }
    c.save();c.translate(x,y);c.rotate(s.a);
    if(type==='arrow'||type==='shard'){
      const len=type==='arrow'?41:19;
      this.line(3,0,-len,0,color+'50',10);this.line(2,0,-len,0,color,4);
      for(const dir of [-1,1]){
        this.line(10,0,-4,8*dir,color,4);
        if(type==='arrow')this.line(-len+10,0,-len,dir*6,color,4);
      }
      this.line(10,0,-11,0,'#fff',2);
    }else if(type==='leaf'){
      c.rotate(b.t*12);this.line(-17,8,0,-12,color,9);this.line(17,8,0,-12,color,9);
    }else if(type==='arc'){
      c.strokeStyle=color;c.lineWidth=9;c.beginPath();c.arc(-r,0,r*1.2,-1.15,1.15);c.stroke();
      c.strokeStyle='#fff8cf';c.lineWidth=3;c.stroke();
    }else{
      if(type==='phoenix'){
        c.fillStyle='#ff60274a';
        for(let j=0;j<6;j++)c.fillRect(-49+j*7,cos(j+s.age*22)*5-3,6+j,5+j);
        this.line(-7,0,-28,0,'#ff8021',8);this.line(0,0,-18,0,'#ffdd33',5);
        const w=13+6*sin(s.age*28);
        for(const dir of [-1,1]){
          c.fillStyle='#ff6d17';
          for(let j=0;j<4;j++)c.fillRect(-8-j*4,(w*j/3)*dir-4,13-j,9);
          c.fillStyle='#ffda31';
          for(let j=0;j<4;j++)c.fillRect(-4-j*4,(w*j/3)*dir-2,8,5);
          c.fillStyle='#fff593';c.fillRect(-23,w*dir-2,6,4);
        }
      }else{this.line(0,0,-38,0,color+'58',r*1.8);this.line(0,0,-23,0,color,6)}
      this.circle(0,0,r,color,true);this.circle(0,0,r*.54,'white',true);
    }
    c.restore();
  }
  effect(f,b){
    const c=this.ctx,{x,y,r,color}=f,q=1-f.left/f.dur;
    c.save();c.globalAlpha=1-q*q;
    switch(f.type){
      case 'number':
        if(!prefs.nums)break;
        c.font='16px Russo, sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#100815';c.strokeText(f.label,x,y-24);c.fillStyle=color;c.fillText(f.label,x,y-24);break;
      case 'ring':
        this.circle(x,y,r*(.3+.7*q),color+'30',true);this.circle(x,y,r*(.3+.7*q),color,false,6-4*q);break;
      case 'spark':
        c.fillStyle=color;c.fillRect(x,y,f.size,f.size);break;
      case 'beam':
        this.line(x,y,f.to.x,f.to.y,color,f.w||8);this.line(x,y,f.to.x,f.to.y,'#fff',3);break;
      case 'shout':
        c.translate(x,y);c.rotate(f.a);
        for(let j=0;j<3;j++){
          c.beginPath();c.arc(0,0,r*(.3+.7*q)*(1-j*.22),-f.half,f.half);
          c.strokeStyle=j?color:'#fff';c.lineWidth=8-j*2;c.stroke();
        }
        break;
      case 'swing':
        c.translate(x,y);c.rotate(f.a);c.beginPath();c.arc(0,0,r*(.75+.25*q),f.full?0:-1.86,f.full?TAU:1.86);c.strokeStyle='#ff163b';c.lineWidth=22;c.stroke();
        c.lineWidth=10;c.strokeStyle=color;c.stroke();c.rotate(f.full?q*TAU:-1.9+3.8*q);this.line(0,0,r,0,color,12);break;
      case 'leap':
        this.circle(x+(f.to.x-x)*q,y+(f.to.y-y)*q-sin(q*Math.PI)*76,16,color,true);break;
    }
    c.restore();
  }
  draw(b){
    const c=this.ctx,p=b.p,shake=prefs.shake?b.shake*40:0;
    c.setTransform(this.zoom,0,0,this.zoom,this.canvas.width/2,this.canvas.height/2);
    c.imageSmoothingEnabled=false;c.save();
    c.translate(Math.round(-p.x+(rand()-.5)*shake),Math.round(-p.y+(rand()-.5)*shake));
    this.ground(b);
    // Only what is on screen gets drawn. Late in a run most of the field is far away.
    const seen=(o,pad)=>Math.abs(o.x-p.x)<this.w/2+pad&&Math.abs(o.y-p.y)<this.h/2+pad;
    for(const z of b.areas)if(seen(z,z.r+380))this.area(z,b);
    for(const d of b.drops)if(seen(d,30))this.gem(d,b.t);
    const visible=b.enemies.filter(e=>seen(e,e.wind>0?600:110));
    visible.sort((a,b)=>a.y-b.y);
    for(const e of visible)this.person(b,e);
    if(b.allies){
      const n=b.allies;
      for(let j=0;j<n;j++){
        const at=offset(p,b.t*1.7+j*TAU/n,72);this.mob(2,0,at.x,at.y,40,p.face);
        this.circle(at.x,at.y,22,'#9bfd48',false,2);
      }
    }
    for(const o of b.orbs){
      this.circle(o.x,o.y,18,'#1ffeca45',true);
      c.fillStyle='#7afadc';
      for(let j=0;j<3;j++)c.fillRect(o.x-11+j*8,o.y+1,6,12+sin(b.t*13+j)*3);
      this.circle(o.x,o.y-1,11,'#afffe4',true);
      this.circle(o.x+4,o.y-2,3,'#18363e',true);this.circle(o.x-5,o.y-2,3,'#18363e',true);
    }
    for(const beam of b.beams){
      const end=offset(p,beam.a,beam.r);
      this.line(p.x,p.y-10,end.x,end.y,'#ff6a5e55',15);this.line(p.x,p.y-10,end.x,end.y,'#ff6a5e',6);this.line(p.x,p.y-10,end.x,end.y,'#fff3e8',2);
      this.circle(end.x,end.y,7,'#ffd9c9',true);
    }
    for(const s of b.shots)if(seen(s,60))this.projectile(s,b);
    this.person(b,p);
    for(const f of b.fx)this.effect(f,b);
    c.restore();c.fillStyle=this.shade;c.fillRect(-this.w/2,-this.h/2,this.w,this.h);
    for(const e of b.enemies){
      if(!e.boss||e.hidden>0)continue;
      const dx=e.x-p.x,dy=e.y-p.y,ratio=Math.max(Math.abs(dx)/(this.w/2-35),Math.abs(dy)/(this.h/2-52));
      if(ratio<1)continue;
      c.save();c.translate(dx/ratio,dy/ratio);
      this.circle(0,0,20,'#0c051e',true);this.circle(0,0,20,friends[e.boss][3],false,2);
      this.friend(b.id,e.boss,0,0,34);
      c.rotate(Math.atan2(dy,dx));c.fillStyle=friends[e.boss][3];c.beginPath();
      c.moveTo(24,-6);c.lineTo(33,0);c.lineTo(24,6);c.fill();c.restore();
    }
    if(b.flash>0){
      c.strokeStyle='rgba(255,35,44,'+b.flash*2+')';c.lineWidth=35;c.strokeRect(-this.w/2,-this.h/2,this.w,this.h);
    }
  }
}
