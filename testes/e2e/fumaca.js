// Fumaça: a demo abre, cada perfil entra, vê a fila e não há erros no console.
const { pagina, rodar } = require("./h.js");
rodar("fumaça", async ({ b, arq, ok }) => {
  for (const [email, esperado] of [["gmap@demo", 300], ["tecnico@demo", 300], ["diretoria@demo", 1], ["classea@demo", 1]]) {
    const p = await pagina(b, arq);
    const t0 = Date.now();
    await p.entrar(email); await p.aba("fila");
    const n = await p.evaluate(() => (document.getElementById("cnt") || {}).textContent || "");
    ok(parseInt(n.replace(/\D/g, ""), 10) >= esperado, `${email}: entra e vê a fila (${n}) em ${Date.now() - t0} ms`, n);
    ok(p.erros.length === 0, `${email}: sem erros no console`, p.erros.slice(0, 3).join(" | "));
    await p.fechar();
  }
  const p = await pagina(b, arq);
  await p.fill("#lEmail", "pendente@demo"); await p.fill("#lSenha", "demo123456"); await p.click("#lBtn");
  await p.waitForTimeout(1500);
  ok(/análise/i.test(await p.textContent("body")), "usuário pendente vê 'Acesso em análise'");
  await p.fill("#lEmail", "x@demo").catch(() => {});
  await p.fechar();
});
