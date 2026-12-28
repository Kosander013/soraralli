'use strict';

// Count short presses in simulation time so a tap between frames is not lost.
function drivingControls(buttons,root){
  const held=new Map(), pulses=new Map();
  const touchPointers=new Set();
  const releasedAt=new Map();
  const opposite={gas:'brake',brake:'gas',left:'right',right:'left'};
  function paint(){
    for(const button of buttons){
      const key=button.dataset.key;
      button.classList.toggle('down',pulses.has(key)||[...held.values()].includes(key));
    }
  }
  function press(id,key,duration=.13){
    held.set(id,key);
    pulses.delete(opposite[key]);
    pulses.set(key,duration);
    paint();
  }
  function release(id,cancel){
    const key=held.get(id);
    if(!key)return;
    held.delete(id);
    if(id!=='click')releasedAt.set(key,performance.now());
    if(cancel)pulses.delete(key);
    paint();
  }
  for(const button of buttons){
    const key=button.dataset.key;
    // Touch Events keep their original target even when the finger slides away.
    button.addEventListener('touchstart',e=>{
      if(e.cancelable)e.preventDefault();
      // A browser may deliver pointerdown before touchstart for the same finger.
      for(const id of touchPointers)release(id,true);
      touchPointers.clear();
      for(const touch of e.changedTouches)press('t'+touch.identifier,key);
    },{passive:false});
    button.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      const id='p'+e.pointerId;
      if(e.pointerType==='touch')touchPointers.add(id);
      press(id,key);
    });
    button.addEventListener('contextmenu',e=>e.preventDefault());
    button.addEventListener('click',e=>{
      // Some embedded browsers send just a click. Ignore the compatibility
      // click that normally follows a physical pointer release.
      if(e.detail>0 && performance.now()-releasedAt.get(key)<400)return;
      press('click',key,key==='gas' ? .4 : .13);
      release('click',false);
    });
  }
  for(const type of ['touchend','touchcancel']){
    root.addEventListener(type,e=>{
      for(const touch of e.changedTouches)release('t'+touch.identifier,type==='touchcancel');
    },true);
  }
  for(const type of ['pointerup','pointercancel']){
    root.addEventListener(type,e=>{
      const id='p'+e.pointerId;
      touchPointers.delete(id);
      release(id,type==='pointercancel');
    },true);
  }
  return {
    read(input,dt){
      for(const key of held.values())input[key]=true;
      for(const [key,remaining] of pulses){
        input[key]=true;
        if(remaining>dt)pulses.set(key,remaining-dt);
        else{pulses.delete(key);paint()}
      }
    },
    reset(){releasedAt.clear();touchPointers.clear();held.clear();pulses.clear();paint()}
  };
}
if(typeof module!=='undefined')module.exports=drivingControls;
