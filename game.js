'use strict';
const $=s=>document.querySelector(s);
const selected=[0,0,0], options=[routes,cars,[{name:'Kilpailu'},{name:'Aika-ajo'},{name:'Moninpeli'}]];
const records=[], keys=new Set(), controls=drivingControls(document.querySelectorAll('[data-key]'),window);
let net=null, asking=false, sentAt=0, myName='';
try{myName=cleanName(localStorage.getItem('soraralli-name'))}catch{}
let r=race(0,0,false), menu=true, muted=false, audio, oscillator, gain;
const actions={ArrowUp:'gas',ArrowDown:'brake',ArrowLeft:'left',ArrowRight:'right',KeyW:'gas',KeyS:'brake',KeyA:'left',KeyD:'right'};
function sound(){
  if(!window.AudioContext||muted)return;
  if(!audio){
    audio=new AudioContext();
    oscillator=audio.createOscillator();
    gain=audio.createGain();
    gain.gain.value=0;
    oscillator.type='sawtooth';
    const filter=audio.createBiquadFilter();
    filter.frequency.value=290;
    oscillator.connect(filter).connect(gain).connect(audio.destination);
    oscillator.start();
  }
  audio.resume();
}
function updateEngine(){
  if(!audio)return;
  const active=!menu&&!muted&&['run','count'].includes(r.state);
  gain.gain.setTargetAtTime(active ? .046 : 0,audio.currentTime,.03);
  oscillator.frequency.setTargetAtTime(35+r.v*1.1+(r.v%12)*4+Math.sin(r.time*31),audio.currentTime,.05);
}
$('#sound').onclick=()=>{
  muted=!muted;
  document.body.classList.toggle('muted',muted);
  $('#sound').setAttribute('aria-label',muted?'Ota ääni käyttöön':'Mykistä');
  sound();updateEngine();
};
if(!document.fullscreenEnabled)$('#full').hidden=true;
$('#full').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
};
document.addEventListener('fullscreenchange',()=>$('#full').setAttribute('aria-label',document.fullscreenElement?'Poistu koko näytöstä':'Koko näyttö'));
document.querySelectorAll('.selector').forEach((el,i)=>{
  const label=el.querySelector('span').textContent.toLowerCase(), value=el.querySelector('strong');
  value.setAttribute('aria-live','polite');
  function select(step){
    const choices=options[i];
    selected[i]=(selected[i]+step+choices.length)%choices.length;
    if(i===0&&net?.host){net.track=selected[0];net.share()}
    if(i===1&&net&&!net.dead)net.me({car:selected[1]});
    if(i===2)online()?connect():leave();
    refresh();
  }
  for(const step of [-1,1]){
    const button=document.createElement('button');
    button.setAttribute('aria-label',(step<0?'Edellinen ':'Seuraava ')+label);
    button.innerHTML='<svg><use href="#arrow"/></svg>';
    button.onclick=()=>select(step);
    el.append(button);
  }
});
function clearInput(){
  keys.clear();controls.reset();
}
function display(){
  const modal=!menu&&(asking||['pause','finish'].includes(r.state));
  $('#menu').hidden=!menu;
  $('#hud').hidden=menu;
  $('#hud').inert=modal;
  $('#tools').inert=modal;
  $('#pause').hidden=menu;
  $('#dialog').hidden=!modal;
  if(modal){
    const paused=r.state!=='finish';
    $('#summary').textContent=routes[r.track].name+' · '+cars[r.car].name;
    $('#heading').textContent=paused?(r.multi?'Kisa jatkuu':'Tauko'):r.solo?'Maalissa!':r.place===1?'Voitto!':r.place+'. sija';
    $('#result').textContent=clock(r.time)+(r.solo&&!paused?'\nEnnätys '+clock(records[r.track]):'');
    $('#resume').textContent=paused?'Jatka':'Aja uudelleen';
    $('#resume').disabled=false;
    if(r.multi)results();
    $('#scores').hidden=!r.multi||paused;
    $($('#resume').disabled?'#back':'#resume').focus();
  }else document.activeElement.blur();
  clearInput();updateEngine();
}
function begin(next){
  menu=asking=false;
  r=next;
  last=performance.now();
  display();sound();
}
function start(){
  if(!online())begin(race(...selected));
  else if(net.dead)connect();
  else if(net.host&&net.players.length>1)net.start();
}
function toggle(){
  if(menu||r.state==='finish')return;
  if(r.multi)asking=!asking;
  else if(r.state==='pause')r.state=r.previous;
  else{r.previous=r.state;r.state='pause'}
  display();
}
$('#start').onclick=start;
$('#pause').onclick=toggle;
$('#resume').onclick=()=>r.state==='finish'?start():toggle();
$('#back').onclick=()=>{
  if(r.multi&&r.state!=='finish')net.send({type:'out',race:r.multi});
  toMenu();
};
addEventListener('keydown',e=>{
  if(e.target.matches('input'))return;
  if(e.code in actions){keys.add(e.code);e.preventDefault()}
  if(e.repeat)return;
  if(e.key==='Escape')toggle();
  if(e.key==='Enter'&&menu&&document.activeElement===document.body)start();
});
addEventListener('keyup',e=>keys.delete(e.code));
function suspend(){
  clearInput();
  if(!menu&&!r.multi&&['count','run'].includes(r.state))toggle();
}
addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
function meters(){
  $('#touch').classList.toggle('ready',r.d===0);
  $('#time').textContent=clock(r.time);
  $('#ranks').hidden=!r.multi;
  if(r.multi)fill($('#ranks'),standings(r).map(c=>[c.name]),'li');
  $('#place').textContent=(r.solo?'Aika-ajo':r.place+' / '+(r.bots.length+1))+' · '+Math.ceil(routes[r.track].length-r.d)+' m';
  $('#progress div').style.width=r.d/routes[r.track].length*100+'%';
  $('#speed b').textContent=Math.round(r.v*3.6);
  $('#count').textContent=r.count>0?Math.ceil(r.count):r.time<.75?'AJA!':'';
  const turn=direction(r.track,r.d+Math.max(9,r.v*.85))-direction(r.track,r.d);
  $('#pace').textContent=Math.abs(turn)<.24?'↑':turn<0?'↰':'↱';
}
// Online play. The menu doubles as the lobby.
function online(){return selected[2]===2}
function connect(){
  net=joinRoom(location.hash.slice(1),{car:selected[1],name:myName},{update:refresh,start:startOnline,pos:moved,out:gone});
  if(net.host)net.track=selected[0];
  refresh();
}
function leave(){
  net?.close();net=null;
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
}
function toMenu(){
  menu=true;asking=false;
  display();refresh();
}
function title(p){return p.name||'Pelaaja '+(p.id+1)}
// Replace rows only when their text changes, so this is cheap to call per frame.
function fill(parent,rows,tag='tr'){
  const text=JSON.stringify(rows);
  if(parent.dataset.rows===text)return;
  parent.dataset.rows=text;
  parent.querySelectorAll(tag).forEach(el=>el.remove());
  for(const cells of rows){
    const row=document.createElement(tag);
    if(tag==='li')row.textContent=cells[0];
    else for(const cell of cells)row.insertCell().textContent=cell;
    parent.append(row);
  }
}
function refresh(){
  const guest=net&&!net.host&&!net.dead, joined=net&&!net.dead&&!net.status;
  if(guest&&joined)selected[0]=net.track;
  document.querySelectorAll('.selector').forEach((el,i)=>{
    const value=el.querySelector('strong'), name=options[i][selected[i]].name;
    if(value.textContent!==name)value.textContent=name;
    if(i===0)el.querySelectorAll('button').forEach(b=>b.disabled=!!guest);
  });
  $('#room').hidden=!online();
  const waiting=online()&&!net.dead&&(!net.host||net.players.length<2);
  $('#start').disabled=waiting;
  $('#start span').textContent=!online()?'Aja':net.dead?'Yhdistä':waiting?'Odota':'Aja';
  if(online()){
    if(document.activeElement!==$('#code'))$('#code').value=net.code;
    $('#copy').disabled=!joined;
    $('#status').textContent=net.status||(guest?'Isäntä käynnistää kisan':waiting?'Kutsu kavereita linkillä tai koodilla':'Valmiina lähtöön');
    fill($('#lobby'),[...net.players].sort((a,b)=>b.score-a.score).map(p=>
      [title(p)+(p.id===net.id?' (sinä)':''),cars[p.car].name,p.score+' p']));
  }
  if(menu)r=race(...selected);
  else if(r.multi&&r.state==='finish')results();
  else if(r.multi&&net.dead)toMenu();
}
function results(){
  r.place=standings(r).indexOf(r)+1;
  if(r.state!=='finish')return;
  const length=routes[r.track].length;
  $('#heading').textContent=r.place===1?'Voitto!':r.place+'. sija';
  fill($('#scores'),standings(r).map((c,i)=>{
    const p=net.players.find(p=>p.id===c.id), done=c===r||c.time!==undefined;
    return [i+1+'.',c.name,done?clock(c.time):Math.floor(clamp(c.d/length,0,1)*100)+' %',
      p?(net.scored&&net.race===r.multi?'+'+p.gain+' → ':'')+p.score+' p':'–'];
  }));
  const resume=$('#resume');
  resume.disabled=net.dead||!net.host||!net.scored||net.players.length<2;
  resume.textContent=net.dead?net.status:!net.scored?'Muut ajavat vielä':!net.host?'Odotetaan isäntää':'Aja uudelleen';
}
function startOnline(){
  const next=race(net.track,selected[1],false), n=net.players.length;
  next.bots=[];next.place=1;next.multi=net.race;
  net.players.forEach((p,i)=>{
    const x=i*2-n+1;
    if(p.id===net.id)Object.assign(next,{x,id:p.id,name:title(p)});
    else next.bots.push({id:p.id,name:title(p),car:p.car,d:0,x,v:0,yaw:0,net:{d:0,x,v:0,yaw:0,age:0}});
  });
  begin(next);
}
function moved(m){
  const bot=!menu&&r.multi===m.race&&r.bots.find(b=>b.id===m.id);
  if(!bot||bot.time!==undefined)return;
  bot.net={d:m.d,x:m.x,v:m.v,yaw:m.yaw,age:0};
  if(m.time!==undefined)bot.time=m.time;
  if(r.state==='finish'){bot.d=m.d;results()}
}
function gone(m){
  if(menu||r.multi!==m.race)return;
  r.bots=r.bots.filter(b=>b.id!==m.id||b.time!==undefined);
  if(r.state==='finish')results();
}
function report(now){
  const done=r.state==='finish';
  if(!done&&now-sentAt<33)return;
  sentAt=now;
  net.send({type:'pos',race:r.multi,d:r.d,x:r.x,v:r.v,yaw:r.yaw,...(done&&{time:r.time})});
}
$('#name').value=myName;
$('#name').onchange=e=>{
  myName=e.target.value=cleanName(e.target.value);
  try{localStorage.setItem('soraralli-name',myName)}catch{}
  if(!net.dead)net.me({name:myName});
};
// Accepts a bare code or a whole invite link. The new hash reloads into that room.
function join(){
  const code=$('#code').value.split('#').pop().trim().toLowerCase();
  if(code&&code!==net.code)location.hash=code;
}
$('#join').onclick=join;
$('#code').onkeydown=e=>{if(e.key==='Enter')join()};
$('#copy').onclick=async()=>{
  const link=location.href.split('#')[0]+'#'+net.code;
  try{await navigator.clipboard.writeText(link);$('#status').textContent='Linkki kopioitu'}
  catch{prompt('Kutsulinkki',link)}
};
// Tell the others at once; otherwise they wait for the connection to time out.
addEventListener('pagehide',()=>net?.leave());
addEventListener('hashchange',()=>location.reload());
// Joining by link starts a race without a click; browsers allow sound only after one.
for(const type of ['keydown','pointerup'])addEventListener(type,()=>{if(!menu)sound()});
if(location.hash.length>1)selected[2]=2;
if(online())connect();else refresh();
let last=performance.now(), elapsed=0;
function frame(now){
  // Online clocks keep real time, so a stalled or hidden tab catches up in full.
  const dt=Math.max(0,Math.min(r.multi?Infinity:.25,(now-last)/1000));
  last=Math.max(last,now);
  const input={};
  for(const code of keys)input[actions[code]]=true;
  controls.read(input,dt);
  if(menu||r.state==='run'||r.state==='count'){
    elapsed+=dt;
    if(!menu){
      const steps=Math.ceil(dt*120);
      for(let j=0;j<steps;j++)tick(r,input,dt/steps);
      if(r.multi)report(now);
      if(r.state==='finish'){
        if(r.solo)records[r.track]=Math.min(records[r.track]??Infinity,r.time);
        display();
      }
      meters();updateEngine();
    }
  }
  if(menu)drawPreview(r,elapsed);
  else drawStage(r,elapsed,input.brake);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
