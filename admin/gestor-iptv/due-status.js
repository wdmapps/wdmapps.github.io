(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  root.WDMDueStatus=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  function dayNumber(value){
    const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||""));
    if(!match)return NaN;
    return Date.UTC(Number(match[1]),Number(match[2])-1,Number(match[3]))/86400000;
  }
  function of(client,currentDate){
    if(client.paid)return "paid";
    const days=dayNumber(client.due)-dayNumber(currentDate);
    if(days<0)return "late";
    if(days===0)return "today";
    if(days<=3)return "soon";
    return "upcoming";
  }
  return {of};
});
