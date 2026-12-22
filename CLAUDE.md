# App de treino da LPIC-1 (101-500)

Treino interativo dos 23 objetivos da prova 101-500. HTML/CSS/JS puro, **sem
build e sem dependências**. Arquitetura espelhada do app de francês em
`C:\Users\matheusd\français\app`; visual no padrão Control Tower (tokens de cor,
tipografia densa). Textos da interface e do conteúdo em **português**; nomes de
comandos, opções e saídas do terminal em inglês, como na prova.

## Rodar

```powershell
..\iniciar.ps1        # python -m http.server 8010 --directory app
```

O servidor é obrigatório: o app usa `fetch()` para ler os JSON, e o navegador
bloqueia isso em `file://`.

## Estrutura

| Arquivo | Papel |
|---|---|
| `index.html` | casca: topbar, sumário lateral, `<main>` |
| `css/style.css` | todo o visual, tema claro/escuro via `data-tema` |
| `js/storage.js` | `Store`: progresso, anotações e tema em `localStorage` (chave `lpic1.101-500.v1`) |
| `js/shell.js` | `Shell`: bash simulado (parser, expansões, redirecionamentos, pipes, FS em memória, verificadores) |
| `js/exercises.js` | `Ex`: um renderizador por tipo de seção (`Ex.rendre`) |
| `js/app.js` | navegação, painel inicial, abertura de objetivo, botão "a gerar" |
| `js/simulado.js` | `Sim`: simulados cronometrados, correção no fim, nota 200-800 |
| `data/simulados/` | `banco/<tópico>.json` (fonte), `t101…t104.json`, `g1…g3.json` e `index.json` (gerados) |
| `tools/montar_simulados.py` | distribui os bancos nos 7 simulados |
| `data/curriculo.json` | os 23 objetivos: id, título, peso, `pronto`, `secoes`, `utilitarios` |
| `data/<id>.json` | conteúdo de um objetivo (ex.: `103.1.json`, `103.4.json`) |

## Fluxo de conteúdo: um objetivo por vez

O conteúdo é gerado **sob demanda**, um objetivo por pedido. Objetivos com
`"pronto": false` aparecem como "a gerar"; clicar copia para a área de
transferência a instrução de geração (texto em `pedirGeracao`, `js/app.js`).

Ao gerar um objetivo novo:

1. Criar `data/<id>.json` no formato de `data/103.1.json`.
2. Em `data/curriculo.json`, marcar `"pronto": true` e pôr `"secoes": N` (o
   número exato de seções — é o que decide se o objetivo aparece como concluído).
3. Se as tarefas de terminal usarem comandos ou arquivos que o shell não tem,
   implementá-los em `js/shell.js` (ver abaixo).
4. **Validar os labs** rodando cada `resposta` no `Shell` com Node e conferindo
   `Shell.verificar` (receita no fim deste arquivo).

Prontos hoje: `103.1` (18 seções), `103.2` (15 seções), `103.3` (17 seções), `103.4` (16 seções), `103.5` (17 seções), `103.6` (15 seções), `103.7` (17 seções), `103.8` (17 seções), `104.1` (18 seções), `104.2` (17 seções), `104.3` (16 seções), `104.5` (17 seções), `104.6` (16 seções), `104.7` (16 seções), `102.1` (15 seções), `102.2` (15 seções), `102.3` (14 seções), `102.4` (17 seções), `102.5` (17 seções), `102.6` (14 seções), `101.1` (15 seções), `101.2` (16 seções), `101.3` (14 seções).

## Simulados

Quatro por tópico e três provas completas (60 questões, 90 min, distribuição
exata de pesos), sem nenhuma questão repetida entre os sete. A fonte são os
bancos `data/simulados/banco/<tópico>.json`: `{ "103.1": [questões] }`, com
exatamente `3*peso + round(1.5*peso)` questões por objetivo. **Nunca edite
`t*.json`/`g*.json` à mão**: edite o banco e rode `python tools/montar_simulados.py`
(semente fixa; ele recusa banco com contagem errada ou gabarito inválido).

Questão: `{ p, c?: [linhas de código], a?: [opções], r, e }`.
`r` número = uma correta; `r` lista de índices = "escolha DUAS" (tudo ou nada);
sem `a`, `r` lista de textos = digitar (compara ignorando espaços extras e `$ `/`# `
inicial; liste **todas** as formas aceitas). Nota: 65% → 500, interpolada até 200/800.
Histórico e tentativa em andamento ficam em `Store` (`sims`, `simAnd`); o tempo
corre mesmo com a aba fechada.

## Formato de um objetivo

```json
{ "id": "103.4", "titulo": "...", "peso": 4,
  "utilitarios": ["..."], "objetivos": ["..."], "secoes": [ ... ] }
```

Cada seção tem `id` (`s1`, `s2`…), `tipo`, `competencia`
(`conceito` | `sintaxe` | `pratica` | `prova` | `revisao`), `titulo`, `consigna`.
Campos por tipo:

| `tipo` | Campos | Observação |
|---|---|---|
| `ficha` | `resumo?`, `blocos[]` com `subtitulo`, `texto`, `codigo[]?`, `tabela?{cols,linhas}`, `aviso?`, `nota?`, `notaLabel?` | teoria; célula de tabela pode ser `{ "v": "...", "cor": "ok"\|"inf"\|... }` |
| `classificar` | `baldes[{id,rotulo}]`, `itens[{texto,balde,explicacao}]` | |
| `associacao` | `rotuloEsquerda`, `rotuloDireita`, `pares[{esquerda,direita}]` | |
| `comando` | `itens[{tarefa,respostas[],dica?,explicacao}]` | fill-in-the-blank; liste **todas** as formas aceitas em `respostas` |
| `saida` | `itens[{enunciado,contexto[],linhas,respostas[],explicacao}]` | respostas multilinha com `\n` |
| `qcmserie` | `questoes[{pergunta,opcoes[],resposta,explicacao}]` | `resposta` é índice a partir de 0 |
| `lacunas` | `itens[{antes,respostas[],depois,dica}]` | |
| `vf` | `itens[{frase,resposta: bool,justif}]` | verdadeiro ou falso |
| `ordenar` | `itens[]` **já na ordem correta** (o app embaralha), `explicacao?` | sequência de passos |
| `anotacao` | `roteiro[]`, `gabarito[]`, `minPalavras?` (padrão 20) | resposta livre salva no navegador; usado no 103.6 |
| `terminal` | `banner?`, `cenario?`, `ambiente?` (cenário pronto montado por `Shell.ambiente`, ex. `"104.2"`), `preparar?[]`, `tarefas[{enunciado,dica,resposta,verificacoes[]}]` | shell simulado |
| `revisao` | `sugestoes[]` | fechamento; sempre a última seção |

Texto aceita markdown leve (`**negrito**`, `` `código` ``, `*itálico*`), via `Ex.md`.

Todo objetivo precisa de pelo menos uma seção `comando` (é o formato que derruba
gente na prova) e uma `terminal`. Padrão usado até aqui: fichas de conceito
intercaladas com exercícios, um simulado `qcmserie` perto do fim e `revisao`
fechando.

## Terminal: verificar pelo estado, não pelo texto

As tarefas de `terminal` são corrigidas por `Shell.verificar(sh, v)` olhando o
**estado do shell**, não a string digitada — assim qualquer forma correta passa.
Verificadores disponíveis:

| `tipo` | Campos | Passa quando |
|---|---|---|
| `var` | `nome`, `valor?`, `contem?`, `exportada?` | a variável existe com esses atributos |
| `semvar` | `nome` | a variável não existe |
| `arquivo` | `caminho`, `valor?`, `contem?`, `naoContem?`, `linhas?`, `vazio?` | o arquivo existe com esse conteúdo |
| `semarquivo` | `caminho` | o arquivo (ou diretório) não existe |
| `proc` | `padrao` (regex na linha de comando), `existe?`, `estado?` (`R S T`), `usuario?`, `semHup?`, `ni?` (niceness exato), `niMin?` | há (ou não) um processo vivo assim |
| `job` | `padrao` (regex no texto do job), `estado?` (`Running`, `Stopped`), `existe?` | há um job assim no shell |
| `sessao` | `tipoSessao` (`screen`/`tmux`), `nome?`, `existe?` | há uma sessão assim |
| `dir` | `caminho` | o diretório existe |
| `formato` | `caminho`, `valor` (`gz`, `bz2`, `xz`, `tar`, `cpio`) | o arquivo tem a assinatura desse formato |
| `pacote` | `caminho`, `contem[]?`, `naoContem[]?` | o tar/cpio (comprimido ou não) tem esses membros |
| `opcao` | `nome`, `valor?` | opção do `set` (`xtrace`, `noclobber`…) |
| `cwd` | `valor` | diretório atual |
| `saida` | `contem` | algo já impresso na tela durante o lab contém o texto |
| `comando` | `padrao` (regex) | alguma linha digitada casa com a regex |
| `historico` | `padrao` (regex) | alguma entrada do `history` casa |
| `editor` | `caminho?`, `descartou?` (saiu com alterações não gravadas), `editor?` (`vi`/`nano`) | o aluno fechou um editor assim |
| `tabela` | `dev` (`/dev/sdb`), `rotulo` (`dos`/`gpt`) | a tabela GRAVADA no disco é desse tipo |
| `particao` | `dev` (`/dev/sdb1`), `ptipo?` (`linux swap lvm raid efi ext…`), `minMiB?`, `maxMiB?`, `nome?`, `kernel?`, `existe?` | a partição está gravada (com `kernel: true`, o kernel já a enxerga) |
| `fs` | `dev`, `fstipo?` (`ext2 ext4 xfs vfat swap…`), `label?` | há essa assinatura no setor inicial do dispositivo |
| `swapativo` | `dev`, `valor?` | a swap está (ou não) ativa |
| `fslimpo` | `dev`, `valor?` | o fs não tem problemas pendentes (ext: estado clean e superbloco bom; xfs: log limpo) |
| `montado` | `dev`, `dir?`, `valor?`, `opcao?` (ex. `ro`, `noexec`), `usuario?` (montado por usuário comum) | o dispositivo está (ou não) montado (ali, com essa opção) |
| `dpkg` | `pkg`, `estado?` (`ii` `rc` `iU` `ausente`), `auto?`, `versao?` | estado do pacote no banco do dpkg (`sh.pkg.db`) |
| `aptcomp` | `comp`, `valor?` | o componente (universe…) entrou nos índices no último `apt update` |
| `rpm` | `pkg`, `instalado?`, `versao?` (`v-r`), `qtd?` (kernels lado a lado), `auto?` | banco do rpm (`sh.rpm.db`) |
| `repo` | `id`, `ativo?`, `existe?` | seção `[id]` dos `.repo` (`/etc/yum.repos.d`, `/etc/zypp/repos.d`) |
| `gpgchave` | `chave` (`rocky`, `epel`), `valor?` | chave GPG importada |
| `vmid` | `alvo` (`machine-id` \| `chaves`), `mudou?` | machine-id válido e diferente do modelo / as 3 chaves de host trocadas (`sh.vm.orig`) |
| `modulo` | `nome`, `carregado?`, `blacklist?` (está em algum `blacklist` de `/etc/modprobe.d`), `param?` + `valor?` | estado do módulo em `sh.hw` |
| `initrd` | `kernel`, `contem?` (módulo), `recente?` (gerado na última hora), `existe?` | conteúdo do initramfs (`sh.initrd`) |
| `alvo` | `default?`, `atual?`, `agendado?`, `desligar?` (`poweroff`\|`reboot`\|`halt`), `boots?` (mínimo), `ultimo?` | estado de targets/desligamento (`sh.sysd`) |
| `ldcache` | `lib` (soname), `caminho?`, `valor?` | a biblioteca está no cache do `ld.so` (`sh.ldCache`) |
| `grub` | `mbr` (disco) ou `efiId`, `valor?` | `grub-install` foi feito no MBR desse disco / criou `EFI/<id>` |
| `efi` | `next?`, `primeiro?`, `ordem?` (`'0001,0000'`), `label?`+`ativo?`/`existe?`, `timeout?` | estado da NVRAM (`sh.efi`) |
| `lvm` | `pv?`, `vg?`, `lv?`, `npv?`, `minGiB?`/`maxGiB?`, `fstipo?`, `fsCheio?`, `existe?` | PV/VG/LV existem; `fsCheio` = o fs ocupa o LV inteiro (houve `-r`/`resize2fs`) |
| `locatedb` | `caminho`, `valor?` (false = ausente) | o caminho está na base do locate (houve `updatedb`) |
| `link` | `caminho`, `alvo?` (texto exato), `quebrado?`, `existe?` | há (ou não) um link simbólico assim |
| `hardlink` | `caminho`, `com` | os dois nomes são o mesmo inode |
| `nlinks` | `caminho`, `valor` | o contador de links do inode |
| `modo` | `caminho`, `valor?` (octal, ex. `2770`), `dono?`, `grupo?` | o arquivo tem esse modo/dono/grupo |
| `umask` | `valor` (`0027`) | a umask atual do shell |
| `fstab` | `dir`, `dev?` (resolve UUID=/LABEL=), `fonte?` (regex no 1º campo), `fstipo?`, `opcao?` (texto ou lista), `pass?`, `existe?` | o `/etc/fstab` tem uma linha assim |
| `superbloco` | `dev`, `campo` (`maxMont`, `intervalo` em s, `reservPct`, `label`, `montagens`, `errosComport`, `tipo`), `valor` | campo do superbloco ext* |

Prefira `var`, `arquivo`, `dir`, `formato`, `pacote`, `opcao`, `cwd`. Use `comando` só quando a forma
**é** o que se ensina (ex.: exigir `<` em `wc -l < arq`) e combine com outro
verificador. Use caminhos absolutos em `arquivo`.

## O shell simulado (`js/shell.js`)

- `BUILTINS` lista os builtins; `BIN` mapeia caminho no disco → implementação, e
  é o que `PATH`, `type` e `which` enxergam.
- Comandos novos: `CMD.nome = (sh, argv, stdin) => ({ saida, erro, status })`,
  mais a entrada em `BIN` (ou em `BUILTINS`).
- Arquivos iniciais ficam em `criarFS()`; cada objetivo acrescenta os seus num
  bloco comentado (`/* ---- material do 103.4 ---- */`). `/root` é ilegível de
  propósito, para gerar `Permission denied`.
- Já cobre: variáveis e `export`, quoting, `$(…)`, histórico (`!!`, `!$`, `!n`;
  `[!…]` não expande, como no bash), `;` `&&` `||`, pipes e `|&`, `>` `>>` `2>`
  `2>>` `&>` `&>>` `>|` `2>&1` (com a semântica de ordem correta), `<`, here
  documents (`<<`, `<<-`, delimitador citado) e here strings (`<<<`), noclobber.
- **Globbing** (`*`, `?`, `[…]`, `[!…]`, classes `[[:digit:]]`; ocultos só com
  padrão iniciado por ponto; sem casamento fica literal; aspas desligam) e
  **expansão de chaves** (`{a,b}`, `{1..5}`), em `expandirPalavra`.
- Comandos: `ls` (`-a -d -F`, vários argumentos), `cat`, `cp`/`mv` (regra do
  destino-diretório, `-r -a -n -v`, mensagens de erro do GNU), `rm`, `rmdir`
  (`-p`), `mkdir`, `touch`, `find` (`-name -iname -type -empty -maxdepth`, `!`,
  `-exec … \;`/`+`, `-delete`), `tee`, `xargs` (`-n -I -0 -r -t`), `grep`,
  `sort` (`-n -r -u -t -k -o`), `uniq`, `cut`, `paste`, `tr`, `wc`, `head`,
  `tail`, `nl`, `tac`, `seq`, `sed` básico (`s///gip`, `p`, `d`, `q`, endereços,
  `-n -e -i`), `sudo` (só repassa).
- **Formatos binários simulados**: `gzip`/`gunzip`/`zcat`, `bzip2`/`bunzip2`/
  `bzcat`, `xz`/`unxz`/`xzcat` (`-d -k -c`), `tar` (`c x t`, `z j J`, `f`, `v`,
  `-C`, forma sem traço), `cpio` (`-o -i -d -t`), `dd` (`if of bs count`,
  `/dev/zero`, `/dev/urandom`) e `file`. Um arquivo comprimido/empacotado é
  **texto** com o magic number real na frente e o conteúdo em base64 (ver
  `MAGIC`/`empacotar` em `shell.js`) — por isso atravessa pipes e `>`.
- **Processos e jobs** (103.5): tabela de processos em `sh.procs` (sistema com
  init, cron, sshd, apache2, um `python3 servidor.py` e um `travado.sh` que
  ignora SIGTERM), `&`, `jobs`, `fg`, `bg`, `wait`, `disown`, `$!`, `$$`,
  `kill` (sinais por número/nome, `%job`, permissão por dono, `sudo`),
  `pgrep`/`pkill`/`killall`, `ps` (padrão, `aux`, `-ef`, `-u`, `-p`, `-C`, `-o`,
  `--sort`), `top` (`-b -n`), `free`, `uptime`, `watch`, `nohup` (+`nohup.out`),
  `screen` e `tmux` (sessões desanexadas), `sleep` e `yes`.
  - **Relógio**: `sh.relogio()` (Date.now) + `sh.desvio`. Um `sleep N &` vive N
    segundos reais. Um comando demorado **sozinho na linha** prende o prompt
    (`rodar` devolve `bloqueado: true`); dentro de uma linha composta o tempo
    "pula" (`desvio`).
  - **API do terminal**: `Shell.teclado(sh, 'C'|'Z'|'q')` entrega SIGINT/SIGTSTP
    (ou sai do `top`), `Shell.tique(sh)` libera o prompt quando o processo em
    primeiro plano termina. `exercises.js` chama `tique` a cada 250 ms.
  - Avisos de job (`[1]+  Done …`) saem no fim de `rodar`, como o bash faz antes
    do prompt.
- **Prioridades** (103.6): `nice` (`-n`, forma antiga `-10`/`--10`, sem
  argumentos imprime `sh.ni`; negativo sem root avisa e roda em 0), `renice`
  (`-n` absoluto, `-p -u -g`, mensagens do util-linux), `p.ni` em cada processo,
  `ps -l`/`-el` (`PRI = 80 + NI`), `ps -o ni`, `--sort=ni`, `top` com `PR = 20 + NI`
  e o campo `ni` da linha `%Cpu(s)`.
- **Regex** (103.7): `regexParaJs(src, ere)` converte BRE/ERE POSIX para RegExp
  (`\( \) \{ \} \+ \? \|` na BRE, classes `[[:digit:]]`, `\<` `\>`, retrovisores,
  `*` inicial literal, erros do GNU como `character class syntax is [[:space:]]…`).
  `grep`/`egrep`/`fgrep` completos (`-E -F -G -i -v -c -n -l -L -o -w -x -r -h -H
  -q -s -e -f -A -B -C -m`, prefixo de nome com vários arquivos, status 0/1/2).
  O `sed` usa o mesmo conversor (BRE, ou ERE com `-E`/`-r`), aceita `!` no
  endereço e flag numérica no `s`. Material em `~/regex/`.
- **Editores** (103.8): `vi`/`vim`/`view` (`-R`, `+N`) e `nano` em tela cheia.
  `CMD.vi` só guarda o estado em `sh.editor`; o terminal (`exercises.js`) vê
  isso depois de `executar`, esconde o corpo e manda cada tecla para
  `Shell.editorTecla(sh, k)` (`'a'`, `'Esc'`, `'Enter'`, `'C-x'`…), desenhando
  `Shell.editorTela(sh)`. vi: modos normal/inserção/linha, `hjkl w b e 0 ^ $ gg G`,
  contagens, `i a o I A O`, `d c y` + movimento, `x r J ~ p P u Ctrl+R`, `/ ? n N`,
  `:w :q :wq :x ZZ ZQ :q! :w! :e! :N :set nu :%s`, com as mensagens do vim 8.2
  (`E37`, `E45`, `E212`, `3 fewer lines`…). Fora de casa (`/etc`, `/usr`) só
  root grava. nano 6.2: `^O ^X ^K ^U ^W ^C ^_` e F-keys. Não há `.` (repetir),
  modo visual nem `:!`. Material em `~/editor/`.
- **Discos** (104.1): `sh.discos` com `sda` (40 GiB, GPT, em uso: `/` e `/boot/efi`),
  `sdb` (20 GiB, vazio) e `sdc` (10 GiB, MBR com um ext4 `dados` antigo). Cada disco
  tem `parts` (tabela gravada), `kparts` (o que o kernel vê — `w` num disco em uso
  dá *Device or resource busy* e só `partprobe` atualiza) e `assin` (assinaturas de
  fs **por setor inicial**: recriar a partição no mesmo lugar reencontra o fs velho).
  `fdisk` (`-l`, menu `m p n d t l a o g w q`, estendida/lógicas, aliases),
  `gdisk` (`-l`, converte MBR, códigos `8300`…, `w` + `Y`), `parted` (interativo ou
  por argumentos, `-s`, `-l`, grava na hora; `mklabel mkpart rm print unit set name`),
  `partprobe`, `mkfs` (`-t`, padrão ext2), `mke2fs`/`mkfs.ext2/3/4` (`-t -j -L -F`,
  pergunta *Proceed anyway?*), `mkfs.xfs`/`mkfs.btrfs` (`-f`), `mkfs.vfat`/`fat`/`msdos`
  (`-F -n -I`), `mkfs.exfat`, `mkswap`, `swapon` (`--show -s -a`), `swapoff`, `lsblk`
  (`-f -o -p`), `blkid`, `/proc/partitions`, `/proc/swaps`, `printf`. Tudo exige
  `sudo` (`sh._root`), com as mensagens reais de *Permission denied*.
  - **Diálogos**: programas de perguntas são geradores (`function*`) que fazem
    `yield 'prompt'`; `iniciarPrograma` guarda `sh.dialogo` e o terminal manda cada
    Enter para `Shell.dialogo(sh, linha)` (`null` = Ctrl+C). Com stdin real (pipe,
    `<`, here document) o gerador é alimentado pelas linhas, sem diálogo. No Node:
    `Shell.rodar(sh, 'sudo fdisk /dev/sdb')` e depois `Shell.dialogo(sh, 'n')`…
- **Integridade** (104.2): superbloco ext* completo (`extNovo`/`garantirExt`: blocos,
  inodes, grupos, contagem/máximo de montagens, intervalo, % reservado, estado,
  `problemas` que o e2fsck encontra, `arquivos` do volume, injetados em `sh.fs` ao
  montar e recolhidos ao desmontar). `mount`/`umount` mínimos (*target is busy* se o
  cwd está dentro), `df` (`-h -H -T -i -t -x --total`, caminho), `du` (`-s -h -a -c -m
  -d/--max-depth`), `fsck` (fachada, `-N -t`; `fsck.xfs` não faz nada), `e2fsck`
  (`-n -y -p -f -b`, perguntas *Fix<y>?* como diálogo, `a` = sim a tudo, códigos 0/1/4/8),
  `tune2fs` (`-l -c -C -i -L -m -r -e -j -O -U`), `dumpe2fs` (`-h`), `mke2fs -n`,
  `xfs_repair` (`-n -L`, log sujo), `xfs_db` (`-r -c frag|sb|p`, interativo), `xfs_fsr`,
  `xfs_admin`. Cenário do lab: `Shell.ambiente(sh, '104.2')` — sdb1 ext4 com erros e
  montado, sdb2 XFS com log sujo, sdb3 ext4 com superbloco primário corrompido.
- **Montagem** (104.3): `/etc/fstab` real (UUIDs deste shell), `mount` completo (`-t -o -a -v -r -w -L -U`,
  `UUID=`/`LABEL=`/`PARTUUID=`/`/dev/disk/by-*`, um argumento só = busca no fstab, `-o remount,…`,
  opções efetivas em `sh.optMont` — `user` ⇒ `nosuid,nodev,noexec`, usuário comum monta linha `user`/`users`,
  dica *fstab has been modified* até o `daemon-reload`), `umount` (`-l`, por UUID), o conteúdo antigo do
  ponto de montagem fica **escondido** (`sh._ocultos`) até desmontar, `/proc/mounts`, `findmnt` (`-l -n -t
  --fstab`), `blkid -s -o value|device|export -L -U`, `systemd-escape` (`-p -u --suffix=`), `systemctl`
  (`start stop restart enable disable --now status is-active is-enabled cat daemon-reload list-units -t mount`)
  para unidades `.mount` em `/etc/systemd/system` (cache até o `daemon-reload`, *bad unit file setting* se o
  nome não bate com `Where=`, cria o `Where=`) ou geradas do fstab. Escrita em `/etc /usr /bin /sbin /boot /mnt
  /media` sem root → *Permission denied* (redirecionamento, `tee`, `touch`, `mkdir`): `sudo echo … >> /etc/fstab`
  falha como no bash. Sistema montado `ro` → *Read-only file system*. Cenário: `Shell.ambiente(sh, '104.3')` —
  sdb1 ext4 *projetos*, sdb2 XFS *backup*, sdb3 vfat *PENDRIVE*, tudo desmontado; `/mnt/projetos` com um
  `NAO-MONTADO.txt` que some ao montar.
- **Permissões** (104.5): cada entrada de `sh.fs` tem `modo` (com 7000), `dono`, `grupo`, `mtime`. As de
  `criarFS` ganham padrão em `meta()` (755/644; aluno sob `/home/aluno`, root no resto; `/tmp` 1777, `/root`
  700); as novas passam pelo **Proxy** `vigiarFS` (666/777 & ~`sh.umask`, dono = `usuarioAtual`, grupo herdado de
  diretório SGID; sobrescrever preserva modo/dono). `pode(sh, p, 4|2|1)` é checado em `cat`, redirecionamento,
  `tee`, `touch`, `mkdir`, `rm` (w+x no diretório; sticky → *Operation not permitted*), `cd` e execução. Usuários
  em `USUARIOS` (root, aluno ∈ sudo/dev, maria ∈ dev, joao) e `GRUPOS`; `sudo -u maria cmd` age como ela.
  `ls -l/-ld/-la/-n` (com `total`), `chmod` (octal, simbólico com `X s t`, `+w` sem quem respeita a umask, `-R -v
  -c`), `chown` (`u`, `u:g`, `u.g`, `:g`, `u:`; limpa SUID/SGID), `chgrp`, `umask` (`-S`, octal, simbólico),
  `stat` (padrão e `-c %a %A %U %G %u %g %n %s %F`), `id`, `groups`, `whoami`, `find -perm (N|-N|/N) -user -group`
  (com *Permission denied* em `/root`). Cenário `Shell.ambiente(sh, '104.5')`: `~/perm`, `/tmp/rascunho-maria.txt`,
  `/srv/equipe` (root 755), SUID/SGID em `/usr/bin` (passwd, su, wall, chage), `/etc/shadow` 640 root:shadow.
- **Links e inodes** (104.6): hard link = duas chaves de `sh.fs` com o **mesmo objeto**; symlink = entrada
  `{ link: 'texto' }`. O Proxy segue links em toda leitura `sh.fs[p]` (`caminhoReal`, até 40 níveis) e
  `sh.fs.__raw__` (`lst(sh, p)`, `metaL`) lê sem seguir. **Gravar num arquivo existente altera o objeto no lugar**
  (todos os hard links veem); gravar num link grava no alvo. `inodeDe(e)` numera sob demanda. `ln` (`-s -f -n/-T
  -v -r`, destino-diretório, *hard link not allowed for directory*, *Invalid cross-device link* via `montagemDe`,
  *File exists*, *are the same file*), `readlink` (`-f -e -m`), `realpath`, `unlink`, `ls -i`/`-F @`/`->` (com
  `-l`, link dado como argumento não é seguido), `stat` (não segue; `-L`; `%i %h %N`), `find -type l -xtype -inum
  -samefile -links`, `rm`/`mv` não seguem (mv mantém o inode, cp cria outro), `cd` + `pwd -P` físico. Expansão do
  `~` em palavras sem aspas. Cenário `Shell.ambiente(sh, '104.6')`: `~/links` com `relatorio.txt`, `config/app.conf`,
  `versoes/app-1.0|2.0` e `atual -> versoes/app-1.0`; `/boot/efi` é outro fs.
- **find / locate / whereis** (104.7): o `find` tem parser de expressão completo (`!`/`-not`, E implícito/`-a`,
  `-o`, `\( \)`), testes `-name -iname -path -regex -type -xtype -size` (arredonda para cima, unidades `c k M G`,
  sem unidade = blocos) `-mtime -mmin -newer` (usa `mtime` das entradas) `-user -group -perm -empty -links -inum
  -samefile -readable…`, ações `-print -print0 -ls -exec \;/+ -ok -delete -prune -quit` e `-maxdepth -mindepth
  -xdev`; mensagens do GNU (*paths must precede expression* + *possible unquoted pattern*). O `locate` consulta
  `sh.locateDb` (fotografia feita pelo `updatedb`, só root, que lê PRUNEPATHS/PRUNENAMES/PRUNEFS de
  `/etc/updatedb.conf`); opções `-i -c -l -b ('\\nome' exato) -e -r -S`. `whereis [-b -m -s]` olha diretórios
  fixos + man pages. Cenário `Shell.ambiente(sh, '104.7')`: árvore FHS inteira, binários do `BIN` como arquivos,
  man pages, logs grandes em `/var/log/nginx`, `~/busca` com tamanhos e idades variados; base criada "6 h atrás".
- **LVM** (102.1): `sh.lvm = { pvs, vgs }`, PE de 4 MiB, PV perde 1 MiB. `localizarDev` reconhece `/dev/VG/LV`,
  `/dev/mapper/VG-LV` e `VG/LV` (o LV é um "disco" sem tabela com `assin`), então `mkfs`, `mount`, `mkswap`, `df`,
  `blkid`, `fsck` funcionam nele; `canonDev` normaliza para `/dev/mapper/…` (como o `mount`/`df` reais mostram).
  `localizarDevBase` é o antigo (só `/dev/sdX[N]`). `r.fsBytes` = tamanho do fs (`f.bytesFs`): o `lvextend` sem
  `-r` deixa o `df` no tamanho antigo até o `resize2fs`. Comandos: `pvcreate` (recusa disco particionado, apaga
  assinatura velha), `vgcreate`/`vgextend` (criam o PV se preciso), `lvcreate -L/-l N|%FREE|%VG -n`, `lvextend`/
  `lvreduce`/`lvresize` (`-r`), `lvremove`, `pvs vgs lvs`, `pvdisplay vgdisplay lvdisplay`, `resize2fs`; o `lsblk`
  mostra os LVs como filhos de cada PV (TYPE lvm, 253:N). Tamanhos como o LVM: `<18.00g`. Todos exigem root.
  Cenário `Shell.ambiente(sh, '102.1')`: sdb GPT com sdb1 2 GiB (swap) e sdb2 ~18 GiB (lvm); sdc vazio.
- **GRUB 2 / UEFI** (102.2): `gerarGrubCfg` monta o `grub.cfg` "executando" os scripts **executáveis** de
  `/etc/grub.d` em ordem, com as variáveis de `/etc/default/grub` lidas como o sh leria (valor com espaço sem aspas →
  `/etc/default/grub: N: x: not found` e variável vazia). Respeita `GRUB_DEFAULT` (`saved`), `GRUB_TIMEOUT(_STYLE)`,
  `GRUB_CMDLINE_LINUX(_DEFAULT)`, `GRUB_DISABLE_RECOVERY`, `GRUB_DISABLE_SUBMENU`, `GRUB_DISABLE_OS_PROBER=false`
  (acha o Windows da ESP), `40_custom` (do 3º linha em diante). `grub-mkconfig` exige root; sem `-o` imprime;
  `update-grub` = `-o /boot/grub/grub.cfg`. `grub-install`: `i386-pc` exige o **disco** (partição → erro de
  blocklists; GPT sem BIOS boot → erro de embedding) e grava em `sh.grub.mbr`; `x86_64-efi` (padrão) exige ESP vfat
  (`--efi-directory`), cria `EFI/<id>` e a entrada na NVRAM (`--removable`, `--no-nvram`). `efibootmgr` (`-v -o -n
  -N -t -c -d -p -L -l -b -B -a -A`) sobre `sh.efi` (`efiDe`). Cenário `Shell.ambiente(sh, '102.2')`: UEFI com
  Windows na ESP, dois kernels, `/etc/default/grub` do Ubuntu, `sdb` MBR com `sdb1` ext4.
- **Bibliotecas** (102.3): ELF no fs = `{ exec, elf: { needed, saida } }`; biblioteca = `{ so: { soname, needed } }`;
  comandos do `BIN` têm dependências em `LIBS_BIN`. `executarArquivo` chama `executarElf`, que resolve o fecho
  transitivo (`resolverDeps`/`acharLib`): `LD_LIBRARY_PATH` **só se exportada** (o prefixo `VAR=x cmd` exporta) →
  `sh.ldCache` → `/lib`, `/usr/lib`; falha com *error while loading shared libraries*. O `sudo` esconde
  `LD_LIBRARY_PATH`/`LD_PRELOAD` (env_reset). `ldd` (`not found`, `not a dynamic executable`). `ldconfig` lê
  `/etc/ld.so.conf` (`include` com glob), cria links de soname (a versão mais nova vence), reconstrói o cache e
  `/etc/ld.so.cache`; `-p -v -n -N -X`, diretórios extras como argumento; sem root só `-p`/`-n`/`-N`. Cenário
  `Shell.ambiente(sh, '102.3')`: libs em `/lib/x86_64-linux-gnu`, `/opt/relatorio` (lib fora do cache) e
  `/usr/local/lib/libgrafico.so.2.0.1` sem link de soname (já coberto pelo `libc.conf`, falta só o `ldconfig`).
- **Pacotes Debian** (102.4): `REPO` (catálogo jammy: versão, `vNova` em -updates, componente, Depends/Recommends/
  Suggests, arquivos, conffiles, tamanhos, saída do executável) e `sh.pkg = { db, comps, suites, cache, debs }`
  (`pkgDe`). Instalar cria os arquivos no fs (executáveis rodam via `elf`); remover apaga menos os conffiles (`rc`),
  purge apaga tudo e os diretórios próprios vazios. `apt`/`apt-get` (`aptMain`) rodam como diálogo
  (`iniciarPrograma`) para o `Do you want to continue? [Y/n]` (só pergunta se há pacotes extras; remoção no `apt`
  sempre; `-y` pula); `update` lê o `sources.list` (+ `.d/*.list`) e só então os componentes ficam visíveis;
  `upgrade` segura (kept back) o que exige pacote novo (`DEP_NOVA`: kernel), `full-upgrade`/`dist-upgrade` instala;
  `autoremove` usa as marcas automáticas; `-f`/`--fix-broken` conserta `iU`; `install ./arq.deb`; `download`,
  `clean`, `-s`, `-d`, `--no-install-recommends`. `apt-cache` (`search show depends rdepends policy pkgnames`) e
  `apt search/show/list/policy`. `dpkg` (`-l -L -S -s -c -I -i -r -P --configure --get-selections`), `dpkg-query`.
  `dpkg-reconfigure tzdata` interativo (área/cidade por número ou nome; `-f noninteractive`) grava `/etc/timezone` e
  `/etc/localtime`. Com `sh.pkg` presente, o "command not found" sugere o pacote (como o Ubuntu). Cenário
  `Shell.ambiente(sh, '102.4')`: sources.list só main/restricted, 5 atualizações (2 do kernel), PATH com
  `/usr/games`, `~/downloads/ferramenta_1.4.2-1_amd64.deb` que depende de `jq`.
- **Pacotes RPM** (102.5): catálogo `RPKG` (Rocky 9.4: baseos/appstream/extras/crb/epel; `nova` = atualização;
  epoch; kernel `installonly`) e `sh.rpm = { db: {nome: [inst…]}, meta, chaves, locais }` (`rpmDe`). Os repositórios
  são lidos dos `.repo` a cada comando (`lerRepos`), então editar `enabled=` funciona. `dnf`/`yum` (`dnfMain`) em
  diálogo `Is this ok [y/N]` (Enter = não), importação de chave GPG na 1ª instalação do repo, `install ./arq.rpm`,
  `remove` leva órfãos, `upgrade` instala kernel ao lado, `provides`, `check-update`, `config-manager`, `download`.
  `rpm` (`-q[a i l c d R f p]`, `-i/-U/-F` com `-vh`, `-e`, `--nodeps`, `--test`, `-V` com `S.5....T.`, `-K`,
  `--import`); conffile alterado vira `.rpmsave`. `rpm2cpio` gera o formato interno do `cpio` (sem entradas de
  diretório: precisa `-d`); `cpio -iv` passou a listar os nomes. `zypper` (`lr se in rm up if lu ar rr ref`) sobre
  os mesmos repositórios. Cenário `Shell.ambiente(sh, '102.5')`: `~/downloads/ferramenta-1.4.2-1.el9.x86_64.rpm`
  depende de `jq`.
- **Convidado de VM** (102.6): `sh.vm = { virt, vendor, produto, uuid, orig }` e `sh.cloudinit`. `systemd-detect-virt`
  (`-c -v -q --list`; sem `sh.vm` responde `wsl`), `hostname`, `hostnamectl` (`status`, `set-hostname` grava
  `/etc/hostname`), `uuidgen`, `dbus-uuidgen` (`--ensure --get`), `systemd-machine-id-setup` (só gera se
  `/etc/machine-id` estiver vazio/ausente), `dmidecode` (root; `-s system-uuid`…), `ssh-keygen` (`-A` cria só as
  chaves ausentes; `-l -f` com fingerprint derivado do conteúdo), `cloud-init` (`status [--long]`, `query`,
  `clean [--logs] [--machine-id]`), `lsmod`/`lspci -k`/`modinfo` com módulos virtio, `truncate -s 0`. Cenário
  `Shell.ambiente(sh, '102.6')`: clone KVM do `ubuntu-modelo`, IDs do modelo em `~/modelo.txt`.
- **Hardware e módulos** (101.1): catálogo `HWMOD` (tamanho, deps, `.ko`, parâmetros, alias) e
  `sh.hw = { mods: {nome: {refs}}, log, t, params }`. `refs` = uso por processos (impede remoção). `modprobe`
  (deps em ordem, `-r` leva as ociosas, `-v -n --show-depends -c`, `param=valor`; blacklist NÃO bloqueia o manual),
  `insmod` (caminho do `.ko`; sem deps → *Unknown symbol* + linha no dmesg), `rmmod` (*in use by*), `depmod`,
  `dmesg` (root; `-T -c -C`), `lsusb` (`-t -v -d`), e `lsmod`/`lspci`/`modinfo` passam a usar `sh.hw` quando
  existe. `hwSync` mantém `/proc/modules`, `/sys/module/*` e os nós de `/dev` (udev: `/dev/video0` só com
  uvcvideo; regras `SYMLINK+=` de `/etc/udev/rules.d` para video4linux). `udevadm info/monitor/control/trigger`.
  Arquivos com `dispositivo: {tipo:'b'|'c', major, minor}` aparecem no `ls -l` como `brw…  8, 0`. Cenário
  `Shell.ambiente(sh, '101.1')`: desktop físico, webcam com `uvcvideo` na blacklist, `/proc` e `/sys` populados.
- **Boot e logs** (101.2): `sh.journal = { boots: [{ id, ini, fim, ents: [[ms, prio, ident, pid, msg, kernel?, unidade]] }] }`
  (o último é o atual). `journalctl` (`-b [N|ID] --list-boots -k -p X[..Y] -u -n -r -e -f -g -S/--since -U -o
  short-monotonic|cat|verbose --disk-usage`). `systemd-analyze` (`time blame critical-chain`, de `sh.bootInfo`).
  initramfs: `sh.initrd = { versão: { mods, mtime } }`, `lsinitramfs`, `update-initramfs -u/-c/-d [-k VER|all]`
  (lê `/etc/initramfs-tools/modules`), `mkinitramfs -o`; `dracut` só explica que é do RHEL. Cenário
  `Shell.ambiente(sh, '101.2')` = cenário do 102.2 (GRUB/UEFI) + `/proc/cmdline`, `/sys/firmware/efi`, 3 boots no
  journal (o -1 caiu em emergência por `/dados`), `dmesg` do boot atual, `/var/log/*` (0640 syslog:adm).
- O `grep` passou a respeitar a permissão de leitura (antes lia qualquer arquivo).
- **Targets e desligamento** (101.3): `sh.sysd = { atual, ant, agendado, boots, ultimo }`; o padrão é o link
  `/etc/systemd/system/default.target`. Quando `sh.sysd` existe, `systemctl` passa primeiro por `sysdTargets`
  (`get-default set-default isolate rescue emergency default poweroff reboot halt suspend list-units/list-unit-files
  -t target|service list-dependencies` e `is-active/status/cat` de targets e de alguns serviços); o resto cai no
  `systemctl` de montagens (`systemctlMount`). `runlevel` (anterior/atual), `init N`/`telinit N` (→ isolate; 0/6
  desligam; `q`), `shutdown` (`-h -P -H -r -c -k --show`, `now +M HH:MM`, padrão +1, mensagem de broadcast),
  `wall` (argumento ou stdin), `reboot`/`poweroff`/`halt`. Desligar "religa" o shell no alvo padrão (`boots++`).
  Cenário `Shell.ambiente(sh, '101.3')`: GUI como padrão, `/etc/acpi/events`, `logind.conf`, `~/legado/inittab` e
  `~/legado/rc.d/rcN.d` do SysV.
- Não há `od`, `md5sum`/`sha256sum`, `split`,
  `less` nem `ls -l` real — implemente quando o objetivo exigir (103.5, 104.5…).
- É um simulador honesto, não um bash: a saída deve ser **igual à do GNU real**
  nos casos que o lab usa, porque o aluno compara com o WSL.

## Validar um lab com Node

```js
// node valida.js  (rodar a partir de app/)
const fs = require('fs'), vm = require('vm');
const ctx = { btoa, atob, TextEncoder }; vm.createContext(ctx);   // nativos no navegador, não no vm
// editor: ctx.Shell.rodar(sh, 'vi arq'); depois ctx.Shell.editorTecla(sh, 'd') tecla a tecla ('Esc', 'Enter', 'C-x'…)
vm.runInContext(fs.readFileSync('js/shell.js', 'utf8') + ';this.Shell=Shell;', ctx);
const sh = ctx.Shell.criar(); sh._saidaTotal = '';
const r = ctx.Shell.rodar(sh, 'ls /root 2> erros.txt');   // heredoc: linhas separadas por \n · teclas: ctx.Shell.teclado(sh, 'Z')
r.linhas.forEach(l => sh._saidaTotal += l.txt + '\n');
console.log(ctx.Shell.verificar(sh, { tipo: 'arquivo', caminho: '/home/aluno/erros.txt', contem: 'Permission denied' }));
```

Rode as tarefas de um lab **em sequência no mesmo `sh`**, como o aluno faria, e
confirme que cada uma passa — e, quando der, que a forma errada clássica falha.
