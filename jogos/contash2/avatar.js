const skinColors=['#ffe0c6','#ffc19a','#de905e','#b56c4a','#804331','#55302c'],
 hairColors=['#2a2032','#633126','#a9572f','#f5ad42','#9c55c5','#ef689e'],
 cuts=['Maria-chiquinha','Curto','Comprido','Cachos','Dois coques','Franja','Topete','Careca'],
 eyes=['#57302a','#3072a3','#35806c','#271c32'],
 looks=[['Passeio',0,'#25bbcd','#126095'],['Jardineira',0,'#ff7584','#3457ba'],['Vestido de festa',15,'#ff81c4','#bf347c'],['Explorador',20,'#71ce77','#0f8266'],['Capa da lua',30,'#a280ff','#5826b0'],['Traje real',45,'#59c3ff','#226ac1'],['Futebol',15,'#ffc728','#204a89'],['Skatista',25,'#ff6948','#253056']];
const palette=['Pêssego','Mel','Caramelo','Canela','Cacau','Café'], shades=['Preto','Castanho','Ruivo','Loiro','Roxo','Rosa'];
const baseLook=()=>({boy:0,beard:0,skin:1,hair:1,cut:0,eyes:0,glasses:0,suit:0,closet:[0,1]});
function doll(p,face=false){
 const h=hairColors[p.hair],s=skinColors[p.skin],eye=eyes[p.eyes],cut=p.cut,d=p.suit,[,,top,bot]=looks[d],dress=d===2||d===5;
 const both=f=>'<g>'+f+'</g><g transform="translate(120 0) scale(-1 1)">'+f+'</g>';
 const curls=Array.from({length:11},(_,j)=>'<circle cx="'+(60-35*Math.cos(j*.314))+'" cy="'+(49-24*Math.sin(j*.314))+'" r="13"/>').join('');
 const hairBack=[
 both('<path d="M31 44Q7 36 8 61Q8 76 2 79Q23 86 32 66Z"/><ellipse cx="23" cy="47" rx="6" ry="9" fill="'+top+'"/>'),
 '', '<path d="M20 45Q20 81 10 98Q59 115 110 98Q100 80 100 45Z"/>',
 curls+both('<circle cx="20" cy="60" r="12"/><circle cx="22" cy="72" r="10"/>'),
 both('<circle cx="27" cy="30" r="17"/><path d="M14 28q4-13 16-9" fill="none" stroke="#fff" opacity=".2" stroke-width="5"/>'),
 '<path d="M20 43Q9 86 22 88H98Q111 86 100 43Z"/>','',''
 ][cut];
 const fringe=cut===7?'':cut===6?'<path d="M19 60Q11 37 29 31C20 11 48 4 78 12Q91 17 98 5Q108 27 94 35Q108 44 99 61L87 41Q59 52 38 35Z"/>':cut===3?curls:cut===5?'<path d="M21 48Q26 12 60 18Q95 15 100 48L75 49L71 39L68 49H26Z"/>':cut===1?'<path d="M20 56Q11 25 38 23L33 12L54 18Q70 6 87 15L82 21Q106 25 99 58L82 39Q71 47 46 48L53 39Q43 45 28 48Z"/>':'<path d="M19 56Q15 16 60 16Q104 16 101 57Q84 53 74 33Q62 47 35 50L43 44Q28 51 19 56Z"/>';
 const hats=['','<g transform="translate(84 30) rotate(22)"><path fill="#fc417e" stroke="#ae204a" stroke-width="2" d="M0 0Q-25 -24 -18 7Q-18 13 0 3Q22 14 20 1Q19-18 0 0"/><circle r="6" fill="#ffafcd"/></g>',
 '<g transform="rotate(-9 60 33)"><path d="M38 31L35 3Q60 -2 85 3L82 31Z" fill="#243275"/><path d="M38 23H82" stroke="#ffba2c" stroke-width="7"/><rect x="28" y="27" width="64" height="8" rx="4" fill="#352656"/></g>',
 '<path d="M40 30L34 7L50 17L60 3L70 17L86 7L80 30Z" fill="#ffc42f" stroke="#fff198" stroke-width="3"/><path fill="#ed3e83" d="M60 14l5 6-5 6-5-6Z"/>'];
 const legs=['a','b'].map((c,i)=>'<g transform="translate('+(i?71:49)+' 118)"><g class="leg '+c+'"><rect x="-7" y="-7" width="14" height="34" rx="6" fill="'+(dress||d===0||d>=6?s:'#293762')+'"/><path d="M-7 19H7L8 28H-7Z" fill="white"/><path d="M-8 26H6Q15 26 13 34H-9Z" stroke="#372652" stroke-width="2" fill="'+top+'"/><path d="M-8 33H12" stroke="white" stroke-width="3"/></g></g>').join('');
 const arms=['b','a'].map((c,i)=>'<g transform="translate('+(i?78:42)+' 93) scale('+(i?-1:1)+' 1)"><g class="arm '+c+'"><path d="M0 0L-12 19" stroke="'+s+'" stroke-width="11"/><circle cx="-12" cy="19" r="7" fill="'+s+'"/><path d="M4-6Q-6-10-14 6L-2 13L6 6Z" fill="'+top+'"/></g></g>').join('');
 const body=(d===4||d===5?'<path d="M39 89L18 136Q60 122 102 136L81 89Z" fill="'+bot+'" stroke="#ffd87e" stroke-width="3"/>':'')+legs+arms+
 '<path fill="'+top+'" stroke="'+bot+'" stroke-width="2.5" d="M41 88Q60 79 79 88L82 118H38Z"/>'+
 (d===0||d>=6?'<path d="M38 113H82L85 129H62L60 120L58 129H35Z" fill="'+bot+'"/>':'')+
 (dress?'<path d="M40 105L25 129Q60 140 95 129L80 105Z" fill="'+top+'" stroke="'+bot+'" stroke-width="2"/><path d="M40 105H80M28 127Q60 137 92 127" stroke="'+(d===5?'#ffe269':'white')+'" stroke-width="5" fill="none"/>':d===1?'<path fill="'+bot+'" d="M44 86H51V99H69V86H76V119H44Z"/>':d===3?'<path d="M40 90L80 116" stroke="#623124" stroke-width="6"/><rect x="60" y="105" width="23" height="17" rx="5" fill="#e89228"/>':'')+
 (d===6?'<path d="M45 89L45 113M75 89V113" stroke="white" stroke-width="5"/>':d===7?'<path d="M39 96H81M39 103H81" stroke="#fff" stroke-width="4"/>':'')+
 '<path d="M60 92l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#ffd13b" stroke="white" stroke-width="1.5"/>';
 return '<svg class="doll" viewBox="'+(face?'10 7 100 92':'0 0 120 160')+'" aria-hidden="true"><g fill="'+(cut===7?s:h)+'">'+hairBack+'<ellipse cx="60" cy="53" rx="42" ry="37"/></g>'+(face?'':body)+
 '<g class="head">'+both('<circle cx="24" cy="65" r="9" fill="'+s+'"/>')+
 '<path fill="'+s+'" d="M24 56Q24 24 60 24T96 56Q99 89 60 89T24 56"/>'+
 '<path d="M27 71Q60 100 93 71Q88 89 60 89Q33 89 27 71" fill="#902b40" opacity=".12"/>'+
 both('<ellipse cx="36" cy="71" rx="7" ry="4" fill="#ff6f80" opacity=".54"/><path d="M36 53q7-4 12-1" fill="none" stroke="'+h+'" stroke-width="2.6"/><ellipse cx="44" cy="62" rx="5.3" ry="7.4" fill="'+eye+'"/><ellipse cx="44" cy="61" rx="4.5" ry="5.5" fill="#241831"/><circle cx="42" cy="59" r="2.3" fill="white"/>')+
 (p.boy?both('<path d="M36 52q7-4 12-1" fill="none" stroke="'+h+'" stroke-width="3.5"/>'):'')+
 (p.beard?'<path d="M23 59Q28 76 44 74Q60 65 76 74Q92 76 97 59Q99 94 60 95Q21 94 23 59" fill="'+h+'"/>':'')+
 '<path d="M52 73Q60 75 68 73Q66 80 60 80T52 73" fill="#612939"/><path d="M55 78q5-4 10 0-5 5-10 0" fill="#ff8399"/>'+
 '<g fill="'+h+'">'+fringe+'<path stroke="white" stroke-width="4.5" opacity=".18" fill="none" d="M32 35Q40 25 51 25"/></g>'+
 (p.glasses?'<g stroke="#171521" stroke-width="3" fill="none">'+both('<rect x="30" y="52" width="26" height="21" rx="9"/>')+'<path d="M56 60h8"/></g>':'')+hats[p.hat]+'</g></svg>'
}
