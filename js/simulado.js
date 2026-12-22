/* ===========================================================================
   Simulados no formato da prova 101-500.
   - data/simulados/index.json: lista; data/simulados/<id>.json: as questões.
   - Questão compacta: { o: "103.1", p: "pergunta", a: [opções], r: 1, e: "explicação", c?: [código] }
       · r número            → uma alternativa correta
       · r lista de números  → "escolha N" (todas certas, nenhuma errada: tudo ou nada, como na LPI)
       · sem `a`, r lista de textos → digitar o comando (fill-in-the-blank)
   - Nada é corrigido antes de encerrar. O andamento fica salvo (Store) e pode
     ser retomado; o tempo continua correndo com a aba fechada, como na prova.
   =========================================================================== */
const Sim = (() => {
  const h = (...a) => Ex.h(...a), md = s => Ex.md(s), esc = s => Ex.esc(s);
  const $ = s => document.querySelector(s);
  let indice = null, prova = null, est = null, relogio = null;

  const tipoDe = q => !q.a ? 'lacuna' : Array.isArray(q.r) ? 'multipla' : 'unica';
  const limpa = s => (s || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/^\s*[$#]\s+/, '').replace(/\s+/g, ' ').trim();
  function certa(q, resp) {
    if (resp == null) return false;
    const t = tipoDe(q);
    if (t === 'unica') return resp === q.r;
    if (t === 'multipla') return resp.length === q.r.length && q.r.every(x => resp.includes(x));
    return q.r.map(limpa).includes(limpa(resp));
  }
  const respondida = r => r != null && !(Array.isArray(r) && !r.length) && !(typeof r === 'string' && !r.trim());

  /* A LPI não publica a conversão; ~65% de acerto costuma equivaler a 500.
     Interpolação em dois trechos: 0% → 200, 65% → 500, 100% → 800. */
  const nota = pct => Math.round(pct <= 65 ? 200 + 300 * pct / 65 : 500 + 300 * (pct - 65) / 35);

  async function carregarIndice() {
    if (!indice) indice = await (await fetch('data/simulados/index.json', { cache: 'no-store' })).json();
    return indice;
  }

  /* ------------------------------------------------------------ lista --- */
  async function lista() {
    pararRelogio();
    await carregarIndice();
    const m = $('#main');
    m.innerHTML = '';
    const w = h('div', 'wrap');
    const hero = h('div', 'hero');
    hero.innerHTML = `<h1>Simulados · LPIC-1 101-500</h1>
      <p>Mesmas regras da prova: questões de <b>uma alternativa</b>, de <b>várias</b>
      (<i>escolha DUAS</i>, valendo só se todas estiverem certas) e de <b>digitar o comando</b>,
      sem nenhuma correção até o fim e com o cronômetro correndo. A prova real tem
      <b>60 questões em 90 minutos</b>, com corte em <b>500</b> na escala de 200 a 800.</p>`;
    w.appendChild(hero);

    [['topico', 'Por tópico', 'Distribuição de questões proporcional aos pesos dos objetivos do tópico. 1,5 minuto por questão, o ritmo da prova.'],
     ['global', 'Provas completas', '60 questões, 90 minutos, exatamente a distribuição de pesos do exame 101-500. Os três não repetem questões entre si nem com os simulados por tópico.']]
      .forEach(([tipo, tit, sub]) => {
        const sec = h('section', 'sec');
        sec.appendChild(h('h2', null, tit));
        sec.appendChild(h('p', 'consigna', sub));
        const grid = h('div', 'grid-cards sim-grid');
        indice.simulados.filter(s => s.tipo === tipo).forEach(s => grid.appendChild(cartao(s)));
        sec.appendChild(grid);
        w.appendChild(sec);
      });
    m.appendChild(w);
    m.scrollTop = 0;
  }

  function cartao(s) {
    const hist = Store.getSimulados(s.id);
    const melhor = hist.length ? Math.max(...hist.map(x => x.nota)) : null;
    const andamento = Store.getAndamento(s.id);
    const c = h('div', 'card sim-card');
    c.style.borderTopColor = s.cor || 'var(--brand)';
    c.innerHTML = `<div class="c-num" style="color:${s.cor || 'var(--brand)'}">${esc(s.rotulo)}</div>
      <h3>${esc(s.titulo)}</h3>
      <div class="sim-meta mono">${s.questoes} questões · ${s.minutos} min</div>
      <p class="k-sub">${esc(s.descricao)}</p>
      <div class="sim-hist">${andamento ? '<span class="badge b-atual">em andamento</span>' : ''}
        ${melhor != null ? `<span class="badge ${melhor >= 500 ? 'b-ok' : 'b-ko'}">melhor nota ${melhor}</span>
        <span class="k-sub">${hist.length} tentativa${hist.length > 1 ? 's' : ''}</span>` : '<span class="k-sub">nunca feito</span>'}</div>`;
    c.onclick = () => abrir(s.id);
    return c;
  }

  /* ------------------------------------------------- tela de abertura --- */
  async function abrir(id) {
    pararRelogio();
    await carregarIndice();
    const meta = indice.simulados.find(s => s.id === id);
    try { prova = await (await fetch(`data/simulados/${id}.json`, { cache: 'no-store' })).json(); }
    catch (e) { App.toast('Não encontrei data/simulados/' + id + '.json'); return; }
    prova.meta = meta;

    const andamento = Store.getAndamento(id);
    const m = $('#main');
    m.innerHTML = '';
    const w = h('div', 'wrap');
    const box = h('section', 'sec');
    box.appendChild(h('div', 'sec-tag tag-prova', 'simulado'));
    box.appendChild(h('h2', null, esc(prova.titulo)));
    const porTop = {};
    prova.questoes.forEach(q => { const t = q.o.split('.')[0]; porTop[t] = (porTop[t] || 0) + 1; });
    const tipos = { unica: 0, multipla: 0, lacuna: 0 };
    prova.questoes.forEach(q => tipos[tipoDe(q)]++);
    box.appendChild(h('div', 'regras', `
      <ul>
        <li><b>${prova.questoes.length} questões</b> em <b>${prova.minutos} minutos</b>. Ao zerar o tempo, a prova é entregue como estiver.</li>
        <li>${tipos.unica} de uma alternativa, ${tipos.multipla} de várias (<i>escolha DUAS/TRÊS</i>: só vale com todas certas) e ${tipos.lacuna} de digitar o comando ou o caminho exato.</li>
        <li>Nas de digitar, escreva só o comando, sem prompt, como root (sem <code>sudo</code>). Maiúsculas e minúsculas contam.</li>
        <li>Nada é corrigido antes do fim. Use <b>Marcar para revisar</b> e o mapa de questões para voltar.</li>
        <li>Questões por tópico: ${Object.entries(porTop).sort().map(([t, n]) => `<b>${t}</b>: ${n}`).join(' · ')}.</li>
        <li>Corte de referência: <b>500</b> na escala de 200 a 800 (≈ 65% de acerto).</li>
      </ul>`));
    const act = h('div', 'actions');
    if (andamento) {
      const restante = Math.max(0, andamento.fim - Date.now());
      const b1 = h('button', 'btn', `Retomar (${fmtTempo(restante / 1000)} restantes)`);
      b1.onclick = () => iniciar(andamento);
      const b2 = h('button', 'btn ghost', 'Descartar e começar de novo');
      b2.onclick = () => { if (confirm('Descartar a tentativa em andamento?')) { Store.setAndamento(id, null); iniciar(null); } };
      act.append(b1, b2);
    } else {
      const b = h('button', 'btn', 'Começar a prova');
      b.onclick = () => iniciar(null);
      act.appendChild(b);
    }
    const v = h('button', 'btn ghost', '← Simulados');
    v.onclick = lista;
    act.appendChild(v);
    box.appendChild(act);

    const hist = Store.getSimulados(id);
    if (hist.length) {
      box.appendChild(h('h3', null, 'Tentativas anteriores'));
      box.appendChild(Ex.tabela({ cols: ['Data', 'Acertos', 'Nota', 'Tempo usado', 'Resultado'],
        linhas: hist.slice().reverse().map(x => [new Date(x.data).toLocaleString('pt-BR'), `${x.acertos}/${x.total}`, String(x.nota),
          fmtTempo(x.segundos), { v: x.nota >= 500 ? 'aprovado' : 'reprovado', cor: x.nota >= 500 ? 'ok' : 'ko' }]) }));
    }
    w.appendChild(box);
    m.appendChild(w);
    m.scrollTop = 0;
  }

  /* ------------------------------------------------------------ prova --- */
  function iniciar(salvo) {
    est = salvo || { id: prova.id, inicio: Date.now(), fim: Date.now() + prova.minutos * 60000, resp: {}, marcadas: [], atual: 0 };
    salvar();
    desenhar();
    pararRelogio();
    relogio = setInterval(tique, 1000);
    tique();
  }
  const salvar = () => Store.setAndamento(prova.id, est);
  function pararRelogio() { if (relogio) clearInterval(relogio); relogio = null; }
  function fmtTempo(s) {
    s = Math.max(0, Math.round(s));
    const hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
    return (hh ? hh + ':' + String(mm).padStart(2, '0') : String(mm)) + ':' + String(ss).padStart(2, '0');
  }
  function tique() {
    const el = $('#sim-relogio');
    if (!el) { pararRelogio(); return; }
    const rest = (est.fim - Date.now()) / 1000;
    el.textContent = fmtTempo(rest);
    el.classList.toggle('alerta', rest < 300);
    if (rest <= 0) { pararRelogio(); App.toast('Tempo esgotado: prova entregue.'); entregar(); }
  }

  function desenhar() {
    const m = $('#main');
    m.innerHTML = '';
    const w = h('div', 'wrap sim-prova');
    const n = prova.questoes.length, i = est.atual, q = prova.questoes[i];

    const barra = h('div', 'sim-barra');
    const feitas = prova.questoes.filter((_, k) => respondida(est.resp[k])).length;
    barra.innerHTML = `<span class="sim-tit">${esc(prova.titulo)}</span>
      <span class="k-sub mono">${feitas}/${n} respondidas</span><span class="spacer"></span>
      <span class="k-lab">TEMPO</span><span id="sim-relogio" class="sim-relogio mono"></span>`;
    w.appendChild(barra);

    const box = h('section', 'sec q');
    const t = tipoDe(q);
    box.appendChild(h('div', 'q-txt', `<span class="q-num">${String(i + 1).padStart(2, '0')}</span>` + md(q.p)));
    if (q.c) box.appendChild(Ex.codigo(q.c));

    if (t === 'lacuna') {
      const inp = h('input', 'sim-lacuna mono');
      inp.type = 'text'; inp.spellcheck = false; inp.autocomplete = 'off';
      inp.setAttribute('autocapitalize', 'off');
      inp.placeholder = 'digite a resposta';
      inp.value = est.resp[i] || '';
      inp.oninput = () => { est.resp[i] = inp.value; salvar(); atualizarMapa(); };
      inp.onkeydown = e => { if (e.key === 'Enter' && i < n - 1) ir(i + 1); };
      box.appendChild(inp);
      setTimeout(() => inp.focus(), 0);
    } else {
      const opts = h('div', 'opts');
      const multi = t === 'multipla';
      q.a.forEach((o, k) => {
        const el = h('div', 'opt' + (multi ? ' multi' : ''), `<span class="mark">${'ABCDEF'[k]}</span><span>${md(o)}</span>`);
        const sel = multi ? (est.resp[i] || []).includes(k) : est.resp[i] === k;
        if (sel) el.classList.add('sel');
        el.onclick = () => {
          if (multi) {
            const r = new Set(est.resp[i] || []);
            r.has(k) ? r.delete(k) : r.add(k);
            est.resp[i] = [...r].sort();
            el.classList.toggle('sel');
          } else {
            est.resp[i] = k;
            opts.querySelectorAll('.opt').forEach(x => x.classList.remove('sel'));
            el.classList.add('sel');
          }
          salvar(); atualizarMapa();
        };
        opts.appendChild(el);
      });
      box.appendChild(opts);
    }

    const act = h('div', 'actions');
    const ant = h('button', 'btn ghost', '← Anterior');
    ant.disabled = i === 0;
    ant.onclick = () => ir(i - 1);
    const marcada = est.marcadas.includes(i);
    const marcar = h('button', 'btn ghost' + (marcada ? ' marcada' : ''), marcada ? '★ Marcada para revisar' : '☆ Marcar para revisar');
    marcar.onclick = () => {
      est.marcadas = marcada ? est.marcadas.filter(x => x !== i) : est.marcadas.concat(i);
      salvar(); desenhar();
    };
    const prox = h('button', 'btn', i < n - 1 ? 'Próxima →' : 'Revisar e encerrar');
    prox.onclick = () => i < n - 1 ? ir(i + 1) : encerrar();
    act.append(ant, marcar, prox);
    box.appendChild(act);
    w.appendChild(box);

    /* mapa de questões */
    const mapa = h('section', 'sec');
    mapa.appendChild(h('div', 'k-lab', 'MAPA DA PROVA · respondida · ★ marcada · em branco'));
    const grade = h('div', 'sim-mapa');
    grade.id = 'sim-mapa';
    prova.questoes.forEach((_, k) => {
      const b = h('button', 'sim-cel', String(k + 1));
      b.onclick = () => ir(k);
      grade.appendChild(b);
    });
    mapa.appendChild(grade);
    const fim = h('div', 'actions');
    const enc = h('button', 'btn perigo', 'Encerrar prova');
    enc.onclick = encerrar;
    const sair = h('button', 'btn ghost', 'Sair (o tempo continua correndo)');
    sair.onclick = () => { pararRelogio(); lista(); };
    fim.append(enc, sair);
    mapa.appendChild(fim);
    w.appendChild(mapa);

    m.appendChild(w);
    atualizarMapa();
    tique();
  }
  function atualizarMapa() {
    const g = $('#sim-mapa');
    if (!g) return;
    [...g.children].forEach((b, k) => {
      b.className = 'sim-cel' + (respondida(est.resp[k]) ? ' resp' : '') + (est.marcadas.includes(k) ? ' marc' : '') + (k === est.atual ? ' atual' : '');
    });
    const feitas = prova.questoes.filter((_, k) => respondida(est.resp[k])).length;
    const t = document.querySelector('.sim-barra .k-sub');
    if (t) t.textContent = `${feitas}/${prova.questoes.length} respondidas`;
  }
  function ir(k) { est.atual = k; salvar(); desenhar(); $('#main').scrollTop = 0; }

  function encerrar() {
    const branco = prova.questoes.filter((_, k) => !respondida(est.resp[k])).length;
    const marc = est.marcadas.length;
    const msg = `Encerrar a prova?\n\n${branco ? branco + ' questão(ões) em branco.\n' : 'Todas respondidas.\n'}${marc ? marc + ' marcada(s) para revisar.\n' : ''}\nDepois de encerrar não dá para mudar as respostas.`;
    if (confirm(msg)) entregar();
  }

  /* --------------------------------------------------------- resultado --- */
  function entregar() {
    pararRelogio();
    const qs = prova.questoes;
    const acertos = qs.filter((q, k) => certa(q, est.resp[k])).length;
    const pct = 100 * acertos / qs.length;
    const r = { data: new Date().toISOString(), acertos, total: qs.length, nota: nota(pct),
      segundos: Math.min(prova.minutos * 60, (Date.now() - est.inicio) / 1000), resp: est.resp };
    Store.addSimulado(prova.id, r);
    Store.setAndamento(prova.id, null);
    resultado(r);
  }

  function resultado(r, soErradas) {
    const m = $('#main');
    m.innerHTML = '';
    const w = h('div', 'wrap');
    const qs = prova.questoes;
    const ok = r.nota >= 500;
    const hero = h('div', 'hero sim-res ' + (ok ? 'aprov' : 'reprov'));
    hero.innerHTML = `<div class="k-lab">${esc(prova.titulo)}</div>
      <h1>${r.nota} <small>/ 800</small> · ${ok ? 'APROVADO' : 'REPROVADO'}</h1>
      <p>${r.acertos} de ${r.total} certas (${Math.round(100 * r.acertos / r.total)}%) em ${fmtTempo(r.segundos)}.
      ${ok ? 'Acima do corte. Repita outro simulado em alguns dias para confirmar.' : 'Abaixo de 500. Veja abaixo os objetivos mais fracos e revise-os antes da próxima tentativa.'}
      <br><span class="k-sub">A nota é uma estimativa: a LPI não publica a conversão. Aqui, 65% de acerto equivale a 500.</span></p>`;
    w.appendChild(hero);

    /* desempenho por objetivo */
    const porObj = {};
    qs.forEach((q, k) => {
      const o = porObj[q.o] = porObj[q.o] || { c: 0, t: 0 };
      o.t++; if (certa(q, r.resp[k])) o.c++;
    });
    const sec = h('section', 'sec');
    sec.appendChild(h('h2', null, 'Desempenho por objetivo'));
    const linhas = Object.keys(porObj).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(id => {
      const o = porObj[id], p = Math.round(100 * o.c / o.t);
      return [`\`${id}\``, App.tituloObjetivo(id), `${o.c}/${o.t}`, { v: p + '%', cor: p >= 80 ? 'ok' : p >= 60 ? 'av' : 'ko' }];
    });
    sec.appendChild(Ex.tabela({ cols: ['Objetivo', 'Título', 'Acertos', '%'], linhas }));
    const fracos = Object.keys(porObj).filter(id => porObj[id].c / porObj[id].t < 0.6);
    if (fracos.length) sec.appendChild(h('div', 'aviso', md(`Revise primeiro: ${fracos.map(x => '`' + x + '`').join(', ')} (menos de 60%).`)));
    const act = h('div', 'actions');
    const b1 = h('button', 'btn', 'Refazer este simulado');
    b1.onclick = () => abrir(prova.id);
    const b2 = h('button', 'btn ghost', '← Todos os simulados');
    b2.onclick = lista;
    const b3 = h('button', 'btn ghost', soErradas ? 'Mostrar todas as questões' : 'Mostrar só as erradas');
    b3.onclick = () => resultado(r, !soErradas);
    act.append(b1, b2, b3);
    sec.appendChild(act);
    w.appendChild(sec);

    /* gabarito comentado */
    const rev = h('section', 'sec');
    rev.appendChild(h('h2', null, 'Gabarito comentado'));
    qs.forEach((q, k) => {
      const acertou = certa(q, r.resp[k]);
      if (soErradas && acertou) return;
      const box = h('div', 'q sim-rev ' + (acertou ? 'ok' : 'ko'));
      box.appendChild(h('div', 'q-txt', `<span class="q-num">${String(k + 1).padStart(2, '0')}</span><span class="badge">${q.o}</span> ` + md(q.p)));
      if (q.c) box.appendChild(Ex.codigo(q.c));
      const t = tipoDe(q), resp = r.resp[k];
      if (t === 'lacuna') {
        box.appendChild(h('div', 'sim-lac-res', `<span class="k-lab">SUA RESPOSTA</span> <code class="${acertou ? 'c-ok' : 'c-ko'}">${esc(resp && resp.trim() ? resp : '(em branco)')}</code>
          <br><span class="k-lab">ACEITAS</span> ${q.r.map(x => '<code>' + esc(x) + '</code>').join(' · ')}`));
      } else {
        const opts = h('div', 'opts');
        q.a.forEach((o, i) => {
          const correta = Array.isArray(q.r) ? q.r.includes(i) : q.r === i;
          const marcou = Array.isArray(resp) ? resp.includes(i) : resp === i;
          opts.appendChild(h('div', 'opt' + (correta ? ' good' : marcou ? ' bad' : ''), `<span class="mark">${'ABCDEF'[i]}</span><span>${md(o)}</span>`));
        });
        box.appendChild(opts);
        if (!respondida(resp)) box.appendChild(h('div', 'k-sub', 'em branco'));
      }
      box.appendChild(h('div', 'fb ' + (acertou ? 'ok' : 'ko'), md(q.e)));
      rev.appendChild(box);
    });
    w.appendChild(rev);
    m.appendChild(w);
    m.scrollTop = 0;
  }

  return { lista, abrir, tipoDe, certa, nota };
})();
