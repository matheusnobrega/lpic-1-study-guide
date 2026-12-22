/* Roteador e renderização do percurso. */
const App = (() => {
  let cur = null;        // curriculo.json
  let obj = null;        // objetivo carregado
  let etapa = 0;         // índice da seção atual
  let corrigir = null;

  const $ = s => document.querySelector(s);
  const h = Ex.h;

  /* ---------------------------------------------------------- início --- */
  async function init() {
    aplicarTema(Store.getTema());

    try {
      cur = await (await fetch('data/curriculo.json', { cache: 'no-store' })).json();
    } catch (e) {
      $('#main').innerHTML = `<div class="wrap"><div class="warn-box">
        <b>Não consegui carregar <code>data/curriculo.json</code>.</b><br>
        Você provavelmente abriu o arquivo com duplo clique (<code>file://</code>),
        e o navegador bloqueia <code>fetch</code> nesse protocolo.<br><br>
        Rode <code>iniciar.ps1</code> na raiz do projeto e abra
        <code>http://localhost:8010</code>.</div></div>`;
      return;
    }

    sumario();
    $('#btn-sim').onclick = simulados;
    $('#btn-menu').onclick = () => $('#sidebar').classList.toggle('hidden');
    $('#btn-tema').onclick = () => {
      const novo = document.documentElement.dataset.tema === 'claro' ? 'escuro' : 'claro';
      aplicarTema(novo);
      Store.setTema(novo);
    };
    $('#btn-reset').onclick = () => {
      if (confirm('Zerar todo o progresso e as anotações salvas?')) { Store.reset(); location.reload(); }
    };

    document.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' && obj && etapa < obj.secoes.length - 1) { etapa++; render(); }
      if (e.key === 'ArrowLeft' && obj && etapa > 0) { etapa--; render(); }
    });

    atualizarGlobal();
    inicio();
  }

  function simulados() { obj = null; atualizarPastilhas(); Sim.lista(); }
  function tituloObjetivo(id) { const o = acharObjetivo(id); return o ? o.titulo : ''; }

  function aplicarTema(t) { document.documentElement.dataset.tema = t || 'claro'; }

  /* --------------------------------------------------------- sumário --- */
  function sumario() {
    const nav = $('#sumario');
    nav.innerHTML = '';

    cur.topicos.forEach(t => {
      const head = h('div', 't-head');
      const num = h('div', 't-num', String(t.num));
      num.style.background = t.cor;
      head.append(num, h('div', 't-title', t.titulo));
      head.appendChild(h('div', 't-meta', 'peso ' + t.peso));
      const caret = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      caret.setAttribute('viewBox', '0 0 24 24');
      caret.setAttribute('class', 't-caret');
      caret.innerHTML = '<path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
      head.appendChild(caret);

      const body = h('div', 't-body');
      t.objetivos.forEach(o => {
        const it = h('div', 'o-item' + (o.pronto ? '' : ' bloqueado'));
        it.dataset.id = o.id;
        it.append(
          h('span', 'pastilha'),
          h('span', 'cod', o.id),
          h('span', 'nom', o.titulo),
          h('span', 'peso', String(o.peso))
        );
        it.onclick = () => o.pronto ? abrir(t, o) : pedirGeracao(t, o);
        body.appendChild(it);
      });

      head.onclick = () => { body.classList.toggle('open'); head.classList.toggle('open'); };
      nav.append(head, body);
      if (t.num === 103) { body.classList.add('open'); head.classList.add('open'); }
    });

    atualizarPastilhas();
  }

  function atualizarPastilhas() {
    document.querySelectorAll('.o-item').forEach(it => {
      const id = it.dataset.id;
      const feitas = Store.secoesFeitas(id);
      const o = acharObjetivo(id);
      it.classList.toggle('parcial', feitas > 0);
      it.classList.toggle('concluido', !!(o && o.secoes && feitas >= o.secoes));
      if (o && o.secoes && feitas >= o.secoes) it.classList.remove('parcial');
      it.classList.toggle('ativo', !!obj && obj.id === id);
    });
  }

  function acharObjetivo(id) {
    for (const t of cur.topicos) {
      const o = t.objetivos.find(x => x.id === id);
      if (o) return o;
    }
    return null;
  }

  function atualizarGlobal() {
    const todos = cur.topicos.flatMap(t => t.objetivos);
    const feitos = todos.filter(o => Store.secoesFeitas(o.id) > 0).length;
    const pct = Math.round(100 * feitos / todos.length);
    $('#global-progress .gprog-bar i').style.width = pct + '%';
    $('#global-progress .gprog-txt').textContent = feitos + '/' + todos.length;
  }

  /* ------------------------------------------------------------ home --- */
  function inicio() {
    obj = null;
    atualizarPastilhas();
    const m = $('#main');
    m.innerHTML = '';
    const w = h('div', 'wrap');

    const hero = h('div', 'hero');
    hero.innerHTML = `<h1>LPIC-1 · Exame 101-500</h1>
      <p>Treino interativo dos 23 objetivos do exame. Cada objetivo mistura ficha de
      conceito, questões de múltipla escolha, <b>digitação de comando</b> no formato
      <i>fill-in-the-blank</i>, previsão de saída e um <b>terminal simulado</b> onde você
      executa as tarefas de verdade. O progresso fica salvo no navegador.</p>`;
    w.appendChild(hero);

    /* KPIs */
    const todos = cur.topicos.flatMap(t => t.objetivos);
    const prontos = todos.filter(o => o.pronto).length;
    const iniciados = todos.filter(o => Store.secoesFeitas(o.id) > 0).length;
    const acertos = todos.map(o => Store.acerto(o.id)).filter(x => x != null);
    const media = acertos.length ? Math.round(acertos.reduce((a, b) => a + b, 0) / acertos.length) : null;
    const pesoFeito = todos.filter(o => Store.secoesFeitas(o.id) > 0).reduce((a, o) => a + o.peso, 0);

    const kpis = h('div', 'kpis');
    [
      ['OBJETIVOS PRONTOS', `${prontos}/${todos.length}`, 'conteúdo gerado no app'],
      ['INICIADOS', `${iniciados}`, 'ao menos uma seção corrigida'],
      ['PESO COBERTO', `${pesoFeito}/60`, 'peso ≈ nº de questões na prova'],
      ['ACERTO MÉDIO', media == null ? '—' : media + '%', 'mire ≥ 80% antes da prova']
    ].forEach(([lab, val, sub]) => {
      const k = h('div', 'kpi');
      k.append(h('div', 'k-lab', lab), h('div', 'k-val', val), h('div', 'k-sub', sub));
      kpis.appendChild(k);
    });
    w.appendChild(kpis);

    /* simulados */
    const simBox = h('div', 'hero sim-chamada');
    simBox.innerHTML = `<div><div class="k-lab">SIMULADOS NO FORMATO DA PROVA</div>
      <p>4 provas por tópico e 3 provas completas de 60 questões em 90 minutos, com
      cronômetro, questões de várias respostas e de digitar o comando, e nota de 200 a 800.</p></div>`;
    const bSim = h('button', 'btn', 'Abrir simulados →');
    bSim.onclick = simulados;
    simBox.appendChild(bSim);
    w.appendChild(simBox);

    /* cobertura por tópico */
    const painel = h('div', 'hero');
    painel.style.paddingTop = '14px';
    painel.appendChild(h('div', 'k-lab', 'COBERTURA POR TÓPICO (PESO ESTUDADO ÷ PESO TOTAL)'));
    const barras = h('div', 'barras');
    barras.style.marginTop = '8px';
    const cores = ['var(--g1)', 'var(--g2)', 'var(--g3)', 'var(--g4)'];
    cur.topicos.forEach((t, i) => {
      const pf = t.objetivos.filter(o => Store.secoesFeitas(o.id) > 0).reduce((a, o) => a + o.peso, 0);
      const row = h('div', 'barra-row');
      row.appendChild(h('div', 'bl', String(t.num)));
      const track = h('div', 'barra-track');
      const fill = h('i');
      fill.style.width = Math.round(100 * pf / t.peso) + '%';
      fill.style.background = cores[i % cores.length];
      track.appendChild(fill);
      row.appendChild(track);
      row.appendChild(h('div', 'bv', `${pf}/${t.peso}`));
      barras.appendChild(row);
    });
    painel.appendChild(barras);
    w.appendChild(painel);

    /* cartões */
    const grid = h('div', 'grid-cards');
    cur.topicos.forEach(t => {
      const c = h('div', 'card');
      c.style.borderTopColor = t.cor;
      c.innerHTML =
        `<div class="c-num" style="color:${t.cor}">TÓPICO ${t.num} · PESO ${t.peso} · ${Math.round(100 * t.peso / 60)}% DA PROVA</div>
         <h3>${Ex.esc(t.titulo)}</h3>
         <ul>${t.objetivos.map(o =>
           `<li><code>${o.id}</code> ${Ex.esc(o.titulo)}${o.pronto ? '' : ' <i>(a gerar)</i>'}</li>`).join('')}</ul>`;
      c.onclick = () => {
        const o = t.objetivos.find(x => x.pronto) || t.objetivos[0];
        o.pronto ? abrir(t, o) : pedirGeracao(t, o);
      };
      grid.appendChild(c);
    });
    w.appendChild(grid);

    m.appendChild(w);
  }

  /* ------------------------------------------------- abrir um objetivo -- */
  async function abrir(t, o) {
    try {
      obj = await (await fetch('data/' + o.id + '.json', { cache: 'no-store' })).json();
    } catch (e) {
      toast('Conteúdo não encontrado: data/' + o.id + '.json');
      return;
    }
    obj.topicoNum = t.num;
    obj.topicoTitulo = t.titulo;
    etapa = 0;
    atualizarPastilhas();
    render();
    if (window.innerWidth <= 860) $('#sidebar').classList.add('hidden');
  }

  function pedirGeracao(t, o) {
    const p =
`Gere o conteúdo interativo do objetivo ${o.id} — "${o.titulo}" (tópico ${t.num}, peso ${o.peso})
da LPIC-1 exame 101-500, no app em C:\\Users\\matheusd\\lpic-1\\app.

Siga exatamente o formato de app/data/103.1.json (mesmos tipos de seção:
ficha, qcmserie, vf, comando, saida, associacao, classificar, ordenar,
lacunas, terminal, anotacao, revisao), salve em app/data/${o.id}.json
e marque "pronto": true para esse objetivo em app/data/curriculo.json,
preenchendo também "secoes" com o número de seções criadas.

Utilitários que a prova cita neste objetivo: ${(o.utilitarios || []).join(', ') || '(ver objetivos oficiais da LPI)'}.

Requisitos: explicações completas em português, com a saída real dos comandos,
as pegadinhas clássicas de prova, e pelo menos uma seção "comando"
(fill-in-the-blank) e uma "terminal" com tarefas verificáveis. Se algum comando
novo precisar existir no shell simulado, acrescente em app/js/shell.js.`;
    navigator.clipboard.writeText(p).then(() =>
      toast('Instrução copiada. Cole no chat para gerar este objetivo.'));
  }

  /* --------------------------------------------------- render da etapa -- */
  function render() {
    const m = $('#main');
    m.innerHTML = '';
    const w = h('div', 'wrap');

    /* cabeçalho */
    const head = h('div', 'o-header');
    head.innerHTML =
      `<div class="kicker">Tópico ${obj.topicoNum} · ${Ex.esc(obj.topicoTitulo)} · peso ${obj.peso}</div>
       <h1>${Ex.esc(obj.id)} — ${Ex.esc(obj.titulo)}</h1>`;

    if (obj.utilitarios?.length) {
      const chips = h('div', 'chips');
      chips.appendChild(h('span', 'k-lab', 'COMANDOS COBRADOS&nbsp;'));
      obj.utilitarios.forEach(u => chips.appendChild(h('span', 'chip-util', Ex.esc(u))));
      head.appendChild(chips);
    }

    const ob = h('div', 'objetivos');
    ob.innerHTML = '<h4>Você precisa saber</h4><ul>' +
      obj.objetivos.map(o => '<li>' + Ex.md(o) + '</li>').join('') + '</ul>';
    head.appendChild(ob);
    w.appendChild(head);

    /* passo a passo */
    const steps = h('div', 'steps');
    obj.secoes.forEach((s, i) => {
      const st = h('div', 'step' +
        (i === etapa ? ' atual' : '') +
        (Store.getScore(obj.id, s.id) ? ' feito' : ''), String(i + 1));
      st.title = `${s.titulo} (${s.tipo})`;
      st.onclick = () => { etapa = i; render(); };
      steps.appendChild(st);
    });
    w.appendChild(steps);

    /* seção atual */
    const sec = obj.secoes[etapa];
    const box = h('section', 'sec');
    box.appendChild(h('div', 'sec-tag tag-' + (sec.competencia || 'conceito'),
      sec.competencia || 'conceito'));
    box.appendChild(h('h2', null, Ex.md(sec.titulo)));
    if (sec.consigna) box.appendChild(h('p', 'consigna', Ex.md(sec.consigna)));

    const zona = h('div');
    box.appendChild(zona);

    const ctx = { objId: obj.id, objTitulo: obj.titulo, topico: obj.topicoNum };
    corrigir = Ex.rendre(sec, zona, ctx);

    /* ações */
    const act = h('div', 'actions');
    const bCorr = h('button', 'btn', sec.tipo === 'ficha' ? 'Li e entendi' : 'Corrigir');
    const bProx = h('button', 'btn ghost',
      etapa < obj.secoes.length - 1 ? 'Próxima seção →' : 'Finalizar objetivo →');
    bProx.disabled = true;

    bCorr.onclick = () => {
      const r = corrigir();
      Store.setScore(obj.id, sec.id, r.score, r.total);
      bCorr.disabled = true;
      bProx.disabled = false;
      bProx.className = 'btn';
      if (r.total > 1) {
        const pct = Math.round(100 * r.score / r.total);
        const s = h('div', 'score',
          `Resultado: ${r.score}/${r.total} — ${pct}%` +
          (pct === 100 ? '  ✓' : pct >= 70 ? '  ·  quase lá' : '  ·  revise a ficha desta seção'));
        s.style.borderLeft = '3px solid ' + (pct === 100 ? 'var(--meta-ok)' : pct >= 70 ? 'var(--et-amarelo)' : 'var(--meta-ko)');
        box.insertBefore(s, act);
      }
      atualizarPastilhas();
      atualizarGlobal();
      act.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    bProx.onclick = () => {
      if (etapa < obj.secoes.length - 1) { etapa++; render(); $('#main').scrollTop = 0; }
      else fim();
    };

    act.append(bCorr, bProx);

    const bAjuda = h('button', 'btn ghost', 'Pedir explicação ao Claude');
    bAjuda.onclick = () => {
      const p =
`Estou no objetivo ${obj.id} ("${obj.titulo}") da LPIC-1 101-500, seção "${sec.titulo}".

Explique este ponto a fundo: o que o comando faz, a sintaxe exata, as flags que
caem na prova e a saída real em um Ubuntu. Dê 5 exemplos adicionais e liste as
pegadinhas clássicas. Depois me faça 3 perguntas para checar se entendi — uma
por vez, esperando minha resposta.`;
      navigator.clipboard.writeText(p).then(() => toast('Pergunta copiada. Cole no chat.'));
    };
    act.appendChild(bAjuda);

    box.appendChild(act);
    w.appendChild(box);

    /* navegação */
    const nav = h('div', 'nav-row');
    const prev = h('button', 'btn ghost', '← Anterior');
    prev.disabled = etapa === 0;
    prev.onclick = () => { etapa--; render(); };
    const home = h('button', 'btn ghost', 'Sumário');
    home.onclick = inicio;
    const info = h('span', 'k-sub');
    info.style.cssText = 'align-self:center;margin-left:auto';
    info.textContent = `seção ${etapa + 1} de ${obj.secoes.length} · use ← → para navegar`;
    nav.append(prev, home, info);
    w.appendChild(nav);

    m.appendChild(w);
    m.scrollTop = 0;
  }

  /* ----------------------------------------------- fim de um objetivo -- */
  function fim() {
    const ids = obj.secoes.map(s => s.id);
    const st = Store.objetivoStats(obj.id, ids);
    const m = $('#main');
    m.innerHTML = '';
    const w = h('div', 'wrap');

    const hero = h('div', 'hero');
    hero.innerHTML = `<h1>${Ex.esc(obj.id)} concluído</h1>
      <p>${Ex.esc(obj.titulo)} — ${st.feitas}/${st.de} seções corrigidas, acerto global
      <b>${st.pct ?? '—'}%</b>. ${st.pct != null && st.pct < 80
        ? 'Abaixo de 80%: vale refazer as seções em vermelho antes de seguir.'
        : 'Nível de prova. Siga para o próximo objetivo.'}</p>`;
    w.appendChild(hero);

    /* detalhamento por seção */
    const box = h('section', 'sec');
    box.appendChild(h('h2', null, 'Desempenho por seção'));
    const linhas = obj.secoes.map(s => {
      const sc = Store.getScore(obj.id, s.id);
      if (!sc) return [s.titulo, s.tipo, { v: 'não feita', cor: 'av' }];
      const pct = Math.round(100 * sc.score / sc.total);
      return [s.titulo, s.tipo, { v: `${sc.score}/${sc.total} · ${pct}%`, cor: pct === 100 ? 'ok' : pct >= 70 ? 'av' : 'ko' }];
    });
    box.appendChild(Ex.tabela({ cols: ['Seção', 'Tipo', 'Resultado'], linhas }));

    box.appendChild(h('h3', null, 'E agora?'));
    const act = h('div', 'actions');
    [
      ['Revisão espaçada com o Claude',
`Me interrogue sobre o objetivo ${obj.id} ("${obj.titulo}") da LPIC-1 101-500.
15 perguntas misturadas: metade múltipla escolha estilo prova, metade
fill-in-the-blank em que eu digito o comando exato. Uma por vez, espere minha
resposta, corrija mostrando a saída real e só então siga. Termine com um balanço
dos meus pontos fracos e o que revisar amanhã.`],
      ['Simulado cronometrado',
`Monte um simulado de 20 questões só do objetivo ${obj.id} da LPIC-1 101-500,
no formato real: 4 alternativas ou fill-in-the-blank, sem dica. Numere, espere
eu responder todas, e só então corrija com justificativa de cada alternativa
errada. Me dê a nota na escala de 200 a 800.`],
      ['Lab no WSL',
`Escreva um lab de terminal para o objetivo ${obj.id} da LPIC-1, para rodar no
meu WSL2 Ubuntu 22.04. 12 tarefas progressivas com enunciado, comando esperado
e como conferir o resultado. Nada destrutivo, nada que precise de kernel próprio.`]
    ].forEach(([lab, p]) => {
      const b = h('button', 'btn ghost', lab);
      b.onclick = () => navigator.clipboard.writeText(p).then(() => toast('Prompt copiada. Cole no chat.'));
      act.appendChild(b);
    });
    box.appendChild(act);
    w.appendChild(box);

    const nav = h('div', 'nav-row');
    const voltar = h('button', 'btn ghost', '← Revisar este objetivo');
    voltar.onclick = () => { etapa = 0; render(); };
    const home = h('button', 'btn', 'Sumário');
    home.onclick = inicio;
    nav.append(voltar, home);
    w.appendChild(nav);

    m.appendChild(w);
    atualizarGlobal();
    atualizarPastilhas();
  }

  /* ------------------------------------------------------------ toast -- */
  let tId = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(tId);
    tId = setTimeout(() => t.hidden = true, 3200);
  }

  document.addEventListener('DOMContentLoaded', init);
  return { toast, inicio, tituloObjetivo };
})();
