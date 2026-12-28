'use strict';
// Online rooms over WebRTC. The host relays messages and keeps score;
// every player simulates only their own car.
const seats=4, points=[10,6,3,1];
let library;
function loadPeer(){
  return library??=new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
    s.integrity='sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
    s.crossOrigin='anonymous';
    s.onload=resolve;
    s.onerror=()=>{library=null;s.remove();reject()};
    document.head.append(s);
  });
}
const cleanName=s=>typeof s==='string'?s.trim().slice(0,12):'';
const whole=(n,end)=>Number.isInteger(n)&&n>=0&&n<end;
const validRoom=m=>whole(m.me,seats)&&whole(m.race,Infinity)&&whole(m.track,routes.length)&&
  Array.isArray(m.players)&&m.players.length<=seats&&m.players.every(p=>p&&whole(p.id,seats)&&whole(p.car,cars.length)&&
  whole(p.score,Infinity)&&whole(p.gain,Infinity)&&typeof p.name==='string'&&p.name.length<=12)&&
  m.players.some(p=>p.id===m.me);
// Peers are untrusted: anything that fails its check is dropped.
const checks={
  me:m=>whole(m.car,cars.length)&&typeof m.name==='string',
  pos:m=>whole(m.race,Infinity)&&[m.d,m.x,m.v,m.yaw].every(Number.isFinite)&&(m.time===undefined||Number.isFinite(m.time)),
  out:m=>whole(m.race,Infinity),
  room:validRoom,start:validRoom,full:()=>true
};
function accepts(m,host){
  return !!m&&Object.hasOwn(checks,m.type)&&(host?['me','pos','out']:['pos','out','room','start','full']).includes(m.type)&&!!checks[m.type](m);
}
// Points for one race. `times` maps player id to finish time, null while driving.
function award(players,times){
  const order=[...times].filter(([,t])=>t!==null).sort((a,b)=>a[1]-b[1]).map(([id])=>id);
  for(const p of players){
    p.gain=points[order.indexOf(p.id)]??0;
    p.score+=p.gain;
  }
}
// Without a code this browser hosts a new room. `on` has update, start, pos and out.
function joinRoom(code,me,on){
  const host=!code, links=new Map();
  code||=Math.random().toString(36).slice(2,8);
  let peer, opened=false, times=new Map();
  const net={host,code,id:0,race:0,track:0,scored:true,dead:false,status:'Yhdistetään…',
    players:[{id:0,score:0,gain:0,...me}],
    send(m){if(host)receive(m,0);else cast(m)},
    share,
    start(){
      settle();
      net.race++;net.scored=false;
      times=new Map(net.players.map(p=>[p.id,null]));
      for(const p of net.players)p.gain=0;
      share('start');on.start();
    },
    close(){net.dead=true;peer?.destroy()},
    leave(){fail('Yhteys katkesi')}
  };
  function status(text){net.status=text;on.update()}
  function fail(text){
    if(net.dead)return;
    net.close();net.players=[];status(text);
  }
  function cast(m,skip){for(const [id,c] of links)if(id!==skip)c.send(m)}
  function share(type='room'){
    const {race,track,scored,players}=net;
    for(const [id,c] of links)c.send({type,me:id,race,track,scored,players});
    on.update();
  }
  function settle(){
    if(net.scored)return;
    net.scored=true;award(net.players,times);
  }
  function check(){
    if(!net.scored&&![...times.values()].includes(null)){settle();share()}
  }
  function receive(m,from){
    if(net.dead||!accepts(m,host))return;
    if(m.type==='full')return fail('Huone on täynnä');
    if(m.type==='room'||m.type==='start'){
      const {me:id,race,track,scored,players}=m;
      Object.assign(net,{id,race,track,scored:!!scored,players,status:''});
      on.update();
      if(m.type==='start')on.start();
      return;
    }
    if(host){
      m.id=from;
      if(m.type==='me'){
        Object.assign(net.players.find(p=>p.id===from),{car:m.car,name:cleanName(m.name)});
        return share();
      }
      if(m.race!==net.race)return;
      cast(m,from);
    }
    if(m.id!==net.id)on[m.type](m);
    if(host&&times.get(from)===null){
      if(m.type==='out')times.delete(from);
      else if(m.time!==undefined)times.set(from,m.time);
      check();
    }
  }
  function welcome(c){
    const id=[1,2,3].find(n=>!links.has(n));
    if(!id)return c.send({type:'full'});
    links.set(id,c);
    net.players.push({id,car:0,name:'',score:0,gain:0});
    net.players.sort((a,b)=>a.id-b.id);
    c.on('data',m=>receive(m,id));
    c.on('close',()=>{
      if(net.dead||links.get(id)!==c)return;
      links.delete(id);
      net.players=net.players.filter(p=>p.id!==id);
      receive({type:'out',race:net.race},id);
      share();
    });
    share();
  }
  loadPeer().then(()=>{
    if(net.dead)return;
    peer=new Peer(...(host?['soraralli-'+code]:[]));
    peer.on('error',e=>{
      if(e.type==='peer-unavailable')fail('Huonetta ei löydy');
      else if(!opened)fail('Yhteys ei onnistunut');
    });
    peer.on('open',()=>{
      if(opened)return;
      opened=true;
      if(host)return status('');
      const c=peer.connect('soraralli-'+code,{serialization:'json',reliable:true});
      c.on('open',()=>{links.set(0,c);c.send({type:'me',...me})});
      c.on('data',m=>receive(m,0));
      c.on('close',()=>fail('Yhteys isäntään katkesi'));
      c.on('error',()=>fail('Yhteys isäntään ei onnistunut'));
    });
    if(host){
      peer.on('connection',c=>c.on('open',()=>welcome(c)));
      // Losing the broker does not affect players already in; it only stops new ones.
      peer.on('disconnected',()=>setTimeout(()=>{if(opened&&!peer.destroyed)peer.reconnect()},2000));
    }
  }).catch(()=>fail('Yhteys ei onnistunut'));
  // Our own car or name changed.
  net.me=details=>{
    Object.assign(me,details);
    net.send({type:'me',...me});
  };
  return net;
}
if(typeof module!=='undefined')module.exports={accepts,award};
