/* Notificações (sino), 2.24 (migração 021).
   Todos recebem; a gerência (perfil GMAP) envia, acompanha quem leu e encerra.
   Mensagens "importantes" abrem uma janela ao entrar, fechada com "Li". */
window.iniciarSino = function (P) {
  const { CTX, $, esc, EMI } = P;
  const GER = P.perfil === "gmap";
  const PERFIS = { todos: "Todos", gmap: "Gerência (GMAP)", tecnico: "Técnicos GMAP", consultivo: "Consultivo", empresa: "Empresas" };
  const btn = $("tSino"), pnl = $("pSino");
  if (!btn || !pnl) return {};
  let MEUS = [], ENV = null, aba = "rec", disponivel = true, mostrouImp = new Set();
  const quando = t => { if (!t) return ""; const d = new Date(t);
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" }) + ", " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }); };
  const dataBR = d => d ? String(d).slice(8, 10) + "/" + String(d).slice(5, 7) + "/" + String(d).slice(0, 4) : "";
  const naoLidas = () => MEUS.filter(m => !m.lido_em);

  function contador() {
    const n = naoLidas().length;
    btn.hidden = !disponivel;
    btn.innerHTML = UI.icone("sino") + (n ? `<span class="cnt">${n > 99 ? "99+" : n}</span>` : "");
    btn.setAttribute("aria-label", "Notificações" + (n ? ` (${n} não lida${n > 1 ? "s" : ""})` : ""));
  }
  async function carregar() {
    try {
      const { data, error } = await CTX.sb.rpc("avisos_meus");
      if (error) { if (/avisos_meus|function|schema cache/i.test(error.message || "")) disponivel = false; return contador(); }
      MEUS = (data || []).map(m => Object.assign({}, m, { id: +m.id })); disponivel = true; contador();
      if (!pnl.hidden) render();
      importantes();
    } catch (e) {}
  }
  async function ler(ids) {
    for (const id of ids) { try { await CTX.sb.rpc("aviso_ler", { p_id: id }); } catch (e) {} const m = MEUS.find(x => x.id === id); if (m && !m.lido_em) m.lido_em = new Date().toISOString(); }
    contador();
  }

  // janela das importantes ainda não lidas, uma de cada vez
  function importantes() {
    if (document.querySelector("#dlg.on, #cfm.on, #alr.on")) return;
    const m = MEUS.find(x => x.importante && !x.lido_em && !mostrouImp.has(x.id));
    if (!m) return;
    mostrouImp.add(m.id);
    EMI.dialogo({ titulo: m.titulo, botao: "Li",
      texto: `<div class="avimp">${esc(m.texto).replace(/\n/g, "<br>")}</div><div class="mun" style="margin-top:8px">Enviada por ${esc(m.autor_nome)} em ${quando(m.criado_em)}. Fica também no sino de notificações.</div>`,
      enviar: async () => { await ler([m.id]); setTimeout(importantes, 300); return null; } });
  }

  function itemRec(m) {
    return `<li class="avi${m.lido_em ? "" : " nl"}" data-id="${m.id}">
      <div class="avt">${m.lido_em ? "" : '<span class="avdot" aria-label="não lida"></span>'}<b>${esc(m.titulo)}</b>${m.importante ? '<span class="badge b-warn">Importante</span>' : ""}</div>
      <div class="avx">${esc(m.texto).replace(/\n/g, "<br>")}</div>
      <div class="avm">${esc(m.autor_nome)} · ${quando(m.criado_em)}${m.expira_em ? ` · até ${dataBR(m.expira_em)}` : ""}</div></li>`;
  }
  const alvoTxt = e => e.alvo_tipo === "todos" ? "Todos" : e.alvo_tipo === "perfil" ? PERFIS[e.alvo_perfil] || e.alvo_perfil : e.alvo_tipo === "empresa" ? "Usuários da " + (P.EMPN[e.alvo_nome] || e.alvo_nome) : (e.alvo_nome || "Usuário");
  function itemEnv(e) {
    const sit = e.encerrado_em ? '<span class="badge b-gray">Encerrada</span>' : !e.ativo ? '<span class="badge b-gray">Expirada</span>' : "";
    return `<li class="avi env" data-id="${e.id}">
      <div class="avt"><b>${esc(e.titulo)}</b>${e.importante ? '<span class="badge b-warn">Importante</span>' : ""}${sit}</div>
      <div class="avm">Para: <b>${esc(alvoTxt(e))}</b> · ${esc(e.autor_nome)} · ${quando(e.criado_em)}${e.expira_em ? ` · até ${dataBR(e.expira_em)}` : ""}</div>
      <div class="avb"><button type="button" class="lnk" data-lei="${e.id}">Lida por ${e.lidos} de ${e.destinatarios}</button>
        <span class="avbar"><i style="width:${e.destinatarios ? Math.round(e.lidos * 100 / e.destinatarios) : 0}%"></i></span>
        ${e.ativo && !e.encerrado_em ? `<button type="button" class="btn mini" data-enc="${e.id}">Encerrar</button>` : ""}</div></li>`;
  }
  async function carregarEnv() {
    const { data, error } = await CTX.sb.rpc("avisos_enviados");
    ENV = error ? [] : (data || []).map(e => Object.assign({}, e, { id: +e.id, lidos: +e.lidos, destinatarios: +e.destinatarios })); if (error) UI.alerta({ titulo: "Não foi possível carregar", itens: error.message });
  }
  async function render() {
    const nl = naoLidas().length;
    let corpo;
    if (aba === "env") {
      if (!ENV) { corpo = '<div class="mun avv">Carregando…</div>'; carregarEnv().then(() => { if (aba === "env" && !pnl.hidden) render(); }); }
      else corpo = ENV.length ? `<ul class="avl">${ENV.map(itemEnv).join("")}</ul>` : '<div class="mun avv">Nenhuma notificação enviada ainda.</div>';
    } else corpo = MEUS.length ? `<ul class="avl">${MEUS.map(itemRec).join("")}</ul>` : '<div class="mun avv">Nenhuma notificação por aqui.</div>';
    pnl.innerHTML = `<div class="avh"><b>Notificações</b>${GER ? '<button type="button" class="btn pri mini" id="avNova">Nova notificação</button>' : ""}</div>
      ${GER ? `<div class="avtabs" role="tablist"><button type="button" role="tab" class="${aba === "rec" ? "on" : ""}" data-aba="rec" aria-selected="${aba === "rec"}">Recebidas${nl ? ` (${nl})` : ""}</button><button type="button" role="tab" class="${aba === "env" ? "on" : ""}" data-aba="env" aria-selected="${aba === "env"}">Enviadas</button></div>` : ""}
      <div class="avc">${corpo}</div>
      ${aba === "rec" && nl ? '<div class="avf"><button type="button" class="lnk" id="avTodas">Marcar todas como lidas</button></div>' : ""}`;
    pnl.querySelectorAll("[data-aba]").forEach(b => b.onclick = e => { e.stopPropagation(); aba = b.dataset.aba; if (aba === "env") ENV = null; render(); });
    pnl.querySelectorAll("li.avi.nl").forEach(li => li.onclick = () => { ler([+li.dataset.id]); li.classList.remove("nl"); const d = li.querySelector(".avdot"); if (d) d.remove(); render(); });
    if ($("avTodas")) $("avTodas").onclick = e => { e.stopPropagation(); ler(naoLidas().map(m => m.id)).then(render); };
    if ($("avNova")) $("avNova").onclick = e => { e.stopPropagation(); fechar(); nova(); };
    pnl.querySelectorAll("[data-lei]").forEach(b => b.onclick = e => { e.stopPropagation(); leituras(+b.dataset.lei); });
    pnl.querySelectorAll("[data-enc]").forEach(b => b.onclick = async e => { e.stopPropagation();
      const av = (ENV || []).find(x => x.id === +b.dataset.enc);
      fechar();   // a confirmação não pode ficar por baixo do painel
      if (!(await UI.confirmar({ titulo: "Encerrar a notificação?", texto: `"${esc(av ? av.titulo : "")}" deixa de aparecer no sino de todos. Ela continua na lista de enviadas, com as leituras.`, botao: "Encerrar", perigo: true }))) return;
      const { error } = await CTX.sb.rpc("aviso_encerrar", { p_id: +b.dataset.enc });
      if (error) return UI.alerta({ titulo: "Não foi possível encerrar", itens: error.message });
      ENV = null; abrir(); carregar(); });
  }
  async function leituras(id) {
    const { data, error } = await CTX.sb.rpc("aviso_leituras", { p_id: id });
    if (error) return UI.alerta({ titulo: "Não foi possível carregar", itens: error.message });
    const L = data || [], av = (ENV || []).find(x => x.id === id) || {};
    const rotP = r => r.perfil === "empresa" ? "Empresa" + (r.empresa ? " · " + (P.EMPN[r.empresa] || r.empresa) : "") : PERFIS[r.perfil] || r.perfil;
    fechar();
    EMI.dialogo({ titulo: `Leituras: ${av.titulo || ""}`, botao: "Fechar",
      texto: `<div class="mun">Lida por <b>${L.filter(r => r.lido_em).length}</b> de <b>${L.length}</b>. Quem ainda não leu aparece primeiro.</div>
        <div class="tbl" style="max-height:50vh;margin-top:8px"><table class="nocard avlt"><thead><tr><th>Nome</th><th>Perfil</th><th>Leitura</th></tr></thead><tbody>${L.map(r => `<tr><td>${esc(r.nome)}</td><td>${esc(rotP(r))}</td><td>${r.lido_em ? quando(r.lido_em) : '<span class="txbad">não leu</span>'}</td></tr>`).join("") || '<tr><td colspan="3" class="mun">Ninguém no grupo escolhido.</td></tr>'}</tbody></table></div>`,
      enviar: async () => null });
  }
  async function nova() {
    let usuarios = [];
    try { const { data } = await CTX.sb.rpc("listar_usuarios"); usuarios = (data || []).filter(u => u.situacao === "aprovado" && u.user_id !== CTX.uid); } catch (e) {}
    const rotU = u => `${u.nome || u.email} · ${u.perfil === "empresa" ? (P.EMPN[u.empresa] || u.empresa || "Empresa") : PERFIS[u.perfil] || u.perfil}`;
    const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), umAno = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
    const mostrar = (id, sim) => { const el = $("dc_" + id); if (el) el.closest(".fl").hidden = !sim; };
    EMI.dialogo({ titulo: "Nova notificação", botao: "Enviar",
      texto: "A mensagem aparece no sino de notificações de quem você escolher. Você acompanha quem já leu em Notificações > Enviadas.",
      campos: [
        { id: "para", rot: "Para quem", tipo: "select", obrig: true, opcoes: [{ v: "todos", t: "Todos os usuários" }, { v: "perfil", t: "Um perfil inteiro" }, { v: "empresa", t: "Os usuários de uma empresa" }, { v: "usuario", t: "Um usuário específico" }],
          aoMudar: v => { mostrar("perfil", v.para === "perfil"); mostrar("empresa", v.para === "empresa"); mostrar("usuario", v.para === "usuario"); } },
        { id: "perfil", rot: "Perfil", tipo: "select", obrig: true, oculto: true, opcoes: ["empresa", "tecnico", "consultivo", "gmap"].map(k => ({ v: k, t: PERFIS[k] })) },
        { id: "empresa", rot: "Empresa", tipo: "select", obrig: true, oculto: true, dica: "Recebem todos os usuários aprovados desta empresa.",
          opcoes: (CTX.empresasCad || []).map(e => e.nome).sort().map(n => ({ v: n, t: P.EMPN[n] || n })) },
        { id: "usuario", rot: "Usuário", tipo: "select", obrig: true, oculto: true, opcoes: usuarios.sort((a, b) => rotU(a).localeCompare(rotU(b))).map(u => ({ v: u.user_id, t: rotU(u) })) },
        { id: "titulo", rot: "Título", obrig: true, max: 80, dica: "Até 80 caracteres." },
        { id: "texto", rot: "Mensagem", tipo: "textarea", obrig: true, linhas: 5, max: 1000 },
        { id: "imp", rot: "Destaque", tipo: "checks", opcoes: [{ valor: "sim", rotulo: "Importante: abre numa janela quando a pessoa entrar no sistema" }] },
        { id: "expira", rot: "Mostrar até (opcional)", tipo: "date", minData: hoje, maxData: umAno, dica: "Depois desta data, a notificação some do sino. Em branco: fica até ser encerrada." }],
      enviar: async v => {
        const { error } = await CTX.sb.rpc("aviso_enviar", { p_titulo: (v.titulo || "").trim(), p_texto: (v.texto || "").trim(), p_alvo_tipo: v.para,
          p_alvo_perfil: v.para === "perfil" ? v.perfil : null, p_alvo_empresa: v.para === "empresa" ? v.empresa : null, p_alvo_usuario: v.para === "usuario" ? v.usuario : null,
          p_importante: (v.imp || []).includes("sim"), p_expira: v.expira || null });
        if (error) return error.message;
        UI.toast ? UI.toast("Notificação enviada.") : null;
        ENV = null; carregar(); return null;
      } });
  }

  function posicionar() { if (pnl.hidden) return; const r = btn.getBoundingClientRect(), w = pnl.offsetWidth;
    pnl.style.top = (r.bottom + 6) + "px"; pnl.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px"; }
  function abrir() { pnl.hidden = false; btn.setAttribute("aria-expanded", "true"); render(); posicionar(); }
  function fechar() { if (!pnl.hidden) { pnl.hidden = true; btn.setAttribute("aria-expanded", "false"); } }
  btn.onclick = e => { e.stopPropagation(); pnl.hidden ? abrir() : fechar(); };
  document.addEventListener("click", e => { if (!e.target.closest("#pSino,#tSino")) fechar(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !pnl.hidden) { fechar(); btn.focus(); } });
  addEventListener("resize", posicionar); addEventListener("scroll", posicionar, true);
  addEventListener("focus", carregar);
  setInterval(carregar, 3 * 60e3);
  contador(); carregar();
  return { carregar };
};
