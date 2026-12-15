// Utilitários dos testes de tela (Playwright + Chrome) sobre a demonstração gerada por testes/demo/montar_demo.mjs.
// As bibliotecas que a demo busca na internet (PGlite, Chart.js, SheetJS) são servidas da pasta node_modules,
// então os testes rodam sem internet.
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright-core");

const NM = path.join(__dirname, "../node_modules");
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(f => fs.existsSync(f));
const TIPOS = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".data": "application/octet-stream", ".gz": "application/gzip" };

async function iniciar() {
  return chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
}

async function rotas(ctx) {
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/@electric-sql\/pglite@[^/]+\/dist\/(.*)$/, r => {
    const arq = path.join(NM, "@electric-sql/pglite/dist", r.request().url().match(/\/dist\/([^?]*)/)[1]);
    if (!fs.existsSync(arq)) return r.fulfill({ status: 404 });
    r.fulfill({ status: 200, body: fs.readFileSync(arq), headers: { "content-type": TIPOS[path.extname(arq)] || "application/octet-stream", "access-control-allow-origin": "*" } });
  });
  await ctx.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/Chart\.js\//, r => r.fulfill({ body: fs.readFileSync(path.join(NM, "chart.js/dist/chart.umd.js")), contentType: "text/javascript" }));
  await ctx.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/xlsx\//, r => r.fulfill({ body: fs.readFileSync(path.join(NM, "xlsx/dist/xlsx.full.min.js")), contentType: "text/javascript" }));
}

// Abre a demo num contexto novo (banco novo). vw: {width, height}
async function pagina(browser, arquivo, vw, antes) {
  const ctx = await browser.newContext({ viewport: vw || { width: 1366, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  await rotas(ctx);
  const p = await ctx.newPage();
  if (antes) await p.addInitScript(antes);   // simula ambientes (ex.: visualizador restrito)
  p.erros = [];
  p.on("pageerror", e => p.erros.push(String(e.message || e)));
  p.on("console", m => { if (m.type() === "error" && !/favicon|ERR_FAILED|net::/i.test(m.text())) p.erros.push(m.text()); });
  await p.goto("file://" + path.resolve(arquivo));
  await p.waitForSelector("#lEmail, #app:not([hidden])", { timeout: 60000 });
  p.entrar = async (email, senha) => {
    if (await p.isVisible("#bSair").catch(() => false)) { await p.click("#bSair"); await p.waitForSelector("#lEmail", { state: "visible", timeout: 30000 }); }
    await p.fill("#lEmail", email); await p.fill("#lSenha", senha || "demo123456"); await p.click("#lBtn");
    await p.waitForFunction(() => { const a = document.getElementById("app"), c = document.getElementById("carregando"); return a && !a.hidden && a.offsetParent !== null && (!c || c.hidden || c.offsetParent === null); }, null, { timeout: 60000 });
    await p.waitForTimeout(600);
  };
  p.aba = async v => {
    const t = p.locator(`.tab[data-v="${v}"]`).first();
    if (!(await t.isVisible())) { await p.click("#tConf"); await p.waitForTimeout(100); }
    await t.click(); await p.waitForTimeout(250);
  };
  p.largura = () => p.evaluate(() => document.documentElement.scrollWidth);
  p.fechar = () => ctx.close();
  return p;
}

// relatório simples: ok(condição, descrição, detalhe)
function relatorio() {
  const r = [];
  const ok = (c, d, x) => { r.push((c ? "OK      " : "FALHOU  ") + d + (x !== undefined && !c ? "  [" + (typeof x === "string" ? x : JSON.stringify(x)) + "]" : "")); return !!c; };
  ok.r = r;
  ok.fim = () => { console.log(r.join("\n")); const f = r.filter(l => l.startsWith("FALHOU")).length; console.log(`\n${r.length - f} OK, ${f} falha(s)`); process.exitCode = f ? 1 : 0; };
  return ok;
}

// executa um teste e garante que o relatório saia mesmo se ele quebrar
function rodar(nome, fn) {
  const arq = process.argv[2] || path.join(__dirname, "../saida", fs.readdirSync(path.join(__dirname, "../saida")).filter(f => f.endsWith(".html")).sort().pop());
  const ok = relatorio();
  (async () => {
    const b = await iniciar();
    try { await fn({ b, arq, ok }); }
    catch (e) { ok(false, "QUEBROU: " + String(e.message || e).split("\n").slice(0, 2).join(" ")); }
    finally { await b.close(); console.log("== " + nome); ok.fim(); }
  })();
}

module.exports = { iniciar, pagina, relatorio, rodar };
