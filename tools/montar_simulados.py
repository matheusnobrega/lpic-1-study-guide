"""Monta data/simulados/*.json a partir dos bancos em data/simulados/banco/.

Para cada objetivo de peso w, o banco precisa de 3*w + round(1.5*w) questões:
round(1.5*w) vão para o simulado do tópico e w para cada um dos 3 globais,
sem repetição. A ordem dentro do banco decide o destino (embaralhada com
semente fixa: rodar de novo gera os mesmos simulados).

    python tools/montar_simulados.py      (a partir de app/)
"""
import json, random, math, sys, os

BASE = os.path.join(os.path.dirname(__file__), '..', 'data')
cur = json.load(open(os.path.join(BASE, 'curriculo.json'), encoding='utf8'))
por_topico = lambda w: math.floor(1.5 * w + 0.5)
rnd = random.Random(101500)
sims = {f'g{i}': [] for i in (1, 2, 3)}
topicos = []
erros = []

def checar(q, oid):
    if 'a' in q:
        rs = q['r'] if isinstance(q['r'], list) else [q['r']]
        if not all(isinstance(x, int) and 0 <= x < len(q['a']) for x in rs): erros.append((oid, q['p'][:50], 'r fora'))
        if isinstance(q['r'], list) and len(q['r']) < 2: erros.append((oid, q['p'][:50], 'múltipla com 1'))
    elif not (isinstance(q['r'], list) and all(isinstance(x, str) for x in q['r'])):
        erros.append((oid, q['p'][:50], 'lacuna sem respostas'))
    if not q.get('e'): erros.append((oid, q['p'][:50], 'sem explicação'))

for t in cur['topicos']:
    banco = json.load(open(os.path.join(BASE, 'simulados', 'banco', f"{t['num']}.json"), encoding='utf8'))
    qt = []
    for o in t['objetivos']:
        w = o['peso']; qs = [dict(q, o=o['id']) for q in banco.get(o['id'], [])]
        precisa = 3 * w + por_topico(w)
        if len(qs) != precisa: erros.append((o['id'], f'{len(qs)} questões', f'precisa {precisa}'))
        for q in qs: checar(q, o['id'])
        rnd.shuffle(qs)
        k = por_topico(w)
        qt += qs[:k]
        for i in range(3): sims[f'g{i+1}'] += qs[k + i * w: k + (i + 1) * w]
    rnd.shuffle(qt)
    topicos.append((t, qt))

if erros:
    for e in erros: print('ERRO', *e)
    sys.exit(1)

indice = []
for t, qt in sorted(topicos, key=lambda x: x[0]['num']):
    sid = f"t{t['num']}"
    minutos = math.ceil(1.5 * len(qt))
    json.dump({'id': sid, 'titulo': f"Simulado do tópico {t['num']} — {t['titulo']}", 'minutos': minutos, 'questoes': qt},
              open(os.path.join(BASE, 'simulados', sid + '.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    indice.append({'id': sid, 'tipo': 'topico', 'rotulo': f"TÓPICO {t['num']} · PESO {t['peso']}", 'titulo': t['titulo'],
                   'questoes': len(qt), 'minutos': minutos, 'cor': t['cor'],
                   'descricao': ' · '.join(f"{o['id']}" for o in t['objetivos'])})
for i in (1, 2, 3):
    sid = f'g{i}'; qs = sims[sid]
    rnd.shuffle(qs)
    json.dump({'id': sid, 'titulo': f'Prova completa {i} — LPIC-1 101-500', 'minutos': 90, 'questoes': qs},
              open(os.path.join(BASE, 'simulados', sid + '.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    indice.append({'id': sid, 'tipo': 'global', 'rotulo': f'PROVA COMPLETA {i}', 'titulo': f'Simulado 101-500 nº {i}',
                   'questoes': len(qs), 'minutos': 90, 'cor': '#00579D',
                   'descricao': 'Tópicos 101 (8) · 102 (12) · 103 (26) · 104 (14), na proporção do exame.'})
json.dump({'simulados': indice}, open(os.path.join(BASE, 'simulados', 'index.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
for s in indice: print(s['id'], s['questoes'], 'questões', s['minutos'], 'min')
