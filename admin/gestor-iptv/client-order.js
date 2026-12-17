(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  root.WDMClientOrder=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const priority={late:0,today:1,soon:2,upcoming:3,paid:4};
  function sort(clients,statusOf){
    return [...clients].sort((a,b)=>{
      const group=(priority[statusOf(a)]??4)-(priority[statusOf(b)]??4);
      if(group)return group;
      const date=String(a.due||"").localeCompare(String(b.due||""));
      return date||String(a.name||"").localeCompare(String(b.name||""),"pt-BR");
    });
  }
  return {sort};
});
