/* Trace Libre — voiture : physique arcade (adhérence latérale, traînée, surfaces) et pilote IA */
const VMAX=520,ACC=300,BRK=720;

class Car{
  constructor(slot,col,ai,sk){
    this.col=col;this.ai=ai;this.sk=sk;
    this.lane=(slot%2?1:-1)*14;
    this.place(slot);
  }
  place(slot){
    const N=TK.N;
    this.spawn(((N-6-3*slot)%N+N)%N);
    Object.assign(this,{lap:0,cp:false,fin:false,t0:0,best:1e9,last:0,stuck:0,pti:this.ti});
  }
  spawn(i){
    const T=TK,p=T.pts[i];
    this.ti=i;this.x=p.x+T.nx[i]*this.lane;this.y=p.y+T.ny[i]*this.lane;
    this.a=T.ang[i];this.vx=this.vy=this.v=this.vfw=this.slide=0;
  }
  recover(){this.spawn(this.ti)}

  step(dt,k){
    const T=TK,N=T.N,hw=T.w/2;
    this.pti=this.ti;
    this.ti=T.near(this.x,this.y,this.ti);
    const p=T.pts[this.ti],dx=this.x-p.x,dy=this.y-p.y,d=Math.hypot(dx,dy);
    let grip=9,roll=.5;                       // asphalte
    if(d>hw+9){grip=5;roll=2}                 // vibreur / herbe
    if(d>hw+28){grip=3;roll=4.5}              // gravier
    let f={x:Math.cos(this.a),y:Math.sin(this.a)};
    const vf0=this.vx*f.x+this.vy*f.y;
    const yaw=k.str*2.3/(1+(vf0/300)**2)*Math.min(1,Math.abs(vf0)/70)*(vf0<0?-1:1);
    this.a+=yaw*dt;
    f={x:Math.cos(this.a),y:Math.sin(this.a)};
    const r={x:-f.y,y:f.x};
    let vf=this.vx*f.x+this.vy*f.y,vl=this.vx*r.x+this.vy*r.y;
    vf+=k.thr*ACC*dt;
    if(k.brk){if(vf>8)vf-=BRK*dt;else vf-=ACC*.4*dt;if(vf<-110)vf=-110}
    vf-=vf*Math.abs(vf)*.0011*dt+vf*roll*.15*dt;
    if(k.hb)vf*=Math.exp(-.7*dt);
    vl*=Math.exp(-grip*(k.hb?.18:1)*dt);
    this.slide=Math.abs(vl);this.vfw=vf;
    this.vx=f.x*vf+r.x*vl;this.vy=f.y*vf+r.y*vl;
    this.x+=this.vx*dt;this.y+=this.vy*dt;
    if(d>hw+58){                              // barrière : on recolle et on perd de la vitesse
      const nx=dx/d,ny=dy/d;
      this.x=p.x+nx*(hw+58);this.y=p.y+ny*(hw+58);
      const vn=this.vx*nx+this.vy*ny;
      if(vn>0){this.vx=(this.vx-nx*vn*1.4)*.7;this.vy=(this.vy-ny*vn*1.4)*.7}
    }
    this.v=Math.hypot(this.vx,this.vy);
    // chronométrage : un tour compte seulement si on est passé par la seconde moitié du circuit
    if(this.ti>N*.4&&this.ti<N*.9)this.cp=true;
    if(this.pti>N*.85&&this.ti<N*.15&&vf>0){
      if(!this.lap){this.lap=1;this.t0=G.t}
      else if(this.cp){
        const lt=G.t-this.t0;this.last=lt;if(lt<this.best)this.best=lt;
        this.t0=G.t;this.cp=false;this.lap++;
        if(this.lap>G.L){this.fin=true;G.order.push(this)}
      }
    }
  }

  // Pilote automatique : vise un point devant, freine selon la courbure à venir
  drive(){
    const T=TK,N=T.N,la=(this.ti+7+(this.v/40|0))%N;
    const tx=T.pts[la].x+T.nx[la]*this.lane,ty=T.pts[la].y+T.ny[la]*this.lane;
    const da=wrap(Math.atan2(ty-this.y,tx-this.x)-this.a);
    const lim=T.lim[(this.ti+8+(this.v/28|0))%N]*(this.fin?.7:this.sk);
    return{str:Math.max(-1,Math.min(1,da*2.4)),thr:this.v<lim&&Math.abs(da)<1.2?1:0,brk:this.v>lim*1.1?1:0,hb:0};
  }
}
