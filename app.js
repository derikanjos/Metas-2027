(() => {
"use strict";
const CATEGORIES = [
  {id:"academic",name:"Acadêmico",icon:"📚"},{id:"career",name:"Carreira",icon:"💼"},
  {id:"knowledge",name:"Conhecimento",icon:"🧠"},{id:"diet",name:"Dieta",icon:"🥗"},
  {id:"spiritual",name:"Espiritualidade",icon:"🙏"},{id:"finance",name:"Financeiro",icon:"💰"},
  {id:"health",name:"Físico e Saúde",icon:"💪"},{id:"relationships",name:"Relacionamentos",icon:"❤️"},
  {id:"organization",name:"Organização",icon:"🗂️"}
];
// O modelo usa tipos de medição diferentes para representar metas de prazo, quantidade,
// frequência, desempenho, hábitos, dinheiro e conclusão binária.
const GOAL_TYPES = [
  ["milestone","Concluir algo até uma data"],
  ["count","Atingir uma quantidade (livros, páginas, cursos...)"],
  ["numeric","Atingir uma medida (kg, cm, km, horas...)"],
  ["pace","Atingir um ritmo/tempo (ex.: min/km)"],
  ["frequency","Fazer algo X vezes por período"],
  ["habit","Manter um hábito recorrente"],
  ["duration","Acumular tempo (horas, dias, minutos)"],
  ["money","Guardar, ganhar ou reduzir um valor"],
  ["binary","Concluir uma missão (sim/não)"]
];
const TYPE_HINTS = {
 milestone:"Ideal para entregas e marcos: terminar um curso, projeto, reforma ou certificação.",
 count:"Para metas contáveis: ler 12 livros, estudar 500 páginas, concluir 4 cursos.",
 numeric:"Para medidas que aumentam ou diminuem: perder 10 kg, correr 100 km, reduzir 5 cm.",
 pace:"Para desempenho em que um número menor pode ser melhor: ritmo de corrida, tempo de prova.",
 frequency:"Para ações repetidas: treinar 4 vezes por semana, visitar a família 2 vezes por mês.",
 habit:"Para consistência: meditar diariamente, fazer alongamento ou estudar em dias úteis.",
 duration:"Para acumular tempo: estudar 100 horas, praticar 30 dias ou dormir 8 horas por noite.",
 money:"Para objetivos financeiros: juntar R$ 5.000, quitar dívida ou reduzir gastos.",
 binary:"Para uma tarefa única sem escala numérica."
};
const DEFAULT_CHARACTER = {
 version:5,
 presentation:"masculine",
 physique:"average",
 lpcBodyType:"male",
 lpcSelections:LPCUniversalRenderer.defaultSelections("male"),
 lpcBare:false,
 ...AvatarRenderer.defaults
};
const CHARACTER_OPTIONS = {
 presentation:[{id:"masculine",label:"Masculino"},{id:"feminine",label:"Feminino"}],
 physique:[{id:"slim",label:"Esguio"},{id:"average",label:"Médio"},{id:"broad",label:"Encorpado"}]
};
const AVATAR_SHAPES = {
 hairBack:{
  long:'<path d="M98 116 Q88 62 160 54 Q232 62 222 116 L216 210 Q207 226 198 211 L198 124 L122 124 L122 211 Q113 226 104 210Z" fill="HAIR"/>',
  ponytail:'<path d="M196 99 Q236 105 225 156 Q220 178 207 190 L196 157Z" fill="HAIR"/>',
  curly:'<path d="M104 117 Q88 61 160 54 Q232 61 216 117 L210 145 L110 145Z" fill="HAIR"/>',
  short:'',shaved:''
 },
 hairTop:{
  short:'<path d="M105 115 Q101 62 160 56 Q218 62 215 111 Q193 91 179 82 Q152 106 105 115Z" fill="HAIR"/>',
  long:'<path d="M104 118 Q99 59 160 54 Q222 60 216 118 Q195 97 181 82 Q151 106 104 118Z" fill="HAIR"/>',
  curly:'<g fill="HAIR"><circle cx="116" cy="91" r="20"/><circle cx="137" cy="73" r="20"/><circle cx="160" cy="68" r="21"/><circle cx="184" cy="75" r="20"/><circle cx="204" cy="94" r="19"/><path d="M105 97 Q160 72 215 99 L211 121 Q158 105 108 126Z"/></g>',
  ponytail:'<path d="M105 115 Q101 62 160 56 Q218 62 215 111 Q191 92 179 82 Q151 105 105 115Z" fill="HAIR"/>',
  shaved:'<path d="M111 101 Q115 58 160 56 Q205 58 209 101 Q160 83 111 101Z" fill="HAIR"/>'
 }
};
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const storeKey = "masterPrime2027_v1";
let db = loadDB(), currentUser = localStorage.getItem("mp_current_user") || null, toastTimer, lpcCatalogMount = null;
function loadDB(){
 try{
  const data=JSON.parse(localStorage.getItem(storeKey))||{users:[]};
  if(!Array.isArray(data.users))return {users:[]};
  data.users.forEach(profile=>{
   if(!profile.character){profile.character={...DEFAULT_CHARACTER};return}
   const character=profile.character,current=character.lpcSelections;
   const bodyType=["male","female","teen","child","muscular","pregnant"].includes(character.lpcBodyType)
    ?character.lpcBodyType:character.presentation==="feminine"?"female":"male";
   const onlyBaseParts=current&&typeof current==="object"&&!Array.isArray(current)
    &&Object.keys(current).every(slot=>["body","expression","head"].includes(slot));
   if(!current||onlyBaseParts&&character.lpcBare!==true){
    character.lpcBodyType=bodyType;
    character.lpcSelections=LPCUniversalRenderer.defaultSelections(bodyType);
    character.lpcBare=false;
   }
  });
  return data;
 }catch{return {users:[]}}
}
function saveDB(){localStorage.setItem(storeKey,JSON.stringify(db))}
function user(){return db.users.find(u=>u.username===currentUser)}
function goals(){return user()?.goals || []}
function character(profile=user()){
 return AvatarRenderer.normalize(profile?.character||DEFAULT_CHARACTER);
}
function cat(id){return CATEGORIES.find(c=>c.id===id)||CATEGORIES[0]}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600)}
function showView(name){if(!currentUser){$("#authView").classList.remove("hidden");["home","progress","group"].forEach(v=>$("#"+v+"View").classList.add("hidden"));return}
$("#authView").classList.add("hidden");["home","progress","group"].forEach(v=>$("#"+v+"View").classList.toggle("hidden",v!==name));$$("[data-nav]").forEach(b=>b.classList.toggle("active",b.dataset.nav===name));$("#mainNav").classList.remove("open");renderAll()}
function authMode(mode){$("#loginForm").classList.toggle("hidden",mode!=="login");$("#registerForm").classList.toggle("hidden",mode!=="register");$$("[data-auth]").forEach(b=>b.classList.toggle("selected",b.dataset.auth===mode))}
function xpTotal(){return goals().reduce((s,g)=>s+(g.done?100:Math.floor(progress(g)*0.6)),0)}
function level(){return Math.floor(xpTotal()/100)+1}
function progress(g){if(g.done)return 100;const cur=Number(g.current)||0,tar=Number(g.target)||0;if(g.type==="binary"||g.type==="milestone")return 0;if(!tar)return 0;let p;
if(g.type==="pace")p=g.direction==="lower"?(Number(g.start)>Number(g.target)?(Number(g.start)-cur)/(Number(g.start)-Number(g.target)):0):cur/tar;
else if(g.direction==="lower")p=(Number(g.start)>Number(g.target)?(Number(g.start)-cur)/(Number(g.start)-Number(g.target)):0);
else p=cur/tar;
return Math.max(0,Math.min(100,Math.round(p*100)))}
function completed(){return goals().filter(g=>g.done).length}
function syncLpcRewards(profile=user()){
 if(!profile)return {level:1,completed:0,rewards:[],newRewards:[]};
 const currentLevel=level(),completedGoals=completed(),rewards=new Set(Array.isArray(profile.lpcRewards)?profile.lpcRewards:[]),newRewards=[];
 [2,3,4,5].filter(value=>currentLevel>=value).forEach(value=>{const key=`level:${value}`;if(!rewards.has(key)){rewards.add(key);newRewards.push(key)}});
 [["Bronze",1],["Prata",2],["Ouro",3],["Diamante",5]].filter(([,target])=>completedGoals>=target).forEach(([name])=>{const key=`medal:${name}`;if(!rewards.has(key)){rewards.add(key);newRewards.push(key)}});
 if(newRewards.length){profile.lpcRewards=[...rewards];saveDB()}
 return {level:currentLevel,completed:completedGoals,rewards:[...rewards],newRewards};
}
function rewardLabel(key){return key.startsWith("level:")?`Nível ${key.slice(6)}`:`Medalha ${key.slice(6)}`}
function evolutionTitle(lvl){if(lvl>=10)return "LENDÁRIO";if(lvl>=5)return "VETERANO";if(lvl>=3)return "EXPLORADOR";return "INICIANTE"}
function avatarSvg(profile,playerLevel,compact=false){
 const avatar=character(profile),rank=playerLevel>=10?"LENDÁRIO":playerLevel>=5?"VETERANO":playerLevel>=3?"EXPLORADOR":"INICIANTE";
 const color=(key,id)=>CHARACTER_OPTIONS[key].find(option=>option.id===id)?.color||CHARACTER_OPTIONS[key][0].color;
 const skin=color("skinTone",avatar.skinTone),hair=color("hairColor",avatar.hairColor),eyes=color("eyeColor",avatar.eyeColor),clothes=color("outfitColor",avatar.outfitColor);
 const bodyScale={slim:.82,average:1,broad:1.16}[avatar.physique]||1;
 const gradientId="avatar-shading-"+(++avatarRenderId),skinFill=`url(#${gradientId}-skin)`,hairFill=`url(#${gradientId}-hair)`,outfitFill=`url(#${gradientId}-outfit)`;
 const facePath={
  feminine:"M110 91 Q112 58 160 56 Q208 58 210 91 L206 151 Q200 197 160 219 Q120 197 114 151Z",
  masculine:"M107 91 Q112 57 160 56 Q208 57 213 91 L208 153 Q201 201 160 220 Q119 201 112 153Z",
  neutral:"M109 91 Q112 57 160 56 Q208 57 211 91 L207 152 Q200 199 160 220 Q120 199 113 152Z"
 }[avatar.presentation];
 const nosePath={
  straight:'<path d="M160 137 Q158 150 154 160 Q160 164 166 160" fill="none" stroke="#754d3b" stroke-width="4" stroke-linecap="round"/>',
  button:'<path d="M160 145 Q157 154 153 159 Q160 165 167 159" fill="none" stroke="#754d3b" stroke-width="4" stroke-linecap="round"/>',
  soft:'<path d="M160 137 Q162 151 168 160 Q161 165 153 161" fill="none" stroke="#754d3b" stroke-width="4" stroke-linecap="round"/>',
  strong:'<path d="M160 135 L157 158 Q156 164 151 164 L169 164" fill="none" stroke="#754d3b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
 }[avatar.noseStyle];
 const facialHair={
  none:"",
  mustache:`<path d="M138 178 Q147 169 158 177 Q160 181 162 177 Q174 169 183 178 Q178 192 162 186 L160 184 L158 186 Q142 192 138 178Z" fill="${hairFill}"/>`,
  beard:`<path d="M115 171 Q122 204 160 216 Q198 204 205 171 L191 177 Q187 198 160 204 Q133 198 129 177Z" fill="${hairFill}"/>`,
  goatee:`<path d="M145 181 Q160 176 175 181 Q173 202 160 207 Q147 202 145 181Z" fill="${hairFill}"/>`
 }[avatar.facialHair];
 const glasses={
  none:"",
  round:'<g fill="none" stroke="#273044" stroke-width="5"><circle cx="139" cy="132" r="15"/><circle cx="181" cy="132" r="15"/><path d="M154 131 Q160 126 166 131"/></g>',
  square:'<g fill="none" stroke="#273044" stroke-width="5"><rect x="121" y="119" width="35" height="27" rx="5"/><rect x="164" y="119" width="35" height="27" rx="5"/><path d="M156 129 Q160 126 164 129"/></g>'
 }[avatar.glasses];
 const headwear={
  none:"",
  circlet:'<path d="M112 92 Q160 76 208 92" fill="none" stroke="#e8c35a" stroke-width="7"/><circle cx="160" cy="82" r="7" fill="#65d6ff"/>',
  cap:'<path d="M104 97 Q111 57 160 54 Q207 58 216 97 Q166 79 104 97Z" fill="#4a6284" stroke="#d7e3f5" stroke-width="3"/><path d="M105 96 Q158 85 213 101" fill="none" stroke="#d7e3f5" stroke-width="4"/>',
  crown:'<path d="M121 84 L115 56 L143 72 L160 45 L178 72 L205 56 L199 87Z" fill="#e8bd43" stroke="#fff0a0" stroke-width="4"/><path d="M125 86 H196" stroke="#fff0a0" stroke-width="5"/>'
 }[avatar.headwear];
 const outfit={
  ranger:'<path d="M111 271 L137 239 L160 261 L183 239 L209 271 L228 324 H92Z" fill="OUTFIT" stroke="#c7d7ee" stroke-width="5"/><path d="M138 242 L160 263 L182 242 L174 294 L160 306 L146 294Z" fill="#d2b579"/>',
  mage:'<path d="M112 270 L137 239 L160 261 L183 239 L208 270 L239 326 H81Z" fill="OUTFIT" stroke="#c7d7ee" stroke-width="5"/><path d="M137 242 L160 263 L183 242 L173 297 L160 310 L147 297Z" fill="#e0c779"/>',
  warrior:'<path d="M111 271 L137 239 L160 261 L183 239 L209 271 L228 324 H92Z" fill="OUTFIT" stroke="#e5d7b0" stroke-width="6"/><path d="M137 242 L160 263 L183 242 L176 300 H144Z" fill="#afbfd1" stroke="#edf4ff" stroke-width="4"/><path d="M160 267 V320" stroke="#4b5260" stroke-width="6"/>',
  royal:'<path d="M111 271 L137 239 L160 261 L183 239 L209 271 L228 324 H92Z" fill="OUTFIT" stroke="#f4d36a" stroke-width="5"/><path d="M137 242 L160 263 L183 242 L174 300 L160 311 L146 300Z" fill="#f3d87c"/>'
 }[avatar.outfit].replace(/OUTFIT/g,outfitFill);
 const accessory={
  none:"",
  medallion:'<path d="M148 264 L160 282 L172 264" fill="none" stroke="#e8c35a" stroke-width="5"/><circle cx="160" cy="293" r="11" fill="#f2cb50" stroke="#fff0a0" stroke-width="3"/>',
  earrings:'<g fill="#e8c35a" stroke="#fff0a0" stroke-width="3"><circle cx="108" cy="153" r="5"/><circle cx="212" cy="153" r="5"/></g>',
  sparkle:'<path d="M202 292 L208 306 L222 312 L208 318 L202 332 L196 318 L182 312 L196 306Z" fill="#89eaff"/>',
  sword:'<g transform="translate(203 285) rotate(25)"><path d="M0 0 L8 -24 L16 0 L12 23 L4 23Z" fill="#dce8f7" stroke="#fff" stroke-width="2"/><path d="M0 13 H16" stroke="#c69148" stroke-width="5"/><path d="M8 22 V35" stroke="#714b30" stroke-width="5"/></g>',
  wings:'<path d="M108 281 Q73 260 78 310 Q87 305 96 319 Q99 300 113 298 M212 281 Q247 260 242 310 Q233 305 224 319 Q221 300 207 298" fill="#d5ecff" stroke="#fff" stroke-width="3"/>'
 }[avatar.accessory];
 const hairBack=(AVATAR_SHAPES.hairBack[avatar.hairstyle]||"").replace(/HAIR/g,hairFill);
 const hairTop=(AVATAR_SHAPES.hairTop[avatar.hairstyle]||"").replace(/HAIR/g,hairFill);
 const compactView=compact?"52 40 216 182":"0 0 320 400";
 return `<svg class="rpg-avatar-svg" viewBox="${compactView}" role="img" aria-label="Personagem ${rank.toLowerCase()}"><defs><linearGradient id="${gradientId}-skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".38" stop-color="${skin}"/><stop offset="1" stop-color="${skin}" stop-opacity=".86"/></linearGradient><linearGradient id="${gradientId}-hair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".4" stop-color="${hair}"/><stop offset="1" stop-color="${hair}" stop-opacity=".82"/></linearGradient><linearGradient id="${gradientId}-outfit" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".3" stop-color="${clothes}"/><stop offset="1" stop-color="${clothes}" stop-opacity=".72"/></linearGradient></defs><ellipse cx="160" cy="386" rx="82" ry="10" fill="#061126" opacity=".8"/><g transform="translate(160 0) scale(${bodyScale} 1) translate(-160 0)"><path d="M103 276 L84 296 L94 322 L112 310Z M217 276 L236 296 L226 322 L208 310Z" fill="${outfitFill}" stroke="#c7d7ee" stroke-width="4"/><path d="M125 314 H155 L152 362 L135 370 L121 360Z M165 314 H195 L199 360 L185 370 L168 362Z" fill="#34445a" stroke="#a9bed5" stroke-width="4"/><path d="M126 356 H151 L150 376 Q144 384 119 382 L106 378 Q109 366 126 356Z M169 356 H194 Q211 366 214 378 L201 382 Q176 384 170 376Z" fill="#18263c" stroke="#93abc6" stroke-width="4"/><path d="M112 376 Q130 381 149 376 M171 376 Q190 381 208 376" fill="none" stroke="#d8e6f5" stroke-width="3"/>${outfit}<path d="M137 241 L160 262 L183 241" fill="none" stroke="#f1dfb6" stroke-width="5"/><path d="M160 310 V320" stroke="#e9d99d" stroke-width="4" opacity=".7"/></g><path d="M145 205 H175 V260 H145Z" fill="${skinFill}"/><ellipse cx="160" cy="91" rx="56" ry="37" fill="none"/><ellipse cx="109" cy="145" rx="10" ry="17" fill="${skinFill}"/><ellipse cx="211" cy="145" rx="10" ry="17" fill="${skinFill}"/>${hairBack}<path d="${facePath}" fill="${skinFill}" stroke="#3b2b2c" stroke-width="4"/><path d="M121 121 Q138 113 152 121 M168 121 Q182 113 199 121" fill="none" stroke="${hairFill}" stroke-width="6" stroke-linecap="round"/><ellipse cx="138" cy="134" rx="9" ry="6" fill="#f5f1eb"/><ellipse cx="182" cy="134" rx="9" ry="6" fill="#f5f1eb"/><circle cx="140" cy="134" r="4.5" fill="${eyes}"/><circle cx="180" cy="134" r="4.5" fill="${eyes}"/><circle cx="141" cy="132" r="1.5" fill="#fff"/><circle cx="181" cy="132" r="1.5" fill="#fff"/>${nosePath}<path d="M149 181 Q160 187 171 181" fill="none" stroke="#8d4e4c" stroke-width="4" stroke-linecap="round"/>${facialHair}${glasses}${hairTop}${headwear}${accessory}</svg>`;
}
function renderCharacterMarkup(profile,playerLevel,compact=false){
 const avatar=character(profile),presentation={
  male:"Masculino",female:"Feminino",teen:"Adolescente",child:"Criança",muscular:"Musculoso",pregnant:"Grávida"
 }[avatar.lpcBodyType]||"Masculino";
 return `<canvas class="sprite-character sprite-${compact?"compact":"full"} sprite-${avatar.presentation} physique-${avatar.physique}" width="260" height="405" role="img" aria-label="Personagem ${presentation}, nível ${playerLevel}"></canvas>`;
}
function renderCurrentCharacter(){
 const profile=user(),lvl=level();
 $("#homeAvatar").innerHTML=renderCharacterMarkup(profile,lvl,false);
 $("#profileAvatar").innerHTML=renderCharacterMarkup(profile,lvl,true);
 AvatarRenderer.render($("#homeAvatar canvas"),character(profile));
 AvatarRenderer.render($("#profileAvatar canvas"),character(profile));
 ["#homeAvatar","#profileAvatar"].forEach(selector=>{const el=$(selector);el.classList.remove("avatar-rank-starter","avatar-rank-explorer","avatar-rank-veteran","avatar-rank-legendary");el.classList.add("avatar-rank-"+(lvl>=10?"legendary":lvl>=5?"veteran":lvl>=3?"explorer":"starter"));});
 $("#homeEvolution").textContent=evolutionTitle(lvl);
 $("#characterProgressNote").textContent=`${completed()} missão(ões) concluída(s). Seu visual evolui com o nível conquistado; não usamos dados de saúde para alterar sua aparência.`;
}
function updateHeader(){const done=completed(),xp=xpTotal();$("#topCompleted").textContent=`${done}/${Math.max(27,goals().length)}`;$("#topXp").textContent=xp}
function renderHome(){const gs=goals(),done=completed(),xp=xpTotal(),total=Math.max(27,gs.length),pct=gs.length?Math.round(gs.reduce((s,g)=>s+progress(g),0)/gs.length):0;
$("#welcomeName").textContent=esc(currentUser).toUpperCase();$("#homeLevel").textContent="NÍVEL "+level();$("#homeDone").textContent=done;$("#homeTotal").textContent=total;$("#homePercent").textContent=pct+"%";$("#homeXp").textContent=xp+" XP";$("#homeBar").style.width=pct+"%";$("#daysLeft").textContent=Math.max(0,Math.ceil((new Date("2028-01-01T00:00:00")-new Date())/86400000));
renderCurrentCharacter();
$("#classGrid").innerHTML=CATEGORIES.map(c=>{const list=gs.filter(g=>g.category===c.id),finished=list.filter(g=>g.done).length,p=list.length?Math.round(list.reduce((s,g)=>s+progress(g),0)/list.length):0;return `<button class="class-card" data-category="${c.id}"><span class="class-icon">${c.icon}</span><span><h3>${c.name}</h3><span class="class-meta"><span>${finished}/${list.length||3} concluídas</span><b>${p}%</b></span></span><span class="mini-track"><i style="width:${p}%"></i></span></button>`}).join("");
$$(".class-card").forEach(b=>b.addEventListener("click",()=>{showView("progress");$("#goalFilter").value=b.dataset.category;renderGoals()}));
}
function renderProgress(){const gs=goals(),xp=xpTotal(),lvl=level(),within=xp%100,done=completed(),pct=gs.length?Math.round(gs.reduce((s,g)=>s+progress(g),0)/gs.length):0;
$("#profileName").textContent=currentUser;$("#profileLevel").textContent="NÍVEL "+lvl;$("#profileXp").textContent=xp;$("#xpBar").style.width=within+"%";$("#xpLabel").textContent=`${within} / 100 XP para o próximo nível`;$("#progressSummary").innerHTML=`<div class="summary-tile"><b>${gs.length}</b><small>MISSÕES CRIADAS</small></div><div class="summary-tile"><b>${done}</b><small>CONCLUÍDAS</small></div><div class="summary-tile"><b>${pct}%</b><small>PROGRESSO MÉDIO</small></div>`;
const filter=$("#goalFilter");const old=filter.value;filter.innerHTML='<option value="all">Todas as classes</option>'+CATEGORIES.map(c=>`<option value="${c.id}">${c.name}</option>`).join("");filter.value=old||"all";renderGoals()}
function formatValue(v,unit){return `${Number(v)||0}${unit?` ${esc(unit)}`:""}`}
function renderGoals(){const category=$("#goalFilter").value,status=$("#statusFilter").value;let list=goals().filter(g=>(category==="all"||g.category===category)&&(status==="all"||(status==="done"?g.done:!g.done)));list.sort((a,b)=>Number(a.done)-Number(b.done));
$("#goalList").innerHTML=list.length?list.map(g=>{const c=cat(g.category),p=progress(g),type=GOAL_TYPES.find(t=>t[0]===g.type)?.[1]||"Missão";let detail=g.type==="binary"||g.type==="milestone"?(g.done?"Missão concluída": "Aguardando conclusão"): `${formatValue(g.current,g.unit)} / ${formatValue(g.target,g.unit)}`;
if(g.type==="pace")detail=`Ritmo atual: ${formatValue(g.current,g.unit)} · alvo: ${formatValue(g.target,g.unit)}`;
return `<article class="goal-item"><div><div class="goal-top"><span>${c.icon}</span><span class="tag">${c.name}</span><span class="tag">${type}</span><h3>${esc(g.title)}</h3></div><p class="goal-desc">${esc(g.notes||"Sem observações")}${g.deadline?` · Prazo: ${new Date(g.deadline+"T12:00:00").toLocaleDateString("pt-BR")}`:""}</p><div class="goal-progress-line"><span>${detail}</span><b>${p}%</b></div><div class="progress-track"><i style="width:${p}%"></i></div></div><div class="goal-actions">${g.done?'<span class="status-done">✓ CONCLUÍDA</span>':`<button class="small-button" data-update="${g.id}">ATUALIZAR</button>`}<button class="small-button" data-edit="${g.id}">EDITAR</button><button class="small-button" data-delete="${g.id}">✕</button></div></article>`}).join(""):`<div class="empty-state"><strong>NENHUMA MISSÃO POR AQUI</strong>Crie uma meta para começar a preencher seu mapa de evolução.<br><br><button class="button primary" id="emptyAdd">＋ CRIAR PRIMEIRA MISSÃO</button></div>`;
$("#emptyAdd")?.addEventListener("click",()=>openGoalModal());$$("[data-update]").forEach(b=>b.addEventListener("click",()=>openUpdate(b.dataset.update)));$$("[data-edit]").forEach(b=>b.addEventListener("click",()=>openGoalModal(b.dataset.edit)));$$("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteGoal(b.dataset.delete)));
}
function renderGroup(){const players=db.users.map(u=>({profile:u,name:u.username,goals:u.goals||[],xp:(u.goals||[]).reduce((s,g)=>s+(g.done?100:Math.floor(progress(g)*.6)),0)})).sort((a,b)=>b.xp-a.xp);
$("#groupList").innerHTML=players.map(p=>{const lvl=Math.floor(p.xp/100)+1;return `<article class="pixel-panel group-player"><div class="pixel-avatar avatar-rank-${lvl>=10?"legendary":lvl>=5?"veteran":lvl>=3?"explorer":"starter"}">${renderCharacterMarkup(p.profile,lvl,true)}</div><div><b>${esc(p.name)} ${p.name===currentUser?"(você)":""}</b><small>${p.goals.filter(g=>g.done).length} missões concluídas</small></div><strong>${p.xp} XP</strong></article>`}).join("")||'<div class="empty-state">Nenhum jogador cadastrado.</div>';
 $$(".group-player canvas").forEach((canvas,index)=>AvatarRenderer.render(canvas,character(players[index].profile)));
}
function renderAll(){const newRewards=syncLpcRewards().newRewards;updateHeader();renderHome();renderProgress();renderGroup();return newRewards}
async function populateCharacterOptions(){
 const form=$("#characterForm"),avatar=character();
 const bodyType=avatar.lpcBodyType|| (avatar.presentation==="feminine"?"female":"male");
 const selections=avatar.lpcSelections||LPCUniversalRenderer.defaultSelections(bodyType);
 form.elements.lpcBodyType.value=bodyType;
 form.elements.lpcSelections.value=JSON.stringify(selections);
 form.elements.presentation.value=bodyType==="female"?"feminine":"masculine";
 form.elements.physique.value=avatar.physique||"average";
 const controls={
  bodyType:$("#lpcBodyType"),
  search:$("#lpcCatalogSearch"),
  status:$("#lpcCatalogStatus"),
  rewardStatus:$("#lpcUnlockProgress"),
  reset:$("#lpcResetCharacter"),
  previewReset:$("#lpcPreviewCurrentCharacter"),
  categories:$("#lpcCatalogCategories")
 };
 const progression=syncLpcRewards();
 if(lpcCatalogMount)lpcCatalogMount.setState(bodyType,selections,progression);
 else lpcCatalogMount=await LPCUniversalRenderer.mount(
  controls,bodyType,selections,progression,({bodyType:nextBodyType,selections:nextSelections})=>{
   form.elements.lpcBodyType.value=nextBodyType;
   form.elements.lpcSelections.value=JSON.stringify(nextSelections);
   form.elements.presentation.value=nextBodyType==="female"?"feminine":"masculine";
   renderCharacterPreview();
  },
  preview=>renderCharacterPreview(preview)
 );
 const metrics=user()?.bodyMetrics||{};
 form.elements.weightKg.value=metrics.weightKg??"";
 form.elements.heightCm.value=metrics.heightCm??"";
 form.elements.ageGroup.value=metrics.ageGroup||"private";
 updateBmiPreview();
}
function characterFormValues(){
 const values=readForm($("#characterForm"));
 values.lpcSelections=JSON.parse(values.lpcSelections||"{}");
 return AvatarRenderer.normalize(values);
}
function renderCharacterPreview(preview=null){
 const stage=$("#characterPreview"),lvl=level();
 const appearance=characterFormValues();
 if(preview){appearance.lpcBodyType=preview.bodyType;appearance.lpcSelections=preview.selections}
 stage.innerHTML=renderCharacterMarkup({character:appearance},lvl,false);
 AvatarRenderer.render(stage.querySelector("canvas"),appearance);
 stage.className="character-preview-stage avatar-rank-"+(lvl>=10?"legendary":lvl>=5?"veteran":lvl>=3?"explorer":"starter");
 $("#characterPreviewEvolution").textContent=`NÍVEL ${lvl} · ${evolutionTitle(lvl)}`;
}
function updateBmiPreview(){
 const form=$("#characterForm"),output=$("#bmiPreview"),ageGroup=form.elements.ageGroup.value;
 if(ageGroup==="under20"){output.textContent="IMC adulto não é calculado para menores de 20 anos.";return}
 if(ageGroup!=="adult"){output.textContent="Escolha 20 anos ou mais para calcular a referência adulta.";return}
 const weight=Number(form.elements.weightKg.value),height=Number(form.elements.heightCm.value);
 if(!form.elements.weightKg.value||!form.elements.heightCm.value){output.textContent="Informe peso e altura para ver o IMC.";return}
 if(!Number.isFinite(weight)||!Number.isFinite(height)||weight<20||weight>400||height<100||height>250){output.textContent="Confira os valores: peso de 20–400 kg e altura de 100–250 cm.";return}
 const bmi=weight/((height/100)**2),range=bmi<18.5?"Abaixo da referência adulta":bmi<25?"Na faixa de referência adulta":bmi<30?"Acima da referência adulta":"Muito acima da referência adulta";
 output.innerHTML=`<strong>IMC ${bmi.toFixed(1)}</strong><span>${range}</span><small>Indicador informativo, não diagnóstico.</small>`;
}
async function openCharacterModal(){
 try{
  await populateCharacterOptions();
  $("#characterModal").classList.remove("hidden");
  renderCharacterPreview();
 }catch(error){
  console.error(error);
  $("#lpcCatalogStatus").textContent=`Não foi possível carregar o catálogo LPC local: ${error.message}`;
  toast("Não foi possível carregar os componentes LPC locais.");
 }
}
function populateGoalTypes(){ $("#goalType").innerHTML=GOAL_TYPES.map(t=>`<option value="${t[0]}">${t[1]}</option>`).join("");$("#goalCategory").innerHTML=CATEGORIES.map(c=>`<option value="${c.id}">${c.icon} ${c.name}</option>`).join("");renderDynamicFields()}
function field(name,label,placeholder="",value="",type="number",help=""){return `<label>${label}<input name="${name}" type="${type}" ${type==="number"?'step="any"':''} placeholder="${placeholder}" value="${esc(value)}"></label>`}
function renderDynamicFields(existing={}){const type=$("#goalType").value,unit=existing.unit||"",target=existing.target??"",current=existing.current??"",direction=existing.direction||"higher",start=existing.start??"";
let out="";
if(type==="milestone"){out=`<label class="wide">Etapa ou resultado esperado<input name="milestone" placeholder="Ex.: Entregar o projeto finalizado" value="${esc(existing.milestone||"")}"></label><p class="field-help">${TYPE_HINTS[type]}</p>`}
if(type==="count"||type==="numeric"||type==="duration"||type==="money"){const defaultUnit=type==="count"?"unidades":type==="duration"?"horas":type==="money"?"R$":"";out=field("target","Meta final", "Ex.: 12",target)+field("current","Valor atual / progresso","Ex.: 0",current)+(type==="numeric"?field("start","Valor inicial (para metas de redução)","Ex.: 90",start):"")+`<label>Unidade<input name="unit" placeholder="${defaultUnit}" value="${esc(unit||defaultUnit)}"></label><label>Direção<select name="direction"><option value="higher" ${direction==="higher"?"selected":""}>Aumentar / acumular</option><option value="lower" ${direction==="lower"?"selected":""}>Reduzir (comparar com valor inicial)</option></select></label><p class="field-help">${TYPE_HINTS[type]} ${type==="numeric"?"Para reduzir uma medida, preencha também o valor inicial.":""}</p>`}
if(type==="pace"){out=field("target","Ritmo/tempo alvo","Ex.: 4",target)+field("current","Ritmo atual","Ex.: 6",current)+field("start","Ritmo inicial","Ex.: 6",start)+`<label>Unidade<input name="unit" value="${esc(unit||"min/km")}" placeholder="min/km"></label><label>Melhoria desejada<select name="direction"><option value="lower" ${direction==="lower"?"selected":""}>Menor é melhor (ex.: ritmo)</option><option value="higher" ${direction==="higher"?"selected":""}>Maior é melhor</option></select></label><p class="field-help">${TYPE_HINTS[type]} Informe os valores na mesma unidade, usando decimal (ex.: 4.5).</p>`}
if(type==="frequency"){out=field("target","Quantidade por período","Ex.: 4",target)+field("current","Quantidade já realizada","Ex.: 0",current)+`<label>Unidade<input name="unit" value="${esc(unit||"vezes/semana")}" placeholder="vezes/semana"></label><label>Período<select name="period"><option ${existing.period==="semana"?"selected":""}>semana</option><option ${existing.period==="mês"?"selected":""}>mês</option><option ${existing.period==="ano"?"selected":""}>ano</option></select></label><p class="field-help">${TYPE_HINTS[type]} O progresso é atualizado manualmente com a quantidade realizada no período atual.</p>`}
if(type==="habit"){out=field("target","Meta de consistência (dias)","Ex.: 200",target||200)+field("current","Dias cumpridos","Ex.: 0",current||0)+`<label>Frequência<select name="unit"><option value="dias no ano">Diariamente</option><option value="dias por semana">Semanalmente</option><option value="dias por mês">Mensalmente</option></select></label><label>Direção<select name="direction"><option value="higher">Acumular consistência</option></select></label><p class="field-help">${TYPE_HINTS[type]}</p>`}
if(type==="binary"){out=`<label class="wide">Critério de conclusão<input name="milestone" placeholder="O que precisa acontecer para marcar como concluída?" value="${esc(existing.milestone||"")}"></label><p class="field-help">${TYPE_HINTS[type]}</p>`}
$("#dynamicFields").innerHTML=out;
}
function openGoalModal(id=null){const form=$("#goalForm");form.reset();populateGoalTypes();form.elements.id.value="";$("#modalTitle").textContent=id?"EDITAR MISSÃO":"NOVA MISSÃO";
if(id){const g=goals().find(x=>x.id===id);if(!g)return;Object.entries(g).forEach(([k,v])=>{if(form.elements[k])form.elements[k].value=v??""});$("#goalType").value=g.type;renderDynamicFields(g);$("#goalCategory").value=g.category}
$("#goalModal").classList.remove("hidden");}
function closeModal(id){$("#"+id).classList.add("hidden")}
function openUpdate(id){const g=goals().find(x=>x.id===id);if(!g)return;const f=$("#updateForm");f.reset();f.elements.id.value=id;$("#updateTitle").textContent=esc(g.title);let html="";
if(g.type==="binary"||g.type==="milestone")html=`<label class="check-row"><input name="markDone" type="checkbox" ${g.done?"checked":""}> Marcar esta missão como concluída</label>`;
else html=field("current","Novo valor atual", "Informe o progresso",g.current??0);
$("#updateFields").innerHTML=html;$("#updateModal").classList.remove("hidden")}
function deleteGoal(id){if(!confirm("Excluir esta missão? Esta ação não pode ser desfeita."))return;const u=user();u.goals=u.goals.filter(g=>g.id!==id);saveDB();renderAll();toast("Missão removida.")}
function readForm(form){return Object.fromEntries(new FormData(form).entries())}
$("#loginForm").addEventListener("submit",e=>{e.preventDefault();const d=readForm(e.currentTarget),u=db.users.find(x=>x.username.toLowerCase()===d.username.trim().toLowerCase());if(!u||u.password!==d.password){toast("Jogador ou senha não encontrados.");return}currentUser=u.username;localStorage.setItem("mp_current_user",currentUser);showView("home")});
$("#registerForm").addEventListener("submit",e=>{e.preventDefault();const d=readForm(e.currentTarget),name=d.username.trim();if(d.password!==d.confirm){toast("As senhas não conferem.");return}if(db.users.some(u=>u.username.toLowerCase()===name.toLowerCase())){toast("Esse nome de jogador já existe.");return}db.users.push({username:name,password:d.password,goals:[],character:{...DEFAULT_CHARACTER}});saveDB();currentUser=name;localStorage.setItem("mp_current_user",name);showView("home");toast("Personagem criado. Boa jornada!")});
$("#characterForm").addEventListener("input",updateBmiPreview);
$("#characterForm").addEventListener("change",()=>{renderCharacterPreview();updateBmiPreview()});
$("#characterForm").addEventListener("submit",e=>{e.preventDefault();const d=readForm(e.currentTarget),profile=user();if(!profile)return;
let lpcSelections;
try{lpcSelections=LPCUniversalRenderer.validateSelections(d.lpcSelections,d.lpcBodyType,syncLpcRewards(profile),character(profile).lpcSelections)}
catch(error){toast(error.message);return}
const next=AvatarRenderer.normalize({
 ...character(profile),
 version:5,
 presentation:d.lpcBodyType==="female"?"feminine":"masculine",
 physique:"average",
 lpcBodyType:d.lpcBodyType,
 lpcSelections,
 lpcKey:"",
 lpcConfig:""
});
next.lpcBare=Object.keys(lpcSelections).every(slot=>["body","head","expression"].includes(slot));
const weightKg=d.weightKg.trim()===""?null:Number(d.weightKg),heightCm=d.heightCm.trim()===""?null:Number(d.heightCm),ageGroup=d.ageGroup;
if((weightKg!==null&&(!Number.isFinite(weightKg)||weightKg<=0||weightKg>400))||(heightCm!==null&&(!Number.isFinite(heightCm)||heightCm<=0||heightCm>250))){toast("Confira os valores de peso e altura.");return}
if(!["adult","under20","private"].includes(ageGroup)){toast("Selecione uma faixa etária válida.");return}
profile.character=next;
if(weightKg!==null||heightCm!==null||ageGroup!=="private")profile.bodyMetrics={weightKg,heightCm,ageGroup};else delete profile.bodyMetrics;
saveDB();closeModal("characterModal");renderAll();toast("Personagem atualizado!")});
$("#goalType").addEventListener("change",()=>renderDynamicFields());
$("#goalForm").addEventListener("submit",e=>{e.preventDefault();const d=readForm(e.currentTarget),u=user();if(!d.title.trim())return;const old=d.id?u.goals.find(g=>g.id===d.id):null;const g={...(old||{}),id:old?old.id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)),title:d.title.trim(),category:d.category,type:d.type,target:d.target===""?0:Number(d.target),current:d.current===""?0:Number(d.current),unit:d.unit||"",direction:d.direction||"higher",start:d.start===""?0:Number(d.start),deadline:d.deadline||"",priority:d.priority||"normal",notes:d.notes||"",milestone:d.milestone||"",period:d.period||"",done:old?.done||false,createdAt:old?.createdAt||new Date().toISOString()};
if(["binary","milestone"].includes(g.type)&&!old)g.current=0;
if(old){Object.assign(old,g)}else u.goals.push(g);
saveDB();closeModal("goalModal");renderAll();toast(old?"Missão atualizada!":"Nova missão adicionada!");});
$("#updateForm").addEventListener("submit",e=>{e.preventDefault();const d=readForm(e.currentTarget),g=goals().find(x=>x.id===d.id);if(!g)return;if(g.type==="binary"||g.type==="milestone"){g.done=$("#updateFields input[name=markDone]").checked}else{g.current=Number(d.current)||0;if(g.type==="count"&&g.current>=g.target)g.done=true;if(g.type==="numeric"||g.type==="duration"||g.type==="money"||g.type==="frequency"||g.type==="habit"||g.type==="pace"){if(progress(g)>=100)g.done=true}}
g.lastComment=d.comment||"";g.updatedAt=new Date().toISOString();saveDB();closeModal("updateModal");const rewards=renderAll();const rewardNote=rewards.length?` · recompensas: ${rewards.map(rewardLabel).join(", ")}`:"";toast(`${g.done?"Missão concluída! + XP":"Progresso registrado!"}${rewardNote}`)});
$$("[data-auth]").forEach(b=>b.addEventListener("click",()=>authMode(b.dataset.auth)));
$$("[data-nav]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.nav)));
$("#addGoalTop").addEventListener("click",()=>openGoalModal());$("#addGoalProgress").addEventListener("click",()=>openGoalModal());
$("#editCharacterBtn").addEventListener("click",openCharacterModal);$("#editCharacterProfile").addEventListener("click",openCharacterModal);
$("#goalFilter").addEventListener("change",renderGoals);$("#statusFilter").addEventListener("change",renderGoals);
$("#logoutBtn").addEventListener("click",()=>{currentUser=null;localStorage.removeItem("mp_current_user");showView("home");authMode("login")});
$("#mobileMenu").addEventListener("click",()=>$("#mainNav").classList.toggle("open"));
$$("[data-close]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.close)));
$$(".modal-backdrop").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModal(m.id)}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")$$(".modal-backdrop").forEach(m=>m.classList.add("hidden"))});
if(currentUser&&!user()){currentUser=null;localStorage.removeItem("mp_current_user")}
showView(currentUser?"home":"home");authMode("login");
})();