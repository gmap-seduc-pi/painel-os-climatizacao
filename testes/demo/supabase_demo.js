/* Demonstração do Painel de O.S.: substitui o supabase-js por um PostgreSQL que roda no navegador (PGlite).
   O banco é montado com as MESMAS migrações do Supabase (supabase/migrations), então as regras de acesso (RLS)
   e as funções são exatamente as de produção. Só login, armazenamento de arquivos e tempo real são simulados.
   Uso: window.DEMO_SQL = [stub, ...migrações, semente] e window.DEMO_PGLITE_URL (módulo ESM do PGlite).
   Também roda no Node (testes): exporta criarCliente(db). Não é usado no site de produção. */
(function (raiz) {
  "use strict";
  const IDENT = /^[a-z_][a-z0-9_]*$/;
  const ident = s => { if (!IDENT.test(s)) throw new Error("Nome inválido: " + s); return s; };

  // datas e números no mesmo formato que o Supabase devolve (JSON da API)
  const tsISO = s => { if (s == null) return s; let t = String(s).replace(" ", "T"); if (/[+-]\d\d$/.test(t)) t += ":00"; return t; };
  const PARSERS = { 1184: tsISO, 1114: s => s && String(s).replace(" ", "T"), 1082: s => s, 20: s => s == null ? s : Number(s), 1700: s => s == null ? s : Number(s) };

  function criarCliente(db, opcoes) {
    opcoes = opcoes || {};
    const guardar = opcoes.sessao || {
      ler() { try { return JSON.parse(sessionStorage.getItem("demo-sessao")); } catch (e) { return null; } },
      gravar(s) { try { s ? sessionStorage.setItem("demo-sessao", JSON.stringify(s)) : sessionStorage.removeItem("demo-sessao"); } catch (e) {} }
    };
    const pronto = Promise.resolve(opcoes.pronto);
    const ouvintes = [];
    const arquivos = new Map();
    let funcs = null;

    const erro = e => ({ message: (e && e.message) || String(e), code: e && e.code, details: e && e.detail || null, hint: e && e.hint || null });
    const uid = () => { const s = guardar.ler(); return s && s.user ? s.user.id : null; };

    // executa como o usuário logado (role authenticated + auth.uid()), igual ao PostgREST
    async function comoUsuario(sql, params, quem) {
      await pronto;
      const u = quem === undefined ? uid() : quem;
      return db.transaction(async tx => {
        await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [u || ""]);
        await tx.exec("set local role " + (u ? "authenticated" : "anon"));
        return tx.query(sql, params || [], { parsers: PARSERS });
      });
    }
    async function comoDono(sql, params) { await pronto; return db.query(sql, params || [], { parsers: PARSERS }); }

    async function carregarFuncs() {
      if (funcs) return funcs;
      const r = await comoDono(`select p.proname as nome, p.pronargs as n, coalesce(p.proargnames, '{}') as nomes, coalesce(p.proargmodes::text[], '{}') as modos,
          (select array_agg(format_type(t, null) order by i) from unnest(p.proargtypes) with ordinality as x(t, i)) as tipos,
          p.proretset as varios, format_type(p.prorettype, null) as ret, (select typtype from pg_type where oid = p.prorettype) as rtyp
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`);
      funcs = {};
      r.rows.forEach(f => {
        const entrada = f.modos.length ? f.nomes.filter((_, i) => ["i", "b", "v"].includes(f.modos[i])) : f.nomes.slice(0, f.n);
        const tipos = {}; entrada.forEach((nm, i) => { tipos[nm] = (f.tipos || [])[i]; });
        (funcs[f.nome] = funcs[f.nome] || []).push({ tipos, varios: f.varios, ret: f.ret, tabela: f.rtyp === "c" || f.ret === "record" || f.modos.includes("t") });
      });
      return funcs;
    }

    async function rpc(nome, args) {
      try {
        const fs = (await carregarFuncs())[nome];
        if (!fs) return { data: null, error: { message: `Could not find the function public.${nome}`, code: "PGRST202" } };
        args = args || {};
        const f = fs.find(x => Object.keys(args).every(k => k in x.tipos)) || fs[0];
        const ks = Object.keys(args), vals = ks.map(k => {
          const v = args[k], t = f.tipos[k] || "";
          return v != null && /json/.test(t) ? JSON.stringify(v) : v;
        });
        const lista = ks.map((k, i) => `${ident(k)} => $${i + 1}::${f.tipos[k] || "text"}`).join(", ");
        if (f.ret === "void") { await comoUsuario(`select public.${ident(nome)}(${lista})`, vals); return { data: null, error: null }; }
        if (f.tabela) {
          const r = await comoUsuario(`select * from public.${ident(nome)}(${lista})`, vals);
          return { data: f.varios ? r.rows : (r.rows[0] || null), error: null };
        }
        const r = await comoUsuario(`select public.${ident(nome)}(${lista}) as r`, vals);
        return { data: f.varios ? r.rows.map(x => x.r) : (r.rows[0] ? r.rows[0].r : null), error: null };
      } catch (e) { return { data: null, error: erro(e) }; }
    }

    // consultas em tabela: from("x").select().eq()...  (subconjunto usado pelo painel)
    function from(tabela) {
      const q = { tabela: ident(tabela), op: "select", cols: "*", filtros: [], ordem: [], lim: null, off: null, um: null, vals: null };
      const p = [];
      const add = v => { p.push(v); return "$" + p.length; };
      const col = c => ident(c);
      const b = {
        select(c) { if (q.op === "select") q.cols = c || "*"; else q.ret = true; return b; },
        eq(c, v) { q.filtros.push(v === null ? `${col(c)} is null` : `${col(c)} = ${add(v)}`); return b; },
        neq(c, v) { q.filtros.push(`${col(c)} is distinct from ${add(v)}`); return b; },
        gt(c, v) { q.filtros.push(`${col(c)} > ${add(v)}`); return b; },
        gte(c, v) { q.filtros.push(`${col(c)} >= ${add(v)}`); return b; },
        lt(c, v) { q.filtros.push(`${col(c)} < ${add(v)}`); return b; },
        lte(c, v) { q.filtros.push(`${col(c)} <= ${add(v)}`); return b; },
        is(c, v) { q.filtros.push(`${col(c)} is ${v === null ? "null" : v ? "true" : "false"}`); return b; },
        in(c, arr) { const a = (arr || []).map(add); q.filtros.push(a.length ? `${col(c)} in (${a.join(",")})` : "false"); return b; },
        match(o) { Object.entries(o).forEach(([c, v]) => b.eq(c, v)); return b; },
        order(c, o) { q.ordem.push(`${col(c)} ${o && o.ascending === false ? "desc" : "asc"}${o && o.nullsFirst ? " nulls first" : ""}`); return b; },
        range(a, z) { q.off = a; q.lim = z - a + 1; return b; },
        limit(n) { q.lim = n; return b; },
        single() { q.um = "single"; return b; },
        maybeSingle() { q.um = "maybe"; return b; },
        insert(v) { q.op = "insert"; q.vals = Array.isArray(v) ? v : [v]; return b; },
        upsert(v) { q.op = "insert"; q.upsert = true; q.vals = Array.isArray(v) ? v : [v]; return b; },
        update(v) { q.op = "update"; q.vals = v; return b; },
        delete() { q.op = "delete"; return b; },
        then(ok, falha) { return executar().then(ok, falha); }
      };
      const onde = () => q.filtros.length ? " where " + q.filtros.join(" and ") : "";
      async function executar() {
        try {
          let sql;
          if (q.op === "select") {
            const cols = q.cols.trim() === "*" ? "*" : q.cols.split(",").map(s => col(s.trim())).join(", ");
            sql = `select ${cols} from public.${q.tabela}${onde()}${q.ordem.length ? " order by " + q.ordem.join(", ") : ""}` +
                  (q.lim != null ? ` limit ${+q.lim}` : "") + (q.off != null ? ` offset ${+q.off}` : "");
          } else if (q.op === "insert") {
            const cs = [...new Set(q.vals.flatMap(o => Object.keys(o)))].map(col);
            const linhas = q.vals.map(o => "(" + cs.map(c => o[c] === undefined ? "default" : add(o[c] !== null && typeof o[c] === "object" && !Array.isArray(o[c]) ? JSON.stringify(o[c]) : o[c])).join(", ") + ")");
            sql = cs.length ? `insert into public.${q.tabela} (${cs.join(", ")}) values ${linhas.join(", ")}` : `insert into public.${q.tabela} default values`;
            if (q.upsert) sql += " on conflict do nothing";
            if (q.ret) sql += " returning *";
          } else if (q.op === "update") {
            const sets = Object.entries(q.vals).map(([c, v]) => `${col(c)} = ${add(v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v)}`);
            sql = `update public.${q.tabela} set ${sets.join(", ")}${onde()}` + (q.ret ? " returning *" : "");
          } else {
            sql = `delete from public.${q.tabela}${onde()}` + (q.ret ? " returning *" : "");
          }
          const r = await comoUsuario(sql, p);
          let data = q.op === "select" || q.ret ? r.rows : null;
          if (q.um) {
            if (data.length > 1 || (q.um === "single" && !data.length)) return { data: null, error: { message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116" } };
            data = data[0] || null;
          }
          return { data, error: null, count: null, status: 200 };
        } catch (e) { return { data: null, error: erro(e) }; }
      }
      return b;
    }

    const avisar = (ev, s) => ouvintes.forEach(f => { try { f(ev, s); } catch (e) {} });
    const sessaoDe = u => u ? { access_token: "demo", user: { id: u.id, email: u.email, user_metadata: u.raw_user_meta_data || {} } } : null;

    const auth = {
      async getSession() { await pronto; return { data: { session: sessaoDe((guardar.ler() || {}).user) }, error: null }; },
      onAuthStateChange(f) { ouvintes.push(f); return { data: { subscription: { unsubscribe() { const i = ouvintes.indexOf(f); if (i >= 0) ouvintes.splice(i, 1); } } } }; },
      async signInWithPassword({ email, password }) {
        const r = await comoDono("select id, email, raw_user_meta_data from auth.users where lower(email) = lower($1) and demo_senha = $2", [String(email || "").trim(), password || ""]);
        if (!r.rows.length) return { data: { session: null, user: null }, error: { message: "Invalid login credentials", status: 400 } };
        await comoDono("update auth.users set last_sign_in_at = now() where id = $1", [r.rows[0].id]);
        guardar.gravar({ user: { id: r.rows[0].id, email: r.rows[0].email, raw_user_meta_data: r.rows[0].raw_user_meta_data } });
        const s = sessaoDe(guardar.ler().user); avisar("SIGNED_IN", s);
        return { data: { session: s, user: s.user }, error: null };
      },
      async signUp({ email, password, options }) {
        try {
          const ja = await comoDono("select 1 from auth.users where lower(email) = lower($1)", [email]);
          if (ja.rows.length) return { data: null, error: { message: "User already registered" } };
          const r = await comoDono("insert into auth.users (email, raw_user_meta_data, demo_senha) values ($1, $2::jsonb, $3) returning id, email",
            [String(email).trim(), JSON.stringify((options && options.data) || {}), password]);
          return { data: { user: r.rows[0], session: null }, error: null };
        } catch (e) { return { data: null, error: erro(e) }; }
      },
      async signOut() { guardar.gravar(null); avisar("SIGNED_OUT", null); return { error: null }; },
      async resetPasswordForEmail() { await pronto; return { data: {}, error: null }; },
      async updateUser(v) {
        const u = uid(); if (!u) return { data: null, error: { message: "Not logged in" } };
        if (v && v.password) await comoDono("update auth.users set demo_senha = $2 where id = $1", [u, v.password]);
        return { data: { user: { id: u } }, error: null };
      }
    };

    const storage = {
      from(bucket) {
        return {
          async upload(caminho, blob) {
            try {
              await comoDono("insert into storage.objects (bucket_id, name, owner) values ($1, $2, $3)", [bucket, caminho, uid()]);
              arquivos.set(bucket + "/" + caminho, blob); return { data: { path: caminho }, error: null };
            } catch (e) { return { data: null, error: erro(e) }; }
          },
          async createSignedUrl(caminho) {
            const b = arquivos.get(bucket + "/" + caminho);
            if (!b) return { data: null, error: { message: "Na demonstração, só os PDFs enviados nesta sessão ficam disponíveis." } };
            return { data: { signedUrl: URL.createObjectURL(b) }, error: null };
          },
          async download(caminho) {
            const b = arquivos.get(bucket + "/" + caminho);
            return b ? { data: b, error: null } : { data: null, error: { message: "Arquivo não disponível na demonstração." } };
          }
        };
      }
    };

    // tempo real: na demonstração não há outros usuários conectados
    const canal = { on() { return canal; }, subscribe(f) { if (typeof f === "function") setTimeout(() => f("SUBSCRIBED"), 0); return canal; }, unsubscribe() {} };

    return { from, rpc, auth, storage, channel: () => canal, removeChannel() {}, _db: db, _comoUsuario: comoUsuario };
  }

  // ---- navegador: monta o banco (com as migrações embutidas) e expõe window.supabase ----
  if (typeof window !== "undefined" && window.DEMO_SQL) {
    const VERSAO = window.DEMO_VERSAO || "x";
    const NOME = "painel-os-demo-" + VERSAO;
    let db;
    const pronto = (async () => {
      const { PGlite } = await import(window.DEMO_PGLITE_URL);
      // baixa os arquivos do PGlite aqui, com endereços em texto: em visualizadores que intermediam a rede
      // (como a pré-visualização do app do Claude), o PGlite falha ao buscá-los sozinho com objetos URL.
      const base = window.DEMO_PGLITE_URL.replace(/[^/]*$/, "");
      const baixa = async n => { const r = await fetch(base + n); if (!r.ok) throw new Error("Falha ao baixar " + n + " (" + r.status + ")"); return r; };
      const [pgliteWasmModule, initdbWasmModule, fsBundle] = await Promise.all([
        baixa("pglite.wasm").then(r => r.arrayBuffer()).then(b => WebAssembly.compile(b)),
        baixa("initdb.wasm").then(r => r.arrayBuffer()).then(b => WebAssembly.compile(b)),
        baixa("pglite.data").then(r => r.blob())
      ]);
      const opc = { pgliteWasmModule, initdbWasmModule, fsBundle };
      const montar = async d => {
        const ja = await d.query("select to_regclass('public.os') is not null as ok");
        if (!ja.rows[0].ok) { await d.exec("set timezone = 'UTC'"); for (const s of window.DEMO_SQL) await d.exec(s); }
        await d.exec("set timezone = 'UTC'");
        return d;
      };
      try { db = await montar(await PGlite.create("idb://" + NOME, opc)); }   // guarda as mudanças entre recarregamentos
      catch (e) { console.warn("Demonstração sem IndexedDB; os dados voltam ao início ao recarregar.", e); db = await montar(await PGlite.create(opc)); }
      return db;
    })();
    pronto.catch(e => { document.body.insertAdjacentHTML("afterbegin", `<div style="padding:16px;background:#fde8e4;color:#8a1c0b">Não foi possível iniciar a demonstração: ${String(e && e.message || e)}</div>`); });
    const cliente = criarCliente({ query: (...a) => pronto.then(d => d.query(...a)), transaction: f => pronto.then(d => d.transaction(f)) }, { pronto });
    window.supabase = { createClient: () => cliente };
    window.DEMO = {
      pronto, cliente,
      async reiniciar() {
        try { sessionStorage.removeItem("demo-sessao"); } catch (e) {}
        try { (await pronto).close(); } catch (e) {}
        await new Promise(r => { const q = indexedDB.deleteDatabase("/pglite/" + NOME); q.onsuccess = q.onerror = q.onblocked = () => r(); });
        location.reload();
      }
    };
  }
  if (typeof module !== "undefined") module.exports = { criarCliente, PARSERS };
})(typeof window !== "undefined" ? window : globalThis);
