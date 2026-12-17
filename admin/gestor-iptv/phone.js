(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  root.WDMPhone=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  function digits(value){
    let number=String(value||"").replace(/\D/g,"");
    if(number.length>11&&number.startsWith("55"))number=number.slice(2);
    return number.slice(0,11);
  }
  function format(value){
    const number=digits(value);
    if(!number)return "";
    if(number.length<3)return `(${number}${number.length===2?")":""}`;
    const ddd=`(${number.slice(0,2)})`,rest=number.slice(2);
    if(number.length===10)return `${ddd} ${rest.slice(0,4)}-${rest.slice(4)}`;
    const middle=rest.slice(1,5),last=rest.slice(5,9);
    return `${ddd} ${rest[0]}${middle?" "+middle:""}${last?"-"+last:""}`;
  }
  return {digits,format};
});
