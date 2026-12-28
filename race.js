'use strict';
const cars = [
  {name:'Sisu XR', top:24, power:7, grip:1, paint:['#ffaf70','#ff4934','#d51d2d','#840f28']},
  {name:'Kajo 4X', top:22, power:8, grip:1.28, paint:['#9ffaff','#2fbfff','#2466d3','#18337a']},
  {name:'Raivo GT', top:27, power:6, grip:.88, paint:['#fff49a','#ffc72f','#ed7917','#a73620']}
];
const routes = [
  {name:'Järvenpää', length:540, bend:[0,.9,-.68,0,.8,-.4,-.78,.6,0,-.8,.47,.7,-.5,0]},
  {name:'Korpivaara', length:720, bend:[0,-.8,.78,.26,-.97,.45,-.55,.97,-.8,0,.76,-1,.3,.85,-.6,.89,-.42,0]},
  {name:'Tunturitie', length:900, bend:[0,.73,.81,-.95,.4,-.8,.87,-.4,-.96,.79,-.9,.86,-.9,.6,0,-1,.9,.42,-.8,.65,-.92,0]}
];
const clamp = (x,lo,hi)=>Math.max(lo,Math.min(x,hi));
function bend(track,d){
  const b=routes[track].bend;
  const n=clamp(d/routes[track].length*(b.length-1),0,b.length-1);
  const i=Math.floor(n), t=n-i;
  return b[i]+((b[i+1]??0)-b[i])*t*t*(3-2*t);
}
function direction(track,d){
  return 1.77*bend(track,d);
}
function curvature(track,d){
  return (direction(track,d+1)-direction(track,d-1))/2;
}
function hill(track,d){
  return (2.4+track*1.25)*Math.sin(d/48+track)+1.2*Math.sin(d/23);
}
function clearsRoad(pos,path,radius){
  return !path.some(p=>(p.x-pos.x)**2+(p.z-pos.z)**2<radius**2);
}
function race(track,car,solo){
  return {track,car,solo,state:'count',count:3,time:0,d:0,x:0,v:0,dx:0,yaw:0,
    bots:solo?[]:[-2.6,2.4,-1].map((x,i)=>({x,d:6+i*6,v:0})),place:solo?1:4};
}
// Cars in race order. Online cars that have finished rank by their own clocks.
function standings(r){
  const done=c=>c===r?!!r.multi&&r.state==='finish':c.time!==undefined;
  return [r,...r.bots].sort((a,b)=>done(b)-done(a)||(done(a)?a.time-b.time:b.d-a.d));
}
// Dead-reckon another player's car from its last message and ease out the error.
function follow(bot,dt){
  const n=bot.net, k=Math.min(1,dt*12);
  n.age+=dt;
  if(n.age>1&&bot.time===undefined)n.v=0;
  n.d+=n.v*dt;
  bot.v=n.v;
  bot.d+=n.v*dt;
  for(const key of ['d','x','yaw'])bot[key]+=(n[key]-bot[key])*k;
}
function tick(r,input,dt){
  if(r.state==='count'){
    r.count-=dt;
    if(r.count<=0) r.state='run';
    return;
  }
  if(r.state!=='run')return;
  const c=cars[r.car], length=routes[r.track].length;
  const curve=curvature(r.track,r.d), dirt=Math.abs(r.x)>4.4;
  const drag=(r.v/c.top)**2*c.power;
  const thrust=input.brake?-14:input.gas?c.power:-3;
  r.v=clamp(r.v+(thrust-drag-(dirt?r.v*1.25:0))*dt,0,c.top);
  const steer=Number(!!input.right)-Number(!!input.left);
  // Heading relative to the tangent. The tyres take time to catch up with steering.
  const rate=Math.min(2.35,r.v*.29)*c.grip;
  const forward=r.v*Math.cos(r.yaw)/clamp(1-curve*r.x,.72,1.35);
  const align=steer ? .32 : 1.75;
  r.yaw=clamp(r.yaw+(steer*rate-curve*forward-r.yaw*align)*dt,-1.23,1.23);
  r.dx+=(r.v*Math.sin(r.yaw)-r.dx)*Math.min(1,dt*7*c.grip);
  r.x=clamp(r.x+r.dx*dt,-6.5,6.5);
  r.time+=dt;
  r.d=Math.min(length,r.d+forward*dt);
  r.bots.forEach((bot,i)=>{
    if(bot.net)follow(bot,dt);
    else{
      const speed=13+i*1.65-44*Math.abs(curvature(r.track,bot.d))+.8*Math.sin(bot.d/31+i);
      bot.v=Math.min(speed,bot.v+dt*7);
      bot.d+=bot.v*dt;
    }
    if(Math.abs(r.d-bot.d)<3.7 && Math.abs(r.x-bot.x)<1.9){
      const side=r.x>=bot.x?1:-1;
      r.x=bot.x+side*1.91;
      r.dx=side*4;
      r.v*=.81;
    }
  });
  if(r.d>=length)r.state='finish';
  r.place=standings(r).indexOf(r)+1;
}
function clock(t){
  const n=Math.floor(t*100);
  return [Math.floor(n/6000),Math.floor(n/100)%60,n%100].map(v=>String(v).padStart(2,'0')).join(':').replace(/:(..)$/,'.$1');
}
if(typeof module!=='undefined')module.exports={clearsRoad,cars,routes,bend,direction,curvature,race,tick,standings,clock};
