// 2.27.0: Fila de O.S. mostra Splits e Serviços no lugar de Criada e Prazo (computador e celular).
const { pagina, rodar } = require("./h.js");
rodar("fila (splits e serviços)", async ({ b, arq, ok }) => {
  let p = await pagina(b, arq);
  await p.entrar("gmap@demo"); await p.aba("fila");
  const cab = await p.$$eval("#tb thead th", l => l.map(t => t.textContent.replace(/[↕▲▼]/g, "").trim()));
  ok(JSON.stringify(cab) === JSON.stringify(["", "Nº O.S.", "Empresa", "Escola", "Prioridade", "Splits", "Serviços", "Situação do prazo", "Status"]), "cabeçalho: Splits e Serviços no lugar de Criada e Prazo", cab.join("|"));
  ok(!(await p.$("#tb .c-cri, #tb .c-prz")), "colunas Criada e Prazo não existem mais");
  // valores batem com o banco (via a própria API da demo, como o usuário logado)
  const linhas = await p.$$eval("#tb tbody tr.r", l => l.slice(0, 20).map(tr => ({ id: tr.dataset.os, spl: tr.querySelector(".c-spl").textContent.trim(), srv: tr.querySelector(".c-srv").innerText.trim(), dica: tr.querySelector(".c-sp .badge").title })));
  const banco = await p.evaluate(async ids => (await window.DEMO.cliente.from("os").select("id, splits, descricao, prazo").in("id", ids)).data, linhas.map(l => +l.id));
  const MAP = { "MANUT. PREVENTIVA": "Preventiva", "MANUT. CORRETIVA": "Corretiva", "INSTALAÇÃO": "Instalação", "DESINSTALAÇÃO": "Desinstalação" };
  const fmt = d => d ? d.split("-").reverse().join("/") : "";
  const dif = linhas.filter(l => { const o = banco.find(x => String(x.id) === l.id);
    return l.spl !== (o.splits == null ? "n/d" : String(o.splits)) || l.srv !== (o.descricao ? o.descricao.split(",").map(s => MAP[s.trim()] || s.trim()).join(", ") : "n/d") || (o.prazo && l.dica !== "Prazo " + fmt(o.prazo)); });
  ok(linhas.length === 20 && !dif.length, "splits, serviços e dica do prazo conferem com o banco (20 linhas)", dif.slice(0, 2));
  ok(await p.$eval("#tb .c-srv .spl-m", e => getComputedStyle(e).display === "none"), "no computador o texto '3 splits ·' fica escondido");
  // ordenar por splits
  await p.click('#tb th[data-ord="spl"] button'); await p.waitForTimeout(200);
  let v = await p.$$eval("#tb tbody tr.r .c-spl", l => l.map(e => e.textContent.trim()).filter(t => t !== "n/d").map(Number));
  ok(v.length > 5 && v.every((x, i) => !i || v[i - 1] <= x), "clicar em Splits ordena do menor para o maior", v.slice(0, 8).join(","));
  await p.click('#tb th[data-ord="spl"] button'); await p.waitForTimeout(200);
  v = await p.$$eval("#tb tbody tr.r .c-spl", l => l.map(e => e.textContent.trim()).filter(t => t !== "n/d").map(Number));
  ok(v.every((x, i) => !i || v[i - 1] >= x), "segundo clique inverte", v.slice(0, 5).join(","));
  await p.click('#tb th[data-ord="srv"] button'); await p.waitForTimeout(200);
  const s = await p.$$eval("#tb tbody tr.r .c-srv", l => l.map(e => e.innerText.trim()));
  ok(s.every((x, i) => !i || s[i - 1].localeCompare(x, "pt-BR", { sensitivity: "base" }) <= 0), "clicar em Serviços ordena A → Z", s.slice(0, 3).join(" | "));
  const opts = await p.$$eval("#ford option", l => l.map(o => o.textContent));
  ok(opts.some(t => /^Criada:/.test(t)) && opts.some(t => /^Prazo:/.test(t)) && opts.some(t => /^Splits:/.test(t)), "'Ordenar por' mantém Criada e Prazo e ganha Splits e Serviços");
  await p.selectOption("#ford", "prz:1"); await p.waitForTimeout(200);
  const dz = await p.$$eval("#tb tbody tr.r .c-sp .badge", l => l.map(e => e.title.slice(6).split("/").reverse().join("-")).filter(Boolean));
  ok(dz.length > 5 && dz.every((x, i) => !i || dz[i - 1] <= x), "ordenar por Prazo pela caixa continua funcionando", dz.slice(0, 4).join(","));
  const larg = await p.$eval("#tb", t => t.getBoundingClientRect().width <= t.parentElement.getBoundingClientRect().width + 1);
  ok(larg, "tabela cabe na largura no computador (1366)");
  ok(p.erros.length === 0, "sem erros (computador)", p.erros.slice(0, 3).join(" | "));
  await p.fechar();

  // celular: cartão com "3 splits · Preventiva" no lugar do prazo
  for (const email of ["gmap@demo", "classea@demo"]) {
    p = await pagina(b, arq, { width: 360, height: 760 });
    await p.entrar(email); await p.aba("fila");
    const c = await p.$$eval("#tb tbody tr.r", l => l.slice(0, 40).map(tr => { const s = tr.querySelector(".c-srv"), r = s.getBoundingClientRect(), t = tr.getBoundingClientRect();
      return { txt: s.innerText.trim(), vis: getComputedStyle(s).display !== "none", dentro: r.right <= t.right + 1 && r.left >= t.left - 1, spl: getComputedStyle(tr.querySelector(".c-spl")).display }; }));
    ok(c.every(x => x.vis && /^(\d+ splits?|Splits n\/d) · \S/.test(x.txt)), `${email} 360: cartão mostra "N splits · serviço"`, c.find(x => !/^(\d+ splits?|Splits n\/d) · /.test(x.txt)));
    ok(c.some(x => /^1 split · /.test(x.txt)) || c.every(x => !/^1 /.test(x.txt)), `${email} 360: singular "1 split"`);
    ok(c.every(x => x.dentro && x.spl === "none"), `${email} 360: nada estoura o cartão`, c.filter(x => !x.dentro).length);
    ok(!(await p.evaluate(() => [...document.querySelectorAll("#tb tbody tr.r")].some(tr => /Prazo \d/.test(tr.innerText)))), `${email} 360: cartão não mostra mais "Prazo dd/mm"`);
    ok((await p.largura()) <= 361, `${email} 360: sem rolagem lateral`, await p.largura());
    ok(p.erros.length === 0, `${email} 360: sem erros`, p.erros.slice(0, 3).join(" | "));
    await p.fechar();
  }
});
