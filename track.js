/* Trace Libre — génération du circuit à partir d'un tracé à main levée (code original) */
function wrap(a){while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a}

const TK={pts:[],nx:[],ny:[],ang:[],lim:[],N:0,w:72,M:200,off:null,g:null,

  // Rééchantillonne une boucle fermée à pas constant
  resample(p,s){
    const c=p.concat([p[0]]),o=[{x:c[0].x,y:c[0].y}];let need=s;
    for(let i=0;i<c.length-1;i++){
      const a=c[i],b=c[i+1],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);let pos=0;
      while(d-pos>=need){pos+=need;o.push({x:a.x+dx*pos/d,y:a.y+dy*pos/d});need=s}
      need-=d-pos;
    }
    const e=o[o.length-1];
    if(Math.hypot(e.x-o[0].x,e.y-o[0].y)<s*.5)o.pop();
    return o;
  },

  // Lisse le tracé, calcule tangentes, normales et vitesse maximale en virage
  make(raw,w){
    TK.w=w;
    let p=TK.resample(raw,12);
    if(p.length<30)return false;
    for(let k=0;k<8;k++){
      const n=p.length,q=[];
      for(let i=0;i<n;i++){
        const a=p[(i+n-2)%n],b=p[(i+n-1)%n],c=p[i],d=p[(i+1)%n],e=p[(i+2)%n];
        q.push({x:(a.x+b.x+c.x+d.x+e.x)/5,y:(a.y+b.y+c.y+d.y+e.y)/5});
      }
      p=q;
    }
    p=TK.resample(p,10);
    const N=p.length;
    if(N<80)return false;
    TK.pts=p;TK.N=N;
    TK.ang=p.map((a,i)=>{const b=p[(i+1)%N],c=p[(i-1+N)%N];return Math.atan2(b.y-c.y,b.x-c.x)});
    TK.nx=TK.ang.map(a=>-Math.sin(a));
    TK.ny=TK.ang.map(a=>Math.cos(a));
    const lim=TK.ang.map((a,i)=>{
      const k=Math.abs(wrap(TK.ang[(i+5)%N]-TK.ang[(i-5+N)%N]))/100;
      return Math.min(560,Math.sqrt(300/Math.max(k,1e-4)));
    });
    // anticipation du freinage : deux tours de piste en marche arrière
    for(let r=0;r<2*N;r++){const i=(2*N-1-r)%N;lim[i]=Math.min(lim[i],Math.sqrt(lim[(i+1)%N]**2+2*260*10))}
    TK.lim=lim;
    TK.paint();
    return true;
  },

  // Point de la ligne centrale le plus proche (recherche locale si on connaît l'indice précédent)
  near(x,y,h){
    const P=TK.pts,N=TK.N;let b=0,bd=1e12;
    if(h<0){for(let i=0;i<N;i++){const d=(P[i].x-x)**2+(P[i].y-y)**2;if(d<bd){bd=d;b=i}}return b}
    for(let k=-40;k<=40;k++){const i=(h+k+N)%N,d=(P[i].x-x)**2+(P[i].y-y)**2;if(d<bd){bd=d;b=i}}
    return b;
  },

  // Rendu du décor sur un canvas hors écran : herbe, barrières, gravier, vibreurs, asphalte
  paint(){
    const M=TK.M,o=document.createElement('canvas');
    o.width=cv.width+2*M;o.height=cv.height+2*M;
    const g=o.getContext('2d');TK.off=o;TK.g=g;
    g.fillStyle='#2f5d2c';g.fillRect(0,0,o.width,o.height);
    for(let i=0;i<2500;i++){
      g.fillStyle=`rgba(${Math.random()<.5?'20,60,20':'90,140,70'},.07)`;
      g.fillRect(Math.random()*o.width,Math.random()*o.height,2+Math.random()*10,2+Math.random()*10);
    }
    g.translate(M,M);g.lineJoin='round';
    const P=TK.pts,w=TK.w;
    const path=()=>{g.beginPath();P.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath()};
    const ring=(wd,c,d,off)=>{path();g.lineWidth=wd;g.strokeStyle=c;g.setLineDash(d||[]);g.lineDashOffset=off||0;g.stroke();g.setLineDash([])};
    ring(w+124,'#e8e8e8',[22,22]);ring(w+124,'#c0272d',[22,22],22);   // barrières
    ring(w+112,'#34632f');                                             // herbe
    ring(w+66,'#b8a77c');                                              // bac à gravier
    ring(w+20,'#f2f2f2',[16,16]);ring(w+20,'#d11f2a',[16,16],16);      // vibreurs
    ring(w,'#383b40');                                                 // asphalte
    ring(2,'rgba(255,255,255,.55)',[18,26]);                           // ligne centrale
    g.save();g.translate(P[0].x,P[0].y);g.rotate(TK.ang[0]);           // ligne d'arrivée
    const c=Math.floor(w/8);
    for(let r=0;r<2;r++)for(let j=0;j<c;j++){g.fillStyle=(r+j)%2?'#111':'#fff';g.fillRect(r*8-8,(j-c/2)*8,8,8)}
    g.restore();
  }
};
