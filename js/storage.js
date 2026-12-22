/* Progresso e anotações, persistidos em localStorage. */
const Store = (() => {
  const KEY = 'lpic1.101-500.v1';

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; }
    catch { return {}; }
  }
  function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }

  let data = load();
  if (!data.secoes)  data.secoes  = {};   // "103.1/s4"  -> {score, total, data}
  if (!data.textos)  data.textos  = {};   // "103.1/s17" -> anotações livres
  if (!data.cesta)   data.cesta   = {};   // "103.1"     -> [comandos marcados p/ revisar]
  if (!data.tema)    data.tema    = 'claro';
  if (!data.sims)    data.sims    = {};   // "g1" -> [{data, acertos, total, nota, segundos, resp}]
  if (!data.simAnd)  data.simAnd  = {};   // "g1" -> tentativa em andamento

  return {
    /* --- seções --- */
    setScore(objId, secId, score, total) {
      data.secoes[objId + '/' + secId] = { score, total, data: new Date().toISOString() };
      save(data);
    },
    getScore(objId, secId) {
      return data.secoes[objId + '/' + secId] || null;
    },

    /* --- anotações --- */
    setTexto(objId, secId, texto) { data.textos[objId + '/' + secId] = texto; save(data); },
    getTexto(objId, secId) { return data.textos[objId + '/' + secId] || ''; },

    /* --- cesta de revisão --- */
    setCesta(objId, itens) { data.cesta[objId] = itens; save(data); },
    getCesta(objId) { return data.cesta[objId] || []; },

    /* --- tema --- */
    getTema() { return data.tema; },
    setTema(t) { data.tema = t; save(data); },

    /* --- estatísticas --- */
    objetivoStats(objId, secIds) {
      let feitas = 0, pts = 0, tot = 0;
      secIds.forEach(id => {
        const s = data.secoes[objId + '/' + id];
        if (s) { feitas++; pts += s.score; tot += s.total; }
      });
      return { feitas, de: secIds.length, pct: tot ? Math.round(100 * pts / tot) : null };
    },
    /* quantas seções já corrigidas em um objetivo (sem precisar da lista de ids) */
    secoesFeitas(objId) {
      return Object.keys(data.secoes).filter(k => k.startsWith(objId + '/')).length;
    },
    /* acerto médio de um objetivo */
    acerto(objId) {
      let p = 0, t = 0;
      Object.entries(data.secoes).forEach(([k, v]) => {
        if (k.startsWith(objId + '/')) { p += v.score; t += v.total; }
      });
      return t ? Math.round(100 * p / t) : null;
    },

    /* --- simulados --- */
    getSimulados(id) { return data.sims[id] || []; },
    addSimulado(id, r) { (data.sims[id] = data.sims[id] || []).push(r); save(data); },
    getAndamento(id) { return data.simAnd[id] || null; },
    setAndamento(id, v) { if (v) data.simAnd[id] = v; else delete data.simAnd[id]; save(data); },

    exportAll() { return JSON.parse(JSON.stringify(data)); },
    reset() { data = { secoes: {}, textos: {}, cesta: {}, sims: {}, simAnd: {}, tema: data.tema }; save(data); }
  };
})();
