// Gera a demonstração do Painel em um único arquivo HTML, a partir do site (docs/) e das migrações reais.
// Uso: node testes/demo/montar_demo.mjs [data-de-referência AAAA-MM-DD]
// Saída: testes/saida/Demonstracao_Painel_OS_v<versão>.html  (pasta ignorada pelo git)
// O arquivo precisa de internet ao abrir (PGlite, Chart.js e SheetJS vêm de CDN).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { gerarSemente, USUARIOS, SENHA } from "./semente.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "../..");
const DOCS = path.join(RAIZ, "docs");
const PGLITE_VER = JSON.parse(fs.readFileSync(path.join(RAIZ, "testes/package.json"), "utf8")).devDependencies["@electric-sql/pglite"];
export const PGLITE_URL = `https://cdn.jsdelivr.net/npm/@electric-sql/pglite@${PGLITE_VER}/dist/index.js`;

export function montarDemo(hoje) {
  hoje = hoje || new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  let html = fs.readFileSync(path.join(DOCS, "index.html"), "utf8");
  const versao = (html.match(/app\.js\?v=([\d.]+)/) || [])[1] || "dev";
  const logo = "data:image/png;base64," + fs.readFileSync(path.join(DOCS, "assets/logo-seduc.png")).toString("base64");
  const fixa = s => s.split("assets/logo-seduc.png").join(logo);
  const js = s => fixa(s).replace(/<\/script/gi, "<\\/script");

  html = fixa(html);
  html = html.replace(/<link rel="stylesheet" href="style\.css[^"]*">/, () => `<style>\n${fixa(fs.readFileSync(path.join(DOCS, "style.css"), "utf8"))}\n${CSS_DEMO}</style>`);
  html = html.replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^"]*"><\/script>/, () => {
    const sql = [fs.readFileSync(path.join(RAIZ, "testes/banco/supabase_stub.sql"), "utf8")]
      .concat(fs.readdirSync(path.join(RAIZ, "supabase/migrations")).filter(f => f.endsWith(".sql")).sort().map(f => fs.readFileSync(path.join(RAIZ, "supabase/migrations", f), "utf8")))
      .concat([gerarSemente(hoje)]);
    return `<script>window.DEMO_VERSAO=${JSON.stringify(versao + "-" + hoje)};window.DEMO_PGLITE_URL=${JSON.stringify(PGLITE_URL)};` +
      `window.DEMO_SQL=${JSON.stringify(sql).replace(/<\//g, "<\\/")};</script>\n` +
      `<script>${js(fs.readFileSync(path.join(AQUI, "supabase_demo.js"), "utf8"))}</script>`;
  });
  html = html.replace(/<script src="config\.js[^"]*"><\/script>/, `<script>window.PAINEL_CONFIG={SUPABASE_URL:"https://demonstracao.local",SUPABASE_ANON_KEY:"demo"};</script>`);
  html = html.replace(/<script src="([a-z]+\.js)\?v=[^"]*"><\/script>/g, (_, f) => `<script>/* ${f} */\n${js(fs.readFileSync(path.join(DOCS, f), "utf8"))}\n</script>`);
  html = html.replace("</body>", `<script>${js(faixaDemo(hoje))}</script>\n</body>`);
  const saida = path.join(RAIZ, "testes/saida");
  fs.mkdirSync(saida, { recursive: true });
  const arq = path.join(saida, `Demonstracao_Painel_OS_v${versao}.html`);
  fs.writeFileSync(arq, html);
  return arq;
}

const CSS_DEMO = `
.demo-faixa{position:fixed;left:8px;bottom:8px;z-index:9000;background:#1d2b36;color:#fff;border-radius:10px;padding:6px 8px;font:12px/1.3 Montserrat,system-ui,sans-serif;display:flex;gap:6px;align-items:center;flex-wrap:wrap;max-width:calc(100vw - 16px);box-shadow:0 4px 14px rgba(0,0,0,.25);opacity:.92}
.demo-faixa select,.demo-faixa button{font:inherit;border-radius:6px;border:0;padding:4px 6px}
.demo-faixa button{background:#F28C00;color:#fff;cursor:pointer}
@media print{.demo-faixa{display:none}}
body:has(.dlg.on) .demo-faixa,body:has(.alr.on) .demo-faixa,body:has(#alr.on) .demo-faixa{display:none}
@media (max-width:700px){.demo-faixa{padding:4px 6px;gap:4px;font-size:11px;max-width:calc(100vw - 16px)}.demo-faixa span{display:none}.demo-faixa select{max-width:130px;font-size:11px}.demo-faixa button{font-size:11px}}
`;

function faixaDemo(hoje) {
  const us = USUARIOS.map(u => ({ email: u.email, rot: `${u.nome} (${u.perfil === "empresa" ? u.empresa : u.perfil}${u.situacao ? ", " + u.situacao : ""})` }));
  return `(function(){
  var US=${JSON.stringify(us)}, SENHA=${JSON.stringify(SENHA)};
  var f=document.createElement("div"); f.className="demo-faixa"; f.setAttribute("aria-label","Controles da demonstração");
  f.innerHTML='<b>Demonstração</b> <span>dados fictícios · referência ${hoje.split("-").reverse().join("/")}</span>'+
    '<select id="demoU" aria-label="Entrar como"><option value="">Entrar como…</option>'+US.map(function(u){return '<option value="'+u.email+'">'+u.rot+'</option>'}).join("")+'</select>'+
    '<button type="button" id="demoReset">Reiniciar</button>';
  document.body.appendChild(f);
  document.getElementById("demoU").onchange=async function(){ var e=this.value; if(!e) return;
    await window.DEMO.cliente.auth.signOut(); var r=await window.DEMO.cliente.auth.signInWithPassword({email:e,password:SENHA});
    if(r.error){ window.UI.alerta({titulo:"Não foi possível entrar",itens:r.error.message}); return; } location.reload(); };
  document.getElementById("demoReset").onclick=async function(){ if(await window.UI.confirmar({titulo:"Reiniciar a demonstração?",texto:"Tudo o que foi feito será apagado e os dados voltam ao início.",botao:"Reiniciar",perigo:true})) window.DEMO.reiniciar(); };
})();`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(montarDemo(process.argv[2]));
}
