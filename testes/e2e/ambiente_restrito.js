// A demo precisa abrir também em visualizadores restritos (ex.: pré-visualização do app do Claude):
// sem IndexedDB e com fetch intermediado, que não aceita objetos URL (erro DataCloneError relatado em 2.27.0).
const { pagina, rodar } = require("./h.js");
const RESTRINGE = () => {
  const f = window.fetch.bind(window);
  window.fetch = (u, o) => { if (typeof u !== "string" && !(u instanceof Request)) return Promise.reject(new DOMException("Failed to execute 'postMessage' on 'Window': URL object could not be cloned.", "DataCloneError")); return f(u, o); };
  Object.defineProperty(window, "indexedDB", { get() { throw new DOMException("The operation is insecure.", "SecurityError"); } });
};
rodar("ambiente restrito (pré-visualização)", async ({ b, arq, ok }) => {
  const p = await pagina(b, arq, null, RESTRINGE);
  const avisos = []; p.on("console", m => { if (m.type() === "warning") avisos.push(m.text()); });
  await p.entrar("gmap@demo"); await p.aba("fila");
  const n = await p.textContent("#cnt");
  ok(/\d+ O\.S\./.test(n) && parseInt(n, 10) >= 300, "abre, entra e mostra a fila mesmo sem IndexedDB e com fetch restrito", n);
  ok(!(await p.evaluate(() => /Não foi possível iniciar a demonstração/.test(document.body.innerText))), "sem a faixa de erro de inicialização");
  ok(p.erros.length === 0, "sem erros no console", p.erros.slice(0, 3).join(" | "));
  await p.fechar();
});
