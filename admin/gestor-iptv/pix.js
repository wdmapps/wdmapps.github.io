(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  root.WDMPix=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const field=(id,value)=>id+String(value.length).padStart(2,"0")+value;
  const clean=(value,max)=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9 ]/g,"").trim().slice(0,max);
  function crc16(input){
    let crc=0xFFFF;
    for(const c of input){crc^=c.charCodeAt(0)<<8;for(let i=0;i<8;i++)crc=(crc&0x8000)?((crc<<1)^0x1021)&0xFFFF:(crc<<1)&0xFFFF;}
    return crc.toString(16).toUpperCase().padStart(4,"0");
  }
  function generate({key,name,city,amount,txid="***"}){
    key=String(key||"").trim();name=clean(name,25);city=clean(city,15);
    if(!key||key.length>77||!name||!city)throw Error("Informe chave Pix, nome do recebedor e cidade.");
    const value=Number(amount);
    if(!Number.isFinite(value)||value<=0||value>9999999999.99)throw Error("Informe um valor maior que zero.");
    const normalizedId=txid==="***"?"***":clean(txid,25).replace(/ /g,"");
    if(!normalizedId)throw Error("Identificação inválida.");
    const merchant=field("00","br.gov.bcb.pix")+field("01",key);
    const body=field("00","01")+field("26",merchant)+field("52","0000")+field("53","986")+field("54",value.toFixed(2))+field("58","BR")+field("59",name)+field("60",city)+field("62",field("05",normalizedId))+"6304";
    return body+crc16(body);
  }
  return {generate,crc16};
});
