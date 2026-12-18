// Gera a semente (dados FICTÍCIOS) da demonstração e dos testes: usuários, empresas, escolas, contratos e O.S.
// Determinística: a mesma data de referência gera sempre os mesmos dados. Datas relativas à referência,
// para que prazos "vencidos", "a vencer" e "no prazo" existam em qualquer dia em que a demo for gerada.
// Uso: import { gerarSemente } from './semente.mjs'; gerarSemente('2026-12-14') -> texto SQL
// Nenhum dado real (escolas, INEP, processos, pessoas) entra aqui: o repositório é público.

export const USUARIOS = [
  { id: "00000000-0000-4000-8000-000000000001", email: "gmap@demo", nome: "Ana Ribeiro", perfil: "gmap", admin: true },
  { id: "00000000-0000-4000-8000-000000000002", email: "gerencia@demo", nome: "Raquel Lopes", perfil: "gmap" },
  { id: "00000000-0000-4000-8000-000000000003", email: "tecnico@demo", nome: "Carlos Mendes", perfil: "tecnico" },
  { id: "00000000-0000-4000-8000-000000000004", email: "tecnico2@demo", nome: "Juliana Pires", perfil: "tecnico" },
  { id: "00000000-0000-4000-8000-000000000005", email: "diretoria@demo", nome: "Marina Alves", perfil: "consultivo", funcao: "Fiscal de contrato", empresas: ["CLASSE A"] },
  { id: "00000000-0000-4000-8000-000000000006", email: "classea@demo", nome: "João Pereira", perfil: "empresa", empresa: "CLASSE A" },
  { id: "00000000-0000-4000-8000-000000000007", email: "concretizar@demo", nome: "Paula Souza", perfil: "empresa", empresa: "CONCRETIZAR" },
  { id: "00000000-0000-4000-8000-000000000008", email: "pendente@demo", nome: "Pedido de Teste", perfil: "empresa", empresa: "CONCRETIZAR", situacao: "pendente" }
];
export const SENHA = "demo123456";

const GRES = {
  "1ª GRE": ["TERESINA", "ALTOS", "DEMERVAL LOBÃO"],
  "4ª GRE": ["CAMPO MAIOR", "COCAL DE TELHA"],
  "6ª GRE": ["PIRIPIRI", "PEDRO II"],
  "11ª GRE": ["PICOS", "OEIRAS"],
  "15ª GRE": ["FLORIANO", "AMARANTE"]
};
const EMPRESAS = [
  { nome: "CLASSE A", gres: ["1ª GRE", "4ª GRE", "6ª GRE"] },
  { nome: "CONCRETIZAR", gres: ["11ª GRE", "15ª GRE"] }
];
const SERV = ["MANUT. PREVENTIVA", "MANUT. CORRETIVA", "INSTALAÇÃO", "DESINSTALAÇÃO"];
const DIAS = { Urgente: 2, Alta: 10, Normal: 30 };

function prng(semente) { let s = semente >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const q = v => v === null || v === undefined ? "null" : typeof v === "number" || typeof v === "boolean" ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
const somaDias = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export function gerarSemente(hoje, total = 360) {
  const r = prng(20261214), pega = a => a[Math.floor(r() * a.length)], sql = [];
  sql.push("-- semente FICTÍCIA gerada por testes/demo/semente.mjs (referência " + hoje + ")");
  sql.push("update public.sistema_config set planilha_ativa = false, observar_planilha = false, pdf_obrigatorio_desde = " + q(somaDias(hoje, 3650)) + " where id = 1;");

  // usuários (o gatilho do Supabase cria o perfil "pendente"; depois aprovamos)
  USUARIOS.forEach(u => {
    const meta = { nome: u.nome, perfil: u.perfil, empresa: u.empresa || null, funcao: u.funcao || null, empresas: u.empresas || [], todas_empresas: false };
    sql.push(`insert into auth.users (id, email, raw_user_meta_data, demo_senha, created_at) values (${q(u.id)}, ${q(u.email)}, ${q(JSON.stringify(meta))}::jsonb, ${q(SENHA)}, ${q(somaDias(hoje, -40) + "T12:00:00Z")});`);
  });
  USUARIOS.forEach(u => {
    sql.push(`update public.perfis set nome = ${q(u.nome)}, situacao = ${q(u.situacao || "aprovado")}, funcao = ${q(u.funcao || null)}, empresas = ${u.empresas ? "array[" + u.empresas.map(q).join(",") + "]" : "'{}'"}, ` +
      `administrador = ${u.admin ? "true" : "false"}, decidido_em = ${u.situacao === "pendente" ? "null" : "now() - interval '30 days'"} where user_id = ${q(u.id)};`);
  });

  // empresas e escolas
  EMPRESAS.forEach(e => sql.push(`insert into public.empresas (nome, email, ativa, gres) values (${q(e.nome)}, ${q(e.nome.toLowerCase().replace(/\W+/g, "") + "@empresa.demo")}, true, array[${e.gres.map(q).join(",")}]) on conflict (nome) do nothing;`));
  const escolas = [];
  let n = 0;
  Object.entries(GRES).forEach(([gre, muns]) => muns.forEach(mun => {
    for (let i = 0; i < 6; i++) {
      n++;
      const e = { id: "E" + String(n).padStart(4, "0"), inep: String(22990000 + n), nome: `ESCOLA ESTADUAL MODELO ${String(n).padStart(3, "0")}`, gre, mun, zona: r() < 0.8 ? "Urbana" : "Rural" };
      escolas.push(e);
      sql.push(`insert into public.entidades (id, inep, nome, tipologia, tipo, municipio, gre, zona, endereco, ativo) values (${q(e.id)}, ${q(e.inep)}, ${q(e.nome)}, 'Escola', 'escola', ${q(mun)}, ${q(gre)}, ${q(e.zona)}, ${q("Rua Exemplo, " + n)}, true);`);
    }
  }));
  const empDe = gre => EMPRESAS.find(e => e.gres.includes(gre)).nome;

  // contratos fictícios (para Medição e Faturamento não ficarem vazios)
  EMPRESAS.forEach((e, k) => {
    const c = k + 1;
    sql.push(`insert into public.contratos (id, empresa, numero, processo_sei, documento_sei, ativo) values (${c}, ${q(e.nome)}, ${q(`00${c}/2026`)}, ${q(`00000.00000${c}/2026-00`)}, ${q(`10000${c}`)}, true);`);
    sql.push(`insert into public.contrato_periodos (id, contrato_id, inicio, fim, instrumento, documento_sei) values (${c}, ${c}, ${q(somaDias(hoje, -330))}, ${q(somaDias(hoje, 35))}, 'Contrato', ${q(`10000${c}`)});`);
    [["Serviço", 1, "Manutenção preventiva", "9.000 a 12.000", 180], ["Serviço", 2, "Manutenção corretiva", "9.000 a 12.000", 260], ["Serviço", 3, "Instalação", "18.000 a 24.000", 450], ["Peça", 1, "Capacitor", "9.000 a 12.000", 95]].forEach(([g, it, tipo, faixa, valor], j) => {
      const id = c * 10 + j + 1;
      sql.push(`insert into public.contrato_itens (id, contrato_id, grupo, item, tipo, faixa, unidade, ativo) values (${id}, ${c}, ${q(g)}, ${it}, ${q(tipo)}, ${q(faixa)}, 'Unidade', true);`);
      sql.push(`insert into public.item_precos (item_id, desde, valor, documento_sei) values (${id}, ${q(somaDias(hoje, -330))}, ${valor + c * 5}, ${q(`10000${c}`)});`);
      sql.push(`insert into public.item_quantidades (item_id, periodo_id, quantidade) values (${id}, ${c}, ${400 + j * 50});`);
    });
  });
  sql.push("select setval(pg_get_serial_sequence('public.contratos','id'), 10); select setval(pg_get_serial_sequence('public.contrato_periodos','id'), 10); select setval(pg_get_serial_sequence('public.contrato_itens','id'), 100);");

  // O.S.: histórico de ~13 meses, com todos os status e situações de prazo
  const ano = +hoje.slice(0, 4), seq = {};
  for (let i = 0; i < total; i++) {
    const e = pega(escolas), emp = r() < 0.9 ? empDe(e.gre) : pega(EMPRESAS).nome, prio = r() < 0.12 ? "Urgente" : r() < 0.35 ? "Alta" : "Normal";
    const idade = Math.floor(Math.pow(r(), 1.3) * 400);              // mais O.S. recentes
    const criada = somaDias(hoje, -idade), prazo = somaDias(criada, DIAS[prio]);
    const a = +criada.slice(0, 4); seq[a] = (seq[a] || 0) + 1; const numero = `${seq[a]}/${a}`;
    const nserv = r() < 0.8 ? 1 : 2, serv = []; while (serv.length < nserv) { const s = pega(SERV); if (!serv.includes(s)) serv.push(s); }
    const splits = r() < 0.06 ? null : 1 + Math.floor(Math.pow(r(), 2) * 14);
    let status = "Emitida", atend = null, motivo = null, standby = null, emat = null;
    const x = r();
    if (idade > 25 ? x < 0.72 : x < 0.25) { status = "Atendida"; atend = somaDias(criada, Math.min(idade, Math.floor(r() * (DIAS[prio] * 1.8)) + 1)); }
    // como na importação real: algumas O.S. vieram da planilha "Atendida" sem data de atendimento
    if (status === "Atendida" && idade > 60 && r() < 0.06) atend = null;
    else if (x < 0.8) { status = "Cancelada"; motivo = pega(["Demanda já estava atendida", "Demanda duplicada", "Erro no preenchimento"]); }
    else if (x < 0.84) { status = "Stand by"; standby = "Escola em reforma; aguardando liberação do ambiente."; }
    else if (idade <= 2 && r() < 0.4) status = "Aguardando aprovação";
    if (status === "Emitida" && r() < 0.15) emat = somaDias(hoje, 1 + Math.floor(r() * 6));
    const origem = pega(["sei", "redmine", "gerencia"]);
    const id = i + 1, legado = idade > 60;
    sql.push(`insert into public.os (id, chave, numero, empresa, status, prioridade, criada_em, prazo, atendida_em, splits, descricao, escola, entidade, entidade_id, inep, gre, municipio, zona, endereco, ` +
      `id_sei, origem, origem_num, motivo_cancelamento, standby_motivo, standby_por, legado, movimentada_em, solicitado_nome, solicitado_em, aprovado_nome, aprovado_em, atendido_nome, ` +
      `em_atend_desde, em_atend_previsao, em_atend_nome, vista_empresa_em) values (` +
      [id, q(numero), q(numero), q(emp), q(status), q(prio), q(criada), status === "Aguardando aprovação" ? "null" : q(prazo), q(atend), q(splits), q(serv.join(", ")), q(e.nome), q(e.nome), q(e.id), q(e.inep),
       q(e.gre), q(e.mun), q(e.zona), q("Rua Exemplo, " + e.id.slice(1)), q(origem === "sei" ? `00000.${String(100000 + id)}/${a}-00` : null), q(origem), q(origem === "redmine" ? String(50000 + id) : null),
       q(motivo), q(standby), standby ? q("empresa") : "null", legado, q((atend || criada) + "T13:00:00Z"), q("Carlos Mendes"), q(criada + "T12:00:00Z"),
       status === "Aguardando aprovação" ? "null" : q("Ana Ribeiro"), status === "Aguardando aprovação" ? "null" : q(criada + "T12:30:00Z"), q(status === "Atendida" && atend ? "João Pereira" : null),
       emat ? q(somaDias(hoje, -1) + "T14:00:00Z") : "null", q(emat), emat ? q("João Pereira") : "null", idade > 3 ? q(criada + "T18:00:00Z") : "null"].join(", ") + ");");
    sql.push(`insert into public.os_eventos (os_id, quando, quem_nome, perfil, acao, detalhe) values (${id}, ${q(criada + "T12:30:00Z")}, 'Ana Ribeiro', 'gmap', 'emitiu', ${q("Prazo " + prazo.split("-").reverse().join("/"))});`);
    if (atend) sql.push(`insert into public.os_eventos (os_id, quando, quem_nome, perfil, acao, detalhe) values (${id}, ${q(atend + "T16:00:00Z")}, 'João Pereira', 'empresa', 'registrou atendimento', ${q("Atendida em " + atend.split("-").reverse().join("/"))});`);
  }
  sql.push("select setval(pg_get_serial_sequence('public.os','id'), (select max(id) from public.os));");
  // ambientes fictícios (lista do modelo), para a comparação de ambientes entre O.S. parecidas
  sql.push("update public.os o set ambientes = jsonb_build_array(jsonb_build_object('ambiente', (select x->>'texto' from public.os_modelo m, jsonb_array_elements(m.ambientes) x where m.id = 1 order by x->>'texto' limit 1 offset (o.id % 3)), 'ident', 'Sala ' || (o.id % 6 + 1), 'splits', coalesce(o.splits, 1))) where o.id > 0;");
  // os eventos acima atualizam "movimentada_em" para agora; volta à data real de cada O.S.
  sql.push("update public.os set movimentada_em = (coalesce(atendida_em, criada_em)::timestamp + interval '13 hours') at time zone 'UTC' where id > 0;");
  void ano;
  return sql.join("\n") + "\n";
}
