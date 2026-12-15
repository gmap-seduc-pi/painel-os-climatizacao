// 2.28.0: O.S. importada como "Atendida" sem data. A empresa usa "Corrigir atendimento" para informar a data e
// os itens (serviços e peças); o campo de itens segue a data digitada no formulário.
const { pagina, rodar } = require("./h.js");
rodar("atendimento sem data (corrigir com data e itens)", async ({ b, arq, ok }) => {
  const p = await pagina(b, arq);
  await p.entrar("concretizar@demo"); await p.aba("fila");
  const sel = await p.evaluate(async () => (await window.DEMO.cliente.from("os").select("id, numero").eq("status", "Atendida").is("atendida_em", null).order("id").limit(1)).data);
  ok(sel && sel.length === 1, "a semente tem O.S. Atendida sem data da Concretizar", sel);
  const o = sel[0];
  await p.fill("#q", o.numero); await p.waitForTimeout(300);
  await p.click(`#tb tbody tr.r[data-os="${o.id}"]`); await p.waitForSelector("#drawer.on");
  ok(await p.isVisible('#det [data-acao="corrigir"]'), "a empresa vê 'Corrigir atendimento' na O.S. sem data");
  ok(!(await p.$('#det [data-acao="informar-data"]')), "não há botão novo (usa o Corrigir atendimento)");
  await p.click('#det [data-acao="corrigir"]'); await p.waitForSelector("#dlg.on");
  ok((await p.inputValue("#dc_data")) === "", "data do atendimento começa vazia");
  ok(/Informe a data do atendimento para escolher os itens/.test(await p.textContent("#dc_itens")), "sem data, o campo de itens pede a data primeiro");
  // data dentro do contrato: aparecem os itens com os preços
  const hoje = await p.evaluate(() => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()));
  const d = new Date(hoje + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - 20); const data = d.toISOString().slice(0, 10);
  await p.fill("#dc_data", data); await p.dispatchEvent("#dc_data", "change"); await p.waitForTimeout(200);
  ok(await p.isVisible("#dc_itens .its"), "com a data, aparecem os itens do contrato");
  const op = await p.$$eval("#dc_itens .its option", l => l.filter(x => x.value).map(x => x.textContent));
  ok(op.some(t => /9\.000 a 12\.000 BTU · R\$/.test(t)), "itens com faixa e preço da data", op[0]);
  await p.selectOption("#dc_itens .its", { index: 1 }); await p.fill("#dc_itens .itq", "2"); await p.dispatchEvent("#dc_itens .itq", "input");
  ok(/Total declarado/.test(await p.textContent("#dc_itens")), "mostra o total declarado");
  // data fora de qualquer contrato: aviso, sem itens
  await p.fill("#dc_data", "2020-01-10"); await p.dispatchEvent("#dc_data", "change"); await p.waitForTimeout(200);
  ok(!(await p.isVisible("#dc_itens .its")) && /não se aplicam/.test(await p.textContent("#dc_itens")), "data sem contrato: avisa que os itens não se aplicam");
  // volta para a data do contrato e registra
  await p.fill("#dc_data", data); await p.dispatchEvent("#dc_data", "change"); await p.waitForTimeout(200);
  await p.selectOption("#dc_itens .its", { index: 1 }); await p.fill("#dc_itens .itq", "2"); await p.dispatchEvent("#dc_itens .itq", "input");
  await p.fill("#dc_just", "Atendimento realizado; data não constava na planilha.");
  await p.fill("#dc_motivo", "Data e itens não vieram da planilha geral.");
  await p.click("#dOk"); await p.waitForTimeout(1500);
  if (await p.isVisible("#cfm.on").catch(() => false)) { await p.click("#cfmS"); await p.waitForTimeout(1200); }
  const err = await p.textContent("#dErr").catch(() => "");
  ok(!(await p.isVisible("#dlg.on")), "correção salva", err);
  const r = await p.evaluate(async id => { const c = window.DEMO.cliente;
    const os = (await c.from("os").select("status, atendida_em").eq("id", id)).data[0];
    const it = (await c.from("os_itens").select("quantidade").eq("os_id", id)).data;
    const ev = (await c.from("os_eventos").select("acao, detalhe").eq("os_id", id).order("id", { ascending: false }).limit(1)).data[0];
    return { os, it, ev }; }, o.id);
  ok(r.os.status === "Atendida" && r.os.atendida_em === data, "O.S. fica com a data informada", r.os);
  ok(r.it.length === 1 && r.it[0].quantidade === 2, "itens gravados", r.it);
  ok(r.ev.acao === "corrigiu atendimento" && /Antes: data vazia/.test(r.ev.detalhe), "histórico registra a correção com o antes e o depois", r.ev.detalhe);
  ok(!/\.\./.test(r.ev.detalhe) && !/BTU BTU/.test(r.ev.detalhe), "histórico sem ponto duplo e sem 'BTU BTU'", r.ev.detalhe);
  // regressão: registrar atendimento de uma O.S. em aberto continua mostrando os itens já de início
  await p.click("#xd").catch(() => {}); await p.waitForTimeout(200);
  const ab = await p.evaluate(async () => (await window.DEMO.cliente.from("os").select("id, numero").eq("status", "Emitida").order("id").limit(1)).data[0]);
  await p.fill("#q", ab.numero); await p.waitForTimeout(300);
  await p.click(`#tb tbody tr.r[data-os="${ab.id}"]`); await p.waitForSelector("#drawer.on");
  await p.click('#det [data-acao="atender"]'); await p.waitForSelector("#dlg.on");
  ok((await p.inputValue("#dc_data")) === hoje && await p.isVisible("#dc_itens .its"), "registrar atendimento: data de hoje e itens já visíveis");
  await p.screenshot({ path: "/tmp/dlg_atender.png" });
  await p.click("#dCanc");
  ok(p.erros.length === 0, "sem erros", p.erros.slice(0, 3).join(" | "));
  await p.fechar();
});
