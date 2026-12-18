// 2.29.0 (migração 022): ao emitir O.S. parecida com outra em aberto (mesma escola, mesmo serviço),
// o sistema pede para declarar por que é outra demanda; a declaração aparece no detalhe e na Auditoria.
const { pagina, rodar } = require("./h.js");
rodar("demanda distinta", async ({ b, arq, ok }) => {
  const p = await pagina(b, arq);
  await p.entrar("gmap@demo");
  // escola com O.S. Emitida de preventiva
  const alvo = await p.evaluate(async () => (await window.DEMO.cliente.from("os").select("id, numero, inep, empresa, entidade_id, ambientes, descricao").eq("status", "Emitida").order("id").limit(40)).data
    .find(o => /PREVENTIVA/.test(o.descricao) && o.ambientes && o.ambientes.length));
  const pars = await p.evaluate(async e => (await window.DEMO.cliente.from("os").select("id, numero").eq("entidade_id", e).in("status", ["Emitida", "Stand by", "Aguardando aprovação"])).data, alvo.entidade_id);
  const preencher = async (ident) => {
    await p.aba("nova"); await p.waitForTimeout(300);
    await p.fill("#nEnt", alvo.inep); await p.waitForTimeout(200); await p.click("#nEntRes button"); await p.waitForTimeout(300);
    await p.selectOption("#nEmp", alvo.empresa); await p.dispatchEvent("#nEmp", "change"); await p.waitForTimeout(200);
    await p.evaluate(() => { const r = document.querySelector('input[name="nPrio"][value="Normal"]'); r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); });
    await p.fill('#nGrade .gq[data-s="MANUT. PREVENTIVA"]:not([disabled])', "1"); await p.dispatchEvent('#nGrade .gq[data-s="MANUT. PREVENTIVA"]:not([disabled])', "input");
    await p.evaluate(() => { const c = document.querySelector(".nMot"); c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); });
    await p.selectOption("#nOrig", "gerencia"); await p.dispatchEvent("#nOrig", "change");
    if (!(await p.$("#nAmb .ambl"))) { await p.click("#nAmbAdd"); }
    await p.selectOption("#nAmb .ambl select", alvo.ambientes[0].ambiente); await p.fill("#nAmb .ambi", ident); await p.fill("#nAmb .ambq", "1"); await p.dispatchEvent("#nAmb .ambq", "input");
    await p.fill("#nRespN", "Diretora Teste"); await p.fill("#nRespC", "(86) 99999-0000");
  };
  await preencher(alvo.ambientes[0].ident);
  ok(/vai pedir para confirmar que é outra demanda/.test(await p.textContent("#nDup")), "o formulário já avisa que vai pedir confirmação");
  await p.click("#nEnv"); await p.waitForTimeout(800);
  await p.waitForSelector("#dlg.on", { timeout: 3000 });
  const t = await p.textContent("#dlg");
  ok(/parecida|parecidas/.test(t) && pars.every(x => t.includes(x.numero)), "lista todas as O.S. parecidas em aberto", pars.map(x => x.numero));
  ok(/ambiente em comum/.test(t), "mostra que há ambiente em comum");
  ok(/Voltar/.test(t) && /mesma demanda/.test(t), "orienta a voltar se for a mesma demanda");
  // ambiente em comum: 'Ambientes diferentes' exige explicação
  await p.selectOption("#dc_motivo", "Ambientes diferentes"); await p.click("#dOk"); await p.waitForTimeout(300);
  ok(/mínimo de 10/.test(await p.textContent("#dErr")), "ambiente em comum: pede explicação");
  if (await p.isVisible("#alr.on")) await p.click("#alr button");
  await p.click("#dCanc"); await p.waitForTimeout(200);
  ok(!(await p.isVisible("#dlg.on")) && await p.isVisible("#nEnv"), "Voltar fecha e mantém o formulário, sem emitir");
  // troca o ambiente para outro: 'Ambientes diferentes' sem explicação
  await p.fill("#nAmb .ambi", "Sala 99");
  await p.click("#nEnv"); await p.waitForSelector("#dlg.on");
  const sel = await p.inputValue("#dc_motivo");
  ok(sel === "Ambientes diferentes" && /ambientes diferentes/.test(await p.textContent("#dlg")), "ambientes diferentes: já vem sugerido");
  await p.click("#dOk"); await p.waitForTimeout(2500);
  const rec = await p.evaluate(async e => { const r = (await window.DEMO.cliente.from("os").select("id, numero, distinta").eq("entidade_id", e).order("id", { ascending: false }).limit(1)).data[0]; return r; }, alvo.entidade_id);
  ok(rec.distinta && rec.distinta.motivo === "Ambientes diferentes" && rec.distinta.ambientes_distintos === true, "O.S. emitida com a declaração gravada", rec.distinta);
  ok(await p.isVisible("#drawer.on") && /Outra demanda, declarada na emissão/.test(await p.textContent("#det")) && (await p.textContent("#det")).includes(alvo.numero), "detalhe mostra a declaração e a O.S. relacionada");
  ok(p.erros.length === 0, "sem erros (gerência)", p.erros.slice(0, 3).join(" | "));
  // Auditoria: o par declarado aparece, com a declaração, no fim da lista
  await p.click("#xd").catch(() => {}); await p.aba("aud"); await p.waitForTimeout(400);
  await p.click('#audg .ac[data-id="dup"]'); await p.waitForTimeout(400);
  const aud = await p.textContent("#audlist");
  ok(/Declarada outra demanda na emissão/.test(aud), "Auditoria: par marcado como declarado outra demanda");
  // empresa vê a declaração no detalhe (mesma página: o banco da demo é o mesmo)
  const pe = p;
  await pe.entrar(alvo.empresa === "CLASSE A" ? "classea@demo" : "concretizar@demo"); await pe.aba("fila");
  await pe.fill("#q", rec.numero); await pe.waitForTimeout(300);
  await pe.click(`#tb tbody tr.r[data-os="${rec.id}"]`); await pe.waitForSelector("#drawer.on");
  ok(/Outra demanda, declarada na emissão: Ambientes diferentes/.test(await pe.textContent("#det")), "empresa vê a declaração no detalhe");
  ok(pe.erros.length === 0, "sem erros (empresa)", pe.erros.slice(0, 3).join(" | "));
  await p.fechar();
  // celular: a pergunta cabe na tela
  const pm = await pagina(b, arq, { width: 360, height: 760 });
  await pm.entrar("gmap@demo");
  const pp = p; void pp;
  const preM = async () => {
    await pm.aba("nova"); await pm.waitForTimeout(300);
    await pm.fill("#nEnt", alvo.inep); await pm.waitForTimeout(200); await pm.click("#nEntRes button"); await pm.waitForTimeout(300);
    await pm.selectOption("#nEmp", alvo.empresa); await pm.dispatchEvent("#nEmp", "change"); await pm.waitForTimeout(200);
    await pm.evaluate(() => { const r = document.querySelector('input[name="nPrio"][value="Normal"]'); r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true }));
      const c = document.querySelector(".nMot"); c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); });
    await pm.fill('#nGrade .gq[data-s="MANUT. PREVENTIVA"]:not([disabled])', "1"); await pm.dispatchEvent('#nGrade .gq[data-s="MANUT. PREVENTIVA"]:not([disabled])', "input");
    await pm.selectOption("#nOrig", "gerencia"); await pm.dispatchEvent("#nOrig", "change");
    if (!(await pm.$("#nAmb .ambl"))) await pm.click("#nAmbAdd");
    await pm.selectOption("#nAmb .ambl select", alvo.ambientes[0].ambiente); await pm.fill("#nAmb .ambq", "1"); await pm.dispatchEvent("#nAmb .ambq", "input");
    await pm.fill("#nRespN", "Diretora Teste"); await pm.fill("#nRespC", "(86) 99999-0000");
  };
  await preM(); await pm.click("#nEnv"); await pm.waitForSelector("#dlg.on");
  const cabe = await pm.evaluate(() => { const bx = document.getElementById("dBox").getBoundingClientRect(); return bx.left >= 0 && bx.right <= innerWidth + 1 && [...document.querySelectorAll("#dBox .dsl, #dBox select, #dBox textarea")].every(e => e.getBoundingClientRect().right <= bx.right + 1); });
  ok(cabe, "360: a pergunta cabe na tela, sem cortar");
  await pm.screenshot({ path: "/tmp/dd_m.png" });
  ok((await pm.largura()) <= 361, "360: sem rolagem lateral", await pm.largura());
  ok(pm.erros.length === 0, "celular sem erros", pm.erros.slice(0, 3).join(" | "));
  await pm.fechar();
});
