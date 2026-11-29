/* Trace Libre — boucle de jeu, dessin du circuit, course, interface */
const $=id=>document.getElementById(id);
const cv=$('c'),ctx=cv.getContext('2d');
const G={st:'draw',t:0,L:3,cars:[],order:[],raw:[],P:null,rot:true,cam:{x:0,y:0,a:0}};
const keys={},T={};
let drawing=false,au=null,shown=false;

function size(){cv.width=innerWidth;cv.height=innerHeight}
size();
addEventListener('resize',()=>{if(!TK.N&&G.st=='draw')size()});

const fmt=t=>t<1e8?(t/60|0)+':'+(t%60).toFixed(2).padStart(5,'0'):'-:--.--';
const key=()=>'tl'+TK.N+'_'+Math.round(TK.pts[0].x+TK.pts[0].y+TK.w);

/* ---------- planche à dessin ---------- */
function build(){
  const ok=G.raw.length>20&&TK.make(G.raw,+$('w').value);
  if(!ok)TK.N=0;
  $('go').disabled=!ok;
  $('hint').textContent=ok?'Circuit prêt : règle la largeur ou clique sur Courir':'Tracé trop court : recommence';
}
cv.addEventListener('pointerdown',e=>{
  if(G.st!='draw')return;
  drawing=true;TK.N=0;G.raw=[{x:e.clientX,y:e.clientY}];$('go').disabled=true;
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove',e=>{if(drawing)G.raw.push({x:e.clientX,y:e.clientY})});
cv.addEventListener('pointerup',()=>{if(drawing){drawing=false;build()}});
$('w').oninput=()=>{if(G.raw.length>20)build()};
$('clr').onclick=()=>{TK.N=0;G.raw=[];$('go').disabled=true;$('hint').textContent='Dessine une boucle fermée avec la souris ou le doigt'};
$('gen').onclick=()=>{
  const W=cv.width,H=cv.height,ph=[0,0,0,0,0].map(()=>Math.random()*6.28),r=[];
  for(let i=0;i<160;i++){
    const t=i/160*6.283;let q=1;
    for(let k=2;k<=4;k++)q+=Math.cos(k*t+ph[k])*[0,0,.16,.1,.06][k];
    r.push({x:W/2+Math.cos(t)*q*W*.34,y:H/2+40+Math.sin(t)*q*(H-90)*.33});
  }
  G.raw=r;build();
};

/* ---------- course ---------- */
function start(){
  if(!TK.N)return;
  const n=+$('n').value,cols=['#f5c518','#e63946','#2a9df4','#7bd389','#f28c28','#b57edc','#eaeaea','#00c2a8','#ff6fb5','#8d99ae'];
  G.L=+$('l').value;G.order=[];G.cars=[];shown=false;TK.paint();
  const ps=Math.min(n,2);let s=0;
  for(let i=0;i<=n;i++){
    const me=i==ps;
    const c=new Car(i,me?cols[0]:cols[1+s%9],!me,.86+Math.random()*.12);
    G.cars.push(c);if(me)G.P=c;else s++;
  }
  G.t=-3.4;G.st='race';
  Object.assign(G.cam,{x:G.P.x,y:G.P.y,a:G.P.a});
  $('bar').hidden=$('hint').hidden=true;$('hud').hidden=false;
  $('pad').hidden=!matchMedia('(pointer:coarse)').matches;
  if(!au)try{
    au=new AudioContext();const o=au.createOscillator(),g=au.createGain();
    o.type='sawtooth';g.gain.value=.03;o.connect(g);g.connect(au.destination);o.start();au.o=o;
  }catch(e){au=null}
}
function leave(){
  G.st='draw';$('bar').hidden=$('hint').hidden=false;$('hud').hidden=$('msg').hidden=$('pad').hidden=true;
  if(au){au.close();au=null}
}
$('go').onclick=start;

addEventListener('keydown',e=>{
  keys[e.key.toLowerCase()]=true;
  if(e.key==' '||e.key.startsWith('Arrow'))e.preventDefault();
  if(G.st=='race'){
    if(e.key=='Escape')leave();
    if(e.key=='Enter')start();
    if(e.key=='r'&&!e.ctrlKey)G.P.recover();
    if(e.key=='c')G.rot=!G.rot;
  }
});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});
document.querySelectorAll('#pad button').forEach(b=>{
  const k=b.dataset.k;
  b.onpointerdown=()=>T[k]=true;
  b.onpointerup=b.onpointerleave=()=>T[k]=false;
});

function playerInput(){
  const K=keys;
  return{
    thr:+!!(K.arrowup||K.w||K.z||T.g),
    brk:+!!(K.arrowdown||K.s||T.b),
    str:((K.arrowright||K.d||T.r)?1:0)-((K.arrowleft||K.a||K.q||T.l)?1:0),
    hb:+!!K[' ']
  };
}
const prog=c=>(c.lap-1)*TK.N+c.ti;
function rank(c){
  if(c.fin)return G.order.indexOf(c)+1;
  const u=G.cars.filter(x=>!x.fin).sort((a,b)=>prog(b)-prog(a));
  return G.order.length+u.indexOf(c)+1;
}

function update(dt){
  G.t+=dt;
  if(G.t<0)return;
  for(const c of G.cars){
    const k=(c.ai||c.fin)?c.drive():playerInput();
    c.step(dt,k);
    if((c.ai||c.fin)&&c.v<12){c.stuck+=dt;if(c.stuck>2.5){c.stuck=0;c.recover()}}else c.stuck=0;
    if(c.slide>75||(k.brk&&c.vfw>150)){           // traces de pneus sur l'asphalte
      const f={x:Math.cos(c.a),y:Math.sin(c.a)};
      TK.g.fillStyle='rgba(0,0,0,.2)';
      for(const s of[-1,1])TK.g.fillRect(c.x-f.x*9-f.y*7*s-1,c.y-f.y*9+f.x*7*s-1,2.4,2.4);
    }
  }
  const C=G.cars;
  for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){      // chocs entre voitures
    const a=C[i],b=C[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    if(d<22&&d>0){
      const o=(22-d)/2,nx=dx/d,ny=dy/d;
      a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o;
      const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
      if(rv<0){const q=rv*.6;a.vx+=nx*q;a.vy+=ny*q;b.vx-=nx*q;b.vy-=ny*q}
    }
  }
  if(au)au.o.frequency.value=45+G.P.v*.22;
  if(G.P.fin&&!shown){
    shown=true;
    const k=key(),old=+localStorage.getItem(k)||1e9,b=G.P.best;
    if(b<old)try{localStorage.setItem(k,b)}catch(e){}
    $('msg').className='small';$('msg').hidden=false;
    $('msg').textContent='Arrivée : '+rank(G.P)+'e sur '+C.length+'\nMeilleur tour '+fmt(b)+(b<old?'  (record !)':'')+'\nEntrée : rejouer   Échap : retour au tracé';
  }
}

/* ---------- affichage ---------- */
function drawCar(c){
  ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);
  ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(-12,-4,26,14);
  ctx.fillStyle='#111';
  for(const x of[-8,8])for(const y of[-9,5])ctx.fillRect(x-3,y,7,4);
  ctx.fillStyle=c.col;ctx.beginPath();ctx.roundRect(-14,-6,28,12,4);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(-14,-1,28,2);
  ctx.fillStyle='#10161c';ctx.fillRect(-3,-4,8,8);
  ctx.restore();
}
function minimap(W){
  const P=TK.pts;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const p of P){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)}
  const s=Math.min(150/(x1-x0),110/(y1-y0)),ox=W-170,oy=16;
  ctx.fillStyle='rgba(10,12,16,.55)';ctx.fillRect(ox-10,oy-8,170,130);
  ctx.strokeStyle='rgba(255,255,255,.65)';ctx.lineWidth=3;ctx.beginPath();
  P.forEach((p,i)=>{const x=ox+(p.x-x0)*s,y=oy+(p.y-y0)*s;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
  ctx.closePath();ctx.stroke();
  for(const c of G.cars){ctx.fillStyle=c.col;ctx.beginPath();ctx.arc(ox+(c.x-x0)*s,oy+(c.y-y0)*s,c==G.P?4:3,0,7);ctx.fill()}
}
function render(){
  const W=cv.width,H=cv.height;
  ctx.setTransform(1,0,0,1,0,0);
  if(G.st=='draw'){
    ctx.fillStyle='#14181d';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#1d242c';ctx.lineWidth=1;ctx.beginPath();
    for(let x=0;x<W;x+=40){ctx.moveTo(x,0);ctx.lineTo(x,H)}
    for(let y=0;y<H;y+=40){ctx.moveTo(0,y);ctx.lineTo(W,y)}
    ctx.stroke();
    if(TK.N&&!drawing)ctx.drawImage(TK.off,-TK.M,-TK.M);
    else if(G.raw.length>1){
      ctx.strokeStyle='#ffd23f';ctx.lineWidth=4;ctx.lineJoin='round';ctx.beginPath();
      G.raw.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
    }
    return;
  }
  const P=G.P,cam=G.cam;
  cam.x+=(P.x+Math.cos(P.a)*50-cam.x)*.12;cam.y+=(P.y+Math.sin(P.a)*50-cam.y)*.12;
  cam.a+=wrap(P.a-cam.a)*.05;
  const z=1.45-Math.min(.5,P.v/1100);
  ctx.fillStyle='#2f5d2c';ctx.fillRect(0,0,W,H);
  ctx.translate(W/2,H*(G.rot?.62:.5));ctx.scale(z,z);
  if(G.rot)ctx.rotate(-cam.a-Math.PI/2);
  ctx.translate(-cam.x,-cam.y);
  ctx.drawImage(TK.off,-TK.M,-TK.M);
  G.cars.forEach(drawCar);
  ctx.setTransform(1,0,0,1,0,0);
  minimap(W);
  $('pos').textContent=rank(P)+'/'+G.cars.length;
  $('lap').textContent='Tour '+Math.min(Math.max(P.lap,1),G.L)+'/'+G.L;
  $('tm').textContent=P.lap?fmt(G.t-P.t0):'-:--.--';
  const rec=+localStorage.getItem(key())||1e9;
  $('bs').textContent='Meilleur '+fmt(Math.min(P.best,rec))+(P.last?'  Dernier '+fmt(P.last):'');
  $('sp').textContent=(P.v*.45|0)+' km/h';
  if(!shown){
    const m=$('msg');m.className='';
    if(G.t<0){m.hidden=false;m.textContent=Math.ceil(-G.t)}
    else if(G.t<1){m.hidden=false;m.textContent='GO !'}
    else m.hidden=true;
  }
}

let last=0;
function loop(ts){
  const dt=Math.min(.04,(ts-last)/1000||0);last=ts;
  if(G.st=='race'){update(dt/2);update(dt/2)}
  render();requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
