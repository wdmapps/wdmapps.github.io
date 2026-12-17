(function(){
  "use strict";
  let installPrompt=null;
  const button=document.getElementById("install-button");
  const standalone=window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if(standalone)button.hidden=true;
  window.addEventListener("beforeinstallprompt",event=>{
    event.preventDefault();
    installPrompt=event;
    button.title="Instalar Gestor IPTV WDM";
  });
  window.addEventListener("appinstalled",()=>{button.hidden=true;installPrompt=null;});
  button.addEventListener("click",async()=>{
    if(installPrompt){
      const event=installPrompt;installPrompt=null;
      await event.prompt();
      await event.userChoice;
      return;
    }
    const ios=/iPad|iPhone|iPod/.test(navigator.userAgent);
    const message=ios
      ?"No Safari, toque em Compartilhar (quadrado com seta) e escolha “Adicionar à Tela de Início”."
      :"No menu do navegador (⋮ ou Compartilhar), escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.";
    const root=document.getElementById("modal-root");
    root.innerHTML=`<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="Instalar aplicativo"><div class="modal-head"><h2>Instalar no celular</h2><button class="close" type="button" data-action="close-modal" aria-label="Fechar">×</button></div><p>${message}</p><p class="muted">Após instalar, abra o ícone Gestor WDM na tela inicial e entre com sua conta admin.</p><button class="button" type="button" data-action="close-modal">Entendi</button></section></div>`;
  });
  if("serviceWorker" in navigator){
    window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js",{scope:"/admin/gestor-iptv/"}).catch(error=>console.warn("Instalação indisponível:",error)));
  }
})();
