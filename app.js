import {
  calculateGoalProgress as progress,
  calculateGoalXp,
  calculateLevel,
  countCompletedGoals,
} from "./app-core.mjs";

const { AvatarRenderer, LPCUniversalRenderer } = window;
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
function toast(message) {
  const element = $("dialog[open] .toast") ?? $("#toast");
  clearTimeout(toastTimer);
  $$(".toast.show").forEach(previous => previous.classList.remove("show"));
  element.textContent = message;
  element.classList.add("show");
  toastTimer = setTimeout(() => element.classList.remove("show"), 2600);
}

const views = ["home", "progress", "group"];
function setMenu(open) {
  $("#mainNav").classList.toggle("open", open);
  $("#mobileMenu").setAttribute("aria-expanded", String(open));
}
function showView(name, { focus = false } = {}) {
  const signedIn = Boolean(currentUser);
  $("#authView").classList.toggle("hidden", signedIn);
  views.forEach(view => $(`#${view}View`).classList.toggle("hidden", !signedIn || view !== name));
  ["#mainNav", "#topStats", "#mobileMenu"].forEach(selector => $(selector).classList.toggle("hidden", !signedIn));
  $$("#mainNav [data-nav]").forEach(button => {
    const active = button.dataset.nav === name;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  setMenu(false);
  if (signedIn) renderAll();
  if (focus) $("#mainContent").focus();
}
function authMode(mode, { focus = false } = {}) {
  $("#loginForm").classList.toggle("hidden", mode !== "login");
  $("#registerForm").classList.toggle("hidden", mode !== "register");
  $$(".auth-tab").forEach(button => {
    const selected = button.dataset.auth === mode;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  if (focus) $(`#${mode}Form input[name=username]`).focus();
}
function xpTotal() { return calculateGoalXp(goals()); }
function level() { return calculateLevel(xpTotal()); }
function completed() { return countCompletedGoals(goals()); }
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
$("#welcomeName").textContent=currentUser.toUpperCase();$("#homeLevel").textContent="NÍVEL "+level();$("#homeDone").textContent=done;$("#homeTotal").textContent=total;$("#homePercent").textContent=pct+"%";$("#homeXp").textContent=xp+" XP";$("#homeBar").style.width=pct+"%";$("#daysLeft").textContent=Math.max(0,Math.ceil((new Date("2028-01-01T00:00:00")-new Date())/86400000));
renderCurrentCharacter();
$("#classGrid").innerHTML=CATEGORIES.map(c=>{const list=gs.filter(g=>g.category===c.id),finished=list.filter(g=>g.done).length,p=list.length?Math.round(list.reduce((s,g)=>s+progress(g),0)/list.length):0;return `<button class="class-card" data-category="${c.id}"><span class="class-icon">${c.icon}</span><span><h3>${c.name}</h3><span class="class-meta"><span>${finished}/${list.length||3} concluídas</span><b>${p}%</b></span></span><span class="mini-track"><i style="width:${p}%"></i></span></button>`}).join("");

}
function renderProgress(){const gs=goals(),xp=xpTotal(),lvl=level(),within=xp%100,done=completed(),pct=gs.length?Math.round(gs.reduce((s,g)=>s+progress(g),0)/gs.length):0;
$("#profileName").textContent=currentUser;$("#profileLevel").textContent="NÍVEL "+lvl;$("#profileXp").textContent=xp;$("#xpBar").style.width=within+"%";$("#xpLabel").textContent=`${within} / 100 XP para o próximo nível`;$("#progressSummary").innerHTML=`<div class="summary-tile"><b>${gs.length}</b><small>MISSÕES CRIADAS</small></div><div class="summary-tile"><b>${done}</b><small>CONCLUÍDAS</small></div><div class="summary-tile"><b>${pct}%</b><small>PROGRESSO MÉDIO</small></div>`;
const filter=$("#goalFilter");const old=filter.value;filter.innerHTML='<option value="all">Todas as classes</option>'+CATEGORIES.map(c=>`<option value="${c.id}">${c.name}</option>`).join("");filter.value=old||"all";renderGoals()}
function formatValue(v,unit){return `${Number(v)||0}${unit?` ${esc(unit)}`:""}`}
function renderGoals(){const category=$("#goalFilter").value,status=$("#statusFilter").value;let list=goals().filter(g=>(category==="all"||g.category===category)&&(status==="all"||(status==="done"?g.done:!g.done)));list.sort((a,b)=>Number(a.done)-Number(b.done));
$("#goalList").innerHTML=list.length?list.map(g=>{const c=cat(g.category),p=progress(g),type=GOAL_TYPES.find(t=>t[0]===g.type)?.[1]||"Missão";let detail=g.type==="binary"||g.type==="milestone"?(g.done?"Missão concluída": "Aguardando conclusão"): `${formatValue(g.current,g.unit)} / ${formatValue(g.target,g.unit)}`;
if(g.type==="pace")detail=`Ritmo atual: ${formatValue(g.current,g.unit)} · alvo: ${formatValue(g.target,g.unit)}`;
return `<article class="goal-item"><div><div class="goal-top"><span>${c.icon}</span><span class="tag">${c.name}</span><span class="tag">${type}</span><h3>${esc(g.title)}</h3></div><p class="goal-desc">${esc(g.notes||"Sem observações")}${g.deadline?` · Prazo: ${new Date(g.deadline+"T12:00:00").toLocaleDateString("pt-BR")}`:""}</p><div class="goal-progress-line"><span>${detail}</span><b>${p}%</b></div><div class="progress-track"><i style="width:${p}%"></i></div></div><div class="goal-actions">${g.done?'<span class="status-done">✓ CONCLUÍDA</span>':`<button class="small-button" data-update="${esc(g.id)}">ATUALIZAR</button>`}<button class="small-button" data-edit="${esc(g.id)}">EDITAR</button><button class="small-button danger" aria-label="Excluir missão: ${esc(g.title)}" data-delete="${esc(g.id)}">✕</button></div></article>`}).join(""):`<div class="empty-state"><strong>NENHUMA MISSÃO POR AQUI</strong>Crie uma meta para começar a preencher seu mapa de evolução.<br><br><button class="button primary" id="emptyAdd">＋ CRIAR PRIMEIRA MISSÃO</button></div>`;

}
function renderGroup(){const players=db.users.map(u=>({profile:u,name:u.username,goals:u.goals||[],xp:calculateGoalXp(u.goals||[])})).sort((a,b)=>b.xp-a.xp);
$("#groupList").innerHTML=players.map(p=>{const lvl=calculateLevel(p.xp);return `<article class="pixel-panel group-player"><div class="pixel-avatar avatar-rank-${lvl>=10?"legendary":lvl>=5?"veteran":lvl>=3?"explorer":"starter"}">${renderCharacterMarkup(p.profile,lvl,true)}</div><div><b>${esc(p.name)} ${p.name===currentUser?"(você)":""}</b><small>${countCompletedGoals(p.goals)} missões concluídas</small></div><strong>${p.xp} XP</strong></article>`}).join("")||'<div class="empty-state">Nenhum jogador cadastrado.</div>';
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
 lpcCatalogMount ??= LPCUniversalRenderer.mount(
  controls,bodyType,selections,progression,({bodyType:nextBodyType,selections:nextSelections})=>{
   form.elements.lpcBodyType.value=nextBodyType;
   form.elements.lpcSelections.value=JSON.stringify(nextSelections);
   form.elements.presentation.value=nextBodyType==="female"?"feminine":"masculine";
   renderCharacterPreview();
  },
  preview=>renderCharacterPreview(preview)
 ).catch(error => {
  lpcCatalogMount = null;
  throw error;
 });
 const editor = await lpcCatalogMount;
 editor.setState(bodyType, selections, progression);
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
let characterModalOpening = false;
async function openCharacterModal(){
 const openingUser = user();
 if (!openingUser || characterModalOpening) return;
 characterModalOpening = true;
 try{
  await populateCharacterOptions();
  if (user() !== openingUser || $("dialog[open]")) return;
  openModal("characterModal");
  renderCharacterPreview();
 }catch(error){
  console.error(error);
  $("#lpcCatalogStatus").textContent=`Não foi possível carregar o catálogo LPC local: ${error.message}`;
  toast("Não foi possível carregar os componentes LPC locais.");
 } finally {
  characterModalOpening = false;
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
if(type==="habit"){out=field("target","Meta de consistência (dias)","Ex.: 200",target||200)+field("current","Dias cumpridos","Ex.: 0",current||0)+`<label>Frequência<select name="unit"><option value="dias no ano" ${unit === "dias no ano" ? "selected" : ""}>Diariamente</option><option value="dias por semana" ${unit === "dias por semana" ? "selected" : ""}>Semanalmente</option><option value="dias por mês" ${unit === "dias por mês" ? "selected" : ""}>Mensalmente</option></select></label><label>Direção<select name="direction"><option value="higher">Acumular consistência</option></select></label><p class="field-help">${TYPE_HINTS[type]}</p>`}
if(type==="binary"){out=`<label class="wide">Critério de conclusão<input name="milestone" placeholder="O que precisa acontecer para marcar como concluída?" value="${esc(existing.milestone||"")}"></label><p class="field-help">${TYPE_HINTS[type]}</p>`}
$("#dynamicFields").innerHTML=out;
}
function openGoalModal(id=null){const form=$("#goalForm");form.reset();populateGoalTypes();form.elements.id.value="";$("#modalTitle").textContent=id?"EDITAR MISSÃO":"NOVA MISSÃO";
if(id){const g=goals().find(x=>x.id===id);if(!g)return;Object.entries(g).forEach(([k,v])=>{if(form.elements[k])form.elements[k].value=v??""});$("#goalType").value=g.type;renderDynamicFields(g);$("#goalCategory").value=g.category}
openModal("goalModal");}
function openModal(id) {
  const dialog = document.getElementById(id);
  const notice = dialog.querySelector(".toast");
  notice.textContent = "";
  notice.classList.remove("show");
  dialog.showModal();
}
function closeModal(id) { document.getElementById(id).close(); }
function openUpdate(id){const g=goals().find(x=>x.id===id);if(!g)return;const f=$("#updateForm");f.reset();f.elements.id.value=id;$("#updateTitle").textContent=g.title;let html="";
if(g.type==="binary"||g.type==="milestone")html=`<label class="check-row"><input name="markDone" type="checkbox" ${g.done?"checked":""}> Marcar esta missão como concluída</label>`;
else html=field("current","Novo valor atual", "Informe o progresso",g.current??0);
$("#updateFields").innerHTML=html;openModal("updateModal")}
function deleteGoal(id){if(!confirm("Excluir esta missão? Esta ação não pode ser desfeita."))return;const u=user();u.goals=u.goals.filter(g=>g.id!==id);saveDB();renderAll();toast("Missão removida.")}
function readForm(form){return Object.fromEntries(new FormData(form).entries())}
$("#loginForm").addEventListener("submit",e=>{e.preventDefault();const d=readForm(e.currentTarget),u=db.users.find(x=>x.username.toLowerCase()===d.username.trim().toLowerCase());if(!u||u.password!==d.password){toast("Jogador ou senha não encontrados.");return}currentUser=u.username;localStorage.setItem("mp_current_user",currentUser);showView("home")});
$("#registerForm").addEventListener("submit",e=>{e.preventDefault();const d=readForm(e.currentTarget),name=d.username.trim();if(name.length<2){toast("Informe um nome de jogador com pelo menos 2 caracteres.");e.currentTarget.elements.username.focus();return}if(d.password!==d.confirm){toast("As senhas não conferem.");e.currentTarget.elements.confirm.focus();return}if(db.users.some(u=>u.username.toLowerCase()===name.toLowerCase())){toast("Esse nome de jogador já existe.");return}db.users.push({username:name,password:d.password,goals:[],character:{...DEFAULT_CHARACTER}});saveDB();currentUser=name;localStorage.setItem("mp_current_user",name);showView("home");toast("Personagem criado. Boa jornada!")});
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
$("#goalForm").addEventListener("submit",e=>{e.preventDefault();const d=readForm(e.currentTarget),u=user();if(!u)return;if(!d.title.trim()){toast("Informe um nome para a missão.");e.currentTarget.elements.title.focus();return}const old=d.id?u.goals.find(g=>g.id===d.id):null;const g={...(old||{}),id:old?old.id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)),title:d.title.trim(),category:d.category,type:d.type,target:d.target===""?0:Number(d.target),current:d.current===""?0:Number(d.current),unit:d.unit||"",direction:d.direction||"higher",start:d.start===""?0:Number(d.start),deadline:d.deadline||"",priority:d.priority||"normal",notes:d.notes||"",milestone:d.milestone||"",period:d.period||"",done:old?.done||false,createdAt:old?.createdAt||new Date().toISOString()};
if(["binary","milestone"].includes(g.type)&&!old)g.current=0;
if(old){Object.assign(old,g)}else u.goals.push(g);
saveDB();closeModal("goalModal");renderAll();toast(old?"Missão atualizada!":"Nova missão adicionada!");});
$("#updateForm").addEventListener("submit",e=>{e.preventDefault();const d=readForm(e.currentTarget),g=goals().find(x=>x.id===d.id);if(!g)return;if(g.type==="binary"||g.type==="milestone"){g.done=$("#updateFields input[name=markDone]").checked}else{g.current=Number(d.current)||0;if(g.type==="count"&&g.current>=g.target)g.done=true;if(g.type==="numeric"||g.type==="duration"||g.type==="money"||g.type==="frequency"||g.type==="habit"||g.type==="pace"){if(progress(g)>=100)g.done=true}}
g.lastComment=d.comment||"";g.updatedAt=new Date().toISOString();saveDB();closeModal("updateModal");const rewards=renderAll();const rewardNote=rewards.length?` · recompensas: ${rewards.map(rewardLabel).join(", ")}`:"";toast(`${g.done?"Missão concluída! + XP":"Progresso registrado!"}${rewardNote}`)});
$$("[data-auth]").forEach(button => button.addEventListener("click", () => authMode(button.dataset.auth, { focus: true })));
$$("[data-nav]").forEach(button => button.addEventListener("click", event => {
  event.preventDefault();
  showView(button.dataset.nav, { focus: true });
}));
$("#addGoalTop").addEventListener("click",()=>openGoalModal());$("#addGoalProgress").addEventListener("click",()=>openGoalModal());
$("#editCharacterBtn").addEventListener("click",openCharacterModal);$("#editCharacterProfile").addEventListener("click",openCharacterModal);
$("#goalFilter").addEventListener("change",renderGoals);$("#statusFilter").addEventListener("change",renderGoals);
$("#classGrid").addEventListener("click", event => {
  const button = event.target.closest("button[data-category]");
  if (!button) return;
  showView("progress", { focus: true });
  $("#goalFilter").value = button.dataset.category;
  renderGoals();
});
$("#goalList").addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.id === "emptyAdd") openGoalModal();
  else if (button.dataset.update !== undefined) openUpdate(button.dataset.update);
  else if (button.dataset.edit !== undefined) openGoalModal(button.dataset.edit);
  else if (button.dataset.delete !== undefined) deleteGoal(button.dataset.delete);
});
$("#logoutBtn").addEventListener("click", () => {
  currentUser = null;
  localStorage.removeItem("mp_current_user");
  showView("home");
  authMode("login", { focus: true });
});
$("#mobileMenu").addEventListener("click", () => setMenu(!$("#mainNav").classList.contains("open")));
$$("[data-close]").forEach(button => button.addEventListener("click", () => closeModal(button.dataset.close)));
$$(".modal-backdrop").forEach(dialog => {
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => {
    if (document.activeElement === document.body && !$("dialog[open]")) $("#mainContent").focus();
  });
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("dialog[open]") && $("#mainNav").classList.contains("open")) {
    setMenu(false);
    $("#mobileMenu").focus();
  }
});
if(currentUser&&!user()){currentUser=null;localStorage.removeItem("mp_current_user")}
showView("home");
authMode("login");