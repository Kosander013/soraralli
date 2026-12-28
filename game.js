'use strict';
const $=s=>document.querySelector(s);
const selected=[0,0,0], options=[routes,cars,[{name:'Kilpailu'},{name:'Aika-ajo'}]];
const records=[], keys=new Set(), controls=drivingControls(document.querySelectorAll('[data-key]'),window);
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
    value.textContent=choices[selected[i]].name;
    r=race(...selected);
  }
  for(const step of [-1,1]){
    const button=document.createElement('button');
    button.setAttribute('aria-label',(step<0?'Edellinen ':'Seuraava ')+label);
    button.innerHTML='<svg><use href="#arrow"/></svg>';
    button.onclick=()=>select(step);
    el.append(button);
  }
  select(0);
});
function clearInput(){
  keys.clear();controls.reset();
}
function display(){
  const modal=['pause','finish'].includes(r.state);
  $('#menu').hidden=!menu;
  $('#hud').hidden=menu;
  $('#hud').inert=modal;
  $('#tools').inert=modal;
  $('#pause').hidden=menu;
  $('#dialog').hidden=!modal;
  if(modal){
    const paused=r.state==='pause';
    $('#summary').textContent=routes[r.track].name+' · '+cars[r.car].name;
    $('#heading').textContent=paused?'Tauko':r.solo?'Maalissa!':r.place===1?'Voitto!':r.place+'. sija';
    $('#result').textContent=clock(r.time)+(r.solo&&!paused?'\nEnnätys '+clock(records[r.track]):'');
    $('#resume').textContent=paused?'Jatka':'Aja uudelleen';
    $('#resume').focus();
  }else document.activeElement.blur();
  clearInput();updateEngine();
}
function start(){
  menu=false;
  r=race(...selected);
  display();sound();
}
function toggle(){
  if(menu||r.state==='finish')return;
  if(r.state==='pause')r.state=r.previous;
  else{r.previous=r.state;r.state='pause'}
  display();
}
$('#start').onclick=start;
$('#pause').onclick=toggle;
$('#resume').onclick=()=>r.state==='pause'?toggle():start();
$('#back').onclick=()=>{menu=true;r=race(...selected);display()};
addEventListener('keydown',e=>{
  if(e.code in actions){keys.add(e.code);e.preventDefault()}
  if(e.repeat)return;
  if(e.key==='Escape')toggle();
  if(e.key==='Enter'&&menu&&document.activeElement===document.body)start();
});
addEventListener('keyup',e=>keys.delete(e.code));
function suspend(){
  clearInput();
  if(!menu&&['count','run'].includes(r.state))toggle();
}
addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
function meters(){
  $('#touch').classList.toggle('ready',r.d===0);
  $('#time').textContent=clock(r.time);
  $('#place').textContent=(r.solo?'Aika-ajo':r.place+' / 4')+' · '+Math.ceil(routes[r.track].length-r.d)+' m';
  $('#progress div').style.width=r.d/routes[r.track].length*100+'%';
  $('#speed b').textContent=Math.round(r.v*3.6);
  $('#count').textContent=r.count>0?Math.ceil(r.count):r.time<.75?'AJA!':'';
  const turn=direction(r.track,r.d+Math.max(9,r.v*.85))-direction(r.track,r.d);
  $('#pace').textContent=Math.abs(turn)<.24?'↑':turn<0?'↰':'↱';
}
let last=performance.now(), elapsed=0;
function frame(now){
  const dt=Math.max(0,Math.min(.25,(now-last)/1000));
  last=now;
  const input={};
  for(const code of keys)input[actions[code]]=true;
  controls.read(input,dt);
  if(menu||r.state==='run'||r.state==='count'){
    elapsed+=dt;
    if(!menu){
      const steps=Math.ceil(dt*120);
      for(let j=0;j<steps;j++)tick(r,input,dt/steps);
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
