// One boundary timer, safely chunked for discounts more than 24.8 days away.
// Re-check the wall clock after wake/sleep; never refresh early or poll the API.
export function schedulePricingDeadline(deadline, refresh, {now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}={}) {
  const at=Date.parse(deadline);
  if(!Number.isFinite(at))return ()=>{};
  let timer,stopped=false;
  function arm(){
    if(stopped)return;
    const remaining=at-now();
    if(remaining<=0){refresh();return;}
    timer=setTimer(arm,Math.min(remaining+100,2147483647));
  }
  arm();
  return ()=>{stopped=true;if(timer!==undefined)clearTimer(timer);};
}
