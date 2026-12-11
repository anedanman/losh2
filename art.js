const asset=path=>window.loshAssets?.[path]||path;
// Pixel glyphs shared by the menu, player and HUD.
const glyphs={
 play:'M4 2h2v1h2v2h3v2h2v2h-2v2H8v2H6v1H4z',
 pause:'M3 2h4v12H3zM10 2h4v12h-4z',
 next:'M2 3h2v1h2v2h3v1h2v2H9v1H6v2H4v1H2zM11 3h3v10h-3z',
 help:'M4 2h2V1h5v1h2v2h1v3h-2v2h-2v1H7V8h1V7h2V6h1V4H6v2H3V4h1zM7 12h3v3H7z',
 expand:'M1 1h6v2H3v4H1zM9 1h6v6h-2V3H9zM1 9h2v4h4v2H1zM13 9h2v6H9v-2h4z',
 gear:'M6 0h4v2h2V1h2v2h1v2h-2v1h3v4h-3v1h2v2h-1v2h-2v-1h-2v2H6v-2H4v1H2v-2H1v-2h2v-1H0V6h3V5H1V3h1V1h2v1h2zM6 5v1H5v4h1v1h4v-1h1V6h-1V5z',
 close:'M2 2h2v1h1v1h1v1h1v1h2V5h1V4h1V3h1V2h2v2h-1v1h-1v1h-1v1h-1v2h1v1h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1H9v-1H7v1H6v1H5v1H4v1H2v-2h1v-1h1v-1h1V9h1V7H5V6H4V5H3V4H2z',
 check:'M1 8h2V7h1v1h1v1h2V8h1V7h1V6h1V5h1V4h1V3h2v1h1v2h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v1H5v-1H4v-1H3v-1H2v-1H1z',
 cup:'M3 1h10v2h3v5h-2v1h-2v1h-2v1H9v2h3v2H4v-2h3v-2H6v-1H4V9H2V8H0V3h3zM2 5v2h2V5zm10 0v2h2V5zM5 3v4h1V3z',
 book:'M0 3h2V2h4v1h1v1h2V3h1V2h4v1h2v11h-6v1H6v-1H0zM2 4v8h4v1h1V5H5V4zm12 0h-3v1H9v8h1v-1h4z',
 note:'M5 3h3V2h4V1h3v11h-1v1h-4v-1H9v-2h1V9h3V5h-3v1H7v8H6v1H2v-1H1v-2h1v-1h3z',
 skull:'M4 1h8v1h2v2h1v6h-1v1h-2v3h-2v-2H9v2H7v-2H6v2H4v-3H2v-1H1V4h1V2h2zM3 6v3h4V6zm6 0v3h4V6z',
 dash:'M1 3h4v1h1v1h1v1h1v1h1v2H8v1H7v1H6v1H5v1H1v-1h1v-1h1v-1h1V9h1V7H4V6H3V5H2V4H1zm7 0h4v1h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1v1H8v-1h1v-1h1v-1h1V9h1V7h-1V6h-1V5H9V4H8z'
};
function icon(name){
  return '<svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges"><path fill-rule="evenodd" '+(name==='prev'?'transform="translate(16 0) scale(-1 1)"':'')+' d="'+glyphs[name==='prev'?'next':name]+'"/></svg>';
}
function drawLogo(){
  const c=document.getElementById('logo'), g=c.getContext('2d');
  // Custom stepped Cyrillic display lettering, drawn on a 128 by 46 grid.
  const letters=[
    [[2,32],[5,32],[5,30],[7,30],[7,10],[9,10],[9,8],[33,8],[33,38],[24,38],[24,15],[16,15],[16,32],[14,32],[14,36],[11,36],[11,38],[2,38]],
    [[37,12],[39,12],[39,10],[41,10],[41,8],[62,8],[62,10],[64,10],[64,12],[66,12],[66,34],[64,34],[64,36],[62,36],[62,38],[41,38],[41,36],[39,36],[39,34],[37,34]],
    [[70,8],[78,8],[78,31],[83,31],[83,8],[91,8],[91,31],[96,31],[96,8],[104,8],[104,31],[107,31],[107,42],[100,42],[100,38],[70,38]],
    [[109,5],[111,5],[111,3],[123,3],[123,5],[125,5],[125,12],[123,12],[123,14],[119,14],[119,16],[125,16],[125,21],[109,21],[109,15],[111,15],[111,13],[114,13],[114,11],[118,11],[118,10],[120,10],[120,8],[114,8],[114,10],[109,10]]
  ];
  g.scale(4,4);
  const path=(shape,dx,dy)=>{
    const p=new Path2D(); shape.forEach(([x,y],i)=>p[i?'lineTo':'moveTo'](x+dx,y+dy)); p.closePath();
    if(shape===letters[1])p.rect(46+dx,15+dy,11,16);
    return p;
  };
  for(const [y,w,color] of [[3,4,'#170720'],[0,4,'#170720'],[3,1,'#812035'],[2,0,'#c43927'],[1,0,'#ff832a']]){
    g.strokeStyle=g.fillStyle=color; g.lineWidth=w;
    for(const shape of letters){const p=path(shape,0,y);if(w)g.stroke(p);g.fill(p,'evenodd')}
  }
  letters.forEach((shape,i)=>{
    const p=path(shape,0,0),two=i===3;
    g.fillStyle=two?'#f35616':'#de8540';g.fill(p,'evenodd');
    g.save();g.clip(p,'evenodd');
    g.fillStyle=two?'#ffab0c':'#ffe6a0';g.fill(path(shape,-.75,-1.25),'evenodd');
    g.fillStyle=two?'#ffde35':'#fff5cc';g.fillRect(0,0,128,two?10:23);
    g.fillStyle=two?'#fff399':'#fffff0';g.fillRect(0,two?3:8,128,1.5);
    g.restore();
  });
}
drawLogo();
