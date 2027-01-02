'use strict';
// A faixa tem dois segundos de margem para o codificador. O retorno ocorre
// em duas amostras equivalentes, a 60 compassos de distância, dentro do áudio.
const loopIn=39281/32000,loopOut=loopIn+150;
const song=document.getElementById('song');
song.volume=.26;
let backing,loading,speaker,fallback=false;
function musicWanted(){return data.sound&&!document.hidden}
function fallbackMusic(){
 fallback=true;
 if(musicWanted())song.play().catch(()=>{})
}
song.addEventListener('timeupdate',()=>{
 if(fallback&&song.currentTime>=loopOut)song.currentTime=loopIn+song.currentTime-loopOut
});
function audio(){
 if(!musicWanted())return;
 if(fallback)return fallbackMusic();
 try{
  ctx??=new (window.AudioContext||window.webkitAudioContext)();
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
  if(backing||loading)return;
  loading=fetch(song.src).then(r=>{
   if(!r.ok)throw Error('Trilha indisponível');
   return r.arrayBuffer()
  }).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
   if(buffer.duration<loopOut)throw Error('Trilha incompleta');
   speaker=ctx.createGain();
   speaker.gain.value=.26;
   speaker.connect(ctx.destination);
   backing=ctx.createBufferSource();
   backing.buffer=buffer;
   backing.loop=true;
   backing.loopStart=loopIn;
   backing.loopEnd=loopOut;
   backing.connect(speaker);
   backing.start();
   if(!musicWanted())pauseAudio()
  }).catch(fallbackMusic)
 }catch{fallbackMusic()}
}
function pauseAudio(){
 song.pause();
 if(ctx&&ctx.state!=='closed')ctx.suspend().catch(()=>{})
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)pauseAudio();
 else if(ctx||fallback)audio()
});
