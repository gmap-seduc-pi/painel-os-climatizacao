/* Painel de O.S. de Climatização · GMAP | SEDUC-PI
   Lógica do painel. Recebe os dados já filtrados pelo banco (RLS) e o perfil do usuário. */
function iniciarPainel(CTX){
const LOGO = CTX.logo;
const REF = CTX.ref;               // hoje (fuso de Brasília)
const AVENCER = 5;                // dias para "a vencer" (2.23: era 3)
const OPEN = ["Emitida","Stand by"];                 // em aberto (o prazo continua correndo no stand by)
const PRE = ["Aguardando aprovação","Devolvida","Recusada"]; // solicitações ainda sem número: fora dos indicadores
const EMPN = {"CLASSE A":"Classe A","CONCRETIZAR":"Concretizar","R.E. SOLUÇÕES":"R.E. Soluções","NATAL COMPUTER":"Natal Computer"};
const PRIOS = ["Urgente","Alta","Normal"];
const SERV = ["MANUT. PREVENTIVA","MANUT. CORRETIVA","INSTALAÇÃO","DESINSTALAÇÃO"];
const SERVN = {"MANUT. PREVENTIVA":"Preventiva","MANUT. CORRETIVA":"Corretiva","INSTALAÇÃO":"Instalação","DESINSTALAÇÃO":"Desinstalação"};
const dd = s => s ? new Date(s+"T12:00:00") : null;
const ref = dd(REF);
const days = (a,b) => Math.round((a-b)/864e5);
const fmt = s => s ? s.slice(8,10)+"/"+s.slice(5,7)+"/"+s.slice(0,4) : "";
const nf = n => n.toLocaleString("pt-BR");
const pct = (a,b) => b ? (a/b*100).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%" : "n/d";
const esc = s => String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
// Nomes em "Primeira Maiúscula", mantendo siglas e tipologias em maiúsculas (CETI, CEJA, U E, GRE, II...)
const SIGLAS = new Set(("CETI CEJA EJA CEEP CEMTI CEM CAIC CEI CMEI EEF UE GRE GRES UAB UAPI SEDUC SEAD SEDUC-PI INEP PI GMAP GEC UFIN UTD SUPEN CEPI UGP FUNART "+
  "IFPI UESPI UFPI APAE CRAS CAPS UBS SESC SENAI SENAC EMEF EMEI ETI EPT AEE CETE CEFTI CEAJA NTE SUGESP SUPLAN").split(" "));
const MINUSC = new Set(["de","da","do","dos","das","e","di","du","del"]);
const ROMANO = /^(XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
function tcPal(t, i) {
  if (!t || /^[\/(),.'-]+$/.test(t)) return t;
  const U = t.toUpperCase(), base = U.replace(/\./g, "");
  if (SIGLAS.has(base)) return U;
  if (/^([A-ZÀ-Ý]\.){2,}$/.test(U)) return U;                       // R.E.
  if (base.length >= 2 && base.length <= 6 && ROMANO.test(base)) return U;  // II, IV, XII
  const l = t.toLowerCase(); if (i > 0 && MINUSC.has(l)) return l;
  return l.replace(/^(\P{L}*)(\p{L})/u, (m, a, b) => a + b.toUpperCase()).replace(/^(d')(\p{L})/iu, (m, a, b) => "D'" + b.toUpperCase());
}
const tc = s => { const w = String(s ?? "").trim().split(/\s+/); if (!w[0]) return "";
  const ue = /^U\.?$/i.test(w[0]) && /^E\.?$/i.test(w[1] || "");            // "U E" = Unidade Escolar
  return w.map((p, i) => ue && i < 2 ? p.toUpperCase() : p.split(/([\/(),-])/).map(t => tcPal(t, i)).join("")).join(" "); };

let ALL=[], SOLIC=[], byInep={}, osCount={}, EMPS=[];
function preparar(rows){
 const todos = rows.map(r => { const o=Object.assign({},r);
  o.serv = (o.desc||"").split(",").map(s=>s.trim()).filter(Boolean);
  // situação do prazo
  const pz=dd(o.prazo), cr=dd(o.criada), at=dd(o.atend);
  if (o.status==="Cancelada") o.sp="Cancelada";
  else if (o.status==="Atendida") {
    if (!at || !pz) o.sp="Sem data";
    else if (cr && at<cr) o.sp="Atendida antes da O.S.";
    else o.sp = at<=pz ? "Atendida no prazo" : "Atendida fora do prazo";
    o.atraso = at&&pz ? days(at,pz) : null;
  } else {
    if (!pz) o.sp="Sem prazo";
    else { const d=days(pz,ref); o.sp = d<0 ? "Vencida" : d<=AVENCER ? "A vencer" : "No prazo"; o.atraso = -d; }
  }
  return o; });
 ALL = todos.filter(o=>!PRE.includes(o.status));
 SOLIC = todos.filter(o=>PRE.includes(o.status));
 byInep={}; ALL.forEach(o=>{ if(o.inep){ (byInep[o.inep]=byInep[o.inep]||[]).push(o) } });
 osCount={}; ALL.forEach(o=>osCount[o.os]=(osCount[o.os]||0)+1);
 EMPS = [...new Set(ALL.map(o=>o.emp).concat((CTX.empresasCad||[]).map(e=>e.nome)))].sort((a,b)=>ALL.filter(o=>o.emp===b).length-ALL.filter(o=>o.emp===a).length);
 EMPS.forEach(e=>{ if(!EMPN[e]) EMPN[e]=tc(e) });
}
preparar(CTX.rows);
const DENTRO = ["Atendida no prazo","Atendida antes da O.S."];
const SPB = {"Vencida":"b-bad","A vencer":"b-warn","No prazo":"b-info","Atendida no prazo":"b-ok","Atendida fora do prazo":"b-bad","Cancelada":"b-gray","Sem prazo":"b-gray","Sem data":"b-gray","Atendida antes da O.S.":"b-ok"};
const STB = {"Atendida":"b-ok","Emitida":"b-info","Stand by":"b-warn","Cancelada":"b-gray","Aguardando aprovação":"b-warn","Devolvida":"b-bad","Recusada":"b-gray"};
const PRB = {"Urgente":"b-bad","Alta":"b-warn","Normal":"b-gray"};

// ---------- perfis (simulação do login) ----------
const PERFIS = [{id:"gmap",n:"GMAP (gerência)"},{id:"tec",n:"Técnico GMAP"},{id:"dir",n:"Consultivo"}].concat(EMPS.map(e=>({id:"emp:"+e,n:"Empresa: "+EMPN[e]})));
const $ = id => document.getElementById(id);
let perfil=CTX.perfil, view="geral", page=0, sel=new Set();
$("lateBy").onchange=()=>render();
if(perfil.startsWith("emp:") && !EMPN[perfil.slice(4)]) EMPN[perfil.slice(4)]=tc(perfil.slice(4));
const PS=50;
const base = () => perfil.startsWith("emp:") ? ALL.filter(o=>o.emp===perfil.slice(4)) : ALL;

// ---------- filtros ----------
const FD = [
  {k:"emp",n:"Empresa",opts:()=>EMPS.map(e=>[e,EMPN[e]]),hideEmp:true},
  {k:"gre",n:"GRE",opts:()=>uniq("gre").map(g=>[g,g==="SEDE"?"Sede":g.replace(/^0?(\d+)ª - (.*)$/,(m,a,b)=>a+"ª "+tc(b))])},
  {k:"mun",n:"Município",opts:()=>uniq("mun").map(m=>[m,tc(m)])},
  {k:"status",n:"Status",opts:()=>["Emitida","Stand by","Atendida","Cancelada"].map(s=>[s,UI.rotStatus(s)])},
  {k:"prio",n:"Prioridade",opts:()=>PRIOS.map(p=>[p,p])},
  {k:"serv",n:"Tipo de serviço",opts:()=>SERV.map(s=>[s,SERVN[s]])},
  {k:"atend",n:"Em atendimento",opts:()=>[["sim","Marcadas em atendimento"],["vencida","Previsão vencida"],["nao","Em aberto, sem marcação"]]},
  {k:"vista",n:"Ciência da empresa",opts:()=>perfil.startsWith("emp:")?[["nova","Novas (ninguém da empresa abriu)"]]:[["nao","A empresa ainda não abriu"],["sim","A empresa já abriu"]]},
];
// 2.18 (migração 019): ciência da empresa. Vale para as O.S. emitidas a partir de vista_desde.
const VDESDE=()=>{ const v=(CTX.config||{}).vista_desde; return v?String(v).slice(0,10):null; };
const cienciaConta=o=>!!VDESDE()&&!!o.criada&&String(o.criada).slice(0,10)>=VDESDE()&&!PRE.includes(o.status);
const naoAberta=o=>cienciaConta(o)&&!o.vista_empresa_em;
const novaEmp=o=>perfil.startsWith("emp:")&&naoAberta(o)&&OPEN.includes(o.status);
// no celular, rótulos longos dos gráficos viram duas ou três linhas em vez de serem cortados
function quebrarRotulo(t){ t=String(t||""); if(innerWidth>700||t.length<=16) return t; const L=[]; let l="";
  for(const p of t.split(" ")){ if((l+" "+p).trim().length>16&&l){L.push(l);l=p}else l=(l+" "+p).trim(); } if(l)L.push(l); return L.slice(0,3); }
function uniq(k){return [...new Set(base().map(o=>o[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR",{numeric:true}))}
let FV={};
// celular: filtros recolhidos atrás do botão "Filtros (n)"
// filtros recolhidos atrás do botão "Filtros (n)"; os ativos aparecem como etiquetas removíveis ao lado
function rotFiltro(k){ const f=FD.find(x=>x.k===k); if(f){ const o=f.opts().find(([v])=>v===FV[k]); return `${f.n}: ${o?o[1]:FV[k]}`; }
  const d=x=>x?x.split("-").reverse().join("/"):"";
  return {de:`Criadas a partir de ${d(FV.de)}`,ate:`Criadas até ${d(FV.ate)}`,atDe:`Atendidas a partir de ${d(FV.atDe)}`,atAte:`Atendidas até ${d(FV.atAte)}`,
    escola:`Escola: ${FV.escolaNome||FV.escola}`,semComp:"Sem a O.S. assinada"}[k]||k; }
function contarFiltros(){ const ks=Object.keys(FV).filter(k=>FV[k]&&k!=="escolaNome"), n=ks.length;
  $("fTogN").textContent=n?` (${n})`:""; $("fTog").classList.toggle("ativo",n>0);
  $("fChips").innerHTML = n ? ks.map(k=>`<span class="chip">${esc(rotFiltro(k))} <button type="button" data-xf="${k}" title="Remover este filtro" aria-label="Remover filtro ${esc(rotFiltro(k))}">×</button></span>`).join("")+`<button type="button" class="lnk" id="clr2">Limpar filtros</button>`
    : `<span class="mun">Mostrando todas as O.S.${perfil.startsWith("emp:")?" da empresa":""}</span>`;
  $("fChips").querySelectorAll("[data-xf]").forEach(b=>b.onclick=()=>{ delete FV[b.dataset.xf]; if(b.dataset.xf==="escola") delete FV.escolaNome; buildFilters(); page=0; render(); });
  if($("clr2")) $("clr2").onclick=()=>{FV={};buildFilters();page=0;render()}; }
$("fTog").onclick=()=>{ const ab=$("filters").classList.toggle("aberto"); $("fTog").setAttribute("aria-expanded",String(ab)); };
function buildFilters(){
  const isEmp=perfil.startsWith("emp:");
  $("filters").innerHTML = FD.filter(f=>!(f.hideEmp&&isEmp)).map(f=>`<div><label>${f.n}</label><select data-k="${f.k}"><option value="">Todos</option>${f.opts().map(([v,t])=>`<option value="${esc(v)}" ${FV[f.k]===v?"selected":""}>${esc(t)}</option>`).join("")}</select></div>`).join("")
   + `<div><label>Criadas de</label><input type="date" data-k="de" value="${FV.de||""}"></div><div><label>até</label><input type="date" data-k="ate" value="${FV.ate||""}"></div>`
   + `<div><label>Atendidas de</label><input type="date" data-k="atDe" value="${FV.atDe||""}"></div><div><label>até</label><input type="date" data-k="atAte" value="${FV.atAte||""}"></div>`

   + `<div class="fbar">${FV.escola?`<span class="chip">Escola: ${esc(FV.escolaNome||FV.escola)} <button id="xEsc" title="Remover filtro de escola">×</button></span>`:""}${FV.semComp?`<span class="chip">Sem a O.S. assinada <button id="xComp" title="Remover este filtro">×</button></span>`:""}<button class="btn" id="clr">Limpar filtros</button></div>`;
  $("filters").querySelectorAll("select,input").forEach(el=>el.onchange=()=>{FV[el.dataset.k]=el.value;page=0;contarFiltros();render()});
  contarFiltros();
  $("clr").onclick=()=>{FV={};buildFilters();page=0;render()};
  if($("xEsc")) $("xEsc").onclick=()=>{delete FV.escola;delete FV.escolaNome;buildFilters();page=0;render()};
  if($("xComp")) $("xComp").onclick=()=>{delete FV.semComp;buildFilters();page=0;render()};
}
function filtradoSemPeriodo(){ const sv=FV; FV=Object.assign({},FV); delete FV.de; delete FV.ate; try { return filtered(); } finally { FV=sv; } }
function filtered(){
  return base().filter(o=>{
    for(const k of ["emp","gre","mun","status","prio"]) if(FV[k] && o[k]!==FV[k]) return false;
    if(FV.serv && !o.serv.includes(FV.serv)) return false;
    if(FV.atend==="sim" && !UI.emAtend(o)) return false;
    if(FV.atend==="vencida" && !UI.prevVencida(o,REF)) return false;
    if(FV.atend==="nao" && (o.status!=="Emitida" || UI.emAtend(o))) return false;
    if(FV.vista==="nova" && !novaEmp(o)) return false;
    if(FV.vista==="nao" && !(naoAberta(o)&&OPEN.includes(o.status))) return false;
    if(FV.vista==="sim" && !o.vista_empresa_em) return false;
    if(FV.escola && (o.inep||o.escola)!==FV.escola) return false;
    if(FV.de && (!o.criada || o.criada<FV.de)) return false;
    if(FV.ate && (!o.criada || o.criada>FV.ate)) return false;
    if(FV.atDe && (!o.atend || o.atend<FV.atDe)) return false;
    if(FV.atAte && (!o.atend || o.atend>FV.atAte)) return false;
    if(FV.semComp && !(o.comprovante_pendente && o.status==="Atendida")) return false;
    return true;
  });
}
function filterText(){
  const p=[]; FD.forEach(f=>{if(FV[f.k]){const o=f.opts().find(x=>x[0]===FV[f.k]);p.push(f.n+": "+(o?o[1]:FV[f.k]))}});
  if(FV.escola)p.push("Escola: "+(FV.escolaNome||FV.escola));
  if(FV.semComp)p.push("Sem a O.S. assinada");
  if(FV.de)p.push("Criadas de "+fmt(FV.de)); if(FV.ate)p.push("Criadas até "+fmt(FV.ate));
  if(FV.atDe)p.push("Atendidas de "+fmt(FV.atDe)); if(FV.atAte)p.push("Atendidas até "+fmt(FV.atAte));
  const pr=(PERFIS.find(x=>x.id===perfil)||{n:CTX.perfilNome}).n;
  return "Perfil: "+pr+(p.length?" · "+p.join(" · "):" · Sem filtros");
}

// ---------- indicadores ----------
const somaDiasRef=n=>{ const d=new Date(REF+"T12:00:00"); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); };
// quadro "Em atendimento por empresa" (Visão geral); a empresa não vê, porque já tem o cartão com os números dela
function renderEmAt(L){
  const card=$("emAtCard"); if(!card) return;
  const EMP1=perfil.startsWith("emp:"); card.hidden=false;
  card.querySelector("h3").textContent=EMP1?"Suas O.S. em atendimento":"Em atendimento por empresa";
  card.querySelector(".d").textContent=EMP1?"Marque como em atendimento as O.S. que a sua equipe já está atendendo, com a previsão. A GMAP acompanha esses números e vê quais O.S. já estão em andamento.":"O.S. em aberto que a empresa marcou como em atendimento, com a previsão informada. Clique num número para ver as O.S. na Fila.";
  const por={}; L.filter(o=>OPEN.includes(o.status)).forEach(o=>{ const e=o.emp||"—"; const r=por[e]||(por[e]={emp:e,ab:0,ea:0,venc:0,prox:null}); r.ab++;
    if(UI.emAtend(o)){ r.ea++; if(UI.prevVencida(o,REF)) r.venc++; else if(!r.prox||o.em_atend_previsao<r.prox) r.prox=o.em_atend_previsao; } });
  const rows=Object.values(por).sort((a,b)=>b.ea-a.ea||b.ab-a.ab);
  if(!rows.length){ $("emAt").innerHTML='<div class="mun">Nenhuma O.S. em aberto no filtro.</div>'; return; }
  const T=rows.reduce((t,r)=>({ab:t.ab+r.ab,ea:t.ea+r.ea,venc:t.venc+r.venc}),{ab:0,ea:0,venc:0});
  const num=(n,emp,go,cls)=>n?`<button type="button" class="lnk ${cls||""}" data-emp="${esc(emp)}" data-go="${go}">${nf(n)}</button>`:'<span class="mun">0</span>';
  const pc=(a,b)=>b?Math.round(a*100/b)+"%":"—";
  $("emAt").innerHTML=`<div class="tbl${EMP1?" emat1":""}"><table class="emat nocard"><colgroup><col class="c-emp"><col class="c-n"><col class="c-n"><col class="c-pct"><col class="c-n"><col class="c-prox"></colgroup><thead><tr><th>Empresa</th><th class="num">Em aberto</th><th class="num">Em atendimento</th><th class="pct">% das em aberto</th><th class="num">Previsão vencida</th><th class="num">Próxima previsão</th></tr></thead><tbody>${rows.map(r=>`<tr><td data-l="Empresa"><b>${esc(EMPN[r.emp]||r.emp)}</b></td><td class="num" data-l="Em aberto">${nf(r.ab)}</td><td class="num" data-l="Em atendimento">${num(r.ea,r.emp,"sim")}</td><td class="pct" data-l="% das em aberto"><span class="emat-pc"><span class="embar"><i style="width:${r.ab?Math.round(r.ea*100/r.ab):0}%"></i></span><span class="emv">${pc(r.ea,r.ab)}</span></span></td><td class="num" data-l="Previsão vencida">${num(r.venc,r.emp,"vencida","txbad")}</td><td class="num" data-l="Próxima previsão">${r.prox?fmt(r.prox):'<span class="mun">—</span>'}</td></tr>`).join("")}</tbody>
    ${rows.length>1?`<tfoot><tr><th>Total</th><td class="num" data-l="Em aberto">${nf(T.ab)}</td><td class="num" data-l="Em atendimento">${nf(T.ea)}</td><td class="pct" data-l="% das em aberto"><span class="emat-pc"><span class="embar"><i style="width:${T.ab?Math.round(T.ea*100/T.ab):0}%"></i></span><span class="emv">${pc(T.ea,T.ab)}</span></span></td><td class="num" data-l="Previsão vencida">${T.venc?`<b class="txbad">${nf(T.venc)}</b>`:"0"}</td><td class="num vazio"></td></tr></tfoot>`:""}</table></div>`;
  if(EMP1) $("emAt").querySelectorAll("col.c-emp, thead th:first-child, tbody td:first-child, tfoot th:first-child").forEach(e=>e.remove());
  $("emAt").querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{ FV=Object.assign({},FV,{emp:b.dataset.emp,atend:b.dataset.go}); buildFilters(); $("fprazo").value=""; page=0; setView("fila"); });
}
function stats(L){
  const open=L.filter(o=>OPEN.includes(o.status));
  const at=L.filter(o=>DENTRO.includes(o.sp)||o.sp==="Atendida fora do prazo");
  return {total:L.length,open:open.length,venc:open.filter(o=>o.sp==="Vencida").length,av:open.filter(o=>o.sp==="A vencer").length,
    noprz:open.filter(o=>o.sp==="No prazo").length,atend:L.filter(o=>o.status==="Atendida").length,atNo:at.filter(o=>DENTRO.includes(o.sp)).length,atBase:at.length};
}
let ch1,ch2;
Chart.defaults.font.family='Montserrat,"Segoe UI",Arial,sans-serif'; Chart.defaults.color="#5C6670";
function renderGeral(L){
  L=L.filter(o=>!o.revisao);   // O.S. em revisão pela GMAP saem temporariamente das contagens
  EMI.faixaHoje(L);
  const s=stats(L);
  const k=[
    {v:nf(s.open),l:"O.S. em aberto",h:`de ${nf(s.total)} no filtro`,go:{}},
    {v:nf(s.venc),l:"Vencidas",h:pct(s.venc,s.open)+" das em aberto",c:"bad",go:{sp:"Vencida"}},
    {v:nf(s.av),l:`A vencer em até ${AVENCER} dias`,h:"precisam de atenção agora",c:"warn",go:{sp:"A vencer"}},
    {v:nf(s.atend),l:"Atendidas",h:pct(s.atend,s.total)+" do total",go:{status:"Atendida"}},
    {v:pct(s.atNo,s.atBase),l:"Atendidas no prazo",h:`${nf(s.atNo)} de ${nf(s.atBase)} com datas válidas`,c:"ok"},
  ];
  // 2.20: O.S. que as empresas colocaram em andamento (marcação "em atendimento")
  const ea=L.filter(o=>UI.emAtend(o)), eaV=ea.filter(o=>UI.prevVencida(o,REF)), lim3=somaDiasRef(AVENCER);
  const eaP=ea.filter(o=>!UI.prevVencida(o,REF)&&o.em_atend_previsao<=lim3);
  k.splice(3,0,{v:nf(ea.length),l:"Em atendimento",h:ea.length?`${nf(eaV.length)} com previsão vencida · ${nf(eaP.length)} vencem até ${fmt(lim3).slice(0,5)}`:(perfil.startsWith("emp:")?"nenhuma marcada pela sua empresa":"nenhuma marcada pelas empresas"),c:eaV.length?"bad":"",go:{atend:"sim"}});
  renderEmAt(L);
  const canFila = true;
  $("kpis").innerHTML=k.map((x,i)=>`<div class="kpi ${x.c||""} ${x.go&&canFila?"click":""}" data-i="${i}"><div class="v">${x.v}</div><div class="l">${x.l}</div><div class="h">${x.h}</div></div>`).join("");
  $("kpis").querySelectorAll(".kpi.click").forEach(el=>el.onclick=()=>{const g=k[+el.dataset.i].go; if(g.status||g.atend){ if(g.status) FV.status=g.status; if(g.atend) FV.atend=g.atend; buildFilters()} $("fprazo").value=g.sp||""; setView("fila")});

  // gráfico 1: aberto por situação do prazo (por empresa ou por prioridade no perfil empresa)
  const isEmp=perfil.startsWith("emp:");
  const cats = isEmp ? PRIOS : EMPS.filter(e=>L.some(o=>o.emp===e));
  const key = isEmp ? "prio" : "emp";
  $("t1").textContent = "Carteira em aberto por situação do prazo" + (isEmp?" e prioridade":"");
  const sit=[["Vencida","#EF4123"],["A vencer","#FDB913"],["No prazo","#034EA2"]];
  const open=L.filter(o=>OPEN.includes(o.status));
  ch1&&ch1.destroy();
  ch1=new Chart($("c1"),{type:"bar",data:{labels:cats.map(c=>isEmp?c:EMPN[c]),datasets:sit.map(([n,c])=>({label:n,backgroundColor:c,data:cats.map(x=>open.filter(o=>o[key]===x&&o.sp===n).length)}))},
    options:{indexAxis:"y",maintainAspectRatio:false,plugins:{legend:{position:"top",align:"start"}},scales:{x:{stacked:true,grid:{color:"#EEF1F3"}},y:{stacked:true,grid:{display:false}}}}});

  // matriz % no prazo
  const rowsM = isEmp ? [[EMPN[perfil.slice(4)],L]] : cats.map(e=>[EMPN[e],L.filter(o=>o.emp===e)]).concat([["Total",L]]);
  const cell=(LL)=>{const a=LL.filter(o=>DENTRO.includes(o.sp)||o.sp==="Atendida fora do prazo"),n=a.filter(o=>DENTRO.includes(o.sp)).length;
    if(!a.length) return `<td><span class="cell b-gray">n/d</span></td>`; const p=n/a.length; const c=p>=.8?"b-ok":p>=.5?"b-warn":"b-bad";
    return `<td title="${n} de ${a.length}"><span class="cell ${c}">${pct(n,a.length)}</span><div class="mun">${n}/${a.length}</div></td>`};
  $("mx").innerHTML=`<table class="mx"><thead><tr><th></th>${PRIOS.map(p=>`<th style="text-align:center">${p}</th>`).join("")}<th style="text-align:center">Geral</th></tr></thead><tbody>`+
    rowsM.map(([n,LL])=>`<tr><td>${n}</td>${PRIOS.map(p=>cell(LL.filter(o=>o.prio===p))).join("")}${cell(LL)}</tr>`).join("")+`</tbody></table>
    <div class="mun" style="margin-top:8px">Verde: 80% ou mais · Amarelo: 50% a 79% · Vermelho: abaixo de 50%. Passe o mouse para ver as quantidades.</div>`;

  // gráfico 2: mensal
  const mk=s=>s?s.slice(0,7):null; const ms=[...new Set(L.map(o=>mk(o.criada)).concat(L.map(o=>mk(o.atend))).filter(Boolean))].sort();
  const MES=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  // base do backlog: mesmos filtros, menos o período; sem canceladas, em revisão, sem data de criação ou atendidas sem data de atendimento
  const BKL=filtradoSemPeriodo().filter(o=>!o.revisao&&o.criada&&o.status!=="Cancelada"&&!(o.status==="Atendida"&&!o.atend));
  ch2&&ch2.destroy();
  ch2=new Chart($("c2"),{type:"bar",data:{labels:ms.map(m=>MES[+m.slice(5)-1]+"/"+m.slice(2,4)),datasets:[
    {label:"Emitidas",backgroundColor:"#A9C1E3",data:ms.map(m=>L.filter(o=>mk(o.criada)===m&&o.status!=="Cancelada").length)},
    {label:"Atendidas",backgroundColor:"#034EA2",data:ms.map(m=>L.filter(o=>o.status==="Atendida"&&mk(o.atend)===m).length)},
    // 2.26: backlog no fim de cada mês, contando todo o histórico (os demais filtros valem; o de período não corta o saldo anterior)
    {type:"line",label:"Backlog",yAxisID:"y2",borderColor:"#F28C00",backgroundColor:"#F28C00",borderWidth:2.5,pointRadius:3,pointHoverRadius:5,tension:0,order:-1,
      data:ms.map(m=>BKL.filter(o=>mk(o.criada)<=m&&!(o.status==="Atendida"&&mk(o.atend)<=m)).length)}]},
    options:{maintainAspectRatio:false,interaction:{mode:"index",intersect:false},plugins:{legend:{position:"top",align:"start"}},
      scales:{x:{grid:{display:false}},y:{beginAtZero:true,grid:{color:"#EEF1F3"},title:{display:true,text:"No mês"}},
        y2:{position:"right",beginAtZero:true,grid:{display:false},ticks:{color:"#B86A00"},title:{display:true,text:"Backlog",color:"#B86A00"}}}}});

  // maiores atrasos: por O.S. ou agrupado por escola, GRE ou município
  const lateBy=$("lateBy").value, venc=open.filter(o=>o.sp==="Vencida");
  $("lateD").textContent = lateBy==="os" ? "O.S. vencidas com mais dias de atraso" : "Onde há mais O.S. vencidas. Clique para abrir a fila filtrada.";
  if(!venc.length){ $("late").innerHTML=`<div class="empty">Nenhuma O.S. vencida no filtro.</div>`; }
  else if(lateBy==="os"){
    const late=venc.sort((a,b)=>b.atraso-a.atraso).slice(0,6);
    $("late").innerHTML = `<table><thead><tr><th>Nº O.S.</th><th>Escola</th>${isEmp?"":"<th>Empresa</th>"}<th>Prioridade</th><th class="n">Dias de atraso</th></tr></thead><tbody>${
    late.map(o=>`<tr class="r" data-os="${o.id}"><td><b>${esc(o.os)}</b></td><td><div class="esc">${esc(tc(o.escola))}</div><div class="mun">${esc(tc(o.mun||""))}</div></td>${isEmp?"":`<td>${EMPN[o.emp]}</td>`}<td><span class="badge ${PRB[o.prio]||"b-gray"}">${esc(o.prio||"n/d")}</span></td><td class="n"><b style="color:var(--bad)">${nf(o.atraso)}</b></td></tr>`).join("")}</tbody></table>`;
    $("late").querySelectorAll("tr.r").forEach(tr=>tr.onclick=()=>openDet(tr.dataset.os,[...$("late").querySelectorAll("tr.r")].map(x=>x.dataset.os)));
  } else {
    const chave = o => lateBy==="escola" ? (o.inep||o.escola) : lateBy==="gre" ? (o.gre||"Não informada") : (o.mun||"Não informado");
    const G={}; venc.forEach(o=>{ const k=chave(o); (G[k]=G[k]||{k,itens:[],o}).itens.push(o); });
    const rows=Object.values(G).map(g=>({k:g.k,o:g.o,n:g.itens.length,max:Math.max(...g.itens.map(x=>x.atraso)),med:Math.round(g.itens.reduce((a,x)=>a+x.atraso,0)/g.itens.length)}))
      .sort((a,b)=>b.n-a.n||b.max-a.max).slice(0,6);
    const titulo={escola:"Escola",gre:"GRE",mun:"Município"}[lateBy];
    const nome=r=> lateBy==="escola" ? `<div class="esc">${esc(tc(r.o.escola))}</div><div class="mun">${esc(tc(r.o.mun||""))}${r.o.inep?" · INEP "+esc(r.o.inep):""}</div>`
      : lateBy==="gre" ? `<div class="esc">${esc(String(r.k).replace(/^0?(\d+)ª - (.*)$/,(m,a,b)=>a+"ª "+tc(b)))}</div>` : `<div class="esc">${esc(tc(r.k))}</div>`;
    $("late").innerHTML=`<table><thead><tr><th>${titulo}</th><th class="n">O.S. vencidas</th><th class="n">Maior atraso</th><th class="n">Atraso médio</th></tr></thead><tbody>${
      rows.map((r,i)=>`<tr class="r" data-i="${i}"><td>${nome(r)}</td><td class="n"><b>${nf(r.n)}</b></td><td class="n"><b style="color:var(--bad)">${nf(r.max)} d</b></td><td class="n">${nf(r.med)} d</td></tr>`).join("")}</tbody></table>`;
    $("late").querySelectorAll("tr.r").forEach(tr=>tr.onclick=()=>{ const r=rows[+tr.dataset.i];
      if(lateBy==="escola"){ FV.escola=r.o.inep||r.o.escola; FV.escolaNome=tc(r.o.escola); } else if(lateBy==="gre"){ FV.gre=r.k==="Não informada"?"":r.k; } else { FV.mun=r.k==="Não informado"?"":r.k; }
      buildFilters(); $("fprazo").value="Vencida"; setView("fila"); });
  }
}

// ---------- auditoria dos dados (somente GMAP) ----------
const svTxt = o => o.serv.map(s=>SERVN[s]||s).join(", ");
const evAt = a => `${a.os} em ${fmt(a.atend)} (${a.splits??"?"} split${a.splits===1?"":"s"}, ${svTxt(a)}, ${EMPN[a.emp]||a.emp})`;
function backlog(o){
  if(!OPEN.includes(o.status)||!o.inep||!o.criada) return null;
  const at=(byInep[o.inep]||[]).filter(a=>a!==o&&a.status==="Atendida"&&a.atend&&a.atend>=o.criada);
  if(!at.length) return null;
  const cover = o.serv.length && o.serv.every(t=>at.some(a=>a.serv.includes(t)&&(a.splits??0)>=(o.splits??0)));
  // ordem de comparação: a que cobre mais serviços (com splits suficientes) primeiro; no empate, a atendida antes
  const nota=a=>o.serv.filter(t=>a.serv.includes(t)).length*2+((a.splits??0)>=(o.splits??0)?1:0);
  const refs=at.slice().sort((a,b)=>nota(b)-nota(a)||String(a.atend).localeCompare(String(b.atend)));
  return {tipo:cover?"prov":"parc", ev:"Atendida depois na mesma escola: "+at.slice(0,3).map(evAt).join("; ")+(at.length>3?` e mais ${at.length-3}`:""), sig:sigIds(at), refs};
}
// assinatura da evidência: as O.S. que sustentam a ocorrência (se mudarem, a ocorrência verificada volta a contar)
function sigIds(L){ return L.map(a=>+a.id).sort((x,y)=>x-y).join(","); }
// pares de O.S. em aberto na mesma escola com serviço em comum (cada par aparece uma vez)
function paresDup(L){ const vistos=new Set(), out=[];
  L.forEach(o=>{ if(!OPEN.includes(o.status)||!o.inep) return;
    (byInep[o.inep]||[]).forEach(a=>{ if(a===o||!OPEN.includes(a.status)) return; const comum=a.serv.filter(t=>o.serv.includes(t)); if(!comum.length) return;
      const [x,y]=+o.id<+a.id?[o,a]:[a,o], k=x.id+"-"+y.id; if(vistos.has(k)) return; vistos.add(k);
      const dec=[x,y].find(z=>z.distinta&&(z.distinta.os_ids||[]).map(Number).includes(+(z===x?y:x).id));
      out.push({o:x,par:y,ev:`Serviço em comum: ${comum.map(t=>SERVN[t]||t).join(", ")}`+(dec?` · Declarada outra demanda na emissão da ${dec.os}: ${dec.distinta.motivo}${dec.distinta.texto?" ("+dec.distinta.texto+")":""}`:""),dec:!!dec,sig:`${+x.id},${+y.id}|${[...comum].sort().join(",")}`}); }); });
  out.sort((a,b)=>(a.dec?1:0)-(b.dec?1:0));   // os declarados como outra demanda vão para o fim da lista
  return out; }
const CHECKS = [
  {id:"prov",c:"r",t:"Provável backlog artificial",x:"Em aberto, mas a escola teve atendimento posterior que cobre o serviço e a quantidade",
   f:o=>{const b=backlog(o);return b&&b.tipo==="prov"?b:null}},
  {id:"parc",c:"y",t:"Atendimento parcial posterior",x:"Em aberto; a escola foi atendida depois, mas com outro serviço ou menos splits",
   f:o=>{const b=backlog(o);return b&&b.tipo==="parc"?b:null}},
  {id:"dup",c:"y",t:"Possível duplicidade em aberto",x:"Pares de O.S. em aberto na mesma escola com o mesmo tipo de serviço. Clique no par para comparar",pares:true},
  {id:"just",c:"r",t:"Vencida sem justificativa",x:"Em aberto, vencida, sem justificativa da empresa nem problema registrado",
   f:o=>o.sp==="Vencida"&&!o.just&&!o.standby_motivo?`Vencida há ${o.atraso} dias sem justificativa`:null},
  {id:"prevv",c:"r",t:"Previsão de atendimento vencida",x:"Marcadas pela empresa como em atendimento, mas a previsão já passou e a O.S. continua em aberto",
   f:o=>UI.prevVencida(o,REF)?{ev:`Previsão ${fmt(o.em_atend_previsao)}, informada por ${o.em_atend_nome||"a empresa"} (${days(dd(o.em_atend_previsao),ref)} dia(s) atrás)`,sig:o.em_atend_previsao}:null},
  {id:"semat",c:"y",t:"Atendida sem data de atendimento",x:"Status Atendida, mas a data não foi preenchida",
   f:o=>o.status==="Atendida"&&!o.atend?"Data do atendimento em branco":null},
  {id:"inc",c:"y",t:"Cadastro incompleto",x:"Falta data de criação, prazo, prioridade, município ou INEP (canceladas não entram)",
   f:o=>{if(o.status==="Cancelada")return null;const m=[];if(!o.criada)m.push("data de criação");if(!o.prazo)m.push("prazo");if(!o.prio)m.push("prioridade");if(!o.mun)m.push("município");if(!o.inep)m.push("INEP");return m.length?"Sem "+m.join(", "):null}},
  {id:"rep",c:"y",t:"Número de O.S. repetido",x:"O mesmo número em mais de um registro. A O.S. cancelada não entra na lista, mas a ativa com o mesmo número continua aparecendo",
   f:o=>{ if(o.status==="Cancelada"||!(osCount[o.os]>1)) return null; const out=ALL.filter(a=>a.os===o.os&&a!==o);
     return {ev:"Também usado em: "+out.map(a=>`${EMPN[a.emp]||a.emp} (${a.status})`).join(", "), sig:sigIds(out)}; }},
  {id:"ant",c:"g",t:"Atendidas antes da emissão",x:"Chamados urgentes atendidos antes da O.S., que veio depois para regularizar",
   f:o=>o.sp==="Atendida antes da O.S."?`Atendida em ${fmt(o.atend)}, O.S. criada em ${fmt(o.criada)} (${days(dd(o.criada),dd(o.atend))} dias depois)`:null},
];
let audSel="prov", ch3;
// ocorrências verificadas pela gerência ("não se confirma"): saem da contagem enquanto a evidência for a mesma
const VERIF={prov:1,parc:1,dup:1,rep:1};
let audVer=false; const audAbertos=new Set();
const verAtivas=()=>(CTX.auditoria||[]).filter(v=>!v.desfeita_em);
const verDe=(id,e)=>verAtivas().find(v=>v.verificacao===id&&+v.os_id===+e.o.id&&(id==="dup"?+v.par_os_id===+e.par.id:true));
function ocorrencias(L){
  const res={}, verif={};
  CHECKS.forEach(c=>{
    const ents = c.pares ? paresDup(L) : L.map(o=>{const r=c.f(o); return r?Object.assign({o},typeof r==="string"?{ev:r}:r):null}).filter(Boolean);
    res[c.id]=[]; verif[c.id]=[];
    ents.forEach(e=>{ const v=VERIF[c.id]&&verDe(c.id,e); if(v&&v.assinatura===e.sig){ e.v=v; verif[c.id].push(e); } else { if(v) e.voltou=v; res[c.id].push(e); } });
  });
  return {res,verif};
}
function erroVerif(m){ return /function|schema cache|does not exist|não existe/i.test(m||"") ? "A marcação de ocorrências precisa da migração 011 no Supabase." : m; }
function desconsiderar(c,e,L){
  const quem = c.pares ? `as O.S. ${e.o.os} e ${e.par.os}` : `a O.S. ${e.o.os}`;
  EMI.dialogo({ titulo: c.pares ? "Não é duplicidade" : "Tirar da contagem", botao: "Tirar da contagem",
    texto: `${esc(c.t)}: ${esc(quem)}. A ocorrência sai da contagem e fica em "Verificadas", com o seu nome e o motivo. Se a evidência mudar (por exemplo, outro atendimento na escola), ela volta a contar.`,
    campos: [{ id: "motivo", rot: "Por que a ocorrência não se confirma?", tipo: "textarea", obrig: true, min: 10, max: 500, valor: e.voltou ? e.voltou.motivo : "",
      dica: c.pares ? "Ex.: são ambientes diferentes da escola; a segunda O.S. complementa a primeira." : "Ex.: o atendimento posterior foi em outro bloco da escola." }],
    enviar: async v => { const { error } = await CTX.sb.rpc("auditoria_desconsiderar", { p_verificacao: c.id, p_os: +e.o.id, p_par: e.par ? +e.par.id : null, p_assinatura: e.sig, p_motivo: v.motivo });
      if (error) return erroVerif(error.message); await recarregar(); UI.aviso("Ocorrência marcada como verificada.", "ok"); return null; } });
}
async function reconsiderar(e){
  if(!(await UI.confirmar({ titulo: "Voltar a contar?", texto: `A ocorrência volta para a contagem do cartão. A marcação de ${esc(e.v.quem_nome||"")} fica no histórico.`, botao: "Voltar a contar" }))) return;
  const { error } = await CTX.sb.rpc("auditoria_reconsiderar", { p_id: +e.v.id, p_obs: null });
  if (error) return UI.alerta({ titulo: "Não foi possível concluir", itens: erroVerif(error.message) });
  await recarregar(); UI.aviso("A ocorrência voltou a contar.", "ok");
}
// comparação lado a lado: campos diferentes em destaque
const CMP_FORA=new Set(["Escola / entidade","INEP","GRE","Município","Zona","Endereço"]);
// itens que a empresa informou no atendimento (O.S. atendida)
const itensAt=o=>{ if(o.status!=="Atendida") return ""; try{ return MED.resumoItens(o)||""; }catch(e){ return ""; } };
// quanto do pedido está preenchido (usado para sugerir qual O.S. manter numa duplicidade)
const completude=o=>[o.solicitado&&o.solicitado.length, (o.ambientes||[]).length, (o.motivos||[]).length, o.obs, o.resp_nome, o.splits!=null&&o.splits!=="", o.origem].filter(Boolean).length;
// duplicidade: qual manter. 1) a que a empresa marcou em atendimento; 2) a mais completa; 3) a mais antiga
function sugerirManter(x,y){
  const ax=UI.emAtend(x), ay=UI.emAtend(y);
  if(ax!==ay) return {manter:ax?x:y, cancelar:ax?y:x, porque:"a empresa já marcou como em atendimento"};
  const cx=completude(x), cy=completude(y);
  if(cx!==cy) return {manter:cx>cy?x:y, cancelar:cx>cy?y:x, porque:"é a mais completa ("+Math.max(cx,cy)+" de 7 informações do pedido, contra "+Math.min(cx,cy)+")"};
  const vx=String(x.criada||""), vy=String(y.criada||""), velha=vx&&(!vy||vx<=vy)?x:y;
  return {manter:velha, cancelar:velha===x?y:x, porque:"é a mais antiga (o prazo já está correndo)"};
}
function comparar(x,y,modo,e){
  const back=modo==="back";
  const ra=new Map(osRows(x)), rb=new Map(osRows(y));
  const ix=itensAt(x), iy=itensAt(y); if(ix||iy){ ra.set("Itens informados no atendimento",ix); rb.set("Itens informados no atendimento",iy); }
  const labs=[...new Set([...ra.keys(),...rb.keys()])].filter(l=>!CMP_FORA.has(l));
  const linhas=[["Nº O.S.",x.os,y.os]].concat(labs.map(l=>[l,ra.get(l)??"",rb.get(l)??""]));
  const nd=v=>v===""||v==null?'<span class="mun">não informado</span>':esc(String(v));
  const dif=linhas.filter(([l,a,b])=>String(a)!==String(b)).length;
  const abrir=o=>`<button type="button" class="btn" data-abrir="${o.id}">Abrir a O.S. ${esc(o.os)}</button>`;
  let topo="", botoes="";
  if(back){
    const refs=(e&&e.refs)||[y];
    topo=(refs.length>1?`<div class="cmpref" role="group" aria-label="Comparar com"><span class="mun">Atendidas depois nesta escola:</span> ${refs.map(a=>`<button type="button" class="btn mini${a===y?" on":""}" data-ref="${a.id}" aria-pressed="${a===y}">${esc(a.os)} · ${fmt(a.atend)}</button>`).join("")}</div>`:"")
      +(e&&e.tipo==="parc"?`<div class="faixa warn mini"><b>Atendimento parcial:</b> o atendimento posterior não cobre todos os serviços ou splits desta O.S. Confira antes de cancelar.</div>`:"");
    botoes=`${OPEN.includes(x.status)?`<button type="button" class="btn no" data-cancb="${x.id}" data-outra="${y.id}">Cancelar a ${esc(x.os)} (já atendida pela ${esc(y.os)})</button>`:""}${abrir(x)}${abrir(y)}<button type="button" class="btn" data-naodup="1">Não se confirma</button>`;
  } else {
    const s=sugerirManter(x,y);
    topo=`<div class="faixa info mini cmpsug"><b>Sugestão: manter a ${esc(s.manter.os)}</b>, porque ${esc(s.porque)}. Você decide: pode cancelar qualquer uma das duas.</div>`;
    const canc=(o,outra)=>OPEN.includes(o.status)?`<button type="button" class="btn no${o===s.cancelar?" sug":""}" data-canc="${o.id}" data-outra="${outra.id}">Cancelar a ${esc(o.os)} (duplicada)${o===s.cancelar?" · sugerida":""}</button>`:"";
    botoes=`${canc(s.cancelar,s.manter)}${canc(s.manter,s.cancelar)}${abrir(x)}${abrir(y)}<button type="button" class="btn" data-naodup="1">Não é duplicidade</button>`;
  }
  const cab=back?[`Em aberto: O.S. ${x.os}`,`Atendida depois: O.S. ${y.os}`]:[`O.S. ${x.os}`,`O.S. ${y.os}`];
  return `<div class="cmp"><div class="cmpesc"><b>${esc(tc(x.escola||""))}</b> · ${esc(tc(x.mun||""))}${x.inep?" · INEP "+esc(x.inep):""} · <span class="txbad">${dif} ${dif===1?"campo diferente":"campos diferentes"}</span> em destaque</div>${topo}
    <div class="cmpb top">${botoes}</div>
    <div class="cmptw"><table class="cmpt nocard"><thead><tr><th>Campo</th><th>${esc(cab[0])}</th><th>${esc(cab[1])}</th></tr></thead><tbody>${linhas.map(([l,a,b])=>`<tr class="${String(a)===String(b)?"ig":"df"}"><th>${esc(l)}</th><td>${nd(a)}</td><td>${nd(b)}</td></tr>`).join("")}</tbody></table></div>
    <div class="cmpb">${botoes}</div></div>`;
}
// backlog: com qual O.S. atendida comparar (a pessoa pode trocar)
const audRef=new Map();
const refDe=e=>{ const id=audRef.get(+e.o.id); return (e.refs||[]).find(a=>+a.id===id)||(e.refs||[])[0]; };
function renderAud(L){
  const {res,verif}=ocorrencias(L);
  const GRAV={r:0,y:1,g:2};
  $("audg").innerHTML=`<div class="audleg" aria-hidden="true"><span><i class="r"></i>Prioritária</span><span><i class="y"></i>Verificar</span><span><i class="g"></i>Informativa</span></div>`+CHECKS.slice().sort((a,b)=>GRAV[a.c]-GRAV[b.c]).map(c=>`<div class="ac ${c.c} ${audSel===c.id?"on":""}${res[c.id].length?"":" zero"}" data-id="${c.id}" title="${esc(c.x)}" role="button" tabindex="0" aria-pressed="${audSel===c.id}"><div class="v">${nf(res[c.id].length)}${c.pares?' <small class="acu">pares</small>':""}</div><div class="t">${c.t}</div><div class="x">${c.x}</div>${verif[c.id].length?`<div class="acv">${nf(verif[c.id].length)} ${verif[c.id].length===1?"verificada":"verificadas"} fora da contagem</div>`:""}</div>`).join("");
  $("audg").querySelectorAll(".ac").forEach(el=>{ el.onclick=()=>{ if(audSel!==el.dataset.id){ audSel=el.dataset.id; audVer=false; } renderAud(L)}; el.onkeydown=ev=>{ if(ev.key==="Enter"||ev.key===" "){ ev.preventDefault(); el.click(); } }; });
  // canceladas
  // motivo principal, sem o complemento ("Atraso superior a 60 dias: Atendida depois..." conta como "Atraso superior a 60 dias");
  // o texto completo continua no detalhe da O.S.
  const CADM=((CTX.modelo||{}).motivos_cancelamento||[]).map(x=>x.texto).filter(Boolean).sort((a,b)=>b.length-a.length);
  const motivoBase=o=>{const t=String(o.motivo||"").trim(); if(!t) return "Não informado";
    const c=CADM.find(m=>t.toLowerCase()===m.toLowerCase()||t.toLowerCase().startsWith(m.toLowerCase()+":")); if(c) return c;
    const i=t.indexOf(":"); return i>0?t.slice(0,i).trim():t; };
  const can=L.filter(o=>o.status==="Cancelada"), mot={}; can.forEach(o=>{const m=motivoBase(o);mot[m]=(mot[m]||0)+1});
  const me=Object.entries(mot).sort((a,b)=>b[1]-a[1]);
  $("cand").textContent=`${nf(can.length)} de ${nf(L.length)} O.S. (${pct(can.length,L.length)})`+(mot["Não informado"]?` · ${mot["Não informado"]} sem motivo informado`:"");
  ch3&&ch3.destroy();
  ch3=new Chart($("c3"),{type:"bar",data:{labels:me.map(x=>x[0].length>42?x[0].slice(0,40)+"…":x[0]),datasets:[{label:"O.S.",data:me.map(x=>x[1]),backgroundColor:"#034EA2"}]},
    options:{indexAxis:"y",maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{color:"#EEF0F3"},ticks:{precision:0}},y:{grid:{display:false},ticks:{callback(v){return quebrarRotulo(this.getLabelForValue(v))}}}}}});
  const ce=EMPS.map(e=>{const LL=L.filter(o=>o.emp===e),cc=LL.filter(o=>o.status==="Cancelada");const m={};cc.forEach(o=>{const k=motivoBase(o);m[k]=(m[k]||0)+1});const top=Object.entries(m).sort((a,b)=>b[1]-a[1])[0];return [e,LL.length,cc.length,top]}).filter(r=>r[1]);
  $("canemp").innerHTML=`<table><thead><tr><th>Empresa</th><th class="n">Canceladas</th><th class="n">% das emitidas</th><th>Motivo mais frequente</th></tr></thead><tbody>${ce.map(([e,n,c,t])=>`<tr><td>${EMPN[e]}</td><td class="n"><b>${nf(c)}</b></td><td class="n">${pct(c,n)}</td><td>${t?esc(t[0])+` (${t[1]})`:"n/d"}</td></tr>`).join("")}</tbody></table>`;
  // lista
  const c=CHECKS.find(x=>x.id===audSel), ver=VERIF[c.id]&&audVer, base=(ver?verif:res)[audSel];
  const rows=base.slice().sort((a,b)=>(a.o.criada||"").localeCompare(b.o.criada||""));
  const dt=v=>v?new Date(v).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}):"";
  const voltou=e=>e.voltou?`<div class="faixa warn mini">Voltou a contar: a evidência mudou depois da verificação de ${esc(e.voltou.quem_nome||"")} em ${dt(e.voltou.em)} (motivo: ${esc(e.voltou.motivo)}).</div>`:"";
  const marcado=e=>`<div class="vmot"><b>Não se confirma:</b> ${esc(e.v.motivo)}<div class="mun">${esc(e.v.quem_nome||"")} em ${dt(e.v.em)}</div></div>`;
  const acaoB=(e,i)=>VERIF[c.id]?(ver?`<button type="button" class="btn" data-vol="${i}">Voltar a contar</button>`:`<button type="button" class="btn" data-nc="${i}">${c.pares?"Não é duplicidade":"Não se confirma"}</button>`):"";
  const escCel=o=>`<div class="esc">${esc(tc(o.escola))}</div><div class="mun">${esc(tc(o.mun||"Município não informado"))}</div>`;
  const osCel=o=>`<b>${esc(o.os)}</b><div class="mun">${EMPN[o.emp]||esc(o.emp)} · <span class="badge ${STB[o.status]}">${esc(UI.rotStatus(o.status))}</span></div><div class="mun">criada em ${fmt(o.criada)||"n/d"}</div>`;
  const tabela = !rows.length ? `<div class="empty">${ver?"Nenhuma ocorrência verificada neste cartão.":"Nenhuma ocorrência no filtro atual."}</div>`
    : c.pares ? `<table class="audp"><thead><tr><th>O.S.</th><th>Outra O.S.</th><th>Escola</th><th>${ver?"Verificação":"Serviço em comum"}</th>${VERIF[c.id]?"<th></th>":""}</tr></thead><tbody>${rows.map((e,i)=>{ const k=e.o.id+"-"+e.par.id, ab=audAbertos.has(k);
        return `<tr class="r par${ab?" on":""}" data-i="${i}" data-k="${k}" title="Clique para comparar"><td>${osCel(e.o)}</td><td>${osCel(e.par)}</td><td>${escCel(e.o)}</td><td class="ev">${ver?marcado(e):esc(e.ev)}${voltou(e)}<div><button type="button" class="lnk" data-cmp="${i}">${ab?"Fechar a comparação":"Comparar lado a lado"}</button></div></td>${VERIF[c.id]?`<td>${acaoB(e,i)}</td>`:""}</tr>${ab?`<tr class="cmpr"><td colspan="5">${comparar(e.o,e.par)}</td></tr>`:""}`; }).join("")}</tbody></table>`
    : `<table><thead><tr><th>Nº O.S.</th><th>Empresa</th><th>Escola</th><th>Status</th><th>Criada</th><th>${ver?"Verificação":"Evidência"}</th>${VERIF[c.id]?"<th></th>":""}</tr></thead><tbody>${rows.map((e,i)=>{ const bk=!!(e.refs&&e.refs.length), ab=bk&&audAbertos.has("b"+e.o.id); return `<tr class="r${bk?" bk":""}${ab?" on":""}" data-os="${e.o.id}" data-i="${i}"${bk?' title="Clique para comparar com o atendimento posterior"':""}><td><b>${esc(e.o.os)}</b></td><td>${EMPN[e.o.emp]||esc(e.o.emp)}</td><td>${escCel(e.o)}</td><td><span class="badge ${STB[e.o.status]}">${esc(UI.rotStatus(e.o.status))}</span></td><td>${fmt(e.o.criada)||"n/d"}</td><td class="ev">${ver?marcado(e)+`<div class="mun">${esc(e.ev)}</div>`:esc(e.ev)}${voltou(e)}${bk?`<div><button type="button" class="lnk" data-cmpb="${i}">${ab?"Fechar a comparação":"Comparar lado a lado"}</button></div>`:""}</td>${VERIF[c.id]?`<td>${acaoB(e,i)}</td>`:""}</tr>${ab?`<tr class="cmpr"><td colspan="${VERIF[c.id]?7:6}">${comparar(e.o,refDe(e),"back",Object.assign({},e,{refs:e.refs}))}</td></tr>`:""}`; }).join("")}</tbody></table>`;
  $("audlist").innerHTML=`<div style="display:flex;justify-content:space-between;align-items:start;gap:10px;flex-wrap:wrap"><div><h3>${c.t} (${nf(rows.length)}${ver?" verificadas":""})</h3><div class="d">${c.x}${c.pares?"":(audSel==="prov"||audSel==="parc")?". Clique na linha para comparar com o atendimento posterior e cancelar":". Clique na O.S. para ver o detalhe"}.${VERIF[c.id]&&!ver?' Se a ocorrência não se confirmar, use "'+(c.pares?"Não é duplicidade":"Não se confirma")+'": ela sai da contagem e volta se a evidência mudar.':""}</div></div>
    <div class="acoes">${VERIF[c.id]?`<div class="audseg" role="group" aria-label="Ocorrências"><button type="button" class="btn${ver?"":" on"}" id="audAt" aria-pressed="${!ver}">Na contagem (${nf(res[audSel].length)})</button><button type="button" class="btn${ver?" on":""}" id="audVf" aria-pressed="${ver}">Verificadas (${nf(verif[audSel].length)})</button></div>`:""}<button class="btn" id="audx" ${rows.length?"":"disabled"}>Exportar lista (.xlsx)</button></div></div>
   <div class="tbl" style="max-height:${c.pares||audSel==="prov"||audSel==="parc"?"none":"60vh"}">${tabela}</div>`;
  if($("audAt")){ $("audAt").onclick=()=>{audVer=false;renderAud(L)}; $("audVf").onclick=()=>{audVer=true;renderAud(L)}; }
  const lista=$("audlist");
  if(c.pares){
    const alternar=i=>{ const e=rows[+i], k=e.o.id+"-"+e.par.id; audAbertos.has(k)?audAbertos.delete(k):audAbertos.add(k); renderAud(L); };
    lista.querySelectorAll("tr.par").forEach(tr=>tr.onclick=ev=>{ if(ev.target.closest("button")) return; alternar(tr.dataset.i); });
    lista.querySelectorAll("[data-cmp]").forEach(b=>b.onclick=()=>alternar(b.dataset.cmp));
    lista.querySelectorAll("tr.cmpr").forEach(tr=>{ const e=rows[+tr.previousElementSibling.dataset.i];
      tr.querySelectorAll("[data-abrir]").forEach(b=>b.onclick=()=>openDet(b.dataset.abrir,[String(e.o.id),String(e.par.id)]));
      tr.querySelectorAll("[data-canc]").forEach(b=>b.onclick=()=>EMI.cancelarDuplicada(find(b.dataset.canc),find(b.dataset.outra)));
      tr.querySelectorAll("[data-naodup]").forEach(nd=>{ if(ver) nd.remove(); else nd.onclick=()=>desconsiderar(c,e,L); }); });
  } else {
    const alternarB=i=>{ const k="b"+rows[+i].o.id; audAbertos.has(k)?audAbertos.delete(k):audAbertos.add(k); renderAud(L); };
    lista.querySelectorAll("tr.r").forEach(tr=>tr.onclick=ev=>{ if(ev.target.closest("button")) return;
      if(tr.classList.contains("bk")) return alternarB(tr.dataset.i);
      openDet(tr.dataset.os,[...lista.querySelectorAll("tr.r")].map(x=>x.dataset.os)); });
    lista.querySelectorAll("[data-cmpb]").forEach(b=>b.onclick=()=>alternarB(b.dataset.cmpb));
    lista.querySelectorAll("tr.cmpr").forEach(tr=>{ const e=rows[+tr.previousElementSibling.dataset.i], ref=refDe(e);
      tr.querySelectorAll("[data-ref]").forEach(b=>b.onclick=()=>{ audRef.set(+e.o.id,+b.dataset.ref); renderAud(L); });
      tr.querySelectorAll("[data-abrir]").forEach(b=>b.onclick=()=>openDet(b.dataset.abrir,[String(e.o.id),String(ref.id)]));
      tr.querySelectorAll("[data-cancb]").forEach(b=>b.onclick=()=>EMI.cancelarJaAtendida(e.o,ref,e.tipo==="parc"));
      tr.querySelectorAll("[data-naodup]").forEach(nd=>{ if(ver) nd.remove(); else nd.onclick=()=>desconsiderar(c,e,L); }); });
  }
  lista.querySelectorAll("[data-nc]").forEach(b=>b.onclick=()=>desconsiderar(c,rows[+b.dataset.nc],L));
  lista.querySelectorAll("[data-vol]").forEach(b=>b.onclick=()=>reconsiderar(rows[+b.dataset.vol]));
  EMI.audEntidades(L);
  const lin=o=>[o.os,EMPN[o.emp]||o.emp,UI.rotStatus(o.status),o.prio,fmt(o.criada),fmt(o.prazo),fmt(o.atend),o.escola,o.inep,o.mun,svTxt(o),o.splits??""];
  const cab=["Nº O.S.","Empresa","Status","Prioridade","Criada em","Prazo","Atendida em","Escola","INEP","Município","Serviço","Splits"];
  const extra=e=>[e.ev].concat(ver?[e.v.motivo,e.v.quem_nome||"",dt(e.v.em)]:[e.voltou?"Voltou a contar (evidência mudou)":""]);
  const cabX=["Evidência"].concat(ver?["Motivo (não se confirma)","Verificada por","Em"]:["Observação"]);
  const bx=$("audx"); if(bx) bx.onclick=()=>xlsx("Auditoria_"+audSel+(ver?"_verificadas":"")+".xlsx",[["Auditoria",[["Auditoria dos dados · "+c.t+(ver?" (verificadas, fora da contagem)":"")],[filterText()],["Situação em "+fmt(REF)+" · emitido em "+stamp()],[],
    c.pares?cab.map(x=>"O.S. 1 · "+x).concat(cab.map(x=>"O.S. 2 · "+x)).concat(cabX):cab.concat(cabX)].concat(rows.map(e=>c.pares?lin(e.o).concat(lin(e.par)).concat(extra(e)):lin(e.o).concat(extra(e))))]]);
}

// ---------- fila ----------
function filaList(){
  if(soSel) return [...sel].map(find).filter(Boolean).sort(ordUsuario);
  const q=$("q").value.trim().toLowerCase(), sp=$("fprazo").value;
  return filtered().filter(o=>(!sp||o.sp===sp)&&(!REC||recente(o,7*1440))&&(!q||[o.os,o.escola,o.inep,o.sei,o.mun].join(" ").toLowerCase().includes(q))).sort(ordUsuario);
}
// Ordenação escolhida pelo usuário (clique no título da coluna, ou "Ordenar" no celular).
// Sem escolha, vale a ordem padrão: em aberto primeiro, das mais atrasadas para as menos.
let ORD=null;   // {c: coluna, d: 1 crescente | -1 decrescente}
let REC=false;  // botão "Recentes" da fila: só as O.S. movimentadas nos últimos 7 dias, mais recentes primeiro
const PRIO_N={Urgente:0,Alta:1,Normal:2};
const ORD_COL={
  num:{n:"Nº O.S.",f:o=>{const m=String(o.os||"").match(/(\d+)\D+(\d{4})/);return m?(+m[2])*1e6+(+m[1]):null},a:"menor → maior",z:"maior → menor"},
  emp:{n:"Empresa",f:o=>EMPN[o.emp]||o.emp||null,a:"A → Z",z:"Z → A"},
  esc:{n:"Escola",f:o=>o.escola?tc(o.escola):null,a:"A → Z",z:"Z → A"},
  prio:{n:"Prioridade",f:o=>o.prio in PRIO_N?PRIO_N[o.prio]:null,a:"Urgente primeiro",z:"Normal primeiro"},
  cri:{n:"Criada",f:o=>o.criada||null,a:"mais antigas primeiro",z:"mais novas primeiro"},
  prz:{n:"Prazo",f:o=>o.prazo||null,a:"data mais antiga primeiro",z:"data mais recente primeiro"},
  spl:{n:"Splits",f:o=>o.splits??null,a:"menos splits primeiro",z:"mais splits primeiro"},
  srv:{n:"Serviços",f:o=>o.serv&&o.serv.length?svTxt(o):null,a:"A → Z",z:"Z → A"},
  sp:{n:"Situação do prazo",f:o=>o.atraso??null,a:"menos atrasadas primeiro",z:"mais atrasadas primeiro"},
  st:{n:"Status",f:o=>o.status||null,a:"A → Z",z:"Z → A"},
  mov:{n:"Última movimentação",f:o=>o.movimentada_em||null,a:"mais antigas primeiro",z:"mais recentes primeiro"}
};
// "há 5 min", "há 3 h", "ontem às 14:20", "12/11 às 09:05"
function quando(ts){ if(!ts) return ""; const d=new Date(ts), m=Math.round((Date.now()-d)/6e4);
  if(m<1) return "agora"; if(m<60) return `há ${m} min`; if(m<24*60) return `há ${Math.round(m/60)} h`;
  const hm=d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"});
  return (m<48*60?"ontem":d.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",timeZone:"America/Sao_Paulo"}))+" às "+hm; }
const ACAO_TXT=a=>{ a=String(a||""); return a.charAt(0).toUpperCase()+a.slice(1); };
const recente=(o,min)=>o.movimentada_em&&Date.now()-Date.parse(o.movimentada_em)<=min*6e4;
function ordUsuario(a,b){
  if(!ORD && REC) return String(b.movimentada_em||"").localeCompare(String(a.movimentada_em||""));   // filtro de movimentação: mais recentes primeiro
  // 2.22: para a empresa, na ordem padrão as O.S. novas (que ninguém da empresa abriu) vêm primeiro
  if(!ORD){ const na=novaEmp(a), nb=novaEmp(b); if(na!==nb) return na?-1:1; return ordFila(a,b); }
  const f=ORD_COL[ORD.c].f, x=f(a), y=f(b);
  if(x==null||y==null) return x==null&&y==null?ordFila(a,b):x==null?1:-1;   // sem valor vai sempre para o fim
  const r=typeof x==="number"&&typeof y==="number"?x-y:String(x).localeCompare(String(y),"pt-BR",{numeric:true,sensitivity:"base"});
  return r?r*ORD.d:ordFila(a,b);
}
function marcarOrdem(){
  document.querySelectorAll("#tb th[data-ord]").forEach(th=>{ const on=ORD&&ORD.c===th.dataset.ord;
    th.setAttribute("aria-sort",on?(ORD.d>0?"ascending":"descending"):"none");
    th.querySelector(".ordi").textContent=on?(ORD.d>0?"▲":"▼"):"↕"; th.classList.toggle("ordon",!!on); });
  $("ford").value=ORD?ORD.c+":"+ORD.d:"";
}
function ligarOrdem(){
  document.querySelectorAll("#tb th[data-ord]").forEach(th=>{
    const t=th.textContent; th.innerHTML=`<button type="button" class="thord" title="Ordenar por ${esc(t)}">${esc(t)} <span class="ordi" aria-hidden="true">↕</span></button>`;
    th.querySelector("button").onclick=()=>{ const c=th.dataset.ord;
      ORD = !ORD||ORD.c!==c ? {c,d:c==="sp"?-1:1} : ORD.d===(c==="sp"?-1:1) ? {c,d:-ORD.d} : null;   // 1º clique, 2º inverte, 3º volta ao padrão
      page=0; marcarOrdem(); renderFila(); };
  });
  $("ford").innerHTML=`<option value="">Ordem padrão (mais atrasadas)</option>`+Object.entries(ORD_COL).map(([c,o])=>
    `<option value="${c}:1">${o.n}: ${o.a}</option><option value="${c}:-1">${o.n}: ${o.z}</option>`).join("");
  $("ford").onchange=()=>{ const v=$("ford").value; ORD=v?{c:v.split(":")[0],d:+v.split(":")[1]}:null; page=0; marcarOrdem(); renderFila(); };
  marcarOrdem();
}
function ordFila(a,b){const ra=OPEN.includes(a.status)?0:1, rb=OPEN.includes(b.status)?0:1; if(ra!==rb) return ra-rb; return (b.atraso??-1e9)-(a.atraso??-1e9)}
// Seleção: fica guardada independente da pesquisa e dos filtros; a barra mostra quantas há e quantas estão fora da lista atual
let soSel=false;
function renderSelBar(L){
  if(!sel.size && soSel) soSel=false;
  const bar=$("selbar"); bar.hidden=!sel.size; $("v-fila").classList.toggle("comsel",sel.size>0);
  if(!sel.size) return;
  const visiveis=new Set(L.map(o=>String(o.id))), fora=soSel?0:[...sel].filter(k=>!visiveis.has(k)).length;
  $("selN").textContent=`${nf(sel.size)} selecionada${sel.size>1?"s":""}`;
  $("selFora").hidden=!fora; $("selFora").textContent=`${nf(fora)} fora desta lista`;
  $("selVer").textContent=soSel?"Voltar à lista":"Ver só as selecionadas";
  $("q").disabled=soSel; $("fprazo").disabled=soSel;
  $("selAviso").hidden=!soSel;
}
function renderFila(){
  if(!sel.size) soSel=false;
  if(!soSel){ $("q").disabled=false; $("fprazo").disabled=false; }
  const L=filaList(), n=L.length, pages=Math.max(1,Math.ceil(n/PS)); if(page>=pages) page=pages-1;
  const P=L.slice(page*PS,page*PS+PS);
  $("cnt").textContent=`${nf(n)} O.S.`;
  $("bRec").setAttribute("aria-pressed",String(REC)); $("bRec").classList.toggle("on",REC);
  $("bRec").onclick=()=>{ REC=!REC; if(REC) ORD=null; page=0; marcarOrdem(); renderFila(); };
  $("bPrintSel").disabled=!sel.size;
  const id=o=>String(o.id);
  $("tb").tBodies[0].innerHTML = P.length ? P.map(o=>{
    // 2.27: o prazo saiu da tabela; a data continua na dica da situação do prazo e no detalhe da O.S.
    const dz = o.prazo ? ` title="Prazo ${fmt(o.prazo)}"` : "";
    const pz = o.sp==="Vencida" ? `<span class="badge b-bad"${dz}>Vencida há ${nf(o.atraso)} d</span>` : o.sp==="A vencer" ? `<span class="badge b-warn"${dz}>Vence em ${nf(-o.atraso)} d</span>` : `<span class="badge ${SPB[o.sp]}"${dz}>${o.sp}</span>`;
    const spl = o.splits==null ? "n/d" : nf(o.splits), spM = o.splits==null ? "Splits n/d" : `${nf(o.splits)} split${o.splits===1?"":"s"}`, srv = o.serv&&o.serv.length ? svTxt(o) : "n/d";
    const nv=novaEmp(o);
    return `<tr class="r${sel.has(id(o))?" marc":""}${recente(o,30)?" rec":""}${nv?" nova":""}" data-os="${esc(id(o))}"><td class="c-ck"><input type="checkbox" class="ck" aria-label="Selecionar O.S. ${esc(o.os)}" ${sel.has(id(o))?"checked":""}></td><td class="c-num"><b>${esc(o.os)}</b>${nv?' <span class="badge b-nova" title="Ninguém da empresa abriu esta O.S. ainda">Nova</span>':""}</td><td class="c-emp">${EMPN[o.emp]||esc(o.emp)}</td>
    <td class="c-esc"><div class="esc">${esc(tc(o.escola))}</div><div class="mun">${esc(tc(o.mun||"Município não informado"))}</div></td>
    <td class="c-prio"><span class="badge ${PRB[o.prio]||"b-gray"}">${esc(o.prio||"n/d")}</span></td><td class="c-spl">${spl}</td><td class="c-srv"><span class="spl-m">${spM} · </span>${esc(srv)}</td><td class="c-sp">${pz}</td><td class="c-st"><span class="badge ${STB[o.status]}">${esc(UI.rotStatus(o.status))}</span>${o.revisao?`<div><span class="badge b-rev">Em revisão</span></div>`:""}${UI.emAtend(o)?`<div>${UI.seloAtend(o,REF)}</div>`:""}${recente(o,7*1440)?`<div class="movt" title="${esc(ACAO_TXT(o.movimentacao)+(o.movimentada_por?" por "+o.movimentada_por:""))}">${recente(o,30)?'<span class="badge b-novo">Novo</span> ':""}${esc(quando(o.movimentada_em))}</div>`:""}</td></tr>`}).join("")
    : `<tr><td colspan="9" class="empty">Nenhuma O.S. encontrada.</td></tr>`;
  $("tb").tBodies[0].querySelectorAll("tr.r").forEach(tr=>{
    const ck=tr.querySelector(".ck");
    ck.onclick=e=>{e.stopPropagation(); ck.checked?sel.add(tr.dataset.os):sel.delete(tr.dataset.os); renderFila()};
    ck.parentElement.onclick=e=>e.stopPropagation();
    tr.onclick=()=>openDet(tr.dataset.os,filaList().map(id));
  });
  $("all").checked = P.length>0 && P.every(o=>sel.has(id(o)));
  $("all").title=`Marcar as ${P.length} O.S. desta página`;
  $("all").onclick=()=>{P.forEach(o=>$("all").checked?sel.add(id(o)):sel.delete(id(o)));renderFila()};
  $("pinfo").textContent=`Página ${page+1} de ${pages}`; $("prev").disabled=page===0; $("next").disabled=page>=pages-1;
  renderSelBar(L);
}
$("selVer").onclick=()=>{soSel=!soSel; page=0; renderFila()};
$("selFora").onclick=()=>{soSel=true; page=0; renderFila()};
$("selLimpar").onclick=()=>{sel.clear(); soSel=false; renderFila()};
$("prev").onclick=()=>{page--;renderFila()}; $("next").onclick=()=>{page++;renderFila()};
$("q").oninput=()=>{page=0;renderFila()}; $("fprazo").onchange=()=>{page=0;renderFila()};
ligarOrdem();

// ---------- detalhe ----------
const find = k => ALL.find(o=>String(o.id)===String(k)) || SOLIC.find(o=>String(o.id)===String(k));
const ORIG={redmine:"Redmine",sei:"Processo SEI",gerencia:"Determinação da gerência"};
function osRows(o){return [["Empresa",EMPN[o.emp]||o.emp],["Status",UI.rotStatus(o.status)],["Prioridade",o.prio||"n/d"],["Emitida em",fmt(o.criada)],["Prazo",fmt(o.prazo)],...(UI.emAtend(o)?[["Em atendimento",`Previsão ${fmt(o.em_atend_previsao)}${o.prazo&&o.em_atend_previsao>o.prazo?" (depois do prazo)":""} · marcada por ${o.em_atend_nome||"a empresa"} em ${fmt(String(o.em_atend_desde).slice(0,10))}`]]:[]),["Atendida em",fmt(o.atend)||"n/d"],...(cienciaConta(o)?[["Aberta pela empresa",o.vista_empresa_em?`${dh(o.vista_empresa_em)}${o.vista_empresa_nome?", por "+o.vista_empresa_nome:""}`:"Ainda não aberta por ninguém da empresa"]]:[]),
  ["Situação do prazo",PRE.includes(o.status)?"Ainda não emitida":o.sp],["Escola / entidade",o.escola],["INEP",o.inep],["GRE",o.gre],["Município",tc(o.mun||"")],["Zona",o.zona],["Endereço",o.end],
  ["Origem da demanda",o.origem?ORIG[o.origem]+(o.origem_num?" nº "+o.origem_num:""):""],["Processo SEI",o.sei],["Serviço",o.solicitado&&o.solicitado.length?UI.txtSol(o.solicitado):o.serv.map(s=>SERVN[s]||s).join(", ")],
  [o.solicitado&&o.solicitado.length?"Máquinas":"Qtd. de splits",o.splits??""],["Motivo da O.S.",(o.motivos||[]).join("; ")],["Ambientes",UI.txtAmb(o.ambientes)],
  ["Responsável pela entidade",o.resp_nome?o.resp_nome+" · "+(o.resp_contato||""):""],["Descrição / observações",o.obs],
  ...(o.respostas||[]).map(r=>[r.rotulo,Array.isArray(r.valor)?r.valor.join(", "):r.tipo==="data"?fmt(r.valor):r.valor]),["Empresa fora da área sugerida",o.fora_area?("Sim. Justificativa: "+(o.fora_just||"")):""],
  ["Problema informado",o.status==="Stand by"?o.standby_motivo+(o.standby_por?" ("+(o.standby_por==="empresa"?"empresa":"GMAP")+(o.problema_nome?", "+o.problema_nome:"")+")":""):""],
  ["Justificativa da empresa",o.just],["Pendências ou problemas encontrados",o.pend],["O.S. assinada (PDF)",o.pdf||(o.comprovante_pendente&&o.status==="Atendida"?"Falta anexar (atendida pela planilha)":"")],["Motivo do cancelamento",o.motivo],
  ["Lançada na planilha como",o.chave_planilha?(o.numero_planilha||"")+(o.numero_planilha!==o.numero?" (número novo no sistema)":""):""],
  ["Solicitada por",o.solicitado_nome?o.solicitado_nome+" em "+dh(o.solicitado_em):""],["Aprovada por",o.aprovado_nome?o.aprovado_nome+" em "+dh(o.aprovado_em):""],
  ["Atendimento registrado por",o.atendido_nome||""]].filter(r=>r[1]!==""&&r[1]!=null)}
const dh=s=>s?new Date(s).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}):"";
// Navegação no detalhe: a lista de onde a O.S. foi aberta (fila filtrada e ordenada, fiscalização, aprovações...)
let NAV=null, DET_ATUAL=null;
function openDet(k,lista){const o=find(k); if(!o) return; DET_ATUAL=String(o.id); marcarVista(o);
  if(lista) NAV=lista.map(String); else if(!NAV||!NAV.includes(String(o.id))) NAV=null;
  const pos=NAV?NAV.indexOf(String(o.id)):-1, nav=NAV&&NAV.length>1&&pos>=0;
  $("det").innerHTML=`<div class="dhead"><div><div class="mun">Ordem de serviço</div><h2>${esc(o.os)}</h2>
   <span class="badge ${STB[o.status]}">${esc(UI.rotStatus(o.status))}</span> ${PRE.includes(o.status)?"":`<span class="badge ${SPB[o.sp]}">${esc(o.sp)}</span>`} ${UI.seloAtend(o,REF)}</div>
   <div class="dnav">${nav?`<button class="ib" id="dAnt" ${pos>0?"":"disabled"} data-tip="O.S. anterior (seta ←)" aria-label="O.S. anterior">${UI.icone("anterior")}</button>
     <span class="dpos" aria-live="polite">${nf(pos+1)} de ${nf(NAV.length)}</span>
     <button class="ib" id="dProx" ${pos<NAV.length-1?"":"disabled"} data-tip="Próxima O.S. (seta →)" aria-label="Próxima O.S.">${UI.icone("proxima")}</button>`:""}
     <button class="btn" id="xd">Fechar</button></div></div>
   ${EMI.faixaDetalhe(o)}
   <div class="dl">${osRows(o).filter(([a])=>!(a==="Serviço"&&o.solicitado&&o.solicitado.length)).map(([a,b])=>`<div>${a}</div><div>${esc(b)}</div>`).join("")}</div>
   ${o.solicitado&&o.solicitado.length?`<div class="dsol"><h4>Serviços solicitados por potência</h4>${UI.tabelaSol(o.solicitado,"Serviços solicitados")}</div>`:""}
   ${MED.blocoDetalhe(o)}
   <div class="dacoes" id="dAcoes">${EMI.botoesDetalhe(o)}${PRE.includes(o.status)?"":UI.botaoIcone("imprimir","Imprimir esta O.S.").replace('data-acao="imprimir"','id="pd"')}</div>
   <h3 class="hist-t">Histórico</h3><div id="dHist" class="hist"><div class="mun">Carregando…</div></div>`;
  $("drawer").classList.add("on"); $("det").scrollTop=0; $("xd").onclick=closeDet; if($("pd")) $("pd").onclick=()=>printOS([o]);
  if(nav){ $("dAnt").onclick=()=>irDet(-1); $("dProx").onclick=()=>irDet(1); }
  EMI.ligarDetalhe(o); MED.ligarDetalhe(o); EMI.historico(o);
}
function closeDet(){$("drawer").classList.remove("on")}
function irDet(d){ if(!NAV||!$("drawer").classList.contains("on")) return; const atual=NAV.indexOf(DET_ATUAL);
  const n=atual+d; if(atual<0||n<0||n>=NAV.length) return; openDet(NAV[n]); const b=$(d<0?"dAnt":"dProx"); if(b&&!b.disabled) b.focus(); }
// setas do teclado trocam de O.S. quando o detalhe está aberto (fora de campos e de diálogos)
document.addEventListener("keydown",e=>{ if(!["ArrowLeft","ArrowRight"].includes(e.key)||!$("drawer").classList.contains("on")) return;
  if(e.target.closest("input,textarea,select,[contenteditable]")||document.querySelector("#dlg.on,#cfm.on,#alr.on")) return;
  e.preventDefault(); irDet(e.key==="ArrowLeft"?-1:1); });
UI.fundoFecha($("drawer"),closeDet);
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeDet()});

// ---------- impressão ----------
const stamp=()=>new Date().toLocaleString("pt-BR");
const ph=(t)=>`<div class="ph"><div style="display:flex;align-items:center;gap:12px"><img src="${LOGO}" style="height:40px"><div style="border-left:1px solid #ccc;padding-left:12px"><b>GMAP</b><div style="font-size:11px">Gerência de Material e Patrimônio</div></div></div><div style="text-align:right;font-size:11px">${t}<br>Emitido em ${stamp()}</div></div>`;
function doPrint(html){$("print").innerHTML=html; setTimeout(()=>window.print(),50)}
// campos em branco para o atendimento só nas O.S. em aberto; atendida mostra o que foi registrado; cancelada fica só como registro
function blocoAtendimento(o){
  if(o.status==="Cancelada") return `<div class="osat osfim"><div class="osat-t">O.S. cancelada</div><div class="osln">Esta O.S. foi cancelada e serve só como registro. Não deve ser executada.</div></div>`;
  if(o.status==="Atendida"){ let it=""; try{ it=MED.resumoItens(o)||""; }catch(e){}
    return `<div class="osat osfim"><div class="osat-t">Atendimento registrado no sistema</div>
      <div class="osln">Atendida em ${fmt(o.atend)||"data não informada"}.</div>
      ${it?`<div class="osln"><span>Serviços e peças informados:</span>&nbsp;${esc(it)}</div>`:""}</div>`; }
  return `<div class="osat"><div class="osat-t">Atendimento (preenchimento pela empresa)</div>
     <div class="osln"><span>Data do atendimento:</span><i class="osc">____/____/________</i></div>
     <div class="osln"><span>Acompanhado na unidade por:</span><i class="osl"></i><span>Telefone:</span><i class="osl curto"></i></div>
     <div class="osln"><span>Nº de patrimônio dos aparelhos atendidos:</span><i class="osl"></i></div><div class="osln"><i class="osl"></i></div></div>
   <div class="osan"><div class="osat-t">Serviços executados e peças trocadas</div><div class="osan-d">Anote o que foi feito em cada aparelho (serviço, potência em BTU, peças trocadas e observações). Estas anotações servem de base para a confirmação do atendimento no sistema.</div><div class="osan-l">${"<i></i>".repeat(40)}</div></div>`;
}
// 2.23: informações internas que ficam no sistema, mas não vão para o PDF da O.S.
const FORA_PDF=new Set(["Situação do prazo","Aberta pela empresa","Empresa fora da área sugerida"]);
function printOS(list){
  doPrint(list.map(o=>`<div class="pg os${o.status==="Atendida"||o.status==="Cancelada"?" fim":""}">${ph("Ordem de Serviço de Climatização")}<h2>O.S. nº ${esc(o.os)}</h2>${o.revisao?'<div class="foot"><b>Em revisão pela GMAP: confirme os dados antes de executar.</b></div>':""}
   <table>${osRows(o).filter(([a])=>!(o.solicitado&&o.solicitado.length&&a==="Serviço")&&!FORA_PDF.has(a)).map(([a,b])=>`<tr><td class="k">${a}</td><td>${esc(b)}</td></tr>`).join("")}</table>
   ${o.solicitado&&o.solicitado.length?`<div class="osat osgr"><div class="osat-t">Serviços solicitados por potência</div>${UI.tabelaSol(o.solicitado)}</div>`:""}
   ${blocoAtendimento(o)}
   ${o.status==="Cancelada"?"":'<div class="sig"><div>Responsável técnico da empresa</div><div>Responsável pela unidade escolar</div></div>'}
   <div class="foot">Documento gerado pelo Painel de O.S. de Climatização. Situação em ${fmt(REF)}.</div></div>`).join(""));
}
$("bPrintSel").onclick=()=>printOS([...sel].map(find).filter(Boolean));

// ---------- relatórios ----------
function synth(L){
  const canc=LL=>LL.filter(o=>o.status==="Cancelada").length;
  const linha=(nome,LL)=>{const s=stats(LL);return [nome,s.total,s.open,s.atend,canc(LL),s.atBase?+(s.atNo/s.atBase*100).toFixed(1):null]};
  // linha "Não informada" para registros sem o campo, para que as linhas sempre somem o total
  const grp=(key,vals,name)=>vals.map(v=>linha(name(v),L.filter(o=>o[key]===v))).filter(r=>r[1]).concat(L.some(o=>!o[key])?[linha("Não informada",L.filter(o=>!o[key]))]:[]);
  const H=["", "Total", "Em aberto", "Atendidas", "Canceladas", "% atendidas no prazo"];
  const s=stats(L);
  return {H, emp:grp("emp",EMPS,v=>EMPN[v]), prio:grp("prio",PRIOS,v=>v), gre:grp("gre",uniq("gre"),v=>v),
    tot:["Total",s.total,s.open,s.atend,canc(L),s.atBase?+(s.atNo/s.atBase*100).toFixed(1):null]};
}
const NOTA_SINT="Total = Em aberto + Atendidas + Canceladas.";
const ANH=["Nº O.S.","Empresa","Status","Em revisão","Prioridade","Emitida em","Prazo","Atendida em","Situação do prazo","Dias de atraso","Escola / entidade","INEP","GRE","Município","Serviço","Splits","Origem","Nº da origem","Processo SEI","Ambientes e máquinas","Serviços solicitados por potência"];
const anRow=o=>[o.os,EMPN[o.emp]||o.emp,UI.rotStatus(o.status),o.revisao?"Sim":"",o.prio,fmt(o.criada),fmt(o.prazo),fmt(o.atend),o.sp,(o.atraso>0?o.atraso:""),o.escola,o.inep,o.gre,o.mun,o.serv.map(s=>SERVN[s]||s).join(", "),o.splits??"",o.origem?ORIG[o.origem]:"",o.origem_num||"",o.sei,UI.txtAmb(o.ambientes),o.solicitado&&o.solicitado.length?UI.txtSol(o.solicitado):""];
// 2.14: uma linha por O.S., serviço e faixa de BTU (para somar e filtrar no Excel)
const SPH=["Nº O.S.","Empresa","Status","Prioridade","Emitida em","Atendida em","Escola / entidade","INEP","GRE","Município","Serviço","Faixa (BTU)","Quantidade solicitada"];
const spRows=L=>L.filter(o=>o.solicitado&&o.solicitado.length).flatMap(o=>o.solicitado.slice().sort((a,b)=>a.servico.localeCompare(b.servico)||UI.ordFaixa(a.faixa)-UI.ordFaixa(b.faixa))
  .map(s=>[o.os,EMPN[o.emp]||o.emp,UI.rotStatus(o.status),o.prio,fmt(o.criada),fmt(o.atend),o.escola,o.inep,o.gre,o.mun,SERVN[s.servico]||s.servico,s.faixa,s.qtd]));
function xlsx(name,sheets){const wb=XLSX.utils.book_new();sheets.forEach(([n,aoa])=>{const ws=XLSX.utils.aoa_to_sheet(aoa);ws["!cols"]=aoa[Math.min(4,aoa.length-1)].map((_,i)=>({wch:Math.min(48,Math.max(10,...aoa.map(r=>String(r[i]??"").length+2)))}));XLSX.utils.book_append_sheet(wb,ws,n)});XLSX.writeFile(wb,name)}
function exp(x){
  const L=filaList(), head=[["Painel de O.S. de Climatização · GMAP | SEDUC-PI"],[filterText()],["Situação em "+fmt(REF)+" · emitido em "+stamp()],[]];
  if(x==="sx"){const S=synth(L); const blk=(t,rows,first)=>[[t],[first].concat(S.H.slice(1))].concat(rows).concat([[]]);
    xlsx("OS_relatorio_sintetico.xlsx",[["Sintético",head.concat([[NOTA_SINT],[]],blk("Por empresa",S.emp.concat([S.tot]),"Empresa"),blk("Por prioridade",S.prio.concat([S.tot]),"Prioridade"),blk("Por GRE",S.gre.concat([S.tot]),"GRE"))]]);}
  if(x==="ax"){const sp=spRows(L); xlsx("OS_relatorio_analitico.xlsx",[["Analítico",head.concat([ANH],L.map(anRow))],["Serviços por potência",head.concat([["Uma linha por O.S., serviço e faixa de potência. O.S. emitidas antes da grade (versão 2.12) não aparecem aqui."],SPH],sp.length?sp:[["Nenhuma O.S. com a grade de serviços no filtro atual."]])]]);}
  const T=(H,R)=>`<table><thead><tr>${H.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${R.map(r=>`<tr>${r.map((c,i)=>`<td ${i&&typeof c==="number"?'style="text-align:right"':""}>${esc(typeof c==="number"&&i===5?c.toLocaleString("pt-BR")+"%":c??"")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  if(x==="sp"){const S=synth(L); doPrint(`<div class="rp">${ph("Relatório sintético")}<h2>Relatório sintético de O.S.</h2><div class="foot">${esc(filterText())} · Situação em ${fmt(REF)}</div><div class="foot">${NOTA_SINT}</div>
    <h3>Por empresa</h3>${T(["Empresa"].concat(S.H.slice(1)),S.emp.concat([S.tot]))}<h3>Por prioridade</h3>${T(["Prioridade"].concat(S.H.slice(1)),S.prio.concat([S.tot]))}<h3>Por GRE</h3>${T(["GRE"].concat(S.H.slice(1)),S.gre.concat([S.tot]))}</div>`);}
  if(x==="ap"){const H2=["Nº O.S.","Empresa","Status","Prior.","Criada","Prazo","Atendida","Situação do prazo","Escola","Município"];
    doPrint(`<div class="rp">${ph("Relatório analítico")}<h2>Relatório analítico de O.S. (${nf(L.length)})</h2><div class="foot">${esc(filterText())} · Situação em ${fmt(REF)}</div>${T(H2,L.map(o=>[o.os,EMPN[o.emp]||o.emp,o.status,o.prio,fmt(o.criada),fmt(o.prazo),fmt(o.atend),o.sp,tc(o.escola),tc(o.mun||"")]))}</div>`);}
  $("mExp").classList.remove("on");
}
$("bExp").onclick=e=>{e.stopPropagation();$("mExp").classList.toggle("on")};
document.addEventListener("click",()=>$("mExp").classList.remove("on"));
$("mExp").querySelectorAll("button[data-x]").forEach(b=>b.onclick=()=>exp(b.dataset.x));

// ---------- navegação ----------
const VIEWS=["feed","geral","fila","aprov","nova","fisc","med","fat","planilha","aud","emp","modelo","cfg","usr"];
const SEMFILTRO=["feed","usr","aprov","nova","emp","modelo","planilha","fisc","med","fat","cfg"];
const GRUPO_CONF=["fisc","med","planilha","aud","emp","modelo","usr","cfg"];
function setView(v,arg){view=v; document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("on",t.dataset.v===v)); $("tConf").classList.toggle("on",GRUPO_CONF.includes(v)); fecharConf(); VIEWS.forEach(x=>$("v-"+x).hidden=v!==x); $("filters").hidden=$("fTog").hidden=$("fres").hidden=SEMFILTRO.includes(v); page=0; render(arg); window.scrollTo(0,0)}
// trocar de aba pergunta antes se houver formulário preenchido (O.S. ou modelo)
document.querySelectorAll(".tab[data-v]").forEach(t=>t.onclick=async()=>{ const v=t.dataset.v; fecharConf(); if(v===view) return; if(!(await EMI.podeSair(view))) return; if(view==="cfg"&&!(await FIS.podeSairConfig())) return; setView(v); });
// engrenagem: Planilha, Auditoria, Empresas e Modelo num menu; o número soma os avisos dos itens
function fecharConf(){ const m=$("mConf"); if(!m.hidden){ m.hidden=true; $("tConf").setAttribute("aria-expanded","false"); } }
function posicionarConf(){ const m=$("mConf"); if(m.hidden) return; const r=$("tConf").getBoundingClientRect(), w=m.offsetWidth;
  m.style.top=(r.bottom+4)+"px"; m.style.left=Math.max(8,Math.min(r.right-w,innerWidth-w-8))+"px"; }
function abrirConf(){ const m=$("mConf"); m.hidden=false; $("tConf").setAttribute("aria-expanded","true"); posicionarConf();
  const f=m.querySelector(".tab:not([hidden])"); if(f) f.focus({preventScroll:true}); }
$("tConf").onclick=e=>{ e.stopPropagation(); $("mConf").hidden?abrirConf():fecharConf(); };
document.addEventListener("click",e=>{ if(!e.target.closest("#mConf,#tConf")) fecharConf(); });
document.addEventListener("keydown",e=>{ if(e.key==="Escape"&&!$("mConf").hidden){ fecharConf(); $("tConf").focus(); } });
window.addEventListener("resize",posicionarConf); window.addEventListener("scroll",posicionarConf,true);
function atualizarConf(){ ajustarSeps(); const itens=[...$("mConf").querySelectorAll(".tab")].filter(t=>!t.hidden), n=itens.reduce((s,t)=>s+(+((t.querySelector(".cnt")||{}).textContent)||0),0);
  $("tConf").hidden=!itens.length; $("tConf").innerHTML=UI.icone("config")+(n?`<span class="cnt">${n}</span>`:"");
  $("tConf").setAttribute("aria-label","Administração"+(n?` (${n} aviso${n>1?"s":""})`:"")); }
const MQ_CEL=matchMedia("(max-width:700px)");
function posicionarIcones(){ const fim=document.querySelector(".tabs-fim"); if(MQ_CEL.matches) $("bSenha").before(fim); else $("tabs").append(fim); fecharConf(); }
(MQ_CEL.addEventListener?MQ_CEL.addEventListener("change",posicionarIcones):MQ_CEL.addListener(posicionarIcones)); posicionarIcones();
new MutationObserver(atualizarConf).observe($("mConf"),{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["hidden"]});
function render(arg){ if(view==="geral") renderGeral(filtered()); else if(view==="aud") renderAud(filtered()); else if(view==="usr") renderUsuarios(CTX);
  else if(view==="aprov") EMI.renderAprov(); else if(view==="nova") EMI.renderNova(arg); else if(view==="emp") EMI.renderEmpresas(); else if(view==="modelo") EMI.renderModelo(); else if(view==="planilha") EMI.renderPlanilha(); else if(view==="fisc") FIS.render(); else if(view==="med") MED.render(); else if(view==="fat") MED.renderFat(); else if(view==="feed") FEED.render(); else if(view==="cfg") FIS.renderConfig(); else renderFila(); }
// abas por perfil: técnico vê tudo menos Usuários; consultivo (diretoria, fiscais) e empresa só consultam
const GMAP = perfil==="gmap", TEC = perfil==="tec", EQUIPE = GMAP||TEC;
// administradores (2.13): só eles alteram Planilha, Empresas, Modelo da O.S., Configurações e Usuários; a gerência sem a marca só consulta
const ADMIN = GMAP && !!CTX.admin;
// fase planilha: até a virada, as O.S. são emitidas na planilha; Nova O.S. e Aprovações ficam escondidas
const EMISSAO = !(CTX.config && CTX.config.planilha_ativa);
const OBSERVANDO = EMISSAO && !!(CTX.config && CTX.config.observar_planilha);
const CONSULTIVO = perfil==="dir";
// Fiscalização: aba principal para o Consultivo (fiscais, diretoria); para a equipe fica no menu da engrenagem
// Faturamento (2.14): aba principal para a empresa; para a equipe e o consultivo fica no menu da engrenagem
// 2.21: o menu é organizado em grupos: 1) Fiscalização, Medição; 2) Faturamento; 3) Auditoria, Planilha, Empresas, Modelo, Configurações
(()=>{ const m=$("mConf"), t=v=>document.querySelector(`.tab[data-v="${v}"]`), sep=()=>{ const h=document.createElement("div"); h.className="msep"; h.setAttribute("role","separator"); return h; };
  const ordem=[...(CONSULTIVO?[]:["fisc","med"]), "|", ...(perfil.startsWith("emp:")?[]:["fat"]), "|", "aud","planilha","emp","modelo","usr","cfg"];
  ordem.forEach(v=>m.appendChild(v==="|"?sep():t(v))); })();
// separador só aparece entre grupos que têm algum item visível
function ajustarSeps(){ const m=$("mConf"); let antes=false, pend=null;
  [...m.children].forEach(el=>{ if(el.classList.contains("msep")){ if(pend) pend._mostra=false; pend=el; el._mostra=false; return; }
    if(!el.hidden){ if(pend&&antes) pend._mostra=true; antes=true; pend=null; } });
  m.querySelectorAll(".msep").forEach(s=>{ const h=!s._mostra; if(s.hidden!==h) s.hidden=h; }); }
const ABAS = {fisc:EQUIPE||CONSULTIVO, med:EQUIPE||CONSULTIVO, fat:true, cfg:GMAP, aud:GMAP, usr:GMAP, aprov:EQUIPE&&EMISSAO, nova:EQUIPE&&EMISSAO, planilha:GMAP&&OBSERVANDO, emp:EQUIPE, modelo:GMAP};
Object.entries(ABAS).forEach(([v,ok])=>document.querySelector(`.tab[data-v="${v}"]`).hidden=!ok);
ajustarSeps();
document.querySelector('.tab[data-v="usr"]').textContent="Usuários"; atualizarConf();
if(GMAP) contarPendentes(CTX);
// recarrega os dados do banco depois de cada ação e redesenha a tela atual
// tempo real: o app chama isto quando outra pessoa muda algo; o detalhe aberto ganha um aviso em vez de mudar sozinho
CTX.atualizarTela = async (op) => {
  const aberto = $("drawer").classList.contains("on") && DET_ATUAL ? ALL.find(o=>String(o.id)===String(DET_ATUAL)) : null, antes = aberto && aberto.movimentada_em;
  if(op && op.tempoReal) await recarregar(op); else await recarregar();
  if(op && op.tempoReal){ UI.aviso("Atualizado: há novas movimentações.", "info");
    const agora = aberto && ALL.find(o=>String(o.id)===String(aberto.id));
    if(agora && agora.movimentada_em!==antes && $("drawer").classList.contains("on") && String(DET_ATUAL)===String(agora.id) && !$("detMudou")){
      $("det").insertAdjacentHTML("afterbegin",`<div class="faixa info" id="detMudou"><b>Esta O.S. foi alterada${agora.movimentada_por?" por "+esc(agora.movimentada_por):""}.</b> <button type="button" class="btn" id="detRec">Ver a versão atual</button></div>`);
      $("detRec").onclick=()=>openDet(agora.id, NAV);
    } }
};
// telas de gestão não se redesenham sozinhas no tempo real (uma escolha ainda não salva sumiria); só os contadores mudam
const SO_CONTADORES=["usr","cfg","modelo","emp","planilha","nova"];
async function recarregar(op){
  const tr = op && op.tempoReal, parcial = tr && op.ids && op.ids.length && CTX.recarregarParcial;
  if(!tr) CTX.recarregadoEm=Date.now();
  const novo = parcial ? await CTX.recarregarParcial(op.ids) : await CTX.recarregar();
  if(!tr) CTX.recarregadoEm=Date.now();
  // guarda o campo com foco para devolvê-lo depois de redesenhar (a pessoa continua de onde estava)
  const f=document.activeElement, fid=tr&&f&&f.id&&f.matches("input,select,textarea")?f.id:null; let sel=null; try{ sel=fid?[f.selectionStart,f.selectionEnd]:null }catch(e){}
  Object.assign(CTX,novo); preparar(CTX.rows); buildFilters(); EMI.contarAprov(); contarMed(); contarFeed(); contarNovas();
  if(view==="feed") await FEED.render(tr ? "novos" : true);
  else if(!(tr && SO_CONTADORES.includes(view)) && view!=="nova") render();
  const g=fid&&$(fid); if(g&&document.activeElement!==g&&!g.closest("[hidden]")){ try{ g.focus({preventScroll:true}); if(sel&&sel[0]!=null) g.setSelectionRange(sel[0],sel[1]); }catch(e){} } }
// Medição: itens do contrato, saldo e cadastro (gerência, técnicos e fiscais; a empresa declara os itens no atendimento)
const MED = window.iniciarMedicao({CTX, $, esc, fmt, tc, nf, EMPN, todos:()=>ALL, find, openDet:(k,l)=>openDet(k,l), recarregar:()=>recarregar(), xlsx, doPrint, ph,
  GMAP, CONSULTIVO, GESTAO: EQUIPE||CONSULTIVO, EMPRESA: perfil.startsWith("emp:") ? perfil.slice(4) : null, veEmpresa:()=>true, aviso:(m,t)=>UI.aviso(m,t), contarMed:()=>contarMed()});
function contarMed(){ const t=document.querySelector('.tab[data-v="med"]'), n=MED.contarAlertas(); t.innerHTML="Medição"+(n?`<span class="cnt">${n}</span>`:""); t.title=n?MED.resumoAlertas()+"\nAbra a Medição para ver o que fazer.":""; }
contarMed();
// Feed: movimentações das O.S., das mais recentes para as mais antigas (a aba vem antes da Visão geral, mas o login abre a Visão geral)
const FEED = window.iniciarFeed({CTX, $, esc, tc, nf, EMPN, STB, irPrevVencidas:()=>{FV={atend:"vencida"};buildFilters();page=0;setView("fila")}, novas:()=>ALL.filter(novaEmp), irNovas:()=>{FV={vista:"nova"};buildFilters();page=0;setView("fila")}, todos:()=>ALL, view:()=>view, openDet:(k,l)=>openDet(k,l), recarregar:()=>recarregar(), contarFeed:()=>contarFeed(),
  GESTAO: EQUIPE||CONSULTIVO, EMPRESA: perfil.startsWith("emp:") ? perfil.slice(4) : null,
  CONSULTIVO, aConferir:()=>FIS.aConferir(), irConferir:m=>{ FIS.prepararConferir(m); setView("fisc"); }});
// a primeira abertura por alguém da empresa fica registrada (uma vez); a tela já reflete sem esperar
async function marcarVista(o){
  if(!perfil.startsWith("emp:")||!naoAberta(o)||o._vistaPedida) return; o._vistaPedida=true;
  // marca já na tela (o detalhe abre mostrando a ciência); se o banco não registrar, desfaz
  o.vista_empresa_em=new Date().toISOString(); o.vista_empresa_nome=CTX.nome; contarNovas(); if(view==="fila") renderFila();
  let okv=false; try{ const {data,error}=await CTX.sb.rpc("os_marcar_vista",{p_id:+o.id}); if(!error&&data){ o.vista_empresa_em=data; okv=true; } }catch(e){}
  if(!okv){ o.vista_empresa_em=null; o.vista_empresa_nome=null; o._vistaPedida=false; contarNovas(); if(view==="fila") renderFila(); }
  if(view==="feed") FEED.render();
}
function contarNovas(){ const t=document.querySelector('.tab[data-v="fila"]'); if(!t) return; const n=perfil.startsWith("emp:")?ALL.filter(novaEmp).length:0;
  t.innerHTML=`<span class="so-pc">Fila de O.S.</span><span class="so-cel">Fila</span>`+(n?`<span class="cnt" title="O.S. novas: ninguém da empresa abriu ainda">${n>99?"99+":n}</span>`:""); }
function contarFeed(){ const t=document.querySelector('.tab[data-v="feed"]'), n=FEED.contar(); t.innerHTML="Feed"+(n?`<span class="cnt" title="O.S. com movimentação nova desde a sua última visita ao Feed">${n>99?"99+":n}</span>`:""); }
contarFeed(); contarNovas();
// 2.24 (migração 021): notificações (sino), iniciado logo depois da emissão
setTimeout(()=>{ try{ window.SINO=window.iniciarSino({CTX,$,esc,EMI,perfil,EMPN}); }catch(e){ console.warn("sino",e); } },0);
const EMI = window.iniciarEmissao({MED, CTX, $, esc, fmt, tc, nf, pct, days, dd, EMPN, PRIOS, SERV, SERVN, STB, PRB, SPB, OPEN, PRE, ORIG, REF, perfil, GMAP, TEC, EQUIPE, ADMIN,
  todos:()=>ALL, solic:()=>SOLIC, find, openDet, closeDet, setView, recarregar, podeSair:()=>EMI.podeSair(view), xlsx, stamp:()=>new Date().toLocaleString("pt-BR"),
  verFila:(filtro)=>{ FV=Object.assign({},filtro||{}); buildFilters(); $("fprazo").value=""; setView("fila"); }});
const FIS = window.iniciarFiscalizacao({MED, CTX, $, esc, fmt, tc, nf, EMPN, SERV, SERVN, PRIOS, todos:()=>ALL, find, openDet, recarregar, xlsx, doPrint, ph,
  podeConferir: GMAP||CONSULTIVO, CONSULTIVO, aviso:(m,t)=>UI.aviso(m,t)});
EMI.contarAprov();
buildFilters(); render();

}
