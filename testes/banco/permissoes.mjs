// Testes de banco: permissões por perfil (RLS e funções) e fluxo principal da O.S.,
// rodando as MESMAS migrações do Supabase num PostgreSQL em memória (PGlite). Não precisa de servidor.
// Uso: node testes/banco/permissoes.mjs
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import { PGlite } from "@electric-sql/pglite";
import { gerarSemente, USUARIOS } from "../demo/semente.mjs";

const require = createRequire(import.meta.url);
const { criarCliente } = require("../demo/supabase_demo.js");
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const HOJE = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

const r = []; let falhas = 0;
const ok = (c, d, x) => { if (!c) falhas++; r.push((c ? "OK      " : "FALHOU  ") + d + (!c && x !== undefined ? "  [" + (typeof x === "string" ? x : JSON.stringify(x)) + "]" : "")); };

const db = new PGlite();
await db.exec("set timezone = 'UTC'");
await db.exec(fs.readFileSync(path.join(RAIZ, "testes/banco/supabase_stub.sql"), "utf8"));
for (const f of fs.readdirSync(path.join(RAIZ, "supabase/migrations")).filter(f => f.endsWith(".sql")).sort())
  await db.exec(fs.readFileSync(path.join(RAIZ, "supabase/migrations", f), "utf8"));
await db.exec(gerarSemente(HOJE));

// um cliente por usuário (sessão em memória), como se cada um estivesse no próprio navegador
const cli = {};
for (const u of USUARIOS) {
  let s = null; cli[u.email] = criarCliente(db, { sessao: { ler: () => s, gravar: v => { s = v; } } });
  await cli[u.email].auth.signInWithPassword({ email: u.email, password: "demo123456" });
}
let sAnon = null; const anon = criarCliente(db, { sessao: { ler: () => sAnon, gravar: v => { sAnon = v; } } });
const G = cli["gmap@demo"], G2 = cli["gerencia@demo"], T = cli["tecnico@demo"], C = cli["diretoria@demo"], EA = cli["classea@demo"], EC = cli["concretizar@demo"], P = cli["pendente@demo"];
const idDe = e => USUARIOS.find(u => u.email === e).id;
const nega = async (prom, d) => { const x = await prom; ok(!!x.error && !/does not exist|Could not find|syntax|inválido: \$/i.test(x.error.message), d + (x.error ? " (" + x.error.message.slice(0, 70) + ")" : ""), x.error ? x.error.message : "foi permitido"); return x; };
const permite = async (prom, d) => { const x = await prom; ok(!x.error, d, x.error && x.error.message); return x; };

// ---------- leitura (RLS) ----------
const total = (await db.query("select count(*)::int n from public.os")).rows[0].n;
const nA = (await db.query("select count(*)::int n from public.os where empresa = 'CLASSE A'")).rows[0].n;
ok(((await G.from("os").select("id")).data || []).length === total, "gerência lê todas as O.S.");
ok(((await T.from("os").select("id")).data || []).length === total, "técnico lê todas as O.S.");
const ea = (await EA.from("os").select("id, empresa")).data || [];
ok(ea.length === nA && ea.every(o => o.empresa === "CLASSE A"), "empresa lê só as O.S. dela", ea.length + " de " + nA);
const ec = (await EC.from("os").select("empresa")).data || [];
ok(ec.length > 0 && ec.every(o => o.empresa === "CONCRETIZAR"), "a outra empresa também só vê as dela");
const ca = (await C.from("os").select("empresa")).data || [];
ok(ca.length === nA && ca.every(o => o.empresa === "CLASSE A"), "consultivo vê só as empresas que acompanha");
ok(((await anon.from("os").select("id")).data || []).length === 0, "sem login não lê O.S.");
ok(((await P.from("os").select("id")).data || []).length === 0, "usuário pendente não lê O.S.");
const pe = (await EA.from("perfis").select("user_id")).data || [];
ok(pe.length === 1 && pe[0].user_id === idDe("classea@demo"), "empresa só lê o próprio cadastro em perfis", pe.length);
const evA = (await EA.from("os_eventos").select("os_id")).data || [];
const idsA = new Set(ea.map(o => String(o.id)));
ok(evA.length > 0 && evA.every(e => idsA.has(String(e.os_id))), "empresa só lê o histórico das O.S. dela");
ok(!(await EA.from("contratos").select("id")).data?.some(c => c.empresa === "CONCRETIZAR"), "empresa não lê contrato da outra empresa");

// ---------- escrita direta nas tabelas (deve passar só pelas funções) ----------
const umaA = ea[0].id;
await EA.from("os").update({ status: "Atendida" }).eq("id", umaA);
ok((await db.query("select status from public.os where id = $1", [umaA])).rows[0].status !== "Atendida" || ea[0].status === "Atendida", "empresa não altera a O.S. direto na tabela");
await T.from("perfis").update({ perfil: "gmap" }).eq("user_id", idDe("tecnico@demo"));
ok((await db.query("select perfil from public.perfis where user_id = $1", [idDe("tecnico@demo")])).rows[0].perfil === "tecnico", "técnico não se promove a gerência");
await EA.from("perfis").update({ empresa: "CONCRETIZAR" }).eq("user_id", idDe("classea@demo"));
ok((await db.query("select empresa from public.perfis where user_id = $1", [idDe("classea@demo")])).rows[0].empresa === "CLASSE A", "empresa não troca a própria empresa");

// ---------- funções restritas ----------
const pend = idDe("pendente@demo");
await nega(T.rpc("decidir_usuario", { p_usuario: pend, p_acao: "aprovar", p_perfil: "empresa", p_empresa: "CONCRETIZAR" }), "técnico não aprova usuários");
await nega(EA.rpc("decidir_usuario", { p_usuario: pend, p_acao: "aprovar", p_perfil: "empresa", p_empresa: "CONCRETIZAR" }), "empresa não aprova usuários");
await nega(G2.rpc("decidir_usuario", { p_usuario: pend, p_acao: "aprovar", p_perfil: "empresa", p_empresa: "CONCRETIZAR" }), "gerência sem marca de administrador não aprova usuários");
await nega(G2.rpc("usuario_admin", { p_usuario: idDe("gerencia@demo"), p_admin: true }), "gerência não se torna administradora sozinha");
await nega(EA.rpc("listar_usuarios"), "empresa não lista usuários");
await nega(EA.rpc("aviso_enviar", { p_titulo: "Teste", p_texto: "Teste de aviso", p_alvo_tipo: "todos", p_alvo_perfil: null, p_alvo_empresa: null, p_alvo_usuario: null, p_importante: false, p_expira: null }), "empresa não envia notificação");
await nega(C.rpc("os_cancelar", { p_id: umaA, p_motivo: "Demanda duplicada", p_texto: "teste" }), "consultivo não cancela O.S.");
const abertaA = (await db.query("select id from public.os where empresa = 'CLASSE A' and status = 'Emitida' and not coalesce(revisao, false) order by id limit 1")).rows[0].id;
const abertaC = (await db.query("select id from public.os where empresa = 'CONCRETIZAR' and status = 'Emitida' and not coalesce(revisao, false) order by id limit 1")).rows[0].id;
await nega(EC.rpc("os_em_atendimento", { p_id: abertaA, p_previsao: HOJE }), "empresa não mexe em O.S. de outra empresa");
await nega(EA.rpc("os_cancelar", { p_id: abertaA, p_motivo: "Demanda duplicada", p_texto: "teste" }), "empresa não cancela O.S.");

// ---------- fluxo principal ----------
await permite(G.rpc("decidir_usuario", { p_usuario: pend, p_acao: "aprovar", p_perfil: "empresa", p_empresa: "CONCRETIZAR" }), "administrador aprova o pedido de acesso");
ok(((await P.from("os").select("id")).data || []).length > 0, "depois de aprovado, o usuário passa a ver as O.S. da empresa");
await permite(EA.rpc("os_marcar_vista", { p_id: abertaA }), "empresa marca ciência da O.S.");
await permite(EA.rpc("os_em_atendimento", { p_id: abertaA, p_previsao: HOJE }), "empresa coloca a O.S. em atendimento");
const at = await EA.rpc("os_atendimento", { p_id: abertaA, p_dados: { data: HOJE, justificativa: "Atendimento registrado no teste automatizado.", pendencias: null, pdf_nome: null, pdf_caminho: null, itens: [{ item_id: 11, quantidade: 1 }] } });
ok(!at.error, "empresa registra o atendimento", at.error && at.error.message);
const st = (await db.query("select status, atendida_em::text from public.os where id = $1", [abertaA])).rows[0];
ok(st.status === "Atendida" && st.atendida_em === HOJE, "O.S. fica Atendida com a data informada", st);
await permite(G.rpc("os_cancelar", { p_id: abertaC, p_motivo: "Demanda duplicada", p_texto: "Cancelada no teste automatizado." }), "gerência cancela O.S.");
ok((await db.query("select status from public.os where id = $1", [abertaC])).rows[0].status === "Cancelada", "O.S. fica Cancelada");
await permite(G.rpc("os_desfazer_cancelamento", { p_id: abertaC, p_justificativa: "Cancelamento feito por engano no teste." }), "gerência desfaz o cancelamento");
ok((await db.query("select status from public.os where id = $1", [abertaC])).rows[0].status === "Emitida", "O.S. volta a Emitida");
const ev = (await db.query("select acao from public.os_eventos where os_id = $1 order by id", [abertaC])).rows.map(x => x.acao).join(" > ");
ok(/cancel/.test(ev) && /desfez|desfaz/.test(ev), "histórico registra o cancelamento e o desfazer", ev);

// ---------- notificações ----------
await permite(G.rpc("aviso_enviar", { p_titulo: "Aviso de teste", p_texto: "Só para a Classe A.", p_alvo_tipo: "empresa", p_alvo_perfil: null, p_alvo_empresa: "CLASSE A", p_alvo_usuario: null, p_importante: false, p_expira: null }), "gerência envia notificação para uma empresa");
const mA = (await EA.rpc("avisos_meus")).data || [], mC = (await EC.rpc("avisos_meus")).data || [];
ok(mA.some(a => a.titulo === "Aviso de teste") && !mC.some(a => a.titulo === "Aviso de teste"), "só a empresa escolhida recebe a notificação");

// ---------- demanda distinta (022): O.S. parecida com outra em aberto ----------
{
  const mod = (await db.query("select motivos, ambientes from public.os_modelo where id = 1")).rows[0];
  const alvo = (await db.query("select id, numero, entidade_id, descricao, empresa, ambientes from public.os where status = 'Emitida' order by id limit 1")).rows[0];
  const serv = alvo.descricao.split(",")[0].trim();
  const pars = async ent => (await db.query("select id from public.os where entidade_id = $1 and status in ('Emitida','Stand by','Aguardando aprovação') and descricao ilike '%' || $2 || '%' order by id", [ent, serv])).rows.map(x => +x.id);
  const amb0 = alvo.ambientes[0];
  const dados = (ent, emp, amb, distinta) => Object.assign({ entidade_id: ent, empresa: emp, prioridade: "Normal", solicitado: [{ servico: serv, faixa: "9.000 a 12.000", qtd: 1 }], servicos: [serv], splits: 1,
    observacoes: "", origem: "sei", origem_num: "00000.000001/2026-00", fora_just: "", motivos: [mod.motivos[0].texto], motivo_outro: "", ambientes: [amb],
    resp_nome: "Diretora Teste", resp_contato: "(86) 99999-0000", respostas: {} }, distinta ? { distinta } : {});
  const ids = await pars(alvo.entidade_id);
  const mesmoAmb = { ambiente: amb0.ambiente, outro: "", ident: amb0.ident, splits: 1 }, outroAmb = { ambiente: amb0.ambiente, outro: "", ident: "Sala 99", splits: 1 };
  let x = await G.rpc("os_solicitar", { p_dados: dados(alvo.entidade_id, alvo.empresa, outroAmb) });
  ok(x.error && /^DEMANDA_DISTINTA: Já existe/.test(x.error.message), "emitir O.S. parecida sem declarar é recusado", x.error && x.error.message);
  x = await G.rpc("os_solicitar", { p_dados: dados(alvo.entidade_id, alvo.empresa, outroAmb, { motivo: "Ambientes diferentes", os_ids: ids.slice(1) }) });
  ok(ids.length === 1 ? !!x.error : x.error && /Surgiu outra/.test(x.error.message), "declaração que não cita todas as parecidas é recusada", x.error && x.error.message);
  x = await G.rpc("os_solicitar", { p_dados: dados(alvo.entidade_id, alvo.empresa, outroAmb, { motivo: "Outro", texto: "curto", os_ids: ids }) });
  ok(x.error && /mínimo de 10/.test(x.error.message), "'Outro' exige explicação");
  x = await G.rpc("os_solicitar", { p_dados: dados(alvo.entidade_id, alvo.empresa, mesmoAmb, { motivo: "Ambientes diferentes", os_ids: ids }) });
  ok(x.error && /ambientes informados coincidem/.test(x.error.message), "'Ambientes diferentes' com o mesmo ambiente exige explicação", x.error && x.error.message);
  x = await G.rpc("os_solicitar", { p_dados: dados(alvo.entidade_id, alvo.empresa, outroAmb, { motivo: "Motivo inventado", os_ids: ids }) });
  ok(x.error && /Escolha por que/.test(x.error.message), "motivo fora da lista é recusado");
  x = await G.rpc("os_solicitar", { p_dados: dados(alvo.entidade_id, alvo.empresa, outroAmb, { motivo: "Ambientes diferentes", os_ids: ids }) });
  ok(!x.error && x.data && x.data.emitida, "com a declaração (ambientes diferentes de fato), a gerência emite", x.error && x.error.message);
  const nova = x.data ? (await db.query("select distinta, numero from public.os where id = $1", [x.data.id])).rows[0] : {};
  ok(nova.distinta && nova.distinta.motivo === "Ambientes diferentes" && nova.distinta.ambientes_distintos === true && JSON.stringify(nova.distinta.os_ids.map(Number)) === JSON.stringify(ids) && nova.distinta.por_nome === "Ana Ribeiro",
    "declaração gravada na O.S. (motivo, O.S. citadas, ambientes distintos, quem)", nova.distinta);
  const evd = x.data ? (await db.query("select detalhe, interno from public.os_eventos where os_id = $1 and acao = 'declarou demanda distinta'", [x.data.id])).rows : [];
  ok(evd.length === 1 && evd[0].detalhe.includes(alvo.numero), "histórico registra a declaração", evd);
  // a O.S. nova agora também é "parecida": a próxima precisa citar as duas
  x = await T.rpc("os_solicitar", { p_dados: dados(alvo.entidade_id, alvo.empresa, outroAmb, { motivo: "Nova demanda no mesmo ambiente", os_ids: ids }) });
  ok(x.error && /Surgiu outra/.test(x.error.message), "técnico: a O.S. emitida há pouco também precisa ser citada", x.error && x.error.message);
  x = await T.rpc("os_solicitar", { p_dados: dados(alvo.entidade_id, alvo.empresa, outroAmb, { motivo: "Nova demanda no mesmo ambiente", texto: "Quebrou de novo após a visita.", os_ids: await pars(alvo.entidade_id) }) });
  ok(!x.error, "técnico solicita citando todas as parecidas", x.error && x.error.message);
  // escola sem O.S. parecida: nada muda
  const livre = (await db.query("select e.id, (select nome from public.empresas where e.gre = any(gres) limit 1) emp from public.entidades e where not exists (select 1 from public.os o where o.entidade_id = e.id and o.status in ('Emitida','Stand by','Aguardando aprovação')) order by e.id limit 1")).rows[0];
  x = await G.rpc("os_solicitar", { p_dados: dados(livre.id, livre.emp, outroAmb) });
  ok(!x.error && (await db.query("select distinta from public.os where id = $1", [x.data.id])).rows[0].distinta === null, "escola sem O.S. parecida: emite sem perguntar", x.error && x.error.message);
  // edição sem mudar escola nem serviços: não pede de novo
  const ed = await G.rpc("os_editar", { p_id: alvo.id, p_dados: dados(alvo.entidade_id, alvo.empresa, mesmoAmb), p_obs: "Ajuste de prioridade no teste." });
  ok(!ed.error, "editar O.S. sem mudar escola nem serviços não pede declaração", ed.error && ed.error.message);
}

console.log(r.join("\n"));
console.log(`\n== banco (permissões e fluxo): ${r.length - falhas} OK, ${falhas} falha(s)`);
process.exitCode = falhas ? 1 : 0;
