// One check-in for an unanswered turn. Speech and typing renew its quiet time.
export function createIdleCheckIn({allowed,activityAt,checkIn,now=()=>performance.now(),schedule=setTimeout,clear=clearTimeout,delay=20000}) {
  let timer=null,waiting=false,used=false,since=0;
  function cancel(){if(timer!==null)clear(timer);timer=null;waiting=false;}
  function poll(){
    timer=null;
    if(!waiting||used)return;
    if(!allowed()){cancel();return;}
    since=Math.max(since,Number(activityAt())||0);
    const remaining=delay-(now()-since);
    if(remaining>0){timer=schedule(poll,Math.min(500,remaining));return;}
    used=true;waiting=false;void checkIn();
  }
  return {
    reset(){cancel();used=false;since=now();},cancel,
    activity(){since=now();},
    wait(){if(used||waiting||!allowed())return;waiting=true;since=now();timer=schedule(poll,Math.min(500,delay));}
  };
}
