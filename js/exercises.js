/* ===========================================================================
   Motor de exercícios. Cada tipo monta o DOM e devolve corrigir(),
   que retorna {score, total}.
   =========================================================================== */
const Ex = (() => {

  /* ============================== utilitários ============================= */
  const h = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };

  const esc = t => (t || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* mini-markdown: `código`, **negrito**, *itálico*, > citação, quebras */
  function md(t) {
    return esc(t)
      .replace(/`([^`]+)`/g, (m, c) => '<code>' + c + '</code>')
      .replace(/^&gt;\s?(.*)$/gm, '<blockquote>$1</blockquote>')
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>')
      .replace(/\n/g, '<br>')
      .replace(/<\/blockquote><br><blockquote>/g, '<br>');
  }

  /* distância de Levenshtein, para aceitar erros mínimos de digitação */
  function distancia(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }

  /* normaliza uma linha de comando para comparação */
  function limpaCmd(s) {
    return (s || '')
      .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/^\s*\$\s+/, '')          // o aluno pode ter copiado o prompt
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* 'exato' | 'quase' | 'errado' */
  function veredito(entrada, aceitas, { exigeCase = true } = {}) {
    const s = limpaCmd(entrada);
    if (!s) return 'errado';
    const alvo = aceitas.map(limpaCmd);
    if (alvo.includes(s)) return 'exato';
    if (!exigeCase && alvo.some(a => a.toLowerCase() === s.toLowerCase())) return 'exato';
    for (const a of alvo) {
      if (!a.length) continue;
      if (distancia(s, a) / Math.max(a.length, 1) <= 0.12) return 'quase';
    }
    return 'errado';
  }

  const fb = (tipo, html) => h('div', 'fb ' + tipo, html);
  const soma = rs => rs.reduce((a, b) => ({ score: a.score + b.score, total: a.total + b.total }), { score: 0, total: 0 });

  /* bloco de código colorido, com botão copiar */
  function codigo(linhas) {
    const box = h('div', 'codigo');
    const pre = h('pre');
    const txt = Array.isArray(linhas) ? linhas.join('\n') : linhas;
    pre.innerHTML = txt.split('\n').map(l => {
      if (/^\s*#/.test(l)) return `<span class="cmt">${esc(l)}</span>`;
      const m = l.match(/^(\$ |# )(.*)$/);
      if (m) {
        const [, p, resto] = m;
        const cm = resto.match(/^(.*?)(\s+#.*)$/);
        return `<span class="prompt">${esc(p.trim())}</span> ` +
          (cm ? esc(cm[1]) + `<span class="cmt">${esc(cm[2])}</span>` : esc(resto));
      }
      if (/^\s*$/.test(l)) return '';
      return `<span class="out">${esc(l)}</span>`;
    }).join('\n');
    box.appendChild(pre);
    const cp = h('button', 'btn-copy', 'copiar');
    cp.onclick = () => navigator.clipboard.writeText(
      txt.split('\n').filter(l => l.startsWith('$ ')).map(l => l.slice(2)).join('\n') || txt
    ).then(() => { cp.textContent = 'copiado'; setTimeout(() => cp.textContent = 'copiar', 1400); });
    box.appendChild(cp);
    return box;
  }

  /* tabela no estilo Balham */
  function tabela(t) {
    const wrap = h('div', 'tab-wrap');
    const tb = h('table', 'grid');
    const thead = h('thead');
    const tr = h('tr');
    t.cols.forEach(c => tr.appendChild(h('th', null, md(c))));
    thead.appendChild(tr);
    tb.appendChild(thead);
    const tbody = h('tbody');
    t.linhas.forEach(l => {
      const r = h('tr');
      l.forEach((cel, i) => {
        let cls = null, valor = cel;
        if (typeof cel === 'object' && cel !== null) { cls = 'c-' + cel.cor; valor = cel.v; }
        r.appendChild(h('td', cls, md(String(valor))));
      });
      tbody.appendChild(r);
    });
    tb.appendChild(tbody);
    wrap.appendChild(tb);
    return wrap;
  }

  const embaralhar = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);

  /* =============================== 1. ficha ============================== */
  /* Conteúdo teórico. Suporta texto, código, tabela, aviso e nota por bloco. */
  function ficha(sec, mount) {
    if (sec.resumo) mount.appendChild(fb('info', md(sec.resumo)));

    sec.blocos.forEach(b => {
      const el = h('div', 'bloco');
      if (b.subtitulo) el.appendChild(h('h4', null, md(b.subtitulo)));
      if (b.texto) el.appendChild(h('div', 'b-txt', md(b.texto)));
      if (b.codigo) el.appendChild(codigo(b.codigo));
      if (b.tabela) el.appendChild(tabela(b.tabela));
      if (b.texto2) el.appendChild(h('div', 'b-txt', md(b.texto2)));
      if (b.codigo2) el.appendChild(codigo(b.codigo2));
      if (b.nota) {
        const n = h('div', 'nota');
        n.appendChild(h('span', 'av-lab', b.notaLabel || 'Por quê'));
        n.appendChild(h('span', null, md(b.nota)));
        el.appendChild(n);
      }
      if (b.aviso) {
        const av = h('div', 'aviso');
        av.appendChild(h('span', 'av-lab', b.avisoLabel || 'Pegadinha de prova'));
        av.appendChild(h('span', null, md(b.aviso)));
        el.appendChild(av);
      }
      mount.appendChild(el);
    });

    return () => ({ score: 1, total: 1 });
  }

  /* ================================ 2. qcm =============================== */
  function qcm(q, mount, n) {
    const box = h('div', 'q');
    box.appendChild(h('div', 'q-txt',
      (n ? `<span class="q-num">${String(n).padStart(2, '0')}</span>` : '') + md(q.pergunta)));
    if (q.codigo) box.appendChild(codigo(q.codigo));

    const opts = h('div', 'opts');
    let escolha = -1;
    q.opcoes.forEach((o, i) => {
      const el = h('div', 'opt',
        `<span class="mark">${'ABCDE'[i]}</span><span>${md(o)}</span>`);
      el.onclick = () => {
        if (box.dataset.corrigido) return;
        opts.querySelectorAll('.opt').forEach(x => x.classList.remove('sel'));
        el.classList.add('sel');
        escolha = i;
      };
      opts.appendChild(el);
    });
    box.appendChild(opts);
    mount.appendChild(box);

    return () => {
      box.dataset.corrigido = 1;
      const els = [...opts.querySelectorAll('.opt')];
      els.forEach((e, i) => {
        e.classList.remove('sel');
        if (i === q.resposta) e.classList.add('good');
        else if (i === escolha) e.classList.add('bad');
      });
      const ok = escolha === q.resposta;
      if (q.explicacao) box.appendChild(fb(ok ? 'ok' : 'ko', md(q.explicacao)));
      else if (!ok) box.appendChild(fb('ko', 'Resposta correta: <b>' + 'ABCDE'[q.resposta] + '</b>'));
      return { score: ok ? 1 : 0, total: 1 };
    };
  }

  function qcmserie(sec, mount) {
    const corrs = sec.questoes.map((q, i) => qcm(q, mount, i + 1));
    return () => soma(corrs.map(c => c()));
  }

  /* ============================== 3. verdadeiro/falso ==================== */
  function vf(sec, mount) {
    const box = h('div', 'q');
    const resp = [];
    sec.itens.forEach((it, i) => {
      const row = h('div', 'vf-row');
      row.appendChild(h('div', 'vf-txt', md(it.frase)));
      const btns = h('div', 'vf-btns');
      ['Verdadeiro', 'Falso'].forEach((lab, k) => {
        const b = h('button', null, lab === 'Verdadeiro' ? 'V' : 'F');
        b.title = lab;
        b.onclick = () => {
          if (box.dataset.corrigido) return;
          [...btns.children].forEach(x => x.classList.remove('sel'));
          b.classList.add('sel');
          resp[i] = (k === 0);
        };
        btns.appendChild(b);
      });
      row.appendChild(btns);
      box.appendChild(row);
      box.appendChild(h('div', 'justif j-' + i, ''));
    });
    mount.appendChild(box);

    return () => {
      box.dataset.corrigido = 1;
      let s = 0;
      const rows = [...box.querySelectorAll('.vf-row')];
      sec.itens.forEach((it, i) => {
        const btns = [...rows[i].querySelectorAll('button')];
        btns.forEach(b => b.classList.remove('sel'));
        btns[it.resposta ? 0 : 1].classList.add('good');
        if (resp[i] === it.resposta) s++;
        else if (resp[i] !== undefined) btns[resp[i] ? 0 : 1].classList.add('bad');
        box.querySelector('.j-' + i).innerHTML =
          (resp[i] === it.resposta ? '✓ ' : '↳ ') + md(it.justif);
      });
      return { score: s, total: sec.itens.length };
    };
  }

  /* ============================ 4. digitar o comando ==================== */
  /* O formato fill-in-the-blank da prova: nada de alternativas. */
  function comando(sec, mount) {
    const campos = [];
    sec.itens.forEach((it, i) => {
      const box = h('div', 'cmd-item');
      box.appendChild(h('div', 'cmd-tarefa',
        `<span class="q-num">${String(i + 1).padStart(2, '0')}</span>` + md(it.tarefa)));
      if (it.contexto) box.appendChild(codigo(it.contexto));

      const linha = h('div', 'cmd-linha');
      linha.appendChild(h('span', 'ps1', it.ps1 || '$'));
      const inp = h('input');
      inp.type = 'text';
      inp.setAttribute('autocomplete', 'off');
      inp.setAttribute('autocapitalize', 'off');
      inp.setAttribute('spellcheck', 'false');
      inp.placeholder = it.placeholder || 'digite o comando…';
      linha.appendChild(inp);
      box.appendChild(linha);

      if (it.dica) box.appendChild(h('div', 'cmd-dica', '◦ ' + md(it.dica)));
      campos.push({ inp, it, box, linha });
      mount.appendChild(box);
    });

    /* Enter avança para o próximo campo */
    campos.forEach(({ inp }, i) => {
      inp.onkeydown = e => {
        if (e.key === 'Enter' && campos[i + 1]) { e.preventDefault(); campos[i + 1].inp.focus(); }
      };
    });

    return () => {
      let s = 0;
      campos.forEach(({ inp, it, box, linha }) => {
        const v = veredito(inp.value, it.respostas);
        inp.disabled = true;
        if (v === 'exato') {
          s++;
          linha.classList.add('good');
          box.appendChild(fb('ok', '✓ ' + (it.explicacao ? md(it.explicacao) : 'Exato.')));
        } else if (v === 'quase') {
          s += 0.5;
          linha.classList.add('quase');
          box.appendChild(fb('av',
            '≈ <b>Quase — erro de digitação.</b> Na prova isso vale zero.<br>' +
            'Esperado: <code>' + esc(it.respostas[0]) + '</code>' +
            (it.explicacao ? '<br>' + md(it.explicacao) : '')));
        } else {
          linha.classList.add('bad');
          box.appendChild(fb('ko',
            '<b>Esperado:</b> <code>' + esc(it.respostas[0]) + '</code>' +
            (it.respostas.length > 1
              ? '<br><span style="opacity:.75">Também aceito: ' +
                it.respostas.slice(1).map(r => '<code>' + esc(r) + '</code>').join(', ') + '</span>'
              : '') +
            (it.explicacao ? '<br>' + md(it.explicacao) : '')));
        }
      });
      return { score: Math.round(s), total: campos.length };
    };
  }

  /* ============================ 5. prever a saída ======================= */
  function saida(sec, mount) {
    const campos = [];
    sec.itens.forEach((it, i) => {
      const box = h('div', 'cmd-item');
      box.appendChild(h('div', 'cmd-tarefa',
        `<span class="q-num">${String(i + 1).padStart(2, '0')}</span>` +
        (it.enunciado ? md(it.enunciado) : 'O que esta sequência imprime?')));
      box.appendChild(codigo(it.contexto));
      const ta = h('textarea', 'mono');
      ta.rows = it.linhas || 2;
      ta.placeholder = 'a saída exata, linha por linha (deixe vazio se não imprime nada)';
      box.appendChild(ta);
      campos.push({ ta, it, box });
      mount.appendChild(box);
    });

    const norm = t => (t || '').split('\n').map(l => l.trim()).filter((l, i, arr) => l !== '' || i < arr.length - 1).join('\n').trim();

    return () => {
      let s = 0;
      campos.forEach(({ ta, it, box }) => {
        ta.disabled = true;
        const ok = it.respostas.some(r => norm(r) === norm(ta.value));
        if (ok) {
          s++; ta.classList.add('good');
          box.appendChild(fb('ok', '✓ ' + md(it.explicacao || 'Exatamente isso.')));
        } else {
          ta.classList.add('bad');
          box.appendChild(fb('ko',
            '<b>Saída real:</b>' + codigoTexto(it.respostas[0]) +
            (it.explicacao ? md(it.explicacao) : '')));
        }
      });
      return { score: s, total: campos.length };
    };
  }
  const codigoTexto = t =>
    '<pre style="margin:6px 0;padding:7px 9px;background:var(--term-bg);color:var(--term-txt);' +
    'border-radius:4px;font-family:var(--mono);overflow-x:auto">' + esc(t || '(nada)') + '</pre>';

  /* ============================== 6. associação ========================= */
  function associacao(sec, mount) {
    const box = h('div', 'q');
    const grid = h('div', 'pairs');
    const colE = h('div', 'pair-col'), colD = h('div', 'pair-col');
    colE.appendChild(h('div', 'col-lab', sec.rotuloEsquerda || 'Comando / flag'));
    colD.appendChild(h('div', 'col-lab', sec.rotuloDireita || 'O que faz'));

    let selE = null, achados = 0, erros = 0;
    const n = sec.pares.length;
    const aviso = h('div');

    embaralhar(sec.pares.map((p, i) => ({ t: p.esquerda, i }))).forEach(o => {
      const c = h('div', 'chip', md(o.t));
      c.dataset.i = o.i;
      c.onclick = () => {
        if (c.classList.contains('matched')) return;
        colE.querySelectorAll('.chip').forEach(x => x.classList.remove('sel'));
        c.classList.add('sel'); selE = c;
      };
      colE.appendChild(c);
    });
    embaralhar(sec.pares.map((p, i) => ({ t: p.direita, i }))).forEach(o => {
      const c = h('div', 'chip', md(o.t));
      c.dataset.i = o.i;
      c.onclick = () => {
        if (!selE || c.classList.contains('matched')) return;
        if (selE.dataset.i === c.dataset.i) {
          selE.classList.add('matched'); selE.classList.remove('sel');
          c.classList.add('matched');
          selE = null; achados++;
          if (achados === n) {
            aviso.appendChild(fb('ok',
              `<b>Tudo associado.</b> ${erros ? erros + ' tentativa(s) errada(s) pelo caminho.' : 'Sem nenhum erro.'}`));
          }
        } else {
          erros++;
          c.classList.add('shake');
          setTimeout(() => c.classList.remove('shake'), 320);
        }
      };
      colD.appendChild(c);
    });

    grid.append(colE, colD);
    box.append(grid, aviso);
    mount.appendChild(box);

    return () => {
      colE.querySelectorAll('.chip:not(.matched)').forEach(c => {
        const p = sec.pares[c.dataset.i];
        c.classList.add('revelado');
        c.innerHTML = md(p.esquerda) + ' <span style="opacity:.7">→ ' + md(p.direita) + '</span>';
      });
      colD.querySelectorAll('.chip:not(.matched)').forEach(c => c.classList.add('revelado'));
      return { score: Math.max(0, achados - Math.floor(erros / 2)), total: n };
    };
  }

  /* ============================== 7. classificar ======================== */
  /* Clique num item e depois num balde. Ótimo para "set × env × export". */
  function classificar(sec, mount) {
    const pool = h('div', 'cl-pool');
    const baldesEl = h('div', 'cl-baldes');
    const colocado = {};                       // texto -> id do balde
    let sel = null;

    const itens = embaralhar(sec.itens.slice());
    const chips = {};
    itens.forEach(it => {
      const c = h('div', 'chip', md(it.texto));
      c.onclick = () => {
        pool.querySelectorAll('.chip').forEach(x => x.classList.remove('sel'));
        baldesEl.querySelectorAll('.chip').forEach(x => x.classList.remove('sel'));
        c.classList.add('sel');
        sel = { el: c, it };
      };
      chips[it.texto] = c;
      pool.appendChild(c);
    });

    const zonas = {};
    sec.baldes.forEach(b => {
      const bl = h('div', 'cl-balde');
      bl.appendChild(h('div', 'bl-lab', md(b.rotulo)));
      const z = h('div', 'cl-itens');
      bl.appendChild(z);
      zonas[b.id] = z;
      bl.onclick = () => {
        if (!sel) return;
        z.appendChild(sel.el);
        sel.el.classList.remove('sel');
        colocado[sel.it.texto] = b.id;
        sel = null;
      };
      baldesEl.appendChild(bl);
    });

    mount.append(pool, baldesEl);

    return () => {
      let s = 0;
      const erradas = [];
      sec.itens.forEach(it => {
        const c = chips[it.texto];
        const onde = colocado[it.texto];
        if (onde === it.balde) { s++; c.classList.add('matched'); }
        else {
          c.classList.add('revelado');
          const certo = sec.baldes.find(b => b.id === it.balde);
          zonas[it.balde].appendChild(c);
          erradas.push(`<code>${esc(it.texto)}</code> → <b>${esc(certo.rotulo)}</b>` +
            (it.explicacao ? ' — ' + md(it.explicacao) : ''));
        }
      });
      mount.appendChild(fb(erradas.length ? 'ko' : 'ok',
        erradas.length
          ? '<b>Corrigido:</b><br>' + erradas.join('<br>')
          : '<b>Classificação perfeita.</b>'));
      return { score: s, total: sec.itens.length };
    };
  }

  /* =============================== 8. ordenar =========================== */
  function ordenar(sec, mount) {
    const lista = h('div', 'ord-lista');
    const correta = sec.itens.slice();
    let ordem = embaralhar(correta.slice());
    /* garante que não comece já resolvido */
    if (ordem.join('|') === correta.join('|') && correta.length > 1) ordem = ordem.reverse();

    function desenhar() {
      lista.innerHTML = '';
      ordem.forEach((t, i) => {
        const it = h('div', 'ord-item');
        it.appendChild(h('span', 'ord-n'));
        it.appendChild(h('span', 'ord-txt', md(t)));
        const ctl = h('span', 'ord-ctl');
        const up = h('button', 'btn ghost mini', '↑');
        up.disabled = i === 0;
        up.onclick = () => { [ordem[i - 1], ordem[i]] = [ordem[i], ordem[i - 1]]; desenhar(); };
        const dn = h('button', 'btn ghost mini', '↓');
        dn.disabled = i === ordem.length - 1;
        dn.onclick = () => { [ordem[i + 1], ordem[i]] = [ordem[i], ordem[i + 1]]; desenhar(); };
        ctl.append(up, dn);
        it.appendChild(ctl);
        lista.appendChild(it);
      });
    }
    desenhar();
    mount.appendChild(lista);

    return () => {
      let s = 0;
      [...lista.children].forEach((el, i) => {
        el.querySelectorAll('button').forEach(b => b.disabled = true);
        if (ordem[i] === correta[i]) { el.classList.add('good'); s++; }
        else el.classList.add('bad');
      });
      if (s !== correta.length) {
        mount.appendChild(fb('ko', '<b>Ordem correta:</b><br>' +
          correta.map((t, i) => `${i + 1}. ${md(t)}`).join('<br>')));
      } else {
        mount.appendChild(fb('ok', '<b>Ordem correta.</b>' + (sec.explicacao ? ' ' + md(sec.explicacao) : '')));
      }
      return { score: s, total: correta.length };
    };
  }

  /* ========================= 9. lacunas em linha ======================== */
  function lacunas(sec, mount) {
    const box = h('div', 'q');
    const inputs = [];
    sec.itens.forEach(it => {
      const row = h('div', 'trou-line');
      if (it.antes) row.appendChild(h('span', null, esc(it.antes)));
      const inp = h('input');
      inp.type = 'text';
      inp.size = Math.max(8, (it.respostas[0] || '').length + 2);
      inp.setAttribute('autocomplete', 'off');
      inp.setAttribute('spellcheck', 'false');
      row.appendChild(inp);
      inputs.push({ inp, it, row });
      if (it.depois) row.appendChild(h('span', null, esc(it.depois)));
      if (it.dica) row.appendChild(h('span', 'indice', '· ' + it.dica));
      box.appendChild(row);
    });
    mount.appendChild(box);

    return () => {
      let s = 0;
      inputs.forEach(({ inp, it, row }) => {
        const v = veredito(inp.value, it.respostas);
        inp.disabled = true;
        if (v === 'exato') { inp.classList.add('good'); s++; }
        else if (v === 'quase') {
          inp.classList.add('quase'); s += 0.5;
          row.appendChild(h('span', 'indice', '≈ esperado: ' + it.respostas[0]));
        } else {
          inp.classList.add('bad');
          row.appendChild(h('span', 'indice', '✗ ' + it.respostas[0]));
        }
      });
      return { score: Math.round(s), total: inputs.length };
    };
  }

  /* ============================= 10. terminal vivo ====================== */
  function terminal(sec, mount) {
    const sh = Shell.criar();
    sh._saidaTotal = '';
    if (sec.ambiente) Shell.ambiente(sh, sec.ambiente);
    if (sec.preparar) sec.preparar.forEach(l => Shell.rodar(sh, l));

    const term = h('div', 'term');
    const bar = h('div', 'term-bar');
    bar.innerHTML = '<span class="dots"><i></i><i></i><i></i></span>' +
      '<span class="tt">aluno@wsl-lpic: ~ — bash (simulado)</span><span class="spacer"></span>';
    const bLimpar = h('button', null, 'limpar');
    const bReset = h('button', null, 'reiniciar');
    bar.append(bLimpar, bReset);

    const body = h('div', 'term-body');
    const inputRow = h('div', 'term-input');
    const ps1 = h('span', 'ps1', Shell.prompt(sh));
    const inp = h('input');
    inp.type = 'text';
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('autocapitalize', 'off');
    inp.setAttribute('spellcheck', 'false');
    inputRow.append(ps1, inp);
    /* tela cheia dos editores (vi/vim, nano): o input continua com o foco e
       cada tecla vai para Shell.editorTecla; a tela vem de Shell.editorTela */
    const edTela = h('div', 'ed');
    const edBarra = h('div', 'ed-barra');
    edTela.hidden = true; edBarra.hidden = true;
    term.append(bar, body, edTela, inputRow, edBarra);
    mount.appendChild(term);

    const escrever = (tipo, txt) => {
      const l = h('div', 'l-' + tipo);
      l.textContent = txt;
      body.appendChild(l);
      body.scrollTop = body.scrollHeight;
    };
    const escreverCmd = txt => {
      const l = h('div', 'l-cmd');
      l.innerHTML = `<span class="ps1">${esc(Shell.prompt(sh))}</span> ${esc(txt)}`;
      body.appendChild(l);
      body.scrollTop = body.scrollHeight;
    };

    escrever('sys', sec.banner ||
      'Shell simulado — suporta os comandos do objetivo 103.1. Digite `help` para ver a lista.');
    if (sec.cenario) escrever('sys', sec.cenario);

    /* --- tarefas --- */
    const tarefasEl = h('div', 'tasks');
    const estado = (sec.tarefas || []).map(() => false);
    const linhasT = [];
    (sec.tarefas || []).forEach((t, i) => {
      const el = h('div', 'task');
      el.appendChild(h('span', 'tk-box', '✓'));
      const txt = h('span', 'tk-txt', md(t.enunciado));
      if (t.dica) txt.appendChild(h('div', 'tk-dica', '◦ ' + md(t.dica)));
      el.appendChild(txt);
      tarefasEl.appendChild(el);
      linhasT.push(el);
    });
    if (sec.tarefas?.length) {
      mount.appendChild(h('h3', null, `Tarefas (${sec.tarefas.length})`));
      mount.appendChild(tarefasEl);
    }

    function revisarTarefas() {
      (sec.tarefas || []).forEach((t, i) => {
        if (estado[i]) return;
        const ok = (t.verificacoes || [t.verificacao]).every(v => Shell.verificar(sh, v));
        if (ok) {
          estado[i] = true;
          linhasT[i].classList.add('ok');
          escrever('sys', '✓ tarefa ' + (i + 1) + ' concluída');
        }
      });
    }

    /* executa um texto (uma linha, ou comando + corpo de here document) */
    function imprimir(linhas) {
      linhas.forEach(l => {
        sh._saidaTotal += l.txt + '\n';
        escrever(l.tipo === 'err' ? 'err' : l.tipo === 'sys' ? 'sys' : 'out', l.txt);
      });
    }

    /* processo em primeiro plano (sleep 60, top, watch, fg): o prompt some até
       ele terminar, até Ctrl+C (SIGINT) ou Ctrl+Z (SIGTSTP) — `q` sai do top */
    let ocupado = false, relogioFg = null;
    function ocupar(sim) {
      ocupado = sim;
      inputRow.classList.toggle('ocupado', sim);
      ps1.textContent = sim ? '' : Shell.prompt(sh);
      if (sim && !relogioFg) relogioFg = setInterval(() => {
        if (!document.body.contains(term)) { clearInterval(relogioFg); relogioFg = null; return; }
        const r = Shell.tique(sh);
        if (r.liberado) { imprimir(r.linhas); ocupar(false); revisarTarefas(); }
      }, 250);
      if (!sim && relogioFg) { clearInterval(relogioFg); relogioFg = null; }
    }
    function tecla(k) {
      const r = Shell.teclado(sh, k);
      imprimir(r.linhas);
      if (r.liberado) ocupar(false);
      revisarTarefas();
    }

    const tituloBar = bar.querySelector('.tt');
    const tituloShell = tituloBar.textContent;
    function linhaCursor(txt, col) {
      const t = txt.padEnd(col + 1);
      return esc(t.slice(0, col)) + '<span class="cur">' + esc(t[col]) + '</span>' + esc(t.slice(col + 1));
    }
    function desenharEditor() {
      const t = Shell.editorTela(sh);
      if (!t) return;
      let html = '';
      const lin = (txt, cls, comCursor) => `<div class="${cls || ''}">${comCursor != null ? linhaCursor(txt, comCursor) : esc(txt) || ' '}</div>`;
      if (t.tipo === 'vi') {
        t.linhas.forEach((l, i) => { html += lin(l, l === '~' && i >= 0 ? 'til' : '', t.cursor.row === i ? t.cursor.col : null); });
        if (t.cursor.row === t.linhas.length) html += lin(t.status, 'st', t.cursor.col);
        else html += `<div class="st"><span class="${t.erro ? 'err' : t.negrito ? 'neg' : ''}">${esc(t.esq)}</span>${esc(t.status.slice(t.esq.length))}</div>`;
      } else {
        html += lin(t.titulo, 'inv');
        t.linhas.forEach((l, i) => { html += lin(l, '', t.cursor.row === i ? t.cursor.col : null); });
        const st = t.status;
        html += t.cursor.row === t.linhas.length
          ? `<div class="inv">${linhaCursor(st, t.cursor.col)}</div>`
          : `<div class="${t.erro ? 'err' : ''}">${st.trim() ? esc(st.replace(/^(\s*)(.*)$/, '$1')) + '<span class="inv">' + esc(st.trim()) + '</span>' : ' '}</div>`;
        t.atalhos.forEach(a => { html += '<div>' + esc(a).replace(/(\^.|M-.|^ [YN]|  [YN] )/g, m => m.trim().length ? m.replace(m.trim(), '<span class="inv">' + m.trim() + '</span>') : m) + '</div>'; });
      }
      edTela.innerHTML = html;
    }
    function abrirEditor() {
      body.hidden = true; inputRow.classList.add('so-foco'); edTela.hidden = false; edBarra.hidden = false;
      const ed = sh.editor;
      tituloBar.textContent = (ed.tipo === 'nano' ? 'nano ' : 'vim ') + (ed.nome || '');
      edBarra.innerHTML = '';
      const botao = (rot, k, dica) => {
        const b = h('button', null, rot);
        if (dica) b.title = dica;
        b.onclick = e => { e.stopPropagation(); teclaEditor(k); inp.focus(); };
        edBarra.appendChild(b);
      };
      if (ed.tipo === 'vi') {
        botao('Esc', 'Esc', 'volta ao modo normal');
        edBarra.appendChild(h('span', 'ed-dica', 'modo normal → <b>:q!</b> sai sem salvar · <b>:wq</b> ou <b>ZZ</b> salva e sai'));
      } else {
        botao('^O gravar', 'C-o'); botao('^X sair', 'C-x'); botao('^K recortar', 'C-k'); botao('^U colar', 'C-u'); botao('^W buscar', 'C-w');
        edBarra.appendChild(h('span', 'ed-dica', 'Ctrl+W fecharia a aba do navegador: para buscar use o botão ^W'));
      }
      desenharEditor();
      inp.focus();
    }
    function fecharEditor() {
      body.hidden = false; inputRow.classList.remove('so-foco'); edTela.hidden = true; edBarra.hidden = true;
      tituloBar.textContent = tituloShell;
      ps1.textContent = Shell.prompt(sh);
      body.scrollTop = body.scrollHeight;
      revisarTarefas();
    }
    function teclaEditor(k) {
      Shell.editorTecla(sh, k);
      if (sh.editor) desenharEditor(); else fecharEditor();
    }
    function teclaDoEvento(e) {
      const k = e.key;
      if (k === 'Dead' || k === 'Process' || k === 'Shift' || k === 'Control' || k === 'Alt' || k === 'Meta' || k === 'CapsLock') return null;
      if (e.ctrlKey && k.length === 1) return 'C-' + k.toLowerCase();
      if (k === 'Escape') return 'Esc';
      if (k.length === 1) return k;
      if (/^(Enter|Backspace|Delete|Tab|Arrow(Up|Down|Left|Right)|Home|End|F\d+)$/.test(k)) return k;
      return null;
    }

    function executar(texto) {
      const r = Shell.rodar(sh, texto);
      if (r.expandida) escrever('sys', r.expandida);
      if (r.limpar) body.innerHTML = '';
      imprimir(r.linhas);
      if (r.bloqueado) ocupar(true);
      else ps1.textContent = Shell.prompt(sh);
      if (sh.editor) abrirEditor();
      if (sh.dialogo) ps1.textContent = sh.dialogo.prompt.trimEnd();
      revisarTarefas();
    }

    /* programa interativo de linha (fdisk, gdisk, parted, "Proceed anyway?"):
       cada Enter vai para Shell.dialogo; Ctrl+C aborta */
    function responderDialogo(linha) {
      const l = h('div', 'l-cmd');
      l.innerHTML = linha === null ? esc(sh.dialogo.prompt + '^C')
        : `<span class="ps1">${esc(sh.dialogo.prompt.trimEnd())}</span> ${esc(linha)}`;
      body.appendChild(l);
      const r = Shell.dialogo(sh, linha);
      imprimir(r.linhas);
      ps1.textContent = sh.dialogo ? sh.dialogo.prompt.trimEnd() : Shell.prompt(sh);
      body.scrollTop = body.scrollHeight;
      revisarTarefas();
    }

    /* here document: `cat << EOF` faz o terminal ler em modo continuação (PS2) */
    let heredoc = null;

    /* histórico de digitação do próprio campo (setas ↑ ↓) */
    let hIdx = -1;
    inp.onkeydown = e => {
      if (sh.editor) {
        const k = teclaDoEvento(e);
        if (k) { e.preventDefault(); teclaEditor(k); }
        else if (e.key !== 'Dead') e.preventDefault();
        inp.value = '';
        return;
      }
      if (sh.dialogo) {
        if (e.ctrlKey && e.key === 'c') { e.preventDefault(); inp.value = ''; responderDialogo(null); return; }
        if (e.key === 'Enter') { e.preventDefault(); const linha = inp.value; inp.value = ''; responderDialogo(linha); }
        return;
      }
      if (e.ctrlKey && (e.key === 'c' || e.key === 'z') && !inp.value.trim() || e.ctrlKey && e.key === 'z') {
        e.preventDefault();
        if (heredoc && e.key === 'c') { heredoc = null; escrever('out', '^C'); ps1.textContent = Shell.prompt(sh); return; }
        inp.value = '';
        tecla(e.key === 'c' ? 'C' : 'Z');
        return;
      }
      if (ocupado) {
        /* o terminal ecoa o que se digita, mas nada roda até o processo sair */
        if (e.key === 'q' && !inp.value) { e.preventDefault(); tecla('q'); return; }
        if (e.key === 'Enter') { escrever('out', inp.value); inp.value = ''; }
        return;
      }
      if (e.key === 'Enter') {
        const linha = inp.value;
        inp.value = '';
        hIdx = -1;

        if (heredoc) {
          const l = h('div', 'l-cmd');
          l.innerHTML = '<span class="ps1">&gt;</span> ' + esc(linha);
          body.appendChild(l);
          body.scrollTop = body.scrollHeight;
          if (linha.trim() === heredoc.delim) {
            const texto = [heredoc.cmd, ...heredoc.linhas].join('\n');
            heredoc = null;
            ps1.textContent = Shell.prompt(sh);
            executar(texto);
          } else heredoc.linhas.push(linha);
          return;
        }

        if (!linha.trim()) { escreverCmd(''); return; }
        escreverCmd(linha);

        const delim = Shell.delimHeredoc(linha);
        if (delim) {
          heredoc = { delim, linhas: [], cmd: linha };
          ps1.textContent = '>';
          escrever('sys', `here document aberto — escreva o conteúdo e termine com a linha “${delim}”`);
          return;
        }
        executar(linha);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!sh.history.length) return;
        hIdx = hIdx < 0 ? sh.history.length - 1 : Math.max(0, hIdx - 1);
        inp.value = sh.history[hIdx];
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (hIdx < 0) return;
        hIdx++;
        if (hIdx >= sh.history.length) { hIdx = -1; inp.value = ''; }
        else inp.value = sh.history[hIdx];
      } else if (e.key === 'l' && e.ctrlKey) {
        e.preventDefault(); body.innerHTML = '';
      }
    };

    term.onclick = e => { if (e.target.tagName !== 'BUTTON') inp.focus(); };
    bLimpar.onclick = () => { body.innerHTML = ''; inp.focus(); };
    bReset.onclick = () => {
      const novo = Shell.criar();
      novo._saidaTotal = '';
      Object.assign(sh, novo);
      sh.dialogo = null;
      heredoc = null;
      ocupar(false);
      if (!edTela.hidden) fecharEditor();
      if (sec.ambiente) Shell.ambiente(sh, sec.ambiente);
    if (sec.preparar) sec.preparar.forEach(l => Shell.rodar(sh, l));
      body.innerHTML = '';
      escrever('sys', 'ambiente reiniciado.');
      ps1.textContent = Shell.prompt(sh);
      inp.focus();
    };

    return () => {
      revisarTarefas();
      const feitas = estado.filter(Boolean).length;
      const total = sec.tarefas?.length || 1;
      const pendentes = (sec.tarefas || [])
        .map((t, i) => estado[i] ? null : `• ${md(t.enunciado)}${t.resposta ? ' → <code>' + esc(t.resposta) + '</code>' : ''}`)
        .filter(Boolean);
      mount.appendChild(fb(feitas === total ? 'ok' : 'ko',
        `<b>${feitas}/${total} tarefas concluídas.</b>` +
        (pendentes.length ? '<br>Faltou:<br>' + pendentes.join('<br>') : '')));
      return { score: feitas, total };
    };
  }

  /* ============================= 11. anotações ========================== */
  function anotacao(sec, mount, ctx) {
    if (sec.roteiro?.length) {
      const c = h('div', 'caixa');
      c.appendChild(h('h4', null, 'Responda de cabeça, sem rolar a página'));
      const ul = h('ul');
      sec.roteiro.forEach(r => ul.appendChild(h('li', null, md(r))));
      c.appendChild(ul);
      mount.appendChild(c);
    }

    const ta = h('textarea');
    ta.rows = 10;
    ta.value = Store.getTexto(ctx.objId, sec.id);
    ta.placeholder = 'Escreva suas respostas aqui. Fica salvo automaticamente no navegador.';
    mount.appendChild(ta);

    const meta = h('div', 'ta-meta');
    const cont = h('span', 'mono', '0 palavras');
    meta.append(cont, h('span', null, 'salvo no navegador'));
    mount.appendChild(meta);

    const maj = () => {
      const n = ta.value.trim().split(/\s+/).filter(Boolean).length;
      cont.textContent = n + ' palavra' + (n === 1 ? '' : 's');
    };
    ta.oninput = () => { maj(); Store.setTexto(ctx.objId, sec.id, ta.value); };
    maj();

    return () => {
      const n = ta.value.trim().split(/\s+/).filter(Boolean).length;
      if (sec.gabarito?.length) {
        const c = h('div', 'caixa');
        c.appendChild(h('h4', null, 'Gabarito'));
        const ol = h('ol');
        sec.gabarito.forEach(g => ol.appendChild(h('li', null, md(g))));
        c.appendChild(ol);
        mount.appendChild(c);
      }
      return { score: n >= (sec.minPalavras || 20) ? 1 : 0, total: 1 };
    };
  }

  /* ============================== 12. revisão =========================== */
  /* Cesta de comandos para revisar + exportação da prompt para o Claude. */
  function revisao(sec, mount, ctx) {
    const escolhidos = new Set(Store.getCesta(ctx.objId));
    const box = h('div', 'sugg');
    sec.sugestoes.forEach(m => {
      const s = h('span', escolhidos.has(m) ? 'on' : null, m);
      s.onclick = () => {
        if (escolhidos.has(m)) { escolhidos.delete(m); s.classList.remove('on'); }
        else { escolhidos.add(m); s.classList.add('on'); }
        Store.setCesta(ctx.objId, [...escolhidos]);
      };
      box.appendChild(s);
    });
    mount.appendChild(h('h3', null, 'Marque o que ainda não está automático'));
    mount.appendChild(box);

    const ta = h('textarea', 'mono');
    ta.rows = 4;
    ta.placeholder = 'Outros pontos fracos, um por linha…';
    ta.value = Store.getTexto(ctx.objId, sec.id);
    ta.oninput = () => Store.setTexto(ctx.objId, sec.id, ta.value);
    mount.appendChild(ta);

    const act = h('div', 'actions');
    const b1 = h('button', 'btn', 'Copiar prompt de revisão');
    b1.onclick = () => {
      const itens = [...escolhidos, ...ta.value.split('\n').map(s => s.trim()).filter(Boolean)];
      const p =
`Estou estudando o objetivo ${ctx.objId} (${ctx.objTitulo}) da LPIC-1 101-500.
Estes pontos ainda não estão automáticos para mim:

${itens.map(m => '- ' + m).join('\n')}

Faça o seguinte, um passo de cada vez:
1) Explique cada item em 3 linhas, com o comando exato e a saída real.
2) Me faça 10 perguntas estilo prova sobre eles — metade múltipla escolha,
   metade fill-in-the-blank (eu digito o comando). Uma por vez, espere minha
   resposta, corrija e só então siga.
3) No fim, aponte os 3 itens que eu devo revisar amanhã.`;
      navigator.clipboard.writeText(p).then(() => App.toast('Prompt copiada. Cole no chat.'));
    };
    act.appendChild(b1);

    const b2 = h('button', 'btn ghost', 'Copiar lab para o WSL');
    b2.onclick = () => {
      const p =
`Monte um lab de terminal para o objetivo ${ctx.objId} (${ctx.objTitulo}) da LPIC-1,
para eu rodar no WSL2 Ubuntu. 12 tarefas, da mais simples à mais difícil,
cada uma com: enunciado, comando esperado e como verificar o resultado.
Nada de comando destrutivo e nada que precise de kernel próprio.`;
      navigator.clipboard.writeText(p).then(() => App.toast('Prompt copiada. Cole no chat.'));
    };
    act.appendChild(b2);
    mount.appendChild(act);

    return () => ({ score: 1, total: 1 });
  }

  /* ================================ dispatch ============================ */
  const tipos = {
    ficha, qcm: (s, m) => qcm(s, m), qcmserie, vf, comando, saida,
    associacao, classificar, ordenar, lacunas, terminal, anotacao, revisao
  };

  return {
    rendre(sec, mount, ctx) {
      const f = tipos[sec.tipo];
      if (!f) {
        mount.appendChild(h('div', 'warn-box', 'Tipo de seção desconhecido: <code>' + esc(sec.tipo) + '</code>'));
        return () => ({ score: 0, total: 0 });
      }
      return f(sec, mount, ctx);
    },
    md, h, esc, codigo, tabela, veredito, distancia
  };
})();
