# LPIC-1 101-500 — treino interativo

Um app de estudo para a prova **LPIC-1 101-500** (objetivos v5.0) que roda no
navegador. Ele cobre **os 23 objetivos da prova** com explicações completas, exercícios no
formato real das questões e um **terminal Linux simulado**, em que as tarefas
são verificadas pelo estado do sistema, e não por comparação de texto.

Funciona em HTML, CSS e JavaScript puros: sem dependências, sem build e sem
backend. Só é preciso um servidor estático local.

```
23 objetivos · 369 seções · 36 labs de terminal · 308 tarefas verificáveis
7 simulados (4 por tópico + 3 completos de 60 questões / 90 min)
```

## Como rodar

O app carrega os dados com `fetch()`, que o navegador bloqueia em `file://`.
Por isso, abrir o `index.html` com duplo clique **não** funciona: é preciso
um servidor local.

**Windows (PowerShell):**

```powershell
.\iniciar.ps1          # abre http://localhost:8010
```

**Qualquer sistema com Python 3:**

```bash
python servidor.py 8010 app
# depois abra http://localhost:8010
```

O `servidor.py` é um `http.server` que manda `Cache-Control: no-store`. Sem
isso, o navegador reaproveita cópias antigas do `curriculo.json` e dos `.js`.
Também serve `python -m http.server -d app 8010`, mas aí pode ser preciso
forçar a atualização (Ctrl+F5) depois de mudar algum arquivo.

## O que tem em cada objetivo

Cada objetivo é um percurso de seções encadeadas. Os tipos de exercício foram
escolhidos pelo formato da prova, que mistura múltipla escolha e
**fill-in-the-blank** (você digita o comando, sem alternativas).

| Seção | O que faz |
|---|---|
| `ficha` | Explicação completa: tabelas, saída real dos comandos e as pegadinhas clássicas |
| `terminal` | **Shell simulado** com tarefas que se verificam sozinhas ao serem cumpridas |
| `comando` | Fill-in-the-blank: você digita o comando exato |
| `saida` | Ler uma saída real e extrair a resposta |
| `lacunas` | Completar a flag ou o argumento que falta |
| `qcmserie` | Simulado de múltipla escolha do objetivo, com justificativa |
| `vf` | Verdadeiro ou falso, com explicação |
| `associacao` | Ligar comando ↔ efeito |
| `classificar` | Separar itens em categorias (ex.: "muda agora" × "só no próximo boot") |
| `ordenar` | Pôr uma sequência na ordem (ex.: as etapas do boot) |
| `anotacao` | Explicar com as próprias palavras e comparar com o gabarito |
| `revisao` | Marcar o que ainda não está automático |

O progresso fica no `localStorage` do navegador. O botão `⟲` zera tudo, o
botão de sol alterna entre os temas claro e escuro, e as setas `←`/`→` navegam
entre as seções.

## O terminal simulado

O coração do app é `app/js/shell.js`: um interpretador de shell escrito do
zero, com um sistema de arquivos em memória. Não é um vídeo nem um texto
estático: você digita, e o estado muda.

- **Shell:** variáveis, `export`, aspas, `$?`, `&&`/`||`, pipes,
  redirecionamentos, here-docs, expansão de histórico (`!!`, `!$`), globbing,
  `source` × subshell e `PATH`.
- **Sistema de arquivos:** donos, grupos, permissões (inclusive SUID, SGID e
  sticky), `umask`, links simbólicos e físicos com inodes, e arquivos de
  dispositivo (`b`/`c`, major/minor).
- **Mais de 220 comandos**, entre eles:

| Área | Exemplos |
|---|---|
| Texto e arquivos | `grep` `sed` `awk` `cut` `sort` `tr` `find` `locate` `tar` `cpio` `gzip` `xz` `dd` `vi` |
| Processos | `ps` `top` `kill` `jobs` `nice` `renice` `nohup` |
| Discos | `fdisk` `gdisk` `parted` `mkfs.*` `fsck` `tune2fs` `mount` `fstab` LVM (`pvcreate` … `lvextend`) |
| Boot | `grub-mkconfig` `update-grub` `grub-install` `efibootmgr` `update-initramfs` `lsinitramfs` |
| systemd | `systemctl` (targets, `isolate`, `set-default`), `journalctl` (com boots anteriores), `systemd-analyze` |
| Desligamento | `shutdown` (agendar, cancelar, `-k`), `wall`, `runlevel`, `telinit` |
| Pacotes Debian | `apt` `apt-get` `apt-cache` `dpkg` `dpkg-reconfigure`, `sources.list` |
| Pacotes RPM | `rpm` `rpm2cpio` `dnf` `yum` `zypper`, `/etc/yum.repos.d` |
| Hardware | `lspci` `lsusb` `lsmod` `modprobe` `insmod` `rmmod` `modinfo` `dmesg` `udevadm`, `/proc` e `/sys` |
| Bibliotecas | `ldd` `ldconfig`, `LD_LIBRARY_PATH` |
| Virtualização | `systemd-detect-virt` `hostnamectl` `systemd-machine-id-setup` `ssh-keygen -A` `cloud-init` |

Os comandos seguem o comportamento real, inclusive nas falhas:

- `dpkg -i` com dependência faltando deixa o pacote em `iU`;
- `insmod` sem as dependências falha com *Unknown symbol in module*;
- `apt upgrade` segura o kernel (*kept back*), e `full-upgrade` o instala;
- o `dnf` pergunta `[y/N]` (Enter cancela) e pede para importar a chave GPG
  de um repositório novo;
- `rmmod` recusa um módulo em uso;
- `dmesg` exige root no Ubuntu;
- sem `sudo`, cada comando dá a mensagem de erro que daria de verdade.

### Labs com cenário

Cada objetivo tem um lab que monta um cenário próprio
(`Shell.ambiente(sh, '<id>')`), com um problema a resolver. Alguns exemplos:

- **101.1:** a webcam USB não funciona porque o driver está na blacklist;
- **101.2:** investigar no journal por que o boot de ontem caiu em modo de
  emergência;
- **102.4:** um `.deb` interno com dependência faltando, e um pacote que só
  existe no *universe*;
- **102.6:** uma VM recém-clonada com o machine-id e as chaves SSH do modelo.

As tarefas são conferidas por **verificadores de estado**: o pacote está
`ii`? O módulo está carregado? O `grub.cfg` foi regenerado? Qualquer
caminho válido até o resultado conta como certo.

## Simulados

Além dos exercícios de cada objetivo, há simulados no formato da prova:

| Simulado | Questões | Tempo |
|---|---|---|
| Tópico 101 — System Architecture | 13 | 20 min |
| Tópico 102 — Installation and Package Management | 20 | 30 min |
| Tópico 103 — GNU and Unix Commands | 40 | 60 min |
| Tópico 104 — Devices, Filesystems, FHS | 22 | 33 min |
| Simulados completos nº 1, 2 e 3 | 60 cada | 90 min |

A quantidade de questões de cada objetivo segue o peso dele na prova. Os
simulados são montados a partir dos bancos em `app/data/simulados/banco/` por
`app/tools/montar_simulados.py`, sem questões repetidas entre eles e com
semente fixa, ou seja, rodar o script de novo gera os mesmos simulados.

## Estrutura

```
app/
  index.html
  css/style.css
  js/
    app.js          navegação, currículo, progresso
    exercises.js    renderização e correção de cada tipo de seção
    shell.js        o terminal simulado (interpretador, comandos, cenários, verificadores)
    simulado.js     modo simulado cronometrado
    storage.js      persistência no localStorage
  data/
    curriculo.json  tópicos, objetivos, pesos e quais estão prontos
    1xx.x.json      o conteúdo de cada objetivo
    simulados/      simulados montados + bancos de questões
  tools/
    montar_simulados.py
  CLAUDE.md         documentação técnica: formato das seções, verificadores, o que o shell cobre
iniciar.ps1         sobe o app em http://localhost:8010 (Windows)
servidor.py         servidor estático sem cache
PLANO-DE-ESTUDOS.md dados da prova, pesos e cronograma de estudo
AMBIENTE.md         setup do WSL para praticar em um Linux real
PROGRESSO.md        checklist de objetivos
```

## Formato do conteúdo

Cada `data/<id>.json` tem esta forma:

```json
{
  "id": "102.4",
  "titulo": "Use Debian package management",
  "peso": 3,
  "utilitarios": ["apt-get", "apt-cache", "apt", "dpkg", "dpkg-reconfigure", "/etc/apt/sources.list"],
  "secoes": [
    { "id": "s1", "tipo": "ficha", "titulo": "...", "resumo": "...", "blocos": [ ... ] },
    { "id": "s4", "tipo": "terminal", "ambiente": "102.4", "tarefas": [
        { "enunciado": "...", "resposta": "sudo apt --fix-broken install",
          "verificacoes": [ { "tipo": "dpkg", "pkg": "ferramenta", "estado": "ii" } ] }
    ] }
  ]
}
```

A referência completa de cada tipo de seção e de cada verificador (`saida`,
`comando`, `arquivo`, `link`, `dpkg`, `rpm`, `modulo`, `alvo`, `initrd`…) está
em [`app/CLAUDE.md`](app/CLAUDE.md).

## Limitações

- É um simulador. Ele reproduz o comportamento cobrado na prova, não o
  sistema inteiro. Programas interativos de tela cheia (`top`, `htop`) mostram
  só a primeira tela, e não há rede de verdade.
- Os labs não substituem um Linux real. Use os dois: o app para entender e
  verificar, e uma VM ou o WSL (ver [`AMBIENTE.md`](AMBIENTE.md)) para digitar
  no sistema de verdade.
- O conteúdo segue os objetivos **v5.0** da prova 101-500. O objetivo 104.4
  (quotas) foi removido nessa versão e não aparece.

## Fontes

- [Objetivos oficiais LPI — Exam 101](https://www.lpi.org/our-certifications/exam-101-objectives/)
- [LPIC-1 Overview](https://www.lpi.org/our-certifications/lpic-1-overview/)
- [LPI Learning Materials (gratuito e oficial)](https://learning.lpi.org/en/learning-materials/101-500/)
