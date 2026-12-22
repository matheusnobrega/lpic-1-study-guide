/* ===========================================================================
   Shell virtual — emula o subconjunto do bash cobrado no objetivo 103.1.
   Suporta: atribuições, export/unset, set/env, quoting (simples, duplas,
   barra invertida), expansão de variáveis, $(...) e crases, $?, ;, &&, ||,
   pipes básicos, histórico com !! / !$ / !n, source vs subshell, PATH,
   type/which, uname, man, pwd -P/-L.
   104.1: discos simulados, fdisk/gdisk/parted (interativos), mkfs.*, mkswap,
   swapon/swapoff, lsblk, blkid, partprobe.

   Não é um bash de verdade: é um simulador honesto o bastante para treinar
   reflexo de digitação sem precisar do WSL aberto.
   =========================================================================== */
const Shell = (() => {

  const BUILTINS = [
    'echo', 'export', 'unset', 'set', 'pwd', 'cd', 'type', 'history',
    'source', '.', 'alias', 'unalias', 'true', 'false', 'exit', 'help',
    'declare', 'eval', 'test', 'read', 'printf', 'let', 'times', 'umask', 'jobs',
    'kill', 'fg', 'bg', 'wait', 'disown'
  ];

  /* binários "no disco", resolvidos via PATH */
  const BIN = {
    '/usr/bin/env': 'env', '/usr/bin/printenv': 'printenv', '/usr/bin/which': 'which',
    '/bin/uname': 'uname', '/bin/ls': 'ls', '/bin/cat': 'cat', '/bin/echo': 'echo',
    '/usr/bin/man': 'man', '/usr/bin/whatis': 'whatis', '/usr/bin/apropos': 'apropos',
    '/bin/bash': 'bash', '/bin/sh': 'bash', '/usr/bin/id': 'id', '/bin/date': 'date',
    '/usr/bin/grep': 'grep', '/usr/bin/egrep': 'egrep', '/usr/bin/fgrep': 'fgrep', '/usr/bin/head': 'head', '/usr/bin/tail': 'tail',
    '/usr/bin/wc': 'wc', '/usr/bin/sort': 'sort', '/usr/bin/clear': 'clear',
    '/usr/bin/whoami': 'whoami', '/usr/bin/basename': 'basename', '/usr/bin/sleep': 'sleep',
    /* ---- 103.4: streams, pipes e redirecionamentos ---- */
    '/usr/bin/tee': 'tee', '/usr/bin/xargs': 'xargs', '/usr/bin/tr': 'tr',
    '/usr/bin/nl': 'nl', '/usr/bin/seq': 'seq', '/usr/bin/cut': 'cut',
    '/usr/bin/uniq': 'uniq', '/usr/bin/find': 'find', '/usr/bin/sudo': 'sudo',
    '/usr/bin/paste': 'paste', '/bin/sed': 'sed',
    /* ---- 103.3: gerência de arquivos ---- */
    '/bin/cp': 'cp', '/bin/mv': 'mv', '/bin/rmdir': 'rmdir', '/bin/tar': 'tar',
    '/bin/cpio': 'cpio', '/bin/dd': 'dd', '/usr/bin/file': 'file',
    '/bin/gzip': 'gzip', '/bin/gunzip': 'gunzip', '/bin/zcat': 'zcat',
    '/bin/bzip2': 'bzip2', '/bin/bunzip2': 'bunzip2', '/bin/bzcat': 'bzcat',
    '/usr/bin/xz': 'xz', '/usr/bin/unxz': 'unxz', '/usr/bin/xzcat': 'xzcat',
    /* ---- 103.5: processos ---- */
    '/bin/ps': 'ps', '/usr/bin/top': 'top', '/usr/bin/free': 'free', '/usr/bin/uptime': 'uptime',
    '/usr/bin/pgrep': 'pgrep', '/usr/bin/pkill': 'pkill', '/usr/bin/killall': 'killall',
    '/usr/bin/watch': 'watch', '/usr/bin/nohup': 'nohup', '/usr/bin/screen': 'screen',
    '/usr/bin/tmux': 'tmux', '/usr/bin/yes': 'yes', '/bin/kill': 'kill',
    /* ---- 103.6: prioridades ---- */
    '/usr/bin/nice': 'nice', '/usr/bin/renice': 'renice',
    /* ---- 103.8: editores ---- */
    '/usr/bin/vi': 'vi', '/usr/bin/vim': 'vim', '/usr/bin/view': 'view', '/bin/nano': 'nano',
    '/bin/touch': 'touch', '/bin/rm': 'rm', '/bin/mkdir': 'mkdir', '/usr/bin/tac': 'tac',
    /* ---- 104.1: partições e sistemas de arquivos ---- */
    '/usr/sbin/fdisk': 'fdisk', '/usr/sbin/gdisk': 'gdisk', '/usr/sbin/parted': 'parted', '/usr/sbin/partprobe': 'partprobe',
    '/usr/sbin/mkfs': 'mkfs', '/usr/sbin/mke2fs': 'mke2fs', '/usr/sbin/mkfs.ext2': 'mkfs.ext2', '/usr/sbin/mkfs.ext3': 'mkfs.ext3',
    '/usr/sbin/mkfs.ext4': 'mkfs.ext4', '/usr/sbin/mkfs.xfs': 'mkfs.xfs', '/usr/sbin/mkfs.btrfs': 'mkfs.btrfs',
    '/usr/sbin/mkfs.vfat': 'mkfs.vfat', '/usr/sbin/mkfs.fat': 'mkfs.fat', '/usr/sbin/mkfs.msdos': 'mkfs.msdos', '/usr/sbin/mkdosfs': 'mkdosfs',
    '/usr/sbin/mkfs.exfat': 'mkfs.exfat', '/usr/sbin/mkswap': 'mkswap', '/usr/sbin/swapon': 'swapon', '/usr/sbin/swapoff': 'swapoff',
    '/usr/bin/lsblk': 'lsblk', '/usr/sbin/blkid': 'blkid',
    /* ---- 104.2: integridade ---- */
    '/usr/bin/df': 'df', '/usr/bin/du': 'du', '/usr/bin/mount': 'mount', '/usr/bin/umount': 'umount',
    '/usr/sbin/fsck': 'fsck', '/usr/sbin/e2fsck': 'e2fsck', '/usr/sbin/fsck.ext2': 'fsck.ext2', '/usr/sbin/fsck.ext3': 'fsck.ext3',
    '/usr/sbin/fsck.ext4': 'fsck.ext4', '/usr/sbin/fsck.xfs': 'fsck.xfs', '/usr/sbin/tune2fs': 'tune2fs', '/usr/sbin/dumpe2fs': 'dumpe2fs',
    '/usr/sbin/xfs_repair': 'xfs_repair', '/usr/sbin/xfs_fsr': 'xfs_fsr', '/usr/sbin/xfs_db': 'xfs_db', '/usr/sbin/xfs_admin': 'xfs_admin',
    /* ---- 104.3: montagem ---- */
    '/usr/bin/chmod': 'chmod', '/usr/bin/chown': 'chown', '/usr/bin/chgrp': 'chgrp', '/usr/bin/stat': 'stat', '/usr/bin/groups': 'groups',
    '/usr/bin/ln': 'ln', '/usr/bin/readlink': 'readlink', '/usr/bin/realpath': 'realpath', '/usr/bin/unlink': 'unlink',
    '/usr/bin/locate': 'locate', '/usr/bin/plocate': 'locate', '/usr/sbin/updatedb': 'updatedb', '/usr/bin/whereis': 'whereis',
    '/usr/sbin/runlevel': 'runlevel', '/usr/sbin/init': 'init', '/usr/sbin/telinit': 'telinit', '/usr/bin/wall': 'wall', '/usr/sbin/shutdown': 'shutdown', '/usr/sbin/poweroff': 'poweroff', '/usr/sbin/reboot': 'reboot', '/usr/sbin/halt': 'halt',
    '/usr/bin/journalctl': 'journalctl', '/usr/bin/systemd-analyze': 'systemd-analyze', '/usr/bin/lsinitramfs': 'lsinitramfs', '/usr/sbin/update-initramfs': 'update-initramfs', '/usr/sbin/mkinitramfs': 'mkinitramfs',
    '/usr/sbin/modprobe': 'modprobe', '/usr/sbin/rmmod': 'rmmod', '/usr/sbin/insmod': 'insmod', '/usr/sbin/depmod': 'depmod', '/usr/bin/dmesg': 'dmesg', '/usr/bin/lsusb': 'lsusb', '/usr/bin/udevadm': 'udevadm',
    '/usr/bin/systemd-detect-virt': 'systemd-detect-virt', '/usr/bin/hostname': 'hostname', '/usr/bin/hostnamectl': 'hostnamectl', '/usr/bin/uuidgen': 'uuidgen', '/usr/bin/dbus-uuidgen': 'dbus-uuidgen', '/usr/bin/systemd-machine-id-setup': 'systemd-machine-id-setup', '/usr/sbin/dmidecode': 'dmidecode', '/usr/bin/ssh-keygen': 'ssh-keygen', '/usr/bin/cloud-init': 'cloud-init', '/usr/sbin/lsmod': 'lsmod', '/usr/bin/lspci': 'lspci', '/usr/sbin/modinfo': 'modinfo', '/usr/bin/truncate': 'truncate',
    '/usr/bin/rpm': 'rpm', '/usr/bin/rpm2cpio': 'rpm2cpio', '/usr/bin/dnf': 'dnf', '/usr/bin/yum': 'yum', '/usr/bin/yumdownloader': 'yumdownloader', '/usr/bin/zypper': 'zypper',
    '/usr/bin/apt': 'apt', '/usr/bin/apt-get': 'apt-get', '/usr/bin/apt-cache': 'apt-cache', '/usr/bin/dpkg': 'dpkg', '/usr/bin/dpkg-query': 'dpkg-query', '/usr/sbin/dpkg-reconfigure': 'dpkg-reconfigure',
    '/usr/bin/ldd': 'ldd', '/sbin/ldconfig': 'ldconfig',
    '/usr/sbin/grub-mkconfig': 'grub-mkconfig', '/usr/sbin/update-grub': 'update-grub', '/usr/sbin/update-grub2': 'update-grub2', '/usr/sbin/grub-install': 'grub-install', '/usr/bin/efibootmgr': 'efibootmgr',
    '/usr/sbin/pvcreate': 'pvcreate', '/usr/sbin/vgcreate': 'vgcreate', '/usr/sbin/vgextend': 'vgextend', '/usr/sbin/lvcreate': 'lvcreate', '/usr/sbin/lvextend': 'lvextend', '/usr/sbin/lvreduce': 'lvreduce', '/usr/sbin/lvresize': 'lvresize', '/usr/sbin/lvremove': 'lvremove', '/usr/sbin/pvs': 'pvs', '/usr/sbin/vgs': 'vgs', '/usr/sbin/lvs': 'lvs', '/usr/sbin/pvdisplay': 'pvdisplay', '/usr/sbin/vgdisplay': 'vgdisplay', '/usr/sbin/lvdisplay': 'lvdisplay', '/usr/sbin/resize2fs': 'resize2fs',
    '/usr/bin/findmnt': 'findmnt', '/usr/bin/systemctl': 'systemctl', '/usr/bin/systemd-escape': 'systemd-escape'
  };

  const UNAME = {
    s: 'Linux',
    n: 'wsl-lpic',
    r: '6.6.87.2-microsoft-standard-WSL2',
    v: '#1 SMP PREEMPT_DYNAMIC Thu Jun  5 18:30:46 UTC 2025',
    m: 'x86_64',
    p: 'unknown',
    i: 'unknown',
    o: 'GNU/Linux'
  };

  /* linha de descrição de cada página, usada por whatis / apropos (man -f / -k) */
  const DESC = {
    'passwd': { 1: 'altera a senha de um usuário', 5: 'o arquivo de senhas do sistema' },
    'hier':   { 7: 'descrição da hierarquia do sistema de arquivos' },
    'bash':   { 1: 'GNU Bourne-Again SHell' },
    'uname':  { 1: 'imprime informações do sistema' },
    'ls':     { 1: 'lista o conteúdo de diretórios' },
    'echo':   { 1: 'exibe uma linha de texto' },
    'fstab':  { 5: 'informação estática sobre os sistemas de arquivos' },
    'signal': { 7: 'visão geral dos sinais' },
    'fdisk':  { 8: 'manipulador de tabelas de partição (MBR e GPT)' },
    'gdisk':  { 8: 'manipulador interativo de tabelas GPT' },
    'parted': { 8: 'programa de manipulação de partições' },
    'mkfs':   { 8: 'cria um sistema de arquivos Linux' },
    'mke2fs': { 8: 'cria sistemas de arquivos ext2/ext3/ext4' },
    'mkswap': { 8: 'prepara uma área de swap' },
    'lsblk':  { 8: 'lista dispositivos de bloco' }
  };

  /* páginas de manual resumidas, por seção */
  const MAN = {
    'passwd': {
      1: 'PASSWD(1)\n\nNOME\n       passwd - altera a senha de um usuário\n\nSINOPSE\n       passwd [opções] [LOGIN]\n\nVeja também: passwd(5) para o FORMATO do arquivo /etc/passwd.',
      5: 'PASSWD(5)\n\nNOME\n       passwd - o arquivo de senhas do sistema\n\nDESCRIÇÃO\n       /etc/passwd contém uma linha por conta, com sete campos separados\n       por dois-pontos:\n\n       nome:senha:UID:GID:GECOS:diretório:shell\n\nVeja também: passwd(1), shadow(5).'
    },
    'hier': { 7: 'HIER(7)\n\nNOME\n       hier - descrição da hierarquia do sistema de arquivos\n\n       /bin   binários essenciais\n       /etc   configuração específica da máquina\n       /usr   hierarquia secundária, somente leitura\n       /var   dados variáveis\n       ...  (esta página é literalmente a aula do FHS — objetivo 104.7)' },
    'bash':  { 1: 'BASH(1)\n\nNOME\n       bash - GNU Bourne-Again SHell\n\n       Seções úteis: EXPANSION, QUOTING, SHELL BUILTIN COMMANDS,\n       HISTORY EXPANSION.' },
    'uname': { 1: 'UNAME(1)\n\n       -a, --all        imprime tudo\n       -s               nome do kernel\n       -n               nome do nó na rede\n       -r               release do kernel     <-- o mais cobrado\n       -v               versão (build) do kernel\n       -m               arquitetura da máquina\n       -o               sistema operacional' },
    'ls':    { 1: 'LS(1)\n\nNOME\n       ls - lista o conteúdo de diretórios' },
    'echo':  { 1: 'ECHO(1)\n\n       -n   não imprime a quebra de linha final\n       -e   interpreta escapes como \\n e \\t' },
    'fstab': { 5: 'FSTAB(5)\n\n       /etc/fstab descreve os sistemas de arquivos estáticos.' },
    'regex': { 7: 'REGEX(7)\n\nNOME\n       regex - expressões regulares POSIX.2\n\nDESCRIÇÃO\n       Há duas formas: as modernas (ERE, as do egrep) e as obsoletas\n       ("básicas", BRE, as do grep e do sed).\n\n       Na BRE, | + ? são caracteres comuns, e ( ) { } só são especiais\n       quando escapados: \\( \\) \\{ \\}.  Na ERE é o contrário.\n\n       Classes:  [:alnum:] [:alpha:] [:blank:] [:cntrl:] [:digit:] [:graph:]\n                 [:lower:] [:print:] [:punct:] [:space:] [:upper:] [:xdigit:]\n       (sempre DENTRO de colchetes: [[:digit:]])\n\n       Retrovisores \\1 a \\9 só existem na BRE (o GNU também aceita na ERE).\n\nVeja também: grep(1), sed(1), regex(3).' },
    'grep':  { 1: 'GREP(1)\n\nNOME\n       grep, egrep, fgrep - imprime linhas que casam com padrões\n\n       -E  ERE (= egrep)      -F  string fixa (= fgrep)    -G  BRE (padrão)\n       -i  ignora caixa       -v  inverte                   -c  conta linhas\n       -n  número da linha    -l  só nomes de arquivo       -L  arquivos SEM casamento\n       -o  só o trecho        -w  palavra inteira           -x  linha inteira\n       -r  recursivo          -h/-H  sem/com nome           -q  silencioso\n       -e  padrão (vários)    -f  padrões de arquivo        -A/-B/-C  contexto\n\nVeja também: regex(7), sed(1).' },
    'fdisk': { 8: 'FDISK(8)\n\nNOME\n       fdisk - manipulador de tabelas de partição\n\nSINOPSE\n       fdisk [opções] dispositivo\n       fdisk -l [dispositivo...]\n\n       Entende DOS (MBR), GPT, SUN, SGI e BSD. Alterações ficam na MEMÓRIA\n       até o comando w.\n\n       Comandos: m ajuda  p imprimir  n nova  d apagar  t tipo  l tipos\n                 a boot   o nova DOS   g nova GPT   w gravar e sair\n                 q sair sem gravar\n\nVeja também: gdisk(8), parted(8), sfdisk(8), partprobe(8).' },
    'gdisk': { 8: 'GDISK(8)\n\nNOME\n       gdisk - manipulador interativo de tabelas GUID (GPT)\n\n       -l   lista a tabela e sai\n\n       Ao abrir um disco MBR, CONVERTE a tabela para GPT na memória.\n       Códigos de tipo de 4 dígitos: 8300 Linux, 8200 swap, 8E00 LVM,\n       EF00 EFI, EF02 BIOS boot, FD00 RAID, 0700 dados Microsoft.\n       Comandos: ? p n d t l o w q' },
    'parted': { 8: 'PARTED(8)\n\nNOME\n       parted - programa de manipulação de partições\n\nSINOPSE\n       parted [opções] [dispositivo [comando [argumentos]...]]\n\n       -l, --list     lista as partições de todos os dispositivos\n       -s, --script   nunca pede confirmação\n\n       ATENÇÃO: cada comando tem efeito IMEDIATO. Não há "w".\n\n       mklabel gpt|msdos         mkpart TIPO/NOME [FS] INÍCIO FIM\n       print   rm N   unit U   set N FLAG on|off   name N NOME   quit\n\n       Unidade padrão: MB (decimal). Use MiB/GiB ou % para alinhar.' },
    'mkfs': { 8: 'MKFS(8)\n\nNOME\n       mkfs - cria um sistema de arquivos Linux\n\nSINOPSE\n       mkfs [-t tipo] [opções-do-fs] dispositivo\n\n       É só uma "fachada": mkfs -t ext4 chama mkfs.ext4.\n       Sem -t, o tipo padrão é ext2.\n\nVeja também: mke2fs(8), mkfs.xfs(8), mkfs.vfat(8), mkswap(8).' },
    'mke2fs': { 8: 'MKE2FS(8)\n\n       -t tipo   ext2 | ext3 | ext4\n       -j        cria journal (ext2 vira ext3)\n       -L rótulo rótulo do volume\n       -b bytes  tamanho do bloco\n       -F        força, sem perguntar\n       -q        silencioso' },
    'mkswap': { 8: 'MKSWAP(8)\n\nNOME\n       mkswap - prepara uma área de swap\n\n       -L rótulo   -U uuid   -f força\n\n       Depois: swapon dispositivo (ativa), swapoff (desativa),\n       swapon --show (lista).' },
    'lsblk': { 8: 'LSBLK(8)\n\n       -f   sistemas de arquivos (FSTYPE, LABEL, UUID)\n       -o   colunas: NAME,SIZE,TYPE,FSTYPE,MOUNTPOINT...\n       -p   caminhos completos' },
    'signal':{ 7: 'SIGNAL(7)\n\n       Lista dos sinais: SIGHUP 1, SIGINT 2, SIGKILL 9, SIGTERM 15 ...' }
  };

  /* -------------------------------------------------------- instanciação -- */
  function criar(opts = {}) {
    const sh = {
      vars: new Map(),
      exportadas: new Set(),
      alias: new Map(),
      funcoes: new Map(),
      opcoes: { xtrace: false, nounset: false, errexit: false, noclobber: false },
      cwd: '/home/aluno',
      cwdFisico: '/home/aluno',
      status: 0,
      history: [],
      fs: criarFS(),
      nivel: opts.nivel || 0,
      log: [],           // registro de tudo que foi digitado (para validação)
      /* ---- 103.5: processos e jobs ---- */
      relogio: () => Date.now(),
      desvio: 0,
      t0: Date.now(),
      procs: null,
      proxPid: 1700,
      jobOrdem: [],
      fg: null,
      ultimoBg: null,
      sessoes: [],
      _meta: {}
    };

    const ambiente = {
      HOME: '/home/aluno',
      USER: 'aluno',
      LOGNAME: 'aluno',
      SHELL: '/bin/bash',
      PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
      PWD: '/home/aluno',
      LANG: 'pt_BR.UTF-8',
      TERM: 'xterm-256color',
      HISTSIZE: '1000',
      HISTFILESIZE: '2000',
      HISTFILE: '/home/aluno/.bash_history',
      HOSTNAME: 'wsl-lpic',
      EDITOR: 'vi'
    };
    Object.entries(ambiente).forEach(([k, v]) => { sh.vars.set(k, v); sh.exportadas.add(k); });
    sh.procs = criarProcs(sh.t0);
    sh.vars.set('PS1', '\\u@\\h:\\w\\$ ');
    sh.alias.set('ls', 'ls --color=auto');
    sh.alias.set('ll', 'ls -alF');
    sh.alias.set('grep', 'grep --color=auto');
    /* ---- 104.1: discos (sda em uso, sdb vazio, sdc com MBR e um ext4 antigo) ---- */
    sh.discos = criarDiscos();
    sh.montagens = { '/dev/sda2': '/', '/dev/sda1': '/boot/efi' };
    sh.swaps = [];
    sh.dialogo = null;
    sh.fs['/proc'] = { dir: true };
    sh.fs['/proc/partitions'] = { get conteudo() { return procPartitions(sh); }, set conteudo(v) {} };
    sh.fs['/proc/swaps'] = { get conteudo() { return procSwaps(sh); }, set conteudo(v) {} };
    /* ---- 104.3: fstab, opções de montagem, unidades do systemd ---- */
    sh.optMont = { '/dev/sda2': 'rw,relatime,errors=remount-ro', '/dev/sda1': 'rw,relatime,fmask=0077,dmask=0077,codepage=437,iocharset=iso8859-1,shortname=mixed,errors=remount-ro' };
    sh.montUser = {}; sh.montDesde = {}; sh._ocultos = {}; sh.unidades = {}; sh.falhaUnid = {};
    sh.fs['/etc/fstab'] = { conteudo: fstabInicial(sh) };
    sh._fstabSystemd = sh.fs['/etc/fstab'].conteudo;
    ['/etc/systemd', '/etc/systemd/system', '/etc/systemd/system/multi-user.target.wants', '/mnt', '/media'].forEach(p => { sh.fs[p] = { dir: true }; });
    sh.fs['/proc/mounts'] = { get conteudo() { return procMounts(sh); }, set conteudo(v) {} };
    /* ---- 104.5: umask e o Proxy que carimba modo/dono em cada arquivo novo ---- */
    sh.umask = 0o022;
    sh.fs = vigiarFS(sh, sh.fs);

    return sh;
  }

  function criarFS() {
    return {
      '/home/aluno': { dir: true },
      '/home/aluno/.bashrc': { conteudo: '# ~/.bashrc do aluno\nexport EDITOR=vi\nalias ll=\'ls -alF\'\n' },
      '/home/aluno/.bash_history': { conteudo: '' },
      '/home/aluno/def.sh': { conteudo: 'VAR=teste\n', exec: true },
      '/home/aluno/mostra.sh': { conteudo: 'echo "VAR vale: [$VAR]"\n', exec: true },
      '/home/aluno/cd-opt.sh': { conteudo: 'cd /opt\npwd\n', exec: true },
      '/home/aluno/notas.txt': { conteudo: 'primeira linha\nsegunda linha\nterceira linha\n' },
      /* ---- material do 103.4 ---- */
      '/home/aluno/numeros.txt': { conteudo: '5\n3\n9\n1\n3\n' },
      '/home/aluno/servidores.txt': { conteudo: 'web01 ativo\nweb02 parado\ndb01 ativo\ndb02 ativo\n' },
      '/home/aluno/lista.txt': { conteudo: 'alfa.txt\nbeta.txt\ngama.txt\n' },
      /* ---- material do 103.2 ---- */
      '/home/aluno/notas.csv': { conteudo: 'ana;8;mat\nbeto;5;fis\ncaio;10;mat\ndani;7;qui\n' },
      '/home/aluno/nomes.txt': { conteudo: 'ana\nbeto\ncaio\n' },
      '/home/aluno/idades.txt': { conteudo: '31\n25\n40\n' },
      /* ---- material do 103.3 ---- */
      '/home/aluno/fotos': { dir: true },
      '/home/aluno/fotos/praia.jpg': { conteudo: 'JPEG (simulado)\n' },
      '/home/aluno/fotos/serra.jpg': { conteudo: 'JPEG (simulado)\n' },
      '/home/aluno/fotos/festa.png': { conteudo: 'PNG (simulado)\n' },
      '/home/aluno/fotos/.oculta.jpg': { conteudo: 'JPEG (simulado)\n' },
      '/home/aluno/docs': { dir: true },
      '/home/aluno/docs/relatorio1.txt': { conteudo: 'relatório de janeiro\n' },
      '/home/aluno/docs/relatorio2.txt': { conteudo: 'relatório de fevereiro\n' },
      '/home/aluno/docs/relatorio10.txt': { conteudo: 'relatório de outubro\n' },
      '/home/aluno/docs/ata.txt': { conteudo: 'ata da reunião\n' },
      '/home/aluno/docs/rascunho.tmp': { conteudo: 'rascunho\n' },
      '/home/aluno/docs/backup.tmp': { conteudo: '' },
      '/home/aluno/vazio': { dir: true },
      /* ---- material do 103.8 ---- */
      '/home/aluno/editor': { dir: true },
      '/home/aluno/editor/lista.txt': { conteudo: 'abacaxi\nbanana\nlaranja\nuva\nbanana\npera\n' },
      '/home/aluno/editor/config.ini': { conteudo: '[rede]\nip=192.168.0.10\nporta=8080\ndebug=true\n' },
      '/home/aluno/editor/frases.txt': { conteudo: 'o vi tem modos\nesc volta ao modo normal\ndois-pontos abre a linha de comando\n' },
      '/home/aluno/editor/poema.txt': { conteudo: 'rosas sao vermelhas\nvioletas sao azuis\no vim e modal\ne o nano nao\n' },
      '/home/aluno/editor/rascunho.txt': { conteudo: 'nao apague este arquivo\nele precisa continuar igual\n' },
      '/home/aluno/editor/leiame.txt': { conteudo: 'instrucoes do servidor\nreiniciar toda segunda\nLINHA OBSOLETA\n' },
      /* ---- material do 103.7 ---- */
      '/home/aluno/regex': { dir: true },
      '/home/aluno/regex/acesso.log': { conteudo:
        '192.168.0.10 - - [16/Dec/2026:10:01:42] "GET /index.html HTTP/1.1" 200\n' +
        '10.0.0.9 - - [16/Dec/2026:10:01:15] "GET /admin HTTP/1.1" 403\n' +
        '192.168.0.10 - - [16/Dec/2026:10:02:01] "POST /login HTTP/1.1" 302\n' +
        '172.16.5.20 - - [16/Dec/2026:10:03:44] "GET /imagens/logo.png HTTP/1.1" 404\n' +
        '10.0.0.9 - - [16/Dec/2026:10:04:02] "GET /admin HTTP/1.1" 403\n' +
        '192.168.0.11 - - [16/Dec/2026:10:05:30] "GET /index.html HTTP/1.1" 500\n' },
      '/home/aluno/regex/contatos.txt': { conteudo:
        'Ana Souza;ana.souza@exemplo.com;(11) 98765-4321\n' +
        'Beto Lima;beto@exemplo;(21) 3456-7890\n' +
        'caio Reis;caio.reis@empresa.com.br;(11) 98765-1234\n' +
        'Dani Melo;dani@exemplo.com;(31) 99999-0000\n' +
        'EDU COSTA;edu.costa@@exemplo.com;(41) 1234-5678\n' },
      '/home/aluno/regex/app.conf': { conteudo: '# configuracao do app\nporta=8080\n\n# porta=9090\nhost=0.0.0.0\n  # comentario indentado\nlog=/var/log/app.log\ndebug=false\n' },
      '/home/aluno/regex/precos.txt': { conteudo: 'item1 custa 1.50\nitem2 custa 1550\ntotal: 3*2 = 6\nversao 2.0\n' },
      '/home/aluno/regex/palavras.txt': { conteudo: 'casa\ncasaco\nacasalar\narara\nosso\nbanana\nlol\nabba\n' },
      '/home/aluno/regex/conf.d': { dir: true },
      '/home/aluno/regex/conf.d/rede.conf': { conteudo: 'dns=8.8.8.8\n# gateway=10.0.0.1\n' },
      '/home/aluno/regex/conf.d/web.conf': { conteudo: 'porta=80\nhost=www.exemplo.com\n' },
      '/home/aluno/misterio': { conteudo: '#!/bin/bash\necho oi\n', exec: true },
      '/opt': { dir: true },
      '/opt/meusapp': { dir: true },
      '/opt/meusapp/bin': { dir: true },
      '/opt/meusapp/bin/relatorio': { conteudo: 'echo "relatório gerado"\n', exec: true },
      '/etc': { dir: true },
      '/etc/passwd': { conteudo: 'root:x:0:0:root:/root:/bin/bash\naluno:x:1000:1000:Aluno LPIC:/home/aluno:/bin/bash\n' },
      '/etc/group': { conteudo: 'root:x:0:\ntty:x:5:\nsudo:x:27:aluno\nshadow:x:42:\nusers:x:100:\naluno:x:1000:\nmaria:x:1001:\njoao:x:1002:\ndev:x:1100:aluno,maria\n' },
      '/var': { dir: true },
      '/var/log': { dir: true },
      '/var/log/syslog': { conteudo:
        'Dec 16 09:01:02 wsl-lpic CRON[1201]: sessao aberta para aluno\n' +
        'Dec 16 09:05:44 wsl-lpic kernel: erro de E/S no dispositivo sda1\n' +
        'Dec 16 09:06:10 wsl-lpic sshd[1330]: conexao aceita de 10.0.0.9\n' +
        'Dec 16 09:07:55 wsl-lpic kernel: erro de E/S no dispositivo sda1\n' },
      '/root': { dir: true, semLeitura: true },
      '/dev': { dir: true },
      '/dev/null': { conteudo: '', nulo: true },
      '/dev/zero': { conteudo: '', nulo: true },
      '/dev/urandom': { conteudo: '', nulo: true },
      '/tmp': { dir: true }
    };
  }

  /* ----------------------------------------------------------- utilitários -- */
  const linhasDe = s => (s === '' ? [] : s.replace(/\n$/, '').split('\n'));

  function resolver(sh, p) {
    if (!p) return sh.cwd;
    if (p === '~') return sh.vars.get('HOME');
    if (p.startsWith('~/')) return sh.vars.get('HOME') + p.slice(1);
    let base = p.startsWith('/') ? [] : sh.cwd.split('/').filter(Boolean);
    p.split('/').forEach(seg => {
      if (!seg || seg === '.') return;
      if (seg === '..') base.pop();
      else base.push(seg);
    });
    return '/' + base.join('/');
  }

  /* ------------------------------------------------------------ tokenizer -- */
  /* Produz palavras compostas de pedaços com o nível de citação de cada um,
     para que a expansão respeite aspas simples × duplas. */
  function tokenizar(linha) {
    const toks = [];
    let parts = null;
    let i = 0;

    /* pedaços consecutivos com o mesmo nível de citação são fundidos, para que
       `$VAR` chegue inteiro na expansão em vez de char a char */
    const push = (aspas, txt) => {
      if (!parts) parts = [];
      const ult = parts[parts.length - 1];
      if (ult && ult.q === aspas) ult.t += txt;
      else parts.push({ q: aspas, t: txt });
    };
    const fecharPalavra = () => {
      if (parts) { toks.push({ tipo: 'palavra', parts }); parts = null; }
    };

    while (i < linha.length) {
      const c = linha[i];

      if (c === ' ' || c === '\t') { fecharPalavra(); i++; continue; }

      if (c === '#' && !parts) break;                       // comentário até o fim

      if (c === '\\') {
        if (i + 1 < linha.length) { push('simples', linha[i + 1]); i += 2; }
        else i++;
        continue;
      }

      if (c === "'") {
        const fim = linha.indexOf("'", i + 1);
        if (fim === -1) throw new Error('aspa simples não fechada');
        push('simples', linha.slice(i + 1, fim));
        i = fim + 1;
        continue;
      }

      if (c === '"') {
        let j = i + 1, buf = '';
        while (j < linha.length && linha[j] !== '"') {
          /* \$ \` \" \\ dentro de aspas duplas viram literais: o pedaço é
             fechado e o caractere entra como 'simples' (sem expansão) */
          if (linha[j] === '\\' && '"\\$`'.includes(linha[j + 1] || '')) {
            if (buf) { push('duplas', buf); buf = ''; }
            push('simples', linha[j + 1]);
            j += 2;
          } else buf += linha[j++];
        }
        if (j >= linha.length) throw new Error('aspa dupla não fechada');
        push('duplas', buf);
        i = j + 1;
        continue;
      }

      /* --- redirecionamentos: precisam ser testados ANTES de ; & | --- */
      if (c === '>' || c === '<' || (c === '&' && linha[i + 1] === '>')) {
        const mRed = linha.slice(i).match(/^(&>>|&>|>>|>\||>&\s*\d+|<<-|<<<|<<|>|<)/);
        if (mRed) {
          /* descritor colado antes do operador: o `2` de `2>` e o `1` de `1>&2` */
          let fd = null;
          if (parts && parts.length === 1 && parts[0].q === 'nenhuma' && /^\d+$/.test(parts[0].t)) {
            fd = parts[0].t;
            parts = null;
          } else fecharPalavra();

          const op = mRed[1].replace(/\s+/g, '');
          i += mRed[1].length;

          /* 2>&1 / 1>&2 / >&2 — duplicação de descritor, não é arquivo */
          if (/^>&\d+$/.test(op)) {
            toks.push({ tipo: 'red', op: 'dup', fd, alvo: op.slice(2) });
            continue;
          }
          toks.push({ tipo: 'red', op, fd });
          continue;
        }
      }

      if (c === ';' || c === '&' || c === '|') {
        const dois = linha.slice(i, i + 2);
        fecharPalavra();
        if (dois === '&&' || dois === '||' || dois === '|&') { toks.push({ tipo: 'op', op: dois }); i += 2; }
        else { toks.push({ tipo: 'op', op: c }); i++; }
        continue;
      }

      push('nenhuma', c);
      i++;
    }
    fecharPalavra();
    return toks;
  }

  /* --------------------------------------------------------- expansão ---- */
  function expandirTexto(sh, txt, dentroDeAspas) {
    let out = '';
    let i = 0;
    while (i < txt.length) {
      const c = txt[i];

      if (c === '`') {                                   /* crases */
        const fim = txt.indexOf('`', i + 1);
        if (fim === -1) { out += c; i++; continue; }
        out += subComando(sh, txt.slice(i + 1, fim));
        i = fim + 1;
        continue;
      }

      if (c === '$' && txt[i + 1] === '(') {             /* $( ... ) */
        let d = 1, j = i + 2;
        while (j < txt.length && d > 0) {
          if (txt[j] === '(') d++;
          else if (txt[j] === ')') d--;
          if (d > 0) j++;
        }
        out += subComando(sh, txt.slice(i + 2, j));
        i = j + 1;
        continue;
      }

      if (c === '$' && txt[i + 1] === '{') {             /* ${VAR} */
        const fim = txt.indexOf('}', i + 2);
        if (fim === -1) { out += c; i++; continue; }
        out += valorVar(sh, txt.slice(i + 2, fim));
        i = fim + 1;
        continue;
      }

      if (c === '$' && txt[i + 1] === '?') { out += String(sh.status); i += 2; continue; }
      if (c === '$' && txt[i + 1] === '$') { out += '1001'; i += 2; continue; }
      if (c === '$' && txt[i + 1] === '!') { out += sh.ultimoBg != null ? String(sh.ultimoBg) : ''; i += 2; continue; }
      if (c === '$' && txt[i + 1] === '$') { out += '4242'; i += 2; continue; }
      if (c === '$' && txt[i + 1] === '#') { out += '0'; i += 2; continue; }

      if (c === '$' && /[A-Za-z_]/.test(txt[i + 1] || '')) {
        let j = i + 1;
        while (j < txt.length && /[A-Za-z0-9_]/.test(txt[j])) j++;
        out += valorVar(sh, txt.slice(i + 1, j));
        i = j;
        continue;
      }

      out += c;
      i++;
    }
    return out;
  }

  function valorVar(sh, nome) {
    if (sh.vars.has(nome)) return sh.vars.get(nome);
    if (sh.opcoes.nounset) throw new Error(`${nome}: unbound variable`);
    return '';
  }

  function subComando(sh, cmd) {
    const r = executarLinha(sh, cmd, { capturar: true });
    return (r.saida || '').replace(/\n+$/, '');
  }

  /* palavra (lista de pedaços) -> lista de argumentos já expandidos */
  /* Expansão de chaves: {a,b,c} e {1..5}, só em texto sem aspas, antes de tudo. */
  function expandirChaves(parts) {
    for (let k = 0; k < parts.length; k++) {
      const p = parts[k];
      if (p.q !== 'nenhuma') continue;
      const m = p.t.match(/\{([^{}$]*)\}/);
      if (!m) continue;
      let opcoes = null;
      const faixa = m[1].match(/^(-?\d+)\.\.(-?\d+)$|^([a-zA-Z])\.\.([a-zA-Z])$/);
      if (faixa) {
        opcoes = [];
        if (faixa[1] != null) {
          const x = +faixa[1], y = +faixa[2], s = x <= y ? 1 : -1;
          for (let n = x; s > 0 ? n <= y : n >= y; n += s) opcoes.push(String(n));
        } else {
          const x = faixa[3].charCodeAt(0), y = faixa[4].charCodeAt(0), s = x <= y ? 1 : -1;
          for (let n = x; s > 0 ? n <= y : n >= y; n += s) opcoes.push(String.fromCharCode(n));
        }
      } else if (m[1].includes(',')) opcoes = m[1].split(',');
      if (!opcoes) continue;
      const antes = p.t.slice(0, m.index), depois = p.t.slice(m.index + m[0].length);
      return opcoes.flatMap(o => expandirChaves(parts.map((q, n) =>
        n === k ? { q: 'nenhuma', t: antes + o + depois } : q)));
    }
    return [parts];
  }

  const temGlob = s => /(^|[^\\])[*?[]/.test(s);
  const escGlob = s => s.replace(/[*?[\]\\]/g, '\\$&');
  const desescGlob = s => s.replace(/\\(.)/g, '$1');

  /* um segmento de glob (sem barra) → RegExp */
  function globParaRe(seg) {
    let r = '', k = 0;
    const lit = c => c.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
    while (k < seg.length) {
      const c = seg[k];
      if (c === '\\') { r += lit(seg[k + 1] || ''); k += 2; continue; }
      if (c === '*') { r += '[^/]*'; k++; continue; }
      if (c === '?') { r += '[^/]'; k++; continue; }
      if (c === '[') {
        const fim = seg.indexOf(']', k + 2);
        if (fim !== -1) {
          let cls = seg.slice(k + 1, fim);
          if (cls[0] === '!' || cls[0] === '^') cls = '^' + cls.slice(1);
          r += '[' + cls.replace(/\\/g, '\\\\') + ']';
          k = fim + 1;
          continue;
        }
      }
      r += lit(c);
      k++;
    }
    return new RegExp('^' + r + '$');
  }

  /* expande um padrão em caminhos existentes, no formato em que foi digitado */
  function expandirGlob(sh, pat) {
    const abs = pat.startsWith('/');
    const segs = pat.split('/');
    if (abs) segs.shift();
    let cands = [{ shown: abs ? '' : null, real: abs ? '/' : sh.cwd }];
    for (let s = 0; s < segs.length; s++) {
      const seg = segs[s];
      const prox = [];
      for (const c of cands) {
        const juntar = nome => ({
          shown: c.shown === null ? nome : c.shown + '/' + nome,
          real: resolver(sh, (c.real === '/' ? '' : c.real) + '/' + nome)
        });
        if (seg === '') { if (s === segs.length - 1) prox.push({ shown: (c.shown ?? '') + '/', real: c.real }); continue; }
        if (!temGlob(seg)) { prox.push(juntar(desescGlob(seg))); continue; }
        const re = globParaRe(seg);
        const pref = c.real === '/' ? '/' : c.real + '/';
        Object.keys(sh.fs)
          .filter(p => p.startsWith(pref) && p !== c.real && !p.slice(pref.length).includes('/'))
          .map(p => p.slice(pref.length))
          .filter(n => (seg[0] === '.' || !n.startsWith('.')) && re.test(n))
          .sort()
          .forEach(n => prox.push(juntar(n)));
      }
      cands = prox;
      if (s < segs.length - 1) cands = cands.filter(c => sh.fs[c.real] && sh.fs[c.real].dir);
    }
    return cands.filter(c => sh.fs[c.real]).map(c => c.shown);
  }

  function expandirPalavra(sh, parts) {
    const grupos = expandirChaves(parts);
    if (grupos.length > 1) return grupos.flatMap(g => expandirPalavra(sh, g));

    let campos = [{ t: '', p: '', g: false }];
    let houveSplit = false;
    /* expansão do til: ~ ou ~/… no início de uma palavra sem aspas */
    if (parts.length && (!parts[0].q || parts[0].q === 'nenhuma') && /^~(?=\/|$)/.test(parts[0].t))
      parts = [{ ...parts[0], t: (sh.vars.get('HOME') || '/home/aluno') + parts[0].t.slice(1) }, ...parts.slice(1)];

    parts.forEach(p => {
      const u = campos[campos.length - 1];
      if (p.q === 'simples') { u.t += p.t; u.p += escGlob(p.t); return; }
      const exp = expandirTexto(sh, p.t, p.q === 'duplas');
      if (p.q === 'duplas') { u.t += exp; u.p += escGlob(exp); return; }
      /* sem aspas: expansão sofre divisão de palavras e depois glob */
      const pedacos = exp.split(/[ \t\n]+/);
      if (pedacos.length > 1) houveSplit = true;
      pedacos.forEach((s, k) => {
        if (k > 0) campos.push({ t: '', p: '', g: false });
        const c = campos[campos.length - 1];
        c.t += s; c.p += s;
        if (/[*?[]/.test(s)) c.g = true;
      });
    });

    campos = campos.filter((c, k) => c.t !== '' || (!houveSplit && campos.length === 1));
    return campos.flatMap(c => {
      if (!c.g || sh.opcoes.noglob) return [c.t];
      const achados = expandirGlob(sh, c.p);
      return achados.length ? achados : [c.t];   /* sem casamento: fica literal (padrão do bash) */
    });
  }

  /* -------------------------------------------------------- execução ----- */
  /* Retorna {saida, erro, status, linhas:[{tipo,txt}]} */
  function executarLinha(sh, linha, opt = {}) {
    const res = { saida: '', erro: '', status: 0, linhas: [] };
    const emitir = (tipo, txt) => {
      if (txt === '' || txt == null) return;
      linhasDe(txt).forEach(l => res.linhas.push({ tipo, txt: l }));
      if (tipo === 'out') res.saida += txt;
      else res.erro += txt;
    };

    let toks;
    try { toks = tokenizar(linha); }
    catch (e) { emitir('err', 'bash: ' + e.message + '\n'); res.status = 2; sh.status = 2; return res; }

    if (!toks.length) return res;

    /* separa em listas por ; && || */
    const grupos = [];
    let atual = [], liga = null;
    toks.forEach(t => {
      if (t.tipo === 'op' && [';', '&&', '||', '&'].includes(t.op)) {
        grupos.push({ toks: atual, liga, bg: t.op === '&' });
        liga = t.op === '&' ? ';' : t.op;
        atual = [];
      } else atual.push(t);
    });
    grupos.push({ toks: atual, liga });

    for (const g of grupos) {
      if (!g.toks.length) continue;
      if (g.liga === '&&' && sh.status !== 0) continue;
      if (g.liga === '||' && sh.status === 0) continue;

      sh._meta = {};
      if (g.bg) {
        /* `cmd &`: vira um job. O efeito do comando acontece agora; se ele for
           demorado (sleep, yes…), o processo continua vivo pelo tempo que duraria. */
        const pid = sh.proxPid;
        sh._emBg = true;
        const r = executarPipeline(sh, g.toks, opt);
        sh._emBg = false;
        const meta = sh._meta;
        const p = novoProc(sh, meta.argv || [], textoDe(g.toks), meta);
        if (p.pid !== pid) { sh.procs.delete(p.pid); p.pid = pid; sh.procs.set(pid, p); }
        novoJob(sh, p);
        emitir('out', `[${p.job}] ${p.pid}\n`);
        emitir('out', r.saida);
        emitir('err', r.erro);
        sh.ultimoBg = p.pid;
        sh.status = 0;
        res.status = 0;
        continue;
      }
      const r = executarPipeline(sh, g.toks, opt);
      emitir('out', r.saida);
      emitir('err', r.erro);
      sh.status = r.status;
      res.status = r.status;
      if (r.limpar) res.limpar = true;

      /* comando demorado em primeiro plano (sleep 60, top, `fg`) */
      const meta = sh._meta;
      const fgPid = meta.fgPid ?? null;
      if (meta.dura > 0 || fgPid != null) {
        const unico = opt.podeBloquear && grupos.filter(x => x.toks.length).length === 1;
        let p = fgPid != null ? sh.procs.get(fgPid) : null;
        if (unico) {
          if (!p) p = novoProc(sh, meta.argv || [], textoDe(g.toks), meta);
          p.teclaQ = !!meta.teclaQ;
          sh.fg = p.pid;
          res.bloqueado = true;
        } else if (p ? p.fim == null : meta.dura === Infinity) {
          emitir('err', 'simulador: esse comando não termina sozinho — rode-o sozinho na linha para poder interrompê-lo com Ctrl+C\n');
        } else {
          /* dentro de uma linha composta o tempo "pula" até o comando acabar */
          sh.desvio += p ? Math.max(0, p.fim - agora(sh)) : meta.dura;
          atualizarProcs(sh);
        }
      }
    }
    return res;
  }

  function executarPipeline(sh, toks, opt = {}) {
    /* divide por | (e por |&, que é o atalho de `2>&1 |`) */
    const etapas = [[]];
    const fundeErro = [];
    toks.forEach(t => {
      if (t.tipo === 'op' && (t.op === '|' || t.op === '|&')) {
        fundeErro.push(t.op === '|&');
        etapas.push([]);
      } else etapas[etapas.length - 1].push(t);
    });

    let stdin = '';
    let out = '', err = '', status = 0, limpar = false;

    for (let k = 0; k < etapas.length; k++) {
      const r = executarComando(sh, etapas[k], stdin, { ...opt, emPipe: k < etapas.length - 1, pipeIn: k > 0 });
      status = r.status;
      if (r.limpar) limpar = true;
      if (k === etapas.length - 1) { out = r.saida || ''; err += r.erro || ''; }
      else {
        /* `|&` manda o stderr desta etapa para dentro do pipe junto com o stdout */
        stdin = (r.saida || '') + (fundeErro[k] ? (r.erro || '') : '');
        if (!fundeErro[k]) err += r.erro || '';
      }
    }
    return { saida: out, erro: err, status, limpar };
  }

  /* ----------------------------------------------- redirecionamentos ----- */
  /* Um destino é {p: caminho absoluto, nome: como foi digitado, modo:'w'|'a'}.
     `null` significa "segue pelo fluxo herdado" (o pipe, ou a tela).
     Os dois sentinelas abaixo representam "vai junto com o outro fluxo
     herdado" — o resultado de `2>&1` quando o stdout ainda é o pipe/tela. */
  const FLUXO_OUT = 'fluxo:stdout';
  const FLUXO_ERR = 'fluxo:stderr';
  function anexarArquivo(sh, dest, txt) {
    if (!dest || !txt) return;
    const f = sh.fs[dest.p];
    if (f && f.nulo) return;                         /* /dev/null engole tudo */
    sh.fs[dest.p] = { conteudo: (f && !f.dir ? f.conteudo : '') + txt };
  }

  function executarComando(sh, toks, stdin, opt = {}) {
    /* separa os redirecionamentos dos argumentos */
    const reds = [];
    const limpos = [];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t.tipo === 'red') {
        if (t.op === 'dup') { reds.push({ op: 'dup', fd: t.fd, alvo: t.alvo }); continue; }
        const alvo = toks[i + 1];
        let campos = [], citado = false;
        if (alvo && alvo.tipo === 'palavra') {
          campos = expandirPalavra(sh, alvo.parts);
          citado = alvo.parts.some(p => p.q !== 'nenhuma');
          i++;
        }
        reds.push({ op: t.op, fd: t.fd, nome: campos[0] ?? '', texto: campos.join(' '), citado });
        continue;
      }
      limpos.push(t);
    }

    /* ---------- entrada: <  <<<  <<  ---------- */
    for (const r of reds) {
      if (r.op === '<') {
        if (!r.nome) return { saida: '', erro: 'bash: erro de sintaxe perto de `<\'\n', status: 2 };
        const f = sh.fs[resolver(sh, r.nome)];
        if (!f) return { saida: '', erro: `bash: ${r.nome}: No such file or directory\n`, status: 1 };
        if (f.dir) return { saida: '', erro: `bash: ${r.nome}: Is a directory\n`, status: 1 };
        stdin = f.conteudo;
      } else if (r.op === '<<<') {
        /* here string: uma única linha, sempre com \n no fim */
        stdin = r.texto + '\n';
      } else if (r.op === '<<' || r.op === '<<-') {
        let corpo = (opt.heredoc && opt.heredoc.texto) || '';
        if (r.op === '<<-') corpo = corpo.split('\n').map(l => l.replace(/^\t+/, '')).join('\n');
        /* delimitador entre aspas ('EOF') desliga a expansão dentro do corpo */
        stdin = r.citado ? corpo : expandirTexto(sh, corpo, true);
      }
    }

    /* ---------- saída: > >> 2> 2>> &> &>> >| 2>&1 ---------- */
    let outArq = null, errArq = null;
    for (const r of reds) {
      if (['<', '<<', '<<-', '<<<'].includes(r.op)) continue;

      if (r.op === 'dup') {
        /* Fotografia do estado ATUAL do descritor de destino — é exatamente
           por isso que `2>&1 >arq` não é a mesma coisa que `>arq 2>&1`.
           Se o destino ainda é o herdado (tela ou pipe), o fluxo é FUNDIDO. */
        const origem = r.fd || '1';
        if (r.alvo === '1' && origem === '2') errArq = outArq === null ? FLUXO_OUT : outArq;
        else if (r.alvo === '2' && origem === '1') outArq = errArq === null ? FLUXO_ERR : errArq;
        continue;
      }

      if (!r.nome) return { saida: '', erro: 'bash: erro de sintaxe: falta o arquivo de destino\n', status: 2 };
      const p = resolver(sh, r.nome);
      const existente = sh.fs[p];
      if (existente && existente.dir) return { saida: '', erro: `bash: ${r.nome}: Is a directory\n`, status: 1 };
      /* o redirecionamento é feito pelo SEU shell, antes do sudo: `sudo echo x >> /etc/fstab` falha */
      if (!(existente && existente.nulo) && fsSomenteLeitura(sh, p)) return { saida: '', erro: `bash: ${r.nome}: Read-only file system\n`, status: 1 };
      if (!(existente && existente.nulo) && (escritaNegada(sh, p) || !podeGravar(sh, p))) return { saida: '', erro: `bash: ${r.nome}: Permission denied\n`, status: 1 };

      const modo = /^&?>>$/.test(r.op) ? 'a' : 'w';
      /* noclobber (set -C): `>` recusa sobrescrever; `>|` força */
      if (modo === 'w' && r.op !== '>|' && sh.opcoes.noclobber && existente && !existente.nulo)
        return { saida: '', erro: `bash: ${r.nome}: cannot overwrite existing file\n`, status: 1 };

      const dest = { p, nome: r.nome, modo };
      if (r.op === '&>' || r.op === '&>>') { outArq = dest; errArq = dest; }
      else if ((r.fd || '1') === '2') errArq = dest;
      else outArq = dest;
    }

    /* O truncamento acontece ANTES do comando rodar — é o que faz
       `sort arq > arq` devolver um arquivo vazio. */
    [outArq, errArq].forEach(d => {
      if (d && d.p && d.modo === 'w' && !(sh.fs[d.p] && sh.fs[d.p].nulo)) sh.fs[d.p] = { conteudo: '' };
    });

    let argv = [];
    try {
      limpos.forEach(t => { if (t.tipo === 'palavra') argv.push(...expandirPalavra(sh, t.parts)); });
    } catch (e) {
      return { saida: '', erro: 'bash: ' + e.message + '\n', status: 1 };
    }

    /* atribuições no início da linha */
    const atribs = [];
    while (argv.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(argv[0])) atribs.push(argv.shift());

    if (!argv.length) {
      /* só atribuições: afetam o shell atual */
      atribs.forEach(a => {
        const i = a.indexOf('=');
        sh.vars.set(a.slice(0, i), a.slice(i + 1));
      });
      return { saida: '', erro: '', status: 0 };
    }

    /* atribuições com comando: ambiente temporário */
    const salvos = [];
    atribs.forEach(a => {
      const i = a.indexOf('='), n = a.slice(0, i);
      salvos.push([n, sh.vars.has(n) ? sh.vars.get(n) : undefined, sh.exportadas.has(n)]);
      sh.vars.set(n, a.slice(i + 1));
      sh.exportadas.add(n);
    });

    sh._meta.argv = sh._meta.argv || argv;
    sh._stdoutRedir = !!outArq || !!opt.emPipe;
    /* fdisk & cia.: com stdin de verdade (pipe, <, <<) não abrem diálogo */
    sh._stdinReal = !!opt.pipeIn || reds.some(x => ['<', '<<', '<<-', '<<<'].includes(x.op));
    sh._stdinTxt = stdin;
    const r = despachar(sh, argv, stdin);
    sh._stdinReal = false;

    salvos.forEach(([n, v, exp]) => {
      if (v === undefined) sh.vars.delete(n); else sh.vars.set(n, v);
      if (!exp) sh.exportadas.delete(n);
    });

    /* entrega cada fluxo ao seu destino final */
    let fluxoOut = '', fluxoErr = '';
    const entregar = (dest, txt, ehStdout) => {
      if (!txt) return;
      if (dest === null) { if (ehStdout) fluxoOut += txt; else fluxoErr += txt; }
      else if (dest === FLUXO_OUT) fluxoOut += txt;
      else if (dest === FLUXO_ERR) fluxoErr += txt;
      else anexarArquivo(sh, dest, txt);
    };
    entregar(outArq, r.saida || '', true);
    entregar(errArq, r.erro || '', false);
    return { saida: fluxoOut, erro: fluxoErr, status: r.status, limpar: r.limpar };
  }

  /* resolve o nome do comando e chama a implementação */
  function despachar(sh, argv, stdin) {
    const nome = argv[0];

    /* alias (só na posição de comando, como no bash) */
    if (sh.alias.has(nome) && !sh._semAlias) {
      const exp = sh.alias.get(nome);
      const primeiro = exp.split(/\s+/)[0];
      if (primeiro !== nome || exp !== nome) {
        sh._semAlias = true;
        const r = despachar(sh, exp.split(/\s+/).concat(argv.slice(1)), stdin);
        sh._semAlias = false;
        return r;
      }
    }

    /* caminho explícito (./script.sh, /bin/ls) passa direto para o "disco" */
    if (nome.includes('/')) return executarArquivo(sh, nome, argv, stdin);

    if (CMD[nome]) {
      const r = CMD[nome](sh, argv, stdin) || {};
      return { saida: r.saida || '', erro: r.erro || '', status: r.status ?? 0, limpar: r.limpar };
    }

    /* procura no PATH */
    const achado = procurarNoPATH(sh, nome);
    if (achado) return executarArquivo(sh, achado, argv, stdin);

    /* 102.4: o command-not-found do Ubuntu sugere o pacote */
    if (sh.pkg) {
      const p = Object.keys(REPO).find(n => REPO[n].arqs.some(x => /\/s?bin\/|\/games\//.test(x) && x.split('/').pop() === nome));
      if (p) return { saida: '', erro: `Command '${nome}' not found, but can be installed with:\n${sh._root ? '' : 'sudo '}apt install ${p}\n`, status: 127 };
    }
    return { saida: '', erro: `bash: ${nome}: command not found\n`, status: 127 };
  }

  function procurarNoPATH(sh, nome) {
    const dirs = (sh.vars.get('PATH') || '').split(':').filter(Boolean);
    for (const d of dirs) {
      const p = d.replace(/\/$/, '') + '/' + nome;
      if (BIN[p]) return p;
      const f = sh.fs[p];
      if (f && f.exec) return p;
    }
    return null;
  }

  function executarArquivo(sh, caminho, argv, stdin) {
    const abs = caminho.startsWith('/') ? caminho : resolver(sh, caminho);

    if (BIN[abs]) {
      const nome = BIN[abs];
      const r = CMD[nome](sh, [nome, ...argv.slice(1)], stdin) || {};
      return { saida: r.saida || '', erro: r.erro || '', status: r.status ?? 0, limpar: r.limpar };
    }

    const f = sh.fs[abs];
    if (!f) return { saida: '', erro: `bash: ${caminho}: No such file or directory\n`, status: 127 };
    if (f.dir) return { saida: '', erro: `bash: ${caminho}: Is a directory\n`, status: 126 };
    if (!pode(sh, abs, 1) || !pode(sh, abs, 4)) return { saida: '', erro: `bash: ${caminho}: Permission denied\n`, status: 126 };
    if (f.elf) return executarElf(sh, caminho, f);

    /* roda num SUBSHELL: só herda o que foi exportado */
    const filho = criar({ nivel: sh.nivel + 1 });
    filho.fs = sh.fs;
    filho.cwd = sh.cwd;
    filho.umask = sh.umask; filho._root = sh._root; filho._comoUser = sh._comoUser;
    filho.vars = new Map();
    sh.exportadas.forEach(n => { filho.vars.set(n, sh.vars.get(n)); filho.exportadas.add(n); });

    let saida = '', erro = '';
    f.conteudo.split('\n').forEach(l => {
      if (!l.trim()) return;
      const r = executarLinha(filho, l);
      saida += r.saida; erro += r.erro;
    });
    return { saida, erro, status: filho.status };
  }

  /* =========================================================== comandos === */
  const CMD = {};

  /* ---- echo ---- */
  CMD.echo = (sh, a) => {
    let i = 1, n = false, e = false;
    while (i < a.length && /^-[neE]+$/.test(a[i])) {
      if (a[i].includes('n')) n = true;
      if (a[i].includes('e')) e = true;
      if (a[i].includes('E')) e = false;
      i++;
    }
    let txt = a.slice(i).join(' ');
    if (e) {
      txt = txt.replace(/\\n/g, '\n').replace(/\\t/g, '\t')
               .replace(/\\\\/g, '\\').replace(/\\e/g, '\x1b').replace(/\\a/g, '');
    }
    return { saida: txt + (n ? '' : '\n') };
  };

  /* ---- pwd ---- */
  CMD.pwd = (sh, a) => {
    const fisico = a.includes('-P');
    return { saida: (fisico ? sh.cwdFisico : sh.cwd) + '\n' };
  };

  /* ---- cd ---- */
  CMD.cd = (sh, a) => {
    const alvo = a[1] ? resolver(sh, a[1]) : sh.vars.get('HOME');
    const f = sh.fs[alvo];
    if (!f) return { erro: `bash: cd: ${a[1]}: No such file or directory\n`, status: 1 };
    if (!f.dir) return { erro: `bash: cd: ${a[1]}: Not a directory\n`, status: 1 };
    if (!pode(sh, alvo, 1)) return { erro: `bash: cd: ${a[1]}: Permission denied\n`, status: 1 };
    sh.vars.set('OLDPWD', sh.cwd);
    sh.cwd = alvo;
    sh.cwdFisico = f.real || caminhoReal(sh.fs.__raw__, alvo) || alvo;
    sh.vars.set('PWD', alvo);
    return {};
  };

  /* ---- export ---- */
  CMD.export = (sh, a) => {
    if (a.length === 1 || a[1] === '-p') {
      const l = [...sh.exportadas].sort()
        .map(n => `declare -x ${n}="${sh.vars.get(n) ?? ''}"`).join('\n');
      return { saida: l + '\n' };
    }
    let status = 0, erro = '';
    a.slice(1).forEach(arg => {
      if (arg.startsWith('-')) return;
      const i = arg.indexOf('=');
      if (i === -1) {
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(arg)) { erro += `bash: export: \`${arg}': not a valid identifier\n`; status = 1; return; }
        if (!sh.vars.has(arg)) sh.vars.set(arg, '');
        sh.exportadas.add(arg);
      } else {
        const n = arg.slice(0, i);
        sh.vars.set(n, arg.slice(i + 1));
        sh.exportadas.add(n);
      }
    });
    return { erro, status };
  };

  /* ---- unset ---- */
  CMD.unset = (sh, a) => {
    a.slice(1).forEach(n => {
      if (n.startsWith('-')) return;
      sh.vars.delete(n);
      sh.exportadas.delete(n);
      sh.funcoes.delete(n);
    });
    return {};
  };

  /* ---- set ---- */
  CMD.set = (sh, a) => {
    if (a.length === 1) {
      const l = [...sh.vars.keys()].sort()
        .map(n => `${n}=${sh.vars.get(n)}`);
      [...sh.funcoes.keys()].sort().forEach(f => l.push(`${f} () \n{ \n    ...\n}`));
      return { saida: l.join('\n') + '\n' };
    }
    if (a[1] === '-o' && a.length === 2) {
      const mapa = { errexit: 'errexit', nounset: 'nounset', xtrace: 'xtrace', noclobber: 'noclobber' };
      const linhas = Object.keys(mapa).map(k => `${k.padEnd(16)}${sh.opcoes[k] ? 'on' : 'off'}`);
      ['allexport', 'braceexpand', 'emacs', 'hashall', 'histexpand', 'history', 'monitor', 'pipefail']
        .forEach(k => linhas.push(`${k.padEnd(16)}${['braceexpand', 'emacs', 'hashall', 'histexpand', 'history', 'monitor'].includes(k) ? 'on' : 'off'}`));
      return { saida: linhas.sort().join('\n') + '\n' };
    }
    let erro = '';
    for (let i = 1; i < a.length; i++) {
      const arg = a[i];
      const liga = arg[0] === '-';
      if (arg === '-o' || arg === '+o') { const nome = a[++i]; if (nome in sh.opcoes) sh.opcoes[nome] = liga; continue; }
      if (arg[0] !== '-' && arg[0] !== '+') continue;
      arg.slice(1).split('').forEach(f => {
        if (f === 'x') sh.opcoes.xtrace = liga;
        else if (f === 'u') sh.opcoes.nounset = liga;
        else if (f === 'e') sh.opcoes.errexit = liga;
        else if (f === 'C') sh.opcoes.noclobber = liga;
        else erro += `bash: set: -${f}: invalid option\n`;
      });
    }
    return { erro, status: erro ? 2 : 0 };
  };

  /* ---- env / printenv ---- */
  CMD.env = (sh, a, stdin) => {
    let i = 1, limpo = false;
    const remover = [];
    while (i < a.length) {
      if (a[i] === '-i' || a[i] === '--ignore-environment') { limpo = true; i++; }
      else if (a[i] === '-u') { remover.push(a[++i]); i++; }
      else if (a[i] === '-') { limpo = true; i++; }
      else break;
    }
    const atribs = [];
    while (i < a.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(a[i])) atribs.push(a[i++]);
    const resto = a.slice(i);

    const base = new Map();
    if (!limpo) sh.exportadas.forEach(n => { if (!remover.includes(n)) base.set(n, sh.vars.get(n)); });
    atribs.forEach(x => { const k = x.indexOf('='); base.set(x.slice(0, k), x.slice(k + 1)); });

    if (!resto.length) {
      return { saida: [...base.entries()].map(([k, v]) => `${k}=${v}`).join('\n') + (base.size ? '\n' : '') };
    }

    /* env VAR=x comando  →  executa num shell com esse ambiente */
    const filho = criar({ nivel: sh.nivel + 1 });
    filho.fs = sh.fs; filho.cwd = sh.cwd;
    filho.vars = new Map(base); filho.exportadas = new Set(base.keys());
    const r = executarLinha(filho, resto.map(x => /[ "']/.test(x) ? `'${x}'` : x).join(' '));
    return { saida: r.saida, erro: r.erro, status: filho.status };
  };

  CMD.printenv = (sh, a) => {
    if (a.length === 1) return CMD.env(sh, ['env']);
    const nomes = a.slice(1).filter(x => !x.startsWith('-'));
    const achados = nomes.filter(n => sh.exportadas.has(n));
    return {
      saida: achados.map(n => sh.vars.get(n)).join('\n') + (achados.length ? '\n' : ''),
      status: achados.length === nomes.length ? 0 : 1
    };
  };

  /* ---- declare ---- */
  CMD.declare = (sh, a) => {
    if (a[1] === '-x') return CMD.export(sh, ['export', '-p']);
    if (a[1] === '-p') {
      const nomes = a.slice(2);
      const alvo = nomes.length ? nomes : [...sh.vars.keys()].sort();
      return {
        saida: alvo.map(n => sh.vars.has(n)
          ? `declare -${sh.exportadas.has(n) ? 'x' : '-'} ${n}="${sh.vars.get(n)}"`
          : `bash: declare: ${n}: not found`).join('\n') + '\n'
      };
    }
    return CMD.set(sh, ['set']);
  };

  /* ---- type ---- */
  CMD.type = (sh, a) => {
    let i = 1, todas = false, soTipo = false;
    while (i < a.length && a[i].startsWith('-')) {
      if (a[i].includes('a')) todas = true;
      if (a[i].includes('t')) soTipo = true;
      i++;
    }
    let saida = '', erro = '', status = 0;
    a.slice(i).forEach(nome => {
      const achados = [];
      if (sh.alias.has(nome)) achados.push(['alias', `${nome} is aliased to \`${sh.alias.get(nome)}'`]);
      if (sh.funcoes.has(nome)) achados.push(['function', `${nome} is a function`]);
      if (BUILTINS.includes(nome)) achados.push(['builtin', `${nome} is a shell builtin`]);
      if (['if', 'then', 'else', 'for', 'while', 'case', 'function', 'do', 'done', 'fi', '[['].includes(nome))
        achados.push(['keyword', `${nome} is a shell keyword`]);
      /* todos os caminhos no PATH, não só o primeiro */
      (sh.vars.get('PATH') || '').split(':').filter(Boolean).forEach(d => {
        const p = d.replace(/\/$/, '') + '/' + nome;
        if (BIN[p] || (sh.fs[p] && sh.fs[p].exec)) achados.push(['file', `${nome} is ${p}`]);
      });

      if (!achados.length) {
        erro += `bash: type: ${nome}: not found\n`;
        status = 1;
        return;
      }
      const lista = todas ? achados : [achados[0]];
      lista.forEach(([t, msg]) => saida += (soTipo ? t : msg) + '\n');
    });
    return { saida, erro, status };
  };

  /* ---- which ---- */
  CMD.which = (sh, a) => {
    let saida = '', status = 0;
    const todas = a.includes('-a');
    a.slice(1).filter(x => !x.startsWith('-')).forEach(nome => {
      const achados = [];
      (sh.vars.get('PATH') || '').split(':').filter(Boolean).forEach(d => {
        const p = d.replace(/\/$/, '') + '/' + nome;
        if (BIN[p] || (sh.fs[p] && sh.fs[p].exec)) achados.push(p);
      });
      if (!achados.length) status = 1;                     // which não vê builtins/aliases
      else (todas ? achados : [achados[0]]).forEach(p => saida += p + '\n');
    });
    return { saida, status };
  };

  /* ---- uname ---- */
  CMD.uname = (sh, a) => {
    const flags = a.slice(1).filter(x => x.startsWith('-')).join('').replace(/-/g, '');
    const longas = { '--all': 'a', '--kernel-name': 's', '--nodename': 'n', '--kernel-release': 'r', '--kernel-version': 'v', '--machine': 'm', '--operating-system': 'o' };
    let f = flags;
    a.slice(1).forEach(x => { if (longas[x]) f += longas[x]; });

    if (!f) return { saida: UNAME.s + '\n' };
    if (f.includes('a')) {
      return { saida: `${UNAME.s} ${UNAME.n} ${UNAME.r} ${UNAME.v} ${UNAME.m} ${UNAME.o}\n` };
    }
    const ordem = 'snrvmpio';
    const partes = ordem.split('').filter(k => f.includes(k)).map(k => UNAME[k]);
    if (!partes.length) return { erro: `uname: invalid option -- '${f[0]}'\n`, status: 1 };
    return { saida: partes.join(' ') + '\n' };
  };

  /* ---- history ---- */
  CMD.history = (sh, a) => {
    if (a[1] === '-c') { sh.history = []; return {}; }
    if (a[1] === '-w') { sh.fs[sh.vars.get('HISTFILE')] = { conteudo: sh.history.join('\n') + '\n' }; return {}; }
    const n = a[1] && /^\d+$/.test(a[1]) ? +a[1] : sh.history.length;
    const inicio = Math.max(0, sh.history.length - n);
    return {
      saida: sh.history.slice(inicio)
        .map((c, k) => `${String(inicio + k + 1).padStart(5)}  ${c}`).join('\n') + '\n'
    };
  };

  /* ---- source / . ---- */
  const fonte = (sh, a) => {
    if (!a[1]) return { erro: 'bash: source: filename argument required\n', status: 2 };
    const abs = resolver(sh, a[1]);
    const f = sh.fs[abs];
    if (!f) {
      /* source procura no PATH também */
      const p = procurarNoPATH(sh, a[1]);
      if (!p || !sh.fs[p]) return { erro: `bash: ${a[0]}: ${a[1]}: No such file or directory\n`, status: 1 };
    }
    const conteudo = (sh.fs[abs] || sh.fs[procurarNoPATH(sh, a[1])]).conteudo;
    let saida = '', erro = '';
    conteudo.split('\n').forEach(l => {
      if (!l.trim()) return;
      const r = executarLinha(sh, l);          /* ← no shell ATUAL, essa é a graça */
      saida += r.saida; erro += r.erro;
    });
    return { saida, erro, status: sh.status };
  };
  CMD.source = fonte;
  CMD['.'] = fonte;

  /* ---- bash ---- */
  CMD.bash = (sh, a) => {
    const iC = a.indexOf('-c');
    if (iC !== -1) {
      const filho = criar({ nivel: sh.nivel + 1 });
      filho.fs = sh.fs; filho.cwd = sh.cwd;
      filho.vars = new Map(); filho.exportadas = new Set();
      sh.exportadas.forEach(n => { filho.vars.set(n, sh.vars.get(n)); filho.exportadas.add(n); });
      const r = executarLinha(filho, a[iC + 1] || '');
      return { saida: r.saida, erro: r.erro, status: filho.status };
    }
    if (a[1] && !a[1].startsWith('-')) return executarArquivo(sh, a[1], a.slice(1), '');
    return { erro: 'bash: shell interativo aninhado não é simulado aqui. Use bash -c \'...\'\n', status: 1 };
  };

  /* ---- ls / cat ---- */
  CMD.ls = (sh, a) => {
    const args = a.slice(1).filter(x => !x.startsWith('-') || x === '-');
    const fl = a.slice(1).filter(x => /^-[^-]/.test(x)).join('');
    const todos = /a/.test(fl), soDir = /d/.test(fl), classif = /F/.test(fl);
    const longo = /[ln]/.test(fl), numerico = /n/.test(fl), comInode = /i/.test(fl);
    const raw = sh.fs.__raw__;
    const marca = (p, n) => {
      if (!classif) return n;
      const r = raw[p];
      if (r && r.link !== undefined) return n + '@';
      const f = sh.fs[p];
      return n + (!f ? '' : f.dir ? '/' : f.exec ? '*' : '');
    };
    const curto = (p, n) => (comInode ? inodeDe(lst(sh, p) || sh.fs[p]) + ' ' : '') + n;
    const alvos = args.length ? args : ['.'];
    let saida = '', erro = '', status = 0;
    const arqs = [], dirs = [];
    alvos.forEach(n => {
      const p = resolver(sh, n), f = sh.fs[p], r = raw[p];
      const ehLink = r && r.link !== undefined;
      /* com -l (ou -d), um link dado como argumento é mostrado como link; sem -l, ls segue para o diretório */
      if (ehLink && (!f || ((longo || soDir || !f.dir) && !n.endsWith('/')))) { arqs.push([n, p]); return; }
      if (!f) { erro += `ls: cannot access '${n}': No such file or directory\n`; status = 2; return; }
      if (f.dir && !soDir) dirs.push([n, p]); else arqs.push([n, p]);
    });
    const ord = (x, y) => x[0] < y[0] ? -1 : 1;
    arqs.sort(ord);
    if (longo) saida += linhasLongas(sh, arqs, numerico, marca, comInode);
    else arqs.forEach(([n, p]) => { saida += curto(p, marca(p, n)) + '\n'; });
    dirs.sort(ord).forEach(([n, p], k) => {
      const f = sh.fs[p];
      if (f.semLeitura && usuarioAtual(sh) !== 'root' || !pode(sh, p, 4)) { erro += `ls: cannot open directory '${n}': Permission denied\n`; status = 2; return; }
      const real = caminhoReal(raw, p) || p;
      const pref = real === '/' ? '/' : real + '/';
      let nomes = Object.keys(raw)
        .filter(q => q.startsWith(pref) && q !== real && !q.slice(pref.length).includes('/'))
        .map(q => q.slice(pref.length));
      if (!todos) nomes = nomes.filter(x => !x.startsWith('.'));
      nomes.sort((x, y) => x.replace(/^\./, '') < y.replace(/^\./, '') ? -1 : 1);
      if (todos) nomes = ['.', '..', ...nomes];
      const varios = alvos.length > 1;
      if (varios && (k > 0 || arqs.length)) saida += '\n';
      if (varios) saida += n + ':\n';
      const caminhoDe = x => x === '.' ? real : x === '..' ? (raw[paiDe(real)] ? paiDe(real) : real) : pref + x;
      if (longo) {
        const itens = nomes.map(x => [x, caminhoDe(x)]);
        saida += `total ${itens.reduce((s, [, q]) => s + blocosDe(sh, q), 0)}\n` + linhasLongas(sh, itens, numerico, (q, x) => x === '.' || x === '..' ? x + (classif ? '/' : '') : marca(q, x), comInode);
      } else nomes.forEach(x => { saida += curto(caminhoDe(x), x === '.' || x === '..' ? x + (classif ? '/' : '') : marca(pref + x, x)) + '\n'; });
    });
    return { saida, erro, status };
  };

  CMD.cat = (sh, a, stdin) => {
    const args = a.slice(1).filter(x => !x.startsWith('-') || x === '-');
    const numerar = a.slice(1).some(x => /^-\w*n/.test(x));
    const numera = txt => {
      const l = linhasDe(txt).map((x, k) => `${String(k + 1).padStart(6)}\t${x}`);
      return l.join('\n') + (l.length ? '\n' : '');
    };
    if (!args.length) return { saida: numerar ? numera(stdin || '') : (stdin || '') };
    let saida = '', erro = '', status = 0;
    args.forEach(n => {
      if (n === '-') { saida += stdin || ''; return; }   /* `-` é o próprio stdin */
      const f = sh.fs[resolver(sh, n)];
      if (!f) { erro += `cat: ${n}: No such file or directory\n`; status = 1; }
      else if (f.dir) { erro += `cat: ${n}: Is a directory\n`; status = 1; }
      else if (!pode(sh, resolver(sh, n), 4)) { erro += `cat: ${n}: Permission denied\n`; status = 1; }
      else saida += f.conteudo;
    });
    return { saida: numerar ? numera(saida) : saida, erro, status };
  };

  /* ---- man / whatis / apropos ---- */
  CMD.man = (sh, a) => {
    const args = a.slice(1);
    if (args[0] === '-k') return CMD.apropos(sh, ['apropos', ...args.slice(1)]);
    if (args[0] === '-f') return CMD.whatis(sh, ['whatis', ...args.slice(1)]);
    const todas = args[0] === '-a';
    const resto = todas ? args.slice(1) : args;
    let secao = null, nome = resto[0];
    if (/^\d$/.test(resto[0] || '')) { secao = +resto[0]; nome = resto[1]; }
    if (!nome) return { erro: 'What manual page do you want?\n', status: 1 };

    const p = MAN[nome];
    if (!p) return { erro: `No manual entry for ${nome}\n`, status: 16 };
    if (secao != null) {
      if (!p[secao]) return { erro: `No manual entry for ${nome} in section ${secao}\n`, status: 16 };
      return { saida: p[secao] + '\n' };
    }
    if (todas) return { saida: Object.values(p).join('\n\n--- próxima seção ---\n\n') + '\n' };
    const primeira = Object.keys(p).sort()[0];
    return { saida: p[primeira] + '\n' };
  };

  const descricao = (nome, s) => DESC[nome]?.[s] || 'ver a página completa';

  CMD.whatis = (sh, a) => {
    const nome = a[1];
    const p = MAN[nome];
    if (!p) return { erro: `${nome}: nothing appropriate.\n`, status: 1 };
    return {
      saida: Object.keys(p).sort().map(s =>
        `${nome} (${s})${' '.repeat(Math.max(1, 14 - nome.length))}- ${descricao(nome, s)}`
      ).join('\n') + '\n'
    };
  };

  CMD.apropos = (sh, a) => {
    const termo = (a[1] || '').toLowerCase();
    const achados = [];
    Object.entries(MAN).forEach(([nome, secs]) => {
      Object.keys(secs).forEach(s => {
        const d = descricao(nome, s);
        if (nome.includes(termo) || d.toLowerCase().includes(termo))
          achados.push(`${nome} (${s})${' '.repeat(Math.max(1, 14 - nome.length))}- ${d}`);
      });
    });
    if (!achados.length) return { erro: `${termo}: nothing appropriate.\n`, status: 1 };
    return { saida: achados.join('\n') + '\n' };
  };

  /* ---- filtros mínimos para os pipes ---- */
  /* ============================ 103.7: expressões regulares ============== */
  /* Converte uma regex POSIX (BRE do grep/sed, ou ERE do grep -E/sed -E) para
     RegExp do JavaScript. Lança Error com a mensagem do GNU quando inválida. */
  const CLASSES_POSIX = {
    alpha: 'A-Za-z', digit: '0-9', alnum: 'A-Za-z0-9', upper: 'A-Z', lower: 'a-z',
    space: ' \\t\\n\\r\\f\\v', blank: ' \\t', punct: '!-\\/:-@\\[-`{-~', xdigit: '0-9A-Fa-f',
    cntrl: '\\x00-\\x1f\\x7f', print: '\\x20-\\x7e', graph: '\\x21-\\x7e'
  };
  function regexParaJs(src, ere) {
    let out = '', i = 0, abertos = 0;
    const inicio = () => out === '' || /(\(|\|)$/.test(out) && !/\\[(|]$/.test(out) || out === '^';
    while (i < src.length) {
      const c = src[i];
      if (c === '[') {                                   /* expressão entre colchetes */
        let j = i + 1, corpo = '';
        if (src[j] === '^') { corpo += '^'; j++; }
        if (src[j] === ']') { corpo += '\\]'; j++; }
        let fechou = false;
        while (j < src.length) {
          if (src[j] === ']') { fechou = true; break; }
          if (src[j] === '[' && src[j + 1] === ':') {
            const f = src.indexOf(':]', j + 2);
            if (f === -1) throw new Error('Unmatched [, [^, [:, [., or [=');
            const nome = src.slice(j + 2, f);
            if (!CLASSES_POSIX[nome]) throw new Error('Invalid character class name');
            corpo += CLASSES_POSIX[nome]; j = f + 2; continue;
          }
          if (src[j] === '\\' || src[j] === '[') corpo += '\\' + src[j];   /* barra é literal no POSIX */
          else corpo += src[j];
          j++;
        }
        if (!fechou) throw new Error('Unmatched [, [^, [:, [., or [=');
        const bruto = src.slice(i + 1, j);
        if (/^:.*:$/.test(bruto)) throw new Error(`character class syntax is [[:space:]], not [${bruto}]`);
        out += '[' + corpo + ']'; i = j + 1; continue;
      }
      if (c === '\\') {
        const d = src[i + 1];
        if (d === undefined) throw new Error('Trailing backslash');
        i += 2;
        if (d === '<') { out += '\\b(?=\\w)'; continue; }
        if (d === '>') { out += '\\b(?<=\\w)'; continue; }
        if (/[bBwWsS1-9]/.test(d)) { out += '\\' + d; continue; }
        if (!ere && d === '(') { out += '('; abertos++; continue; }
        if (!ere && d === ')') { if (!abertos) throw new Error('Unmatched ) or \\)'); out += ')'; abertos--; continue; }
        if (!ere && '{}+?|'.includes(d)) { out += d; continue; }
        out += /[A-Za-z0-9]/.test(d) ? d : '\\' + d;        /* \. \* \( no ERE: literais */
        continue;
      }
      if (ere) {
        if (c === '(') { abertos++; out += c; i++; continue; }
        if (c === ')') { if (!abertos) throw new Error('Unmatched ) or \\)'); abertos--; out += c; i++; continue; }
        if ('+?*'.includes(c) && inicio()) { out += '\\' + c; i++; continue; }
        if (c === '{' && !/^\{\d*(,\d*)?\}/.test(src.slice(i))) { out += '\\{'; i++; continue; }
        if (c === '}' ) { const ab = out.lastIndexOf('{'); out += ab !== -1 && !/\\$/.test(out.slice(0, ab)) && /^\{\d*(,\d*)?$/.test(out.slice(ab)) ? c : '\\}'; i++; continue; }
        if (c === '^' || c === '$' || c === '.' || c === '|') { out += c; i++; continue; }
      } else {
        if ('(){}+?|'.includes(c)) { out += '\\' + c; i++; continue; }
        if (c === '*' && inicio()) { out += '\\*'; i++; continue; }
        if (c === '^') { out += inicio() ? '^' : '\\^'; i++; continue; }
        if (c === '$') { const resto = src.slice(i + 1); out += resto === '' || /^\\[)|]/.test(resto) ? '$' : '\\$'; i++; continue; }
      }
      out += '/'.includes(c) ? c : c; i++;
    }
    if (abertos) throw new Error('Unmatched ( or \\(');
    try { new RegExp(out); } catch { throw new Error('Invalid regular expression'); }
    return out;
  }

  /* grep / egrep / fgrep */
  function grepGeral(sh, a, stdin, prog) {
    let modo = prog === 'egrep' ? 'E' : prog === 'fgrep' ? 'F' : 'G';
    const o = { i: false, v: false, c: false, n: false, l: false, L: false, o: false, w: false, x: false, r: false, h: null, q: false, s: false, A: 0, B: 0, m: Infinity };
    const pads = [], arqs = [];
    let semOpc = false, i = 1, temPadrao = false;
    const COM_ARG = 'efABCm';
    const LONGAS = { 'ignore-case': 'i', 'invert-match': 'v', count: 'c', 'line-number': 'n', 'files-with-matches': 'l', 'files-without-match': 'L',
      'only-matching': 'o', 'word-regexp': 'w', 'line-regexp': 'x', recursive: 'r', 'dereference-recursive': 'r', 'no-filename': 'h', 'with-filename': 'H',
      quiet: 'q', silent: 'q', 'no-messages': 's', 'extended-regexp': 'E', 'fixed-strings': 'F', 'basic-regexp': 'G' };
    const aplicar = (f, v) => {
      if (f === 'E' || f === 'F' || f === 'G') modo = f;
      else if (f === 'P') modo = 'E';
      else if (f === 'e') { pads.push(...v.split('\n')); temPadrao = true; }
      else if (f === 'f') { const q = sh.fs[resolver(sh, v)]; if (!q) throw new Error(`${v}: No such file or directory`); pads.push(...linhasDe(q.conteudo)); temPadrao = true; }
      else if (f === 'A') o.A = +v; else if (f === 'B') o.B = +v; else if (f === 'C') { o.A = o.B = +v; }
      else if (f === 'm') o.m = +v;
      else if (f === 'h') o.h = false; else if (f === 'H') o.h = true;
      else if (f === 'R') o.r = true;
      else if (f in o) o[f] = true;
      else throw new Error(`invalid option -- '${f}'`);
    };
    try {
      while (i < a.length) {
        const x = a[i];
        if (semOpc || x === '-' || !x.startsWith('-')) { if (!temPadrao) { pads.push(...x.split('\n')); temPadrao = true; } else arqs.push(x); i++; continue; }
        if (x === '--') { semOpc = true; i++; continue; }
        if (x.startsWith('--')) {
          const [nome, val] = x.slice(2).split(/=(.*)/s);
          if (/^colou?r$/.test(nome) || nome === 'include' || nome === 'exclude') { i++; continue; }
          if (nome === 'regexp') { aplicar('e', val ?? a[++i]); i++; continue; }
          if (nome === 'file') { aplicar('f', val ?? a[++i]); i++; continue; }
          if (nome === 'max-count') { aplicar('m', val ?? a[++i]); i++; continue; }
          if (/^(after|before)-context$|^context$/.test(nome)) { aplicar(nome[0] === 'a' ? 'A' : nome[0] === 'b' ? 'B' : 'C', val ?? a[++i]); i++; continue; }
          if (!LONGAS[nome]) throw new Error(`unrecognized option '${x}'`);
          aplicar(LONGAS[nome]); i++; continue;
        }
        let k = 1;
        while (k < x.length) {
          const f = x[k];
          if (/\d/.test(f)) { const m = x.slice(k).match(/^\d+/)[0]; o.A = o.B = +m; k += m.length; continue; }
          if (COM_ARG.includes(f)) { const v = x.slice(k + 1) || a[++i]; if (v === undefined) throw new Error(`option requires an argument -- '${f}'`); aplicar(f, v); k = x.length; break; }
          aplicar(f); k++;
        }
        i++;
      }
    } catch (e) {
      return { erro: `${prog}: ${e.message}\nUsage: ${prog} [OPTION]... PATTERNS [FILE]...\nTry '${prog} --help' for more information.\n`, status: 2 };
    }
    if (!temPadrao) return { erro: `Usage: ${prog} [OPTION]... PATTERNS [FILE]...\nTry '${prog} --help' for more information.\n`, status: 2 };

    let re;
    try {
      const partes = pads.map(p => modo === 'F' ? p.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') : regexParaJs(p, modo === 'E'));
      let fonte = partes.length > 1 ? partes.map(p => `(?:${p})`).join('|') : partes[0];
      if (o.x) fonte = `^(?:${fonte})$`;
      else if (o.w) fonte = `(?<![A-Za-z0-9_])(?:${fonte})(?![A-Za-z0-9_])`;
      re = new RegExp(fonte, 'g' + (o.i ? 'i' : ''));
    } catch (e) { return { erro: `${prog}: ${e.message}\n`, status: 2 }; }
    const casa = l => { re.lastIndex = 0; return re.test(l); };

    if (o.r && !arqs.length) arqs.push('.');
    const fontes = [];
    let erro = '', houveErro = false;
    if (!arqs.length) fontes.push({ nome: '(standard input)', txt: stdin || '' });
    for (const n of arqs) {
      if (n === '-') { fontes.push({ nome: '(standard input)', txt: stdin || '' }); continue; }
      const p = resolver(sh, n), f = sh.fs[p];
      if (!f) { houveErro = true; if (!o.s) erro += `${prog}: ${n}: No such file or directory\n`; continue; }
      if (f.semLeitura || (!f.dir && !pode(sh, p, 4))) { houveErro = true; if (!o.s) erro += `${prog}: ${n}: Permission denied\n`; continue; }
      if (f.dir) {
        if (!o.r) { houveErro = true; if (!o.s) erro += `${prog}: ${n}: Is a directory\n`; continue; }
        Object.keys(sh.fs).filter(q => q.startsWith(p === '/' ? '/' : p + '/') && !sh.fs[q].dir).sort().forEach(q => {
          const rel = q.slice(p.length + (p === '/' ? 0 : 1));
          const base = n === '.' ? rel : n.replace(/\/+$/, '') + '/' + rel;
          if (sh.fs[q].semLeitura || !pode(sh, q, 4)) { houveErro = true; if (!o.s) erro += `${prog}: ${base}: Permission denied\n`; return; }
          fontes.push({ nome: base, txt: sh.fs[q].conteudo || '' });
        });
        continue;
      }
      fontes.push({ nome: n, txt: f.nulo ? '' : f.conteudo });
    }
    const comNome = o.h != null ? o.h : (arqs.length > 1 || o.r && fontes.some(f => f.nome !== arqs[0]));
    let saida = '', algum = false;
    for (const f of fontes) {
      const ls = linhasDe(f.txt);
      const sel = [];
      for (let k = 0; k < ls.length && sel.length < o.m; k++) if (casa(ls[k]) !== o.v) sel.push(k);
      if (sel.length) algum = true;
      if (o.q) continue;
      if (o.l) { if (sel.length) saida += f.nome + '\n'; continue; }
      if (o.L) { if (!sel.length) saida += f.nome + '\n'; continue; }
      if (o.c) { saida += (comNome ? f.nome + ':' : '') + sel.length + '\n'; continue; }
      const pref = (k, sep) => (comNome ? f.nome + sep : '') + (o.n ? (k + 1) + sep : '');
      if (o.o) {
        if (o.v) continue;
        sel.forEach(k => { re.lastIndex = 0; let m; while ((m = re.exec(ls[k]))) { if (m[0] === '') { re.lastIndex++; continue; } saida += pref(k, ':') + m[0] + '\n'; } });
        continue;
      }
      if (!o.A && !o.B) { sel.forEach(k => { saida += pref(k, ':') + ls[k] + '\n'; }); continue; }
      const mostrar = new Map();
      sel.forEach(k => {
        for (let j = Math.max(0, k - o.B); j <= Math.min(ls.length - 1, k + o.A); j++) if (!mostrar.has(j)) mostrar.set(j, '-');
        mostrar.set(k, ':');
      });
      let ant = null;
      [...mostrar.keys()].sort((x, y) => x - y).forEach(j => {
        if (ant != null && j > ant + 1) saida += '--\n';
        saida += pref(j, mostrar.get(j)) + ls[j] + '\n';
        ant = j;
      });
    }
    const status = houveErro && !(o.q && algum) ? 2 : algum ? 0 : 1;
    return { saida, erro, status };
  }
  CMD.grep = (sh, a, stdin) => grepGeral(sh, a, stdin, 'grep');
  CMD.egrep = (sh, a, stdin) => grepGeral(sh, a, stdin, 'egrep');
  CMD.fgrep = (sh, a, stdin) => grepGeral(sh, a, stdin, 'fgrep');
  CMD.head = (sh, a, stdin) => {
    const n = a.includes('-n') ? +a[a.indexOf('-n') + 1] : (/^-\d+$/.test(a[1] || '') ? -a[1] : 10);
    const arq = a.slice(1).find(x => !x.startsWith('-') && !/^\d+$/.test(x));
    const txt = arq ? (sh.fs[resolver(sh, arq)]?.conteudo ?? '') : stdin;
    const l = linhasDe(txt).slice(0, n);
    return { saida: l.join('\n') + (l.length ? '\n' : '') };
  };
  CMD.tail = (sh, a, stdin) => {
    const n = a.includes('-n') ? +a[a.indexOf('-n') + 1] : (/^-\d+$/.test(a[1] || '') ? -a[1] : 10);
    const arq = a.slice(1).find(x => !x.startsWith('-') && !/^\d+$/.test(x));
    const txt = arq ? (sh.fs[resolver(sh, arq)]?.conteudo ?? '') : stdin;
    const l = linhasDe(txt).slice(-n);
    return { saida: l.join('\n') + (l.length ? '\n' : '') };
  };
  CMD.wc = (sh, a, stdin) => {
    const arq = a.slice(1).find(x => !x.startsWith('-'));
    const txt = arq ? (sh.fs[resolver(sh, arq)]?.conteudo ?? '') : stdin;
    const l = linhasDe(txt).length;
    const p = txt.trim() ? txt.trim().split(/\s+/).length : 0;
    if (a.includes('-l')) return { saida: `${l}${arq ? ' ' + arq : ''}\n` };
    if (a.includes('-w')) return { saida: `${p}${arq ? ' ' + arq : ''}\n` };
    if (a.includes('-c')) return { saida: `${txt.length}${arq ? ' ' + arq : ''}\n` };
    return { saida: `${l} ${p} ${txt.length}${arq ? ' ' + arq : ''}\n` };
  };
  CMD.sort = (sh, a, stdin) => {
    let sep = null, chave = null, i = 1, flags = '';
    const arqs = [];
    while (i < a.length) {
      const x = a[i];
      if (x === '-t') { sep = a[++i]; i++; }
      else if (/^-t.$/.test(x)) { sep = x.slice(2); i++; }
      else if (x === '-k') { chave = a[++i]; i++; }
      else if (/^-k.+/.test(x)) { chave = x.slice(2); i++; }
      else if (x === '-o') { i += 2; }
      else if (x.startsWith('-') && x.length > 1) { flags += x.slice(1); i++; }
      else { arqs.push(x); i++; }
    }
    const txt = arqs.length ? arqs.map(n => sh.fs[resolver(sh, n)]?.conteudo ?? '').join('') : stdin;
    const km = chave && chave.match(/^(\d+)(?:\.\d+)?([a-z]*)(?:,(\d+)(?:\.\d+)?([a-z]*))?/);
    const kf = km ? km[2] + (km[4] || '') : '';
    const numerico = /n/.test(flags + kf), rev = /r/.test(flags + kf);
    const campo = l => {
      if (!km) return l;
      const ini = +km[1], fim = km[3] ? +km[3] : null;
      const cs = sep != null ? l.split(sep) : l.trim().split(/\s+/);
      return (fim ? cs.slice(ini - 1, fim) : cs.slice(ini - 1)).join(sep ?? ' ');
    };
    const cmp = (x, y) => {
      const a1 = campo(x), b1 = campo(y);
      const d = numerico ? (parseFloat(a1) || 0) - (parseFloat(b1) || 0) : (a1 < b1 ? -1 : a1 > b1 ? 1 : 0);
      if (d || !km || /s/.test(flags)) return d;
      return x < y ? -1 : x > y ? 1 : 0;   /* GNU: empate na chave → compara a linha inteira */
    };
    let l = linhasDe(txt).sort(cmp);
    if (rev) l.reverse();
    const igualChave = (x, y) => numerico ? (parseFloat(campo(x)) || 0) === (parseFloat(campo(y)) || 0) : campo(x) === campo(y);
    if (/u/.test(flags)) l = l.filter((x, k) => k === 0 || !igualChave(l[k - 1], x));
    const out = l.join('\n') + (l.length ? '\n' : '');
    const io = a.indexOf('-o');
    if (io !== -1 && a[io + 1]) { sh.fs[resolver(sh, a[io + 1])] = { conteudo: out }; return {}; }
    return { saida: out };
  };

  /* ============================ 103.4: tee e xargs ====================== */
  /* tee: duplica o stdin — grava nos arquivos E repassa para o stdout */
  CMD.tee = (sh, a, stdin) => {
    const anexar = a.slice(1).some(x => /^-\w*a/.test(x));
    const arquivos = a.slice(1).filter(x => !x.startsWith('-'));
    const texto = stdin || '';
    let erro = '', status = 0;
    arquivos.forEach(n => {
      const p = resolver(sh, n);
      const f = sh.fs[p];
      if (f && f.dir) { erro += `tee: ${n}: Is a directory\n`; status = 1; return; }
      if (f && f.nulo) return;
      if (fsSomenteLeitura(sh, p)) { erro += `tee: ${n}: Read-only file system\n`; status = 1; return; }
      if (escritaNegada(sh, p) || !podeGravar(sh, p)) { erro += `tee: ${n}: Permission denied\n`; status = 1; return; }
      sh.fs[p] = { conteudo: (anexar && f ? f.conteudo : '') + texto };
    });
    return { saida: texto, erro, status };
  };

  /* xargs: transforma o stdin em ARGUMENTOS de outro comando.
     É a resposta para "o comando não lê stdin, só argumentos". */
  CMD.xargs = (sh, a, stdin) => {
    let i = 1, nMax = null, repl = null, zero = false, semVazio = false, verboso = false;
    while (i < a.length) {
      const x = a[i];
      if (x === '-n' || x === '--max-args') { nMax = +a[++i]; i++; }
      else if (/^-n\d+$/.test(x)) { nMax = +x.slice(2); i++; }
      else if (x === '-I' || x === '--replace') { repl = a[++i]; i++; }
      else if (/^-I.+/.test(x)) { repl = x.slice(2); i++; }
      else if (x === '-i') { repl = '{}'; i++; }
      else if (x === '-0' || x === '--null') { zero = true; i++; }
      else if (x === '-r' || x === '--no-run-if-empty') { semVazio = true; i++; }
      else if (x === '-t' || x === '--verbose') { verboso = true; i++; }
      else if (x === '-d' || x === '--delimiter' || x === '-L' || x === '-P') { i += 2; }
      else break;
    }
    const base = a.slice(i).length ? a.slice(i) : ['echo'];
    let saida = '', erro = '', status = 0;
    const rodarArgv = argv => {
      if (verboso) erro += argv.join(' ') + '\n';
      const r = despachar(sh, argv, '');
      saida += r.saida || '';
      erro += r.erro || '';
      status = r.status ?? 0;
    };

    if (repl) {
      /* -I: uma execução por LINHA, com a linha inteira substituindo {} */
      linhasDe(stdin || '').filter(l => l.trim() !== '')
        .forEach(l => rodarArgv(base.map(x => x.split(repl).join(l))));
      return { saida, erro, status };
    }

    const itens = (stdin || '').split(zero ? '\0' : /\s+/).filter(Boolean);
    if (!itens.length) {
      /* sem -r o GNU xargs roda o comando UMA vez, sem argumento nenhum */
      if (semVazio) return { saida: '', erro: '', status: 0 };
      rodarArgv(base);
      return { saida, erro, status };
    }
    const tam = nMax || itens.length;
    for (let k = 0; k < itens.length; k += tam) rodarArgv(base.concat(itens.slice(k, k + tam)));
    return { saida, erro, status };
  };

  /* ---- filtros e utilitários de apoio aos labs do 103.4 ---- */
  const conteudoDe = (sh, arq, stdin) =>
    arq ? (sh.fs[resolver(sh, arq)]?.conteudo ?? '') : (stdin || '');

  CMD.tr = (sh, a, stdin) => {
    const args = a.slice(1).filter(x => !x.startsWith('-'));
    const apagar = a.slice(1).some(x => /^-\w*d/.test(x));
    const comprimir = a.slice(1).some(x => /^-\w*s/.test(x));
    const conj = c => (c || '')
      .replace(/\[:upper:\]/g, 'A-Z').replace(/\[:lower:\]/g, 'a-z')
      .replace(/\[:digit:\]/g, '0-9').replace(/\[:space:\]/g, ' \t\n')
      .replace(/([A-Za-z0-9])-([A-Za-z0-9])/g, (m, x, y) => {
        let o = '';
        for (let k = x.charCodeAt(0); k <= y.charCodeAt(0); k++) o += String.fromCharCode(k);
        return o;
      })
      .replace(/\\n/g, '\n').replace(/\\t/g, '\t');
    const de = conj(args[0]);
    let txt = stdin || '';
    if (apagar) return { saida: [...txt].filter(c => !de.includes(c)).join('') };
    const para = conj(args[1]);
    txt = [...txt].map(c => {
      const k = de.indexOf(c);
      return k === -1 ? c : (para[k] ?? para[para.length - 1] ?? c);
    }).join('');
    if (comprimir) txt = txt.replace(/(.)\1+/g, (m, c) => (para || de).includes(c) ? c : m);
    return { saida: txt };
  };

  CMD.nl = (sh, a, stdin) => {
    const arq = a.slice(1).find(x => !x.startsWith('-'));
    const l = linhasDe(conteudoDe(sh, arq, stdin))
      .map((x, k) => `${String(k + 1).padStart(6)}\t${x}`);
    return { saida: l.join('\n') + (l.length ? '\n' : '') };
  };

  CMD.tac = (sh, a, stdin) => {
    const arq = a.slice(1).find(x => !x.startsWith('-'));
    const l = linhasDe(conteudoDe(sh, arq, stdin)).reverse();
    return { saida: l.join('\n') + (l.length ? '\n' : '') };
  };

  CMD.seq = (sh, a) => {
    const n = a.slice(1).map(Number).filter(x => !isNaN(x));
    const [ini, passo, fim] = n.length >= 3 ? n : n.length === 2 ? [n[0], 1, n[1]] : [1, 1, n[0] || 0];
    const out = [];
    for (let k = ini; passo > 0 ? k <= fim : k >= fim; k += passo) out.push(k);
    return { saida: out.join('\n') + (out.length ? '\n' : '') };
  };

  CMD.cut = (sh, a, stdin) => {
    let d = '\t', campos = null, chars = null, i = 1;
    const args = [];
    while (i < a.length) {
      const x = a[i];
      if (x === '-d') { d = a[++i]; i++; }
      else if (/^-d.+/.test(x)) { d = x.slice(2); i++; }
      else if (x === '-f') { campos = a[++i]; i++; }
      else if (/^-f.+/.test(x)) { campos = x.slice(2); i++; }
      else if (x === '-c') { chars = a[++i]; i++; }
      else if (/^-c.+/.test(x)) { chars = x.slice(2); i++; }
      else if (x.startsWith('-')) { i++; }
      else { args.push(x); i++; }
    }
    const idx = String(campos || chars || '1').split(',').flatMap(faixa => {
      const m = faixa.match(/^(\d*)-(\d*)$/);
      if (!m) return [+faixa];
      const o = [];
      for (let k = +(m[1] || 1); k <= +(m[2] || 99); k++) o.push(k);
      return o;
    });
    const l = linhasDe(conteudoDe(sh, args[0], stdin)).map(li => campos
      ? idx.map(k => li.split(d)[k - 1]).filter(x => x !== undefined).join(d)
      : idx.map(k => li[k - 1] || '').join(''));
    return { saida: l.join('\n') + (l.length ? '\n' : '') };
  };

  CMD.uniq = (sh, a, stdin) => {
    const arq = a.slice(1).find(x => !x.startsWith('-'));
    const cont = a.includes('-c'), soDup = a.includes('-d'), soUnicas = a.includes('-u');
    const grupos = [];
    linhasDe(conteudoDe(sh, arq, stdin)).forEach(l => {
      const u = grupos[grupos.length - 1];
      if (u && u.t === l) u.n++; else grupos.push({ t: l, n: 1 });
    });
    let r = grupos;
    if (soDup) r = r.filter(x => x.n > 1);
    if (soUnicas) r = r.filter(x => x.n === 1);
    const l = r.map(x => cont ? `${String(x.n).padStart(7)} ${x.t}` : x.t);
    return { saida: l.join('\n') + (l.length ? '\n' : '') };
  };

  /* find: ver o bloco do 104.7 */

  CMD.touch = (sh, a) => {
    let erro = '', status = 0;
    a.slice(1).filter(x => !x.startsWith('-')).forEach(n => {
      const p = resolver(sh, n);
      if (fsSomenteLeitura(sh, p)) { erro += `touch: cannot touch '${n}': Read-only file system\n`; status = 1; return; }
      const okT = sh.fs[p] ? (pode(sh, p, 2) || meta(sh, p).dono === usuarioAtual(sh)) : podeCriar(sh, p);
      if (escritaNegada(sh, p) || !okT) { erro += `touch: cannot touch '${n}': Permission denied\n`; status = 1; return; }
      if (sh.fs[p]) { sh.fs[p].mtime = Date.now(); return; }
      if (!sh.fs[p]) sh.fs[p] = { conteudo: '' };
    });
    return { erro, status };
  };

  CMD.rm = (sh, a) => {
    const rec = a.slice(1).some(x => /^-\w*[rR]/.test(x));
    const forca = a.slice(1).some(x => /^-\w*f/.test(x));
    let erro = '', status = 0;
    a.slice(1).filter(x => !x.startsWith('-')).forEach(n => {
      const p = resolver(sh, n);
      const f = lst(sh, p) || sh.fs[p];
      if (!f) {
        if (!forca) { erro += `rm: cannot remove '${n}': No such file or directory\n`; status = 1; }
        return;
      }
      if (f.dir && !rec) { erro += `rm: cannot remove '${n}': Is a directory\n`; status = 1; return; }
      const pai = paiDe(p), mp = meta(sh, pai), eu = usuarioAtual(sh);
      if (mp && !(pode(sh, pai, 2) && pode(sh, pai, 1))) { erro += `rm: cannot remove '${n}': Permission denied\n`; status = 1; return; }
      /* sticky bit: só o dono do arquivo, o dono do diretório ou o root apagam */
      if (mp && (mp.modo & 0o1000) && ![ 'root', metaL(sh, p).dono, mp.dono ].includes(eu)) { erro += `rm: cannot remove '${n}': Operation not permitted\n`; status = 1; return; }
      Object.keys(sh.fs).forEach(k => { if (k === p || k.startsWith(p + '/')) delete sh.fs[k]; });
    });
    return { erro, status };
  };

  CMD.mkdir = (sh, a) => {
    const pais = a.slice(1).some(x => /^-\w*p/.test(x));
    let erro = '', status = 0;
    a.slice(1).filter(x => !x.startsWith('-')).forEach(n => {
      const p = resolver(sh, n);
      if (sh.fs[p]) {
        if (!pais) { erro += `mkdir: cannot create directory '${n}': File exists\n`; status = 1; }
        return;
      }
      const segs = p.split('/').filter(Boolean);
      const pai = '/' + segs.slice(0, -1).join('/');
      if (fsSomenteLeitura(sh, p)) { erro += `mkdir: cannot create directory '${n}': Read-only file system\n`; status = 1; return; }
      if (escritaNegada(sh, p) || !podeCriar(sh, p)) { erro += `mkdir: cannot create directory '${n}': Permission denied\n`; status = 1; return; }
      if (!sh.fs[pai] && !pais) {
        erro += `mkdir: cannot create directory '${n}': No such file or directory\n`;
        status = 1;
        return;
      }
      let acc = '';
      segs.forEach(s => { acc += '/' + s; if (!sh.fs[acc]) sh.fs[acc] = { dir: true }; });
    });
    return { erro, status };
  };

  /* ============================ 103.2: paste e sed ===================== */
  /* paste: junta arquivos LADO A LADO (coluna), ou com -s em série (uma linha por arquivo) */
  CMD.paste = (sh, a, stdin) => {
    let d = '\t', serie = false, i = 1;
    const arqs = [];
    while (i < a.length) {
      const x = a[i];
      if (x === '-d') { d = a[++i] ?? '\t'; i++; }
      else if (/^-d.+/.test(x)) { d = x.slice(2); i++; }
      else if (x === '-s') { serie = true; i++; }
      else if (/^-(sd|ds).*/.test(x)) { serie = true; d = x.slice(3) || a[++i] || '\t'; i++; }
      else if (x === '-') { arqs.push(x); i++; }
      else if (x.startsWith('-')) { i++; }
      else { arqs.push(x); i++; }
    }
    if (!arqs.length) arqs.push('-');
    for (const n of arqs) if (n !== '-' && !sh.fs[resolver(sh, n)])
      return { erro: `paste: ${n}: No such file or directory\n`, status: 1 };
    const cols = arqs.map(n => linhasDe(n === '-' ? (stdin || '') : sh.fs[resolver(sh, n)].conteudo));
    const delim = k => d === '' ? '' : d[k % d.length];
    const junta = partes => partes.reduce((acc, p, k) => k === 0 ? p : acc + delim(k - 1) + p, '');
    let l;
    if (serie) l = cols.map(c => junta(c));
    else {
      const n = Math.max(0, ...cols.map(c => c.length));
      l = [];
      for (let k = 0; k < n; k++) l.push(junta(cols.map(c => c[k] ?? '')));
    }
    return { saida: l.join('\n') + (l.length ? '\n' : '') };
  };

  /* sed: subconjunto do 103.2 — endereços N, $, /re/, N,M; comandos s p d q;
     opções -n, -e, -i, -E/-r. */
  CMD.sed = (sh, a, stdin) => {
    let quieto = false, noLugar = false, ere = false, i = 1;
    const scripts = [], arqs = [];
    while (i < a.length) {
      const x = a[i];
      if (x === '-n' || x === '--quiet') { quieto = true; i++; }
      else if (x === '-i' || /^-i\S/.test(x) && !x.startsWith('-i.')) { noLugar = true; i++; }
      else if (x.startsWith('-i.')) { noLugar = true; i++; }
      else if (x === '-e') { scripts.push(a[++i] || ''); i++; }
      else if (x === '-E' || x === '-r' || x === '--regexp-extended') { ere = true; i++; }
      else if (/^-[nEr]+$/.test(x)) { if (x.includes('n')) quieto = true; if (/[Er]/.test(x)) ere = true; i++; }
      else if (!scripts.length && !arqs.length && !x.startsWith('-')) { scripts.push(x); i++; }
      else { arqs.push(x); i++; }
    }
    if (!scripts.length) return { erro: 'Usage: sed [OPTION]... {script} [input-file]...\n', status: 1 };

    const reDe = s => new RegExp(regexParaJs(s, ere));
    const cmds = [];
    /* divide em comandos por ; ou quebra de linha — mas não dentro de /re/ nem de s/…/…/ */
    const dividir = src => {
      const out = []; let k = 0;
      const delimitado = sep => {           /* consome até o próximo sep não escapado */
        while (k < src.length && src[k] !== sep) k += src[k] === '\\' ? 2 : 1;
        k++;
      };
      while (k < src.length) {
        while (k < src.length && /[;\n\s]/.test(src[k])) k++;
        if (k >= src.length) break;
        const ini = k;
        for (let lado = 0; lado < 2; lado++) {
          if (src[k] === '/') { k++; delimitado('/'); }
          else while (k < src.length && /[\d$]/.test(src[k])) k++;
          if (lado === 0 && src[k] === ',') k++; else break;
        }
        while (k < src.length && src[k] === ' ') k++;
        if (src[k] === 's') { const sep = src[k + 1]; k += 2; delimitado(sep); delimitado(sep); }
        while (k < src.length && !/[;\n]/.test(src[k])) k++;
        out.push(src.slice(ini, k).trim());
      }
      return out;
    };
    try {
    for (const sc of dividir(scripts.join('\n'))) {
      const m = sc.match(/^(\d+|\$|\/(?:[^\/\\]|\\.)*\/)?(?:,(\d+|\$|\/(?:[^\/\\]|\\.)*\/))?\s*(.*)$/);
      const end = t => !t ? null : t === '$' ? { ult: true } : /^\d+$/.test(t) ? { n: +t } : { re: reDe(t.slice(1, -1)) };
      const c = { a1: end(m[1]), a2: end(m[2]), dentro: false };
      let corpo = m[3];
      if (corpo[0] === '!') { c.neg = true; corpo = corpo.slice(1).trim(); }
      if (corpo[0] === 's') {
        const sep = corpo[1];
        const partes = []; let atual = '', k = 2;
        for (; k < corpo.length && partes.length < 2; k++) {
          if (corpo[k] === '\\' && corpo[k + 1] === sep) { atual += sep; k++; }
          else if (corpo[k] === sep) { partes.push(atual); atual = ''; }
          else atual += corpo[k];
        }
        const flags = corpo.slice(k);
        if (partes.length < 2) return { erro: `sed: -e expression #1, char ${sc.length}: unterminated \`s' command\n`, status: 1 };
        c.op = 's';
        c.nth = +(flags.match(/\d+/) || [0])[0];
        c.re = new RegExp(reDe(partes[0]).source, (flags.includes('g') || c.nth ? 'g' : '') + (/[iI]/.test(flags) ? 'i' : ''));
        c.repl = partes[1].replace(/\$/g, '$$$$').replace(/\\(\d)/g, '$$$1').replace(/(^|[^\\])&/g, '$1$$&').replace(/\\&/g, '&');
        c.p = flags.includes('p');
      } else if (['p', 'd', 'q'].includes(corpo)) c.op = corpo;
      else return { erro: `sed: -e expression #1, char 1: unknown command: \`${corpo[0] || ''}'\n`, status: 1 };
      cmds.push(c);
    }
    } catch (e) { return { erro: `sed: -e expression #1, char ${scripts[0].length}: ${e.message}\n`, status: 1 }; }

    const casa = (e, l, n, ult) => e.ult ? ult : e.n != null ? n === e.n : e.re.test(l);
    const processar = txt => {
      const ls = linhasDe(txt);
      let out = '';
      for (let n = 1; n <= ls.length; n++) {
        let l = ls[n - 1], apagada = false, sair = false;
        const ult = n === ls.length;
        for (const c of cmds) {
          let sel;
          if (!c.a1) sel = true;
          else if (!c.a2) sel = casa(c.a1, l, n, ult);
          else if (c.dentro) { sel = true; if (casa(c.a2, l, n, ult) || (c.a2.n != null && n >= c.a2.n)) c.dentro = false; }
          else if (casa(c.a1, l, n, ult)) { sel = true; c.dentro = !(c.a2.n != null && n >= c.a2.n); }
          else sel = false;
          if (c.neg) sel = !sel;
          if (!sel) continue;
          if (c.op === 's') { let cont = 0; const nova = c.nth ? l.replace(c.re, (...m) => ++cont === c.nth ? m[0].replace(new RegExp(c.re.source, c.re.flags.replace('g', '')), c.repl) : m[0]) : l.replace(c.re, c.repl); if (nova !== l || c.re.test(l)) { l = nova; if (c.p) out += l + '\n'; } }
          else if (c.op === 'p') out += l + '\n';
          else if (c.op === 'd') { apagada = true; break; }
          else if (c.op === 'q') { sair = true; break; }
        }
        if (!apagada && !quieto) out += l + '\n';
        if (sair) break;
      }
      cmds.forEach(c => { c.dentro = false; });
      return out;
    };

    if (!arqs.length) {
      if (noLugar) return { erro: 'sed: no input files\n', status: 1 };
      return { saida: processar(stdin || '') };
    }
    let saida = '', erro = '', status = 0;
    for (const n of arqs) {
      const p = resolver(sh, n), f = sh.fs[p];
      if (!f) { erro += `sed: can't read ${n}: No such file or directory\n`; status = 2; continue; }
      const r = processar(f.conteudo);
      if (noLugar) sh.fs[p] = { ...f, conteudo: r }; else saida += r;
    }
    return { saida, erro, status };
  };

  /* ============================ 103.3: gerência de arquivos ============= */
  const ehDir = (sh, p) => !!(sh.fs[p] && sh.fs[p].dir);
  const nomeBase = p => p.replace(/\/+$/, '').split('/').pop();
  const filhos = (sh, p) => Object.keys(sh.fs).filter(q => q.startsWith(p + '/'));
  const paiExiste = (sh, p) => ehDir(sh, p.slice(0, p.lastIndexOf('/')) || '/');

  function copiarArvore(sh, de, para) {
    const lista = [de, ...filhos(sh, de)];
    const copias = lista.map(q => { const c = { ...sh.fs[q] }; delete c.ino; delete c.modo; delete c.dono; delete c.grupo; delete c.link; return [para + q.slice(de.length), c]; });
    copias.forEach(([q, f]) => { sh.fs[q] = f; });
  }

  /* cp e mv compartilham a lógica de destino: se o destino é diretório, o
     item vai PARA DENTRO dele; com várias origens o destino TEM de ser diretório. */
  function copiarOuMover(sh, a, mover) {
    const cmd = mover ? 'mv' : 'cp';
    const fl = a.slice(1).filter(x => /^-[^-]/.test(x)).join('');
    const rec = /[rRa]/.test(fl), semSobrescrever = /n/.test(fl), verboso = /v/.test(fl);
    const nomes = a.slice(1).filter(x => !/^-./.test(x));
    if (!nomes.length) return { erro: `${cmd}: missing file operand\n`, status: 1 };
    if (nomes.length < 2) return { erro: `${cmd}: missing destination file operand after '${nomes[0]}'\n`, status: 1 };
    const destNome = nomes.pop();
    const dest = resolver(sh, destNome);
    if (nomes.length > 1 && !ehDir(sh, dest))
      return { erro: `${cmd}: target '${destNome}' is not a directory\n`, status: 1 };
    let saida = '', erro = '', status = 0;
    for (const n of nomes) {
      const de = resolver(sh, n);
      const f = mover ? (lst(sh, de) || sh.fs[de]) : sh.fs[de];
      if (!f) { erro += `${cmd}: cannot stat '${n}': No such file or directory\n`; status = 1; continue; }
      if (f.dir && !mover && !rec) { erro += `cp: -r not specified; omitting directory '${n}'\n`; status = 1; continue; }
      const dentro = ehDir(sh, dest);
      const alvo = dentro ? (dest === '/' ? '' : dest) + '/' + nomeBase(de) : dest;
      const alvoNome = dentro ? destNome.replace(/\/$/, '') + '/' + nomeBase(de) : destNome;
      if (alvo === de) { erro += `${cmd}: '${n}' and '${alvoNome}' are the same file\n`; status = 1; continue; }
      if (alvo.startsWith(de + '/')) { erro += `${cmd}: cannot ${mover ? 'move' : 'copy'} a directory, '${n}', into itself, '${alvoNome}'\n`; status = 1; continue; }
      if (!paiExiste(sh, alvo)) {
        erro += mover ? `mv: cannot move '${n}' to '${alvoNome}': No such file or directory\n`
                      : `cp: cannot create regular file '${alvoNome}': No such file or directory\n`;
        status = 1; continue;
      }
      if (sh.fs[alvo] && semSobrescrever) continue;
      if (sh.fs[alvo] && sh.fs[alvo].dir && !f.dir) { erro += `${cmd}: cannot overwrite directory '${alvoNome}' with non-directory\n`; status = 1; continue; }
      if (f.dir && sh.fs[alvo] && !sh.fs[alvo].dir) { erro += `${cmd}: cannot overwrite non-directory '${alvoNome}' with directory '${n}'\n`; status = 1; continue; }
      if (mover) {
        /* mv dentro do mesmo sistema de arquivos só renomeia: o inode é o mesmo */
        const raw = sh.fs.__raw__, lista = [de, ...filhos(sh, de)], objs = lista.map(q => raw[q]);
        lista.forEach(q => delete raw[q]);
        lista.forEach((q, k) => { raw[alvo + q.slice(de.length)] = objs[k]; });
      } else copiarArvore(sh, de, alvo);
      if (verboso) saida += mover ? `renamed '${n}' -> '${alvoNome}'\n` : `'${n}' -> '${alvoNome}'\n`;
    }
    return { saida, erro, status };
  }
  CMD.cp = (sh, a) => copiarOuMover(sh, a, false);
  CMD.mv = (sh, a) => copiarOuMover(sh, a, true);

  CMD.rmdir = (sh, a) => {
    const pais = a.slice(1).some(x => /^-\w*p/.test(x));
    let erro = '', status = 0;
    a.slice(1).filter(x => !x.startsWith('-')).forEach(n => {
      const lista = [n];
      if (pais) { let s = n.replace(/\/+$/, ''); while (s.includes('/')) { s = s.slice(0, s.lastIndexOf('/')); if (s) lista.push(s); } }
      for (const m of lista) {
        const p = resolver(sh, m), f = sh.fs[p];
        if (!f) { erro += `rmdir: failed to remove '${m}': No such file or directory\n`; status = 1; return; }
        if (!f.dir) { erro += `rmdir: failed to remove '${m}': Not a directory\n`; status = 1; return; }
        if (filhos(sh, p).length) { erro += `rmdir: failed to remove '${m}': Directory not empty\n`; status = 1; return; }
        delete sh.fs[p];
      }
    });
    return { erro, status };
  };

  /* ---- formatos binários simulados ----
     Um arquivo comprimido/empacotado é TEXTO com a assinatura (magic number)
     real do formato na frente e o conteúdo codificado depois. Assim ele
     atravessa pipes e redirecionamentos (`tar cz . > x.tgz`, `gzip -c a > b`)
     e o `file` o reconhece pela assinatura, como o de verdade. */
  const MAGIC = { gz: '\x1f\x8b\x08\x00', bz2: 'BZh91AY&SY', xz: '\xfd7zXZ\x00', tar: 'ustar\x0000', cpio: '070701' };
  const b64 = s => btoa(unescape(encodeURIComponent(s)));
  const deB64 = s => decodeURIComponent(escape(atob(s)));
  const empacotar = (tipo, dados) => MAGIC[tipo] + '\x00\x00' + b64(dados) + '\n';
  const formatoDe = txt => Object.keys(MAGIC).find(k => (txt || '').startsWith(MAGIC[k] + '\x00\x00')) || null;
  const desempacotar = txt => {
    const tipo = formatoDe(txt);
    return tipo ? deB64(txt.slice(MAGIC[tipo].length + 2).replace(/\n$/, '')) : null;
  };
  const EXT = { gz: '.gz', bz2: '.bz2', xz: '.xz' };
  const NOME_CMP = { gz: 'gzip', bz2: 'bzip2', xz: 'xz' };

  function compressor(tipo, descomprimirPadrao, paraStdout) {
    return (sh, a, stdin) => {
      const prog = a[0];
      const fl = a.slice(1).filter(x => /^-[^-]/.test(x)).join('') +
                 (a.includes('--decompress') ? 'd' : '') + (a.includes('--keep') ? 'k' : '') + (a.includes('--stdout') ? 'c' : '');
      const desc = descomprimirPadrao || /d/.test(fl);
      const manter = /k/.test(fl), saidaPadrao = paraStdout || /c/.test(fl), listar = /l/.test(fl) && tipo === 'gz';
      const arqs = a.slice(1).filter(x => !x.startsWith('-'));
      const ext = EXT[tipo];
      const fazer = txt => {
        if (!desc) return { ok: empacotar(tipo, txt) };
        if (formatoDe(txt) !== tipo) return { falha: true };
        return { ok: desempacotar(txt) };
      };
      if (!arqs.length) {
        const r = fazer(stdin || '');
        if (r.falha) return { erro: `${prog}: stdin: not in ${NOME_CMP[tipo]} format\n`, status: 1 };
        return { saida: r.ok };
      }
      let saida = '', erro = '', status = 0;
      for (const n of arqs) {
        const p = resolver(sh, n), f = sh.fs[p];
        if (!f) { erro += `${prog}: ${n}: No such file or directory\n`; status = 1; continue; }
        if (f.dir) { erro += `${prog}: ${n} is a directory -- ignored\n`; status = 2; continue; }
        if (listar) {
          const d = desempacotar(f.conteudo) ?? '';
          saida += '         compressed        uncompressed  ratio uncompressed_name\n' +
                   `${String(f.conteudo.length).padStart(19)} ${String(d.length).padStart(19)} ${(d.length ? (100 * (1 - f.conteudo.length / d.length)).toFixed(1) : '0.0').padStart(5)}% ${n.replace(/\.gz$/, '')}\n`;
          continue;
        }
        if (desc && !saidaPadrao && !n.endsWith(ext) && !(tipo === 'gz' && n.endsWith('.tgz'))) {
          erro += `${prog}: ${n}: unknown suffix -- ignored\n`; status = 2; continue;
        }
        if (!desc && !saidaPadrao && n.endsWith(ext)) { erro += `${prog}: ${n} already has ${ext} suffix -- unchanged\n`; status = 2; continue; }
        const r = fazer(f.conteudo);
        if (r.falha) { erro += `${prog}: ${n}: not in ${NOME_CMP[tipo]} format\n`; status = 1; continue; }
        if (saidaPadrao) { saida += r.ok; continue; }
        const novo = desc ? (n.endsWith('.tgz') ? p.replace(/\.tgz$/, '.tar') : p.slice(0, -ext.length)) : p + ext;
        if (sh.fs[novo]) { erro += `${prog}: ${novo.split('/').pop()} already exists; not overwritten\n`; status = 2; continue; }
        sh.fs[novo] = { conteudo: r.ok, ...(f.exec ? { exec: true } : {}) };
        if (!manter) delete sh.fs[p];
      }
      return { saida, erro, status };
    };
  }
  CMD.gzip = compressor('gz', false, false);
  CMD.gunzip = compressor('gz', true, false);
  CMD.zcat = compressor('gz', true, true);
  CMD.bzip2 = compressor('bz2', false, false);
  CMD.bunzip2 = compressor('bz2', true, false);
  CMD.bzcat = compressor('bz2', true, true);
  CMD.xz = compressor('xz', false, false);
  CMD.unxz = compressor('xz', true, false);
  CMD.xzcat = compressor('xz', true, true);

  /* membros de um pacote: [{n: nome relativo, d?: dir, c?: conteúdo, x?: exec}] */
  function coletarMembros(sh, nome) {
    let mostrado = nome, aviso = '';
    if (nome.startsWith('/')) { mostrado = nome.replace(/^\/+/, ''); aviso = "tar: Removing leading `/' from member names\n"; }
    const p = resolver(sh, nome), f = sh.fs[p];
    if (!f) return { erro: `tar: ${nome}: Cannot stat: No such file or directory\n` };
    const base = mostrado.replace(/\/+$/, '');
    const membros = [f.dir ? { n: base + '/', d: 1 } : { n: base, c: f.conteudo, x: f.exec ? 1 : 0 }];
    if (f.dir) filhos(sh, p).sort().forEach(q => {
      const g = sh.fs[q], rel = base + q.slice(p.length);
      membros.push(g.dir ? { n: rel + '/', d: 1 } : { n: rel, c: g.conteudo, x: g.exec ? 1 : 0 });
    });
    return { membros, aviso };
  }
  function extrairMembros(sh, membros, destino) {
    const base = destino === '/' ? '' : destino;
    membros.forEach(m => {
      const p = resolver(sh, base + '/' + m.n.replace(/\/$/, ''));
      let acc = '';
      p.split('/').filter(Boolean).slice(0, -1).forEach(s => { acc += '/' + s; if (!sh.fs[acc]) sh.fs[acc] = { dir: true }; });
      sh.fs[p] = m.d ? (ehDir(sh, p) ? sh.fs[p] : { dir: true }) : { conteudo: m.c, ...(m.x ? { exec: true } : {}) };
    });
  }

  CMD.tar = (sh, a, stdin) => {
    let args = a.slice(1);
    /* forma antiga: primeiro argumento com as letras coladas e sem traço (tar czvf) */
    if (args[0] && !args[0].startsWith('-') && /^[ctxruvfzjJpC]+$/.test(args[0])) args = ['-' + args[0], ...args.slice(1)];
    let modo = null, comp = null, verb = false, arq = null, dir = null;
    const nomes = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '--create') modo = 'c';
      else if (x === '--extract' || x === '--get') modo = 'x';
      else if (x === '--list') modo = 't';
      else if (x === '--gzip') comp = 'gz';
      else if (x === '--bzip2') comp = 'bz2';
      else if (x === '--xz') comp = 'xz';
      else if (x === '--verbose') verb = true;
      else if (x.startsWith('--file=')) arq = x.slice(7);
      else if (x === '--file') arq = args[++i];
      else if (x.startsWith('--directory=')) dir = x.slice(12);
      else if (x === '-C' || x === '--directory') dir = args[++i];
      else if (/^-[A-Za-z]+$/.test(x)) {
        for (let k = 1; k < x.length; k++) {
          const l = x[k];
          if ('ctx'.includes(l)) modo = l;
          else if (l === 'r' || l === 'u') modo = 'c';
          else if (l === 'z') comp = 'gz';
          else if (l === 'j') comp = 'bz2';
          else if (l === 'J') comp = 'xz';
          else if (l === 'v') verb = true;
          else if (l === 'f') { arq = x.slice(k + 1) || args[++i]; break; }
          else if (l === 'C') { dir = x.slice(k + 1) || args[++i]; break; }
        }
      } else if (!x.startsWith('-')) nomes.push(x);
    }
    if (!modo) return { erro: "tar: You must specify one of the '-Acdtrux', '--delete' or '--test-label' options\nTry 'tar --help' or 'tar --usage' for more information.\n", status: 2 };

    if (modo === 'c') {
      if (!nomes.length) return { erro: 'tar: Cowardly refusing to create an empty archive\nTry \'tar --help\' or \'tar --usage\' for more information.\n', status: 2 };
      let membros = [], erro = '', saida = '', falhou = false;
      for (const n of nomes) {
        const r = coletarMembros(sh, n);
        if (r.erro) { erro += r.erro; falhou = true; continue; }
        if (r.aviso && !erro.includes(r.aviso)) erro += r.aviso;
        membros = membros.concat(r.membros);
      }
      /* com -f - o pacote vai para o stdout, então a lista do -v vai para o stderr */
      const lista = membros.map(m => m.n).join('\n') + '\n';
      if (verb) { if (arq && arq !== '-') saida += lista; else erro += lista; }
      let dados = empacotar('tar', JSON.stringify(membros));
      if (comp) dados = empacotar(comp, dados);
      if (arq && arq !== '-') {
        const p = resolver(sh, arq);
        if (!paiExiste(sh, p)) return { erro: `tar: ${arq}: Cannot open: No such file or directory\ntar: Error is not recoverable: exiting now\n`, status: 2 };
        sh.fs[p] = { conteudo: dados };
      } else saida = dados;
      if (falhou) erro += 'tar: Exiting with failure status due to previous errors\n';
      return { saida, erro, status: falhou ? 2 : 0 };
    }

    let bruto;
    if (arq && arq !== '-') {
      const f = sh.fs[resolver(sh, arq)];
      if (!f) return { erro: `tar: ${arq}: Cannot open: No such file or directory\ntar: Error is not recoverable: exiting now\n`, status: 2 };
      bruto = f.conteudo;
    } else bruto = stdin || '';
    /* o GNU tar detecta a compressão sozinho na leitura — z/j/J é opcional ao extrair */
    while (['gz', 'bz2', 'xz'].includes(formatoDe(bruto))) bruto = desempacotar(bruto);
    if (formatoDe(bruto) !== 'tar') return { erro: 'tar: This does not look like a tar archive\ntar: Exiting with failure status due to previous errors\n', status: 2 };
    let membros = JSON.parse(desempacotar(bruto));
    if (nomes.length) {
      const quer = nomes.map(n => n.replace(/\/$/, ''));
      membros = membros.filter(m => { const n = m.n.replace(/\/$/, ''); return quer.some(q => n === q || n.startsWith(q + '/')); });
    }
    if (modo === 't') return { saida: membros.map(m => m.n).join('\n') + (membros.length ? '\n' : '') };
    const destino = dir ? resolver(sh, dir) : sh.cwd;
    if (!ehDir(sh, destino)) return { erro: `tar: ${dir}: Cannot open: No such file or directory\ntar: Error is not recoverable: exiting now\n`, status: 2 };
    extrairMembros(sh, membros, destino);
    return { saida: verb ? membros.map(m => m.n).join('\n') + '\n' : '' };
  };

  /* cpio: -o lê a LISTA de nomes do stdin e escreve o pacote no stdout;
     -i / -t leem o pacote do stdin. */
  CMD.cpio = (sh, a, stdin) => {
    const fl = a.slice(1).filter(x => /^-[^-]/.test(x)).join('');
    const blocos = n => { const b = Math.max(1, Math.ceil(n / 512)); return `${b} block${b === 1 ? '' : 's'}\n`; };
    if (/o/.test(fl)) {
      const membros = [];
      let erro = '';
      linhasDe(stdin || '').filter(Boolean).forEach(n => {
        const p = resolver(sh, n), f = sh.fs[p];
        if (!f) { erro += `cpio: ${n}: Cannot stat: No such file or directory\n`; return; }
        if (n === '.') return;
        const nome = n.replace(/^\.\//, '');
        membros.push(f.dir ? { n: nome + '/', d: 1 } : { n: nome, c: f.conteudo, x: f.exec ? 1 : 0 });
      });
      const dados = empacotar('cpio', JSON.stringify(membros));
      return { saida: dados, erro: erro + blocos(dados.length) };
    }
    if (/[it]/.test(fl)) {
      if (formatoDe(stdin) !== 'cpio') return { erro: 'cpio: premature end of archive\n', status: 2 };
      const membros = JSON.parse(desempacotar(stdin));
      if (/t/.test(fl)) return { saida: membros.map(m => m.n.replace(/\/$/, '')).join('\n') + '\n', erro: blocos(stdin.length) };
      if (!/d/.test(fl)) {
        /* sem -d o cpio NÃO cria os diretórios que faltam */
        const falta = membros.find(m => {
          const pai = m.n.replace(/\/$/, '').split('/').slice(0, -1).join('/');
          return pai && !ehDir(sh, resolver(sh, pai)) && !membros.some(x => x.d && x.n === pai + '/');
        });
        if (falta) return { erro: `cpio: ${falta.n}: Cannot open: No such file or directory\n` + blocos(stdin.length), status: 2 };
      }
      extrairMembros(sh, membros, sh.cwd);
      return { erro: (/v/.test(fl) ? membros.map(m => m.n.replace(/\/$/, '')).join('\n') + '\n' : '') + blocos(stdin.length) };
    }
    return { erro: "cpio: You must specify one of -oipt options.\nTry 'cpio --help' or 'cpio --usage' for more information.\n", status: 2 };
  };

  /* dd: cópia em blocos. if=/dev/zero e if=/dev/urandom geram dados. */
  CMD.dd = (sh, a, stdin) => {
    const op = {};
    for (const x of a.slice(1)) {
      const m = x.match(/^(\w+)=(.*)$/);
      if (!m) return { erro: `dd: unrecognized operand '${x}'\n`, status: 1 };
      op[m[1]] = m[2];
    }
    const tam = s => {
      const m = String(s).match(/^(\d+)(?:([KMG])(B?))?$/i);
      if (!m) return NaN;
      const k = m[2] ? (m[3] ? 1000 : 1024) : 1;
      const e = m[2] ? { K: 1, M: 2, G: 3 }[m[2].toUpperCase()] : 0;
      return +m[1] * k ** e;
    };
    const bs = op.bs != null ? tam(op.bs) : 512;
    if (isNaN(bs) || bs <= 0) return { erro: `dd: invalid number: '${op.bs}'\n`, status: 1 };
    const count = op.count != null ? +op.count : null;
    let dados, bytes;
    if (op.if === '/dev/zero' || op.if === '/dev/urandom') {
      if (count == null) return { erro: 'dd: (simulador) use count= com /dev/zero ou /dev/urandom — o dd real copiaria até encher o disco\n', status: 1 };
      bytes = bs * count;
      dados = (op.if === '/dev/zero' ? '\x00ZERO:' : '\x00RAND:') + bytes + '\n';
    } else {
      if (op.if) {
        const f = sh.fs[resolver(sh, op.if)];
        if (!f) return { erro: `dd: failed to open '${op.if}': No such file or directory\n`, status: 1 };
        dados = f.conteudo;
      } else dados = stdin || '';
      if (count != null) dados = dados.slice(0, bs * count);
      bytes = dados.length;
    }
    const cheios = Math.floor(bytes / bs), parcial = bytes % bs ? 1 : 0;
    /* como o GNU: 2–3 algarismos significativos (10 MB, 852 MB/s, 3.6 kB/s) */
    const fmt = (n, u) => (n >= 10 ? Math.round(n) : n.toFixed(1)) + ' ' + u;
    const si = n => n >= 1e9 ? fmt(n / 1e9, 'GB') : n >= 1e6 ? fmt(n / 1e6, 'MB') : fmt(n / 1e3, 'kB');
    const iec = n => n >= 1024 ** 3 ? fmt(n / 1024 ** 3, 'GiB') : n >= 1024 ** 2 ? fmt(n / 1024 ** 2, 'MiB') : fmt(n / 1024, 'KiB');
    const extra = bytes >= 1000 ? ` (${si(bytes)}${bytes >= 1024 ? ', ' + iec(bytes) : ''})` : '';
    const rel = `${cheios}+${parcial} records in\n${cheios}+${parcial} records out\n` +
                `${bytes} byte${bytes === 1 ? '' : 's'}${extra} copied, 0.0123 s, ${si(Math.round(bytes / 0.0123))}/s\n`;
    if (op.of) {
      const p = resolver(sh, op.of);
      if (!paiExiste(sh, p)) return { erro: `dd: failed to open '${op.of}': No such file or directory\n`, status: 1 };
      if (!(sh.fs[p] && sh.fs[p].nulo)) sh.fs[p] = { conteudo: dados };
      return { erro: rel };
    }
    return { saida: dados, erro: rel };
  };

  /* file: identifica pelo CONTEÚDO (assinatura), não pela extensão */
  CMD.file = (sh, a) => {
    const nomes = a.slice(1).filter(x => !x.startsWith('-'));
    if (!nomes.length) return { erro: 'Usage: file [-bcdEhikLlNnprsSvzZ0] [--apple] [--extension] [--mime-encoding] [--mime-type] [-e <testname>] [-F <separator>] [-f <namefile>] [-m <magicfiles>] [-P <parameter=value>] [--exclude-quiet] <file> ...\n', status: 1 };
    const breve = a.includes('-b');
    const largura = Math.max(...nomes.map(n => n.length)) + 1;
    const l = nomes.map(n => {
      const p = resolver(sh, n), f = sh.fs[p];
      let d;
      if (!f) d = `cannot open \`${n}' (No such file or directory)`;
      else if (f.dir) d = 'directory';
      else if (f.nulo) d = p === '/dev/null' ? 'character special (1/3)' : p === '/dev/zero' ? 'character special (1/5)' : 'character special (1/9)';
      else {
        const c = f.conteudo || '', tipo = formatoDe(c);
        if (tipo === 'gz') d = 'gzip compressed data, from Unix';
        else if (tipo === 'bz2') d = 'bzip2 compressed data, block size = 900k';
        else if (tipo === 'xz') d = 'XZ compressed data, checksum CRC64';
        else if (tipo === 'tar') d = 'POSIX tar archive (GNU)';
        else if (tipo === 'cpio') d = 'ASCII cpio archive (SVR4 with no CRC)';
        else if (/^\x00(ZERO|RAND):/.test(c)) d = 'data';
        else if (c === '') d = 'empty';
        else {
          const cod = /^[\x09\x0a\x0d\x20-\x7e]*$/.test(c) ? 'ASCII text' : 'Unicode text, UTF-8 text';
          if (/^#!.*\bbash\b/.test(c)) d = `Bourne-Again shell script, ${cod} executable`;
          else if (/^#!.*\bsh\b/.test(c)) d = `POSIX shell script, ${cod} executable`;
          else if (c.startsWith('JPEG')) d = 'JPEG image data, JFIF standard 1.01';
          else if (c.startsWith('PNG')) d = 'PNG image data, 800 x 600, 8-bit/color RGB, non-interlaced';
          else d = cod;
        }
      }
      return breve ? d : (n + ':').padEnd(largura) + ' ' + d;
    });
    return { saida: l.join('\n') + '\n' };
  };

  /* sudo: aqui só repassa o comando — serve para treinar `| sudo tee` */
  CMD.sudo = (sh, a, stdin) => {
    if (a.length < 2) return { erro: 'usage: sudo comando\n', status: 1 };
    /* 104.5: sudo -u usuário comando */
    let como = null, ini = 1;
    if (a[1] === '-u') { como = a[2]; ini = 3; } else if (/^-u./.test(a[1])) { como = a[1].slice(2); ini = 2; }
    if (como !== null) {
      if (!USUARIOS[como]) return { erro: `sudo: unknown user ${como}\nsudo: error initializing audit plugin sudoers_audit\n`, status: 1 };
      if (a.length <= ini) return { erro: 'usage: sudo comando\n', status: 1 };
      if (como !== 'root') { const ant = sh._comoUser; sh._comoUser = como; try { return despachar(sh, a.slice(ini), stdin); } finally { sh._comoUser = ant; } }
      a = ['sudo', ...a.slice(ini)];
    }
    /* 102.3: env_reset — o sudo não repassa LD_LIBRARY_PATH (nem LD_PRELOAD) */
    const ldExp = ['LD_LIBRARY_PATH', 'LD_PRELOAD'].filter(n => sh.exportadas.has(n));
    ldExp.forEach(n => sh.exportadas.delete(n));
    sh._root = true;
    try { return despachar(sh, a.slice(1), stdin); } finally { sh._root = false; ldExp.forEach(n => sh.exportadas.add(n)); }
  };

  /* ---- diversos ---- */
  CMD.alias = (sh, a) => {
    if (a.length === 1) {
      return { saida: [...sh.alias.entries()].sort().map(([k, v]) => `alias ${k}='${v}'`).join('\n') + '\n' };
    }
    a.slice(1).forEach(arg => {
      const i = arg.indexOf('=');
      if (i === -1) {
        if (sh.alias.has(arg)) return;
      } else sh.alias.set(arg.slice(0, i), arg.slice(i + 1).replace(/^['"]|['"]$/g, ''));
    });
    return {};
  };
  CMD.unalias = (sh, a) => { a.slice(1).forEach(n => sh.alias.delete(n)); return {}; };
  CMD.true = () => ({ status: 0 });
  CMD.false = () => ({ status: 1 });
  CMD.basename = (sh, a) => ({ saida: (a[1] || '').replace(/\/$/, '').split('/').pop() + '\n' });
  CMD.date = (sh, a) => {
    const d = new Date();
    const f = (a[1] || '').startsWith('+') ? a[1].slice(1) : null;
    const p2 = n => String(n).padStart(2, '0');
    if (f) {
      return {
        saida: f.replace(/%F/g, `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`)
                .replace(/%Y/g, d.getFullYear()).replace(/%m/g, p2(d.getMonth() + 1))
                .replace(/%d/g, p2(d.getDate())).replace(/%H/g, p2(d.getHours()))
                .replace(/%M/g, p2(d.getMinutes())).replace(/%S/g, p2(d.getSeconds())) + '\n'
      };
    }
    return { saida: d.toString() + '\n' };
  };
  CMD.sleep = (sh, a) => {
    const args = a.slice(1);
    if (!args.length) return { erro: "sleep: missing operand\nTry 'sleep --help' for more information.\n", status: 1 };
    let ms = 0;
    for (const x of args) {
      if (x === 'infinity' || x === 'inf') { ms = Infinity; break; }
      const m = x.match(/^(\d*\.?\d+)([smhd]?)$/);
      if (!m) return { erro: `sleep: invalid time interval '${x}'\nTry 'sleep --help' for more information.\n`, status: 1 };
      ms += +m[1] * { '': 1, s: 1, m: 60, h: 3600, d: 86400 }[m[2]] * 1000;
    }
    sh._meta.dura = Math.max(sh._meta.dura || 0, ms);
    return {};
  };
  CMD.clear = () => ({ limpar: true });
  CMD.exit = () => ({ erro: 'Não dá para sair: este é o único shell que você tem aqui. :)\n', status: 0 });
  CMD.help = () => ({
    saida: 'Builtins simulados:\n  ' + BUILTINS.join('  ') +
           '\nExternos simulados:\n  ' + [...new Set(Object.values(BIN))].sort().join('  ') + '\n'
  });
  /* printf: %s %d %b %%, escapes \n \t \\; o formato se repete se sobrar argumento */
  CMD.printf = (sh, a) => {
    if (a.length < 2) return { erro: 'printf: usage: printf [-v var] format [arguments]\n', status: 2 };
    const esc = t => t.replace(/\\(n|t|\\)/g, (m, c) => c === 'n' ? '\n' : c === 't' ? '\t' : '\\');
    const fmt = a[1], args = a.slice(2);
    let saida = '', i = 0;
    do {
      saida += esc(fmt).replace(/%([sdb%])/g, (m, c) => c === '%' ? '%' : c === 'd' ? String(parseInt(args[i++] || '0', 10) || 0) : c === 'b' ? esc(args[i++] || '') : (args[i++] ?? ''));
    } while (i < args.length && /%[sdb]/.test(fmt));
    return { saida };
  };
  CMD.test = (sh, a) => ({ status: a.length > 1 ? 0 : 1 });
  CMD.eval = (sh, a) => { const r = executarLinha(sh, a.slice(1).join(' ')); return { saida: r.saida, erro: r.erro, status: sh.status }; };
  CMD.read = () => ({});
  CMD.let = () => ({});
  CMD.times = () => ({ saida: '0m0.012s 0m0.004s\n0m0.000s 0m0.000s\n' });

  /* ======================= 103.5: processos, jobs e sinais ============== */
  /* Cada processo: {pid, ppid, user, cmd, comm, tty, estado: R|S|T|X, lider,
     cpu, mem, vsz, rss, inicio, fim (ms no relógio do shell; null = eterno),
     restante (ms, quando parado), job, cmdJob, semHup, ignoraTerm, notif}.
     O relógio é real (Date.now) mais um desvio: um `sleep` dentro de uma
     linha composta "avança o tempo" em vez de travar o terminal. */
  const agora = sh => sh.relogio() + sh.desvio;
  const MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DIAS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const p2n = n => String(n).padStart(2, '0');
  const hhmm = ms => { const d = new Date(ms); return `${p2n(d.getHours())}:${p2n(d.getMinutes())}`; };
  const hhmmss = ms => { const d = new Date(ms); return `${hhmm(ms)}:${p2n(d.getSeconds())}`; };
  const dataLonga = ms => { const d = new Date(ms); return `${DIAS[d.getDay()]} ${MESES[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${hhmmss(ms)} ${d.getFullYear()}`; };

  function criarProcs(t0) {
    const boot = t0 - ((3 * 24 + 2) * 3600 + 14 * 60) * 1000;
    const P = (pid, ppid, user, cmd, extra = {}) => ({
      pid, ppid, user, cmd, comm: extra.comm || cmd.split(' ')[0].split('/').pop(),
      tty: '?', estado: 'S', lider: false, cpu: 0, mem: 0.1, vsz: 10000, rss: 4000,
      inicio: extra.minAtras != null ? t0 - extra.minAtras * 60000 : boot + (extra.atraso || 0) * 1000, fim: null, restante: null, job: null,
      cmdJob: null, semHup: false, ignoraTerm: false, notif: null, ...extra
    });
    const lista = [
      P(1, 0, 'root', '/sbin/init', { comm: 'systemd', lider: true, vsz: 167744, rss: 13056, mem: 0.1 }),
      P(48, 1, 'root', '/lib/systemd/systemd-journald', { lider: true, vsz: 48200, rss: 15360, mem: 0.1, atraso: 2 }),
      P(79, 1, 'root', '/lib/systemd/systemd-udevd', { lider: true, vsz: 22348, rss: 5888, atraso: 2 }),
      P(155, 1, 'root', '/usr/sbin/cron -f', { comm: 'cron', lider: true, vsz: 3808, rss: 2560, atraso: 4 }),
      P(160, 1, 'syslog', '/usr/sbin/rsyslogd -n -iNONE', { comm: 'rsyslogd', vsz: 222400, rss: 5248, atraso: 4 }),
      P(181, 1, 'root', 'sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups', { comm: 'sshd', lider: true, vsz: 15436, rss: 9216, atraso: 5 }),
      P(214, 1, 'root', '/usr/sbin/apache2 -k start', { comm: 'apache2', lider: true, vsz: 6680, rss: 4608, atraso: 6 }),
      P(216, 214, 'www-data', '/usr/sbin/apache2 -k start', { comm: 'apache2', vsz: 755100, rss: 4352, atraso: 6 }),
      P(217, 214, 'www-data', '/usr/sbin/apache2 -k start', { comm: 'apache2', vsz: 755100, rss: 4352, atraso: 6 }),
      P(402, 1, 'aluno', '/lib/systemd/systemd --user', { comm: 'systemd', lider: true, vsz: 17076, rss: 9984, atraso: 30 }),
      P(1001, 402, 'aluno', '-bash', { comm: 'bash', tty: 'pts/0', lider: true, vsz: 8728, rss: 5376, minAtras: 25 }),
      P(1212, 1001, 'aluno', 'python3 servidor.py --porta 8000', { comm: 'python3', tty: 'pts/0', vsz: 31528, rss: 19840, mem: 0.2, minAtras: 20 }),
      P(1290, 1001, 'aluno', '/bin/bash ./travado.sh', { comm: 'travado.sh', tty: 'pts/0', estado: 'R', cpu: 98.7, vsz: 7372, rss: 3456, ignoraTerm: true, minAtras: 12 })
    ];
    const m = new Map();
    lista.forEach(p => m.set(p.pid, p));
    return m;
  }

  const vivo = p => p && p.estado !== 'X';
  function atualizarProcs(sh) {
    const t = agora(sh);
    sh.procs.forEach(p => {
      if ((p.estado === 'R' || p.estado === 'S') && p.fim != null && p.fim <= t) finalizar(sh, p, 'Done');
    });
  }
  function finalizar(sh, p, motivo) {
    p.estado = 'X';
    if (sh.fg === p.pid) sh.fg = null;
    if (p.job != null) p.notif = motivo;
    else sh.procs.delete(p.pid);
  }

  /* ---- jobs ---- */
  const jobsVivos = sh => [...sh.procs.values()].filter(p => p.job != null).sort((x, y) => x.job - y.job);
  function marcaJob(sh, p) {
    const ord = sh.jobOrdem.filter(pid => sh.procs.has(pid) && sh.procs.get(pid).job != null);
    if (ord[ord.length - 1] === p.pid) return '+';
    if (ord[ord.length - 2] === p.pid) return '-';
    return ' ';
  }
  const ESTADO_JOB = p => p.estado === 'T' ? 'Stopped' : p.estado === 'X' ? (p.notif || 'Done') : 'Running';
  function linhaJob(sh, p, comPid) {
    const st = ESTADO_JOB(p);
    const txt = p.cmdJob + (st === 'Running' ? ' &' : '');
    return `[${p.job}]${marcaJob(sh, p)}  ${comPid ? p.pid + ' ' : ''}${st.padEnd(24)}${txt}`;
  }
  function novoJob(sh, p) {
    const usados = jobsVivos(sh).map(x => x.job);
    p.job = usados.length ? Math.max(...usados) + 1 : 1;
    sh.jobOrdem = sh.jobOrdem.filter(x => x !== p.pid).concat(p.pid);
  }
  function removerJob(sh, p) {
    p.job = null;
    sh.jobOrdem = sh.jobOrdem.filter(x => x !== p.pid);
    if (p.estado === 'X') sh.procs.delete(p.pid);
  }
  /* avisos que o bash imprime antes do próximo prompt */
  function notificacoes(sh) {
    atualizarProcs(sh);
    const l = [];
    jobsVivos(sh).filter(p => p.estado === 'X' || p.avisarParada).forEach(p => {
      l.push({ tipo: 'out', txt: linhaJob(sh, p) });
      p.avisarParada = false;
      if (p.estado === 'X') removerJob(sh, p);
    });
    return l;
  }
  function acharJob(sh, spec) {
    const js = jobsVivos(sh);
    if (!js.length) return null;
    const ord = sh.jobOrdem.map(pid => sh.procs.get(pid)).filter(p => p && p.job != null);
    if (spec == null || spec === '%' || spec === '%%' || spec === '%+') return ord[ord.length - 1] || null;
    if (spec === '%-') return ord[ord.length - 2] || null;
    const s = spec.replace(/^%/, '');
    if (/^\d+$/.test(s)) return js.find(p => p.job === +s) || null;
    if (s.startsWith('?')) return js.find(p => p.cmdJob.includes(s.slice(1))) || null;
    return js.find(p => p.cmdJob.startsWith(s)) || null;
  }

  /* ---- sinais ---- */
  const SINAIS = { HUP: 1, INT: 2, QUIT: 3, ILL: 4, TRAP: 5, ABRT: 6, BUS: 7, FPE: 8, KILL: 9, USR1: 10, SEGV: 11, USR2: 12,
    PIPE: 13, ALRM: 14, TERM: 15, STKFLT: 16, CHLD: 17, CONT: 18, STOP: 19, TSTP: 20, TTIN: 21, TTOU: 22, URG: 23,
    XCPU: 24, XFSZ: 25, VTALRM: 26, PROF: 27, WINCH: 28, IO: 29, PWR: 30, SYS: 31 };
  const NOME_SINAL = Object.fromEntries(Object.entries(SINAIS).map(([k, v]) => [v, k]));
  const MOTIVO = { HUP: 'Hangup', INT: 'Interrupt', QUIT: 'Quit                    (core dumped)', KILL: 'Killed', TERM: 'Terminated',
    USR1: 'User defined signal 1', USR2: 'User defined signal 2', ALRM: 'Alarm clock', PIPE: 'Broken pipe', SEGV: 'Segmentation fault', ABRT: 'Aborted' };
  function lerSinal(s) {
    if (s == null) return null;
    const x = String(s).toUpperCase().replace(/^SIG/, '');
    if (/^\d+$/.test(x)) return NOME_SINAL[+x] || (+x === 0 ? '0' : null);
    return SINAIS[x] ? x : null;
  }
  /* devolve '' se entregou, ou a mensagem de erro */
  function sinalizar(sh, p, sig, comoJob) {
    if (!vivo(p)) return 'No such process';
    if (p.user !== 'aluno' && !sh._root) return 'Operation not permitted';
    if (sig === '0') return '';
    if (p.pid === 1001) return 'simulador: sinalizar o próprio shell fecharia este terminal — ignorado';
    if (p.pid === 1 && (sig === 'KILL' || sig === 'TERM')) return '';        /* o init ignora */
    const t = agora(sh);
    if (sig === 'STOP' || sig === 'TSTP' || sig === 'TTIN' || sig === 'TTOU') {
      if (p.estado !== 'T') {
        p.restante = p.fim == null ? null : Math.max(0, p.fim - t);
        p.estadoAntes = p.estado;
        p.estado = 'T';
        if (p.job != null) { p.avisarParada = true; sh.jobOrdem = sh.jobOrdem.filter(x => x !== p.pid).concat(p.pid); }
        if (sh.fg === p.pid) sh.fg = null;
      }
      return '';
    }
    if (sig === 'CONT') { continuar(sh, p); return ''; }
    if (['CHLD', 'WINCH', 'URG'].includes(sig)) return '';
    if (sig === 'HUP' && p.semHup) return '';
    if (sig === 'TERM' && p.ignoraTerm) return '';
    /* o kill do bash manda SIGCONT junto a um job parado, senão ele só morreria ao continuar */
    if (p.estado === 'T' && !(comoJob || p.job != null)) { p.pendente = sig; return ''; }
    finalizar(sh, p, MOTIVO[sig] || `Signal ${SINAIS[sig]}`);
    /* matar o processo-pai de um serviço leva os filhos junto */
    sh.procs.forEach(f => { if (f.ppid === p.pid && vivo(f) && f.comm === p.comm) finalizar(sh, f, MOTIVO[sig] || 'Terminated'); });
    return '';
  }
  function continuar(sh, p) {
    if (p.estado !== 'T') return;
    p.estado = p.estadoAntes || 'S';
    p.fim = p.restante == null ? null : agora(sh) + p.restante;
    p.restante = null;
    if (p.pendente) { const s = p.pendente; p.pendente = null; sinalizar(sh, p, s, true); }
  }

  /* processo novo, criado por `cmd &` ou por um comando em primeiro plano demorado */
  function novoProc(sh, argv, cmdJob, meta) {
    const pid = sh.proxPid++;
    const argvReal = meta.argvReal || argv;
    const p = {
      pid, ppid: 1001, user: sh._root ? 'root' : 'aluno', cmd: argvReal.join(' '),
      comm: (argvReal[0] || '').split('/').pop(), tty: 'pts/0', estado: meta.cpu ? 'R' : 'S', lider: false,
      cpu: meta.cpu || 0, mem: 0.0, vsz: 5776, rss: 1920, inicio: agora(sh),
      fim: meta.dura === Infinity ? null : agora(sh) + (meta.dura || 0), restante: null, job: null,
      cmdJob, semHup: !!meta.semHup, ignoraTerm: false, notif: null, ni: meta.ni || 0
    };
    sh.procs.set(pid, p);
    return p;
  }

  /* reconstrói o texto de um comando a partir dos tokens (para `jobs`) */
  function textoDe(toks) {
    return toks.map(t => {
      if (t.tipo === 'palavra') return t.parts.map(p => p.q === 'simples' ? (/^[\w.\/-]+$/.test(p.t) && p.t.length === 1 ? '\\' + p.t : `'${p.t}'`) : p.q === 'duplas' ? `"${p.t}"` : p.t).join('');
      if (t.tipo === 'red') return t.op === 'dup' ? `${t.fd || ''}>&${t.alvo}` : (t.fd || '') + t.op;
      return t.op;
    }).join(' ').replace(/(^|\s)(\d?[<>]+|&>>?) /g, '$1$2 ');
  }

  /* ---- builtins de job ---- */
  CMD.jobs = (sh, a) => {
    atualizarProcs(sh);
    const fl = a.slice(1).filter(x => x.startsWith('-')).join('');
    let js = jobsVivos(sh);
    const specs = a.slice(1).filter(x => !x.startsWith('-'));
    if (specs.length) {
      const sel = [];
      for (const s of specs) { const p = acharJob(sh, s); if (!p) return { erro: `bash: jobs: ${s}: no such job\n`, status: 1 }; sel.push(p); }
      js = sel;
    }
    if (/r/.test(fl)) js = js.filter(p => p.estado !== 'T' && p.estado !== 'X');
    if (/s/.test(fl)) js = js.filter(p => p.estado === 'T');
    const saida = /p/.test(fl) ? js.map(p => p.pid).join('\n') : js.map(p => linhaJob(sh, p, /l/.test(fl))).join('\n');
    js.filter(p => p.estado === 'X').forEach(p => removerJob(sh, p));
    js.forEach(p => { p.avisarParada = false; });
    return { saida: saida ? saida + '\n' : '' };
  };

  CMD.fg = (sh, a) => {
    atualizarProcs(sh);
    const spec = a[1];
    const p = acharJob(sh, spec);
    if (!p || p.estado === 'X') return { erro: `bash: fg: ${spec || 'current'}: no such job\n`, status: 1 };
    continuar(sh, p);
    p.avisarParada = false;
    sh._meta.fgPid = p.pid;
    return { saida: p.cmdJob + '\n' };
  };

  CMD.bg = (sh, a) => {
    atualizarProcs(sh);
    const specs = a.length > 1 ? a.slice(1) : [undefined];
    let saida = '', erro = '', status = 0;
    for (const spec of specs) {
      const p = acharJob(sh, spec);
      if (!p || p.estado === 'X') { erro += `bash: bg: ${spec || 'current'}: no such job\n`; status = 1; continue; }
      if (p.estado !== 'T') { erro += `bash: bg: job ${p.job} already in background\n`; continue; }
      continuar(sh, p);
      p.avisarParada = false;
      saida += `[${p.job}]${marcaJob(sh, p)} ${p.cmdJob} &\n`;
    }
    return { saida, erro, status };
  };

  CMD.wait = (sh, a) => {
    atualizarProcs(sh);
    const alvos = a.length > 1
      ? a.slice(1).map(s => s.startsWith('%') ? acharJob(sh, s) : sh.procs.get(+s)).filter(Boolean)
      : jobsVivos(sh).filter(p => p.estado !== 'X' && p.estado !== 'T');
    if (alvos.some(p => p.estado !== 'X' && p.fim == null))
      return { erro: 'simulador: um dos processos não termina sozinho — o wait real esperaria para sempre. Use kill.\n', status: 1 };
    const fim = Math.max(agora(sh), ...alvos.filter(p => p.estado !== 'X').map(p => p.fim));
    sh.desvio += fim - agora(sh);
    atualizarProcs(sh);
    return {};
  };

  CMD.disown = (sh, a) => {
    atualizarProcs(sh);
    const h = a.includes('-h');
    const specs = a.slice(1).filter(x => !x.startsWith('-'));
    const alvos = a.includes('-a') ? jobsVivos(sh) : [acharJob(sh, specs[0])];
    if (!alvos[0]) return { erro: `bash: disown: ${specs[0] || 'current'}: no such job\n`, status: 1 };
    alvos.forEach(p => { p.semHup = true; if (!h) removerJob(sh, p); });
    return {};
  };

  CMD.kill = (sh, a) => {
    atualizarProcs(sh);
    let i = 1, sig = 'TERM';
    if (a[1] === '-l' || a[1] === '-L') {
      if (a[2]) {
        const s = /^\d+$/.test(a[2]) ? NOME_SINAL[+a[2] > 128 ? +a[2] - 128 : +a[2]] : SINAIS[lerSinal(a[2])];
        return s ? { saida: s + '\n' } : { erro: `bash: kill: ${a[2]}: invalid signal specification\n`, status: 1 };
      }
      const l = [];
      for (let n = 1; n <= 31; n += 5) l.push(Array.from({ length: Math.min(5, 32 - n) }, (_, k) => `${String(n + k).padStart(2)}) SIG${NOME_SINAL[n + k]}`).join('\t'));
      return { saida: l.join('\n') + '\n' };
    }
    if (a[1] === '-s' || a[1] === '-n') { sig = lerSinal(a[2]); i = 3; if (!sig) return { erro: `bash: kill: ${a[2]}: invalid signal specification\n`, status: 1 }; }
    else if (/^-./.test(a[1] || '') && a[1] !== '--') { sig = lerSinal(a[1].slice(1)); i = 2; if (!sig) return { erro: `bash: kill: ${a[1].slice(1)}: invalid signal specification\n`, status: 1 }; }
    if (a[i] === '--') i++;
    const alvos = a.slice(i);
    if (!alvos.length) return { erro: 'kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]\n', status: 2 };
    let erro = '', status = 0;
    for (const x of alvos) {
      let p, comoJob = false;
      if (x.startsWith('%')) { p = acharJob(sh, x); comoJob = true; if (!p) { erro += `bash: kill: ${x}: no such job\n`; status = 1; continue; } }
      else if (/^-?\d+$/.test(x)) p = sh.procs.get(+x);
      else { erro += `bash: kill: ${x}: arguments must be process or job IDs\n`; status = 1; continue; }
      const e = sinalizar(sh, p, sig, comoJob);
      if (e) { erro += e.startsWith('simulador') ? e + '\n' : `bash: kill: (${x}) - ${e}\n`; status = 1; }
    }
    return { erro, status };
  };

  /* pgrep / pkill / killall: procuram pelo NOME do processo (comm) */
  function selecionar(sh, a, prog) {
    let i = 1, sig = 'TERM', usuario = null, completo = false, exato = false, lista = false, tudo = false, contar = false, novo = false, velho = false;
    const resto = [];
    while (i < a.length) {
      const x = a[i];
      if (x === '-u' || x === '-U') { usuario = a[i + 1]; i += 2; }
      else if (x === '-f') { completo = true; i++; }
      else if (x === '-x' || x === '-e' && prog === 'killall') { exato = true; i++; }
      else if (x === '-l' && prog === 'pgrep') { lista = true; i++; }
      else if (x === '-a' && prog === 'pgrep') { tudo = true; i++; }
      else if (x === '-c') { contar = true; i++; }
      else if (x === '-n') { novo = true; i++; }
      else if (x === '-o') { velho = true; i++; }
      else if ((x === '-s' || x === '--signal') && prog !== 'pgrep') { sig = lerSinal(a[i + 1]); i += 2; }
      else if (/^--signal=/.test(x)) { sig = lerSinal(x.slice(9)); i++; }
      else if (/^-[A-Za-z0-9]+$/.test(x) && prog !== 'pgrep' && lerSinal(x.slice(1))) { sig = lerSinal(x.slice(1)); i++; }
      else if (x.startsWith('-')) i++;
      else { resto.push(x); i++; }
    }
    atualizarProcs(sh);
    let ps = [...sh.procs.values()].filter(vivo).filter(p => !usuario || p.user === usuario);
    let erroPadrao = null;
    if (resto.length) {
      if (prog === 'killall') ps = ps.filter(p => resto.includes(p.comm));
      else {
        let re;
        try { re = new RegExp(exato ? `^(?:${resto[0]})$` : resto[0]); } catch { erroPadrao = `${prog}: invalid regex\n`; }
        if (re) ps = ps.filter(p => re.test(completo ? p.cmd : p.comm));
      }
    } else if (!usuario) return { erro: prog === 'killall' ? 'Usage: killall [OPTION]... [--] NAME...\n' : `${prog}: no matching criteria specified\nTry \`${prog} --help' for more information.\n`, status: 2 };
    if (erroPadrao) return { erro: erroPadrao, status: 2 };
    ps.sort((x, y) => x.pid - y.pid);
    if (novo) ps = ps.slice(-1);
    if (velho) ps = ps.slice(0, 1);
    return { ps, sig, lista, tudo, contar, nomes: resto };
  }
  CMD.pgrep = (sh, a) => {
    const s = selecionar(sh, a, 'pgrep');
    if (!s.ps) return s;
    if (s.contar) return { saida: s.ps.length + '\n', status: s.ps.length ? 0 : 1 };
    const l = s.ps.map(p => s.tudo ? `${p.pid} ${p.cmd}` : s.lista ? `${p.pid} ${p.comm}` : String(p.pid));
    return { saida: l.join('\n') + (l.length ? '\n' : ''), status: l.length ? 0 : 1 };
  };
  CMD.pkill = (sh, a) => {
    const s = selecionar(sh, a, 'pkill');
    if (!s.ps) return s;
    if (!s.sig) return { erro: 'pkill: invalid signal\n', status: 2 };
    let erro = '', algum = false;
    s.ps.forEach(p => {
      const e = sinalizar(sh, p, s.sig, false);
      if (e === 'Operation not permitted') erro += `pkill: killing pid ${p.pid} failed: Operation not permitted\n`;
      else if (!e) algum = true;
    });
    if (s.contar) return { saida: s.ps.length + '\n', erro };
    return { erro, status: algum ? 0 : 1 };
  };
  CMD.killall = (sh, a) => {
    const s = selecionar(sh, a, 'killall');
    if (!s.ps) return s;
    if (!s.sig) return { erro: 'killall: unknown signal\n', status: 1 };
    let erro = '';
    s.nomes.forEach(n => { if (!s.ps.some(p => p.comm === n)) erro += `${n}: no process found\n`; });
    s.ps.forEach(p => {
      const e = sinalizar(sh, p, s.sig, false);
      if (e === 'Operation not permitted') erro += `${p.comm}(${p.pid}): Operation not permitted\n`;
    });
    return { erro, status: erro ? 1 : 0 };
  };

  /* ---- ps ---- */
  const tempoCpu = (sh, p) => p.cpu ? Math.floor((agora(sh) - p.inicio) / 1000 * p.cpu / 100) : (p.pid < 1000 ? 2 : 0);
  const statDe = (sh, p) => p.estado + (p.lider ? 's' : '') + (sh.fg === p.pid || p._self ? '+' : '');
  const inicioDe = (sh, p) => {
    const d = new Date(p.inicio), h = new Date(agora(sh));
    return d.toDateString() === h.toDateString() ? hhmm(p.inicio) : MESES[d.getMonth()] + p2n(d.getDate());
  };
  const memDe = p => p.mem;
  CMD.ps = (sh, a) => {
    atualizarProcs(sh);
    const args = a.slice(1);
    let todos = false, bsdU = false, full = false, longo = false, campos = null, usuario = null, pids = null, comm = null, ordem = null, temOpc = false;
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-e' || x === '-A') { todos = true; temOpc = true; }
      else if (x === '-ef' || x === '-fe') { todos = true; full = true; }
      else if (x === '-f') full = true;
      else if (x === '-l') longo = true;
      else if (x === '-el' || x === '-le') { todos = true; longo = true; }
      else if (x === '-u' || x === '-U' || x === 'U') { usuario = args[++i]; }
      else if (/^-u.+/.test(x)) usuario = x.slice(2);
      else if (x === '-p' || x === 'p' || x === '--pid') { pids = args[++i].split(',').map(Number); }
      else if (x === '-C') { comm = args[++i]; }
      else if (x === '-o' || x === 'o' || x === '--format') { campos = args[++i].split(','); }
      else if (/^--sort=/.test(x)) ordem = x.slice(7);
      else if (x === '--sort') ordem = args[++i];
      else if (/^[a-zA-Z]+$/.test(x)) {          /* estilo BSD, sem traço: aux, ax, u */
        if (/a/.test(x) && /x/.test(x)) todos = true;
        if (/u/.test(x)) bsdU = true;
        if (/x/.test(x) && !/a/.test(x)) usuario = usuario || 'aluno';
        if (/e/.test(x)) {}
      }
      else if (/^-\w+$/.test(x)) { if (/e|A/.test(x)) todos = true; if (/f/.test(x)) full = true; if (/l/.test(x)) longo = true; }
    }
    const self = { pid: sh.proxPid++, ppid: 1001, user: sh._root ? 'root' : 'aluno', cmd: a.join(' '), comm: 'ps', tty: 'pts/0', estado: 'R', lider: false, cpu: 0, mem: 0.0, vsz: 9056, rss: 3712, inicio: agora(sh), _self: true };
    let ps = [...sh.procs.values()].filter(vivo).concat(self);
    if (pids) ps = ps.filter(p => pids.includes(p.pid));
    else if (comm) ps = ps.filter(p => p.comm === comm);
    else if (usuario) ps = ps.filter(p => p.user === usuario);
    else if (!todos) ps = ps.filter(p => p.tty === 'pts/0' && p.user === self.user);
    ps.sort((x, y) => x.pid - y.pid);
    if (ordem) {
      const desc = ordem.startsWith('-'), k = ordem.replace(/^[-+]/, '');
      const val = p => k === '%cpu' || k === 'pcpu' ? p.cpu : k === '%mem' || k === 'pmem' ? memDe(p) : k === 'rss' ? p.rss : k === 'pid' ? p.pid : k === 'start_time' ? p.inicio : k === 'ni' || k === 'nice' ? (p.ni || 0) : 0;
      ps.sort((x, y) => desc ? val(y) - val(x) : val(x) - val(y));
    }
    const hms = s => `${p2n(Math.floor(s / 3600))}:${p2n(Math.floor(s / 60) % 60)}:${p2n(s % 60)}`;
    const ms = s => `${Math.floor(s / 60)}:${p2n(s % 60)}`;
    let l;
    if (campos) {
      const COL = {
        pid: ['PID', 7, 'r', p => p.pid], ppid: ['PPID', 7, 'r', p => p.ppid], user: ['USER', 8, 'l', p => p.user],
        uid: ['UID', 5, 'r', p => ({ root: 0, aluno: 1000, 'www-data': 33, syslog: 104 })[p.user]],
        ni: ['NI', 3, 'r', p => p.ni || 0], nice: ['NI', 3, 'r', p => p.ni || 0], pri: ['PRI', 3, 'r', p => 19 - (p.ni || 0)],
        stat: ['STAT', 4, 'l', p => statDe(sh, p)], s: ['S', 1, 'l', p => p.estado], state: ['S', 1, 'l', p => p.estado],
        '%cpu': ['%CPU', 4, 'r', p => p.cpu.toFixed(1)], pcpu: ['%CPU', 4, 'r', p => p.cpu.toFixed(1)],
        '%mem': ['%MEM', 4, 'r', p => memDe(p).toFixed(1)], pmem: ['%MEM', 4, 'r', p => memDe(p).toFixed(1)],
        rss: ['RSS', 5, 'r', p => p.rss], vsz: ['VSZ', 6, 'r', p => p.vsz], tty: ['TT', 8, 'l', p => p.tty],
        time: ['TIME', 8, 'r', p => hms(tempoCpu(sh, p))], etime: ['ELAPSED', 11, 'r', p => { const s = Math.floor((agora(sh) - p.inicio) / 1000); return (s >= 86400 ? Math.floor(s / 86400) + '-' : '') + hms(s % 86400).replace(/^00:/, ''); }],
        comm: ['COMMAND', 0, 'l', p => p.comm], cmd: ['CMD', 0, 'l', p => p.cmd], args: ['COMMAND', 0, 'l', p => p.cmd], command: ['COMMAND', 0, 'l', p => p.cmd]
      };
      const cs = campos.map(c => { const k = c.split('=')[0]; const d = COL[k.toLowerCase()]; return d ? [c.includes('=') ? c.split('=')[1] : d[0], ...d.slice(1)] : null; });
      if (cs.some(c => !c)) return { erro: `error: unknown user-defined format specifier "${campos[cs.findIndex(c => !c)]}"\n`, status: 1 };
      const fmt = (c, v, k) => (k === cs.length - 1 && c[1] === 0) ? String(v) : c[2] === 'r' ? String(v).padStart(c[1]) : String(v).padEnd(c[1]);
      l = [cs.map((c, k) => fmt(c, c[0], k)).join(' ').trimEnd(), ...ps.map(p => cs.map((c, k) => fmt(c, c[3](p), k)).join(' ').trimEnd())];
    } else if (longo) {
      /* ps -l: PRI = 80 + NI (escala do ps); no top a mesma coisa aparece como PR = 20 + NI */
      const uid = p => ({ root: 0, aluno: 1000, 'www-data': 33, syslog: 104 })[p.user] ?? 1000;
      l = [`F S   UID     PID    PPID  C PRI  NI ADDR SZ WCHAN  TTY          TIME CMD`,
        ...ps.map(p => `${p.user === 'root' ? 4 : 0} ${p.estado} ${String(uid(p)).padStart(5)} ${String(p.pid).padStart(7)} ${String(p.ppid).padStart(7)} ${String(Math.round(p.cpu)).padStart(2)} ${String(80 + (p.ni || 0)).padStart(3)} ${String(p.ni || 0).padStart(3)} - ${String(Math.round(p.vsz / 4)).padStart(5)} ${p.estado === 'R' ? '-     ' : 'do_wai'} ${p.tty.padEnd(8)} ${hms(tempoCpu(sh, p))} ${p.comm.slice(0, 15)}`)];
    } else if (bsdU) {
      l = [`${'USER'.padEnd(8)} ${'PID'.padStart(7)} %CPU %MEM ${'VSZ'.padStart(6)} ${'RSS'.padStart(5)} ${'TTY'.padEnd(8)} STAT START   TIME COMMAND`,
        ...ps.map(p => `${p.user.padEnd(8).slice(0, 8)} ${String(p.pid).padStart(7)} ${p.cpu.toFixed(1).padStart(4)} ${memDe(p).toFixed(1).padStart(4)} ${String(p.vsz).padStart(6)} ${String(p.rss).padStart(5)} ${p.tty.padEnd(8)} ${statDe(sh, p).padEnd(4)} ${inicioDe(sh, p).padEnd(5)} ${ms(tempoCpu(sh, p)).padStart(6)} ${p.cmd}`)];
    } else if (full) {
      l = [`${'UID'.padEnd(8)} ${'PID'.padStart(7)} ${'PPID'.padStart(7)}  C STIME TTY          TIME CMD`,
        ...ps.map(p => `${p.user.padEnd(8).slice(0, 8)} ${String(p.pid).padStart(7)} ${String(p.ppid).padStart(7)} ${String(Math.round(p.cpu)).padStart(2)} ${inicioDe(sh, p).padEnd(5)} ${p.tty.padEnd(8)} ${hms(tempoCpu(sh, p))} ${p.cmd}`)];
    } else {
      l = [`${'PID'.padStart(7)} TTY          TIME CMD`,
        ...ps.map(p => `${String(p.pid).padStart(7)} ${p.tty.padEnd(8)} ${hms(tempoCpu(sh, p))} ${p.comm}`)];
    }
    return { saida: l.join('\n') + '\n', status: ps.length ? 0 : 1 };
  };

  /* ---- free / uptime / top ---- */
  const MEM = { total: 8029420, livre: 5123456, compart: 2532, cache: 1371752, swap: 2097152 };
  const memUsada = sh => MEM.total - MEM.livre - MEM.cache + [...sh.procs.values()].filter(p => vivo(p) && p.pid >= 1700).length * 1900;
  const carga = sh => {
    const r = [...sh.procs.values()].filter(p => vivo(p) && p.estado === 'R').length;
    return [r + 0.08, r * 0.95 + 0.11, r * 0.9 + 0.09].map(x => x.toFixed(2));
  };
  const bootDe = sh => sh.t0 - ((3 * 24 + 2) * 3600 + 14 * 60) * 1000;
  function textoUptime(sh) {
    const s = Math.floor((agora(sh) - bootDe(sh)) / 1000);
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    const up = (d ? `${d} day${d > 1 ? 's' : ''}, ` : '') + `${String(h).padStart(2)}:${p2n(m)}`;
    return `${hhmmss(agora(sh))} up ${up},  1 user,  load average: ${carga(sh).join(', ')}`;
  }
  CMD.uptime = (sh, a) => {
    const s = Math.floor((agora(sh) - bootDe(sh)) / 1000);
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    if (a.includes('-p') || a.includes('--pretty'))
      return { saida: `up ${[d && `${d} day${d > 1 ? 's' : ''}`, h && `${h} hour${h > 1 ? 's' : ''}`, `${m} minute${m === 1 ? '' : 's'}`].filter(Boolean).join(', ')}\n` };
    if (a.includes('-s') || a.includes('--since')) {
      const b = new Date(bootDe(sh));
      return { saida: `${b.getFullYear()}-${p2n(b.getMonth() + 1)}-${p2n(b.getDate())} ${hhmmss(bootDe(sh))}\n` };
    }
    return { saida: ' ' + textoUptime(sh) + '\n' };
  };
  CMD.free = (sh, a) => {
    const fl = a.slice(1).join(' ');
    const usado = memUsada(sh), livre = MEM.total - usado - MEM.cache, disp = livre + MEM.cache - 263000;
    const swap = listaSwaps(sh).reduce((t, x) => t + x.kib, 0);
    const linhas = [['Mem:', MEM.total, usado, livre, MEM.compart, MEM.cache, disp], ['Swap:', swap, 0, swap]];
    if (/-t\b|--total/.test(fl)) linhas.push(['Total:', MEM.total + swap, usado, livre + swap]);
    let conv = n => String(n), larg = 12;
    if (/-h\b|--human/.test(fl)) {
      conv = n => { if (n === 0) return '0B'; const u = ['Ki', 'Mi', 'Gi']; let v = n, k = 0; while (v >= 1024 && k < 2) { v /= 1024; k++; } return (v < 10 && k > 0 ? v.toFixed(1) : Math.round(v)) + u[k]; };
    } else if (/-m\b|--mebi/.test(fl)) conv = n => String(Math.floor(n / 1024));
    else if (/-g\b|--gibi/.test(fl)) conv = n => String(Math.floor(n / 1048576));
    else if (/-b\b|--bytes/.test(fl)) { conv = n => String(n * 1024); larg = 15; }
    /* procps: rótulo em 8 colunas, cada número alinhado à direita em 12 */
    const l = [' '.repeat(8) + ['total', 'used', 'free', 'shared', 'buff/cache', 'available'].map(x => x.padStart(larg)).join(''),
      ...linhas.map(([r, ...v]) => r.padEnd(8) + v.map(x => conv(x).padStart(larg)).join(''))];
    return { saida: l.join('\n') + '\n' };
  };
  function telaTop(sh) {
    atualizarProcs(sh);
    const self = { pid: sh.proxPid++, user: 'aluno', comm: 'top', estado: 'R', cpu: 0.3, mem: 0.1, vsz: 11920, rss: 5504, inicio: agora(sh), ni: 0 };
    sh._ultimoTop = self.pid;
    const ps = [...sh.procs.values()].filter(vivo).concat(self).sort((x, y) => y.cpu - x.cpu || x.pid - y.pid);
    const n = e => ps.filter(p => p.estado === e).length;
    const us = Math.min(99.9, ps.filter(p => !(p.ni > 0)).reduce((s, p) => s + p.cpu, 0) / 8).toFixed(1);
    const niCpu = Math.min(99.9, ps.filter(p => p.ni > 0).reduce((s, p) => s + p.cpu, 0) / 8).toFixed(1);
    const mib = k => (k / 1024).toFixed(1).padStart(8);
    const usado = memUsada(sh), livre = MEM.total - usado - MEM.cache;
    const t = s => { const c = Math.floor(s * 100); return `${Math.floor(c / 6000)}:${p2n(Math.floor(c / 100) % 60)}.${p2n(c % 100)}`; };
    return [
      `top - ${textoUptime(sh)}`,
      `Tasks: ${String(ps.length + 85).padStart(3)} total, ${String(n('R')).padStart(3)} running, ${String(n('S') + 85).padStart(3)} sleeping, ${String(n('T')).padStart(3)} stopped,   0 zombie`,
      `%Cpu(s): ${us.padStart(4)} us,  0.8 sy, ${niCpu.padStart(4)} ni, ${Math.max(0, 99.0 - +us - +niCpu).toFixed(1).padStart(4)} id,  0.0 wa,  0.0 hi,  0.2 si,  0.0 st`,
      `MiB Mem : ${mib(MEM.total)} total, ${mib(livre)} free, ${mib(usado)} used, ${mib(MEM.cache)} buff/cache`,
      `MiB Swap: ${mib(MEM.swap)} total, ${mib(MEM.swap)} free, ${mib(0)} used. ${mib(livre + MEM.cache - 263000)} avail Mem`,
      '',
      `${'PID'.padStart(7)} ${'USER'.padEnd(9)}${'PR'.padStart(3)} ${'NI'.padStart(3)} ${'VIRT'.padStart(7)} ${'RES'.padStart(6)} ${'SHR'.padStart(6)} S  %CPU  %MEM     TIME+ COMMAND`,
      ...ps.slice(0, 15).map(p => `${String(p.pid).padStart(7)} ${p.user.padEnd(9).slice(0, 9)}${String(20 + (p.ni || 0)).padStart(3)} ${String(p.ni || 0).padStart(3)} ${String(p.vsz).padStart(7)} ${String(p.rss).padStart(6)} ${String(Math.round(p.rss * 0.6)).padStart(6)} ${p.estado} ${p.cpu.toFixed(1).padStart(5)} ${memDe(p).toFixed(1).padStart(5)} ${t(tempoCpu(sh, p)).padStart(9)} ${p.comm}`)
    ].join('\n') + '\n';
  }
  CMD.top = (sh, a) => {
    const lote = a.some(x => /^-\w*b/.test(x));
    const nI = a.indexOf('-n'), iters = nI !== -1 ? +a[nI + 1] : (a.find(x => /^-\w*n\d+$/.test(x)) || '').replace(/^-\w*n/, '') || null;
    let tela = telaTop(sh);
    if (lote) {
      const k = iters ? +iters : 1;
      for (let i = 1; i < k; i++) tela += '\n' + telaTop(sh);
      return { saida: tela };
    }
    /* interativo: mostra a tela e fica em primeiro plano até `q` ou Ctrl+C */
    sh._meta.dura = Infinity;
    sh._meta.argvReal = ['top'];
    sh._meta.teclaQ = true;
    return { saida: tela };
  };

  /* watch: mostra a primeira atualização e fica em primeiro plano até Ctrl+C */
  CMD.watch = (sh, a) => {
    let i = 1, n = '2.0';
    while (i < a.length && a[i].startsWith('-')) {
      if (a[i] === '-n' || a[i] === '--interval') { n = (+a[i + 1]).toFixed(1); i += 2; }
      else if (/^-n\d/.test(a[i])) { n = (+a[i].slice(2)).toFixed(1); i++; }
      else i++;
    }
    const cmd = a.slice(i).join(' ');
    if (!cmd) return { erro: 'Usage:\n watch [options] command\n', status: 1 };
    const r = executarLinha(sh, cmd);
    const cab = `Every ${n}s: ${cmd}`, dir = `wsl-lpic: ${dataLonga(agora(sh))}`;
    sh._meta.dura = Infinity;
    sh._meta.argvReal = a;
    return { saida: `${cab}${' '.repeat(Math.max(2, 78 - cab.length - dir.length))}${dir}\n\n${r.saida}${r.erro}` };
  };

  /* yes: ocupa CPU para sempre — o clássico processo para matar */
  CMD.yes = (sh, a) => {
    sh._meta.dura = Infinity;
    sh._meta.cpu = 99.3;
    const t = (a.slice(1).join(' ') || 'y') + '\n';
    return { saida: t.repeat(3) };
  };

  CMD.nohup = (sh, a, stdin) => {
    const resto = a.slice(1);
    if (!resto.length) return { erro: "nohup: missing operand\nTry 'nohup --help' for more information.\n", status: 125 };
    const r = despachar(sh, resto, stdin);
    sh._meta.semHup = true;
    sh._meta.argvReal = resto;
    if (sh._stdoutRedir) return { saida: r.saida, erro: 'nohup: ignoring input\n' + (r.erro || ''), status: r.status };
    const p = resolver(sh, 'nohup.out');
    const f = sh.fs[p];
    sh.fs[p] = { conteudo: (f && !f.dir ? f.conteudo : '') + (r.saida || '') + (r.erro || '') };
    return { erro: "nohup: ignoring input and appending output to 'nohup.out'\n", status: r.status };
  };

  /* ======================= 103.6: nice e renice ======================= */
  /* niceness vai de -20 (mais prioridade) a 19 (menos). O shell roda em 0.
     Usuário comum só pode AUMENTAR o niceness (ficar mais "gentil"); baixar exige root. */
  const limitaNi = n => Math.max(-20, Math.min(19, n));
  CMD.nice = (sh, a, stdin) => {
    let i = 1, adj = 10;
    const ruim = x => ({ erro: `nice: invalid adjustment '${x}'\nTry 'nice --help' for more information.\n`, status: 125 });
    while (i < a.length && a[i].startsWith('-') && a[i] !== '--') {
      const x = a[i];
      if (x === '-n' || x === '--adjustment') { if (!/^[-+]?\d+$/.test(a[i + 1] || '')) return ruim(a[i + 1] || ''); adj = +a[i + 1]; i += 2; }
      else if (/^--adjustment=/.test(x)) { const v = x.slice(13); if (!/^[-+]?\d+$/.test(v)) return ruim(v); adj = +v; i++; }
      else if (/^-n[-+]?\d+$/.test(x)) { adj = +x.slice(2); i++; }
      else if (/^-[-+]?\d+$/.test(x)) { adj = +x.slice(1); i++; }   /* forma antiga: nice -10 = +10, nice --10 = -10 */
      else return { erro: `nice: invalid option -- '${x.replace(/^-+/, '')[0]}'\nTry 'nice --help' for more information.\n`, status: 125 };
    }
    if (a[i] === '--') i++;
    const base = sh.ni || 0;
    const resto = a.slice(i);
    if (!resto.length) return { saida: base + '\n' };
    let novo = limitaNi(base + adj), aviso = '';
    if (novo < base && !sh._root) { aviso = 'nice: cannot set niceness: Permission denied\n'; novo = base; }
    const antes = sh.ni;
    sh.ni = novo;
    let r;
    try { r = despachar(sh, resto, stdin); } finally { sh.ni = antes; }
    if (r.status === 127) return { erro: aviso + `nice: '${resto[0]}': No such file or directory\n`, status: 127 };
    sh._meta.ni = novo;
    sh._meta.argvReal = sh._meta.argvReal || resto;
    return { saida: r.saida, erro: aviso + (r.erro || ''), status: r.status };
  };
  CMD.renice = (sh, a) => {
    let i = 1, prio = null, modo = 'p';
    const alvos = [];
    const uso = { erro: 'renice: bad priority value\nTry \'renice --help\' for more information.\n', status: 1 };
    while (i < a.length) {
      const x = a[i];
      if (x === '-n' || x === '--priority') { if (!/^[-+]?\d+$/.test(a[i + 1] || '')) return uso; prio = +a[i + 1]; i += 2; }
      else if (x === '-p' || x === '--pid') { modo = 'p'; i++; }
      else if (x === '-g' || x === '--pgrp') { modo = 'g'; i++; }
      else if (x === '-u' || x === '--user') { modo = 'u'; i++; }
      else if (prio === null && /^[-+]?\d+$/.test(x)) { prio = +x; i++; }
      else { alvos.push([modo, x]); i++; }
    }
    if (prio === null || !alvos.length) return { erro: 'renice: no process specification\nTry \'renice --help\' for more information.\n', status: 1 };
    prio = limitaNi(prio);
    atualizarProcs(sh);
    const ROT = { p: 'process ID', g: 'process group ID', u: 'user ID' };
    let saida = '', erro = '', status = 0;
    for (const [m, x] of alvos) {
      let ps;
      if (m === 'p') ps = [sh.procs.get(+x)].filter(vivo);
      else if (m === 'g') ps = [...sh.procs.values()].filter(p => vivo(p) && (p.pid === +x || p.ppid === +x && !p.lider));
      else ps = [...sh.procs.values()].filter(p => vivo(p) && p.user === x);
      const id = m === 'u' ? ({ root: 0, aluno: 1000, 'www-data': 33, syslog: 104 })[x] ?? x : x;
      if (!ps.length) { erro += `renice: failed to get priority for ${x} (${ROT[m]}): No such process\n`; status = 1; continue; }
      const velho = ps[0].ni || 0;
      if (ps.some(p => p.user !== (sh._root ? p.user : 'aluno'))) { erro += `renice: failed to set priority for ${id} (${ROT[m]}): Operation not permitted\n`; status = 1; continue; }
      if (!sh._root && ps.some(p => prio < (p.ni || 0))) { erro += `renice: failed to set priority for ${id} (${ROT[m]}): Permission denied\n`; status = 1; continue; }
      ps.forEach(p => { p.ni = prio; });
      if (m === 'p' && +x === 1001) sh.ni = prio;
      saida += `${id} (${ROT[m]}) old priority ${velho}, new priority ${prio}\n`;
    }
    return { saida, erro, status };
  };

  /* ======================= 103.8: editores vi/vim e nano ================= */
  /* `vi arq` não imprime nada: guarda o estado em sh.editor e o terminal
     (exercises.js) entra em modo tela cheia, mandando cada tecla para
     Shell.editorTecla e desenhando Shell.editorTela. Teclas: um caractere,
     ou 'Esc' 'Enter' 'Backspace' 'Delete' 'Tab' 'ArrowUp'… 'Home' 'End'
     'F2' 'F3' 'F6' 'F9' 'F10' e 'C-x' para Ctrl+x. Gravar mexe em sh.fs,
     então as tarefas são verificadas pelo conteúdo do arquivo. */
  const LIN_VI = 14, LIN_NANO = 11;
  const bytesDe = s => new TextEncoder().encode(s).length;
  const classeCh = ch => ch === undefined ? -1 : /\s/.test(ch) ? 0 : /\w/.test(ch) ? 1 : 2;
  /* sem modelo de permissões: fora de casa (/etc, /usr, /bin) só o root grava */
  const semPermissao = (sh, p, root) => !root && !!p && /^\/(etc|usr|bin)\//.test(p);

  function abrirEditor(sh, tipo, a) {
    let ro = tipo === 'view', linha = null, busca = null;
    const arqs = [];
    for (const x of a.slice(1)) {
      if (x === '-R') ro = true;
      else if (/^\+\d+$/.test(x)) linha = +x.slice(1);
      else if (x === '+') linha = Infinity;
      else if (/^\+\//.test(x)) busca = x.slice(2);
      else if (x.startsWith('-') && x !== '-') continue;
      else arqs.push(x);
    }
    const nome = arqs[0] || null;
    const caminho = nome ? resolver(sh, nome) : null;
    const f = caminho ? sh.fs[caminho] : null;
    if (f && f.dir) return { erro: `"${nome}" is a directory\n`, status: 1 };
    const texto = f && !f.nulo ? f.conteudo : '';
    const perm = semPermissao(sh, caminho, sh._root);
    const ed = {
      tipo: tipo === 'nano' ? 'nano' : 'vi', nome, caminho, novo: !f, ro: ro || (!!f && perm), root: !!sh._root,
      l: 0, c: 0, modo: 'normal', pend: '', cmd: '', msg: '', erro: false, topo: 0,
      reg: null, undo: [], redo: [], busca: null, nu: false, prompt: null, corte: [], cortando: false, ultBusca: ''
    };
    if (ed.tipo === 'nano') {
      /* o nano mostra uma linha vazia final (depois do último \n) */
      ed.buf = texto === '' ? [''] : texto.split('\n');
      if (texto !== '' && !texto.endsWith('\n')) ed.buf.push('');
      ed.salvo = ed.buf.join('\n');
      const n = texto === '' ? 0 : linhasDe(texto).length;
      ed.msg = !nome ? '' : !f ? '[ New File ]' : `[ Read ${n} line${n === 1 ? '' : 's'} ]`;
    } else {
      ed.buf = texto === '' ? [''] : linhasDe(texto);
      ed.salvo = ed.buf.join('\n');
      ed.msg = !nome ? '' : !f ? `"${nome}" [New]` : `"${nome}"${ed.ro ? ' [readonly]' : ''} ${linhasDe(texto).length}L, ${bytesDe(texto)}B`;
      if (linha != null) { ed.l = Math.min(ed.buf.length, linha) - 1; ed.c = primeiroNaoBranco(ed.buf[ed.l]); }
      if (busca) viBuscar(ed, busca, 1);
    }
    sh.editor = ed;
    return {};
  }
  CMD.vi = (sh, a) => abrirEditor(sh, 'vi', a);
  CMD.vim = (sh, a) => abrirEditor(sh, 'vi', a);
  CMD.view = (sh, a) => abrirEditor(sh, 'view', a);
  CMD.nano = (sh, a) => abrirEditor(sh, 'nano', a);

  const primeiroNaoBranco = s => { s = s || ''; const m = s.match(/^\s*/)[0].length; return m >= s.length ? Math.max(0, s.length - 1) : m; };
  const modificado = ed => ed.buf.join('\n') !== ed.salvo;
  function ajustar(ed) {
    ed.l = Math.max(0, Math.min(ed.buf.length - 1, ed.l));
    const max = ed.modo === 'insert' || ed.tipo === 'nano' ? ed.buf[ed.l].length : Math.max(0, ed.buf[ed.l].length - 1);
    ed.c = Math.max(0, Math.min(max, ed.c));
  }
  function guardar(ed) {
    ed.undo.push({ buf: ed.buf.slice(), l: ed.l, c: ed.c });
    ed.redo = [];
  }

  /* ---- gravação (comum aos dois editores) ---- */
  function gravar(sh, ed, nome, forca) {
    const alvo = nome ? resolver(sh, nome) : ed.caminho;
    const exib = nome || ed.nome;
    if (!alvo) return { erro: 'E32: No file name' };
    const mesmo = alvo === ed.caminho;
    if (!mesmo && sh.fs[alvo] && !forca && ed.tipo === 'vi') return { erro: 'E13: File exists (add ! to override)' };
    if (mesmo && ed.ro && !forca) return { erro: "E45: 'readonly' option is set (add ! to override)" };
    if (semPermissao(sh, alvo, ed.root)) return { erro: ed.tipo === 'vi' ? `"${exib}" E212: Can't open file for writing` : `[ Error writing ${exib}: Permission denied ]` };
    if (sh.fs[alvo] && sh.fs[alvo].dir) return { erro: `"${exib}" is a directory` };
    let conteudo, n;
    if (ed.tipo === 'nano') {
      conteudo = ed.buf.join('\n');
      if (conteudo !== '' && !conteudo.endsWith('\n')) { conteudo += '\n'; ed.buf.push(''); }
      n = linhasDe(conteudo).length;
    } else {
      conteudo = ed.buf.length === 1 && ed.buf[0] === '' ? '' : ed.buf.join('\n') + '\n';
      n = conteudo === '' ? 0 : ed.buf.length;
    }
    const novo = !sh.fs[alvo];
    sh.fs[alvo] = { ...(sh.fs[alvo] || {}), conteudo };
    if (!ed.caminho) { ed.caminho = alvo; ed.nome = exib; }
    if (alvo === ed.caminho) { ed.salvo = ed.buf.join('\n'); ed.novo = false; }
    return { msg: ed.tipo === 'nano' ? `[ Wrote ${n} line${n === 1 ? '' : 's'} ]` : `"${exib}" ${novo ? '[New] ' : ''}${n}L, ${bytesDe(conteudo)}B written` };
  }
  /* registra a saída (para o verificador `editor`): descartou = saiu com alterações não gravadas */
  const fecharEditor = sh => {
    const ed = sh.editor;
    (sh.editorLog = sh.editorLog || []).push({ caminho: ed.caminho, tipo: ed.tipo, descartou: modificado(ed) });
    sh.editor = null;
  };

  /* ---- vi: buscas (/ ? n N) ---- */
  function viBuscar(ed, pad, dir) {
    if (pad === '') {
      if (!ed.busca) { ed.msg = 'E35: No previous regular expression'; ed.erro = true; return; }
      pad = ed.busca.pad;
    }
    ed.busca = { pad, dir };
    let re;
    try { re = new RegExp(regexParaJs(pad, false), 'g'); } catch { ed.msg = `E486: Pattern not found: ${pad}`; ed.erro = true; return; }
    const n = ed.buf.length;
    const achar = (l, desde, ate) => {          /* primeira (dir 1) ou última (dir -1) ocorrência em [desde, ate) */
      const s = ed.buf[l]; let m, r = null; re.lastIndex = 0;
      while ((m = re.exec(s))) {
        if (m.index >= desde && m.index < ate) { r = m.index; if (dir > 0) break; }
        if (m[0] === '') re.lastIndex++;
      }
      return r;
    };
    for (let k = 0; k <= n; k++) {
      const l = ((ed.l + dir * k) % n + n) % n;
      const volta = dir > 0 ? ed.l + k >= n : ed.l - k < 0;
      let desde = 0, ate = Infinity;
      if (k === 0) { if (dir > 0) desde = ed.c + 1; else ate = ed.c; }
      if (k === n) { if (dir > 0) ate = ed.c + 1; else desde = ed.c; }
      const p = achar(l, desde, ate);
      if (p != null) {
        ed.l = l; ed.c = p;
        if (volta) { ed.msg = dir > 0 ? 'search hit BOTTOM, continuing at TOP' : 'search hit TOP, continuing at BOTTOM'; ed.erro = true; }
        else { ed.msg = (dir > 0 ? '/' : '?') + pad; ed.erro = false; }
        return;
      }
    }
    ed.msg = `E486: Pattern not found: ${pad}`; ed.erro = true;
  }

  /* ---- vi: movimentos de palavra ---- */
  function viW(ed) {
    let s = ed.buf[ed.l], c = ed.c;
    const cl = classeCh(s[c]);
    if (cl > 0) while (c < s.length && classeCh(s[c]) === cl) c++;
    while (c < s.length && classeCh(s[c]) === 0) c++;
    if (c >= s.length && ed.l < ed.buf.length - 1) {
      ed.l++; s = ed.buf[ed.l]; c = 0;
      while (c < s.length && classeCh(s[c]) === 0) c++;
      if (c >= s.length) c = 0;
    }
    ed.c = Math.min(c, Math.max(0, s.length - 1));
  }
  function viE(ed) {
    let s = ed.buf[ed.l], c = ed.c + 1;
    for (;;) {
      while (c < s.length && classeCh(s[c]) === 0) c++;
      if (c < s.length || ed.l >= ed.buf.length - 1) break;
      ed.l++; s = ed.buf[ed.l]; c = 0;
    }
    const cl = classeCh(s[c]);
    while (c + 1 < s.length && classeCh(s[c + 1]) === cl) c++;
    ed.c = Math.min(c, Math.max(0, s.length - 1));
  }
  function viB(ed) {
    let s = ed.buf[ed.l], c = ed.c - 1;
    for (;;) {
      while (c >= 0 && classeCh(s[c]) === 0) c--;
      if (c >= 0 || ed.l === 0) break;
      ed.l--; s = ed.buf[ed.l]; c = s.length - 1;
      if (s === '') { ed.c = 0; return; }
    }
    if (c < 0) { ed.c = 0; return; }
    const cl = classeCh(s[c]);
    while (c > 0 && classeCh(s[c - 1]) === cl) c--;
    ed.c = c;
  }

  /* ---- vi: modo normal. Devolve 'inc' enquanto o comando está incompleto ---- */
  function viNormal(sh, ed, s) {
    const m = s.match(/^([1-9]\d*)?(.*)$/s);
    const n = m[1] ? +m[1] : 1, temN = !!m[1], c = m[2];
    if (c === '') return 'inc';
    const L = () => ed.buf[ed.l];
    const vezes = f => { for (let k = 0; k < n; k++) f(); };
    const inserir = () => { ed.modo = 'insert'; ed.msg = ''; ed.erro = false; };
    switch (c) {
      case 'h': ed.c -= n; return ajustar(ed);
      case 'l': case ' ': ed.c += n; return ajustar(ed);
      case 'j': case '+': ed.l += n; ajustar(ed); if (c === '+') ed.c = primeiroNaoBranco(L()); return;
      case 'k': case '-': ed.l -= n; ajustar(ed); if (c === '-') ed.c = primeiroNaoBranco(L()); return;
      case '0': ed.c = 0; return;
      case '^': ed.c = primeiroNaoBranco(L()); return;
      case '$': ed.l = Math.min(ed.buf.length - 1, ed.l + n - 1); ed.c = Math.max(0, L().length - 1); return;
      case 'w': case 'W': return vezes(() => viW(ed));
      case 'e': case 'E': return vezes(() => viE(ed));
      case 'b': case 'B': return vezes(() => viB(ed));
      case 'G': ed.l = temN ? n - 1 : ed.buf.length - 1; ajustar(ed); ed.c = primeiroNaoBranco(L()); return;
      case 'g': case 'Z': case 'r': return 'inc';
      case 'gg': ed.l = temN ? n - 1 : 0; ajustar(ed); ed.c = primeiroNaoBranco(L()); return;
      case 'ZZ': return viEx(sh, ed, 'x');
      case 'ZQ': return viEx(sh, ed, 'q!');
      case 'n': case 'N': return vezes(() => {
        if (!ed.busca) { ed.msg = 'E35: No previous regular expression'; ed.erro = true; return; }
        const d = ed.busca.dir;
        viBuscar(ed, ed.busca.pad, c === 'n' ? d : -d);
        ed.busca.dir = d;
      });
      case 'x': case 'X': {
        if (L() === '' || c === 'X' && ed.c === 0) return;
        guardar(ed);
        const ini = c === 'x' ? ed.c : Math.max(0, ed.c - n), fim = c === 'x' ? Math.min(L().length, ed.c + n) : ed.c;
        ed.reg = { linha: false, txt: L().slice(ini, fim) };
        ed.buf[ed.l] = L().slice(0, ini) + L().slice(fim);
        ed.c = ini; return ajustar(ed);
      }
      case 'J': {
        if (ed.l >= ed.buf.length - 1) return;
        guardar(ed);
        for (let k = 1; k < Math.max(2, n) && ed.l < ed.buf.length - 1; k++) {
          const a = L().replace(/\s+$/, ''), b = ed.buf[ed.l + 1].replace(/^\s+/, '');
          ed.c = a.length;
          ed.buf.splice(ed.l, 2, a + (b && a ? ' ' : '') + b);
        }
        return ajustar(ed);
      }
      case '~': {
        if (L() === '') return;
        guardar(ed);
        const fim = Math.min(L().length, ed.c + n);
        const t = L().slice(ed.c, fim).replace(/./g, ch => ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase());
        ed.buf[ed.l] = L().slice(0, ed.c) + t + L().slice(fim);
        ed.c = fim; return ajustar(ed);
      }
      case 'i': guardar(ed); return inserir();
      case 'a': guardar(ed); ed.c = Math.min(L().length, ed.c + (L() ? 1 : 0)); return inserir();
      case 'I': guardar(ed); ed.c = L().trim() === '' ? L().length : primeiroNaoBranco(L()); return inserir();
      case 'A': guardar(ed); ed.c = L().length; return inserir();
      case 'o': guardar(ed); ed.buf.splice(ed.l + 1, 0, ''); ed.l++; ed.c = 0; return inserir();
      case 'O': guardar(ed); ed.buf.splice(ed.l, 0, ''); ed.c = 0; return inserir();
      case 's': guardar(ed); ed.reg = { linha: false, txt: L().slice(ed.c, ed.c + n) }; ed.buf[ed.l] = L().slice(0, ed.c) + L().slice(ed.c + n); return inserir();
      case 'S': return viNormal(sh, ed, (temN ? n : '') + 'cc');
      case 'D': return viNormal(sh, ed, 'd$');
      case 'C': return viNormal(sh, ed, 'c$');
      case 'Y': return viNormal(sh, ed, (temN ? n : '') + 'yy');
      case 'p': case 'P': {
        if (!ed.reg) { ed.msg = 'E353: Nothing in register "'; ed.erro = true; return; }
        guardar(ed);
        if (ed.reg.linha) {
          const novas = [];
          for (let k = 0; k < n; k++) novas.push(...ed.reg.txt);
          const pos = c === 'p' ? ed.l + 1 : ed.l;
          ed.buf.splice(pos, 0, ...novas);
          ed.l = pos; ed.c = primeiroNaoBranco(L());
          if (novas.length >= 3) { ed.msg = `${novas.length} more lines`; ed.erro = false; }
        } else {
          const t = ed.reg.txt.repeat(n);
          const pos = c === 'p' && L() !== '' ? ed.c + 1 : ed.c;
          ed.buf[ed.l] = L().slice(0, pos) + t + L().slice(pos);
          ed.c = pos + t.length - 1;
        }
        return ajustar(ed);
      }
      case 'u': return vezes(() => {
        if (!ed.undo.length) { ed.msg = 'Already at oldest change'; ed.erro = false; return; }
        ed.redo.push({ buf: ed.buf.slice(), l: ed.l, c: ed.c });
        const u = ed.undo.pop(); ed.buf = u.buf; ed.l = u.l; ed.c = u.c; ajustar(ed);
      });
      case 'C-r': return vezes(() => {
        if (!ed.redo.length) { ed.msg = 'Already at newest change'; ed.erro = false; return; }
        ed.undo.push({ buf: ed.buf.slice(), l: ed.l, c: ed.c });
        const u = ed.redo.pop(); ed.buf = u.buf; ed.l = u.l; ed.c = u.c; ajustar(ed);
      });
    }
    if (/^r.$/s.test(c)) {
      if (L() === '' || L().length - ed.c < n) return;
      guardar(ed);
      ed.buf[ed.l] = L().slice(0, ed.c) + c[1].repeat(n) + L().slice(ed.c + n);
      ed.c += n - 1; return;
    }
    /* operadores: d c y + movimento (dd, dw, d$, d0, dG, cw, cc, yy, yw…) */
    if (/^[dcy]/.test(c)) {
      const op = c[0], mm = c.slice(1).match(/^([1-9]\d*)?(.*)$/s);
      const comN = temN || !!mm[1];
      const n2 = n * (mm[1] ? +mm[1] : 1), mov = mm[2];
      if (mov === '' || mov === 'g') return 'inc';
      let linhas = null, ini = null, fim = null;
      if (mov === op) linhas = [ed.l, Math.min(ed.buf.length - 1, ed.l + n2 - 1)];
      else if (mov === 'j') linhas = [ed.l, Math.min(ed.buf.length - 1, ed.l + n2)];
      else if (mov === 'k') linhas = [Math.max(0, ed.l - n2), ed.l];
      else if (mov === 'G') { const alvo = comN ? Math.min(ed.buf.length - 1, n2 - 1) : ed.buf.length - 1; linhas = [Math.min(ed.l, alvo), Math.max(ed.l, alvo)]; }
      else if (mov === 'gg') linhas = [0, ed.l];
      else {
        const s0 = L();
        if (mov === '$') { ini = ed.c; fim = s0.length; }
        else if (mov === '0') { ini = 0; fim = ed.c; }
        else if (mov === '^') { const p = primeiroNaoBranco(s0); ini = Math.min(ed.c, p); fim = Math.max(ed.c, p); }
        else if (mov === 'l' || mov === ' ') { ini = ed.c; fim = Math.min(s0.length, ed.c + n2); }
        else if (mov === 'h') { ini = Math.max(0, ed.c - n2); fim = ed.c; }
        else if (/^[wWeE]$/.test(mov)) {
          let p = ed.c;
          /* cw sobre uma palavra age como ce (exceção histórica do vi) */
          const comoE = mov.toLowerCase() === 'e' || op === 'c' && classeCh(s0[ed.c]) > 0;
          for (let k = 0; k < n2; k++) {
            if (comoE) {
              if (k > 0 || mov.toLowerCase() === 'e') p++;
              while (p < s0.length && classeCh(s0[p]) === 0) p++;
              const cl = classeCh(s0[p]);
              while (p + 1 < s0.length && classeCh(s0[p + 1]) === cl) p++;
              if (k === n2 - 1) p++;
            } else {
              const cl = classeCh(s0[p]);
              if (cl > 0) while (p < s0.length && classeCh(s0[p]) === cl) p++;
              while (p < s0.length && classeCh(s0[p]) === 0) p++;
            }
          }
          ini = ed.c; fim = Math.min(s0.length, p);
        } else if (/^[bB]$/.test(mov)) {
          const l0 = ed.l, c0 = ed.c;
          for (let k = 0; k < n2; k++) viB(ed);
          if (ed.l !== l0) { ed.l = l0; ed.c = 0; }
          ini = ed.c; fim = c0; ed.c = c0;
        } else return;
      }
      if (linhas) {
        const [a, b] = linhas, qtd = b - a + 1;
        ed.reg = { linha: true, txt: ed.buf.slice(a, b + 1) };
        if (op === 'y') {
          if (qtd >= 3) { ed.msg = `${qtd} lines yanked`; ed.erro = false; }
          if (mov !== op) ed.l = a;
          return;
        }
        guardar(ed);
        if (op === 'd') {
          ed.buf.splice(a, qtd);
          if (!ed.buf.length) ed.buf = [''];
          ed.l = Math.min(a, ed.buf.length - 1); ed.c = primeiroNaoBranco(L());
          if (qtd >= 3) { ed.msg = `${qtd} fewer lines`; ed.erro = false; }
          return;
        }
        ed.buf.splice(a, qtd, ''); ed.l = a; ed.c = 0; return inserir();
      }
      if (ini == null || fim < ini) return;
      const s0 = L();
      ed.reg = { linha: false, txt: s0.slice(ini, fim) };
      if (op === 'y') { ed.c = ini; return; }
      guardar(ed);
      ed.buf[ed.l] = s0.slice(0, ini) + s0.slice(fim);
      ed.c = ini;
      if (op === 'c') return inserir();
      return ajustar(ed);
    }
    /* tecla sem efeito: o vim só faria um bipe */
  }

  /* ---- vi: linha de comando (:) ---- */
  function viEx(sh, ed, t) {
    t = t.trim().replace(/^:+/, '');
    ed.msg = ''; ed.erro = false;
    const err = msg => { ed.msg = msg; ed.erro = true; };
    if (t === '') return;
    if (/^\d+$/.test(t)) { ed.l = Math.max(0, +t - 1); ajustar(ed); ed.c = primeiroNaoBranco(ed.buf[ed.l]); return; }
    if (t === '$') { ed.l = ed.buf.length - 1; ed.c = primeiroNaoBranco(ed.buf[ed.l]); return; }
    let m = t.match(/^(%|\d+,\d+|\d+|\.,\$|1,\$)?s(\W)(.*)$/s);
    if (m) {
      const sep = m[2], partes = [], corpo = m[3];
      let atual = '', k = 0;
      for (; k < corpo.length && partes.length < 2; k++) {
        if (corpo[k] === '\\' && corpo[k + 1] === sep) { atual += sep; k++; }
        else if (corpo[k] === '\\') { atual += '\\' + (corpo[k + 1] ?? ''); k++; }
        else if (corpo[k] === sep) { partes.push(atual); atual = ''; }
        else atual += corpo[k];
      }
      while (partes.length < 2) { partes.push(atual); atual = ''; }
      const flags = corpo.slice(k);
      const pad = partes[0] || (ed.busca ? ed.busca.pad : '');
      let a = ed.l, b = ed.l;
      if (m[1] === '%' || m[1] === '1,$') { a = 0; b = ed.buf.length - 1; }
      else if (m[1] === '.,$') b = ed.buf.length - 1;
      else if (m[1] && m[1].includes(',')) [a, b] = m[1].split(',').map(x => +x - 1);
      else if (m[1]) a = b = +m[1] - 1;
      if (a > b) [a, b] = [b, a];
      if (b >= ed.buf.length || a < 0) return err('E16: Invalid range');
      let re;
      try { re = new RegExp(regexParaJs(pad, false), 'g' + (flags.includes('i') ? 'i' : '')); }
      catch { return err(`E486: Pattern not found: ${pad}`); }
      const global = flags.includes('g');
      const repl = partes[1].replace(/\$/g, '$$$$').replace(/\\(\d)/g, '$$$1').replace(/(^|[^\\])&/g, '$1$$&').replace(/\\&/g, '&');
      const um = new RegExp(re.source, re.flags.replace('g', ''));
      let subs = 0, linhas = 0, ult = -1;
      const antes = ed.buf.slice();
      for (let l = a; l <= b; l++) {
        let cont = 0;
        const nova = ed.buf[l].replace(re, (...x) => (global || cont === 0) ? (cont++, x[0].replace(um, repl)) : x[0]);
        if (cont) { subs += cont; linhas++; ult = l; ed.buf[l] = nova; }
      }
      if (!subs) return err(`E486: Pattern not found: ${pad}`);
      ed.undo.push({ buf: antes, l: ed.l, c: ed.c }); ed.redo = [];
      ed.l = ult; ed.c = primeiroNaoBranco(ed.buf[ult]);
      if (subs > 2) ed.msg = `${subs} substitutions on ${linhas} line${linhas > 1 ? 's' : ''}`;
      return;
    }
    if ((m = t.match(/^se(?:t)?\s+(.+)$/))) {
      for (const o of m[1].split(/\s+/)) {
        if (o === 'nu' || o === 'number') ed.nu = true;
        else if (o === 'nonu' || o === 'nonumber') ed.nu = false;
        else if (o === 'nu!' || o === 'number!' || o === 'invnumber') ed.nu = !ed.nu;
        else if (o === 'ro' || o === 'readonly') ed.ro = true;
        else if (o === 'noro' || o === 'noreadonly') ed.ro = false;
        else return err(`E518: Unknown option: ${o}`);
      }
      return;
    }
    m = t.match(/^(w|write|wq|x|xit|exi|exit|q|quit|qa|qall|wqa|xa|wa|e|edit|up|update)(!?)(?:\s+(.*))?$/);
    if (!m) return err(`E492: Not an editor command: ${t}`);
    const cmd = { write: 'w', wa: 'w', quit: 'q', qall: 'q', qa: 'q', xit: 'x', exi: 'x', exit: 'x', xa: 'x', wqa: 'wq', edit: 'e', update: 'up' }[m[1]] || m[1];
    const forca = m[2] === '!', arg = (m[3] || '').trim();
    const escrever = () => { const r = gravar(sh, ed, arg || null, forca); if (r.erro) { err(r.erro); return false; } ed.msg = r.msg; return true; };
    if (cmd === 'w') return void escrever();
    if (cmd === 'up') { if (modificado(ed)) escrever(); return; }
    if (cmd === 'q') {
      if (modificado(ed) && !forca) return err('E37: No write since last change (add ! to override)');
      return fecharEditor(sh);
    }
    if (cmd === 'wq') { if (escrever()) fecharEditor(sh); return; }
    if (cmd === 'x') { if ((!modificado(ed) && !arg) || escrever()) fecharEditor(sh); return; }
    if (cmd === 'e') {
      if (modificado(ed) && !forca) return err('E37: No write since last change (add ! to override)');
      guardar(ed);
      ed.buf = ed.salvo.split('\n'); ajustar(ed);
      const txt = ed.caminho && sh.fs[ed.caminho] ? sh.fs[ed.caminho].conteudo : '';
      ed.msg = ed.nome ? `"${ed.nome}" ${linhasDe(txt).length}L, ${bytesDe(txt)}B` : '';
    }
  }

  const SETAS_VI = { ArrowLeft: 'h', ArrowRight: 'l', ArrowUp: 'k', ArrowDown: 'j', Home: '0', End: '$' };
  function viTecla(sh, ed, k) {
    if (ed.modo === 'insert') {
      const L = ed.buf[ed.l];
      if (k === 'Esc' || k === 'C-c' || k === 'C-[') {
        ed.modo = 'normal'; ed.c--; ajustar(ed);
        if (k === 'C-c') { ed.msg = 'Type  :qa!  and press <Enter> to abandon all changes and exit Vim'; ed.erro = false; }
        return;
      }
      if (k === 'Enter') { ed.buf.splice(ed.l, 1, L.slice(0, ed.c), L.slice(ed.c)); ed.l++; ed.c = 0; return; }
      if (k === 'Backspace') {
        if (ed.c > 0) { ed.buf[ed.l] = L.slice(0, ed.c - 1) + L.slice(ed.c); ed.c--; }
        else if (ed.l > 0) { const ant = ed.buf[ed.l - 1]; ed.buf.splice(ed.l - 1, 2, ant + L); ed.l--; ed.c = ant.length; }
        return;
      }
      if (k === 'Delete') {
        if (ed.c < L.length) ed.buf[ed.l] = L.slice(0, ed.c) + L.slice(ed.c + 1);
        else if (ed.l < ed.buf.length - 1) ed.buf.splice(ed.l, 2, L + ed.buf[ed.l + 1]);
        return;
      }
      if (SETAS_VI[k]) {
        if (k === 'ArrowLeft') ed.c--; else if (k === 'ArrowRight') ed.c++;
        else if (k === 'ArrowUp') ed.l--; else if (k === 'ArrowDown') ed.l++;
        else if (k === 'Home') ed.c = 0; else ed.c = Infinity;
        return ajustar(ed);
      }
      const ch = k === 'Tab' ? '\t' : k.length === 1 ? k : null;
      if (ch) { ed.buf[ed.l] = L.slice(0, ed.c) + ch + L.slice(ed.c); ed.c++; }
      return;
    }
    if (ed.modo === 'cmdline') {
      if (k === 'Esc' || k === 'C-c') { ed.modo = 'normal'; ed.cmd = ''; return; }
      if (k === 'Backspace') { ed.cmd = ed.cmd.slice(0, -1); if (!ed.cmd) ed.modo = 'normal'; return; }
      if (k === 'Enter') {
        const t = ed.cmd; ed.modo = 'normal'; ed.cmd = '';
        if (t[0] === ':') viEx(sh, ed, t.slice(1));
        else viBuscar(ed, t.slice(1), t[0] === '/' ? 1 : -1);
        return;
      }
      if (k.length === 1) ed.cmd += k;
      return;
    }
    /* modo normal */
    if (k === 'Esc') { ed.pend = ''; return; }
    if (k === 'C-c') { ed.pend = ''; ed.msg = 'Type  :qa!  and press <Enter> to abandon all changes and exit Vim'; ed.erro = false; return; }
    if (!ed.pend && (k === ':' || k === '/' || k === '?')) { ed.modo = 'cmdline'; ed.cmd = k; return; }
    if (!ed.pend) {
      if (k === 'Enter') k = '+';
      else if (k === 'Backspace') k = 'h';
      else if (k === 'Delete') k = 'x';
    }
    if (SETAS_VI[k]) k = SETAS_VI[k];
    if (k.length !== 1 && k !== 'C-r') { ed.pend = ''; return; }
    ed.pend += k;
    if (viNormal(sh, ed, ed.pend) !== 'inc') ed.pend = '';
  }

  /* ---- nano ---- */
  function nanoTecla(sh, ed, k) {
    const L = () => ed.buf[ed.l];
    if (k !== 'C-k' && k !== 'F9') ed.cortando = false;
    if (ed.prompt) {
      const p = ed.prompt;
      if (p.tipo === 'sair') {
        if (/^[yYsS]$/.test(k)) { ed.prompt = { tipo: 'salvar', valor: ed.nome || '', sair: true }; return; }
        if (/^[nN]$/.test(k)) return fecharEditor(sh);
        if (k === 'C-c') { ed.prompt = null; ed.msg = '[ Cancelled ]'; }
        return;
      }
      if (k === 'C-c' || k === 'Esc') { ed.prompt = null; ed.msg = '[ Cancelled ]'; return; }
      if (k === 'Backspace') { p.valor = p.valor.slice(0, -1); return; }
      if (k === 'Enter') {
        ed.prompt = null;
        if (p.tipo === 'salvar') {
          if (!p.valor) { ed.msg = '[ Cancelled ]'; return; }
          const outro = p.valor !== ed.nome;
          const r = gravar(sh, ed, outro ? p.valor : null, true);
          if (r.erro) { ed.msg = r.erro; ed.erro = true; return; }
          if (outro) { ed.caminho = resolver(sh, p.valor); ed.nome = p.valor; ed.salvo = ed.buf.join('\n'); }
          ed.msg = r.msg; ed.erro = false;
          if (p.sair) fecharEditor(sh);
          return;
        }
        if (p.tipo === 'busca') {
          const pad = p.valor || ed.ultBusca;
          if (!pad) { ed.msg = '[ Cancelled ]'; return; }
          ed.ultBusca = pad;
          const n = ed.buf.length, l0 = ed.l, c0 = ed.c;
          for (let k2 = 0; k2 <= n; k2++) {
            const l = (l0 + k2) % n;
            const pos = ed.buf[l].toLowerCase().indexOf(pad.toLowerCase(), k2 === 0 ? c0 + 1 : 0);
            if (pos === -1 || k2 === n && pos > c0) continue;
            ed.l = l; ed.c = pos;
            ed.msg = l === l0 && pos === c0 ? '[ This is the only occurrence ]' : l0 + k2 >= n ? '[ Search Wrapped ]' : '';
            return;
          }
          ed.msg = `[ "${pad}" not found ]`;
          return;
        }
        if (p.tipo === 'linha') { const n = parseInt(p.valor, 10); if (n > 0) { ed.l = Math.min(n, ed.buf.length) - 1; ed.c = 0; } }
        return;
      }
      if (k.length === 1) p.valor += k;
      return;
    }
    ed.msg = ''; ed.erro = false;
    switch (k) {
      case 'ArrowLeft': if (ed.c > 0) ed.c--; else if (ed.l > 0) { ed.l--; ed.c = L().length; } return;
      case 'ArrowRight': if (ed.c < L().length) ed.c++; else if (ed.l < ed.buf.length - 1) { ed.l++; ed.c = 0; } return;
      case 'ArrowUp': ed.l--; return ajustar(ed);
      case 'ArrowDown': ed.l++; return ajustar(ed);
      case 'Home': case 'C-a': ed.c = 0; return;
      case 'End': case 'C-e': ed.c = L().length; return;
      case 'Enter': ed.buf.splice(ed.l, 1, L().slice(0, ed.c), L().slice(ed.c)); ed.l++; ed.c = 0; return;
      case 'Backspace': case 'C-h':
        if (ed.c > 0) { ed.buf[ed.l] = L().slice(0, ed.c - 1) + L().slice(ed.c); ed.c--; }
        else if (ed.l > 0) { const ant = ed.buf[ed.l - 1]; ed.buf.splice(ed.l - 1, 2, ant + L()); ed.l--; ed.c = ant.length; }
        return;
      case 'Delete': case 'C-d':
        if (ed.c < L().length) ed.buf[ed.l] = L().slice(0, ed.c) + L().slice(ed.c + 1);
        else if (ed.l < ed.buf.length - 1) ed.buf.splice(ed.l, 2, L() + ed.buf[ed.l + 1]);
        return;
      case 'C-o': case 'F3': ed.prompt = { tipo: 'salvar', valor: ed.nome || '' }; return;
      case 'C-s': {
        if (!ed.caminho) { ed.prompt = { tipo: 'salvar', valor: '' }; return; }
        const r = gravar(sh, ed, null, true); ed.msg = r.erro || r.msg; ed.erro = !!r.erro; return;
      }
      case 'C-x': case 'F2':
        if (modificado(ed)) { ed.prompt = { tipo: 'sair' }; return; }
        return fecharEditor(sh);
      case 'C-k': case 'F9': {
        if (ed.l === ed.buf.length - 1 && L() === '') return;
        if (!ed.cortando) ed.corte = [];
        ed.corte.push(L());
        ed.buf.splice(ed.l, 1);
        if (!ed.buf.length) ed.buf = [''];
        ajustar(ed); ed.c = 0; ed.cortando = true;
        return;
      }
      case 'C-u': case 'F10':
        if (!ed.corte.length) return;
        ed.buf.splice(ed.l, 0, ...ed.corte); ed.l += ed.corte.length; ed.c = 0;
        return;
      case 'C-w': case 'F6': ed.prompt = { tipo: 'busca', valor: '' }; return;
      case 'C-_': case 'C-/': ed.prompt = { tipo: 'linha', valor: '' }; return;
      case 'C-c': {
        const tot = Math.max(1, ed.buf.length - (ed.buf[ed.buf.length - 1] === '' ? 1 : 0));
        const pct = (a, b) => Math.round(a / b * 100);
        ed.msg = `[ line ${ed.l + 1}/${tot} (${pct(ed.l + 1, tot)}%), col ${ed.c + 1}/${L().length + 1} (${pct(ed.c + 1, L().length + 1)}%) ]`;
        return;
      }
      case 'Tab': k = '\t'; break;
    }
    if (k.length === 1) { ed.buf[ed.l] = L().slice(0, ed.c) + k + L().slice(ed.c); ed.c++; }
  }

  function editorTecla(sh, k) {
    const ed = sh.editor;
    if (!ed) return;
    if (ed.tipo === 'nano') nanoTecla(sh, ed, k); else viTecla(sh, ed, k);
  }

  /* desenho em 80 colunas: linhas de texto, linha de status e cursor */
  const expandirTab = s => { let o = ''; for (const ch of s) o += ch === '\t' ? ' '.repeat(8 - o.length % 8) : ch; return o; };
  function editorTela(sh) {
    const ed = sh.editor;
    if (!ed) return null;
    const W = 80;
    const rolar = rows => {
      if (ed.l < ed.topo) ed.topo = ed.l;
      if (ed.l >= ed.topo + rows) ed.topo = ed.l - rows + 1;
    };
    if (ed.tipo === 'nano') {
      const rows = LIN_NANO;
      rolar(rows);
      const nome = ed.nome || 'New Buffer';
      const dir = modificado(ed) ? 'Modified  ' : '';
      const esq = '  GNU nano 6.2';
      const meio = Math.max(esq.length + 1, Math.floor((W - nome.length) / 2));
      const titulo = (esq.padEnd(meio) + nome).padEnd(W - dir.length) + dir;
      const corpo = [''];
      for (let i = 0; i < rows; i++) { const s = ed.buf[ed.topo + i]; corpo.push(s == null ? '' : expandirTab(s).slice(0, W)); }
      let status = '';
      if (ed.prompt) {
        const P = { salvar: 'File Name to Write: ', busca: ed.ultBusca ? `Search [${ed.ultBusca}]: ` : 'Search: ', linha: 'Enter line number, column number: ', sair: 'Save modified buffer? ' };
        status = P[ed.prompt.tipo] + (ed.prompt.valor ?? '');
      } else if (ed.msg) status = ' '.repeat(Math.max(0, Math.floor((W - ed.msg.length) / 2))) + ed.msg;
      const atalhos = ed.prompt && ed.prompt.tipo === 'sair'
        ? [' Y Yes', ' N No           ^C Cancel']
        : ['^G Help       ^O Write Out   ^W Where Is    ^K Cut         ^T Execute     ^C Location',
           '^X Exit       ^R Read File   ^\\ Replace     ^U Paste       ^J Justify     ^/ Go To Line'];
      const cursor = ed.prompt ? { row: rows + 1, col: status.length } : { row: 1 + ed.l - ed.topo, col: expandirTab(ed.buf[ed.l].slice(0, ed.c)).length };
      return { tipo: 'nano', titulo, linhas: corpo, status, statusInverso: !!ed.prompt || !!ed.msg, erro: ed.erro, atalhos, cursor };
    }
    const rows = LIN_VI;
    rolar(rows);
    const linhas = [];
    for (let i = 0; i < rows; i++) {
      const idx = ed.topo + i;
      linhas.push(idx < ed.buf.length ? ((ed.nu ? String(idx + 1).padStart(3) + ' ' : '') + expandirTab(ed.buf[idx])).slice(0, W) : '~');
    }
    const L = ed.buf[ed.l];
    let colTela = expandirTab(L.slice(0, ed.c)).length;
    if (ed.modo !== 'insert' && L[ed.c] === '\t') colTela = expandirTab(L.slice(0, ed.c + 1)).length - 1;
    const posTexto = ed.buf.length <= rows ? 'All' : ed.topo === 0 ? 'Top' : ed.topo + rows >= ed.buf.length ? 'Bot' : Math.floor(ed.topo / (ed.buf.length - rows) * 100) + '%';
    const colR = L === '' ? '0-1' : String(ed.c + 1) + (colTela !== ed.c ? '-' + (colTela + 1) : '');
    const regua = `${ed.l + 1},${colR}`.padEnd(14) + posTexto;
    const esq = ed.modo === 'insert' ? '-- INSERT --' : ed.modo === 'cmdline' ? ed.cmd : ed.msg;
    const status = ed.modo === 'cmdline' || esq.length > W - 20 ? esq : esq.padEnd(W - 18) + regua;
    const cursor = ed.modo === 'cmdline' ? { row: rows, col: ed.cmd.length } : { row: ed.l - ed.topo, col: (ed.nu ? 4 : 0) + colTela };
    return { tipo: 'vi', linhas, status, esq: ed.modo === 'cmdline' ? '' : esq, erro: ed.erro && ed.modo === 'normal', negrito: ed.modo === 'insert', cursor, pend: ed.pend, modo: ed.modo };
  }

  /* ---- screen e tmux (sessões que sobrevivem ao fim do terminal) ---- */
  function novaSessao(sh, tipo, nome, cmd) {
    const pid = sh.proxPid++;
    const s = { tipo, nome, pid, criada: agora(sh) };
    sh.sessoes.push(s);
    sh.procs.set(pid, { pid, ppid: 1, user: 'aluno', cmd: tipo === 'screen' ? `SCREEN -S ${nome}` : `tmux new-session -s ${nome}`, comm: tipo === 'screen' ? 'screen' : 'tmux: server', tty: '?', estado: 'S', lider: true, cpu: 0, mem: 0.0, vsz: 8104, rss: 3200, inicio: agora(sh), fim: null, job: null, semHup: true, sessao: s });
    const filho = sh.proxPid++;
    const argv = cmd && cmd.length ? cmd : ['-bash'];
    sh.procs.set(filho, { pid: filho, ppid: pid, user: 'aluno', cmd: argv.join(' '), comm: argv[0].replace(/^-/, '').split('/').pop(), tty: 'pts/1', estado: 'S', lider: true, cpu: 0, mem: 0.0, vsz: 8728, rss: 5200, inicio: agora(sh), fim: null, job: null, semHup: true, sessao: s });
    return s;
  }
  function fecharSessao(sh, s) {
    sh.sessoes = sh.sessoes.filter(x => x !== s);
    sh.procs.forEach(p => { if (p.sessao === s) sh.procs.delete(p.pid); });
  }
  CMD.screen = (sh, a) => {
    const args = a.slice(1);
    let nome = null, destacado = false, listar = false, retomar = null, querRetomar = false, comando = null, quit = false, i = 0;
    while (i < args.length) {
      const x = args[i];
      if (x === '-ls' || x === '-list') { listar = true; i++; }
      else if (x === '-r' || x === '-x' || x === '-R') { querRetomar = true; if (args[i + 1] && !args[i + 1].startsWith('-')) retomar = args[++i]; i++; }
      else if (x === '-X') { if (args.includes('quit')) quit = true; const k = args.indexOf('-S'); if (k !== -1) nome = args[k + 1]; i = args.length; }
      else if (/^-[A-Za-z]+$/.test(x)) {
        if (x.includes('d') && x.includes('m')) destacado = true;
        if (x.includes('S')) nome = args[++i];
        i++;
      } else { comando = args.slice(i); break; }
    }
    const telas = sh.sessoes.filter(s => s.tipo === 'screen');
    const nomeCompleto = s => `${s.pid}.${s.nome}`;
    const achar = n => telas.find(s => s.nome === n || nomeCompleto(s) === n || String(s.pid) === n);
    if (listar) {
      if (!telas.length) return { saida: 'No Sockets found in /run/screen/S-aluno.\n\n', status: 1 };
      return { saida: `There ${telas.length > 1 ? 'are screens' : 'is a screen'} on:\n` + telas.map(s => `\t${nomeCompleto(s)}\t(Detached)`).join('\n') +
        `\n${telas.length} Socket${telas.length > 1 ? 's' : ''} in /run/screen/S-aluno.\n\n`, status: 1 };
    }
    if (quit) {
      const s = achar(nome);
      if (!s) return { saida: 'No screen session found.\n', status: 1 };
      fecharSessao(sh, s);
      return {};
    }
    if (querRetomar) {
      const s = retomar ? achar(retomar) : (telas.length === 1 ? telas[0] : null);
      if (!s) return { saida: telas.length > 1 && !retomar ? 'There are several suitable screens on:\n' + telas.map(x => `\t${nomeCompleto(x)}\t(Detached)`).join('\n') + '\nType "screen [-d] -r [pid.]tty.host" to resume one of them.\n' : `There is no screen to be resumed${retomar ? ' matching ' + retomar : ''}.\n`, status: 1 };
      return { saida: `[simulador: sessão ${nomeCompleto(s)} reanexada; Ctrl+A d a desanexa de novo]\n[detached from ${nomeCompleto(s)}]\n` };
    }
    const s = novaSessao(sh, 'screen', nome || `pts-${telas.length + 1}.wsl-lpic`, comando);
    if (destacado) return {};
    return { saida: `[simulador: sessão aberta; dentro dela você pressionaria Ctrl+A d para desanexar]\n[detached from ${nomeCompleto(s)}]\n` };
  };
  CMD.tmux = (sh, a) => {
    const args = a.slice(1);
    const sub = args[0] || 'new-session';
    const valor = f => { const i = args.indexOf(f); return i !== -1 ? args[i + 1] : null; };
    const sess = sh.sessoes.filter(s => s.tipo === 'tmux');
    const achar = n => sess.find(s => s.nome === n);
    const semServidor = { erro: 'no server running on /tmp/tmux-1000/default\n', status: 1 };
    if (['ls', 'list-sessions'].includes(sub)) {
      if (!sess.length) return semServidor;
      return { saida: sess.map(s => `${s.nome}: 1 windows (created ${dataLonga(s.criada)})`).join('\n') + '\n' };
    }
    if (['new', 'new-session'].includes(sub)) {
      const nome = valor('-s') || String(sess.length);
      if (achar(nome)) return { erro: `duplicate session: ${nome}\n`, status: 1 };
      const resto = args.slice(1).filter((x, k, arr) => !x.startsWith('-') && !['-s', '-n', '-c'].includes(arr[k - 1]));
      novaSessao(sh, 'tmux', nome, resto.length ? resto.join(' ').split(' ') : null);
      if (args.includes('-d')) return {};
      return { saida: `[simulador: sessão aberta; dentro dela você pressionaria Ctrl+B d para desanexar]\n[detached (from session ${nome})]\n` };
    }
    if (['attach', 'a', 'at', 'attach-session'].includes(sub)) {
      if (!sess.length) return semServidor;
      const n = valor('-t');
      const s = n ? achar(n) : sess[sess.length - 1];
      if (!s) return { erro: `can't find session: ${n}\n`, status: 1 };
      return { saida: `[simulador: reanexado à sessão ${s.nome}; Ctrl+B d desanexa]\n[detached (from session ${s.nome})]\n` };
    }
    if (sub === 'kill-session') {
      if (!sess.length) return semServidor;
      const s = achar(valor('-t'));
      if (!s) return { erro: `can't find session: ${valor('-t')}\n`, status: 1 };
      fecharSessao(sh, s);
      return {};
    }
    if (sub === 'kill-server') { if (!sess.length) return semServidor; sess.forEach(s => fecharSessao(sh, s)); return {}; }
    return { erro: `unknown command: ${sub}\n`, status: 1 };
  };

  /* teclas especiais vindas do terminal enquanto um processo ocupa o primeiro plano */
  function teclado(sh, tecla) {
    atualizarProcs(sh);
    const p = sh.fg != null ? sh.procs.get(sh.fg) : null;
    const linhas = [];
    if (!p || !vivo(p)) {
      sh.fg = null;
      if (tecla === 'C') { linhas.push({ tipo: 'out', txt: '^C' }); sh.status = 130; }
      return { linhas, liberado: true };
    }
    if (tecla === 'C' || (tecla === 'q' && p.teclaQ)) {
      if (tecla === 'C') linhas.push({ tipo: 'out', txt: '^C' });
      p.notif = null;
      p.estado = 'X';
      if (p.job != null) removerJob(sh, p); else sh.procs.delete(p.pid);
      sh.fg = null;
      sh.status = tecla === 'C' ? 130 : 0;
    } else if (tecla === 'Z') {
      linhas.push({ tipo: 'out', txt: '^Z' });
      if (p.job == null) novoJob(sh, p);
      sinalizar(sh, p, 'TSTP', true);
      p.avisarParada = false;
      linhas.push({ tipo: 'out', txt: linhaJob(sh, p) });
      sh.status = 148;
    } else return { linhas, liberado: false };
    return { linhas: linhas.concat(notificacoes(sh)), liberado: true };
  }
  /* chamado periodicamente: o processo em primeiro plano terminou? */
  function tique(sh) {
    if (sh.fg == null) return { liberado: true, linhas: [] };
    atualizarProcs(sh);
    if (sh.fg != null) return { liberado: false, linhas: [] };
    sh.status = 0;
    return { liberado: true, linhas: notificacoes(sh) };
  }
  const emPrimeiroPlano = sh => sh.fg != null;

  /* ============================================= expansão de histórico === */
  function expandirHistorico(sh, linha) {
    if (!linha.includes('!')) return { linha, mudou: false };

    let out = '', i = 0, mudou = false;
    let dentroSimples = false;
    while (i < linha.length) {
      const c = linha[i];
      if (c === "'") { dentroSimples = !dentroSimples; out += c; i++; continue; }
      if (dentroSimples || c !== '!') { out += c; i++; continue; }
      /* como o bash: `[!…]` é negação de glob e `!` antes de espaço, = ou ( não expande */
      if (linha[i - 1] === '[' || linha[i - 1] === '$' || /^[\s=(]?$/.test(linha[i + 1] || '')) { out += c; i++; continue; }

      const resto = linha.slice(i + 1);
      const ultimo = sh.history[sh.history.length - 1] || '';

      let m;
      if (resto.startsWith('!')) { out += ultimo; i += 2; mudou = true; continue; }
      if ((m = resto.match(/^\$/))) {
        const args = ultimo.split(/\s+/); out += args[args.length - 1] || ''; i += 2; mudou = true; continue;
      }
      if ((m = resto.match(/^\*/))) {
        out += ultimo.split(/\s+/).slice(1).join(' '); i += 2; mudou = true; continue;
      }
      if ((m = resto.match(/^-(\d+)/))) {
        const idx = sh.history.length - (+m[1]);
        if (idx < 0) return { erro: `bash: !-${m[1]}: event not found` };
        out += sh.history[idx]; i += 1 + m[0].length; mudou = true; continue;
      }
      if ((m = resto.match(/^(\d+)/))) {
        const idx = (+m[1]) - 1;
        if (idx < 0 || idx >= sh.history.length) return { erro: `bash: !${m[1]}: event not found` };
        out += sh.history[idx]; i += 1 + m[0].length; mudou = true; continue;
      }
      if ((m = resto.match(/^\?([^?]+)\??/))) {
        const achado = [...sh.history].reverse().find(h => h.includes(m[1]));
        if (!achado) return { erro: `bash: !?${m[1]}: event not found` };
        out += achado; i += 1 + m[0].length; mudou = true; continue;
      }
      if ((m = resto.match(/^([A-Za-z][\w.\-\/]*)/))) {
        const achado = [...sh.history].reverse().find(h => h.startsWith(m[1]));
        if (!achado) return { erro: `bash: !${m[1]}: event not found` };
        out += achado; i += 1 + m[0].length; mudou = true; continue;
      }
      out += c; i++;
    }
    return { linha: out, mudou };
  }

  /* =============================================== interface pública ===== */
  /* roda uma linha digitada: trata histórico, registra e devolve as linhas  */
  /* Se a linha abre um here document (`<< EOF`), devolve o delimitador para que
     o terminal passe a ler em modo continuação (PS2). `<<<` não conta. */
  function delimHeredoc(linha) {
    const m = linha.match(/(^|[^<])<<-?(?!<)\s*(['"]?)([A-Za-z_]\w*)\2/);
    return m ? m[3] : null;
  }

  /* ======================= 104.1: partições e sistemas de arquivos ====== */
  /* Modelo: sh.discos['/dev/sdX'] = { nome, maj, min, setores (512 B), modelo,
     rotulo: null|'dos'|'gpt', id, parts (tabela GRAVADA no disco), kparts (o
     que o KERNEL enxerga — só muda com w sem disco em uso, ou com partprobe),
     emUso, assin: { [setorInicial]: {tipo, uuid, label, ver, criado} } }.
     A assinatura do sistema de arquivos mora num SETOR, não num nome: refazer a
     tabela com uma partição começando no mesmo lugar "reencontra" o ext4 velho,
     exatamente como no disco real.
     fdisk, gdisk e parted interativos rodam como geradores (function*): cada
     `yield 'prompt'` devolve a linha digitada. O terminal vê sh.dialogo e passa
     a mandar cada Enter para Shell.dialogo(sh, linha). Com stdin de verdade
     (pipe, <, here document) o gerador é alimentado linha a linha, sem diálogo. */
  const SETOR = 512, KiB = 1024, MiB = 1048576, GiB = 1073741824;
  const hex = n => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
  const novoUuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[Math.floor(Math.random() * 4)]}${hex(3)}-${hex(12)}`;
  const clonarParts = ps => ps.map(p => ({ ...p }));

  function criarDiscos() {
    const sda1 = { n: 1, ini: 2048, fim: 1050623, tipo: 'efi', nome: 'EFI System Partition', puuid: novoUuid() };
    const sda2 = { n: 2, ini: 1050624, fim: 1050624 + 30 * GiB / SETOR - 1, tipo: 'linux', nome: '', puuid: novoUuid() };
    const sdc1 = { n: 1, ini: 2048, fim: 20971519, tipo: 'linux' };
    const discos = {
      '/dev/sda': { nome: 'sda', maj: 8, min: 0, setores: 40 * GiB / SETOR, modelo: 'Virtual Disk', rotulo: 'gpt',
        id: novoUuid().toUpperCase(), parts: [sda1, sda2], emUso: true,
        assin: { 2048: { tipo: 'vfat', uuid: (hex(4) + '-' + hex(4)).toUpperCase(), label: '', ver: 'FAT32' },
                 1050624: { tipo: 'ext4', uuid: novoUuid(), label: '', ver: '1.0' } } },
      '/dev/sdb': { nome: 'sdb', maj: 8, min: 16, setores: 20 * GiB / SETOR, modelo: 'Virtual Disk', rotulo: null,
        id: null, parts: [], assin: {} },
      '/dev/sdc': { nome: 'sdc', maj: 8, min: 32, setores: 10 * GiB / SETOR, modelo: 'Virtual Disk', rotulo: 'dos',
        id: '0x5a1e77c3', parts: [sdc1], assin: { 2048: { tipo: 'ext4', uuid: novoUuid(), label: 'dados', ver: '1.0', criado: 'Mon Mar  2 10:14:07 2026' } } }
    };
    Object.values(discos).forEach(d => { d.kparts = clonarParts(d.parts); });
    return discos;
  }

  /* tipos de partição: chave interna → código/nome em cada ferramenta */
  const TIPOS = {
    linux: { dos: '83', dosNome: 'Linux', gpt: 'Linux filesystem', gptN: 20, gd: '8300', gdNome: 'Linux filesystem' },
    swap:  { dos: '82', dosNome: 'Linux swap / Solaris', gpt: 'Linux swap', gptN: 19, gd: '8200', gdNome: 'Linux swap', flag: 'swap' },
    efi:   { dos: 'ef', dosNome: 'EFI (FAT-12/16/32)', gpt: 'EFI System', gptN: 1, gd: 'EF00', gdNome: 'EFI system partition', flag: 'boot, esp' },
    lvm:   { dos: '8e', dosNome: 'Linux LVM', gpt: 'Linux LVM', gptN: 30, gd: '8E00', gdNome: 'Linux LVM', flag: 'lvm' },
    raid:  { dos: 'fd', dosNome: 'Linux raid autodetect', gpt: 'Linux RAID', gptN: 29, gd: 'FD00', gdNome: 'Linux RAID', flag: 'raid' },
    bios:  { dos: null, gpt: 'BIOS boot', gptN: 4, gd: 'EF02', gdNome: 'BIOS boot partition', flag: 'bios_grub' },
    ms:    { dos: '7', dosNome: 'HPFS/NTFS/exFAT', gpt: 'Microsoft basic data', gptN: 11, gd: '0700', gdNome: 'Microsoft basic data', flag: 'msftdata' },
    fat32: { dos: 'c', dosNome: 'W95 FAT32 (LBA)', gpt: 'Microsoft basic data', gptN: 11, gd: '0700', gdNome: 'Microsoft basic data' },
    ext:   { dos: '5', dosNome: 'Extended' }
  };
  const ALIAS = { linux: 'linux', swap: 'swap', uefi: 'efi', lvm: 'lvm', raid: 'raid', extended: 'ext' };
  const nomeTipo = (rot, t) => rot === 'gpt' ? TIPOS[t].gpt : TIPOS[t].dosNome;
  function tipoDeEntrada(rot, txt) {
    const x = txt.trim().toLowerCase();
    if (ALIAS[x] && (rot === 'gpt' ? TIPOS[ALIAS[x]].gpt : TIPOS[ALIAS[x]].dos)) return ALIAS[x];
    if (rot === 'gpt') return Object.keys(TIPOS).find(k => TIPOS[k].gptN != null && String(TIPOS[k].gptN) === x && k !== 'fat32') || null;
    return Object.keys(TIPOS).find(k => TIPOS[k].dos === x.replace(/^0x/, '').replace(/^0(?=.)/, '')) || null;
  }
  const tipoDeGdisk = c => Object.keys(TIPOS).find(k => TIPOS[k].gd === c.trim().toUpperCase() && k !== 'fat32') || null;

  /* tamanhos como o util-linux escreve: 5G, 512M, 39.5G (com iB: "20 GiB") */
  function humano(bytes, iB) {
    const u = ['B', 'K', 'M', 'G', 'T', 'P'];
    let v = bytes, k = 0;
    while (v >= 1024 && k < u.length - 1) { v /= 1024; k++; }
    const r = Math.round(v * 10) / 10;
    const s = r % 1 === 0 ? String(r) : r.toFixed(1);
    return iB ? `${s} ${u[k]}${k ? 'iB' : ''}` : s + u[k];
  }
  /* gdisk: sempre uma casa decimal ("5.0 GiB") */
  function humanoG(bytes) {
    const u = ['bytes', 'KiB', 'MiB', 'GiB', 'TiB'];
    let v = bytes, k = 0;
    while (v >= 1024 && k < u.length - 1) { v /= 1024; k++; }
    return `${v.toFixed(1)} ${u[k]}`;
  }
  /* parted, unidade compacta: decimal, ~3-4 algarismos (1049kB, 5370MB, 21.5GB) */
  function compacto(bytes) {
    const u = ['B', 'kB', 'MB', 'GB', 'TB'];
    let v = bytes, k = 0;
    while (v >= 10000 && k < u.length - 1) { v /= 1000; k++; }
    const s = v < 10 && k ? v.toFixed(2) : v < 100 && k ? v.toFixed(1) : String(Math.round(v));
    return s + u[k];
  }
  function emUnidade(bytes, un, d) {
    const tab = { B: 1, kB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: KiB, MiB: MiB, GiB: GiB, TiB: GiB * 1024 };
    if (!un || un === 'compact') return compacto(bytes);
    if (un === 's') return Math.round(bytes / SETOR) + 's';
    if (un === '%') return (bytes / (d.setores * SETOR) * 100).toFixed(1) + '%';
    const v = bytes / tab[un];
    return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : String(Math.round(v))) + un;
  }

  /* tabela de texto: colunas alinhadas, separadas por um espaço */
  function tabelaTxt(cab, linhas, alinh, sep = ' ') {
    const larg = cab.map((c, i) => Math.max(c.length, ...linhas.map(l => String(l[i]).length)));
    const fmt = l => l.map((x, i) => alinh[i] === 'd' ? String(x).padStart(larg[i]) : String(x).padEnd(larg[i])).join(sep).replace(/\s+$/, '');
    return [fmt(cab), ...linhas.map(fmt)].join('\n') + '\n';
  }

  const devDe = (d, p) => `/dev/${d.nome}${p.n}`;
  const bytesP = p => (p.fim - p.ini + 1) * SETOR;
  const ultimoUtil = (d, rot) => rot === 'gpt' ? d.setores - 34 : d.setores - 1;
  const alinhar = x => Math.ceil(x / 2048) * 2048;

  /* /dev/sdb1 → {d, p, ini, bytes}; pelo KERNEL (kparts) ou pela tabela gravada */
  /* 102.1: LVs (/dev/VG/LV, /dev/mapper/VG-LV) também são dispositivos; fsBytes
     é o tamanho do sistema de arquivos (menor que bytes se o LV cresceu sem -r) */
  function localizarDev(sh, dev, gravada) {
    const x = acharLv(sh, dev);
    const r = x ? { d: x.l.obj, p: null, ini: 0, bytes: x.l.pe * PE, lv: x } : localizarDevBase(sh, dev, gravada);
    if (r) { const f = r.d.assin[r.ini]; r.fsBytes = f && f.bytesFs != null ? f.bytesFs : r.bytes; }
    return r;
  }
  function localizarDevBase(sh, dev, gravada) {
    const m = String(dev || '').match(/^\/dev\/(sd[a-z])(\d*)$/);
    if (!m) return null;
    const d = sh.discos['/dev/' + m[1]];
    if (!d) return null;
    if (!m[2]) return { d, p: null, ini: 0, bytes: d.setores * SETOR };
    const p = (gravada ? d.parts : d.kparts).find(x => x.n === +m[2]);
    return p ? { d, p, ini: p.ini, bytes: p.tipo === 'ext' ? KiB : bytesP(p) } : null;
  }
  const assinDe = (sh, dev) => { const r = localizarDev(sh, dev); return r ? r.d.assin[r.ini] || null : null; };
  function emUsoDev(sh, dev) {
    dev = canonDev(sh, dev);
    if (lvmDe(sh).pvs[dev] && lvmDe(sh).pvs[dev].vg) return true;
    if (sh.montagens[dev] || sh.swaps.includes(dev)) return true;
    return /\/dev\/sd[a-z]$/.test(dev) && Object.keys(sh.montagens).concat(sh.swaps).some(x => x.startsWith(dev));
  }

  /* lacunas livres entre [min, max], dadas as partições ocupadas */
  function lacunas(ocup, min, max, bruto) {
    const ord = ocup.slice().sort((a, b) => a.ini - b.ini);
    const g = [];
    let cur = min;
    ord.forEach(p => { if (p.ini > cur) g.push([cur, p.ini - 1]); cur = Math.max(cur, p.fim + 1); });
    if (cur <= max) g.push([cur, max]);
    return bruto ? g : g.map(([a, b]) => [alinhar(a), b]).filter(([a, b]) => a <= b);
  }

  /* "+5G", "+500M", "+2048" (setores), "-1G", "41943039" (absoluto) */
  function fimDeEntrada(txt, ini, max) {
    const m = txt.trim().match(/^([+-])?(\d+)(?:([KMGTP])(iB|B)?)?$/i);
    if (!m) return null;
    const n = +m[2];
    if (!m[1] && !m[3]) return n;
    let setores = n;
    if (m[3]) {
      const k = 'KMGTP'.indexOf(m[3].toUpperCase()) + 1;
      const bytes = n * Math.pow(m[4] && m[4].toUpperCase() === 'B' ? 1000 : 1024, k);
      setores = Math.ceil(bytes / SETOR);
    }
    return m[1] === '-' ? max - setores : ini + setores - 1;
  }

  function gravarTabela(sh, d, t, apagarAssin) {
    (apagarAssin || []).forEach(ini => { delete d.assin[ini]; });
    d.rotulo = t.rotulo; d.id = t.id; d.parts = clonarParts(t.parts);
    if (d.emUso) return false;
    d.kparts = clonarParts(d.parts);
    return true;
  }
  const novaDos = () => ({ rotulo: 'dos', id: '0x' + hex(8), parts: [] });
  const novaGpt = () => ({ rotulo: 'gpt', id: novoUuid().toUpperCase(), parts: [] });

  /* --------------------------------------------- motor de diálogo ---- */
  function iniciarPrograma(sh, gen) {
    const io = { out: '' };
    const g = gen(io);
    let r = g.next();
    if (sh._stdinReal) {
      const linhas = linhasDe(sh._stdinTxt || '');
      while (!r.done) {
        io.out += r.value;
        if (!linhas.length) { io.out += '\n'; g.return(0); r = { done: true, value: 0 }; break; }
        io.out += '\n';
        r = g.next(linhas.shift());
      }
      return { saida: io.out, status: r.value || 0 };
    }
    if (r.done) return { saida: io.out, status: r.value || 0 };
    sh.dialogo = { g, io, prompt: r.value };
    return { saida: io.out };
  }
  /* chamado pelo terminal a cada Enter (linha = null: Ctrl+C) */
  function dialogo(sh, linha) {
    const d = sh.dialogo;
    if (!d) return { linhas: [], fim: true };
    d.io.out = '';
    let r;
    if (linha === null) { d.g.return(130); r = { done: true, value: 130 }; }
    else r = d.g.next(linha);
    const linhas = d.io.out ? linhasDe(d.io.out).map(txt => ({ tipo: 'out', txt })) : [];
    if (r.done) { sh.dialogo = null; sh.status = r.value || 0; }
    else d.prompt = r.value;
    return { linhas, prompt: r.done ? null : r.value, fim: r.done };
  }

  /* ---------------------------------------------------------- fdisk ---- */
  function fdiskListar(d, t) {
    const bytes = d.setores * SETOR;
    let s = `Disk /dev/${d.nome}: ${humano(bytes, true)}, ${bytes} bytes, ${d.setores} sectors\n` +
      `Disk model: ${d.modelo.padEnd(16)}\nUnits: sectors of 1 * 512 = 512 bytes\n` +
      'Sector size (logical/physical): 512 bytes / 4096 bytes\nI/O size (minimum/optimal): 4096 bytes / 4096 bytes\n';
    if (!t.rotulo) return s;
    s += `Disklabel type: ${t.rotulo}\nDisk identifier: ${t.id}\n`;
    if (!t.parts.length) return s;
    const ps = t.parts.slice().sort((a, b) => a.n - b.n);
    if (t.rotulo === 'dos')
      s += '\n' + tabelaTxt(['Device', 'Boot', 'Start', 'End', 'Sectors', 'Size', 'Id', 'Type'],
        ps.map(p => [devDe(d, p), p.boot ? '*' : '', p.ini, p.fim, p.fim - p.ini + 1, humano(bytesP(p)), TIPOS[p.tipo].dos, TIPOS[p.tipo].dosNome]),
        ['e', 'e', 'd', 'd', 'd', 'd', 'd', 'e']);
    else
      s += '\n' + tabelaTxt(['Device', 'Start', 'End', 'Sectors', 'Size', 'Type'],
        ps.map(p => [devDe(d, p), p.ini, p.fim, p.fim - p.ini + 1, humano(bytesP(p)), TIPOS[p.tipo].gpt]),
        ['e', 'd', 'd', 'd', 'd', 'e']);
    return s;
  }

  const AJUDA_FDISK = `
Help:

  DOS (MBR)
   a   toggle a bootable flag

  Generic
   d   delete a partition
   l   list known partition types
   n   add a new partition
   p   print the partition table
   t   change a partition type

  Misc
   m   print this menu

  Save & Exit
   w   write table to disk and exit
   q   quit without saving changes

  Create a new label
   g   create a new empty GPT partition table
   o   create a new empty DOS partition table

`;
  function listaTiposFdisk(rot) {
    if (rot === 'gpt')
      return Object.keys(TIPOS).filter(k => TIPOS[k].gptN != null && k !== 'fat32').sort((a, b) => TIPOS[a].gptN - TIPOS[b].gptN)
        .map(k => `${String(TIPOS[k].gptN).padStart(3)} ${TIPOS[k].gpt}`).join('\n') +
        '\n  (lista resumida pelo simulador)\n\nAliases:\n   linux          - 0FC63DAF-8483-4772-8E79-3D69D8477DE4\n   swap           - 0657FD6D-A4AB-43C4-84E5-0933C84B4F4F\n   uefi           - C12A7328-F81F-11D2-BA4B-00A0C93EC93B\n   raid           - A19D880F-05FC-4D3B-A006-743F0F84911E\n   lvm            - E6D6D379-F507-44C2-A23C-238F2A3DF928\n\n';
    return Object.keys(TIPOS).filter(k => TIPOS[k].dos).map(k => ` ${TIPOS[k].dos.padStart(2)}  ${TIPOS[k].dosNome}`).join('\n') +
      '\n  (lista resumida pelo simulador)\n\nAliases:\n   linux          - 83\n   swap           - 82\n   extended       - 05\n   uefi           - EF\n   raid           - FD\n   lvm            - 8E\n\n';
  }

  /* escolhe uma partição existente: "Selected partition N" se só há uma */
  function* escolherParte(w, t, ultima) {
    const ns = t.parts.map(p => p.n).sort((a, b) => a - b);
    if (!ns.length) { w('No partition is defined yet!\n\n'); return null; }
    if (ns.length === 1) { w(`Selected partition ${ns[0]}\n`); return ns[0]; }
    const def = ultima ? ns[ns.length - 1] : ns[ns.length - 1];
    for (;;) {
      const r = (yield `Partition number (${ns.join(',')}, default ${def}): `).trim();
      const n = r ? +r : def;
      if (ns.includes(n)) return n;
      w('Value out of range.\n');
    }
  }

  function* fdiskNova(w, d, t, apagar) {
    const max = ultimoUtil(d, t.rotulo);
    let num, ocup, min = 2048, maxR = max, modo = 'p';
    if (t.rotulo === 'gpt') {
      const usados = t.parts.map(p => p.n);
      const livre = [...Array(128).keys()].map(i => i + 1).filter(n => !usados.includes(n));
      for (;;) {
        const r = (yield `Partition number (${livre[0]}-128, default ${livre[0]}): `).trim();
        num = r ? +r : livre[0];
        if (livre.includes(num)) break;
        w(usados.includes(num) ? `Partition ${num} is already defined.  Delete it before re-adding it.\n` : 'Value out of range.\n');
      }
      ocup = t.parts;
    } else {
      const prim = t.parts.filter(p => p.n <= 4);
      const ext = prim.find(p => p.tipo === 'ext');
      const logicas = t.parts.filter(p => p.n >= 5);
      const livres = 4 - prim.length;
      if (!livres && !ext) { w('To create more partitions, first replace a primary with an extended partition.\n\n'); return; }
      if (!livres) { w(`All primary partitions are in use.\nAdding logical partition ${5 + logicas.length}\n`); modo = 'l'; }
      else {
        w(`Partition type\n   p   primary (${prim.filter(p => p.tipo !== 'ext').length} primary, ${ext ? 1 : 0} extended, ${livres} free)\n` +
          (ext ? '   l   logical (numbered from 5)\n' : '   e   extended (container for logical partitions)\n'));
        for (;;) {
          let r = (yield 'Select (default p): ').trim().toLowerCase();
          if (!r) { w('Using default response p.\n'); r = 'p'; }
          if (r === 'p' || r === (ext ? 'l' : 'e')) { modo = r; break; }
          w(`Invalid partition type \`${r}'.\n`);
        }
      }
      if (modo === 'l') { num = 5 + logicas.length; ocup = logicas; min = ext.ini + 1; maxR = ext.fim; if (livres) w(`Adding logical partition ${num}\n`); }
      else {
        const livreN = [1, 2, 3, 4].filter(n => !prim.some(p => p.n === n));
        for (;;) {
          const faixa = livreN.length > 1 ? `${livreN[0]}-${livreN[livreN.length - 1]}` : `${livreN[0]}`;
          const r = (yield `Partition number (${faixa}, default ${livreN[0]}): `).trim();
          num = r ? +r : livreN[0];
          if (livreN.includes(num)) break;
          w(prim.some(p => p.n === num) ? `Partition ${num} is already defined.  Delete it before re-adding it.\n` : 'Value out of range.\n');
        }
        ocup = prim;
      }
    }
    const gaps = lacunas(ocup, min, maxR);
    if (!gaps.length) { w('No free sectors available.\n\n'); return; }
    const def = gaps[0][0];
    let ini, gap;
    for (;;) {
      const r = (yield `First sector (${def}-${gaps[gaps.length - 1][1]}, default ${def}): `).trim();
      ini = r ? +r : def;
      gap = Number.isInteger(ini) ? lacunas(ocup, min, maxR, true).find(([a, b]) => ini >= a && ini <= b) : null;
      if (gap) break;
      w('Value out of range.\n');
    }
    let fim;
    for (;;) {
      const r = (yield `Last sector, +/-sectors or +/-size{K,M,G,T,P} (${ini}-${gap[1]}, default ${gap[1]}): `).trim();
      fim = r ? fimDeEntrada(r, ini, gap[1]) : gap[1];
      if (fim != null && fim >= ini && fim <= gap[1]) break;
      w('Value out of range.\n');
    }
    const tipo = modo === 'e' ? 'ext' : 'linux';
    const p = { n: num, ini, fim, tipo, puuid: novoUuid() };
    t.parts.push(p);
    w(`\nCreated a new partition ${num} of type '${nomeTipo(t.rotulo, tipo)}' and of size ${humano(bytesP(p), true)}.\n`);
    if (d.assin[ini] && tipo !== 'ext') {
      w(`Partition #${num} contains a ${d.assin[ini].tipo} signature.\n\n`);
      const r = yield 'Do you want to remove the signature? [Y]es/[N]o: ';
      if (/^y/i.test(r.trim())) { apagar.add(ini); w('\nThe signature will be removed by a write command.\n'); }
    }
    w('\n');
  }

  function* progFdisk(sh, d, io) {
    const w = s => { io.out += s; };
    w('\nWelcome to fdisk (util-linux 2.37.2).\nChanges will remain in memory only, until you decide to write them.\nBe careful before using the write command.\n\n');
    let t = { rotulo: d.rotulo, id: d.id, parts: clonarParts(d.parts) };
    const apagar = new Set();
    if (!t.rotulo && d.assin[0]) {
      w(`The device contains '${d.assin[0].tipo}' signature and it will be removed by a write command. See fdisk(8) man page and --wipe option for more details.\n\n`);
      apagar.add(0);
    }
    if (!t.rotulo) { t = novaDos(); w(`Device does not contain a recognized partition table.\nCreated a new DOS disklabel with disk identifier ${t.id}.\n\n`); }
    for (;;) {
      const c = (yield 'Command (m for help): ').trim();
      if (!c) continue;
      switch (c) {
        case 'm': w(AJUDA_FDISK); break;
        case 'p': w(fdiskListar(d, t) + '\n'); break;
        case 'n': yield* fdiskNova(w, d, t, apagar); break;
        case 'd': {
          const n = yield* escolherParte(w, t, true);
          if (n == null) break;
          const p = t.parts.find(x => x.n === n);
          t.parts = t.parts.filter(x => x !== p && !(p.tipo === 'ext' && x.n >= 5));
          if (n >= 5) t.parts.filter(x => x.n > n).forEach(x => { x.n--; });
          w(`Partition ${n} has been deleted.\n\n`);
          break;
        }
        case 't': {
          const n = yield* escolherParte(w, t, true);
          if (n == null) break;
          const p = t.parts.find(x => x.n === n);
          for (;;) {
            const r = (yield t.rotulo === 'gpt' ? 'Partition type or alias (type L to list all): ' : 'Hex code or alias (type L to list all): ').trim();
            if (/^l$/i.test(r)) { w(listaTiposFdisk(t.rotulo)); continue; }
            if (!r) continue;
            const novo = tipoDeEntrada(t.rotulo, r);
            if (!novo || novo === 'ext') { w(`Failed to parse '${r}' partition type.\n`); continue; }
            w(`Changed type of partition '${nomeTipo(t.rotulo, p.tipo)}' to '${nomeTipo(t.rotulo, novo)}'.\n\n`);
            p.tipo = novo;
            break;
          }
          break;
        }
        case 'a': {
          if (t.rotulo !== 'dos') { w('a: unknown command\n'); break; }
          const n = yield* escolherParte(w, t, true);
          if (n == null) break;
          const p = t.parts.find(x => x.n === n);
          p.boot = !p.boot;
          w(`\nThe bootable flag on partition ${n} is ${p.boot ? 'enabled' : 'disabled'} now.\n\n`);
          break;
        }
        case 'l': case 'L': w(listaTiposFdisk(t.rotulo)); break;
        case 'o': t = novaDos(); w(`Created a new DOS disklabel with disk identifier ${t.id}.\n\n`); break;
        case 'g': t = novaGpt(); w(`Created a new GPT disklabel (GUID: ${t.id}).\n\n`); break;
        case 'q': return 0;
        case 'w': {
          const ok = gravarTabela(sh, d, t, [...apagar]);
          w('The partition table has been altered.\nCalling ioctl() to re-read partition table.\n');
          if (!ok) w('Re-reading the partition table failed.: Device or resource busy\n\nThe kernel still uses the old table. The new table will be used at the next reboot or after you run partprobe(8) or partx(8).\n\n');
          w('Syncing disks.\n');
          return 0;
        }
        default: w(`${c}: unknown command\n`);
      }
    }
  }

  const precisaRoot = (sh, msg) => (sh._root ? null : { erro: msg, status: 1 });

  CMD.fdisk = (sh, a) => {
    const args = a.slice(1);
    const listar = args.some(x => x === '-l' || x === '--list');
    const devs = args.filter(x => !x.startsWith('-'));
    if (listar) {
      const alvo = devs.length ? devs : Object.keys(sh.discos);
      if (!sh._root) return devs.length ? { erro: `fdisk: cannot open ${devs[0]}: Permission denied\n`, status: 1 } : {};
      let saida = '', erro = '';
      alvo.forEach((x, i) => {
        const d = sh.discos[x];
        if (!d) { erro += `fdisk: cannot open ${x}: No such file or directory\n`; return; }
        saida += (i ? '\n\n' : '') + fdiskListar(d, d);
      });
      return { saida, erro, status: erro ? 1 : 0 };
    }
    if (!devs.length) return { erro: "fdisk: bad usage\nTry 'fdisk --help' for more information.\n", status: 1 };
    const d = sh.discos[devs[0]];
    if (!d) {
      if (localizarDev(sh, devs[0])) return { erro: `fdisk: ${devs[0]}: is a partition, not a whole disk (simulador: use o disco, ex. /dev/sdb)\n`, status: 1 };
      return { erro: `fdisk: cannot open ${devs[0]}: No such file or directory\n`, status: 1 };
    }
    if (!sh._root) return { erro: `fdisk: cannot open ${devs[0]}: Permission denied\n`, status: 1 };
    return iniciarPrograma(sh, io => progFdisk(sh, d, io));
  };

  /* ---------------------------------------------------------- gdisk ---- */
  function gdiskListar(d, t) {
    const ult = d.setores - 34;
    const usado = t.parts.reduce((s, p) => s + (p.fim - p.ini + 1), 0);
    const livre = ult - 34 + 1 - usado;
    let s = `Disk /dev/${d.nome}: ${d.setores} sectors, ${humanoG(d.setores * SETOR)}\nModel: ${d.modelo.padEnd(16)}\n` +
      `Sector size (logical/physical): 512/4096 bytes\nDisk identifier (GUID): ${t.id}\n` +
      'Partition table holds up to 128 entries\nMain partition table begins at sector 2 and ends at sector 33\n' +
      `First usable sector is 34, last usable sector is ${ult}\nPartitions will be aligned on 2048-sector boundaries\n` +
      `Total free space is ${livre} sectors (${humanoG(livre * SETOR)})\n\n` +
      'Number  Start (sector)    End (sector)  Size       Code  Name\n';
    t.parts.slice().sort((a, b) => a.n - b.n).forEach(p => {
      s += `${String(p.n).padStart(4)}  ${String(p.ini).padStart(14)}  ${String(p.fim).padStart(14)}   ${humanoG(bytesP(p)).padEnd(10)}  ${TIPOS[p.tipo].gd}  ${p.nome || TIPOS[p.tipo].gdNome}\n`;
    });
    return s;
  }
  function gdiskCabecalho(d) {
    if (d.rotulo === 'gpt') return 'Partition table scan:\n  MBR: protective\n  BSD: not present\n  APM: not present\n  GPT: present\n\nFound valid GPT with protective MBR; using GPT.\n';
    if (d.rotulo === 'dos') return 'Partition table scan:\n  MBR: MBR only\n  BSD: not present\n  APM: not present\n  GPT: not present\n\n\n' +
      '***************************************************************\nFound invalid GPT and valid MBR; converting MBR to GPT format\n' +
      "in memory. THIS OPERATION IS POTENTIALLY DESTRUCTIVE! Exit by\ntyping 'q' if you don't want to convert your MBR partitions\nto GPT format!\n" +
      '***************************************************************\n\n';
    return 'Partition table scan:\n  MBR: not present\n  BSD: not present\n  APM: not present\n  GPT: not present\n\nCreating new GPT entries in memory.\n';
  }
  function tabelaParaGpt(d) {
    if (d.rotulo === 'gpt') return { rotulo: 'gpt', id: d.id, parts: clonarParts(d.parts) };
    const t = novaGpt();
    if (d.rotulo === 'dos') {
      let n = 1;
      d.parts.slice().sort((a, b) => a.n - b.n).filter(p => p.tipo !== 'ext')
        .forEach(p => t.parts.push({ ...p, n: n++, tipo: TIPOS[p.tipo].gd ? p.tipo : 'linux', boot: false, puuid: novoUuid() }));
    }
    return t;
  }
  const listaGdisk = () => Object.keys(TIPOS).filter(k => TIPOS[k].gd && k !== 'fat32')
    .map(k => `${TIPOS[k].gd} ${TIPOS[k].gdNome}`).join('\n') + '\n(lista resumida pelo simulador)\n';
  const AJUDA_GDISK = 'd\tdelete a partition\nl\tlist known partition types\nn\tadd a new partition\no\tcreate a new empty GUID partition table (GPT)\np\tprint the partition table\nq\tquit without saving changes\nt\tchange a partition\'s type code\nw\twrite table to disk and exit\n?\tprint this menu\n';

  function* escolherParteG(w, t) {
    const ns = t.parts.map(p => p.n).sort((a, b) => a - b);
    if (!ns.length) { w('No partitions\n'); return null; }
    if (ns.length === 1) { w(`Using ${ns[0]}\n`); return ns[0]; }
    for (;;) {
      const n = +(yield `Partition number (${ns[0]}-${ns[ns.length - 1]}): `).trim();
      if (ns.includes(n)) return n;
    }
  }
  function* pedirCodigoG(w, atual) {
    w(`Current type is ${TIPOS[atual].gd} (${TIPOS[atual].gdNome})\n`);
    for (;;) {
      const r = (yield `Hex code or GUID (L to show codes, Enter = ${TIPOS[atual].gd}): `).trim();
      if (!r) return atual;
      if (/^l$/i.test(r)) { w(listaGdisk()); continue; }
      const t = tipoDeGdisk(r);
      if (t) { if (t !== atual) w(`Changed type of partition to '${TIPOS[t].gdNome}'\n`); return t; }
      w(`Exact type match not found for type code ${r.toUpperCase()}; assigning type code for\n'Linux filesystem'\n`);
      return 'linux';
    }
  }

  function* progGdisk(sh, d, io, soListar) {
    const w = s => { io.out += s; };
    w('GPT fdisk (gdisk) version 1.0.8\n\n' + gdiskCabecalho(d));
    let t = tabelaParaGpt(d);
    if (soListar) { w(gdiskListar(d, t)); return 0; }
    for (;;) {
      w('\n');
      const c = (yield 'Command (? for help): ').trim();
      switch (c) {
        case '': break;
        case '?': case 'h': w(AJUDA_GDISK); break;
        case 'p': w(gdiskListar(d, t)); break;
        case 'l': case 'L': w(listaGdisk()); break;
        case 'n': {
          const usados = t.parts.map(p => p.n);
          const livre = [...Array(128).keys()].map(i => i + 1).filter(n => !usados.includes(n));
          let num;
          for (;;) {
            const r = (yield `Partition number (${livre[0]}-128, default ${livre[0]}): `).trim();
            num = r ? +r : livre[0];
            if (livre.includes(num)) break;
            w(`partition ${num} is in use.\n`);
          }
          const max = d.setores - 34;
          const gaps = lacunas(t.parts, 2048, max);
          if (!gaps.length) { w('No free sectors available\n'); break; }
          let ini, gap;
          for (;;) {
            const r = (yield `First sector (34-${max}, default = ${gaps[0][0]}) or {+-}size{KMGTP}: `).trim();
            ini = r ? +r : gaps[0][0];
            gap = gaps.find(([a, b]) => ini >= a && ini <= b);
            if (gap) break;
          }
          let fim;
          for (;;) {
            const r = (yield `Last sector (${ini}-${gap[1]}, default = ${gap[1]}) or {+-}size{KMGTP}: `).trim();
            fim = r ? fimDeEntrada(r, ini, gap[1]) : gap[1];
            if (fim != null && fim >= ini && fim <= gap[1]) break;
          }
          const tipo = yield* pedirCodigoG(w, 'linux');
          t.parts.push({ n: num, ini, fim, tipo, puuid: novoUuid() });
          break;
        }
        case 'd': {
          const n = yield* escolherParteG(w, t);
          if (n != null) t.parts = t.parts.filter(p => p.n !== n);
          break;
        }
        case 't': {
          const n = yield* escolherParteG(w, t);
          if (n == null) break;
          const p = t.parts.find(x => x.n === n);
          p.tipo = yield* pedirCodigoG(w, p.tipo);
          break;
        }
        case 'o': {
          w('This option deletes all partitions and creates a new protective MBR.\n');
          if (/^y/i.test((yield 'Proceed? (Y/N): ').trim())) t = novaGpt();
          break;
        }
        case 'q': return 0;
        case 'w': {
          w('\nFinal checks complete. About to write GPT data. THIS WILL OVERWRITE EXISTING\nPARTITIONS!!\n\n');
          if (!/^y/i.test((yield 'Do you want to proceed? (Y/N): ').trim())) { w('Aborting write of new partition table.\n'); break; }
          const ok = gravarTabela(sh, d, t);
          w(`OK; writing new GUID partition table (GPT) to /dev/${d.nome}.\n`);
          if (!ok) w('Warning: The kernel is still using the old partition table.\nThe new table will be used at the next reboot or after you\nrun partprobe(8) or kpartx(8)\n');
          w('The operation has completed successfully.\n');
          return 0;
        }
        default: w(AJUDA_GDISK);
      }
    }
  }
  CMD.gdisk = (sh, a) => {
    const args = a.slice(1);
    const listar = args.includes('-l');
    const dev = args.find(x => !x.startsWith('-'));
    if (!dev) return { saida: 'GPT fdisk (gdisk) version 1.0.8\n\nType device filename, or press <Enter> to exit: \n' };
    const d = sh.discos[dev];
    if (!sh._root) return { saida: 'GPT fdisk (gdisk) version 1.0.8\n\n', erro: `Problem opening ${dev} for reading! Error is 13.\nYou must run this program as root or use sudo!\n`, status: 2 };
    if (!d) return { saida: 'GPT fdisk (gdisk) version 1.0.8\n\n', erro: `Problem opening ${dev} for reading! Error is 2.\nThe specified file does not exist!\n`, status: 2 };
    return iniciarPrograma(sh, io => progGdisk(sh, d, io, listar));
  };

  /* --------------------------------------------------------- parted ---- */
  const FS_PARTED = ['ext2', 'ext3', 'ext4', 'xfs', 'btrfs', 'fat16', 'fat32', 'linux-swap', 'ntfs', 'hfs+'];
  const fsParted = f => !f ? '' : f.tipo === 'swap' ? 'linux-swap(v1)' : f.tipo === 'vfat' ? (f.ver === 'FAT16' ? 'fat16' : 'fat32') : ['ext2', 'ext3', 'ext4', 'xfs', 'btrfs', 'ntfs'].includes(f.tipo) ? f.tipo : '';
  function partedPrint(d, un) {
    const total = d.setores * SETOR;
    let s = `Model: Msft ${d.modelo} (scsi)\nDisk /dev/${d.nome}: ${emUnidade(total, un, d)}\nSector size (logical/physical): 512B/4096B\n` +
      `Partition Table: ${d.rotulo === 'dos' ? 'msdos' : d.rotulo || 'unknown'}\nDisk Flags: \n`;
    if (!d.rotulo) return s;
    const ps = d.parts.slice().sort((a, b) => a.n - b.n);
    const flags = p => p.tipo === 'ext' ? (d.rotulo === 'dos' ? 'lba' : '') : [p.boot ? 'boot' : '', d.rotulo === 'gpt' && p.tipo === 'efi' ? 'boot, esp' : (TIPOS[p.tipo].flag && p.tipo !== 'efi' && p.tipo !== 'ms' ? TIPOS[p.tipo].flag : '')].filter(Boolean).join(', ');
    const linhas = ps.map(p => {
      const base = [' ' + p.n, emUnidade(p.ini * SETOR, un, d), emUnidade((p.fim + 1) * SETOR, un, d), emUnidade(bytesP(p), un, d)];
      const f = fsParted(d.assin[p.ini]);
      return d.rotulo === 'dos'
        ? [...base, p.tipo === 'ext' ? 'extended' : p.n >= 5 ? 'logical' : 'primary', p.tipo === 'ext' ? '' : f, flags(p)]
        : [...base, f, p.nome || '', flags(p)];
    });
    const cab = d.rotulo === 'dos' ? ['Number', 'Start', 'End', 'Size', 'Type', 'File system', 'Flags'] : ['Number', 'Start', 'End', 'Size', 'File system', 'Name', 'Flags'];
    const larg = cab.map((c, i) => Math.max(c.length, ...linhas.map(l => l[i].length)));
    const fmt = l => l.map((x, i) => i === l.length - 1 ? x : x.padEnd(larg[i] + 2)).join('');
    s += '\n' + [fmt(cab), ...linhas.map(fmt)].join('\n') + '\n';
    return s;
  }
  /* posição do parted → setor. Sem unidade = MB (decimal!). 100% = fim. */
  function setorParted(txt, d, ehFim) {
    const m = String(txt).trim().match(/^(-)?(\d+(?:\.\d+)?)(s|B|kB|KB|MB|GB|TB|KiB|MiB|GiB|TiB|%)?$/);
    if (!m) return null;
    const tab = { B: 1, kB: 1e3, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: KiB, MiB: MiB, GiB: GiB, TiB: GiB * 1024 };
    const un = m[3] || 'MB', n = +m[2], ult = ultimoUtil(d, d.rotulo);
    let s;
    if (un === 's') s = n;
    else if (un === '%') s = Math.round(d.setores * n / 100);
    else s = Math.round(n * tab[un] / SETOR);
    if (m[1]) s = d.setores - s;
    if (ehFim && un !== 's') s -= 1;
    return Math.min(s, ult);
  }
  const AJUDA_PARTED = '  help [COMMAND]                          print general help, or help on COMMAND\n  mklabel,mktable LABEL-TYPE               create a new disklabel (partition table)\n  mkpart PART-TYPE [FS-TYPE] START END     make a partition\n  name NUMBER NAME                         name partition NUMBER as NAME\n  print [devices|free|list,all|NUMBER]     display the partition table\n  quit                                     exit program\n  rm NUMBER                                delete partition NUMBER\n  set NUMBER FLAG STATE                    change the FLAG on partition NUMBER\n  unit UNIT                                set the default unit to UNIT\n';

  function* progParted(sh, d, io, cmds, script) {
    const w = s => { io.out += s; };
    const modoArgs = cmds.length > 0;
    const fila = cmds.slice();
    let un = null;
    function* pedir(p) {
      if (fila.length) return fila.shift();
      if (modoArgs && script) return null;
      return (yield p).trim();
    }
    function* confirmar(msg) {
      if (script) return true;
      w(msg);
      return /^y/i.test((yield 'Yes/No? ').trim());
    }
    const informar = () => { d.kparts = clonarParts(d.parts); };
    if (!modoArgs) w(`GNU Parted 3.4\nUsing /dev/${d.nome}\nWelcome to GNU Parted! Type 'help' to view a list of commands.\n`);
    for (;;) {
      let c;
      if (modoArgs) { if (!fila.length) return 0; c = fila.shift(); }
      else {
        const toks = (yield '(parted) ').trim().split(/\s+/).filter(Boolean);
        if (!toks.length) continue;
        c = toks.shift(); fila.length = 0; fila.push(...toks);
      }
      switch (c) {
        case 'help': case 'h': w(AJUDA_PARTED); break;
        case 'quit': case 'q': return 0;
        case 'print': case 'p':
          if (!d.rotulo) w(`Error: /dev/${d.nome}: unrecognised disk label\n`);
          w(partedPrint(d, un) + '\n');
          break;
        case 'unit': {
          const u = yield* pedir('Unit?  [compact]? ');
          if (!['s', 'B', 'kB', 'MB', 'GB', 'TB', 'KiB', 'MiB', 'GiB', 'TiB', '%', 'compact'].includes(u)) { w(`Error: "${u}" is an invalid unit.\n`); if (modoArgs) return 1; break; }
          un = u;
          break;
        }
        case 'mklabel': case 'mktable': {
          const r = yield* pedir('New disk label type? ');
          if (!['gpt', 'msdos'].includes(r)) { w(r ? `parted: invalid token: ${r}\n` : 'Error: Expecting a disk label type.\n'); if (modoArgs) return 1; break; }
          if (d.emUso) { w(`Error: Partition(s) on /dev/${d.nome} are being used.\n`); return 1; }
          if (d.rotulo || Object.keys(d.assin).length) {
            const ok = yield* confirmar(`Warning: The existing disk label on /dev/${d.nome} will be destroyed and all data on this disk will be lost. Do you want to continue?\n`);
            if (!ok) { if (modoArgs) return 1; break; }
          }
          gravarTabela(sh, d, r === 'gpt' ? novaGpt() : novaDos());
          informar();
          break;
        }
        case 'mkpart': {
          if (!d.rotulo) { w(`Error: /dev/${d.nome}: unrecognised disk label\n`); return 1; }
          let ptipo = 'primary', nome = '';
          if (d.rotulo === 'dos') {
            ptipo = yield* pedir('Partition type?  primary/extended? ');
            if (!['primary', 'extended', 'logical'].includes(ptipo)) { w(ptipo ? `parted: invalid token: ${ptipo}\n` : 'Error: Expecting a partition type.\n'); if (modoArgs) return 1; break; }
          } else {
            if (!(FS_PARTED.includes(fila[0]) && fila.length === 3)) nome = (yield* pedir('Partition name?  []? ')) || '';
          }
          let fs = '';
          if (ptipo !== 'extended') {
            if (FS_PARTED.includes(fila[0])) fs = fila.shift();
            else if (fila.length < 2) fs = (yield* pedir('File system type?  [ext2]? ')) || 'ext2';
          }
          const sIni = yield* pedir('Start? ');
          const sFim = sIni == null ? null : yield* pedir('End? ');
          if (sIni == null || sFim == null) { w('Error: Expecting a start/end position.\n'); return 1; }
          let ini = setorParted(sIni, d, false), fim = setorParted(sFim, d, true);
          if (ini == null || fim == null) { w(`Error: Invalid number.\n`); if (modoArgs) return 1; break; }
          ini = Math.max(ini, 2048); ini = alinhar(ini);
          const prim = d.parts.filter(p => p.n <= 4), ext = prim.find(p => p.tipo === 'ext');
          const vizinhos = ptipo === 'logical' ? d.parts.filter(p => p.n >= 5) : d.rotulo === 'dos' ? prim : d.parts;
          if (ptipo === 'logical' && !ext) { w('Error: Too many primary partitions.\n'); if (modoArgs) return 1; break; }
          if (fim <= ini || vizinhos.some(p => ini <= p.fim && fim >= p.ini) || (ptipo === 'logical' && (ini < ext.ini || fim > ext.fim))) {
            w(`Error: You requested a partition from ${emUnidade(ini * SETOR, un, d)} to ${emUnidade((fim + 1) * SETOR, un, d)} (sectors ${ini}..${fim}).\nThe closest location we can manage is (none).\n`);
            if (modoArgs) return 1; break;
          }
          let num;
          if (d.rotulo === 'gpt') num = [...Array(128).keys()].map(i => i + 1).find(n => !d.parts.some(p => p.n === n));
          else if (ptipo === 'logical') num = 5 + d.parts.filter(p => p.n >= 5).length;
          else num = [1, 2, 3, 4].find(n => !prim.some(p => p.n === n));
          if (!num) { w('Error: Too many primary partitions.\n'); if (modoArgs) return 1; break; }
          const tipo = ptipo === 'extended' ? 'ext' : fs === 'linux-swap' ? 'swap' : ['fat32', 'fat16', 'ntfs'].includes(fs) ? (d.rotulo === 'gpt' ? 'ms' : fs === 'ntfs' ? 'ms' : 'fat32') : 'linux';
          d.parts.push({ n: num, ini, fim, tipo, nome: d.rotulo === 'gpt' ? nome : '', puuid: novoUuid() });
          informar();
          break;
        }
        case 'rm': {
          const n = +(yield* pedir('Partition number? '));
          const p = d.parts.find(x => x.n === n);
          if (!p) { w(`Error: Partition doesn't exist.\n`); if (modoArgs) return 1; break; }
          if (emUsoDev(sh, devDe(d, p))) { w(`Error: Partition ${devDe(d, p)} is being used. You must unmount it before you modify it with Parted.\n`); return 1; }
          d.parts = d.parts.filter(x => x !== p && !(p.tipo === 'ext' && x.n >= 5));
          informar();
          break;
        }
        case 'name': {
          const n = +(yield* pedir('Partition number? '));
          const p = d.parts.find(x => x.n === n);
          const nome = yield* pedir('Partition name?  []? ');
          if (!p) { w(`Error: Partition doesn't exist.\n`); break; }
          if (d.rotulo !== 'gpt') { w('Error: msdos disk labels do not support partition names.\n'); break; }
          p.nome = nome || '';
          break;
        }
        case 'set': {
          const n = +(yield* pedir('Partition number? '));
          const flag = yield* pedir('Flag to Invert? ');
          const estado = yield* pedir('New state?  [on]/off? ');
          const p = d.parts.find(x => x.n === n);
          if (!p) { w(`Error: Partition doesn't exist.\n`); break; }
          const on = estado !== 'off';
          const mapa = { lvm: 'lvm', raid: 'raid', swap: 'swap', esp: 'efi' };
          if (flag === 'boot' && d.rotulo === 'dos') p.boot = on;
          else if (flag === 'boot' || mapa[flag]) p.tipo = on ? mapa[flag] || 'efi' : 'linux';
          else { w(`parted: invalid token: ${flag}\n`); break; }
          informar();
          break;
        }
        default: w(`parted: invalid token: ${c}\n`); if (modoArgs) return 1;
      }
    }
  }
  CMD.parted = (sh, a) => {
    let args = a.slice(1), script = false, lista = false;
    const resto = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-s' || x === '--script') script = true;
      else if (x === '-l' || x === '--list') lista = true;
      else if (x === '-a' || x === '--align') i++;
      else if (/^--align=/.test(x)) { /* ignorado */ }
      else resto.push(x);
    }
    const aviso = sh._root ? '' : 'WARNING: You are not superuser.  Watch out for permissions.\n';
    if (lista) {
      if (!sh._root) return { erro: aviso };
      return { saida: Object.values(sh.discos).map(d => (d.rotulo ? '' : `Error: /dev/${d.nome}: unrecognised disk label\n`) + partedPrint(d, null)).join('\n') + '\n' };
    }
    let dev = '/dev/sda';
    if (resto[0] && resto[0].startsWith('/dev/')) dev = resto.shift();
    const d = sh.discos[dev];
    if (!d) return { erro: aviso + `Error: Could not stat device ${dev} - No such file or directory.\n`, status: 1 };
    if (!sh._root) return { erro: aviso + `Error: Error opening ${dev}: Permission denied\n`, status: 1 };
    const r = iniciarPrograma(sh, io => progParted(sh, d, io, resto, script));
    /* o parted escreve os erros em stderr */
    if (r.status && !sh.dialogo) return { erro: r.saida, status: r.status };
    return r;
  };

  CMD.partprobe = (sh, a) => {
    if (!sh._root) return { erro: `Error: Error opening ${a[1] || '/dev/sda'}: Permission denied\n`, status: 1 };
    const alvo = a.slice(1).filter(x => !x.startsWith('-'));
    (alvo.length ? alvo : Object.keys(sh.discos)).forEach(x => { const d = sh.discos[x]; if (d) d.kparts = clonarParts(d.parts); });
    return {};
  };

  /* ---------------------------------------------------------- mkfs ---- */
  function lerOpcoes(args, comValor) {
    const o = {}, pos = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (/^-[A-Za-z]/.test(x)) {
        const f = x[1];
        if (comValor.includes(f)) o[f] = x.length > 2 ? x.slice(2) : args[++i];
        else for (const ch of x.slice(1)) o[ch] = (o[ch] || 0) + 1;
      } else pos.push(x);
    }
    return { o, dev: pos[0] };
  }
  const agoraTxt = () => { const s = new Date().toString().split(' '); return `${s[0]} ${s[1]} ${s[2].replace(/^0/, ' ')} ${s[4]} ${s[3]}`; };
  function marcarFs(sh, r, info) {
    if (!r.p) { r.d.rotulo = null; r.d.parts = []; r.d.kparts = []; r.d.assin = {}; }
    r.d.assin[r.ini] = { criado: agoraTxt(), ...info };
  }
  const GRUPOS_BACKUP = n => { const g = []; for (let i = 1; i < n; i++) { if (i === 1 || [3, 5, 7].some(b => { let x = b; while (x < i) x *= b; return x === i; })) g.push(i); } return g; };
  function journal(blocos) {
    if (blocos < 2048) return 0;
    for (const [lim, j] of [[32768, 1024], [262144, 4096], [524288, 8192], [4194304, 16384], [8388608, 32768], [16777216, 65536], [33554432, 131072]])
      if (blocos < lim) return j;
    return 262144;
  }

  function* progMke2fs(sh, io, prog, tipo, o, dev) {
    const w = s => { io.out += s; };
    w('mke2fs 1.46.5 (30-Dec-2021)\n');
    const r = localizarDev(sh, dev);
    if (!sh._root) { w(`${prog}: Permission denied while trying to determine filesystem size\n`); return 1; }
    if (!r) { w(`The file ${dev} does not exist and no size was specified.\n`); return 1; }
    if (emUsoDev(sh, dev)) { w(sh.montagens[dev] ? `${dev} is mounted; will not make a filesystem here!\n` : `${dev} is apparently in use by the system; will not make a filesystem here!\n`); return 1; }
    if (!o.F && !o.n) {
      const velho = r.d.assin[r.ini];
      let pergunta = null;
      if (!r.p && r.d.rotulo) pergunta = `Found a ${r.d.rotulo} partition table in ${dev}\n`;
      else if (velho) pergunta = `${dev} contains a ${velho.tipo} file system${velho.label ? ` labelled '${velho.label}'` : ''}\n` + (velho.criado ? `\tcreated on ${velho.criado}\n` : '');
      if (pergunta) {
        w(pergunta);
        if (!/^y/i.test((yield 'Proceed anyway? (y,N) ').trim())) return 1;
      }
    }
    const bs = +(o.b || (r.bytes < 512 * MiB ? 1024 : 4096));
    const blocos = Math.floor(r.bytes / bs);
    const ratio = r.bytes < 512 * MiB ? 4096 : 16384;
    const porGrupo = bs * 8;
    const grupos = Math.ceil(blocos / porGrupo);
    const inodes = Math.ceil(Math.floor(r.bytes / ratio) / grupos / 8) * 8 * grupos;
    const uuid = novoUuid();
    if (o.n) {
      /* -n: só mostra o que FARIA (inclusive onde ficam os superblocos de backup) */
      w(`Creating filesystem with ${blocos} ${bs / 1024}k blocks and ${inodes} inodes\nFilesystem UUID: ${uuid}\n`);
      const bk = GRUPOS_BACKUP(grupos).map(g => g * porGrupo + (bs === 1024 ? 1 : 0));
      if (bk.length) w('Superblock backups stored on blocks: \n\t' + bk.join(', ') + '\n\n');
      return 0;
    }
    if (!o.q) {
      w(`Creating filesystem with ${blocos} ${bs / 1024}k blocks and ${inodes} inodes\nFilesystem UUID: ${uuid}\n`);
      const bk = GRUPOS_BACKUP(grupos).map(g => g * porGrupo + (bs === 1024 ? 1 : 0));
      if (bk.length && !o.n) {
        let txt = '', linha = '';
        bk.forEach((b, i) => {
          const pedaco = b + (i < bk.length - 1 ? ', ' : '');
          if (linha.length + pedaco.length > 72) { txt += linha + '\n\t'; linha = ''; }
          linha += pedaco;
        });
        w('Superblock backups stored on blocks: \n\t' + txt + linha + '\n');
      }
      w('\nAllocating group tables: done                            \nWriting inode tables: done                            \n');
      if (tipo !== 'ext2') w(`Creating journal (${journal(blocos)} blocks): done\n`);
      w('Writing superblocks and filesystem accounting information: done\n\n');
    }
    marcarFs(sh, r, extNovo(r.bytes, tipo, { uuid, label: o.L || '', bs, reservPct: o.m != null ? +o.m : 5 }));
    return 0;
  }
  function mke2fs(sh, a, tipoPadrao) {
    const prog = a[0];
    const { o, dev } = lerOpcoes(a.slice(1), 'tLbNmTOEIiUl');
    if (!dev) return { erro: `Usage: ${prog} [-c|-l filename] [-b block-size] [-C cluster-size]\n\t[-i bytes-per-inode] [-I inode-size] [-J journal-options]\n\t[-L volume-label] [-m reserved-blocks-percentage] [-t fs-type] [-F] [-q] device\n`, status: 1 };
    let tipo = o.t || tipoPadrao;
    if (o.j && tipo === 'ext2') tipo = 'ext3';
    if (!['ext2', 'ext3', 'ext4'].includes(tipo)) return { erro: `mke2fs 1.46.5 (30-Dec-2021)\n\nYour mke2fs.conf file does not define the ${tipo} filesystem type.\nAborting...\n`, status: 1 };
    const r = iniciarPrograma(sh, io => progMke2fs(sh, io, prog, tipo, o, dev));
    if (r.status) return { erro: r.saida, status: r.status };
    return r;
  }
  CMD.mke2fs = (sh, a) => mke2fs(sh, a, 'ext2');
  CMD['mkfs.ext2'] = (sh, a) => mke2fs(sh, a, 'ext2');
  CMD['mkfs.ext3'] = (sh, a) => mke2fs(sh, a, 'ext3');
  CMD['mkfs.ext4'] = (sh, a) => mke2fs(sh, a, 'ext4');

  /* pré-checagens comuns a xfs, btrfs, vfat, exfat */
  function alvoFs(sh, prog, dev, msgRoot) {
    if (!dev) return { erro: `${prog}: no device specified\n`, status: 1 };
    if (!sh._root) return { erro: msgRoot, status: 1 };
    const r = localizarDev(sh, dev);
    if (!r) return { erro: `${prog}: cannot open ${dev}: No such file or directory\n`, status: 1 };
    if (emUsoDev(sh, dev)) return { erro: `${prog}: ${dev} contains a mounted filesystem\n`, status: 1 };
    return { r };
  }
  CMD['mkfs.xfs'] = (sh, a) => {
    const { o, dev } = lerOpcoes(a.slice(1), 'Lbdilmnrs');
    const x = alvoFs(sh, 'mkfs.xfs', dev, `mkfs.xfs: cannot open ${dev}: Permission denied\n`);
    if (!x.r) return x;
    const r = x.r, velho = r.d.assin[r.ini];
    if (!o.f && !r.p && r.d.rotulo) return { erro: `mkfs.xfs: ${dev} appears to contain a partition table (${r.d.rotulo}).\nmkfs.xfs: Use the -f option to force overwrite.\n`, status: 1 };
    if (!o.f && velho) return { erro: `mkfs.xfs: ${dev} appears to contain an existing filesystem (${velho.tipo}).\nmkfs.xfs: Use the -f option to force overwrite.\n`, status: 1 };
    if (r.bytes < 300 * MiB) return { erro: 'Filesystem must be larger than 300MB.\n', status: 1 };
    const blocos = Math.floor(r.bytes / 4096), ag = Math.ceil(blocos / 4);
    marcarFs(sh, r, { tipo: 'xfs', uuid: novoUuid(), label: o.L || '', ver: '' });
    return { saida:
      `meta-data=${dev.padEnd(22)} isize=512    agcount=4, agsize=${ag} blks\n` +
      '         =                       sectsz=4096  attr=2, projid32bit=1\n' +
      '         =                       crc=1        finobt=1, sparse=1, rmapbt=0\n' +
      '         =                       reflink=1    bigtime=0 inobtcount=0\n' +
      `data     =                       bsize=4096   blocks=${blocos}, imaxpct=25\n` +
      '         =                       sunit=0      swidth=0 blks\n' +
      'naming   =version 2              bsize=4096   ascii-ci=0, ftype=1\n' +
      `log      =internal log           bsize=4096   blocks=${Math.max(2560, Math.floor(blocos / 512))}, version=2\n` +
      '         =                       sectsz=4096  sunit=1 blks, lazy-count=1\n' +
      'realtime =none                   extsz=4096   blocks=0, rtextents=0\n' };
  };
  CMD['mkfs.btrfs'] = (sh, a) => {
    const { o, dev } = lerOpcoes(a.slice(1), 'Lbdmn');
    const x = alvoFs(sh, 'mkfs.btrfs', dev, `ERROR: unable to open ${dev}: Permission denied\n`);
    if (!x.r) return x;
    const r = x.r, velho = r.d.assin[r.ini];
    if (!o.f && velho) return { erro: `ERROR: ${dev} appears to contain an existing filesystem (${velho.tipo})\nERROR: use the -f option to force overwrite of ${dev}\n`, status: 1 };
    const uuid = novoUuid();
    marcarFs(sh, r, { tipo: 'btrfs', uuid, label: o.L || '', ver: '' });
    return { saida: `btrfs-progs v5.16.2\nSee http://btrfs.wiki.kernel.org for more information.\n\nNOTE: several default settings have changed in version 5.15, please make sure\n      this does not affect your deployments:\n      - DUP for metadata (-m dup)\n      - enabled no-holes (-O no-holes)\n      - enabled free-space-tree (-R free-space-tree)\n\nLabel:              ${o.L || '(null)'}\nUUID:               ${uuid}\nNode size:          16384\nSector size:        4096\nFilesystem size:    ${humano(r.bytes, true).replace(' ', '')}\nBlock group profiles:\n  Data:             single            8.00MiB\n  Metadata:         DUP             256.00MiB\n  System:           DUP               8.00MiB\nSSD detected:       no\nZoned device:       no\nIncompat features:  extref, skinny-metadata, no-holes\nRuntime features:   free-space-tree\nChecksum:           crc32c\nNumber of devices:  1\nDevices:\n   ID        SIZE  PATH\n    1    ${humano(r.bytes, true).replace(' ', '').padStart(8)}  ${dev}\n\n` };
  };
  function mkvfat(sh, a) {
    const { o, dev } = lerOpcoes(a.slice(1), 'FnSscCfhiLrR');
    const cab = 'mkfs.fat 4.2 (2021-01-31)\n';
    const x = alvoFs(sh, 'mkfs.fat', dev, cab + `mkfs.fat: unable to open ${dev}: Permission denied\n`);
    if (!x.r) return x;
    const r = x.r;
    if (!r.p && r.d.rotulo && !o.I) return { erro: cab + `mkfs.fat: Partitions or virtual mappings on device '${dev}', not making filesystem (use -I to override)\n`, status: 1 };
    const fat = o.F ? String(o.F) : r.bytes > 512 * MiB ? '32' : '16';
    if (!['12', '16', '32'].includes(fat)) return { erro: cab + 'mkfs.fat: Invalid FAT type\n', status: 1 };
    marcarFs(sh, r, { tipo: 'vfat', uuid: (hex(4) + '-' + hex(4)).toUpperCase(), label: o.n ? o.n.toUpperCase() : '', ver: 'FAT' + fat });
    return { saida: cab };
  }
  CMD['mkfs.vfat'] = mkvfat; CMD['mkfs.fat'] = mkvfat; CMD['mkfs.msdos'] = mkvfat; CMD.mkdosfs = mkvfat;
  CMD['mkfs.exfat'] = (sh, a) => {
    const { o, dev } = lerOpcoes(a.slice(1), 'Lncbs');
    const cab = 'exfatprogs version : 1.1.3\n';
    const x = alvoFs(sh, 'mkfs.exfat', dev, cab + `open failed : ${dev}, Permission denied\n`);
    if (!x.r) return x;
    marcarFs(sh, x.r, { tipo: 'exfat', uuid: (hex(4) + '-' + hex(4)).toUpperCase(), label: o.L || o.n || '', ver: '1.0' });
    return { saida: cab + `Creating exFAT filesystem(${dev}, cluster size=131072)\n\nWriting volume boot record: done\nWriting backup volume boot record: done\nFat table creation: done\nAllocation bitmap creation: done\nUpcase table creation: done\nWriting root directory entry: done\nSynchronizing...\n\nexFAT format complete!\n` };
  };
  const MKFS_TIPOS = ['ext2', 'ext3', 'ext4', 'xfs', 'btrfs', 'vfat', 'fat', 'msdos', 'exfat'];
  CMD.mkfs = (sh, a) => {
    const args = a.slice(1);
    let tipo = 'ext2';
    const resto = [];
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-t' || args[i] === '--type') tipo = args[++i];
      else if (/^-t./.test(args[i])) tipo = args[i].slice(2);
      else if (/^--type=/.test(args[i])) tipo = args[i].slice(7);
      else if (args[i] === '-V' || args[i] === '--verbose') { /* ignorado */ }
      else resto.push(args[i]);
    }
    if (!resto.length) return { erro: 'Usage:\n mkfs [options] [-t <type>] [fs-options] <device> [<size>]\n', status: 1 };
    if (!MKFS_TIPOS.includes(tipo)) return { erro: `mkfs: failed to execute mkfs.${tipo}: No such file or directory\n`, status: 1 };
    return CMD['mkfs.' + tipo](sh, ['mkfs.' + tipo, ...resto]);
  };

  /* ---------------------------------------------------------- swap ---- */
  CMD.mkswap = (sh, a) => {
    const { o, dev: dev0 } = lerOpcoes(a.slice(1), 'LUpe');
    const dev = dev0 && canonDev(sh, dev0);
    if (!dev) return { erro: 'mkswap: no device specified\nTry \'mkswap --help\' for more information.\n', status: 1 };
    if (!sh._root) return { erro: `mkswap: cannot open ${dev}: Permission denied\n`, status: 1 };
    const r = localizarDev(sh, dev);
    if (!r) return { erro: `mkswap: cannot open ${dev}: No such file or directory\n`, status: 1 };
    if (sh.montagens[dev]) return { erro: `mkswap: error: ${dev} is mounted; will not make swapspace\n`, status: 1 };
    if (sh.swaps.includes(dev)) return { erro: `mkswap: ${dev}: error: ${dev} is in use; will not make swapspace\n`, status: 1 };
    let erro = '';
    const velho = r.d.assin[r.ini];
    if (velho && velho.tipo !== 'swap') erro = `mkswap: ${dev}: warning: wiping old ${velho.tipo} signature.\n`;
    const uuid = novoUuid(), util = r.bytes - 4096;
    marcarFs(sh, r, { tipo: 'swap', uuid, label: o.L || '', ver: '1' });
    return { saida: `Setting up swapspace version 1, size = ${humano(util, true)} (${util} bytes)\n${o.L ? `LABEL=${o.L}` : 'no label'}, UUID=${uuid}\n`, erro };
  };
  const swapKiB = (sh, dev) => Math.floor((localizarDev(sh, dev).bytes - 4096) / 1024);
  function listaSwaps(sh) {
    return [{ nome: '/swap.img', tipo: 'file', kib: MEM.swap, prio: -2 },
      ...sh.swaps.map((x, i) => ({ nome: x, tipo: 'partition', kib: swapKiB(sh, x), prio: -3 - i }))];
  }
  CMD.swapon = (sh, a) => {
    const args = a.slice(1);
    if (!args.length || args.includes('--show')) {
      const l = listaSwaps(sh);
      return { saida: tabelaTxt(['NAME', 'TYPE', 'SIZE', 'USED', 'PRIO'], l.map(s => [s.nome, s.tipo, humano(s.kib * 1024), '0B', s.prio]), ['e', 'e', 'd', 'd', 'd']) };
    }
    if (args.includes('-s') || args.includes('--summary'))
      return { saida: 'Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n' + listaSwaps(sh).map(s => `${s.nome.padEnd(40)}${s.tipo}\t${s.kib}\t\t0\t\t${s.prio}`).join('\n') + '\n' };
    if (args.includes('-a')) return sh._root ? {} : { erro: 'swapon: cannot open /etc/fstab: Permission denied\n', status: 1 };
    const dev = canonDev(sh, args.filter(x => !x.startsWith('-')).pop());
    if (!sh._root) return { erro: `swapon: ${dev}: swapon failed: Operation not permitted\n`, status: 255 };
    if (!localizarDev(sh, dev)) return { erro: `swapon: cannot open ${dev}: No such file or directory\n`, status: 255 };
    if (sh.swaps.includes(dev)) return { erro: `swapon: ${dev}: swapon failed: Device or resource busy\n`, status: 255 };
    const f = assinDe(sh, dev);
    if (!f || f.tipo !== 'swap') return { erro: `swapon: ${dev}: read swap header failed.\n`, status: 255 };
    sh.swaps.push(dev);
    return {};
  };
  CMD.swapoff = (sh, a) => {
    const dev = canonDev(sh, a.slice(1).filter(x => !x.startsWith('-')).pop());
    if (a.includes('-a')) { if (sh._root) sh.swaps.length = 0; return {}; }
    if (!dev) return { erro: 'swapoff: bad usage\n', status: 1 };
    if (!sh._root) return { erro: `swapoff: ${dev}: swapoff failed: Operation not permitted\n`, status: 255 };
    if (!sh.swaps.includes(dev)) return { erro: `swapoff: ${dev}: swapoff failed: Invalid argument\n`, status: 255 };
    sh.swaps.splice(sh.swaps.indexOf(dev), 1);
    return {};
  };

  /* ------------------------------------------------- lsblk / blkid ---- */
  const MONT_USO = { '/': ['23.5G', '16%'], '/boot/efi': ['505.8M', '2%'] };
  function linhasBlk(sh, filtro) {
    const out = [];
    Object.keys(sh.discos).sort().forEach(k => {
      const d = sh.discos[k];
      if (filtro.length && !filtro.some(f => f === k || f.startsWith(k))) return;
      const soParte = filtro.find(f => f !== k && f.startsWith(k));
      const ps = d.kparts.slice().sort((a, b) => a.n - b.n);
      const reg = (dev, nome, min, bytes, tipo, ini) => {
        const f = d.assin[ini] && !(ini === 0 && d.rotulo) ? d.assin[ini] : null;
        const mp = sh.montagens[dev] || (sh.swaps.includes(dev) ? '[SWAP]' : '');
        return { NAME: nome, PATH: dev, 'MAJ:MIN': `${String(d.maj).padStart(3)}:${min}`, RM: '0', SIZE: humano(bytes), RO: '0', TYPE: tipo,
          MOUNTPOINT: mp, MOUNTPOINTS: mp, FSTYPE: f ? f.tipo : '', FSVER: f ? f.ver || '' : '', LABEL: f ? f.label : '', UUID: f ? f.uuid : '',
          FSAVAIL: MONT_USO[mp] ? MONT_USO[mp][0] : '', 'FSUSE%': MONT_USO[mp] ? MONT_USO[mp][1] : '' };
      };
      if (soParte) {
        const r = localizarDev(sh, soParte);
        if (r && r.p) out.push(reg(soParte, `${d.nome}${r.p.n}`, d.min + r.p.n, r.bytes, 'part', r.ini));
        return;
      }
      out.push(reg(k, d.nome, d.min, d.setores * SETOR, 'disk', 0));
      out.push(...linhasLvmBlk(sh, k, ''));
      ps.forEach((p, i) => {
        out.push({ ...reg(devDe(d, p), `${i === ps.length - 1 ? '└─' : '├─'}${d.nome}${p.n}`, d.min + p.n, p.tipo === 'ext' ? KiB : bytesP(p), 'part', p.ini) });
        out.push(...linhasLvmBlk(sh, devDe(d, p), i === ps.length - 1 ? '  ' : '│ '));
      });
    });
    return out;
  }
  CMD.lsblk = (sh, a) => {
    const args = a.slice(1);
    let cols = ['NAME', 'MAJ:MIN', 'RM', 'SIZE', 'RO', 'TYPE', 'MOUNTPOINTS'];
    const devs = [];
    let caminho = false;
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-f' || x === '--fs') cols = ['NAME', 'FSTYPE', 'FSVER', 'LABEL', 'UUID', 'FSAVAIL', 'FSUSE%', 'MOUNTPOINTS'];
      else if (x === '-o' || x === '--output') cols = (args[++i] || '').toUpperCase().split(',');
      else if (/^--output=/.test(x)) cols = x.slice(9).toUpperCase().split(',');
      else if (x === '-p' || x === '--paths') caminho = true;
      else if (x.startsWith('-')) { /* -a etc. */ }
      else devs.push(x);
    }
    for (const d of devs) if (!localizarDev(sh, d)) return { erro: `lsblk: ${d}: not a block device\n`, status: 32 };
    const ruim = cols.find(c => !['NAME', 'PATH', 'MAJ:MIN', 'RM', 'SIZE', 'RO', 'TYPE', 'MOUNTPOINT', 'MOUNTPOINTS', 'FSTYPE', 'FSVER', 'LABEL', 'UUID', 'FSAVAIL', 'FSUSE%'].includes(c));
    if (ruim) return { erro: `lsblk: unknown column: ${ruim}\n`, status: 1 };
    const linhas = linhasBlk(sh, devs).map(r => cols.map(c => c === 'NAME' && caminho ? r.NAME.replace(/sd\w+$/, m => '/dev/' + m) : r[c]));
    const dir = ['RM', 'SIZE', 'RO', 'FSAVAIL', 'FSUSE%'];
    return { saida: tabelaTxt(cols, linhas, cols.map(c => dir.includes(c) ? 'd' : 'e')) };
  };
  /* 104.3: -L rótulo / -U uuid devolvem o dispositivo; -s TAG e -o value|device|export filtram */
  CMD.blkid = (sh, a) => {
    const args = a.slice(1), tags = [];
    let formato = 'full';
    const devs = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-L' || x === '-U') { const d = resolverFonte(sh, (x === '-L' ? 'LABEL=' : 'UUID=') + (args[++i] || '')); return d ? { saida: d + '\n' } : { status: 2 }; }
      else if (x === '-s' || x === '--match-tag') tags.push(args[++i]);
      else if (x === '-o' || x === '--output') formato = args[++i];
      else if (!x.startsWith('-')) devs.push(x);
    }
    if (tags.length || formato !== 'full') {
      const r = blkidBase(sh, ['blkid'].concat(devs));
      let saida = '';
      r.saida.split('\n').filter(Boolean).forEach(l => {
        const dev = l.slice(0, l.indexOf(':'));
        const pares = [...l.matchAll(/(\w+)="([^"]*)"/g)].filter(m => !tags.length || tags.includes(m[1]));
        if (formato === 'device') saida += dev + '\n';
        else if (formato === 'value') pares.forEach(m => { saida += m[2] + '\n'; });
        else if (formato === 'export') saida += `DEVNAME=${dev}\n` + pares.map(m => `${m[1]}=${m[2]}\n`).join('') + '\n';
        else if (pares.length) saida += `${dev}: ${pares.map(m => `${m[1]}="${m[2]}"`).join(' ')}\n`;
      });
      return { saida, status: saida ? 0 : 2 };
    }
    return blkidBase(sh, ['blkid'].concat(devs));
  };
  function blkidBase(sh, a) {
    const devs = a.slice(1).filter(x => !x.startsWith('-'));
    const todos = [];
    Object.keys(sh.discos).sort().forEach(k => {
      const d = sh.discos[k];
      if (d.assin[0] && !d.rotulo) todos.push(k);
      d.kparts.slice().sort((x, y) => x.n - y.n).forEach(p => todos.push(devDe(d, p)));
    });
    const lista = devs.length ? devs : todos;
    let saida = '';
    lista.forEach(dev => {
      const r = localizarDev(sh, dev);
      if (!r) return;
      const f = r.d.assin[r.ini];
      const attrs = [];
      if (f) {
        if (f.label) attrs.push(`LABEL="${f.label}"`);
        attrs.push(`UUID="${f.uuid}"`);
        if (['ext2', 'ext3', 'ext4', 'xfs'].includes(f.tipo)) attrs.push('BLOCK_SIZE="4096"');
        if (f.tipo === 'vfat') attrs.push('BLOCK_SIZE="512"');
        attrs.push(`TYPE="${f.tipo}"`);
      }
      if (r.p) {
        if (r.d.rotulo === 'gpt' && r.p.nome) attrs.push(`PARTLABEL="${r.p.nome}"`);
        attrs.push(`PARTUUID="${r.d.rotulo === 'gpt' ? r.p.puuid : r.d.id.slice(2) + '-0' + r.p.n}"`);
      }
      if (!f && !devs.length) return;
      if (attrs.length) saida += `${dev}: ${attrs.join(' ')}\n`;
    });
    return { saida, status: saida ? 0 : 2 };
  }

  /* /proc/partitions e /proc/swaps: gerados na hora */
  function procPartitions(sh) {
    let s = 'major minor  #blocks  name\n\n';
    Object.keys(sh.discos).sort().forEach(k => {
      const d = sh.discos[k];
      s += `${String(d.maj).padStart(4)}  ${String(d.min).padStart(8)} ${String(d.setores / 2).padStart(10)} ${d.nome}\n`;
      d.kparts.slice().sort((a, b) => a.n - b.n).forEach(p => { s += `${String(d.maj).padStart(4)}  ${String(d.min + p.n).padStart(8)} ${String(p.tipo === 'ext' ? 1 : bytesP(p) / 1024).padStart(10)} ${d.nome}${p.n}\n`; });
    });
    return s;
  }
  function procSwaps(sh) {
    return 'Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n' + listaSwaps(sh).map(s => `${s.nome.padEnd(40)}${s.tipo}\t${s.kib}\t\t0\t\t${s.prio}`).join('\n') + '\n';
  }

  /* ======================= 104.2: integridade dos sistemas de arquivos == */
  /* Cada assinatura ext* ganha os campos do superbloco (garantirExt): blocos,
     inodes, contagem de montagens, intervalo, % reservado, estado, `problemas`
     (o que o e2fsck vai encontrar) e `arquivos` (o conteúdo, injetado em sh.fs
     enquanto montado). XFS: `logSujo` (exige montar/desmontar antes do
     xfs_repair), `problemas`, `frag`. Shell.ambiente(sh, '104.2') monta o
     cenário do lab sem passar pelo histórico. */
  const FEAT = {
    ext2: ['ext_attr', 'resize_inode', 'dir_index', 'filetype', 'sparse_super', 'large_file'],
    ext3: ['has_journal', 'ext_attr', 'resize_inode', 'dir_index', 'filetype', 'sparse_super', 'large_file'],
    ext4: ['has_journal', 'ext_attr', 'resize_inode', 'dir_index', 'filetype', 'extent', '64bit', 'flex_bg', 'sparse_super', 'large_file', 'huge_file', 'dir_nlink', 'extra_isize', 'metadata_csum']
  };
  const ehExt = f => !!f && ['ext2', 'ext3', 'ext4'].includes(f.tipo);
  function extNovo(bytes, tipo, extra) {
    const bs = (extra && extra.bs) || (bytes < 512 * MiB ? 1024 : 4096);
    const blocos = Math.floor(bytes / bs), porGrupo = bs * 8, grupos = Math.ceil(blocos / porGrupo);
    const ratio = bytes < 512 * MiB ? 4096 : 16384;
    const inodes = Math.ceil(Math.floor(bytes / ratio) / grupos / 8) * 8 * grupos;
    const agora = agoraTxt();
    return { tipo, uuid: novoUuid(), label: '', ver: '1.0', criado: agora, bs, blocos, inodes, grupos, porGrupo,
      reservPct: 5, montagens: 0, maxMont: -1, intervalo: 0, errosComport: 'Continue', estado: 'clean',
      problemas: [], features: FEAT[tipo].slice(), arquivos: { 'lost+found': { dir: true } },
      ultimaCheck: agora, ultimaMont: 'n/a', ultimoDir: '<not available>', ...(extra || {}) };
  }
  function garantirExt(f, bytes) {
    if (ehExt(f) && !f.blocos) {
      const base = extNovo(bytes, f.tipo, {});
      Object.keys(base).forEach(k => { if (f[k] === undefined || k === 'features') f[k] = f[k] || base[k]; });
    }
    return f;
  }
  const tamArq = e => e.tam != null ? e.tam : new TextEncoder().encode(e.conteudo || '').length;
  const kibArq = e => Math.ceil(tamArq(e) / 4096) * 4;
  function usoExt(f) {
    const arqs = Object.values(f.arquivos || {});
    const blocosArq = arqs.reduce((t, e) => t + (e.dir ? 1 : Math.ceil(tamArq(e) / f.bs)), 0);
    return { blocos: Math.ceil(f.blocos * 0.0352) + blocosArq, inodes: 11 + arqs.filter(e => !e.dir || true).length - 1 };
  }

  /* ----------------------------------------------- mount / umount ---- */
  const MONT_BASE = [
    ['tmpfs', 'tmpfs', '/run', 802944, 1212, 200736, 845],
    ['/dev/sda2', 'ext4', '/', 30787492, 4562340, 1966080, 187654],
    ['tmpfs', 'tmpfs', '/dev/shm', 4014708, 0, 1003677, 1],
    ['tmpfs', 'tmpfs', '/run/lock', 5120, 0, 1003677, 3],
    ['/dev/sda1', 'vfat', '/boot/efi', 523248, 5364, 0, 0],
    ['tmpfs', 'tmpfs', '/run/user/1000', 802940, 4, 200735, 25]
  ];
  function montar(sh, dev, dir) {
    const f = assinDe(sh, dev);
    /* o que já existia no diretório fica ESCONDIDO (não apagado) até desmontar */
    const ocult = {};
    Object.keys(sh.fs).filter(k => k.startsWith(dir + '/')).forEach(k => { ocult[k] = sh.fs[k]; delete sh.fs[k]; });
    (sh._ocultos = sh._ocultos || {})[dir] = ocult;
    sh.montagens[dev] = dir;
    (sh.optMont = sh.optMont || {})[dev] = opcoesEfetivas([], f && f.tipo);
    (sh.montDesde = sh.montDesde || {})[dev] = Date.now();
    (sh.ordemMont = sh.ordemMont || []).push(dev);
    Object.entries(f.arquivos || {}).forEach(([rel, e]) => {
      sh.fs[dir + '/' + rel] = e.dir ? { dir: true } : { conteudo: e.conteudo || '', tam: e.tam };
    });
    if (ehExt(f)) { f.montagens++; f.ultimaMont = agoraTxt(); f.ultimoDir = dir; }
    if (f.tipo === 'xfs') f.logSujo = false;      // montar reaplica o log
  }
  function desmontar(sh, dev) {
    const dir = sh.montagens[dev], f = assinDe(sh, dev);
    const arq = {};
    Object.keys(sh.fs).filter(k => k.startsWith(dir + '/')).forEach(k => {
      const e = sh.fs[k];
      arq[k.slice(dir.length + 1)] = e.dir ? { dir: true } : { conteudo: e.conteudo, tam: e.tam };
      delete sh.fs[k];
    });
    if (f) f.arquivos = arq;
    Object.assign(sh.fs, (sh._ocultos || {})[dir] || {});
    if (sh._ocultos) delete sh._ocultos[dir];
    delete sh.montagens[dev];
    if (sh.optMont) delete sh.optMont[dev];
    if (sh.montUser) delete sh.montUser[dev];
    sh.ordemMont = (sh.ordemMont || []).filter(x => x !== dev);
  }
  /* ========================== 104.3: montagem e desmontagem ========== */
  /* /etc/fstab de verdade (UUIDs dos discos deste shell), resolução de
     UUID=/LABEL=/by-uuid, opções efetivas (ro, user ⇒ nosuid,nodev,noexec…),
     mount -a/-v, remount, montagem por usuário comum, arquivos escondidos sob o
     ponto de montagem, /proc/mounts, findmnt, systemd-escape e systemctl para
     unidades .mount (arquivo em /etc/systemd/system ou geradas do fstab). */
  const FSTAB_CAB = "# /etc/fstab: static file system information.\n#\n# Use 'blkid' to print the universally unique identifier for a\n" +
    '# device; this may be used with UUID= as a more robust way to name devices\n# that works even if disks are added and removed. See fstab(5).\n#\n' +
    '# <file system> <mount point>   <type>  <options>       <dump>  <pass>\n';
  function fstabInicial(sh) {
    const a = sh.discos['/dev/sda'].assin;
    return FSTAB_CAB + `# / was on /dev/sda2 during installation\nUUID=${a[1050624].uuid} /               ext4    errors=remount-ro 0       1\n` +
      `# /boot/efi was on /dev/sda1 during installation\nUUID=${a[2048].uuid}  /boot/efi       vfat    umask=0077      0       1\n`;
  }
  function lerFstab(sh, texto) {
    const t = texto != null ? texto : ((sh.fs['/etc/fstab'] || {}).conteudo || '');
    const ent = [], erros = [];
    t.split('\n').forEach((l, i) => {
      if (/^\s*(#|$)/.test(l)) return;
      const c = l.trim().split(/\s+/);
      if (c.length < 2) { erros.push(`mount: /etc/fstab: parse error at line ${i + 1} -- ignored\n`); return; }
      ent.push({ src: c[0], dir: c[1], tipo: c[2] || 'auto', opts: c[3] || 'defaults', dump: c[4] || '0', pass: c[5] || '0', n: i + 1 });
    });
    return { ent, erros };
  }
  function todosDevs(sh) {
    const l = [];
    Object.keys(sh.discos).sort().forEach(k => { const d = sh.discos[k]; d.kparts.slice().sort((x, y) => x.n - y.n).forEach(p => l.push(devDe(d, p))); });
    return l;
  }
  /* UUID=…, LABEL=…, PARTUUID=…, /dev/disk/by-(uuid|label)/… → /dev/sdXN (ou null) */
  function resolverFonte(sh, src) {
    const m = String(src).match(/^(UUID|LABEL|PARTUUID)=["']?([^"']*)["']?$/i) || String(src).match(/^\/dev\/disk\/by-(uuid|label|partuuid)\/(.+)$/);
    if (!m) return src;
    const campo = m[1].toUpperCase(), val = m[2];
    return todosDevs(sh).find(dev => {
      const r = localizarDev(sh, dev), f = r.d.assin[r.ini];
      if (campo === 'PARTUUID') return r.d.rotulo === 'gpt' ? r.p.puuid === val : `${(r.d.id || '').slice(2)}-0${r.p.n}` === val;
      if (!f) return false;
      return campo === 'UUID' ? f.uuid.toLowerCase() === val.toLowerCase() : f.label === val;
    }) || null;
  }
  const EXTRAS_MONT = { xfs: 'attr2,inode64,logbufs=8,logbsize=32k,noquota',
    vfat: 'fmask=0022,dmask=0022,codepage=437,iocharset=iso8859-1,shortname=mixed,errors=remount-ro' };
  /* a lista de opções pedida → o que aparece em `mount` e /proc/mounts */
  function opcoesEfetivas(lista, tipo, uid) {
    let ro = false;
    const fl = { nosuid: false, nodev: false, noexec: false, sync: false, noatime: false };
    (lista || []).forEach(o => {
      if (o === 'ro') ro = true;
      else if (o === 'rw') ro = false;
      else if (o === 'defaults') { ro = false; fl.nosuid = fl.nodev = fl.noexec = fl.sync = false; }
      else if (o === 'user' || o === 'users' || o === 'owner') fl.nosuid = fl.nodev = fl.noexec = true;
      else if (o in fl) fl[o] = true;
      else if (o === 'exec') fl.noexec = false;
      else if (o === 'suid') fl.nosuid = false;
      else if (o === 'dev') fl.nodev = false;
      else if (o === 'async') fl.sync = false;
      else if (o === 'atime' || o === 'relatime') fl.noatime = false;
    });
    const out = [ro ? 'ro' : 'rw'];
    ['nosuid', 'nodev', 'noexec', 'sync'].forEach(k => { if (fl[k]) out.push(k); });
    out.push(fl.noatime ? 'noatime' : 'relatime');
    if (tipo === 'vfat' && uid) out.push('uid=1000,gid=1000');
    if (EXTRAS_MONT[tipo]) out.push(EXTRAS_MONT[tipo]);
    return out.join(',');
  }
  function montagemDe(sh, p) {
    let melhor = null;
    Object.keys(sh.montagens).forEach(d => {
      const dir = sh.montagens[d];
      if ((p === dir || p.startsWith(dir === '/' ? '/' : dir + '/')) && (!melhor || dir.length > sh.montagens[melhor].length)) melhor = d;
    });
    return melhor;
  }
  function fsSomenteLeitura(sh, p) {
    const d = montagemDe(sh, p);
    return !!d && ((sh.optMont || {})[d] || '').split(',')[0] === 'ro';
  }
  const escritaNegada = (sh, p) => !sh._root && /^\/(etc|usr|bin|sbin|boot|mnt|media)\//.test(p);
  const fstabMudou = sh => sh._fstabSystemd != null && (sh.fs['/etc/fstab'] || {}).conteudo !== sh._fstabSystemd;
  const DICA_FSTAB = "mount: (hint) your fstab has been modified, but systemd still uses\n       the old version; use 'systemctl daemon-reload' to reload.\n";
  const TIPOS_MONT = ['ext2', 'ext3', 'ext4', 'xfs', 'vfat', 'exfat', 'btrfs', 'ntfs', 'iso9660', 'tmpfs', 'nfs', 'cifs', 'swap'];

  function fazerMontagem(sh, dev, dirIn, tipo, opts, usuario) {
    dev = canonDev(sh, dev);
    const dir = resolver(sh, dirIn);
    if (!sh.fs[dir] || !sh.fs[dir].dir) return { erro: `mount: ${dir}: mount point does not exist.\n`, status: 32 };
    const r = localizarDev(sh, dev);
    if (!r) return { erro: `mount: ${dir}: special device ${dev} does not exist.\n`, status: 32 };
    if (sh.montagens[dev]) return { erro: `mount: ${dir}: ${dev} already mounted on ${sh.montagens[dev]}.\n`, status: 32 };
    if (tipo === 'auto') tipo = null;
    if (tipo && !TIPOS_MONT.includes(tipo)) return { erro: `mount: ${dir}: unknown filesystem type '${tipo}'.\n`, status: 32 };
    const f = r.d.assin[r.ini];
    if (f) garantirExt(f, r.bytes);
    const compat = f && (!tipo || tipo === f.tipo || (tipo === 'ext4' && ehExt(f)) || (tipo === 'ext3' && f.tipo === 'ext2'));
    if (!f || f.tipo === 'swap' || f.sbRuim || !compat)
      return { erro: `mount: ${dir}: wrong fs type, bad option, bad superblock on ${dev}, missing codepage or helper program, or other error.\n`, status: 32 };
    montar(sh, dev, dir);
    sh.optMont[dev] = opcoesEfetivas(opts, f.tipo, usuario);
    if (usuario) sh.montUser[dev] = true;
    return {};
  }
  const linhaMont = (sh, d) => `${d} on ${sh.montagens[d]} type ${assinDe(sh, d).tipo} (${sh.optMont[d]})`;
  function procMounts(sh) {
    const l = [`/dev/sda2 / ext4 ${sh.optMont['/dev/sda2']} 0 0`, 'tmpfs /run tmpfs rw,nosuid,nodev,noexec,relatime,size=802944k,mode=755 0 0',
      `/dev/sda1 /boot/efi vfat ${sh.optMont['/dev/sda1']} 0 0`];
    (sh.ordemMont || []).forEach(d => l.push(`${d} ${sh.montagens[d]} ${assinDe(sh, d).tipo} ${sh.optMont[d]} 0 0`));
    return l.join('\n') + '\n';
  }

  CMD.mount = (sh, a) => {
    const args = a.slice(1);
    let tipo = null, todos = false, verb = false;
    const opts = [], pos = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-t' || x === '--types') tipo = args[++i];
      else if (x.startsWith('--types=')) tipo = x.slice(8);
      else if (x === '-o' || x === '--options') opts.push(...String(args[++i] || '').split(',').filter(Boolean));
      else if (x.startsWith('--options=')) opts.push(...x.slice(10).split(','));
      else if (x === '-L' || x === '--label') pos.push('LABEL=' + args[++i]);
      else if (x === '-U' || x === '--uuid') pos.push('UUID=' + args[++i]);
      else if (x === '--all') todos = true;
      else if (x === '--read-only') opts.push('ro');
      else if (x === '--rw' || x === '--read-write') opts.push('rw');
      else if (x === '--verbose') verb = true;
      else if (/^-[a-zA-Z]+$/.test(x)) {
        for (const c of x.slice(1)) {
          if (c === 'a') todos = true; else if (c === 'v') verb = true;
          else if (c === 'r') opts.push('ro'); else if (c === 'w') opts.push('rw');
        }
      } else if (!x.startsWith('-')) pos.push(x);
    }
    const dica = fstabMudou(sh) ? DICA_FSTAB : '';

    /* sem argumentos: lista o que está montado */
    if (!pos.length && !todos) {
      const l = [linhaMont(sh, '/dev/sda2'), 'tmpfs on /run type tmpfs (rw,nosuid,nodev,noexec,relatime,size=802944k,mode=755)', linhaMont(sh, '/dev/sda1')];
      (sh.ordemMont || []).forEach(d => l.push(linhaMont(sh, d)));
      return { saida: l.filter(x => !tipo || x.includes(` type ${tipo} `)).join('\n') + '\n' };
    }

    /* mount -a: tudo o que está no fstab, menos noauto, swap e o que já está montado */
    if (todos) {
      if (!sh._root) return { erro: 'mount: only root can use "--all" option\n', status: 1 };
      const { ent, erros } = lerFstab(sh);
      let erro = erros.join(''), saida = '', ok = 0, falha = 0;
      ent.forEach(e => {
        const o = e.opts.split(','), rot = e.dir.padEnd(25) + ': ';
        if (e.tipo === 'swap' || e.dir === 'none' || e.dir === '/' || o.includes('noauto')) { if (verb) saida += rot + 'ignored\n'; return; }
        if (tipo && e.tipo !== tipo) return;
        const dev = resolverFonte(sh, e.src);
        if (Object.values(sh.montagens).includes(e.dir)) { if (verb) saida += rot + 'already mounted\n'; return; }
        if (!dev) { erro += `mount: ${e.dir}: can't find ${e.src}.\n`; falha++; return; }
        const r = fazerMontagem(sh, dev, e.dir, e.tipo, o, false);
        if (r.erro) { erro += r.erro; falha++; } else { ok++; if (verb) saida += rot + 'successfully mounted\n'; }
      });
      return { saida, erro: erro + dica, status: falha ? (ok ? 64 : 32) : 0 };
    }

    /* remount: muda as opções sem desmontar */
    if (opts.includes('remount')) {
      const alvo = pos[pos.length - 1], fonte = resolverFonte(sh, alvo) || alvo;
      const abs = /^\/dev\//.test(fonte) ? fonte : resolver(sh, alvo);
      const dev = sh.montagens[abs] ? abs : Object.keys(sh.montagens).find(d => sh.montagens[d] === abs);
      if (!sh._root) return { erro: `mount: ${abs}: must be superuser to use mount.\n`, status: 1 };
      if (!dev) return { erro: `mount: ${abs}: mount point not mounted or bad option.\n`, status: 32 };
      sh.optMont[dev] = opcoesEfetivas(sh.optMont[dev].split(',').concat(opts.filter(o => o !== 'remount')), (assinDe(sh, dev) || { tipo: 'ext4' }).tipo, sh.montUser[dev]);
      return { erro: dica };
    }

    /* um só argumento: o resto vem do /etc/fstab */
    if (pos.length === 1) {
      const alvo = pos[0], fonte = resolverFonte(sh, alvo), abs = resolver(sh, alvo);
      const { ent } = lerFstab(sh);
      const e = ent.find(x => x.dir.replace(/(.)\/+$/, '$1') === abs || x.src === alvo || (fonte && /^\/dev\//.test(fonte) && resolverFonte(sh, x.src) === fonte));
      if (!e) return { erro: `mount: ${/^\/dev\//.test(alvo) || /=/.test(alvo) ? alvo : abs}: can't find in /etc/fstab.\n`, status: 1 };
      const o = e.opts.split(',');
      const deUsuario = o.includes('user') || o.includes('users');
      if (!sh._root && !deUsuario) return { erro: `mount: ${e.dir}: must be superuser to use mount.\n`, status: 1 };
      const dev = resolverFonte(sh, e.src);
      if (!dev) return { erro: `mount: ${e.dir}: can't find ${e.src}.\n`, status: 32 };
      const r = fazerMontagem(sh, dev, e.dir, e.tipo, o.concat(opts), !sh._root);
      return { erro: (r.erro || '') + dica, status: r.status || 0 };
    }

    const dir = resolver(sh, pos[1]);
    if (!sh._root) return { erro: `mount: ${dir}: must be superuser to use mount.\n`, status: 1 };
    const dev = resolverFonte(sh, pos[0]);
    if (!dev) return { erro: `mount: ${dir}: can't find ${pos[0]}.\n`, status: 32 };
    const r = fazerMontagem(sh, dev, pos[1], tipo, opts, false);
    return { erro: (r.erro || '') + dica, status: r.status || 0 };
  };

  CMD.umount = (sh, a) => {
    const args = a.slice(1);
    const lazy = args.some(x => x === '--lazy' || /^-[a-zA-Z]*l/.test(x));
    const alvo = args.find(x => !x.startsWith('-'));
    if (!alvo) return { erro: 'umount: bad usage\nTry \'umount --help\' for more information.\n', status: 1 };
    const fonte = resolverFonte(sh, alvo) || alvo;
    const abs = /^\/dev\//.test(fonte) ? fonte : resolver(sh, alvo);
    const dev = sh.montagens[abs] ? abs : Object.keys(sh.montagens).find(d => sh.montagens[d] === abs);
    if (!sh._root && !(dev && sh.montUser[dev])) return { erro: `umount: ${abs}: must be superuser to unmount.\n`, status: 32 };
    if (!dev) return { erro: `umount: ${abs}: not mounted.\n`, status: 32 };
    const dir = sh.montagens[dev];
    const ocupado = ['/', '/boot/efi'].includes(dir) || sh.cwd === dir || sh.cwd.startsWith(dir + '/');
    if (ocupado && !(lazy && !['/', '/boot/efi'].includes(dir))) return { erro: `umount: ${dir}: target is busy.\n`, status: 32 };
    desmontar(sh, dev);
    return {};
  };

  /* findmnt: o que está montado (ou, com --fstab, o que o fstab declara) */
  CMD.findmnt = (sh, a) => {
    const args = a.slice(1);
    let lista = false, semCab = false, doFstab = false, tipo = null;
    const alvos = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-t' || x === '--types') tipo = args[++i];
      else if (x === '--fstab') doFstab = true;
      else if (x === '--list') lista = true;
      else if (x === '--noheadings') semCab = true;
      else if (/^-[a-zA-Z]+$/.test(x)) { for (const c of x.slice(1)) { if (c === 'l') lista = true; else if (c === 'n') semCab = true; else if (c === 's') doFstab = true; } }
      else alvos.push(x);
    }
    let linhas;
    if (doFstab) linhas = lerFstab(sh).ent.map(e => ({ TARGET: e.dir, SOURCE: e.src, FSTYPE: e.tipo, OPTIONS: e.opts, dev: resolverFonte(sh, e.src) }));
    else {
      linhas = [{ TARGET: '/', SOURCE: '/dev/sda2', FSTYPE: 'ext4', OPTIONS: sh.optMont['/dev/sda2'] },
        { TARGET: '/run', SOURCE: 'tmpfs', FSTYPE: 'tmpfs', OPTIONS: 'rw,nosuid,nodev,noexec,relatime,size=802944k,mode=755' },
        { TARGET: '/boot/efi', SOURCE: '/dev/sda1', FSTYPE: 'vfat', OPTIONS: sh.optMont['/dev/sda1'] }]
        .concat((sh.ordemMont || []).map(d => ({ TARGET: sh.montagens[d], SOURCE: d, FSTYPE: assinDe(sh, d).tipo, OPTIONS: sh.optMont[d] })));
      linhas.forEach(l => { l.dev = l.SOURCE; });
    }
    if (tipo) linhas = linhas.filter(l => l.FSTYPE === tipo);
    if (alvos.length) {
      const al = alvos.map(x => { const f = resolverFonte(sh, x); return /^\/dev\//.test(f || '') ? f : resolver(sh, x); });
      linhas = linhas.filter(l => al.includes(l.TARGET) || al.includes(l.dev));
      lista = true;
    }
    if (!linhas.length) return { status: 1 };
    const cols = ['TARGET', 'SOURCE', 'FSTYPE', 'OPTIONS'];
    const mat = linhas.map((l, i) => cols.map(c => c === 'TARGET' && !lista && !doFstab && i > 0 ? (i === linhas.length - 1 ? '└─' : '├─') + l.TARGET : l[c]));
    const txt = tabelaTxt(cols, mat, cols.map(() => 'e'));
    return { saida: semCab ? txt.split('\n').slice(1).join('\n') : txt };
  };

  /* systemd-escape: o nome de uma unidade .mount é o caminho do ponto de montagem */
  function escaparSystemd(p, caminho) {
    let s = caminho ? p.replace(/\/+/g, '/').replace(/^\/|\/$/g, '') : p;
    if (caminho && !s) return '-';
    return s.split('/').map(seg => seg.replace(/^\.|[^a-zA-Z0-9:_./]/g, c => '\\x' + c.charCodeAt(0).toString(16).padStart(2, '0'))).join('-');
  }
  CMD['systemd-escape'] = (sh, a) => {
    let caminho = false, sufixo = '', desfazer = false;
    const nomes = [];
    a.slice(1).forEach(x => {
      if (x === '-p' || x === '--path') caminho = true;
      else if (x === '-u' || x === '--unescape') desfazer = true;
      else if (x.startsWith('--suffix=')) sufixo = '.' + x.slice(9);
      else if (/^-[pu]+$/.test(x)) { if (x.includes('p')) caminho = true; if (x.includes('u')) desfazer = true; }
      else nomes.push(x);
    });
    if (!nomes.length) return { erro: 'Not enough arguments.\n', status: 1 };
    if (desfazer) return { saida: nomes.map(n => (caminho ? '/' : '') + n.replace(/\.[a-z]+$/, '').replace(/-/g, '/').replace(/\\x([0-9a-f]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16)))).join(' ') + '\n' };
    return { saida: nomes.map(n => escaparSystemd(n, caminho) + sufixo).join(' ') + '\n' };
  };

  function lerUnidade(texto) {
    const u = {};
    let sec = '';
    String(texto).split('\n').forEach(l => {
      const t = l.trim();
      if (!t || /^[#;]/.test(t)) return;
      const m = t.match(/^\[(.+)\]$/);
      if (m) { sec = m[1]; return; }
      const i = t.indexOf('=');
      if (i > 0) u[sec + '.' + t.slice(0, i).trim()] = t.slice(i + 1).trim();
    });
    return u;
  }
  /* acha a unidade: arquivo em /etc/systemd/system (com o cache do systemd),
     gerada do fstab (a versão do último daemon-reload) ou uma montagem ativa */
  function unidadeMount(sh, nome) {
    const cam = '/etc/systemd/system/' + nome, f = sh.fs[cam];
    if (f && !f.dir) {
      let aviso = '';
      if (!(nome in sh.unidades)) sh.unidades[nome] = f.conteudo;
      else if (sh.unidades[nome] !== f.conteudo) aviso = `Warning: The unit file, source configuration file or drop-ins of ${nome} changed on disk. Run 'systemctl daemon-reload' to reload units.\n`;
      return { cam, u: lerUnidade(sh.unidades[nome]), aviso };
    }
    if (!/\.mount$/.test(nome)) return null;
    const e = lerFstab(sh, sh._fstabSystemd).ent.find(x => x.tipo !== 'swap' && escaparSystemd(x.dir, true) + '.mount' === nome);
    if (e) return { cam: '/etc/fstab', gerada: true, aviso: '', u: { 'Unit.Description': e.dir, 'Mount.What': e.src, 'Mount.Where': e.dir, 'Mount.Type': e.tipo, 'Mount.Options': e.opts } };
    const dev = Object.keys(sh.montagens).find(d => escaparSystemd(sh.montagens[d], true) + '.mount' === nome);
    if (dev) return { cam: null, aviso: '', u: { 'Unit.Description': sh.montagens[dev], 'Mount.What': dev, 'Mount.Where': sh.montagens[dev] } };
    return null;
  }
  function dataSystemd(ms) {
    const d = new Date(ms), z = n => String(n).padStart(2, '0'), off = -d.getTimezoneOffset();
    const tz = (off >= 0 ? '+' : '-') + z(Math.floor(Math.abs(off) / 60)) + (Math.abs(off) % 60 ? z(Math.abs(off) % 60) : '');
    return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())} ${tz}`;
  }
  CMD.systemctl = (sh, a) => {
    const args = a.slice(1), pos = [];
    let agora = false, tipoF = null;
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '--now') agora = true;
      else if (x === '-t' || x === '--type') tipoF = args[++i];
      else if (x.startsWith('--type=')) tipoF = x.slice(7);
      else if (!x.startsWith('-')) pos.push(x);
    }
    const acao = pos[0] || 'list-units';
    const nomes = pos.slice(1).map(n => /\.[a-z]+$/.test(n) ? n : n + '.service');
    if (['start', 'stop', 'restart', 'enable', 'disable', 'daemon-reload'].includes(acao) && !sh._root)
      return { erro: acao === 'daemon-reload' ? 'Failed to reload daemon: Interactive authentication required.\n'
        : `Failed to ${acao} ${nomes[0] || ''}: Interactive authentication required.\nSee system logs and 'systemctl status ${nomes[0] || ''}' for details.\n`, status: 1 };
    if (acao === 'daemon-reload') { sh.unidades = {}; sh._fstabSystemd = (sh.fs['/etc/fstab'] || {}).conteudo; return {}; }
    if (['start', 'stop', 'restart', 'status', 'enable', 'disable', 'is-active', 'is-enabled', 'cat'].includes(acao) && !nomes.length)
      return { erro: `Too few arguments.\n`, status: 1 };

    const devDaUnidade = x => { const where = x.u['Mount.Where']; return Object.keys(sh.montagens).find(d => sh.montagens[d] === where); };
    const habilitada = (x, n) => x.gerada ? 'generated' : x.cam && x.u['Install.WantedBy'] && sh.fs[`/etc/systemd/system/${x.u['Install.WantedBy']}.wants/${n}`] ? 'enabled' : x.cam && !x.u['Install.WantedBy'] ? 'static' : 'disabled';
    let saida = '', erro = '', status = 0;

    const iniciar = (n, x) => {
      erro += x.aviso;
      const where = x.u['Mount.Where'] || '';
      if (escaparSystemd(where, true) + '.mount' !== n) {
        sh.falhaUnid[n] = `Where= setting doesn't match unit name. Refusing.`;
        erro += `Failed to start ${n}: Unit ${n} has a bad unit file setting.\nSee system logs and 'systemctl status ${n}' for details.\n`; status = 1; return;
      }
      if (devDaUnidade(x)) return;
      const dev = resolverFonte(sh, x.u['Mount.What'] || '');
      /* o systemd cria o ponto de montagem se ele não existir */
      let acc = '';
      where.split('/').filter(Boolean).forEach(s => { acc += '/' + s; if (!sh.fs[acc]) sh.fs[acc] = { dir: true }; });
      const r = dev ? fazerMontagem(sh, dev, where, x.u['Mount.Type'], (x.u['Mount.Options'] || 'defaults').split(','), false)
        : { erro: `mount: ${where}: can't find ${x.u['Mount.What']}.` };
      if (r.erro) {
        sh.falhaUnid[n] = r.erro.trim();
        erro += `Job for ${n} failed.\nSee "systemctl status ${n}" and "journalctl -xeu ${n}" for details.\n`; status = 1; return;
      }
      delete sh.falhaUnid[n];
    };
    const parar = (n, x) => {
      erro += x.aviso;
      const dev = devDaUnidade(x);
      if (!dev) return;
      const dir = sh.montagens[dev];
      if (sh.cwd === dir || sh.cwd.startsWith(dir + '/')) { sh.falhaUnid[n] = `umount: ${dir}: target is busy.`; erro += `Job for ${n} failed.\nSee "systemctl status ${n}" and "journalctl -xeu ${n}" for details.\n`; status = 1; return; }
      desmontar(sh, dev);
    };

    if (acao === 'list-units') {
      if (tipoF && tipoF !== 'mount') return { saida: '0 loaded units listed.\n' };
      const rows = [['-.mount', 'Root Mount'], ['boot-efi.mount', '/boot/efi'], ['run.mount', '/run']]
        .concat((sh.ordemMont || []).map(d => { const n = escaparSystemd(sh.montagens[d], true) + '.mount', x = unidadeMount(sh, n); return [n, (x && x.u['Unit.Description']) || sh.montagens[d]]; }));
      const t = tabelaTxt(['UNIT', 'LOAD', 'ACTIVE', 'SUB', 'DESCRIPTION'], rows.map(r => [r[0], 'loaded', 'active', 'mounted', r[1]]), ['e', 'e', 'e', 'e', 'e']);
      return { saida: t.split('\n').map(l => l ? '  ' + l : l).join('\n') + '\nLOAD   = Reflects whether the unit definition was properly loaded.\nACTIVE = The high-level unit activation state, i.e. generalization of SUB.\nSUB    = The low-level unit activation state, values depend on unit type.\n' + `${rows.length} loaded units listed.\n` };
    }

    for (const n of nomes) {
      const x = unidadeMount(sh, n);
      if (!x) {
        if (acao === 'is-active') { saida += 'inactive\n'; status = 3; continue; }
        if (acao === 'status') { erro += `Unit ${n} could not be found.\n`; status = 4; continue; }
        if (acao === 'is-enabled') { erro += `Failed to get unit file state for ${n}: No such file or directory\n`; status = 1; continue; }
        const verbo = { stop: 'stop', restart: 'restart', start: 'start', cat: 'cat' }[acao];
        erro += verbo ? (acao === 'cat' ? `No files found for ${n}.\n` : `Failed to ${verbo} ${n}: Unit ${n} not found.\n`) : `Failed to ${acao} unit: Unit file ${n} does not exist.\n`;
        status = acao === 'cat' ? 1 : 5; continue;
      }
      if (acao === 'start') iniciar(n, x);
      else if (acao === 'stop') parar(n, x);
      else if (acao === 'restart') { parar(n, x); x.aviso = ''; if (!status) iniciar(n, x); }
      else if (acao === 'enable' || acao === 'disable') {
        if (x.gerada || !x.cam) { erro += `Failed to ${acao} unit: Unit /run/systemd/generator/${n} is transient or generated.\n`; status = 1; continue; }
        const wb = x.u['Install.WantedBy'];
        if (!wb) {
          erro += 'The unit files have no installation config (WantedBy=, RequiredBy=, Also=,\nAlias= settings in the [Install] section, and DefaultInstance= for template\nunits). This means they are not meant to be enabled using systemctl.\n';
          continue;
        }
        const wants = `/etc/systemd/system/${wb}.wants`, link = `${wants}/${n}`;
        if (acao === 'enable') {
          if (!sh.fs[link]) { sh.fs[wants] = sh.fs[wants] || { dir: true }; sh.fs[link] = { conteudo: sh.fs[x.cam].conteudo, link: x.cam }; erro += `Created symlink ${link} → ${x.cam}.\n`; }
          if (agora) iniciar(n, x);
        } else {
          if (sh.fs[link]) { delete sh.fs[link]; erro += `Removed ${link}.\n`; }
          if (agora) parar(n, x);
        }
      } else if (acao === 'is-active') {
        const at = !!devDaUnidade(x);
        saida += (at ? 'active' : sh.falhaUnid[n] ? 'failed' : 'inactive') + '\n';
        if (!at) status = 3;
      } else if (acao === 'is-enabled') {
        const h = habilitada(x, n);
        saida += h + '\n';
        if (h === 'disabled') status = 1;
      } else if (acao === 'cat') {
        saida += x.gerada ? `# /run/systemd/generator/${n}\n# Automatically generated by systemd-fstab-generator\n\n[Unit]\nDocumentation=man:fstab(5) man:systemd-fstab-generator(8)\nSourcePath=/etc/fstab\n\n[Mount]\nWhat=${x.u['Mount.What']}\nWhere=${x.u['Mount.Where']}\nType=${x.u['Mount.Type']}\nOptions=${x.u['Mount.Options']}\n`
          : `# ${x.cam}\n${sh.fs[x.cam] ? sh.fs[x.cam].conteudo : ''}`;
      } else if (acao === 'status') {
        erro += x.aviso;
        const dev = devDaUnidade(x), falha = !dev && sh.falhaUnid[n];
        const desc = x.u['Unit.Description'] || n;
        const local = x.gerada ? `/run/systemd/generator/${n}; generated` : x.cam ? `${x.cam}; ${habilitada(x, n)}; vendor preset: enabled` : '';
        saida += `${dev ? '●' : falha ? '×' : '○'} ${n} - ${desc}\n     Loaded: loaded${local ? ` (${local})` : ''}\n`;
        if (dev) {
          const t = sh.montDesde[dev] || Date.now(), seg = Math.max(1, Math.round((Date.now() - t) / 1000));
          saida += `     Active: active (mounted) since ${dataSystemd(t)}; ${seg}s ago\n      Where: ${sh.montagens[dev]}\n       What: ${dev}\n`;
        } else if (falha) {
          saida += `     Active: failed (Result: exit-code) since ${dataSystemd(Date.now())}; 1s ago\n      Where: ${x.u['Mount.Where'] || ''}\n       What: ${x.u['Mount.What'] || ''}\n\n${dataSystemd(Date.now()).slice(4, 23)} wsl-lpic systemd[1]: ${falha}\n`;
          status = 3;
        } else { saida += `     Active: inactive (dead)\n      Where: ${x.u['Mount.Where'] || ''}\n       What: ${x.u['Mount.What'] || ''}\n`; status = 3; }
      } else { erro += `Unknown command verb ${acao}.\n`; status = 1; break; }
    }
    return { saida, erro, status };
  };

  /* Cenário do lab: sdb com três volumes NÃO montados e /mnt/projetos com um
     arquivo que some (fica escondido) quando o volume é montado por cima. */
  function ambiente1043(sh) {
    const d = sh.discos['/dev/sdb'];
    const S = g => g * GiB / SETOR, MB = n => Math.round(n * MiB);
    const p1 = { n: 1, ini: 2048, fim: 2048 + S(4) - 1, tipo: 'linux' };
    const p2 = { n: 2, ini: p1.fim + 1, fim: p1.fim + S(2), tipo: 'linux' };
    const p3 = { n: 3, ini: p2.fim + 1, fim: p2.fim + S(1), tipo: 'fat32' };
    d.rotulo = 'dos'; d.id = '0x7b3e10a4'; d.parts = [p1, p2, p3]; d.kparts = clonarParts(d.parts);
    const projetos = extNovo(S(4) * SETOR, 'ext4', { label: 'projetos', criado: 'Wed Nov 18 09:12:44 2026', estado: 'clean',
      arquivos: { 'lost+found': { dir: true }, site: { dir: true }, 'site/index.html': { conteudo: '<h1>em construção</h1>\n' },
        'orcamento-2027.ods': { tam: MB(0.4) }, 'LEIA-ME.txt': { conteudo: 'volume projetos (ext4) — montado com sucesso\n' } } });
    const backup = { tipo: 'xfs', uuid: novoUuid(), label: 'backup', ver: '', frag: { atual: 12, ideal: 12 },
      arquivos: { 'banco.sql.gz': { tam: MB(183) }, 'LEIA-ME.txt': { conteudo: 'volume backup (xfs)\n' } } };
    const pendrive = { tipo: 'vfat', uuid: (hex(4) + '-' + hex(4)).toUpperCase(), label: 'PENDRIVE', ver: 'FAT32',
      arquivos: { 'fotos.zip': { tam: MB(12) }, 'LEIA-ME.txt': { conteudo: 'volume PENDRIVE (vfat)\n' } } };
    d.assin = { [p1.ini]: projetos, [p2.ini]: backup, [p3.ini]: pendrive };
    sh.fs['/mnt/projetos'] = { dir: true };
    sh.fs['/mnt/projetos/NAO-MONTADO.txt'] = { conteudo: 'Se você está lendo isto, NADA está montado em /mnt/projetos.\n' };
  }

  /* ------------------------------------------------------- df / du ---- */
  function linhasDf(sh) {
    const l = MONT_BASE.map(([fs, tipo, dir, total, usado, inodes, iusados]) =>
      ({ fs, tipo, dir, total, usado, livre: dir === '/' ? 24635908 : total - usado, inodes, iusados }));
    (sh.ordemMont || []).forEach(dev => {
      const r = localizarDev(sh, dev), f = r.d.assin[r.ini];
      if (ehExt(f)) {
        const total = Math.floor(r.fsBytes / 1024 * 0.9689), u = usoExt(f);
        const usado = 24 + Object.values(f.arquivos || {}).reduce((t, e) => t + (e.dir ? 4 : kibArq(e)), 0);
        const reserv = Math.floor(f.blocos * f.reservPct / 100) * (f.bs / 1024);
        l.push({ fs: dev, tipo: f.tipo, dir: sh.montagens[dev], total, usado, livre: Math.max(0, total - usado - reserv), inodes: f.inodes, iusados: u.inodes });
      } else {
        const total = Math.floor(r.fsBytes / 1024) - 10240 - Math.floor(r.fsBytes / 1024 / 100);
        const usado = 47716 + Object.values(f.arquivos || {}).reduce((t, e) => t + (e.dir ? 0 : kibArq(e)), 0);
        l.push({ fs: dev, tipo: f.tipo, dir: sh.montagens[dev], total, usado, livre: total - usado, inodes: Math.floor(r.bytes / 2048), iusados: 3 + Object.keys(f.arquivos || {}).length });
      }
    });
    return l;
  }
  /* df -h / du -h: base 1024, uma casa abaixo de 10, arredondando para CIMA */
  function humanoDf(kib, si) {
    const base = si ? 1000 : 1024;
    let v = si ? kib * 1.024 : kib, k = 0;
    const u = si ? ['k', 'M', 'G', 'T'] : ['K', 'M', 'G', 'T'];
    if (kib === 0) return '0';
    while (v >= base && k < 3) { v /= base; k++; }
    if (v < 10) { const r = Math.ceil(v * 10) / 10; return (r >= 10 ? '10' : r.toFixed(1)) + u[k]; }
    return Math.ceil(v) + u[k];
  }
  CMD.df = (sh, a) => {
    const args = a.slice(1);
    let h = false, si = false, T = false, inod = false, inc = null, exc = [], total = false;
    const alvos = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-t' || x === '--type') inc = args[++i];
      else if (/^--type=/.test(x)) inc = x.slice(7);
      else if (x === '-x' || x === '--exclude-type') exc.push(args[++i]);
      else if (x === '--total') total = true;
      else if (x === '--human-readable') h = true;
      else if (x === '--si') si = true;
      else if (x === '--inodes') inod = true;
      else if (x === '--print-type') T = true;
      else if (/^-[a-zA-Z]+$/.test(x)) for (const c of x.slice(1)) { if (c === 'h') h = true; else if (c === 'H') si = true; else if (c === 'T') T = true; else if (c === 'i') inod = true; else if (c === 'k') { h = false; } else if (c !== 'P' && c !== 'l' && c !== 'a') return { erro: `df: invalid option -- '${c}'\nTry 'df --help' for more information.\n`, status: 1 }; }
      else alvos.push(x);
    }
    let l = linhasDf(sh);
    let erro = '';
    if (alvos.length) {
      const sel = [];
      alvos.forEach(x => {
        if (x.startsWith('/dev/sd') || acharLv(sh, x)) {
          x = canonDev(sh, x);
          const m = l.find(e => e.fs === x);
          if (m) sel.push(m); else if (localizarDev(sh, x)) sel.push({ fs: 'udev', tipo: 'devtmpfs', dir: '/dev', total: 3976536, usado: 0, livre: 3976536, inodes: 994134, iusados: 512 });
          else erro += `df: ${x}: No such file or directory\n`;
          return;
        }
        const abs = resolver(sh, x);
        if (!sh.fs[abs] && abs !== '/') { erro += `df: ${x}: No such file or directory\n`; return; }
        const m = l.filter(e => abs === e.dir || abs.startsWith(e.dir === '/' ? '/' : e.dir + '/')).sort((p, q) => q.dir.length - p.dir.length)[0];
        if (m) sel.push(m);
      });
      l = sel;
    }
    if (inc) l = l.filter(e => e.tipo === inc);
    if (exc.length) l = l.filter(e => !exc.includes(e.tipo));
    if (!l.length) return { erro: erro || 'df: no file systems processed\n', status: 1 };
    if (total) l = l.concat([{ fs: 'total', tipo: '-', dir: '-', total: l.reduce((t, e) => t + e.total, 0), usado: l.reduce((t, e) => t + e.usado, 0), livre: l.reduce((t, e) => t + e.livre, 0), inodes: l.reduce((t, e) => t + e.inodes, 0), iusados: l.reduce((t, e) => t + e.iusados, 0) }]);
    const pct = (u, liv) => (u + liv) ? Math.ceil(u * 100 / (u + liv)) + '%' : '-';
    let cab, linhas;
    const fmt = n => (h || si) ? humanoDf(n, si) : String(n);
    const fmtI = n => (h || si) ? (n < 1000 ? String(n) : humanoDf(n / 1024 * (si ? 1000 / 1024 : 1), si)) : String(n);
    if (inod) {
      cab = ['Filesystem', ...(T ? ['Type'] : []), 'Inodes', 'IUsed', 'IFree', 'IUse%', 'Mounted on'];
      linhas = l.map(e => [e.fs, ...(T ? [e.tipo] : []), e.inodes ? fmtI(e.inodes) : '0', fmtI(e.iusados), e.inodes ? fmtI(e.inodes - e.iusados) : '0', e.inodes ? pct(e.iusados, e.inodes - e.iusados) : '-', e.dir]);
    } else {
      cab = ['Filesystem', ...(T ? ['Type'] : []), (h || si) ? 'Size' : '1K-blocks', 'Used', (h || si) ? 'Avail' : 'Available', 'Use%', 'Mounted on'];
      linhas = l.map(e => [e.fs, ...(T ? [e.tipo] : []), fmt(e.total), fmt(e.usado), fmt(e.livre), pct(e.usado, e.livre), e.dir]);
    }
    /* coreutils: primeira coluna com largura mínima 14, números à direita */
    const larg = cab.map((c, i) => Math.max(i === 0 ? 14 : (h || si) && ['Size', 'Used', 'Avail'].includes(c) ? 5 : 0, c.length, ...linhas.map(x => String(x[i]).length)));
    const dir = cab.map((c, i) => i > 0 && !['Type', 'Mounted on'].includes(c));
    const f = x => x.map((v, i) => i === x.length - 1 ? v : dir[i] ? String(v).padStart(larg[i]) : String(v).padEnd(larg[i])).join(' ');
    return { saida: [f(cab), ...linhas.map(f)].join('\n') + '\n', erro, status: erro ? 1 : 0 };
  };
  CMD.du = (sh, a) => {
    const args = a.slice(1);
    let s = false, h = false, todos = false, c = false, prof = Infinity, un = 'k';
    const alvos = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (/^--max-depth=/.test(x)) prof = +x.split('=')[1];
      else if (x === '-d' || x === '--max-depth') prof = +args[++i];
      else if (x === '--summarize') s = true;
      else if (x === '--human-readable') h = true;
      else if (x === '--total') c = true;
      else if (x === '--all') todos = true;
      else if (/^-[a-zA-Z]+$/.test(x)) for (const ch of x.slice(1)) { if (ch === 's') s = true; else if (ch === 'h') h = true; else if (ch === 'a') todos = true; else if (ch === 'c') c = true; else if (ch === 'm') un = 'm'; else if (ch === 'k') un = 'k'; else if (ch === 'x') { /* um fs só */ } else return { erro: `du: invalid option -- '${ch}'\nTry 'du --help' for more information.\n`, status: 1 }; }
      else alvos.push(x);
    }
    if (s && prof !== Infinity) return { erro: 'du: cannot both summarize and show all entries\n', status: 1 };
    if (s) prof = 0;
    const fmt = k => h ? humanoDf(k) : un === 'm' ? String(Math.ceil(k / 1024)) : String(k);
    let saida = '', erro = '', soma = 0;
    (alvos.length ? alvos : ['.']).forEach(alvo => {
      const abs = resolver(sh, alvo);
      const e0 = sh.fs[abs];
      if (!e0 && abs !== '/') { erro += `du: cannot access '${alvo}': No such file or directory\n`; return; }
      const nome = alvo.replace(/\/+$/, '') || '/';
      const visitar = (p, rot, nivel) => {
        const e = sh.fs[p];
        if (e && !e.dir) { const k = kibArq(e); if (todos && nivel <= prof || nivel === 0) saida += `${fmt(k)}\t${rot}\n`; return k; }
        let k = 4;
        if (e && e.semLeitura && !sh._root) { erro += `du: cannot read directory '${rot}': Permission denied\n`; }
        else {
          const pre = p === '/' ? '/' : p + '/';
          Object.keys(sh.fs).filter(x => x.startsWith(pre) && x !== p && !x.slice(pre.length).includes('/')).sort()
            .forEach(x => { k += visitar(x, (rot === '/' ? '' : rot) + '/' + x.slice(pre.length), nivel + 1); });
        }
        if (nivel <= prof) saida += `${fmt(k)}\t${rot}\n`;
        return k;
      };
      soma += visitar(abs, nome, 0);
    });
    if (c) saida += `${fmt(soma)}\ttotal\n`;
    return { saida, erro, status: erro ? 1 : 0 };
  };

  /* --------------------------------------------------------- e2fsck ---- */
  const FSCK_PASSOS = ['Pass 1: Checking inodes, blocks, and sizes', 'Pass 2: Checking directory structure',
    'Pass 3: Checking directory connectivity', 'Pass 4: Checking reference counts', 'Pass 5: Checking group summary information'];
  const msgMagic = dev => `e2fsck: Bad magic number in super-block while trying to open ${dev}\n\n` +
    'The superblock could not be read or does not describe a valid ext2/ext3/ext4\nfilesystem.  If the device is valid and it really contains an ext2/ext3/ext4\n' +
    'filesystem (and not swap or ufs or something else), then the superblock\nis corrupt, and you might try running e2fsck with an alternate superblock:\n' +
    '    e2fsck -b 8193 <device>\n or\n    e2fsck -b 32768 <device>\n\n';
  function backupsDe(f) { return GRUPOS_BACKUP(f.grupos).map(g => g * f.porGrupo + (f.bs === 1024 ? 1 : 0)); }

  function* progE2fsck(sh, io, dev, o) {
    const w = s => { io.out += s; };
    w('e2fsck 1.46.5 (30-Dec-2021)\n');
    if (!sh._root) { w(`e2fsck: Permission denied while trying to open ${dev}\nYou must have r/w access to the filesystem or be root\n`); return 8; }
    const r = localizarDev(sh, dev);
    if (!r) { w(`e2fsck: No such file or directory while trying to open ${dev}\nPossibly non-existent device?\n`); return 8; }
    const f = r.d.assin[r.ini];
    if (!ehExt(f)) { w(msgMagic(dev) + (f ? `${dev} contains a ${f.tipo} file system${f.label ? ` labelled '${f.label}'` : ''}\n` : '')); return 8; }
    garantirExt(f, r.bytes);
    const montado = !!sh.montagens[dev];
    if (montado && !o.n) { w(`${dev} is mounted.\ne2fsck: Cannot continue, aborting.\n\n\n`); return 8; }
    if (montado) w(`Warning!  ${dev} is mounted.\nWarning: skipping journal recovery because doing a read-only filesystem check.\n`);
    if (f.sbRuim) {
      if (!o.b) { w(msgMagic(dev)); return 8; }
      if (!backupsDe(f).includes(+o.b)) { w(`e2fsck: Bad magic number in super-block while trying to open ${dev}\n`); return 8; }
    }
    const nome = f.label || dev;
    const probs = f.problemas || [];
    const sujo = f.estado !== 'clean' || f.sbRuim;
    if (!sujo && !probs.length && !o.f) {
      const u = usoExt(f);
      w(`${nome}: clean, ${u.inodes}/${f.inodes} files, ${u.blocos}/${f.blocos} blocks\n`);
      return 0;
    }
    if (o.b && f.sbRuim) { /* backup encontrado: segue */ }
    else if (f.estado !== 'clean' && !o.f) w(`${nome} contains a file system with errors, check forced.\n`);
    let feitos = 0, negados = 0, todosSim = false;
    let passo = 0;
    for (const p of probs) {
      while (passo < p.passo) { const t = FSCK_PASSOS[passo++]; if (!o.p) w(t + '\n'); }
      if (o.p) {
        if (p.seguro) { w(`${nome}: ${p.linha.replace(/\n.*$/s, '').replace(/\.$/, '')}.  FIXED.\n`); feitos++; continue; }
        w(`${nome}: ${(p.antes || '') + p.linha.replace(/\s+[A-Z][^.]*$/, '')}\n\n${nome}: UNEXPECTED INCONSISTENCY; RUN fsck MANUALLY.\n\t(i.e., without -a or -p options)\n`);
        return 4;
      }
      if (p.antes) w(p.antes);
      let sim;
      if (o.n || o.y || todosSim) { sim = !o.n; w(`${p.linha}? ${sim ? 'yes' : 'no'}\n\n`); }
      else {
        const resp = (yield `${p.linha}<y>? `).trim().toLowerCase();
        if (resp === 'a') todosSim = true;
        sim = resp === '' || resp[0] === 'y' || resp === 'a';
        w(sim ? (resp === 'a' ? 'yes to all\n' : '') + '\n' : '\n');
      }
      if (sim) { feitos++; if (p.efeito) p.efeito(f); } else negados++;
    }
    while (passo < 5) { const t = FSCK_PASSOS[passo++]; if (!o.p) w(t + '\n'); }
    if (o.n) {
      const u = usoExt(f);
      if (negados) { w(`\n${nome}: ********** WARNING: Filesystem still has errors **********\n\n${nome}: ${u.inodes}/${f.inodes} files (0.0% non-contiguous), ${u.blocos}/${f.blocos} blocks\n`); return 4; }
      w(`${nome}: ${u.inodes}/${f.inodes} files (0.0% non-contiguous), ${u.blocos}/${f.blocos} blocks\n`);
      return 0;
    }
    if (!negados) { f.problemas = []; f.estado = 'clean'; f.sbRuim = false; }
    f.ultimaCheck = agoraTxt();
    if (ehExt(f)) f.montagens = 0;
    const u = usoExt(f);
    const mod = feitos || (o.b && !negados);
    w((mod ? `\n${nome}: ***** FILE SYSTEM WAS MODIFIED *****\n` : '') + `${nome}: ${u.inodes}/${f.inodes} files (0.0% non-contiguous), ${u.blocos}/${f.blocos} blocks\n`);
    if (negados) { f.estado = 'not clean with errors'; f.problemas = probs; w(`\n${nome}: ********** WARNING: Filesystem still has errors **********\n\n`); return 4; }
    return mod ? 1 : 0;
  }
  function e2fsck(sh, a) {
    const o = {};
    let dev = null;
    const args = a.slice(1);
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-b') o.b = args[++i];
      else if (/^-b\d+$/.test(x)) o.b = x.slice(2);
      else if (/^-[a-zA-Z]+$/.test(x)) for (const c of x.slice(1)) o[c === 'a' ? 'p' : c] = true;
      else dev = x;
    }
    if (!dev) return { erro: 'Usage: e2fsck [-panyrcdfktvDFV] [-b superblock] [-B blocksize]\n\t\t[-l|-L bad_blocks_file] [-C fd] [-j external_journal]\n\t\t[-E extended-options] [-z undo_file] device\n', status: 16 };
    if ([o.n, o.y, o.p].filter(Boolean).length > 1) return { erro: 'e2fsck: Only one of the options -p/-a, -n or -y may be specified.\n', status: 16 };
    const r = iniciarPrograma(sh, io => progE2fsck(sh, io, dev, o));
    if (r.status >= 8) return { erro: r.saida, status: r.status };
    return r;
  }
  CMD.e2fsck = e2fsck;
  CMD['fsck.ext2'] = e2fsck; CMD['fsck.ext3'] = e2fsck; CMD['fsck.ext4'] = e2fsck;
  CMD['fsck.xfs'] = (sh, a) => ({ saida: 'If you wish to check the consistency of an XFS filesystem or\nrepair a damaged filesystem, see xfs_repair(8).\n' });
  CMD.fsck = (sh, a) => {
    const args = a.slice(1);
    let tipo = null, N = false;
    const resto = [], devs = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-t') tipo = args[++i];
      else if (x === '-N') N = true;
      else if (x === '-A' || x === '-R' || x === '-M' || x === '-T' || x === '-V' || x === '-C') { if (x === '-A') return { saida: 'fsck from util-linux 2.37.2\n' }; }
      else if (x.startsWith('-') || (resto.length && resto[resto.length - 1] === '-b' )) resto.push(x);
      else devs.push(x);
    }
    const cab = 'fsck from util-linux 2.37.2\n';
    if (!devs.length) return { saida: cab };
    const dev = devs[0];
    const f = assinDe(sh, dev);
    const t = tipo || (f ? f.tipo : 'ext2');
    if (N) return { saida: cab + `[/usr/sbin/fsck.${t} (1) -- ${dev}] fsck.${t} ${resto.join(' ')}${resto.length ? ' ' : ''}${dev}\n` };
    if (!localizarDev(sh, dev)) return { saida: cab, erro: `fsck: error 2 (No such file or directory) while executing fsck.${t} for ${dev}\n`, status: 8 };
    if (!CMD['fsck.' + t]) return { saida: cab, erro: `fsck: fsck.${t}: not found\nfsck: error 2 (No such file or directory) while executing fsck.${t} for ${dev}\n`, status: 8 };
    const r = CMD['fsck.' + t](sh, ['fsck.' + t, ...resto, dev]) || {};
    return { saida: cab + (r.saida || ''), erro: r.erro || '', status: r.status || 0 };
  };

  /* ----------------------------------------- tune2fs / dumpe2fs ---- */
  function textoIntervalo(s) {
    if (!s) return '0 (<none>)';
    const d = s / 86400;
    const t = d % 30 === 0 ? `${d / 30} month${d / 30 > 1 ? 's' : ''}` : d % 7 === 0 ? `${d / 7} week${d / 7 > 1 ? 's' : ''}` : `${d} day${d > 1 ? 's' : ''}`;
    return `${s} (${t})`;
  }
  function superbloco(sh, dev, f) {
    const u = usoExt(f);
    const montado = !!sh.montagens[dev];
    const feats = f.features.slice();
    if (montado && feats.includes('has_journal')) feats.splice(feats.indexOf('filetype') + 1, 0, 'needs_recovery');
    const L = [
      ['Filesystem volume name', f.label || '<none>'], ['Last mounted on', f.ultimoDir || '<not available>'],
      ['Filesystem UUID', f.uuid], ['Filesystem magic number', '0xEF53'], ['Filesystem revision #', '1 (dynamic)'],
      ['Filesystem features', feats.join(' ')], ['Filesystem flags', 'signed_directory_hash '],
      ['Default mount options', 'user_xattr acl'], ['Filesystem state', f.estado], ['Errors behavior', f.errosComport],
      ['Filesystem OS type', 'Linux'], ['Inode count', f.inodes], ['Block count', f.blocos],
      ['Reserved block count', Math.floor(f.blocos * f.reservPct / 100)], ['Free blocks', f.blocos - u.blocos],
      ['Free inodes', f.inodes - u.inodes], ['First block', f.bs === 1024 ? 1 : 0], ['Block size', f.bs],
      ['Fragment size', f.bs], ['Blocks per group', f.porGrupo], ['Fragments per group', f.porGrupo],
      ['Inodes per group', f.inodes / f.grupos], ['Filesystem created', f.criado], ['Last mount time', f.ultimaMont],
      ['Last write time', f.ultimaCheck], ['Mount count', f.montagens], ['Maximum mount count', f.maxMont],
      ['Last checked', f.ultimaCheck], ['Check interval', textoIntervalo(f.intervalo)],
      ['Reserved blocks uid', '0 (user root)'], ['Reserved blocks gid', '0 (group root)'],
      ['First inode', 11], ['Inode size', 256], ...(feats.includes('has_journal') ? [['Journal inode', 8]] : []),
      ['Default directory hash', 'half_md4']
    ];
    if (f.intervalo) L.splice(L.findIndex(x => x[0] === 'Check interval') + 1, 0, ['Next check after', '(em ' + textoIntervalo(f.intervalo).replace(/^\d+ \(|\)$/g, '') + ')']);
    return L.map(([k, v]) => `${(k + ':').padEnd(26)}${v}`).join('\n') + '\n';
  }
  function abrirExt(sh, prog, dev) {
    if (!sh._root) return { erro: `${prog}: Permission denied while trying to open ${dev}\nCouldn't find valid filesystem superblock.\n`, status: 1 };
    const r = localizarDev(sh, dev);
    if (!r) return { erro: `${prog}: No such file or directory while trying to open ${dev}\nCouldn't find valid filesystem superblock.\n`, status: 1 };
    const f = r.d.assin[r.ini];
    if (!ehExt(f) || f.sbRuim) return { erro: `${prog}: Bad magic number in super-block while trying to open ${dev}\n` + (f && !ehExt(f) ? `${dev} contains a ${f.tipo} file system${f.label ? ` labelled '${f.label}'` : ''}\n` : "Couldn't find valid filesystem superblock.\n"), status: 1 };
    return { f: garantirExt(f, r.bytes) };
  }
  CMD.tune2fs = (sh, a) => {
    const args = a.slice(1);
    const cab = 'tune2fs 1.46.5 (30-Dec-2021)\n';
    const dev = args.length && !args[args.length - 1].startsWith('-') ? args[args.length - 1] : null;
    if (!dev || args.length < 2) return { erro: cab + 'Usage: tune2fs [-c max_mounts_count] [-e errors_behavior] [-f] [-g group]\n\t[-i interval[d|m|w]] [-j] [-J journal_options] [-l]\n\t[-m reserved_blocks_percent] [-o [^]mount_options[,...]]\n\t[-r reserved_blocks_count] [-u user] [-C mount_count]\n\t[-L volume_label] [-M last_mounted_dir]\n\t[-O [^]feature[,...]] [-Q quota_options]\n\t[-E extended-option[,...]] [-T last_check_time] [-U UUID]\n\t[-I new_inode_size] [-z undo_file] device\n', status: 1 };
    const x = abrirExt(sh, 'tune2fs', dev);
    if (!x.f) return { erro: cab + x.erro, status: 1 };
    const f = x.f;
    let saida = cab, erro = '';
    const ops = args.slice(0, -1);
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i], val = () => ops[++i];
      if (op === '-l') { saida += superbloco(sh, dev, f); continue; }
      if (op === '-c') { const n = +val(); f.maxMont = n === 0 ? -1 : n; saida += `Setting maximal mount count to ${f.maxMont}\n`; }
      else if (op === '-C') { f.montagens = +val(); saida += `Setting current mount count to ${f.montagens}\n`; }
      else if (op === '-i') {
        const m = String(val()).match(/^(\d+)([dmw]?)$/);
        if (!m) { erro += `tune2fs: bad interval - ${ops[i]}\n`; continue; }
        f.intervalo = +m[1] * { '': 1, d: 1, w: 7, m: 30 }[m[2]] * 86400;
        saida += `Setting interval between checks to ${f.intervalo} seconds\n`;
      }
      else if (op === '-L') f.label = String(val()).slice(0, 16);
      else if (op === '-m') { f.reservPct = +val(); saida += `Setting reserved blocks percentage to ${f.reservPct}% (${Math.floor(f.blocos * f.reservPct / 100)} blocks)\n`; }
      else if (op === '-r') { const n = +val(); f.reservPct = n * 100 / f.blocos; saida += `Setting reserved blocks count to ${n}\n`; }
      else if (op === '-e') {
        const v = val(), mapa = { continue: ['Continue', 1], 'remount-ro': ['Remount read-only', 2], panic: ['Panic', 3] };
        if (!mapa[v]) { erro += `tune2fs: bad error behavior - ${v}\n`; continue; }
        f.errosComport = mapa[v][0]; saida += `Setting error behavior to ${mapa[v][1]}\n`;
      }
      else if (op === '-j') {
        if (f.features.includes('has_journal')) { erro += 'The filesystem already has a journal.\n'; continue; }
        f.features.unshift('has_journal'); if (f.tipo === 'ext2') f.tipo = 'ext3';
        saida += 'Creating journal inode: done\n';
      }
      else if (op === '-O') {
        for (const ft of String(val()).split(',')) {
          if (ft.startsWith('^')) {
            const n = ft.slice(1);
            if (n === 'has_journal' && sh.montagens[dev]) { erro += 'The has_journal feature may only be cleared when the filesystem is\nunmounted or mounted read-only.\n'; continue; }
            f.features = f.features.filter(z => z !== n);
            if (n === 'has_journal') f.tipo = f.features.includes('extent') ? 'ext4' : 'ext2';
          } else if (!f.features.includes(ft)) {
            f.features.push(ft);
            if (ft === 'has_journal' && f.tipo === 'ext2') f.tipo = 'ext3';
            if (ft === 'extent' && f.tipo === 'ext3') f.tipo = 'ext4';
          }
        }
      }
      else if (op === '-U') { const v = val(); f.uuid = v === 'random' || v === 'time' ? novoUuid() : v; }
      else if (op === '-f') { /* force */ }
      else { erro += `tune2fs: invalid option -- '${op.replace(/^-/, '')}'\n`; }
    }
    return { saida, erro, status: erro ? 1 : 0 };
  };
  CMD.dumpe2fs = (sh, a) => {
    const args = a.slice(1);
    const dev = args.find(x => !x.startsWith('-'));
    const cab = 'dumpe2fs 1.46.5 (30-Dec-2021)\n';
    if (!dev) return { erro: 'Usage: dumpe2fs [-bfghimxV] [-o superblock=<num>] [-o blocksize=<num>] device\n', status: 1 };
    const x = abrirExt(sh, 'dumpe2fs', dev);
    if (!x.f) return { erro: cab + x.erro, status: 1 };
    const f = x.f;
    let saida = superbloco(sh, dev, f);
    if (!args.includes('-h')) {
      const bk = GRUPOS_BACKUP(f.grupos);
      saida += '\n';
      for (let g = 0; g < f.grupos; g++) {
        const ini = g * f.porGrupo + (f.bs === 1024 ? 1 : 0), fim = Math.min(ini + f.porGrupo - 1, f.blocos - 1);
        saida += `\nGroup ${g}: (Blocks ${ini}-${fim}) csum 0x${hex(4)} [ITABLE_ZEROED]\n`;
        if (g === 0) saida += `  Primary superblock at ${ini}, Group descriptors at ${ini + 1}-${ini + 1}\n`;
        else if (bk.includes(g)) saida += `  Backup superblock at ${ini}, Group descriptors at ${ini + 1}-${ini + 1}\n`;
        saida += `  ${g === 0 ? f.porGrupo - 4610 : f.porGrupo} free blocks, ${f.inodes / f.grupos - (g ? 0 : 11)} free inodes, ${g ? 0 : 2} directories\n`;
      }
    }
    return { saida, erro: cab };
  };

  /* --------------------------------------------------------- XFS ---- */
  function xfsAlvo(sh, prog, dev) {
    const r = localizarDev(sh, dev);
    if (!r) return { erro: `${prog}: cannot open ${dev}: No such file or directory\n` };
    return { r, f: r.d.assin[r.ini] };
  }
  CMD.xfs_repair = (sh, a) => {
    const args = a.slice(1);
    const n = args.includes('-n'), L = args.includes('-L');
    const dev = args.find(x => !x.startsWith('-'));
    if (!dev) return { erro: 'Usage: xfs_repair [options] device\n', status: 1 };
    if (!sh._root) return { erro: `xfs_repair: cannot open ${dev}: Permission denied\n`, status: 1 };
    const x = xfsAlvo(sh, 'xfs_repair', dev);
    if (!x.r) return { erro: x.erro, status: 1 };
    const f = x.f;
    if (sh.montagens[dev]) return { erro: `xfs_repair: ${dev} contains a mounted filesystem\nxfs_repair: ${dev} contains a mounted and writable filesystem\n\nfatal error -- couldn't initialize XFS library\n`, status: 1 };
    if (!f || f.tipo !== 'xfs')
      return { saida: 'Phase 1 - find and verify superblock...\nbad primary superblock - bad magic number !!!\n\nattempting to find secondary superblock...\n' + '.'.repeat(40) + '\nSorry, could not find valid secondary superblock\nExiting now.\n', status: 1 };
    let s = 'Phase 1 - find and verify superblock...\nPhase 2 - using internal log\n        - zero log...\n';
    if (f.logSujo && !L && !n) {
      return { erro: s + 'ERROR: The filesystem has valuable metadata changes in a log which needs to\nbe replayed.  Mount the filesystem to replay the log, and unmount it before\nre-running xfs_repair.  If you are unable to mount the filesystem, then use\nthe -L option to destroy the log and attempt a repair.\nNote that destroying the log may cause corruption -- please attempt a mount\nof the filesystem before doing this.\n', status: 2 };
    }
    if (f.logSujo && n) s += 'ALERT: The filesystem has valuable metadata changes in a log which is being\nignored because the -n option was used.  Expect spurious inconsistencies\nwhich may be resolved by first mounting the filesystem to replay the log.\n';
    if (f.logSujo && L) { s += 'ALERT: The filesystem has valuable metadata changes in a log which is being\ndestroyed because the -L option was used.\n'; f.logSujo = false; }
    const probs = f.problemas || [];
    s += '        - scan filesystem freespace and inode maps...\n        - found root inode chunk\nPhase 3 - for each AG...\n' +
      (n ? "        - scan (but don't clear) agi unlinked lists...\n" : '        - scan and clear agi unlinked lists...\n') +
      '        - process known inodes and perform inode discovery...\n        - agno = 0\n';
    probs.forEach(p => { s += (n ? p.n : p.y) + '\n'; });
    s += '        - agno = 1\n        - agno = 2\n        - agno = 3\n        - process newly discovered inodes...\nPhase 4 - check for duplicate blocks...\n        - setting up duplicate extent list...\n        - check for inodes claiming duplicate blocks...\n        - agno = 0\n        - agno = 1\n        - agno = 2\n        - agno = 3\n';
    if (n) {
      s += 'No modify flag set, skipping phase 5\nPhase 6 - check inode connectivity...\n        - traversing filesystem ...\n        - traversal finished ...\n        - moving disconnected inodes to lost+found ...\nPhase 7 - verify link counts...\nNo modify flag set, skipping filesystem flush and exiting.\n';
      return { saida: s, status: probs.length ? 1 : 0 };
    }
    s += 'Phase 5 - rebuild AG headers and trees...\n        - reset superblock...\nPhase 6 - check inode connectivity...\n        - resetting contents of realtime bitmap and summary inodes\n        - traversing filesystem ...\n        - traversal finished ...\n        - moving disconnected inodes to lost+found ...\nPhase 7 - verify and correct link counts...\ndone\n';
    probs.forEach(p => { if (p.efeito) p.efeito(f); });
    f.problemas = [];
    return { saida: s };
  };
  function xfsMontado(sh, alvo) {
    const abs = alvo.startsWith('/dev/') ? alvo : resolver(sh, alvo);
    const dev = sh.montagens[abs] ? abs : Object.keys(sh.montagens).find(d => sh.montagens[d] === abs);
    return dev && assinDe(sh, dev) && assinDe(sh, dev).tipo === 'xfs' ? dev : null;
  }
  CMD.xfs_fsr = (sh, a) => {
    const args = a.slice(1);
    const v = args.includes('-v');
    const alvos = args.filter(x => !x.startsWith('-'));
    if (!sh._root) return { erro: 'xfs_fsr: cannot open /proc/mounts: Permission denied\n', status: 1 };
    let devs = alvos.length ? alvos.map(x => xfsMontado(sh, x)) : Object.keys(sh.montagens).filter(d => assinDe(sh, d).tipo === 'xfs');
    if (alvos.length && devs.some(d => !d)) return { erro: `xfs_fsr: ${alvos[devs.indexOf(null)]} is not a mounted XFS filesystem\n`, status: 1 };
    let saida = alvos.length ? '' : 'xfs_fsr -m /proc/mounts -t 7200 -f /var/tmp/.fsrlast_xfs ...\n';
    devs.forEach(d => {
      const f = assinDe(sh, d), fr = f.frag || { atual: 0, ideal: 0 };
      saida += `${sh.montagens[d]} start inode=0\n`;
      if (v && fr.atual > fr.ideal) saida += `ino=133\nextents before:${fr.atual - fr.ideal + 1} after:1 DONE ino=133\n`;
      f.frag = { atual: fr.ideal + 2, ideal: fr.ideal };
    });
    if (!alvos.length) saida += `${devs.length ? '' : 'xfs_fsr: no XFS filesystems found\n'}Completed all ${devs.length ? 10 : 0} passes\n`;
    return { saida };
  };
  function xfsDbCmd(f, cmd, est) {
    const [c, ...r] = cmd.trim().split(/\s+/);
    const fr = f.frag || { atual: 1000, ideal: 1000 };
    switch (c) {
      case 'frag': {
        const fat = fr.atual ? ((fr.atual - fr.ideal) / fr.atual * 100).toFixed(2) : '0.00';
        return `actual ${fr.atual}, ideal ${fr.ideal}, fragmentation factor ${fat}%\nNote, this number is largely meaningless.\nFiles on this filesystem average ${(fr.atual / Math.max(1, fr.ideal)).toFixed(2)} extents per file\n`;
      }
      case 'sb': est.sb = true; return '';
      case 'p': case 'print': {
        if (!est.sb) return 'no current type\n';
        const campos = { magicnum: '0x58465342', blocksize: 4096, uuid: f.uuid, fname: `"${f.label || ''}"`, agcount: 4, versionnum: '0xb4a5' };
        if (r[0]) return campos[r[0]] != null ? `${r[0]} = ${campos[r[0]]}\n` : `field ${r[0]} not found\n`;
        return Object.entries(campos).map(([k, v]) => `${k} = ${v}`).join('\n') + '\n';
      }
      case 'label': return `label = "${f.label || ''}"\n`;
      case 'uuid': return `UUID = ${f.uuid}\n`;
      case 'version': return 'versionnum [0xb4a5+0x18a] = V5,NLINK,DIRV2,ALIGN,LOGV2,EXTFLG,MOREBITS,ATTR2,LAZYSBCOUNT,PROJID32BIT,CRC,FTYPE,FINOBT,SPARSE_INODES,REFLINK\n';
      case 'help': return 'frag [-adflqRrv]           -- get file fragmentation data\nlabel [label]              -- write/print FS label\nprint [field]...           -- print the contents of the current object\nquit                       -- exit xfs_db\nsb [agno]                  -- set current address to sb header\nuuid [uuid]                -- write/print FS uuid\nversion                    -- print version information\n';
      default: return `xfs_db: command ${c} not found\n`;
    }
  }
  CMD.xfs_db = (sh, a) => {
    const args = a.slice(1), cmds = [];
    let ro = false, dev = null;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-c') cmds.push(args[++i]);
      else if (args[i] === '-r') ro = true;
      else if (args[i] === '-x' || args[i] === '-f') { /* ignorado */ }
      else dev = args[i];
    }
    if (!dev) return { erro: 'Usage: xfs_db [-ifFrxV] [-p prog] [-l logdev] [-c cmd]... device\n', status: 1 };
    if (!sh._root) return { erro: `xfs_db: cannot open ${dev}: Permission denied\n`, status: 1 };
    const x = xfsAlvo(sh, 'xfs_db', dev);
    if (!x.r) return { erro: x.erro, status: 1 };
    if (!x.f || x.f.tipo !== 'xfs') return { erro: `xfs_db: ${dev} is not a valid XFS filesystem (unexpected SB magic number 0x${hex(8)})\nUse -F to force a read attempt.\n`, status: 1 };
    if (sh.montagens[dev] && !ro) return { erro: `xfs_db: ${dev} contains a mounted filesystem\n\nfatal error -- couldn't initialize XFS library\n`, status: 1 };
    const est = {};
    if (cmds.length) return { saida: cmds.map(c => xfsDbCmd(x.f, c, est)).join('') };
    return iniciarPrograma(sh, io => (function* () {
      for (;;) {
        const l = (yield 'xfs_db> ').trim();
        if (l === 'quit' || l === 'q') return 0;
        if (l) io.out += xfsDbCmd(x.f, l, est);
      }
    })());
  };
  CMD.xfs_admin = (sh, a) => {
    const args = a.slice(1), dev = args[args.length - 1];
    if (!sh._root) return { erro: `xfs_admin: cannot open ${dev}: Permission denied\n`, status: 1 };
    const x = xfsAlvo(sh, 'xfs_admin', dev);
    if (!x.f || x.f.tipo !== 'xfs') return { erro: `xfs_admin: ${dev} is not a valid XFS filesystem\n`, status: 1 };
    const iL = args.indexOf('-L');
    if (iL >= 0) { if (sh.montagens[dev]) return { erro: `xfs_admin: ${dev} contains a mounted filesystem\n`, status: 1 }; x.f.label = args[iL + 1]; return { saida: `writing all SBs\nnew label = "${x.f.label}"\n` }; }
    if (args.includes('-l')) return { saida: `label = "${x.f.label || ''}"\n` };
    if (args.includes('-u')) return { saida: `UUID = ${x.f.uuid}\n` };
    return { erro: 'Usage: xfs_admin [-efjlpuV] [-c 0|1] [-L label] [-U uuid] device\n', status: 1 };
  };

  /* -------------------------------------------- cenário do 104.2 ---- */
  /* ====================== 104.5: permissões e donos ===================== */
  /* Cada entrada de sh.fs ganha `modo` (inteiro, com os bits 7000), `dono`,
     `grupo` e `mtime`. As que vieram de criarFS recebem um padrão na primeira
     consulta (meta): 755/644, aluno sob /home/aluno, root no resto, /tmp 1777.
     As criadas depois passam pelo Proxy (vigiarFS): 666/777 & ~umask, dono =
     usuário atual, grupo herdado de diretório com SGID; sobrescrever um
     arquivo preserva modo e dono. */
  const USUARIOS = {
    root: { uid: 0, gid: 'root', grupos: ['root'] },
    aluno: { uid: 1000, gid: 'aluno', grupos: ['aluno', 'sudo', 'dev'] },
    maria: { uid: 1001, gid: 'maria', grupos: ['maria', 'dev'] },
    joao: { uid: 1002, gid: 'joao', grupos: ['joao'] },
    'www-data': { uid: 33, gid: 'www-data', grupos: ['www-data'] }
  };
  const GRUPOS = { root: 0, adm: 4, 'www-data': 33, tty: 5, sudo: 27, shadow: 42, users: 100, aluno: 1000, maria: 1001, joao: 1002, dev: 1100 };
  const usuarioAtual = sh => sh._comoUser || (sh._root ? 'root' : 'aluno');
  const membro = (u, g) => !!USUARIOS[u] && USUARIOS[u].grupos.includes(g);
  const paiDe = p => p.replace(/\/[^/]+$/, '') || '/';
  const SHIFT = { u: 6, g: 3, o: 0 };

  function meta(sh, p) {
    const e = sh.fs[p];
    if (!e) return null;
    if (e.modo === undefined) {
      const casa = p === '/home/aluno' || p.startsWith('/home/aluno/');
      e.modo = e.dir ? (p === '/tmp' ? 0o1777 : e.semLeitura ? 0o700 : 0o755) : (e.exec ? 0o755 : 0o644);
      e.dono = e.dono || (casa ? 'aluno' : 'root');
      e.grupo = e.grupo || e.dono;
    }
    return e;
  }
  function vigiarFS(sh, alvo) {
    return new Proxy(alvo, {
      /* 104.6: ler sh.fs[p] segue links simbólicos; sh.fs.__raw__ não segue */
      get(o, k) {
        if (k === '__raw__') return o;
        const e = o[k];
        if (typeof k !== 'string' || k[0] !== '/' || (e && e.link === undefined)) return e;
        const r = caminhoReal(o, k);
        return r === null ? undefined : o[r];
      },
      set(o, k, v) {
        if (v && typeof v === 'object' && v.modo === undefined) {
          /* gravar "no link" grava no alvo (e cria o alvo se o link estiver quebrado) */
          if (v.link === undefined && typeof k === 'string' && k[0] === '/') { const r = caminhoReal(o, k); if (r) k = r; }
          const ant = o[k];
          if (ant && !!ant.dir === !!v.dir) {
            const m = meta(sh, k);
            if (!v.dir && v.link === undefined && ant.link === undefined) {
              /* mesmo inode: o conteúdo muda no lugar — todos os hard links veem */
              for (const c of Object.keys(v)) { try { ant[c] = v[c]; } catch (er) { /* getter sem setter */ } }
              if (!('tam' in v)) delete ant.tam;
              if (m.modo & 0o111) ant.exec = true;
              ant.mtime = Date.now();
              return true;
            }
            v.modo = m.modo; v.dono = m.dono; v.grupo = m.grupo;
            if (!v.dir && (m.modo & 0o111)) v.exec = true;
          } else if (!ant) {
            const u = usuarioAtual(sh), d = o[paiDe(k)];
            v.modo = (v.dir || v.exec ? 0o777 : 0o666) & ~(sh.umask || 0);
            v.dono = u;
            v.grupo = USUARIOS[u] ? USUARIOS[u].gid : u;
            if (d && d.dir && d.modo !== undefined && (d.modo & 0o2000)) { v.grupo = d.grupo; if (v.dir) v.modo |= 0o2000; }
            if (!v.dir) v.exec = (v.modo & 0o111) !== 0 && !!v.exec;
            if (v.link !== undefined) { v.modo = 0o777; v.exec = false; }
          }
          v.mtime = Date.now();
        }
        o[k] = v;
        return true;
      }
    });
  }
  /* op: 4 = r, 2 = w, 1 = x */
  function pode(sh, p, op) {
    const e = meta(sh, p);
    if (!e) return false;
    const u = usuarioAtual(sh);
    if (u === 'root') return op !== 1 || !!e.dir || (e.modo & 0o111) !== 0;
    const s = u === e.dono ? 6 : membro(u, e.grupo) ? 3 : 0;
    return ((e.modo >> s) & op) !== 0;
  }
  const podeCriar = (sh, p) => { const d = paiDe(p); return !sh.fs[d] || (pode(sh, d, 2) && pode(sh, d, 1)); };
  const podeGravar = (sh, p) => sh.fs[p] ? pode(sh, p, 2) : podeCriar(sh, p);

  function modoTxt(e) {
    const m = e.modo;
    return (e.link !== undefined ? 'l' : e.dir ? 'd' : e.dispositivo ? e.dispositivo.tipo : '-') + [6, 3, 0].map((s, i) => {
      const x = (m >> s) & 1, esp = [0o4000, 0o2000, 0o1000][i];
      let c = x ? 'x' : '-';
      if (m & esp) c = i === 2 ? (x ? 't' : 'T') : (x ? 's' : 'S');
      return ((m >> s) & 4 ? 'r' : '-') + ((m >> s) & 2 ? 'w' : '-') + c;
    }).join('');
  }
  const tamanhoDe = e => e.dispositivo ? `${e.dispositivo.major}, ${e.dispositivo.minor}` : e.link !== undefined ? new TextEncoder().encode(e.link).length : e.dir ? 4096 : e.tam != null ? e.tam : new TextEncoder().encode(e.conteudo || '').length;
  const nLinks = (sh, p) => {
    const e = lst(sh, p) || sh.fs[p];
    if (!e.dir) { const raw = sh.fs.__raw__; return Object.keys(raw).filter(q => raw[q] === e).length || 1; }
    const pref = p === '/' ? '/' : p + '/';
    return 2 + Object.keys(sh.fs).filter(q => q.startsWith(pref) && !q.slice(pref.length).includes('/') && q !== p && sh.fs[q].dir).length;
  };
  const MESES_LS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dataLs(t) {
    const d = new Date(t), z = n => String(n).padStart(2, '0');
    const ini = `${MESES_LS[d.getMonth()]} ${String(d.getDate()).padStart(2)}`;
    return Date.now() - t > 180 * 86400000 ? `${ini}  ${d.getFullYear()}` : `${ini} ${z(d.getHours())}:${z(d.getMinutes())}`;
  }
  function linhasLongas(sh, itens, numerico, marca, comInode) {
    const rows = itens.map(([n, p]) => {
      const e = metaL(sh, p);
      return [modoTxt(e), String(nLinks(sh, p)), numerico ? String(USUARIOS[e.dono] ? USUARIOS[e.dono].uid : e.dono) : e.dono,
        numerico ? String(GRUPOS[e.grupo] ?? e.grupo) : e.grupo, String(tamanhoDe(e)), dataLs(e.mtime || sh.t0 - 2 * 86400000), marca(p, n) + (e.link !== undefined ? ' -> ' + e.link : ''), String(inodeDe(e))];
    });
    const w = [1, 2, 3, 4, 7].map(i => Math.max(0, ...rows.map(r => r[i].length)));
    return rows.map(r => `${comInode ? r[7].padStart(w[4]) + ' ' : ''}${r[0]} ${r[1].padStart(w[0])} ${r[2].padEnd(w[1])} ${r[3].padEnd(w[2])} ${r[4].padStart(w[3])} ${r[5]} ${r[6]}`).join('\n') + (rows.length ? '\n' : '');
  }
  const blocosDe = (sh, p) => { const e = metaL(sh, p); return e.link !== undefined ? 0 : e.dir ? 4 : Math.ceil(tamanhoDe(e) / 4096) * 4; };

  /* modo octal ou simbólico → novo modo (null = inválido). Sem "quem", vale
     "a", mas os bits da umask não são afetados (como no GNU chmod). */
  function aplicarModo(spec, modo, dir, umask) {
    if (/^[0-7]{1,4}$/.test(spec)) {
      let n = parseInt(spec, 8);
      if (dir && spec.length <= 3) n |= modo & 0o6000;     // GNU: 3 dígitos não limpam SUID/SGID de diretório
      return n;
    }
    let m = modo;
    for (const cl of String(spec).split(',')) {
      const mm = cl.match(/^([ugoa]*)((?:[-+=](?:[rwxXst]*|[ugo]))+)$/);
      if (!mm) return null;
      const quem = mm[1], alvo = quem.replace(/a/g, 'ugo') || 'ugo';
      for (const [, op, perms] of mm[2].matchAll(/([-+=])([rwxXst]*|[ugo])/g)) {
        let bits = 0;
        if (/^[ugo]$/.test(perms)) {
          const v = (m >> SHIFT[perms]) & 7;
          for (const w of alvo) bits |= v << SHIFT[w];
        } else for (const c of perms) for (const w of alvo) {
          const s = SHIFT[w];
          if (c === 'r') bits |= 4 << s;
          else if (c === 'w') bits |= 2 << s;
          else if (c === 'x') bits |= 1 << s;
          else if (c === 'X') { if (dir || (m & 0o111)) bits |= 1 << s; }
          else if (c === 's') { if (w === 'u') bits |= 0o4000; if (w === 'g') bits |= 0o2000; }
          else if (c === 't') { if (w === 'o') bits |= 0o1000; }
        }
        if (!quem) bits &= ~umask;
        if (op === '+') m |= bits;
        else if (op === '-') m &= ~bits;
        else {
          let limpa = 0;
          for (const w of alvo) limpa |= 7 << SHIFT[w];
          if (alvo.includes('u')) limpa |= 0o4000;
          if (alvo.includes('g') && !dir) limpa |= 0o2000;
          if (alvo.includes('o')) limpa |= 0o1000;
          m = (m & ~limpa) | bits;
        }
      }
    }
    return m;
  }
  const oct4 = m => (m & 0o7777).toString(8).padStart(4, '0');

  function opcoesRec(a, extra) {
    const o = { rec: false, verb: false, mud: false, pos: [] };
    for (const x of a.slice(1)) {
      if (x === '-R' || x === '--recursive') o.rec = true;
      else if (x === '-v' || x === '--verbose') o.verb = true;
      else if (x === '-c' || x === '--changes') o.mud = true;
      else if (/^-[Rvcf]+$/.test(x)) { if (x.includes('R')) o.rec = true; if (x.includes('v')) o.verb = true; if (x.includes('c')) o.mud = true; }
      else if (extra && x.startsWith('-') && !/^-[rwxXst]+$/.test(x)) {}
      else o.pos.push(x);
    }
    return o;
  }
  function paraCada(sh, prog, o, fn) {
    let erro = '', status = 0;
    o.pos.slice(1).forEach(n => {
      const p = resolver(sh, n);
      if (!sh.fs[p]) { erro += `${prog}: cannot access '${n}': No such file or directory\n`; status = 1; return; }
      const r = fn(n, p);
      if (r) { erro += r; status = 1; }
      if (o.rec && sh.fs[p].dir)
        Object.keys(sh.fs).filter(k => k.startsWith(p + '/')).sort().forEach(k => { const r2 = fn(n.replace(/\/$/, '') + k.slice(p.length), k); if (r2) { erro += r2; status = 1; } });
    });
    return { erro, status };
  }
  const usoFalta = (prog, pos) => ({ erro: (pos.length ? `${prog}: missing operand after '${pos[0]}'\n` : `${prog}: missing operand\n`) + `Try '${prog} --help' for more information.\n`, status: 1 });

  CMD.chmod = (sh, a) => {
    const o = opcoesRec(a);
    if (o.pos.length < 2) return usoFalta('chmod', o.pos);
    const spec = o.pos[0];
    if (aplicarModo(spec, 0, false, 0) === null) return { erro: `chmod: invalid mode: '${spec}'\nTry 'chmod --help' for more information.\n`, status: 1 };
    let saida = '';
    const r = paraCada(sh, 'chmod', o, (n, p) => {
      const e = meta(sh, p), u = usuarioAtual(sh);
      if (u !== 'root' && u !== e.dono) return `chmod: changing permissions of '${n}': Operation not permitted\n`;
      const ant = e.modo, novo = aplicarModo(spec, ant, !!e.dir, sh.umask);
      e.modo = novo;
      if (!e.dir) e.exec = (novo & 0o111) !== 0;
      const t = m => modoTxt({ modo: m, dir: e.dir }).slice(1);
      if (o.verb || (o.mud && ant !== novo))
        saida += ant === novo ? `mode of '${n}' retained as ${oct4(novo)} (${t(novo)})\n` : `mode of '${n}' changed from ${oct4(ant)} (${t(ant)}) to ${oct4(novo)} (${t(novo)})\n`;
    });
    return { saida, ...r };
  };

  CMD.chown = (sh, a) => {
    const o = opcoesRec(a, true);
    if (o.pos.length < 2) return usoFalta('chown', o.pos);
    const spec = o.pos[0], m = spec.match(/^([^:.]*)(?:([:.])(.*))?$/);
    const u = m[1];
    let g = m[3];
    if (u && !USUARIOS[u]) return { erro: `chown: invalid user: '${spec}'\n`, status: 1 };
    if (m[2] && !g && u) g = USUARIOS[u].gid;                 // "maria:" = grupo de login da maria
    if (g && GRUPOS[g] === undefined) return { erro: `chown: invalid group: '${spec}'\n`, status: 1 };
    const eu = usuarioAtual(sh);
    let saida = '';
    const r = paraCada(sh, 'chown', o, (n, p) => {
      const e = meta(sh, p);
      if (eu !== 'root' && !(eu === e.dono && (!u || u === eu) && (!g || membro(eu, g))))
        return `chown: changing ownership of '${n}': Operation not permitted\n`;
      const ant = `${e.dono}:${e.grupo}`;
      if (u) e.dono = u;
      if (g) e.grupo = g;
      if (!e.dir && (e.modo & 0o111)) e.modo &= ~0o6000;      // o kernel limpa SUID/SGID ao trocar o dono
      const novo = `${e.dono}:${e.grupo}`;
      if (o.verb || (o.mud && ant !== novo)) saida += ant === novo ? `ownership of '${n}' retained as ${novo}\n` : `changed ownership of '${n}' from ${ant} to ${novo}\n`;
    });
    return { saida, ...r };
  };

  CMD.chgrp = (sh, a) => {
    const o = opcoesRec(a, true);
    if (o.pos.length < 2) return usoFalta('chgrp', o.pos);
    const g = o.pos[0];
    if (GRUPOS[g] === undefined) return { erro: `chgrp: invalid group: '${g}'\n`, status: 1 };
    const eu = usuarioAtual(sh);
    let saida = '';
    const r = paraCada(sh, 'chgrp', o, (n, p) => {
      const e = meta(sh, p);
      if (eu !== 'root' && !(eu === e.dono && membro(eu, g))) return `chgrp: changing group of '${n}': Operation not permitted\n`;
      const ant = e.grupo;
      e.grupo = g;
      if (!e.dir && (e.modo & 0o111)) e.modo &= ~0o6000;
      if (o.verb || (o.mud && ant !== g)) saida += ant === g ? `group of '${n}' retained as ${g}\n` : `changed group of '${n}' from ${ant} to ${g}\n`;
    });
    return { saida, ...r };
  };

  CMD.umask = (sh, a) => {
    const args = a.slice(1), simb = args.includes('-S');
    const v = args.find(x => x !== '-S' && x !== '-p');
    const txtS = m => { const p = 0o777 & ~m; return ['u', 'g', 'o'].map(c => c + '=' + ['r', 'w', 'x'].filter((_, j) => p & ((4 >> j) << SHIFT[c])).join('')).join(','); };
    if (!v) return { saida: simb ? txtS(sh.umask) + '\n' : (args.includes('-p') ? 'umask ' : '') + oct4(sh.umask) + '\n' };
    if (/^\d+$/.test(v)) {
      if (!/^[0-7]+$/.test(v) || parseInt(v, 8) > 0o777) return { erro: `bash: umask: ${v}: octal number out of range\n`, status: 1 };
      sh.umask = parseInt(v, 8);
      return {};
    }
    const perm = /[Xst]/.test(v) ? null : aplicarModo(v, 0o777 & ~sh.umask, true, 0);
    if (perm === null) return { erro: `bash: umask: \`${v.replace(/^[ugoa]*/, '').charAt(0) || v}': invalid symbolic mode operator\n`, status: 1 };
    sh.umask = 0o777 & ~perm;
    return simb ? { saida: txtS(sh.umask) + '\n' } : {};
  };

  CMD.stat = (sh, a) => {
    const args = a.slice(1), arqs = [];
    let fmt = null, seguir = false;
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-L' || x === '--dereference') seguir = true;
      else if (x === '-c' || x === '--format' || x === '--printf') fmt = args[++i];
      else if (x.startsWith('--format=')) fmt = x.slice(9);
      else if (/^-c./.test(x)) fmt = x.slice(2);
      else if (!x.startsWith('-')) arqs.push(x);
    }
    if (!arqs.length) return { erro: "stat: missing operand\nTry 'stat --help' for more information.\n", status: 1 };
    let saida = '', erro = '', status = 0;
    arqs.forEach(n => {
      const p = resolver(sh, n), e = seguir ? meta(sh, p) : metaL(sh, p);
      if (!e) { erro += `stat: cannot statx '${n}': No such file or directory\n`; status = 1; return; }
      const tam = tamanhoDe(e), tipo = e.link !== undefined ? 'symbolic link' : e.dir ? 'directory' : tam ? 'regular file' : 'regular empty file';
      const uid = USUARIOS[e.dono] ? USUARIOS[e.dono].uid : 0, gid = GRUPOS[e.grupo] ?? 0;
      if (fmt != null) {
        saida += fmt.replace(/%([aAUGugnsFihN%])/g, (x, c) => ({ a: (e.modo & 0o7777).toString(8), A: modoTxt(e), U: e.dono, G: e.grupo, u: uid, g: gid, n, s: tam, F: tipo, i: inodeDe(e), h: nLinks(sh, p), N: e.link !== undefined ? `'${n}' -> '${e.link}'` : `'${n}'`, '%': '%' })[c]) + '\n';
        return;
      }
      const ino = inodeDe(e);
      const d = new Date(e.mtime || sh.t0 - 2 * 86400000), z = (v, k = 2) => String(v).padStart(k, '0');
      const off = -d.getTimezoneOffset(), tz = (off >= 0 ? '+' : '-') + z(Math.floor(Math.abs(off) / 60)) + z(Math.abs(off) % 60);
      const dt = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}.${z(d.getMilliseconds(), 3)}000000 ${tz}`;
      saida += `  File: ${n}${e.link !== undefined ? ' -> ' + e.link : ''}\n  Size: ${String(tam).padEnd(10)}\tBlocks: ${String(e.link !== undefined ? 0 : e.dir ? 8 : Math.ceil(tam / 4096) * 8).padEnd(10)} IO Block: 4096   ${tipo}\n` +
        `Device: 802h/2050d\tInode: ${String(ino).padEnd(10)}  Links: ${nLinks(sh, p)}\n` +
        `Access: (${oct4(e.modo)}/${modoTxt(e)})  Uid: (${String(uid).padStart(5)}/${e.dono.padStart(8)})   Gid: (${String(gid).padStart(5)}/${e.grupo.padStart(8)})\n` +
        `Access: ${dt}\nModify: ${dt}\nChange: ${dt}\n Birth: -\n`;
    });
    return { saida, erro, status };
  };

  CMD.id = (sh, a) => {
    const args = a.slice(1), fl = args.filter(x => x.startsWith('-')).join('');
    const nome = args.find(x => !x.startsWith('-')) || usuarioAtual(sh), U = USUARIOS[nome];
    if (!U) return { erro: `id: '${nome}': no such user\n`, status: 1 };
    const nm = /n/.test(fl);
    if (/u/.test(fl)) return { saida: (nm ? nome : U.uid) + '\n' };
    if (/G/.test(fl)) return { saida: U.grupos.map(g => nm ? g : GRUPOS[g]).join(' ') + '\n' };
    if (/g/.test(fl)) return { saida: (nm ? U.gid : GRUPOS[U.gid]) + '\n' };
    return { saida: `uid=${U.uid}(${nome}) gid=${GRUPOS[U.gid]}(${U.gid}) groups=${U.grupos.map(g => `${GRUPOS[g]}(${g})`).join(',')}\n` };
  };
  CMD.groups = (sh, a) => {
    const nomes = a.slice(1);
    if (!nomes.length) return { saida: USUARIOS[usuarioAtual(sh)].grupos.join(' ') + '\n' };
    let saida = '', erro = '';
    nomes.forEach(n => { if (USUARIOS[n]) saida += `${n} : ${USUARIOS[n].grupos.join(' ')}\n`; else erro += `groups: '${n}': no such user\n`; });
    return { saida, erro, status: erro ? 1 : 0 };
  };
  CMD.whoami = sh => ({ saida: usuarioAtual(sh) + '\n' });

  /* Cenário do lab: ~/perm com arquivos para ajustar, um arquivo da maria em
     /tmp (sticky), /srv/equipe para o SGID e binários SUID/SGID em /usr/bin. */
  function ambiente1045(sh) {
    const antigo = Date.parse('2024-02-06T12:49:00');
    const F = (p, e, modo, dono, grupo, mtime) => { sh.fs[p] = { ...e, modo, dono, grupo: grupo || dono, mtime: mtime || Date.now() - 3600000 }; };
    F('/home/aluno/perm', { dir: true }, 0o755, 'aluno');
    F('/home/aluno/perm/relatorio.txt', { conteudo: 'relatório trimestral de vendas\n' }, 0o644, 'aluno');
    F('/home/aluno/perm/deploy.sh', { conteudo: '#!/bin/bash\necho "deploy concluído"\n' }, 0o644, 'aluno');
    F('/home/aluno/perm/segredo.txt', { conteudo: 'senha do wifi: lpic101\n' }, 0o644, 'aluno');
    F('/home/aluno/perm/publico', { dir: true }, 0o755, 'aluno');
    F('/home/aluno/perm/publico/cardapio.txt', { conteudo: 'segunda: feijoada\n' }, 0o644, 'aluno');
    F('/tmp/rascunho-maria.txt', { conteudo: 'rascunho da maria — não apague\n' }, 0o644, 'maria');
    F('/srv', { dir: true }, 0o755, 'root');
    F('/srv/equipe', { dir: true }, 0o755, 'root');
    if (!sh.fs['/usr']) F('/usr', { dir: true }, 0o755, 'root', 'root', antigo);
    if (!sh.fs['/usr/bin']) F('/usr/bin', { dir: true }, 0o755, 'root', 'root', antigo);
    const bin = 'echo "(simulador) este programa não está implementado aqui"\n';
    F('/usr/bin/passwd', { conteudo: bin, tam: 59976, exec: true }, 0o4755, 'root', 'root', antigo);
    F('/usr/bin/su', { conteudo: bin, tam: 55672, exec: true }, 0o4755, 'root', 'root', antigo);
    F('/usr/bin/wall', { conteudo: bin, tam: 35048, exec: true }, 0o2755, 'root', 'tty', antigo);
    F('/usr/bin/chage', { conteudo: bin, tam: 72184, exec: true }, 0o2755, 'root', 'shadow', antigo);
    F('/etc/shadow', { conteudo: 'root:*:19769:0:99999:7:::\naluno:$y$j9T$Qx0lpic$KpZ3w8:19769:0:99999:7:::\n' }, 0o640, 'root', 'shadow');
    sh.fs['/etc/passwd'].conteudo += 'maria:x:1001:1001:Maria:/home/maria:/bin/bash\njoao:x:1002:1002:João:/home/joao:/bin/bash\n';
  }

  /* ============================ 104.6: links ============================ */
  /* Hard link = duas chaves de sh.fs apontando para o MESMO objeto (o inode).
     Link simbólico = entrada { link: 'texto' }. O Proxy (vigiarFS) segue os
     links em toda leitura sh.fs[p]; sh.fs.__raw__ dá o objeto sem seguir
     (lstat), usado por ls -l, rm, mv, find, stat e ln. */
  function normalizarCaminho(p) {
    const out = [];
    p.split('/').forEach(s => { if (!s || s === '.') return; if (s === '..') out.pop(); else out.push(s); });
    return '/' + out.join('/');
  }
  function caminhoReal(raw, p, seguirUltimo = true, prof = 0) {
    if (prof > 40) return null;
    const segs = p.split('/').filter(Boolean);
    let cur = '';
    for (let i = 0; i < segs.length; i++) {
      if (segs[i] === '.' ) continue;
      if (segs[i] === '..') { cur = cur.replace(/\/[^/]*$/, ''); continue; }
      const nxt = cur + '/' + segs[i], e = raw[nxt];
      if (e && e.link !== undefined && (i < segs.length - 1 || seguirUltimo)) {
        const base = e.link.startsWith('/') ? e.link : (cur || '') + '/' + e.link;
        const resto = segs.slice(i + 1).join('/');
        return caminhoReal(raw, normalizarCaminho(base + (resto ? '/' + resto : '')), seguirUltimo, prof + 1);
      }
      cur = nxt;
    }
    return cur || '/';
  }
  const lst = (sh, p) => sh.fs.__raw__[p];
  let PROX_INO = 1310720;
  const inodeDe = e => { if (!e.ino) e.ino = ++PROX_INO; return e.ino; };
  /* metadados sem seguir o link */
  function metaL(sh, p) {
    const e = lst(sh, p);
    if (!e) return meta(sh, p);
    if (e.link === undefined) return meta(sh, p);
    if (e.modo === undefined) { e.modo = 0o777; e.dono = e.dono || 'root'; e.grupo = e.grupo || e.dono; }
    return e;
  }
  function relativo(de, para) {
    const a = de.split('/').filter(Boolean), b = para.split('/').filter(Boolean);
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/') || '.';
  }

  CMD.ln = (sh, a) => {
    let simb = false, forca = false, verb = false, semDeref = false, rel = false;
    const pos = [];
    for (const x of a.slice(1)) {
      if (x === '--symbolic') simb = true;
      else if (x === '--force') forca = true;
      else if (x === '--verbose') verb = true;
      else if (x === '--no-dereference' || x === '--no-target-directory') semDeref = true;
      else if (x === '--relative') rel = simb = true;
      else if (/^-[sfvnrTi]+$/.test(x)) {
        if (x.includes('s')) simb = true; if (x.includes('f')) forca = true; if (x.includes('v')) verb = true;
        if (/[nT]/.test(x)) semDeref = true; if (x.includes('r')) rel = true;
      } else if (x.startsWith('-') && x !== '-') return { erro: `ln: invalid option -- '${x.replace(/^-+/, '').charAt(0)}'\nTry 'ln --help' for more information.\n`, status: 1 };
      else pos.push(x);
    }
    if (!pos.length) return { erro: "ln: missing file operand\nTry 'ln --help' for more information.\n", status: 1 };
    const destNome = pos.length === 1 ? '.' : pos.pop();
    const destP = resolver(sh, destNome), rawD = lst(sh, destP);
    const destEhDir = !!(sh.fs[destP] && sh.fs[destP].dir) && !(semDeref && rawD && rawD.link !== undefined);
    if (pos.length > 1 && !destEhDir) return { erro: `ln: target '${destNome}' is not a directory\n`, status: 1 };
    const raw = sh.fs.__raw__;
    let saida = '', erro = '', status = 0;
    for (const t of pos) {
      const base = t.replace(/\/+$/, '').split('/').pop();
      const destReal = destEhDir ? (caminhoReal(raw, destP) || destP) : destP;
      const nomeLink = destEhDir ? (destReal === '/' ? '' : destReal) + '/' + base : destP;
      const exib = destEhDir ? destNome.replace(/\/+$/, '') + '/' + base : destNome;
      const tipoTxt = simb ? 'symbolic link' : 'hard link';
      const falha = m => { erro += `ln: failed to create ${tipoTxt} '${exib}'${m}\n`; status = 1; };
      const existente = raw[nomeLink];
      let src = null;
      if (!simb) {
        const srcP = resolver(sh, t);
        src = lst(sh, srcP) || sh.fs[srcP];
        if (!src) { erro += `ln: failed to access '${t}': No such file or directory\n`; status = 1; continue; }
        if (src.dir) { erro += `ln: ${t}: hard link not allowed for directory\n`; status = 1; continue; }
        if (existente === src) { erro += `ln: '${t}' and '${exib}' are the same file\n`; status = 1; continue; }
      }
      if (existente) {
        if (!forca) { falha(simb ? ': File exists' : ': File exists'); continue; }
        if (existente.dir) { erro += `ln: '${exib}': cannot overwrite directory\n`; status = 1; continue; }
      }
      if (!sh.fs[paiDe(caminhoReal(raw, nomeLink, false) || nomeLink)]) { falha(': No such file or directory'); continue; }
      if (!simb) {
        const devSrc = montagemDe(sh, caminhoReal(raw, resolver(sh, t), false) || '/');
        const devDst = montagemDe(sh, caminhoReal(raw, paiDe(nomeLink)) || '/');
        if (devSrc !== devDst) { erro += `ln: failed to create hard link '${exib}' => '${t}': Invalid cross-device link\n`; status = 1; continue; }
      }
      if (!podeCriar(sh, nomeLink)) { falha(': Permission denied'); continue; }
      if (existente) delete raw[nomeLink];
      if (simb) {
        const texto = rel ? relativo(caminhoReal(raw, paiDe(nomeLink)) || paiDe(nomeLink), resolver(sh, t)) : t;
        sh.fs[nomeLink] = { link: texto };
        if (verb) saida += `'${exib}' -> '${texto}'\n`;
      } else {
        raw[nomeLink] = src;
        if (verb) saida += `'${exib}' => '${t}'\n`;
      }
    }
    return { saida, erro, status };
  };

  CMD.readlink = (sh, a) => {
    const fl = a.slice(1).filter(x => /^-[a-z]+$/.test(x)).join('');
    const nomes = a.slice(1).filter(x => !x.startsWith('-'));
    if (!nomes.length) return { erro: "readlink: missing operand\nTry 'readlink --help' for more information.\n", status: 1 };
    let saida = '', status = 0;
    const raw = sh.fs.__raw__;
    nomes.forEach(n => {
      const p = resolver(sh, n);
      if (/[fem]/.test(fl)) {
        const r = caminhoReal(raw, p);
        if (r === null || (/e/.test(fl) && !raw[r]) || (/f/.test(fl) && !sh.fs[paiDe(r)])) { status = 1; return; }
        saida += r + '\n';
      } else {
        const e = raw[p];
        if (!e || e.link === undefined) { status = 1; return; }
        saida += e.link + '\n';
      }
    });
    return { saida, status };
  };
  CMD.realpath = (sh, a) => {
    const nomes = a.slice(1).filter(x => !x.startsWith('-'));
    if (!nomes.length) return { erro: "realpath: missing operand\nTry 'realpath --help' for more information.\n", status: 1 };
    let saida = '', erro = '', status = 0;
    nomes.forEach(n => {
      const r = caminhoReal(sh.fs.__raw__, resolver(sh, n));
      if (r === null) { erro += `realpath: ${n}: Too many levels of symbolic links\n`; status = 1; return; }
      if (!sh.fs[r] && !sh.fs[paiDe(r)]) { erro += `realpath: ${n}: No such file or directory\n`; status = 1; return; }
      saida += r + '\n';
    });
    return { saida, erro, status };
  };
  CMD.unlink = (sh, a) => {
    const nomes = a.slice(1);
    if (nomes.length !== 1) return { erro: nomes.length ? `unlink: extra operand '${nomes[1]}'\nTry 'unlink --help' for more information.\n` : "unlink: missing operand\nTry 'unlink --help' for more information.\n", status: 1 };
    const p = resolver(sh, nomes[0]), e = lst(sh, p);
    if (!e) return { erro: `unlink: cannot unlink '${nomes[0]}': No such file or directory\n`, status: 1 };
    if (e.dir) return { erro: `unlink: cannot unlink '${nomes[0]}': Is a directory\n`, status: 1 };
    if (!(pode(sh, paiDe(p), 2) && pode(sh, paiDe(p), 1))) return { erro: `unlink: cannot unlink '${nomes[0]}': Permission denied\n`, status: 1 };
    delete sh.fs.__raw__[p];
    return {};
  };

  /* Cenário do lab: ~/links com um relatório, um diretório de configuração e
     duas versões de um app com o link "atual"; /boot/efi é outro sistema de
     arquivos (vfat), para o erro de hard link entre dispositivos. */
  function ambiente1046(sh) {
    const F = (p, e) => { sh.fs[p] = { ...e, modo: e.dir ? 0o755 : e.link !== undefined ? 0o777 : 0o644, dono: p.startsWith('/home/aluno') ? 'aluno' : 'root', grupo: p.startsWith('/home/aluno') ? 'aluno' : 'root', mtime: Date.now() - 3600000 }; };
    F('/home/aluno/links', { dir: true });
    F('/home/aluno/links/relatorio.txt', { conteudo: 'relatório anual — versão final\n' });
    F('/home/aluno/links/config', { dir: true });
    F('/home/aluno/links/config/app.conf', { conteudo: 'porta=8080\nlog=/var/log/app.log\n' });
    F('/home/aluno/links/versoes', { dir: true });
    F('/home/aluno/links/versoes/app-1.0', { dir: true });
    F('/home/aluno/links/versoes/app-1.0/LEIA-ME', { conteudo: 'app versão 1.0\n' });
    F('/home/aluno/links/versoes/app-2.0', { dir: true });
    F('/home/aluno/links/versoes/app-2.0/LEIA-ME', { conteudo: 'app versão 2.0\n' });
    F('/home/aluno/links/atual', { link: 'versoes/app-1.0' });
    if (!sh.fs['/boot']) F('/boot', { dir: true });
    if (!sh.fs['/boot/efi']) F('/boot/efi', { dir: true });
  }

  /* find (104.7): expressão completa — ( ) ! -not -a -and -o -or, testes,
     ações (-print -ls -exec -ok -delete -prune -quit) e opções globais
     (-maxdepth -mindepth -xdev/-mount). Sem ação na expressão, vale
     ( expr ) -print. Uma palavra que não começa com "-" depois da
     expressão é o erro clássico do glob sem aspas. */
  CMD.find = (sh, a) => {
    const args = a.slice(1);
    const dirs = [];
    let i = 0;
    while (i < args.length && !/^[-!(]/.test(args[i]) && args[i] !== '!') dirs.push(args[i++]);
    let maxd = Infinity, mind = 0, xdev = false, temAcao = false, sair = false;
    const agora = Date.now();
    const re = (g, ci) => new RegExp(globParaRe(g).source, ci ? 'i' : '');
    const mtimeDe = f => f.mtime || sh.t0 - 2 * 86400000;
    const comparar = (sp, v) => { const n = +String(sp).replace(/^[-+]/, ''); return sp[0] === '+' ? v > n : sp[0] === '-' ? v < n : v === n; };
    const UNID = { b: 512, c: 1, w: 2, k: 1024, M: 1048576, G: 1073741824 };
    let anterior = null;
    const erroF = m => { throw new Error(m); };
    const arg = nome => { if (i >= args.length) erroF(`find: missing argument to \`${nome}'`); return args[i++]; };

    /* ---- parser: or → and → not → primário ---- */
    function pOr() { let e = pAnd(); while (args[i] === '-o' || args[i] === '-or') { i++; const d = pAnd(); const l = e; e = (p, f, c) => l(p, f, c) || d(p, f, c); } return e; }
    function pAnd() {
      let e = pNot();
      while (i < args.length && args[i] !== '-o' && args[i] !== '-or' && args[i] !== ')') {
        if (args[i] === '-a' || args[i] === '-and') i++;
        const d = pNot(), l = e;
        e = (p, f, c) => l(p, f, c) && d(p, f, c);
      }
      return e;
    }
    function pNot() { if (args[i] === '!' || args[i] === '-not') { i++; const e = pNot(); return (p, f, c) => !e(p, f, c); } return pPrim(); }
    function pPrim() {
      if (i >= args.length) erroF("find: expected an expression after '" + (args[i - 1] || '') + "'");
      const x = args[i++];
      const ant = anterior; anterior = x;
      if (x === '(') { const e = pOr(); if (args[i] !== ')') erroF("find: invalid expression; you have used a binary operator ')' with nothing before it."); i++; return e; }
      if (x === ')') erroF("find: invalid expression; you have used a binary operator ')' with nothing before it.");
      const V = () => true;
      switch (x) {
        case '-name': { const r = re(arg(x)); return p => r.test(p.split('/').pop() || '/'); }
        case '-iname': { const r = re(arg(x), true); return p => r.test(p.split('/').pop() || '/'); }
        case '-path': case '-wholename': { const r = re(arg(x)); return (p, f, c) => r.test(c.mostrado); }
        case '-ipath': case '-iwholename': { const r = re(arg(x), true); return (p, f, c) => r.test(c.mostrado); }
        case '-regex': case '-iregex': { const r = new RegExp('^(?:' + arg(x) + ')$', x === '-iregex' ? 'i' : ''); return (p, f, c) => r.test(c.mostrado); }
        case '-type': { const ty = arg(x); return (p, f) => ty === 'l' ? f.link !== undefined : f.link !== undefined ? false : ty === 'd' ? !!f.dir : ty === 'f' ? !f.dir && !f.nulo : false; }
        case '-xtype': { const ty = arg(x); return (p, f) => { const g = sh.fs[p]; return ty === 'l' ? f.link !== undefined && !g : !g ? false : ty === 'd' ? !!g.dir : ty === 'f' ? !g.dir : false; }; }
        case '-inum': { const n = +arg(x); return (p, f) => inodeDe(f) === n; }
        case '-samefile': { const ref = arg(x), rp = resolver(sh, ref), alvoF = lst(sh, rp) || sh.fs[rp]; if (!alvoF) erroF(`find: '${ref}': No such file or directory`); return (p, f) => f === alvoF; }
        case '-links': { const sp = arg(x); return p => comparar(sp, nLinks(sh, p)); }
        case '-empty': return (p, f) => f.dir ? !Object.keys(sh.fs.__raw__).some(q => q.startsWith(p + '/')) : f.link === undefined && tamanhoDe(f) === 0;
        case '-perm': {
          const sp = arg(x), md = sp[0] === '-' ? 'todos' : sp[0] === '/' ? 'algum' : 'exato';
          const alvoP = aplicarModo(md === 'exato' ? sp : sp.slice(1), 0, false, 0);
          if (alvoP === null) erroF(`find: invalid mode \u2018${sp}\u2019`);
          return p => { const mm = metaL(sh, p).modo & 0o7777; return md === 'exato' ? mm === alvoP : md === 'todos' ? (mm & alvoP) === alvoP : alvoP === 0 || (mm & alvoP) !== 0; };
        }
        case '-user': { const u = arg(x); if (!USUARIOS[u] && !/^\d+$/.test(u)) erroF(`find: '${u}' is not the name of a known user`); return p => metaL(sh, p).dono === u; }
        case '-group': { const g = arg(x); if (GRUPOS[g] === undefined && !/^\d+$/.test(g)) erroF(`find: '${g}' is not the name of an existing group`); return p => metaL(sh, p).grupo === g; }
        case '-nouser': return p => !USUARIOS[metaL(sh, p).dono];
        case '-size': {
          const sp = arg(x), m = sp.match(/^([-+]?)(\d+)([bcwkMG]?)$/);
          if (!m) erroF(`find: invalid -size type \`${sp.replace(/^[-+]?\d+/, '')}'`);
          const un = UNID[m[3] || 'b'];
          return (p, f) => comparar(m[1] + m[2], Math.ceil(tamanhoDe(metaL(sh, p)) / un));
        }
        case '-mtime': case '-atime': case '-ctime': { const sp = arg(x); if (!/^[-+]?\d+$/.test(sp)) erroF(`find: invalid argument \`${sp}' to \`${x}'`); return (p, f) => comparar(sp, Math.floor((agora - mtimeDe(f)) / 86400000)); }
        case '-mmin': case '-amin': case '-cmin': { const sp = arg(x); return (p, f) => comparar(sp, Math.ceil((agora - mtimeDe(f)) / 60000)); }
        case '-newer': { const ref = arg(x), rf = sh.fs[resolver(sh, ref)]; if (!rf) erroF(`find: '${ref}': No such file or directory`); const t = mtimeDe(rf); return (p, f) => mtimeDe(f) > t; }
        case '-readable': return p => pode(sh, p, 4);
        case '-writable': return p => pode(sh, p, 2);
        case '-executable': return p => pode(sh, p, 1);
        case '-true': return V;
        case '-false': return () => false;
        case '-maxdepth': maxd = +arg(x); return V;
        case '-mindepth': mind = +arg(x); return V;
        case '-xdev': case '-mount': xdev = true; return V;
        case '-print': temAcao = true; return (p, f, c) => { c.out.push(c.mostrado + '\n'); return true; };
        case '-print0': temAcao = true; return (p, f, c) => { c.out.push(c.mostrado + '\0'); return true; };
        case '-ls': temAcao = true; return (p, f, c) => {
          const e = metaL(sh, p);
          c.out.push(`${String(inodeDe(e)).padStart(7)} ${String(blocosDe(sh, p)).padStart(6)} ${modoTxt(e)} ${String(nLinks(sh, p)).padStart(3)} ${e.dono.padEnd(8)} ${e.grupo.padEnd(8)} ${String(tamanhoDe(e)).padStart(8)} ${dataLs(mtimeDe(e))} ${c.mostrado}${e.link !== undefined ? ' -> ' + e.link : ''}\n`);
          return true;
        };
        case '-delete': temAcao = true; return (p, f, c) => { c.apagar.push(p); return true; };
        case '-prune': return (p, f, c) => { if (f.dir) c.podar.push(p); return true; };
        case '-quit': return () => { sair = true; return true; };
        case '-exec': case '-ok': case '-execdir': {
          temAcao = true;
          const cmd = [];
          while (i < args.length && args[i] !== ';' && args[i] !== '+') cmd.push(args[i++]);
          if (i >= args.length) erroF(`find: missing argument to \`${x}'`);
          const mais = args[i++] === '+';
          if (mais) return (p, f, c) => { c.lote.push({ cmd, alvo: c.mostrado }); return true; };
          return (p, f, c) => {
            const r = despachar(sh, cmd.map(t => t.split('{}').join(c.mostrado)), '');
            c.out.push(r.saida || ''); c.err.push(r.erro || '');
            return (r.status || 0) === 0;
          };
        }
        default:
          if (x.startsWith('-')) erroF(`find: unknown predicate \`${x}'`);
          erroF(`find: paths must precede expression: \`${x}'` + (/^-i?(name|path)$/.test(ant || '') ? `\nfind: possible unquoted pattern after predicate \`${ant}'?` : ''));
      }
    }

    let expr;
    try {
      expr = i < args.length ? pOr() : () => true;
      if (i < args.length) erroF(args[i] === ')' ? "find: invalid expression; you have used a binary operator ')' with nothing before it." : `find: paths must precede expression: \`${args[i]}'`);
    } catch (e) { return { erro: e.message + '\n', status: 1 }; }
    const final = temAcao ? expr : (p, f, c) => { if (expr(p, f, c)) c.out.push(c.mostrado + '\n'); return true; };

    const raw = sh.fs.__raw__;
    const c = { out: [], err: [], apagar: [], podar: [], lote: [] };
    let erroBusca = '';
    for (const b of (dirs.length ? dirs : ['.'])) {
      if (sair) break;
      const abs = resolver(sh, b);
      if (!sh.fs[abs] && abs !== '/' && !raw[abs]) { erroBusca += `find: '${b}': No such file or directory\n`; continue; }
      const base = (caminhoReal(raw, abs) || abs);
      const devBase = xdev ? montagemDe(sh, base) : null;
      for (const p of Object.keys(raw).concat(base === '/' ? ['/'] : []).filter((q, k, l) => l.indexOf(q) === k).sort()) {
        if (sair) break;
        if (p !== base && !p.startsWith(base === '/' ? '/' : base + '/')) continue;
        if (c.podar.some(d => p.startsWith(d + '/'))) continue;
        const prof = p === base ? 0 : p.slice(base.length).split('/').filter(Boolean).length;
        let anc = paiDe(p), bloq = false;
        while (p !== base && anc.length >= base.length) { if (raw[anc] && raw[anc].dir && !pode(sh, anc, 4)) { bloq = true; break; } if (anc === base || anc === '/') break; anc = paiDe(anc); }
        if (bloq) continue;
        if (xdev && p !== base && montagemDe(sh, p) !== devBase) continue;
        const f = raw[p] || sh.fs[p] || { dir: true };
        c.mostrado = p === base ? b : (b.replace(/\/$/, '') + p.slice(base === '/' ? 0 : base.length));
        if (prof <= maxd && prof >= mind) final(p, f, c);
        if (f.dir && f.link === undefined && !pode(sh, p, 4) && prof < maxd) c.err.push(`find: '${c.mostrado}': Permission denied\n`);
      }
    }
    c.apagar.slice().reverse().forEach(p => {
      const f = raw[p];
      if (f && f.dir && Object.keys(raw).some(q => q.startsWith(p + '/'))) { c.err.push(`find: cannot delete '${p}': Directory not empty\n`); return; }
      delete raw[p];
    });
    if (c.lote.length) {
      const grupos = new Map();
      c.lote.forEach(({ cmd, alvo }) => { const k = cmd.join('\u0001'); if (!grupos.has(k)) grupos.set(k, { cmd, alvos: [] }); grupos.get(k).alvos.push(alvo); });
      grupos.forEach(({ cmd, alvos }) => { const r = despachar(sh, cmd.flatMap(t => t === '{}' ? alvos : [t]), ''); c.out.push(r.saida || ''); c.err.push(r.erro || ''); });
    }
    const erro = erroBusca + c.err.join('');
    return { saida: c.out.join(''), erro, status: erro ? 1 : 0 };
  };

  /* ================= 104.7: locate, updatedb, whereis, FHS ================ */
  /* A base do locate é uma FOTOGRAFIA (sh.locateDb) tirada pelo updatedb:
     arquivos criados depois não aparecem; apagados continuam aparecendo
     (menos com -e). O updatedb respeita PRUNEPATHS, PRUNENAMES e PRUNEFS do
     /etc/updatedb.conf. O locate só mostra o que o usuário poderia acessar. */
  const UPDATEDB_CONF = 'PRUNE_BIND_MOUNTS="yes"\n# PRUNENAMES=".git .bzr .hg .svn"\n' +
    'PRUNEPATHS="/tmp /var/spool /media /var/lib/os-prober /var/lib/ceph /home/.ecryptfs /var/lib/schroot"\n' +
    'PRUNEFS="NFS afs autofs binfmt_misc ceph cgroup cgroup2 cifs coda configfs curlftpfs debugfs devfs devpts devtmpfs ecryptfs ftpfs fuse.ceph fuse.cryfs fuse.encfs fuse.glusterfs fuse.gocryptfs fuse.gvfsd-fuse fuse.mfs fuse.rozofs fuse.sshfs fusectl fusesmb hugetlbfs iso9660 lustre lustre_lite mfs mqueue ncpfs nfs nfs4 ocfs2 proc pstore rpc_pipefs securityfs shfs smbfs sysfs tmpfs tracefs udev udf usbfs"\n';
  const DB_LOCATE = '/var/lib/plocate/plocate.db';
  function confUpdatedb(sh) {
    const t = (sh.fs['/etc/updatedb.conf'] || {}).conteudo || '';
    const v = k => { const m = t.match(new RegExp('^\\s*' + k + '\\s*=\\s*"([^"]*)"', 'm')); return m ? m[1].split(/\s+/).filter(Boolean) : []; };
    return { paths: v('PRUNEPATHS'), nomes: v('PRUNENAMES'), fs: v('PRUNEFS').map(x => x.toLowerCase()) };
  }
  function montarBaseLocate(sh) {
    const c = confUpdatedb(sh), raw = sh.fs.__raw__;
    const fora = p => c.paths.some(d => p === d || p.startsWith(d + '/')) ||
      p.split('/').some(s => c.nomes.includes(s)) ||
      ((p === '/proc' || p.startsWith('/proc/')) && c.fs.includes('proc'));
    return ['/'].concat(Object.keys(raw).filter(p => p !== '/' && !fora(p)).sort());
  }
  CMD.updatedb = (sh, a) => {
    if (!sh._root) return { erro: `updatedb: can't open temporary file for '${DB_LOCATE}': Permission denied\n`, status: 1 };
    sh.locateDb = montarBaseLocate(sh);
    sh.locateDbHora = Date.now();
    return { saida: a.includes('-v') || a.includes('--verbose') ? sh.locateDb.join('\n') + '\n' : '' };
  };
  CMD.locate = (sh, a) => {
    const args = a.slice(1), pads = [];
    let ci = false, cont = false, lim = Infinity, soBase = false, existe = false, regex = false, stats = false;
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-i' || x === '--ignore-case') ci = true;
      else if (x === '-c' || x === '--count') cont = true;
      else if (x === '-l' || x === '-n' || x === '--limit') lim = +args[++i];
      else if (x.startsWith('--limit=')) lim = +x.slice(8);
      else if (x === '-b' || x === '--basename') soBase = true;
      else if (x === '-e' || x === '--existing') existe = true;
      else if (x === '-r' || x === '--regexp') { regex = true; pads.push(args[++i]); }
      else if (x === '--regex') regex = true;
      else if (x === '-S' || x === '--statistics') stats = true;
      else if (/^-[icbeS]+$/.test(x)) { for (const ch of x.slice(1)) { if (ch === 'i') ci = true; if (ch === 'c') cont = true; if (ch === 'b') soBase = true; if (ch === 'e') existe = true; if (ch === 'S') stats = true; } }
      else pads.push(x);
    }
    const db = sh.locateDb || [];
    if (stats) {
      const dirs = db.filter(p => { const e = sh.fs.__raw__[p]; return p === '/' || (e && e.dir); }).length;
      return { saida: `Database ${DB_LOCATE}:\n\t${dirs.toLocaleString('en-US')} directories\n\t${(db.length - dirs).toLocaleString('en-US')} files\n\t${(db.join('').length).toLocaleString('en-US')} bytes in file names\n` };
    }
    if (!pads.length) return { erro: 'plocate: no pattern to search for specified\n', status: 1 };
    const testes = pads.map(pd => {
      if (regex) { const r = new RegExp(pd, ci ? 'i' : ''); return s => r.test(s); }
      if (pd.startsWith('\\')) { const ex = ci ? pd.slice(1).toLowerCase() : pd.slice(1); return s => (ci ? s.toLowerCase() : s) === ex || (ci ? s.toLowerCase() : s).endsWith('/' + ex); }
      if (/[*?[]/.test(pd)) { const r = new RegExp(globParaRe(pd).source, ci ? 'i' : ''); return s => r.test(s); }
      const alvo = ci ? pd.toLowerCase() : pd;
      return s => (ci ? s.toLowerCase() : s).includes(alvo);
    });
    const visivel = p => { let d = paiDe(p); while (true) { if (sh.fs[d] && !pode(sh, d, 1)) return false; if (d === '/') return true; d = paiDe(d); } };
    const achados = [];
    for (const p of db) {
      if (achados.length >= lim) break;
      const s = soBase ? (p.split('/').pop() || '/') : p;
      if (!testes.some(t => t(s))) continue;
      if (!visivel(p)) continue;
      if (existe && !sh.fs[p] && !sh.fs.__raw__[p]) continue;
      achados.push(p);
    }
    if (cont) return { saida: achados.length + '\n', status: achados.length ? 0 : 1 };
    return { saida: achados.map(p => p + '\n').join(''), status: achados.length ? 0 : 1 };
  };

  /* whereis: binários (inclusive /etc), páginas de manual e fontes nos locais padrão */
  const WHEREIS_BIN = ['/usr/bin', '/usr/sbin', '/usr/lib', '/etc', '/usr/local/bin', '/usr/local/sbin', '/bin', '/sbin', '/usr/games'];
  function paginasMan(sh, nome) {
    const l = [];
    Object.keys(sh.fs.__raw__).filter(p => /^\/usr\/share\/man\/man\w+\//.test(p)).forEach(p => {
      if (p.split('/').pop().replace(/\.gz$/, '').replace(/\.[^.]+$/, '') === nome) l.push(p);
    });
    if (!l.length) {
      const secs = new Set(Object.keys(DESC[nome] || {}));
      Object.keys(BIN).forEach(b => { if (b.split('/').pop() === nome) secs.add(/sbin/.test(b) ? '8' : '1'); });
      [...secs].sort().forEach(s => l.push(`/usr/share/man/man${s}/${nome}.${s}.gz`));
    }
    return l;
  }
  CMD.whereis = (sh, a) => {
    const args = a.slice(1);
    let soB = false, soM = false, soS = false;
    const nomes = [];
    args.forEach(x => {
      if (/^-[bmsu]+$/.test(x)) { if (x.includes('b')) soB = true; if (x.includes('m')) soM = true; if (x.includes('s')) soS = true; }
      else if (x.startsWith('-')) {}
      else nomes.push(x);
    });
    if (!nomes.length) return { erro: "whereis: not enough arguments\nTry 'whereis --help' for more information.\n", status: 1 };
    const todos = !soB && !soM && !soS;
    let saida = '';
    nomes.forEach(n => {
      const nome = n.split('/').pop(), achou = [];
      if (todos || soB) WHEREIS_BIN.forEach(d => {
        const p = d + '/' + nome;
        if (BIN[p] || sh.fs.__raw__[p]) achou.push(p);
      });
      if (todos || soM) achou.push(...paginasMan(sh, nome));
      if (todos || soS) Object.keys(sh.fs.__raw__).filter(p => p.startsWith('/usr/src/') && p.split('/').pop() === nome).forEach(p => achou.push(p));
      saida += `${nome}:${achou.map(x => ' ' + x).join('')}\n`;
    });
    return { saida };
  };

  /* Cenário do lab: árvore FHS com binários, páginas de manual, logs grandes e
     velhos, configurações em /etc, /srv, /opt, ~/busca com arquivos de tamanhos
     e datas variados; a base do locate é atualizada no fim (o "cron diário"). */
  function ambiente1047(sh) {
    const agora = Date.now(), DIA = 86400000, MB = n => Math.round(n * 1048576);
    const F = (p, e, extra = {}) => {
      const casa = p === '/home/aluno' || p.startsWith('/home/aluno/');
      sh.fs[p] = { ...e, modo: extra.modo ?? (e.dir ? 0o755 : e.exec ? 0o755 : 0o644), dono: extra.dono || (casa ? 'aluno' : 'root'),
        grupo: extra.grupo || extra.dono || (casa ? 'aluno' : 'root'), mtime: agora - (extra.dias ?? 30) * DIA - (extra.horas || 0) * 3600000 };
    };
    const D = (p, extra) => { if (!sh.fs.__raw__[p]) F(p, { dir: true }, extra); };
    sh.fs['/'] = sh.fs['/'] || { dir: true, modo: 0o755, dono: 'root', grupo: 'root' };
    ['/usr', '/usr/bin', '/usr/sbin', '/usr/lib', '/usr/local', '/usr/local/bin', '/usr/local/sbin', '/usr/share', '/usr/share/doc', '/usr/share/man',
      '/usr/share/man/man1', '/usr/share/man/man5', '/usr/share/man/man7', '/usr/share/man/man8', '/usr/include', '/usr/src', '/bin', '/sbin', '/lib',
      '/boot', '/boot/grub', '/dev', '/etc', '/etc/ssh', '/etc/nginx', '/etc/cron.daily', '/var', '/var/log', '/var/log/nginx', '/var/log/apt', '/var/cache',
      '/var/cache/apt', '/var/cache/apt/archives', '/var/lib', '/var/lib/plocate', '/var/spool', '/var/spool/cron', '/var/tmp', '/opt', '/srv', '/srv/www',
      '/mnt', '/media', '/run', '/sys', '/proc', '/tmp', '/home'].forEach(p => D(p, { dias: 120 }));
    sh.fs.__raw__['/tmp'].modo = 0o1777; sh.fs.__raw__['/var/tmp'].modo = 0o1777;
    let k = 7;
    Object.keys(BIN).forEach(p => { if (!sh.fs.__raw__[p]) F(p, { exec: true, conteudo: '', tam: 18000 + ((k = k * 7919 % 100003) % 140000) }, { dias: 240 }); });
    Object.keys(DESC).forEach(n => Object.keys(DESC[n]).forEach(s => F(`/usr/share/man/man${s}/${n}.${s}.gz`, { conteudo: '', tam: 2000 + n.length * 311 }, { dias: 240 })));
    Object.keys(BIN).forEach(b => { const n = b.split('/').pop(), s = /sbin/.test(b) ? 8 : 1; const p = `/usr/share/man/man${s}/${n}.${s}.gz`; if (!sh.fs.__raw__[p]) F(p, { conteudo: '', tam: 1500 + n.length * 277 }, { dias: 240 }); });
    F('/usr/share/doc/bash', { dir: true }, { dias: 240 }); F('/usr/share/doc/bash/README.gz', { conteudo: '', tam: 3480 }, { dias: 240 });
    F('/usr/include/stdio.h', { conteudo: '/* stdio.h */\n', tam: 31437 }, { dias: 300 });
    F('/usr/local/bin/backup.sh', { exec: true, conteudo: 'echo "backup local"\n' }, { dias: 60 });
    F('/boot/vmlinuz-6.8.0-31-generic', { conteudo: '', tam: MB(14.1) }, { dias: 90 });
    F('/boot/initrd.img-6.8.0-31-generic', { conteudo: '', tam: MB(68.2) }, { dias: 90 });
    F('/boot/grub/grub.cfg', { conteudo: '### BEGIN /etc/grub.d/00_header ###\n' }, { dias: 90 });
    F('/etc/hosts', { conteudo: '127.0.0.1 localhost\n127.0.1.1 wsl-lpic\n' }, { dias: 200 });
    F('/etc/hostname', { conteudo: 'wsl-lpic\n' }, { dias: 200 });
    F('/etc/resolv.conf', { conteudo: 'nameserver 10.255.255.254\n' }, { dias: 2 });
    F('/etc/ssh/sshd_config', { conteudo: 'Port 22\nPermitRootLogin no\n' }, { dias: 15 });
    F('/etc/nginx/nginx.conf', { conteudo: 'user www-data;\nworker_processes auto;\n' }, { dias: 8 });
    F('/etc/updatedb.conf', { conteudo: UPDATEDB_CONF }, { dias: 200 });
    F('/etc/cron.daily/plocate', { exec: true, conteudo: 'updatedb\n' }, { dias: 200 });
    F('/var/log/auth.log', { conteudo: 'Dec 22 08:01:12 wsl-lpic sshd[812]: Accepted publickey for aluno\n' }, { dias: 0, horas: 1, modo: 0o640, grupo: 'adm' });
    F('/var/log/nginx/access.log', { conteudo: '', tam: MB(85.3) }, { dias: 0, horas: 2, modo: 0o640, dono: 'www-data', grupo: 'adm' });
    F('/var/log/nginx/access.log.1', { conteudo: '', tam: MB(212.7) }, { dias: 9 });
    F('/var/log/nginx/error.log', { conteudo: '', tam: 0 }, { dias: 3 });
    F('/var/log/apt/history.log', { conteudo: 'Start-Date: 2026-12-01  10:02:11\n' }, { dias: 21 });
    F('/var/cache/apt/archives/linux-firmware_20220329.git681281e4-0ubuntu3_all.deb', { conteudo: '', tam: MB(254.4) }, { dias: 45 });
    F('/var/lib/plocate/plocate.db', { conteudo: '', tam: 1872311 }, { dias: 0, horas: 6 });
    F('/var/spool/cron/crontabs', { dir: true }, { dias: 100 });
    F('/opt/meusapp/bin/relatorio', { exec: true, conteudo: 'echo "relatório gerado"\n' }, { dias: 50 });
    F('/srv/www/index.html', { conteudo: '<h1>wsl-lpic</h1>\n' }, { dias: 12 });
    F('/tmp/sessao-8f2a.tmp', { conteudo: 'cache\n' }, { dias: 0, horas: 3 });
    F('/home/aluno/busca', { dir: true }, { dias: 60 });
    F('/home/aluno/busca/relatorio-2025.pdf', { conteudo: '', tam: MB(2.5) }, { dias: 400 });
    F('/home/aluno/busca/foto-praia.jpg', { conteudo: '', tam: MB(3.2) }, { dias: 10 });
    F('/home/aluno/busca/notas.txt', { conteudo: 'comprar café\n' }, { dias: 0, horas: 2 });
    F('/home/aluno/busca/Notas-Antigas.TXT', { conteudo: 'rascunho\n' }, { dias: 95 });
    F('/home/aluno/busca/vazio.log', { conteudo: '' }, { dias: 1, horas: 1 });
    F('/home/aluno/busca/deploy.sh', { exec: true, conteudo: 'echo deploy\n' }, { dias: 5 });
    F('/home/aluno/busca/.oculto.conf', { conteudo: 'segredo=1\n' }, { dias: 30 });
    F('/home/aluno/busca/backup', { dir: true }, { dias: 40 });
    F('/home/aluno/busca/backup/site-antigo.tar.gz', { conteudo: '', tam: MB(120) }, { dias: 40 });
    F('/home/aluno/busca/backup/banco.sql.gz', { conteudo: '', tam: MB(48.6) }, { dias: 3 });
    F('/home/aluno/busca/backup/vazia', { dir: true }, { dias: 40 });
    F('/root/.bashrc', { conteudo: '# root\n' }, { dias: 200 });
    sh.locateDb = montarBaseLocate(sh);
    sh.locateDbHora = agora - 6 * 3600000;
  }

  /* ======================= 102.1: LVM ===================================
     sh.lvm = { pvs: { '/dev/sdb2': { vg, pe } }, vgs: { nome: { pvs: [dev],
     lvs: { nome: { pe, obj, min } } } } }. Extent (PE) = 4 MiB; o PV perde
     1 MiB de metadados. O LV é um "disco" sem tabela (obj com assin/parts)
     para que localizarDev, mkfs, mount, mkswap, df e blkid o tratem como
     qualquer dispositivo. Nome canônico: /dev/mapper/VG-LV (hífens do nome
     dobrados); /dev/VG/LV é o link. O tamanho do sistema de arquivos é
     guardado em f.bytesFs quando o LV cresce sem -r: df continua mostrando
     o tamanho antigo até o resize2fs — a pegadinha clássica. */
  const PE = 4 * MiB;
  const lvmDe = sh => (sh.lvm = sh.lvm || { pvs: {}, vgs: {}, prox: 0 });
  const mapperNome = (vg, lv) => `/dev/mapper/${vg.replace(/-/g, '--')}-${lv.replace(/-/g, '--')}`;
  function acharLv(sh, dev) {
    const L = lvmDe(sh);
    let m = String(dev || '').match(/^\/dev\/mapper\/((?:[^-]|--)+)-((?:[^-]|--)+)$/), vg, lv;
    if (m) { vg = m[1].replace(/--/g, '-'); lv = m[2].replace(/--/g, '-'); }
    else if ((m = String(dev || '').match(/^\/dev\/([\w.+-]+)\/([\w.+-]+)$/)) && L.vgs[m[1]]) { vg = m[1]; lv = m[2]; }
    else if ((m = String(dev || '').match(/^([\w.+-]+)\/([\w.+-]+)$/)) && L.vgs[m[1]]) { vg = m[1]; lv = m[2]; }
    else return null;
    const g = L.vgs[vg];
    return g && g.lvs[lv] ? { vg, lv, g, l: g.lvs[lv], canon: mapperNome(vg, lv) } : null;
  }
  const canonDev = (sh, dev) => { const x = acharLv(sh, dev); return x ? x.canon : dev; };
  const peLivresVg = g => g.pvs.reduce((t, p) => t + p.pe, 0) - Object.values(g.lvs).reduce((t, l) => t + l.pe, 0);
  const pePv = (sh, dev) => Math.floor((localizarDevBase(sh, dev).bytes - MiB) / PE);
  /* tamanho como o LVM escreve: 5.00g, <18.00g, 512.00m */
  function lvmTam(bytes) {
    const [div, u] = bytes >= GiB ? [GiB, 'g'] : bytes >= MiB ? [MiB, 'm'] : [1, 'b'];
    const v = bytes / div, r = Math.round(v * 100) / 100;
    if (u === 'b') return '0 ';
    return (r - v > 1e-9 ? '<' : '') + r.toFixed(2) + u;
  }
  const lvmTamLongo = pe => lvmTam(pe * PE).replace(/g$/, ' GiB').replace(/m$/, ' MiB');
  const tabLvm = (cab, linhas, dir) => tabelaTxt(cab, linhas, cab.map(c => dir.includes(c) ? 'd' : 'e'), ' ').split('\n').map(l => l ? '  ' + l : l).join('\n');
  /* quanto de cada PV um LV ocupa, na ordem dos PVs (alocação linear) */
  function mapaLvs(g) {
    const uso = {}, livre = {};
    g.pvs.forEach(p => { livre[p.dev] = p.pe; });
    Object.keys(g.lvs).forEach(n => {
      let falta = g.lvs[n].pe;
      g.lvs[n].ext = [];
      g.pvs.forEach(p => { if (!falta) return; const t = Math.min(falta, livre[p.dev]); if (t) { g.lvs[n].ext.push(p.dev); livre[p.dev] -= t; falta -= t; } });
    });
    return livre;
  }
  const exigeRoot = (sh, prog) => sh._root ? null : { erro: `  WARNING: Running as a non-root user. Functionality may be unavailable.\n  /run/lock/lvm/P_global:aux: open failed: Permission denied\n`, status: 5 };

  CMD.pvcreate = (sh, a) => {
    const r0 = exigeRoot(sh); if (r0) return r0;
    const L = lvmDe(sh), devs = a.slice(1).filter(x => !x.startsWith('-'));
    if (!devs.length) return { erro: '  Please enter a physical volume path.\n  Run `pvcreate --help\' for more information.\n', status: 3 };
    let saida = '', erro = '', status = 0;
    devs.forEach(dev => {
      const r = localizarDevBase(sh, dev);
      if (!r) { erro += `  No device found for ${dev}.\n`; status = 5; return; }
      if (L.pvs[dev]) { erro += `  Can't initialize physical volume "${dev}" of volume group "${L.pvs[dev].vg || ''}" without -ff\n`; status = 5; return; }
      if (!r.p && r.d.rotulo && r.d.parts.length) { erro += `  Cannot use ${dev}: device is partitioned\n`; status = 5; return; }
      if (emUsoDev(sh, dev)) { erro += `  Can't open ${dev} exclusively.  Mounted filesystem?\n`; status = 5; return; }
      const f = r.d.assin[r.ini];
      if (f && f.tipo !== 'LVM2_member') saida += `WARNING: ${f.tipo} signature detected on ${dev} at offset 1080. Wipe it? [y/n]: [y]\n  Wiping ${f.tipo} signature on ${dev}.\n`;
      if (!r.p) { r.d.rotulo = null; r.d.parts = []; r.d.kparts = []; r.d.assin = {}; }
      r.d.assin[r.ini] = { tipo: 'LVM2_member', uuid: `${hex(6)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(6)}`.replace(/[a-f]/g, c => Math.random() < .5 ? c.toUpperCase() : c), label: '', ver: 'LVM2 001' };
      L.pvs[dev] = { vg: null, pe: pePv(sh, dev) };
      saida += `  Physical volume "${dev}" successfully created.\n`;
    });
    return { saida, erro, status };
  };
  function anexarPvs(sh, nomeVg, devs, out) {
    const L = lvmDe(sh);
    for (const dev of devs) {
      if (!L.pvs[dev]) {
        const r = CMD.pvcreate(sh, ['pvcreate', dev]);
        out.saida += r.saida || ''; out.erro += r.erro || '';
        if (r.status) return false;
      } else if (L.pvs[dev].vg) {
        out.erro += `  Physical volume '${dev}' is already in volume group '${L.pvs[dev].vg}'\n  Unable to add physical volume '${dev}' to volume group '${L.pvs[dev].vg}'\n  ${dev}: physical volume not initialized.\n`;
        return false;
      }
    }
    devs.forEach(dev => { L.pvs[dev].vg = nomeVg; L.vgs[nomeVg].pvs.push({ dev, pe: L.pvs[dev].pe }); });
    return true;
  }
  CMD.vgcreate = (sh, a) => {
    const r0 = exigeRoot(sh); if (r0) return r0;
    const L = lvmDe(sh), args = a.slice(1).filter(x => !x.startsWith('-'));
    const [nome, ...devs] = args;
    if (!nome) return { erro: '  Please provide volume group name and physical volumes\n  Run `vgcreate --help\' for more information.\n', status: 3 };
    if (!devs.length) return { erro: '  Please enter physical volume name(s)\n  Run `vgcreate --help\' for more information.\n', status: 3 };
    if (nome.startsWith('/dev/')) return { erro: `  Volume group name "${nome}" has invalid characters.\n`, status: 3 };
    if (L.vgs[nome]) return { erro: `  A volume group called ${nome} already exists.\n`, status: 5 };
    const out = { saida: '', erro: '' };
    L.vgs[nome] = { pvs: [], lvs: {}, uuid: hex(6) };
    if (!anexarPvs(sh, nome, devs, out)) { delete L.vgs[nome]; return { ...out, status: 5 }; }
    out.saida += `  Volume group "${nome}" successfully created\n`;
    return out;
  };
  CMD.vgextend = (sh, a) => {
    const r0 = exigeRoot(sh); if (r0) return r0;
    const L = lvmDe(sh), [nome, ...devs] = a.slice(1).filter(x => !x.startsWith('-'));
    if (!nome || !L.vgs[nome]) return { erro: `  Volume group "${nome || ''}" not found\n  Cannot process volume group ${nome || ''}\n`, status: 5 };
    if (!devs.length) return { erro: '  Please enter physical volume(s)\n', status: 3 };
    const out = { saida: '', erro: '' };
    if (!anexarPvs(sh, nome, devs, out)) return { ...out, status: 5 };
    out.saida += `  Volume group "${nome}" successfully extended\n`;
    return out;
  };
  /* -L 5G | -L 500M | -l 100 | -l 100%FREE | -l 50%VG ; com +/- no lvextend */
  function lerTamanhoLvm(o, g, atual) {
    if (o.L != null) {
      const m = String(o.L).match(/^([+-]?)(\d+(?:\.\d+)?)([bBsSkKmMgGtT]?)$/);
      if (!m) return { erro: `  Invalid argument for --size: ${o.L}\n` };
      const mult = { '': GiB * 0 + MiB, k: KiB, m: MiB, g: GiB, t: GiB * 1024, b: 1, s: 512 }[m[3].toLowerCase()];
      let pe = Math.ceil(+m[2] * (m[3] ? mult : MiB) / PE);
      const arred = (+m[2] * (m[3] ? mult : MiB)) % PE !== 0;
      if (m[1] === '+') pe += atual; else if (m[1] === '-') pe = atual - pe;
      return { pe, sinal: m[1], arred };
    }
    if (o.l != null) {
      const m = String(o.l).match(/^([+-]?)(\d+)(?:%(FREE|VG|PVS))?$/i);
      if (!m) return { erro: `  Invalid argument for --extents: ${o.l}\n` };
      let pe = +m[2];
      if (m[3]) pe = Math.floor((m[3].toUpperCase() === 'FREE' ? peLivresVg(g) : g.pvs.reduce((t, p) => t + p.pe, 0)) * +m[2] / 100);
      if (m[1] === '+') pe += atual; else if (m[1] === '-') pe = atual - pe;
      return { pe, sinal: m[1] };
    }
    return null;
  }
  function opcoesLvm(args, comValor) {
    const o = {}, pos = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      const longo = { '--size': 'L', '--extents': 'l', '--name': 'n', '--resizefs': 'r' }[x.split('=')[0]];
      if (longo && x.includes('=')) o[longo] = x.slice(x.indexOf('=') + 1);
      else if (longo) o[longo] = comValor.includes(longo) ? args[++i] : true;
      else if (/^-[A-Za-z]/.test(x)) {
        for (let k = 1; k < x.length; k++) {
          const c = x[k];
          if (comValor.includes(c)) { o[c] = x.slice(k + 1) || args[++i]; break; }
          o[c] = true;
        }
      } else pos.push(x);
    }
    return { o, pos };
  }
  CMD.lvcreate = (sh, a) => {
    const r0 = exigeRoot(sh); if (r0) return r0;
    const L = lvmDe(sh), { o, pos } = opcoesLvm(a.slice(1), 'Lln');
    const nomeVg = pos[0] && pos[0].replace(/^\/dev\//, '');
    if (!nomeVg) return { erro: '  Please specify a logical volume path.\n  Run `lvcreate --help\' for more information.\n', status: 3 };
    const g = L.vgs[nomeVg];
    if (!g) return { erro: `  Volume group "${nomeVg}" not found\n  Cannot process volume group ${nomeVg}\n`, status: 5 };
    if (o.L == null && o.l == null) return { erro: '  Please specify either size or extents but not both.\n  Run `lvcreate --help\' for more information.\n', status: 3 };
    const t = lerTamanhoLvm(o, g, 0);
    if (t.erro) return { erro: t.erro, status: 3 };
    let nome = o.n;
    if (!nome) { let k = 0; while (g.lvs['lvol' + k]) k++; nome = 'lvol' + k; }
    if (g.lvs[nome]) return { erro: `  Logical Volume "${nome}" already exists in volume group "${nomeVg}"\n`, status: 5 };
    const livres = peLivresVg(g);
    if (t.pe > livres) return { erro: `  Volume group "${nomeVg}" has insufficient free space (${livres} extents): ${t.pe} required.\n`, status: 5 };
    if (t.pe <= 0) return { erro: '  Unable to create new logical volume with no extents.\n', status: 5 };
    g.lvs[nome] = { pe: t.pe, min: L.prox++, obj: { nome: `dm-${L.prox - 1}`, rotulo: null, parts: [], kparts: [], assin: {} } };
    mapaLvs(g);
    const disp = `/dev/${nomeVg}/${nome}`;
    if (sh.fs.__raw__[`/dev/${nomeVg}`] === undefined) sh.fs[`/dev/${nomeVg}`] = { dir: true, modo: 0o755, dono: 'root', grupo: 'root' };
    sh.fs.__raw__[disp] = { link: `../dm-${L.prox - 1}`, modo: 0o777, dono: 'root', grupo: 'root' };
    sh.fs[`/dev/dm-${L.prox - 1}`] = { conteudo: '', nulo: true, modo: 0o660, dono: 'root', grupo: 'disk' };
    return { saida: (t.arred ? `  Rounding up size to full physical extent ${lvmTamLongo(t.pe)}.\n` : '') + `  Logical volume "${nome}" created.\n` };
  };
  CMD.lvextend = (sh, a) => redimLv(sh, a, 'lvextend');
  CMD.lvreduce = (sh, a) => redimLv(sh, a, 'lvreduce');
  CMD.lvresize = (sh, a) => redimLv(sh, a, 'lvresize');
  function redimLv(sh, a, prog) {
    const r0 = exigeRoot(sh); if (r0) return r0;
    const { o, pos } = opcoesLvm(a.slice(1), 'Ll');
    if (!pos[0]) return { erro: '  Please provide the logical volume name.\n', status: 3 };
    const x = acharLv(sh, pos[0]);
    if (!x) return { erro: `  Failed to find logical volume "${pos[0].replace(/^\/dev\//, '')}"\n`, status: 5 };
    if (o.L == null && o.l == null) return { erro: '  Please specify either size or extents but not both.\n', status: 3 };
    const nomeC = `${x.vg}/${x.lv}`, antes = x.l.pe;
    const t = lerTamanhoLvm(o, x.g, antes);
    if (t.erro) return { erro: t.erro, status: 3 };
    if (prog === 'lvextend' && t.pe < antes) return { erro: `  New size given (${t.pe} extents) not larger than existing size (${antes} extents)\n`, status: 5 };
    if (prog === 'lvreduce' && t.pe > antes) return { erro: `  New size given (${t.pe} extents) not less than existing size (${antes} extents)\n`, status: 5 };
    if (t.pe === antes) return { erro: `  New size (${antes} extents) matches existing size (${antes} extents).\n`, status: 5 };
    const livres = peLivresVg(x.g);
    if (t.pe - antes > livres) return { erro: `  Insufficient free space: ${t.pe - antes} extents needed, but only ${livres} available\n`, status: 5 };
    const f = x.l.obj.assin[0];
    if (t.pe < antes && f && !o.r) return { erro: '', saida: `  WARNING: Reducing active and open logical volume to ${lvmTamLongo(t.pe)}.\n  THIS MAY DESTROY YOUR DATA (filesystem etc.)\nDo you really want to reduce ${nomeC}? [y/n]: n\n  Logical volume ${x.lv} NOT reduced.\n`, status: 5 };
    if (f && f.bytesFs == null) f.bytesFs = antes * PE;
    x.l.pe = t.pe;
    mapaLvs(x.g);
    let saida = `  Size of logical volume ${nomeC} changed from ${lvmTamLongo(antes)} (${antes} extents) to ${lvmTamLongo(t.pe)} (${t.pe} extents).\n  Logical volume ${nomeC} successfully resized.\n`;
    if (o.r && f) {
      const r = CMD.resize2fs(sh, ['resize2fs', x.canon]);
      saida += r.saida || ''; if (r.erro) saida += r.erro;
    }
    return { saida };
  }
  CMD.lvremove = (sh, a) => {
    const r0 = exigeRoot(sh); if (r0) return r0;
    const alvo = a.slice(1).filter(x => !x.startsWith('-'))[0], x = acharLv(sh, alvo || '');
    if (!x) return { erro: `  Failed to find logical volume "${(alvo || '').replace(/^\/dev\//, '')}"\n`, status: 5 };
    if (sh.montagens[x.canon] || sh.swaps.includes(x.canon)) return { erro: `  Logical volume ${x.vg}/${x.lv} contains a filesystem in use.\n`, status: 5 };
    delete x.g.lvs[x.lv]; delete sh.fs.__raw__[`/dev/${x.vg}/${x.lv}`];
    mapaLvs(x.g);
    return { saida: `Do you really want to remove and DISCARD active logical volume ${x.vg}/${x.lv}? [y/n]: y\n  Logical volume "${x.lv}" successfully removed.\n` };
  };

  /* relatórios */
  CMD.pvs = sh => {
    const L = lvmDe(sh), devs = Object.keys(L.pvs).sort();
    if (!devs.length) return sh._root ? {} : exigeRoot(sh);
    const livrePorPv = {};
    Object.keys(L.vgs).forEach(n => Object.assign(livrePorPv, mapaLvs(L.vgs[n])));
    return { saida: tabLvm(['PV', 'VG', 'Fmt', 'Attr', 'PSize', 'PFree'], devs.map(d => {
      const p = L.pvs[d], tot = p.vg ? p.pe * PE : localizarDevBase(sh, d).bytes;
      return [d, p.vg || '', 'lvm2', p.vg ? 'a--' : '---', lvmTam(tot), lvmTam(p.vg ? livrePorPv[d] * PE : tot)];
    }), ['PSize', 'PFree']) };
  };
  CMD.vgs = sh => {
    const L = lvmDe(sh), n = Object.keys(L.vgs).sort();
    if (!n.length) return sh._root ? {} : exigeRoot(sh);
    return { saida: tabLvm(['VG', '#PV', '#LV', '#SN', 'Attr', 'VSize', 'VFree'], n.map(v => {
      const g = L.vgs[v], tot = g.pvs.reduce((t, p) => t + p.pe, 0);
      return [v, g.pvs.length, Object.keys(g.lvs).length, 0, 'wz--n-', lvmTam(tot * PE), lvmTam(peLivresVg(g) * PE)];
    }), ['#PV', '#LV', '#SN', 'VSize', 'VFree']) };
  };
  CMD.lvs = sh => {
    const L = lvmDe(sh), l = [];
    Object.keys(L.vgs).sort().forEach(v => Object.keys(L.vgs[v].lvs).sort().forEach(n => l.push([n, v, '-wi-a-----', lvmTam(L.vgs[v].lvs[n].pe * PE)])));
    if (!l.length) return sh._root ? {} : exigeRoot(sh);
    return { saida: tabLvm(['LV', 'VG', 'Attr', 'LSize', 'Pool', 'Origin', 'Data%', 'Meta%', 'Move', 'Log', 'Cpy%Sync', 'Convert'], l.map(x => x.concat(['', '', '', '', '', '', '', ''])), ['LSize']) };
  };
  CMD.pvdisplay = (sh, a) => {
    const L = lvmDe(sh), sel = a.slice(1).filter(x => !x.startsWith('-'));
    return { saida: Object.keys(L.pvs).sort().filter(d => !sel.length || sel.includes(d)).map(d => {
      const p = L.pvs[d], livres = p.vg ? mapaLvs(L.vgs[p.vg])[d] : p.pe;
      return `  --- Physical volume ---\n  PV Name               ${d}\n  VG Name               ${p.vg || ''}\n  PV Size               ${lvmTam(localizarDevBase(sh, d).bytes).replace(/g$/, ' GiB').replace(/m$/, ' MiB')} / not usable 4.00 MiB\n  Allocatable           ${p.vg ? 'yes' : 'NO'}\n  PE Size               4.00 MiB\n  Total PE              ${p.vg ? p.pe : 0}\n  Free PE               ${p.vg ? livres : 0}\n  Allocated PE          ${p.vg ? p.pe - livres : 0}\n`;
    }).join('\n') };
  };
  CMD.vgdisplay = (sh, a) => {
    const L = lvmDe(sh), sel = a.slice(1).filter(x => !x.startsWith('-'));
    return { saida: Object.keys(L.vgs).sort().filter(v => !sel.length || sel.includes(v)).map(v => {
      const g = L.vgs[v], tot = g.pvs.reduce((t, p) => t + p.pe, 0), liv = peLivresVg(g);
      return `  --- Volume group ---\n  VG Name               ${v}\n  Format                lvm2\n  VG Access             read/write\n  VG Status             resizable\n  Cur LV                ${Object.keys(g.lvs).length}\n  Cur PV                ${g.pvs.length}\n  VG Size               ${lvmTamLongo(tot)}\n  PE Size               4.00 MiB\n  Total PE              ${tot}\n  Alloc PE / Size       ${tot - liv} / ${lvmTamLongo(tot - liv)}\n  Free  PE / Size       ${liv} / ${lvmTamLongo(liv)}\n`;
    }).join('\n') };
  };
  CMD.lvdisplay = sh => {
    const L = lvmDe(sh), out = [];
    Object.keys(L.vgs).sort().forEach(v => Object.keys(L.vgs[v].lvs).sort().forEach(n => {
      const l = L.vgs[v].lvs[n];
      out.push(`  --- Logical volume ---\n  LV Path                /dev/${v}/${n}\n  LV Name                ${n}\n  VG Name                ${v}\n  LV Status              available\n  LV Size                ${lvmTamLongo(l.pe)}\n  Current LE             ${l.pe}\n  Block device           253:${l.min}\n`);
    }));
    return { saida: out.join('\n') };
  };

  /* resize2fs DISPOSITIVO: ext cresce até o tamanho do dispositivo */
  CMD.resize2fs = (sh, a) => {
    const dev = a.slice(1).filter(x => !x.startsWith('-'))[0];
    let s = 'resize2fs 1.46.5 (30-Dec-2021)\n';
    if (!dev) return { erro: s + 'Usage: resize2fs [-d debug_flags] [-f] [-F] [-M] [-P] [-p] device [-b|-s|new_size] [-S RAID-stride] [-z undo_file]\n\n', status: 1 };
    if (!sh._root) return { erro: s + `open: Permission denied while opening ${dev}\n`, status: 1 };
    const r = localizarDev(sh, dev), f = r && r.d.assin[r.ini];
    if (!r) return { erro: s + `open: No such file or directory while opening ${dev}\n`, status: 1 };
    if (!ehExt(f)) return { erro: s + `resize2fs: Bad magic number in super-block while trying to open ${dev}\nCouldn't find valid filesystem superblock.\n`, status: 1 };
    garantirExt(f, r.fsBytes);
    const novos = Math.floor(r.bytes / f.bs), cdev = canonDev(sh, dev);
    if (novos === f.blocos) return { saida: s + `The filesystem is already ${novos} (${f.bs / 1024}k) blocks long.  Nothing to do!\n\n` };
    const mp = sh.montagens[cdev];
    if (mp) s += `Filesystem at ${cdev} is mounted on ${mp}; on-line resizing required\nold_desc_blocks = ${Math.ceil(f.blocos / 32768 / 128) || 1}, new_desc_blocks = ${Math.ceil(novos / 32768 / 128) || 1}\n`;
    f.inodes = Math.round(f.inodes * novos / f.blocos);
    f.blocos = novos; f.bytesFs = novos * f.bs;
    if (f.grupos) f.grupos = Math.ceil(novos / 32768);
    return { saida: s + `The filesystem on ${cdev} is now ${novos} (${f.bs / 1024}k) blocks long.\n\n` };
  };

  /* lsblk: filhos LVM embaixo de cada PV */
  function linhasLvmBlk(sh, pvDev, prefixoPai) {
    const L = lvmDe(sh), p = L.pvs[pvDev];
    if (!p || !p.vg) return [];
    const g = L.vgs[p.vg];
    mapaLvs(g);
    const filhos = Object.keys(g.lvs).sort().filter(n => g.lvs[n].ext.includes(pvDev));
    return filhos.map((n, i) => {
      const l = g.lvs[n], dev = mapperNome(p.vg, n), f = l.obj.assin[0] || null;
      const mp = sh.montagens[dev] || (sh.swaps.includes(dev) ? '[SWAP]' : '');
      const nome = dev.slice(12);
      return { NAME: `${prefixoPai}${i === filhos.length - 1 ? '└─' : '├─'}${nome}`, PATH: dev, 'MAJ:MIN': `253:${l.min}`, RM: '0', SIZE: humano(l.pe * PE), RO: '0', TYPE: 'lvm',
        MOUNTPOINT: mp, MOUNTPOINTS: mp, FSTYPE: f ? f.tipo : '', FSVER: f ? f.ver || '' : '', LABEL: f ? f.label : '', UUID: f ? f.uuid : '', FSAVAIL: '', 'FSUSE%': '' };
    });
  }

  /* Cenário do lab: sda = sistema (EFI + /), sdb GPT com sdb1 (2 GiB, tipo
     swap) e sdb2 (o resto, tipo Linux LVM), sdc de 10 GiB vazio. */
  function ambiente1021(sh) {
    const b = sh.discos['/dev/sdb'], c = sh.discos['/dev/sdc'];
    const S = g => g * GiB / SETOR;
    b.rotulo = 'gpt'; b.id = novoUuid().toUpperCase();
    b.parts = [{ n: 1, ini: 2048, fim: 2048 + S(2) - 1, tipo: 'swap', nome: '', puuid: novoUuid() },
               { n: 2, ini: 2048 + S(2), fim: b.setores - 2048 - 1, tipo: 'lvm', nome: '', puuid: novoUuid() }];
    b.kparts = clonarParts(b.parts); b.assin = {};
    c.rotulo = null; c.id = null; c.parts = []; c.kparts = []; c.assin = {};
    ['/srv', '/mnt'].forEach(p => { if (!sh.fs.__raw__[p]) sh.fs[p] = { dir: true, modo: 0o755, dono: 'root', grupo: 'root' }; });
  }

  /* ======================= 102.2: GRUB 2 e efibootmgr ==================
     grub-mkconfig monta o grub.cfg executando (de mentira) os scripts de
     /etc/grub.d em ordem — só os EXECUTÁVEIS — com as variáveis lidas de
     /etc/default/grub como o sh as leria (valor com espaço sem aspas = erro
     "not found" e variável vazia). update-grub = grub-mkconfig -o
     /boot/grub/grub.cfg. grub-install grava em sh.grub.mbr (BIOS) ou cria
     /boot/efi/EFI/<id> + entrada na NVRAM (UEFI). A NVRAM é sh.efi. */
  const GRUB_DEFAULT_TXT = `# If you change this file, run 'update-grub' afterwards to update
# /boot/grub/grub.cfg.
# For full documentation of the options in this file, see:
#   info -f grub -n 'Simple configuration'

GRUB_DEFAULT=0
GRUB_TIMEOUT_STYLE=hidden
GRUB_TIMEOUT=0
GRUB_DISTRIBUTOR=\`lsb_release -i -s 2> /dev/null || echo Debian\`
GRUB_CMDLINE_LINUX_DEFAULT="quiet splash"
GRUB_CMDLINE_LINUX=""

# Uncomment to enable BadRAM filtering, modify to suit your needs
# This works with Linux (no patch required) and with any kernel that obtains
# the memory map information from GRUB (GNU Mach, kernel of FreeBSD ...)
#GRUB_BADRAM="0x01234567,0xfefefefe,0x89abcdef,0xefefefef"

# Uncomment to disable graphical terminal (grub-pc only)
#GRUB_TERMINAL=console

# The resolution used on graphical terminal
# note that you can use only modes which your graphic card supports via VBE
# you can see them in real GRUB with the command \`vbeinfo'
#GRUB_GFXMODE=640x480

# Uncomment if you don't want GRUB to pass "root=UUID=xxx" parameter to Linux
#GRUB_DISABLE_LINUX_UUID=true

# Uncomment to disable generation of recovery mode menu entries
#GRUB_DISABLE_RECOVERY="true"

# Uncomment to get a beep at grub start
#GRUB_INIT_TUNE="480 440 1"
`;
  const GRUB_40 = `#!/bin/sh
exec tail -n +3 $0
# This file provides an easy way to add custom menu entries.  Simply type the
# menu entries you want to add after this comment.  Be careful not to change
# the 'exec tail' line above.
`;
  const GRUB_41 = `#!/bin/sh
cat <<EOF
if [ -f  \\\${config_directory}/custom.cfg ]; then
  source \\\${config_directory}/custom.cfg
elif [ -z "\\\${config_directory}" -a -f  \\$prefix/custom.cfg ]; then
  source \\$prefix/custom.cfg
fi
EOF
`;
  const GRUB_README = `
All executable files in this directory are processed in shell expansion order.

  00_*: Reserved for 00_header.
  10_*: Native boot entries.
  20_*: Third party apps (e.g. memtest86+).

The number namespace in-between is configurable by system installer and/or
administrator.  For example, you can add an entry to boot another OS as
01_otheros, 11_otheros, etc, depending on the position you want it to occupy in
the menu; and then adjust the default setting via /etc/default/grub.
`;
  const SCRIPTS_GRUB = ['00_header', '05_debian_theme', '10_linux', '10_linux_zfs', '20_linux_xen', '30_os-prober', '30_uefi-firmware', '35_fwupd', '40_custom', '41_custom'];

  /* lê /etc/default/grub como o sh: devolve { vars, erros } */
  function lerDefaultGrub(sh) {
    const t = (sh.fs['/etc/default/grub'] || {}).conteudo || '';
    const vars = {}, erros = [];
    t.split('\n').forEach((l, i) => {
      const m = l.match(/^\s*([A-Z_][A-Z0-9_]*)=(.*)$/);
      if (!m) return;
      let v = m[2].trim();
      if (/^"[^"]*"\s*$/.test(v)) v = v.replace(/^"|"\s*$/g, '');
      else if (/^'[^']*'\s*$/.test(v)) v = v.replace(/^'|'\s*$/g, '');
      else if (/^`.*`$/.test(v)) v = m[1] === 'GRUB_DISTRIBUTOR' ? 'Ubuntu' : '';
      else if (/\s/.test(v)) { erros.push(`/etc/default/grub: ${i + 1}: ${v.split(/\s+/)[1]}: not found`); return; }
      vars[m[1]] = v;
    });
    return { vars, erros };
  }
  const versaoKernel = p => p.replace(/^.*vmlinuz-/, '').split(/[.-]/).map(x => isNaN(+x) ? x : +x);
  function kernelsBoot(sh) {
    return Object.keys(sh.fs.__raw__).filter(p => /^\/boot\/vmlinuz-\d/.test(p)).sort((a, b) => {
      const x = versaoKernel(a), y = versaoKernel(b);
      for (let i = 0; i < Math.max(x.length, y.length); i++) { if (x[i] !== y[i]) return (x[i] ?? 0) < (y[i] ?? 0) ? 1 : -1; }
      return 0;
    });
  }
  const scriptAtivo = (sh, n) => { const e = sh.fs.__raw__['/etc/grub.d/' + n]; return !!e && !e.dir && (metaL(sh, '/etc/grub.d/' + n).modo & 0o111) !== 0; };
  function uuidRaiz(sh) { const f = assinDe(sh, '/dev/sda2'); return f ? f.uuid : '2d4f1b6e-8f0a-4a39-9c51-6a0e3b7d2c11'; }

  /* gera { cfg, log } */
  function gerarGrubCfg(sh) {
    const { vars: V, erros } = lerDefaultGrub(sh);
    const log = ["Sourcing file `/etc/default/grub'"];
    erros.forEach(e => log.push(e));
    log.push('Generating grub configuration file ...');
    const uuid = uuidRaiz(sh), dist = V.GRUB_DISTRIBUTOR || 'Debian';
    const linhaCmd = `ro ${V.GRUB_CMDLINE_LINUX || ''} ${V.GRUB_CMDLINE_LINUX_DEFAULT || ''}`.replace(/\s+$/, '');
    let c = '#\n# DO NOT EDIT THIS FILE\n#\n# It is automatically generated by grub-mkconfig using templates\n# from /etc/grub.d and settings from /etc/default/grub\n#\n';
    const sec = (n, corpo) => { c += `\n### BEGIN /etc/grub.d/${n} ###\n${corpo}### END /etc/grub.d/${n} ###\n`; };
    const ativos = Object.keys(sh.fs.__raw__).filter(p => p.startsWith('/etc/grub.d/') && p.split('/').length === 4).map(p => p.slice(12)).filter(n => n !== 'README').sort();
    ativos.forEach(n => {
      if (!scriptAtivo(sh, n)) return;
      if (n === '00_header') {
        const def = V.GRUB_DEFAULT === 'saved' ? '"${saved_entry}"' : `"${V.GRUB_DEFAULT ?? '0'}"`;
        const to = V.GRUB_TIMEOUT ?? '5', estilo = V.GRUB_TIMEOUT_STYLE || 'menu';
        const tempo = estilo === 'menu'
          ? `  if [ x$feature_timeout_style = xy ] ; then\n    set timeout_style=menu\n    set timeout=${to}\n  # Fallback normal timeout code in case the timeout_style feature is\n  # unavailable.\n  else\n    set timeout=${to}\n  fi\n`
          : `  if [ x$feature_timeout_style = xy ] ; then\n    set timeout_style=${estilo}\n    set timeout=${to}\n  # Fallback hidden-timeout code in case the timeout_style feature is\n  # unavailable.\n  elif sleep --interruptible ${to} ; then\n    set timeout=0\n  fi\n`;
        sec(n, `if [ -s $prefix/grubenv ]; then\n  set have_grubenv=true\n  load_env\nfi\nif [ "\${next_entry}" ] ; then\n   set default="\${next_entry}"\n   set next_entry=\n   save_env next_entry\n   set boot_once=true\nelse\n   set default=${def}\nfi\n\nif [ x"\${feature_menuentry_id}" = xy ]; then\n  menuentry_id_option="--id"\nelse\n  menuentry_id_option=""\nfi\n\nexport menuentry_id_option\n\nfunction load_video {\n  insmod all_video\n}\n\nif loadfont unicode ; then\n  set gfxmode=${V.GRUB_GFXMODE || 'auto'}\n  load_video\n  insmod gfxterm\nfi\nterminal_output ${V.GRUB_TERMINAL || 'gfxterm'}\nif [ "\${recordfail}" = 1 ] ; then\n  set timeout=30\nelse\n${tempo}fi\n`);
      } else if (n === '05_debian_theme') sec(n, 'set menu_color_normal=white/black\nset menu_color_highlight=black/light-gray\n');
      else if (n === '10_linux') {
        const ks = kernelsBoot(sh);
        let corpo = '', primeiro = true;
        const entrada = (titulo, id, k, cmd, ind) => `${ind}menuentry '${titulo}' --class ubuntu --class gnu-linux --class gnu --class os $menuentry_id_option '${id}' {\n${ind}\trecordfail\n${ind}\tload_video\n${ind}\tgfxmode $linux_gfx_mode\n${ind}\tinsmod gzio\n${ind}\tif [ x$grub_platform = xxen ]; then insmod xzio; insmod lzopio; fi\n${ind}\tinsmod part_gpt\n${ind}\tinsmod ext2\n${ind}\tsearch --no-floppy --fs-uuid --set=root ${uuid}\n${ind}\techo\t'Loading Linux ${k} ...'\n${ind}\tlinux\t/boot/vmlinuz-${k} root=UUID=${uuid} ${cmd}\n${ind}\techo\t'Loading initial ramdisk ...'\n${ind}\tinitrd\t/boot/initrd.img-${k}\n${ind}}\n`;
        const sub = V.GRUB_DISABLE_SUBMENU !== 'y' && V.GRUB_DISABLE_SUBMENU !== 'true';
        ks.forEach(p => {
          const k = p.replace('/boot/vmlinuz-', '');
          log.push(`Found linux image: ${p}`);
          if (sh.fs.__raw__['/boot/initrd.img-' + k]) log.push(`Found initrd image: /boot/initrd.img-${k}`);
          if (primeiro) {
            corpo += `function gfxmode {\n\tset gfxpayload="\${1}"\n\tif [ "\${1}" = "keep" ]; then\n\t\tset vt_handoff=vt.handoff=7\n\telse\n\t\tset vt_handoff=\n\tfi\n}\nif [ "\${recordfail}" != 1 ]; then\n  if [ -e \${prefix}/gfxblacklist.txt ]; then\n    if [ \${grub_platform} != pc ]; then\n      set linux_gfx_mode=keep\n    elif hwmatch \${prefix}/gfxblacklist.txt 3; then\n      if [ \${match} = 0 ]; then\n        set linux_gfx_mode=keep\n      else\n        set linux_gfx_mode=text\n      fi\n    else\n      set linux_gfx_mode=text\n    fi\n  else\n    set linux_gfx_mode=keep\n  fi\nelse\n  set linux_gfx_mode=text\nfi\nexport linux_gfx_mode\n`;
            corpo += entrada(dist, `gnulinux-simple-${uuid}`, k, linhaCmd + ' $vt_handoff', '').replace(/\techo\t'Loading Linux [^\n]*\n|\techo\t'Loading initial ramdisk \.\.\.'\n/g, '');
            if (sub) corpo += `submenu 'Advanced options for ${dist}' $menuentry_id_option 'gnulinux-advanced-${uuid}' {\n`;
            primeiro = false;
          }
          const ind = sub ? '\t' : '';
          corpo += entrada(`${dist}, with Linux ${k}`, `gnulinux-${k}-advanced-${uuid}`, k, linhaCmd + ' $vt_handoff', ind);
          if (V.GRUB_DISABLE_RECOVERY !== 'true')
            corpo += entrada(`${dist}, with Linux ${k} (recovery mode)`, `gnulinux-${k}-recovery-${uuid}`, k, `ro recovery nomodeset dis_ucode_ldr ${V.GRUB_CMDLINE_LINUX || ''}`.replace(/\s+$/, ''), ind);
        });
        if (!primeiro && sub) corpo += '}\n';
        sec(n, corpo);
      } else if (n === '30_os-prober') {
        if (V.GRUB_DISABLE_OS_PROBER === 'false') {
          let corpo = '';
          if (sh.fs.__raw__['/boot/efi/EFI/Microsoft/Boot/bootmgfw.efi']) {
            log.push('Found Windows Boot Manager on /dev/sda1@/EFI/Microsoft/Boot/bootmgfw.efi');
            corpo = `menuentry 'Windows Boot Manager (on /dev/sda1)' --class windows --class os $menuentry_id_option 'osprober-efi-${(assinDe(sh, '/dev/sda1') || { uuid: '4A1C-77E2' }).uuid}' {\n\tinsmod part_gpt\n\tinsmod fat\n\tsearch --no-floppy --fs-uuid --set=root ${(assinDe(sh, '/dev/sda1') || { uuid: '4A1C-77E2' }).uuid}\n\tchainloader /EFI/Microsoft/Boot/bootmgfw.efi\n}\nset timeout_style=menu\nif [ "\${timeout}" = 0 ]; then\n  set timeout=10\nfi\n`;
          }
          sec(n, corpo);
        } else {
          log.push('Warning: os-prober will not be executed to detect other bootable partitions.', 'Systems on them will not be added to the GRUB boot configuration.', 'Check GRUB_DISABLE_OS_PROBER documentation entry.');
          sec(n, '');
        }
      } else if (n === '30_uefi-firmware') {
        log.push('Adding boot menu entry for UEFI Firmware Settings ...');
        sec(n, `if [ "$grub_platform" = "efi" ]; then\n\tfwsetup --is-supported\n\tif [ "$?" = 0 ]; then\n\t\tmenuentry 'UEFI Firmware Settings' $menuentry_id_option 'uefi-firmware' {\n\t\t\tfwsetup\n\t\t}\n\tfi\nfi\n`);
      } else if (n === '41_custom') sec(n, 'if [ -f  ${config_directory}/custom.cfg ]; then\n  source ${config_directory}/custom.cfg\nelif [ -z "${config_directory}" -a -f  $prefix/custom.cfg ]; then\n  source $prefix/custom.cfg\nfi\n');
      else if (n === '10_linux_zfs' || n === '20_linux_xen' || n === '35_fwupd') sec(n, '');
      else {
        /* 40_custom e scripts do usuário: "exec tail -n +3 $0" → do 3º em diante; senão, as linhas de echo/cat */
        const txt = (sh.fs['/etc/grub.d/' + n] || {}).conteudo || '';
        const ls = txt.split('\n');
        const corpo = /^exec tail -n \+3 \$0/.test(ls[1] || '') ? ls.slice(2).join('\n') : (txt.match(/cat <<\s*'?EOF'?\n([\s\S]*?)\nEOF/) || [, ''])[1] + '\n';
        sec(n, corpo.replace(/\n*$/, '\n'));
      }
    });
    log.push('done');
    return { cfg: c, log };
  }

  CMD['grub-mkconfig'] = (sh, a) => {
    const args = a.slice(1);
    let saidaArq = null;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-o' || args[i] === '--output') saidaArq = args[++i];
      else if (args[i].startsWith('--output=')) saidaArq = args[i].slice(9);
      else if (args[i] === '-V' || args[i] === '--version') return { saida: 'grub-mkconfig (GRUB) 2.06-2ubuntu7.2\n' };
      else return { erro: `Unrecognized option \`${args[i]}'\nUsage: grub-mkconfig [OPTION]\nGenerate a grub config file\n\n  -o, --output=FILE       output generated config to FILE [default=stdout]\n  -h, --help              print this message and exit\n  -V, --version           print the version information and exit\n`, status: 1 };
    }
    if (!sh._root) return { erro: `${a[0] === 'grub-mkconfig' ? '/usr/sbin/grub-mkconfig' : a[0]}: You must run this as root\n`, status: 1 };
    const { cfg, log } = gerarGrubCfg(sh);
    if (!saidaArq) return { saida: cfg, erro: log.join('\n') + '\n' };
    const p = resolver(sh, saidaArq);
    if (!sh.fs[paiDe(p)]) return { erro: log.slice(0, 2).join('\n') + `\n/usr/sbin/grub-mkconfig: 278: cannot create ${saidaArq}.new: Directory nonexistent\n`, status: 2 };
    sh.fs[p] = { conteudo: cfg, modo: 0o444, dono: 'root', grupo: 'root', mtime: Date.now() };
    return { erro: log.join('\n') + '\n' };
  };
  CMD['update-grub'] = (sh, a) => {
    if (!sh._root) return { erro: '/usr/sbin/grub-mkconfig: You must run this as root\n', status: 1 };
    return CMD['grub-mkconfig'](sh, ['grub-mkconfig', '-o', '/boot/grub/grub.cfg']);
  };
  CMD['update-grub2'] = CMD['update-grub'];

  /* ---------------- NVRAM / efibootmgr ---------------- */
  function efiDe(sh) {
    if (!sh.efi) {
      const pu = (sh.discos['/dev/sda'].parts[0] || {}).puuid || novoUuid();
      const hd = `HD(1,GPT,${pu},0x800,0x100000)`;
      sh.efi = { atual: '0001', timeout: 1, next: null, ordem: ['0001', '0000', '0002'], ent: {
        '0000': { label: 'Windows Boot Manager', ativo: true, path: `${hd}/File(\\EFI\\Microsoft\\Boot\\bootmgfw.efi)` },
        '0001': { label: 'ubuntu', ativo: true, path: `${hd}/File(\\EFI\\ubuntu\\shimx64.efi)` },
        '0002': { label: 'UEFI: PXE IPv4 Intel(R) Ethernet Controller', ativo: true, path: 'PciRoot(0x0)/Pci(0x1c,0x0)/Pci(0x0,0x0)/MAC(00155d014b2a,0)/IPv4(0.0.0.0,0,DHCP,0.0.0.0,0.0.0.0,0.0.0.0)' } } };
    }
    return sh.efi;
  }
  function listarEfi(sh, verbose) {
    const e = efiDe(sh);
    let s = (e.next ? `BootNext: ${e.next}\n` : '') + `BootCurrent: ${e.atual}\n` + (e.timeout != null ? `Timeout: ${e.timeout} seconds\n` : '') + `BootOrder: ${e.ordem.join(',')}\n`;
    Object.keys(e.ent).sort().forEach(k => { const x = e.ent[k]; s += `Boot${k}${x.ativo ? '*' : ' '} ${x.label}${verbose ? '\t' + x.path : ''}\n`; });
    return s;
  }
  CMD.efibootmgr = (sh, a) => {
    const e = efiDe(sh), args = a.slice(1);
    let verbose = false, num = null, acao = [], disco = '/dev/sda', part = '1', label = 'Linux', loader = '\\EFI\\Linux\\grubx64.efi';
    for (let i = 0; i < args.length; i++) {
      const x = args[i], val = () => { const v = x.includes('=') ? x.slice(x.indexOf('=') + 1) : (x.length > 2 && !x.startsWith('--') ? x.slice(2) : args[++i]); return v; };
      if (x === '-v' || x === '--verbose') verbose = true;
      else if (/^(-b|--bootnum)/.test(x)) num = val().toUpperCase().padStart(4, '0');
      else if (/^(-o|--bootorder)/.test(x)) acao.push(['o', val()]);
      else if (/^(-n|--bootnext)/.test(x)) acao.push(['n', val()]);
      else if (x === '-N' || x === '--delete-bootnext') acao.push(['N']);
      else if (x === '-B' || x === '--delete-bootnum') acao.push(['B']);
      else if (x === '-a' || x === '--active') acao.push(['a']);
      else if (x === '-A' || x === '--inactive') acao.push(['A']);
      else if (/^(-t|--timeout)/.test(x)) acao.push(['t', val()]);
      else if (x === '-c' || x === '--create') acao.push(['c']);
      else if (/^(-d|--disk)/.test(x)) disco = val();
      else if (/^(-p|--part)/.test(x)) part = val();
      else if (/^(-L|--label)/.test(x)) label = val();
      else if (/^(-l|--loader)/.test(x)) loader = val();
      else return { erro: `efibootmgr: invalid option -- '${x.replace(/^-+/, '')}'\nusage: efibootmgr [options]\n`, status: 1 };
    }
    if (acao.length && !sh._root) {
      const nome = { o: 'BootOrder', n: 'BootNext', N: 'BootNext', t: 'Timeout' }[acao[0][0]];
      return { erro: nome ? `Could not set ${nome}: Permission denied\n` : 'Could not prepare Boot variable: Permission denied\n', status: 5 };
    }
    for (const [op, v] of acao) {
      if (op === 'o') {
        const l = v.split(',').map(k => k.trim().toUpperCase().padStart(4, '0'));
        const falta = l.find(k => !e.ent[k]);
        if (falta) return { erro: `Invalid BootOrder order entry value${falta.length > 4 ? ' ' + falta : ''}\n`, status: 1 };
        e.ordem = l;
      } else if (op === 'n') {
        const k = v.toUpperCase().padStart(4, '0');
        if (!e.ent[k]) return { erro: `Boot entry ${k} does not exist\n`, status: 1 };
        e.next = k;
      } else if (op === 'N') e.next = null;
      else if (op === 't') e.timeout = +v;
      else if (op === 'B' || op === 'a' || op === 'A') {
        if (!num) return { erro: op === 'B' ? 'You must specify a boot entry to delete (see the -b option).\n' : `You must specify a boot entry to ${op === 'a' ? 'activate' : 'deactivate'} (see the -b option).\n`, status: 1 };
        if (!e.ent[num]) return { erro: `Boot entry ${num} not found\n`, status: 1 };
        if (op === 'B') { delete e.ent[num]; e.ordem = e.ordem.filter(k => k !== num); if (e.next === num) e.next = null; }
        else e.ent[num].ativo = op === 'a';
      } else if (op === 'c') {
        let k = 0; while (e.ent[k.toString(16).toUpperCase().padStart(4, '0')]) k++;
        const id = num || k.toString(16).toUpperCase().padStart(4, '0');
        const r = localizarDev(sh, disco + part);
        const pu = r && r.p ? r.p.puuid || novoUuid() : novoUuid();
        e.ent[id] = { label, ativo: true, path: `HD(${part},GPT,${pu},0x800,0x100000)/File(${loader.replace(/\//g, '\\')})` };
        e.ordem = [id].concat(e.ordem.filter(x => x !== id));
      }
    }
    return { saida: listarEfi(sh, verbose) };
  };

  /* ---------------- grub-install ---------------- */
  CMD['grub-install'] = (sh, a) => {
    const args = a.slice(1);
    let alvo = 'x86_64-efi', efiDir = null, id = 'ubuntu', bootDir = '/boot', removivel = false, semNvram = false;
    const devs = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i], val = () => x.includes('=') ? x.slice(x.indexOf('=') + 1) : args[++i];
      if (/^--target/.test(x)) alvo = val();
      else if (/^--efi-directory/.test(x)) efiDir = val();
      else if (/^--bootloader-id/.test(x)) id = val();
      else if (/^--boot-directory/.test(x)) bootDir = val();
      else if (x === '--removable') removivel = true;
      else if (x === '--no-nvram') semNvram = true;
      else if (x === '--recheck' || x === '--force' || x === '-v' || x === '--verbose') {}
      else if (x === '-V' || x === '--version') return { saida: 'grub-install (GRUB) 2.06-2ubuntu7.2\n' };
      else if (x.startsWith('-')) return { erro: `grub-install: unrecognized option '${x}'\nTry 'grub-install --help' or 'grub-install --usage' for more information.\n`, status: 64 };
      else devs.push(x);
    }
    if (!['i386-pc', 'x86_64-efi', 'i386-efi', 'arm64-efi'].includes(alvo))
      return { erro: `grub-install: error: /usr/lib/grub/${alvo}/modinfo.sh doesn't exist. Please specify --target or --directory.\n`, status: 1 };
    let s = `Installing for ${alvo} platform.\n`;
    if (!sh._root) return { saida: s, erro: `grub-install: error: cannot copy \`/usr/lib/grub/${alvo}/moddep.lst' to \`${bootDir}/grub/${alvo}/moddep.lst': Permission denied.\n`, status: 1 };
    sh.grub = sh.grub || { mbr: {}, efi: {} };
    if (alvo === 'i386-pc') {
      if (!devs.length) return { saida: s, erro: "grub-install: error: install device isn't specified.\n", status: 1 };
      const dev = devs[0], r = localizarDevBase(sh, dev);
      if (!r) return { saida: s, erro: `grub-install: error: failed to get canonical path of \`${dev}'.\n`, status: 1 };
      if (r.p) {
        const f = r.d.assin[r.ini];
        return { saida: s, erro: `grub-install: warning: File system \`${f ? f.tipo : 'unknown'}' doesn't support embedding.\ngrub-install: warning: Embedding is not possible.  GRUB can only be installed in this setup by using blocklists.  However, blocklists are UNRELIABLE and their use is discouraged..\ngrub-install: error: will not proceed with blocklists.\n`, status: 1 };
      }
      if (r.d.rotulo === 'gpt' && !r.d.parts.some(p => p.tipo === 'bios'))
        return { saida: s, erro: "grub-install: warning: this GPT partition label contains no BIOS Boot Partition; embedding won't be possible.\ngrub-install: error: embedding is not possible, but this is required for cross-disk install.\n", status: 1 };
      if (r.d.rotulo === 'dos' && r.d.parts.some(p => p.ini < 63))
        return { saida: s, erro: "grub-install: warning: Your embedding area is unusually small.  core.img won't fit in it..\ngrub-install: error: embedding is not possible, but this is required for cross-disk install.\n", status: 1 };
      sh.grub.mbr[dev] = true;
      ['/boot/grub/i386-pc', '/boot/grub/i386-pc/core.img', '/boot/grub/i386-pc/boot.img'].forEach((p, k) => { if (!sh.fs.__raw__[p]) sh.fs[p] = k ? { conteudo: '', tam: k === 1 ? 31744 : 512, modo: 0o644, dono: 'root', grupo: 'root' } : { dir: true, modo: 0o755, dono: 'root', grupo: 'root' }; });
      return { saida: s + 'Installation finished. No error reported.\n' };
    }
    /* UEFI */
    const dir = efiDir || '/boot/efi';
    const abs = resolver(sh, dir);
    const montadaVfat = abs === '/boot/efi' || Object.keys(sh.montagens).some(d => sh.montagens[d] === abs && (assinDe(sh, d) || {}).tipo === 'vfat');
    if (!sh.fs[abs]) return { saida: s, erro: `grub-install: error: failed to get canonical path of \`${dir}'.\n`, status: 1 };
    if (!montadaVfat) return { saida: s, erro: efiDir ? `grub-install: error: ${dir} doesn't look like an EFI partition.\n` : 'grub-install: error: cannot find EFI directory.\n', status: 1 };
    const pasta = removivel ? `${abs}/EFI/BOOT` : `${abs}/EFI/${id}`;
    [`${abs}/EFI`, pasta].forEach(p => { if (!sh.fs.__raw__[p]) sh.fs[p] = { dir: true, modo: 0o700, dono: 'root', grupo: 'root' }; });
    const arqs = removivel ? { 'BOOTX64.EFI': 955656, 'grubx64.efi': 2392064, 'mmx64.efi': 856280 } : { 'shimx64.efi': 955656, 'grubx64.efi': 2392064, 'mmx64.efi': 856280, 'BOOTX64.CSV': 108 };
    Object.keys(arqs).forEach(n => { sh.fs[`${pasta}/${n}`] = { conteudo: '', tam: arqs[n], modo: 0o700, dono: 'root', grupo: 'root', mtime: Date.now() }; });
    if (!removivel) sh.fs[`${pasta}/grub.cfg`] = { conteudo: `search.fs_uuid ${uuidRaiz(sh)} root \nset prefix=($root)'/boot/grub'\nconfigfile $prefix/grub.cfg\n`, modo: 0o700, dono: 'root', grupo: 'root', mtime: Date.now() };
    sh.grub.efi[removivel ? 'BOOT' : id] = true;
    if (!removivel && !semNvram) {
      const e = efiDe(sh);
      let k = Object.keys(e.ent).find(x => e.ent[x].label === id);
      if (!k) { let n = 0; while (e.ent[n.toString(16).toUpperCase().padStart(4, '0')]) n++; k = n.toString(16).toUpperCase().padStart(4, '0'); }
      const pu = (sh.discos['/dev/sda'].parts[0] || {}).puuid;
      e.ent[k] = { label: id, ativo: true, path: `HD(1,GPT,${pu},0x800,0x100000)/File(\\EFI\\${id}\\shimx64.efi)` };
      e.ordem = [k].concat(e.ordem.filter(x => x !== k));
    }
    return { saida: s + 'Installation finished. No error reported.\n' };
  };

  /* Cenário: UEFI com dual boot (Windows na mesma ESP), dois kernels,
     /etc/default/grub do Ubuntu, scripts de /etc/grub.d, e o disco sdb
     (MBR, com sdb1 ext4) para praticar a instalação BIOS. */
  function ambiente1022(sh) {
    const agora = Date.now(), DIA = 86400000;
    const F = (p, e, extra = {}) => { sh.fs[p] = { modo: e.dir ? 0o755 : 0o644, dono: 'root', grupo: 'root', mtime: agora - (extra.dias ?? 30) * DIA, ...e, ...(extra.modo != null ? { modo: extra.modo } : {}) }; };
    const D = (p, m) => { if (!sh.fs.__raw__[p]) F(p, { dir: true }, { modo: m }); };
    ['/boot', '/boot/grub', '/boot/grub/x86_64-efi', '/boot/grub/fonts', '/boot/efi', '/etc', '/etc/default', '/etc/grub.d', '/usr', '/usr/lib', '/usr/lib/grub', '/usr/lib/grub/i386-pc', '/usr/lib/grub/x86_64-efi'].forEach(p => D(p));
    ['/boot/efi/EFI', '/boot/efi/EFI/ubuntu', '/boot/efi/EFI/BOOT', '/boot/efi/EFI/Microsoft', '/boot/efi/EFI/Microsoft/Boot'].forEach(p => D(p, 0o700));
    [['6.8.0-31-generic', 14786952, 71524876, 10], ['6.5.0-41-generic', 14139272, 69110235, 60]].forEach(([k, v, i, d]) => {
      F('/boot/vmlinuz-' + k, { conteudo: '', tam: v }, { dias: d, modo: 0o600 });
      F('/boot/initrd.img-' + k, { conteudo: '', tam: i }, { dias: d });
      F('/boot/config-' + k, { conteudo: 'CONFIG_EFI=y\n' }, { dias: d });
      F('/boot/System.map-' + k, { conteudo: '', tam: 8650231 }, { dias: d, modo: 0o600 });
    });
    sh.fs.__raw__['/boot/vmlinuz'] = { link: 'vmlinuz-6.8.0-31-generic', modo: 0o777, dono: 'root', grupo: 'root' };
    sh.fs.__raw__['/boot/initrd.img'] = { link: 'initrd.img-6.8.0-31-generic', modo: 0o777, dono: 'root', grupo: 'root' };
    sh.fs.__raw__['/boot/vmlinuz.old'] = { link: 'vmlinuz-6.5.0-41-generic', modo: 0o777, dono: 'root', grupo: 'root' };
    F('/boot/grub/grubenv', { conteudo: '# GRUB Environment Block\n' + '#'.repeat(1000) + '\n' }, { dias: 2 });
    F('/boot/grub/unicode.pf2', { conteudo: '', tam: 2405285 }, { dias: 90 });
    F('/boot/grub/x86_64-efi/normal.mod', { conteudo: '', tam: 48032 }, { dias: 90 });
    F('/usr/lib/grub/i386-pc/boot.img', { conteudo: '', tam: 512 }, { dias: 200 });
    F('/usr/lib/grub/x86_64-efi/moddep.lst', { conteudo: '' }, { dias: 200 });
    F('/etc/default/grub', { conteudo: GRUB_DEFAULT_TXT }, { dias: 120 });
    SCRIPTS_GRUB.forEach(n => F('/etc/grub.d/' + n, { conteudo: n === '40_custom' ? GRUB_40 : n === '41_custom' ? GRUB_41 : `#!/bin/sh\nset -e\n\n# grub-mkconfig helper script (${n}).\n` }, { dias: 200, modo: 0o755 }));
    F('/etc/grub.d/README', { conteudo: GRUB_README }, { dias: 200 });
    [['ubuntu', { 'shimx64.efi': 955656, 'grubx64.efi': 2392064, 'mmx64.efi': 856280, 'BOOTX64.CSV': 108 }], ['BOOT', { 'BOOTX64.EFI': 955656, 'fbx64.efi': 85888, 'mmx64.efi': 856280 }], ['Microsoft/Boot', { 'bootmgfw.efi': 2731352, 'bootmgr.efi': 2705712, 'BCD': 32768 }]].forEach(([d, fs]) =>
      Object.keys(fs).forEach(n => F(`/boot/efi/EFI/${d}/${n}`, { conteudo: '', tam: fs[n] }, { dias: 90, modo: 0o700 })));
    F('/boot/efi/EFI/ubuntu/grub.cfg', { conteudo: `search.fs_uuid ${uuidRaiz(sh)} root \nset prefix=($root)'/boot/grub'\nconfigfile $prefix/grub.cfg\n` }, { dias: 90, modo: 0o700 });
    const b = sh.discos['/dev/sdb'];
    b.rotulo = 'dos'; b.id = '0x7d2e91a4';
    b.parts = [{ n: 1, ini: 2048, fim: b.setores - 1, tipo: 'linux' }]; b.kparts = clonarParts(b.parts);
    b.assin = { 2048: { tipo: 'ext4', uuid: novoUuid(), label: 'boot2', ver: '1.0' } };
    sh.grub = { mbr: { '/dev/sda': false }, efi: { ubuntu: true } };
    efiDe(sh);
    F('/boot/grub/grub.cfg', { conteudo: gerarGrubCfg(sh).cfg }, { dias: 10, modo: 0o444 });
  }

  /* ======================= 102.3: bibliotecas compartilhadas ============
     Um ELF no fs: { exec: true, elf: { needed: [...], saida } }; uma
     biblioteca: { so: { soname, needed } }. O carregador procura cada NEEDED
     em: LD_LIBRARY_PATH (só se EXPORTADA) → cache (sh.ldCache, feito pelo
     ldconfig a partir de /etc/ld.so.conf) → /lib e /usr/lib. O nome procurado
     é o SONAME (libcalc.so.1), que normalmente é um LINK para o arquivo real
     (libcalc.so.1.2.0) — link que o ldconfig cria. */
  const LIBS_BIN = { ls: ['libselinux.so.1', 'libc.so.6'], bash: ['libtinfo.so.6', 'libc.so.6'], sh: ['libc.so.6'], ssh: ['libcrypto.so.3', 'libz.so.1', 'libc.so.6'],
    grep: ['libpcre2-8.so.0', 'libc.so.6'], vim: ['libm.so.6', 'libtinfo.so.6', 'libselinux.so.1', 'libc.so.6'], find: ['libselinux.so.1', 'libm.so.6', 'libc.so.6'] };
  const LD_PADRAO = ['/lib', '/usr/lib'];
  const MULTI = '/lib/x86_64-linux-gnu';
  const endereco = () => '0x00007f' + hex(7) + '000';
  function elfDe(sh, p) {
    if (BIN[p]) { const n = BIN[p]; return { needed: LIBS_BIN[n] || ['libc.so.6'], bin: true }; }
    const e = sh.fs[p];
    if (!e || e.dir) return null;
    if (e.elf) return e.elf;
    if (e.so) return { needed: e.so.needed || [] };
    return null;
  }
  const dirsLdLibraryPath = sh => sh.exportadas.has('LD_LIBRARY_PATH') ? (sh.vars.get('LD_LIBRARY_PATH') || '').split(':').map(d => d || '.') : [];
  function acharLib(sh, nome) {
    for (const d of dirsLdLibraryPath(sh)) { const p = resolver(sh, d.replace(/\/$/, '') + '/' + nome); if (sh.fs[p] && sh.fs[p].so) return p; }
    const c = (sh.ldCache || {})[nome];
    if (c && sh.fs[c] && sh.fs[c].so) return c;
    for (const d of LD_PADRAO) { const p = d + '/' + nome; if (sh.fs[p] && sh.fs[p].so) return p; }
    return null;
  }
  /* fecho transitivo, na ordem em que o ld.so carrega (largura) */
  function resolverDeps(sh, needed) {
    const vistos = new Map(), fila = needed.slice();
    while (fila.length) {
      const n = fila.shift();
      if (vistos.has(n)) continue;
      const p = acharLib(sh, n);
      vistos.set(n, p);
      if (p) fila.push(...(sh.fs[p].so.needed || []));
    }
    return vistos;
  }
  CMD.ldd = (sh, a) => {
    const args = a.slice(1).filter(x => !x.startsWith('-'));
    if (!args.length) return { erro: 'ldd: missing file arguments\nTry `ldd --help\' for more information.\n', status: 1 };
    let saida = '', erro = '', status = 0;
    args.forEach(arq => {
      const p = resolver(sh, arq);
      if (args.length > 1) saida += arq + ':\n';
      if (!sh.fs[p] && !BIN[p]) { erro += `ldd: ${arq}: No such file or directory\n`; status = 1; return; }
      const e = elfDe(sh, p);
      if (!e) { saida += '\tnot a dynamic executable\n'; status = 1; return; }
      saida += `\tlinux-vdso.so.1 (${endereco()})\n`;
      resolverDeps(sh, e.needed).forEach((onde, n) => {
        if (n.startsWith('ld-linux')) return;
        saida += onde ? `\t${n} => ${onde} (${endereco()})\n` : `\t${n} => not found\n`;
      });
      saida += `\t/lib64/ld-linux-x86-64.so.2 (${endereco()})\n`;
    });
    return { saida, erro, status };
  };
  /* executa um ELF do fs: carrega as bibliotecas ou falha como o ld.so */
  function executarElf(sh, caminho, f) {
    const faltando = [...resolverDeps(sh, f.elf.needed)].find(([, p]) => !p);
    if (faltando) return { saida: '', erro: `${caminho}: error while loading shared libraries: ${faltando[0]}: cannot open shared object file: No such file or directory\n`, status: 127 };
    return { saida: f.elf.saida || '', erro: '', status: 0 };
  }

  /* lê /etc/ld.so.conf (com include e glob) → [{ dir, origem }] */
  function dirsLdConf(sh) {
    const out = [];
    const ler = (arq, prof) => {
      const t = (sh.fs[arq] || {}).conteudo;
      if (t == null || prof > 8) return;
      t.split('\n').forEach((l, i) => {
        l = l.replace(/#.*/, '').trim();
        if (!l) return;
        const m = l.match(/^include\s+(.+)$/);
        if (m) {
          const pad = m[1].trim(), re = globTudo(pad.split('/').pop());
          const dir = paiDe(pad);
          Object.keys(sh.fs.__raw__).filter(p => paiDe(p) === dir && re.test(p.split('/').pop())).sort().forEach(p => ler(p, prof + 1));
        } else l.split(/[\s,:]+/).filter(Boolean).forEach(d => out.push({ dir: d.replace(/\/+$/, ''), origem: `${arq}:${i + 1}` }));
      });
    };
    ler('/etc/ld.so.conf', 0);
    return out;
  }
  /* ldconfig: cria os links de SONAME e reconstrói o cache */
  function rodarLdconfig(sh, extras, { soDirs = false, semCache = false, semLinks = false, verbose = false } = {}) {
    let saida = '';
    const lista = soDirs ? extras.map(d => ({ dir: d, origem: null })) : dirsLdConf(sh).concat(extras.map(d => ({ dir: d, origem: null })))
      .concat(LD_PADRAO.map(d => ({ dir: d, origem: '<builtin>:0' })));
    const vistos = new Set(), cache = {};
    lista.forEach(({ dir, origem }) => {
      const d = resolver(sh, dir);
      if (vistos.has(d)) return;
      vistos.add(d);
      if (!sh.fs[d] || !sh.fs[d].dir) { if (verbose) saida += `ldconfig: Can't stat ${dir}: No such file or directory\n`; return; }
      if (verbose) saida += `${dir}:${origem ? ` (from ${origem})` : ''}\n`;
      const raw = sh.fs.__raw__;
      const nomes = Object.keys(raw).filter(p => paiDe(p) === d).map(p => p.split('/').pop()).sort();
      const sonames = new Map();
      nomes.forEach(n => {
        const e = raw[d + '/' + n];
        if (!e || e.link !== undefined || !e.so) return;
        const atual = sonames.get(e.so.soname);
        /* várias versões com o mesmo soname: fica a mais nova */
        if (!atual || n.localeCompare(atual, 'en', { numeric: true }) > 0) sonames.set(e.so.soname, n);
      });
      [...sonames.keys()].sort().forEach(so => {
        const real = sonames.get(so), lp = d + '/' + so, cur = raw[lp];
        let mudou = false;
        if (!semLinks && so !== real && (!cur || (cur.link !== undefined && cur.link !== real))) {
          raw[lp] = { link: real, modo: 0o777, dono: 'root', grupo: 'root', mtime: Date.now() };
          mudou = true;
        }
        if (verbose) saida += `\t${so} -> ${real}${mudou ? ' (changed)' : ''}\n`;
        if (!cache[so] && (raw[lp] || so === real)) cache[so] = lp;
      });
      nomes.filter(n => /\.so$/.test(n)).forEach(n => { const e = sh.fs[d + '/' + n]; if (e && e.so && !cache[n]) cache[n] = d + '/' + n; });
    });
    if (!semCache && !soDirs) {
      sh.ldCache = cache;
      sh.fs['/etc/ld.so.cache'] = { conteudo: '', tam: 45000 + Object.keys(cache).length * 88, modo: 0o644, dono: 'root', grupo: 'root', mtime: Date.now() };
    }
    return saida;
  }
  CMD.ldconfig = (sh, a) => {
    const args = a.slice(1), dirs = [];
    const o = { soDirs: false, semCache: false, semLinks: false, verbose: false };
    let imprimir = false;
    for (const x of args) {
      if (x === '-p' || x === '--print-cache') imprimir = true;
      else if (x === '-v' || x === '--verbose') o.verbose = true;
      else if (x === '-n') o.soDirs = true;
      else if (x === '-N') o.semCache = true;
      else if (x === '-X') o.semLinks = true;
      else if (/^-[vnNXp]+$/.test(x)) { for (const c of x.slice(1)) { if (c === 'p') imprimir = true; if (c === 'v') o.verbose = true; if (c === 'n') o.soDirs = true; if (c === 'N') o.semCache = true; if (c === 'X') o.semLinks = true; } }
      else if (x.startsWith('-')) return { erro: `ldconfig: invalid option -- '${x.replace(/^-+/, '')}'\nTry \`ldconfig --help' or \`ldconfig --usage' for more information.\n`, status: 64 };
      else dirs.push(x);
    }
    if (imprimir) {
      const c = sh.ldCache || {}, ks = Object.keys(c).sort((x, y) => y.localeCompare(x));
      return { saida: `${ks.length} libs found in cache \`/etc/ld.so.cache'\n` + ks.map(k => `\t${k} (libc6,x86-64) => ${c[k]}\n`).join('') };
    }
    if (!sh._root && !o.semCache && !o.soDirs) return { erro: "ldconfig: Can't create temporary cache file /etc/ld.so.cache~: Permission denied\n", status: 1 };
    if (o.soDirs && !dirs.length) return {};
    return { saida: rodarLdconfig(sh, dirs, o) };
  };

  /* Cenário: libs do sistema em /lib/x86_64-linux-gnu; /opt/relatorio
     (programa + libcalc em lib/ própria, fora do cache); /usr/local com
     libgrafico.so.2.0.1 SEM o link de soname (ninguém rodou ldconfig). */
  function ambiente1023(sh) {
    const F = (p, e, m) => { sh.fs[p] = { modo: m ?? (e.dir ? 0o755 : 0o644), dono: 'root', grupo: 'root', mtime: Date.now() - 20 * 86400000, ...e }; };
    const D = p => { if (!sh.fs.__raw__[p]) F(p, { dir: true }); };
    const L = (p, alvo) => { sh.fs.__raw__[p] = { link: alvo, modo: 0o777, dono: 'root', grupo: 'root', mtime: Date.now() - 20 * 86400000 }; };
    ['/lib', '/lib64', MULTI, '/usr', '/usr/lib', '/usr/lib/x86_64-linux-gnu', '/usr/local', '/usr/local/lib', '/usr/local/bin', '/usr/local/include', '/etc', '/etc/ld.so.conf.d', '/opt', '/opt/relatorio', '/opt/relatorio/bin', '/opt/relatorio/lib'].forEach(D);
    F('/etc/ld.so.conf', { conteudo: 'include /etc/ld.so.conf.d/*.conf\n\n' });
    F('/etc/ld.so.conf.d/libc.conf', { conteudo: '# libc default configuration\n/usr/local/lib\n' });
    F('/etc/ld.so.conf.d/x86_64-linux-gnu.conf', { conteudo: '# Multiarch support\n/usr/local/lib/x86_64-linux-gnu\n/lib/x86_64-linux-gnu\n/usr/lib/x86_64-linux-gnu\n' });
    F('/etc/ld.so.conf.d/fakeroot-x86_64-linux-gnu.conf', { conteudo: '/usr/lib/x86_64-linux-gnu/libfakeroot\n' });
    /* [arquivo real, soname, needed, tamanho] */
    [['libc.so.6', 'libc.so.6', ['ld-linux-x86-64.so.2'], 2216304], ['libm.so.6', 'libm.so.6', ['libc.so.6'], 940560], ['ld-linux-x86-64.so.2', 'ld-linux-x86-64.so.2', [], 240936],
     ['libselinux.so.1', 'libselinux.so.1', ['libc.so.6', 'libpcre2-8.so.0'], 166280], ['libpcre2-8.so.0.10.4', 'libpcre2-8.so.0', ['libc.so.6'], 613064],
     ['libtinfo.so.6.3', 'libtinfo.so.6', ['libc.so.6'], 192032], ['libz.so.1.2.11', 'libz.so.1', ['libc.so.6'], 108936],
     ['libcrypto.so.3', 'libcrypto.so.3', ['libc.so.6'], 4451632], ['libssl.so.3', 'libssl.so.3', ['libcrypto.so.3', 'libc.so.6'], 667864],
     ['libpthread.so.0', 'libpthread.so.0', ['libc.so.6'], 21448], ['libdl.so.2', 'libdl.so.2', ['libc.so.6'], 14432]].forEach(([n, so, nd, t]) => {
      F(`${MULTI}/${n}`, { conteudo: '', tam: t, so: { soname: so, needed: nd } }, 0o755);
    });
    L(`${MULTI}/libz.so`, 'libz.so.1.2.11');
    L('/lib64/ld-linux-x86-64.so.2', `${MULTI}/ld-linux-x86-64.so.2`);
    /* o cache "de fábrica" (cria os links libpcre2-8.so.0, libtinfo.so.6, libz.so.1) */
    const eraRoot = sh._root; sh._root = true; rodarLdconfig(sh, []); sh._root = eraRoot;
    /* instalados depois, sem ldconfig */
    F('/opt/relatorio/bin/relatorio', { conteudo: '', tam: 16696, exec: true, elf: { needed: ['libcalc.so.1', 'libc.so.6'], saida: 'Relatório mensal gerado: 42 registros, total R$ 18.350,00\n' } }, 0o755);
    F('/opt/relatorio/lib/libcalc.so.1.2.0', { conteudo: '', tam: 15840, so: { soname: 'libcalc.so.1', needed: ['libm.so.6', 'libc.so.6'] } }, 0o755);
    L('/opt/relatorio/lib/libcalc.so.1', 'libcalc.so.1.2.0');
    L('/opt/relatorio/lib/libcalc.so', 'libcalc.so.1');
    F('/opt/relatorio/LEIA-ME', { conteudo: 'Relatório 1.2 — instalação manual.\nO programa usa a biblioteca libcalc, instalada em /opt/relatorio/lib.\n' });
    F('/usr/local/bin/grafico', { conteudo: '', tam: 21880, exec: true, elf: { needed: ['libgrafico.so.2', 'libz.so.1', 'libc.so.6'], saida: 'grafico 2.0.1: 3 gráficos gerados em ./saida/\n' } }, 0o755);
    F('/usr/local/lib/libgrafico.so.2.0.1', { conteudo: '', tam: 48512, so: { soname: 'libgrafico.so.2', needed: ['libz.so.1', 'libc.so.6'] } }, 0o755);
    F('/usr/local/include/grafico.h', { conteudo: '/* grafico.h */\n' });
  }

  /* ======================= 102.4: dpkg / apt ============================
     sh.pkg = { db: { nome: { v, st: 'ii'|'rc'|'iU', auto, arch } },
                comps: Set('main',…) e suites vistos no último update,
                cache: Set(arquivos .deb em /var/cache/apt/archives) }
     REPO = catálogo do jammy (versão "nova" em jammy-updates quando há).
     Instalar cria os arquivos do pacote no fs (executáveis rodam via elf);
     remover apaga tudo menos os conffiles (estado rc); purge apaga tudo. */
  const MANT = 'Ubuntu Developers <ubuntu-devel-discuss@lists.ubuntu.com>';
  /* nome: [versão, versãoNova|null, componente, seção, prioridade, descrição, depends, recommends, suggests, arquivos, conffiles, instKB, dlKB, saída, arch] */
  const REPO_DEF = {
    'libc6': ['2.35-0ubuntu3.8', null, 'main', 'libs', 'required', 'GNU C Library: Shared libraries', [], [], ['glibc-doc'], ['/lib/x86_64-linux-gnu/libc.so.6'], [], 13320, 3235],
    'bash': ['5.1-6ubuntu1.1', null, 'main', 'shells', 'required', 'GNU Bourne Again SHell', ['libc6', 'libtinfo6', 'base-files'], [], ['bash-doc'], ['/bin/bash', '/etc/bash.bashrc', '/etc/skel/.bashrc', '/usr/share/man/man1/bash.1.gz'], ['/etc/bash.bashrc', '/etc/skel/.bashrc'], 1864, 768],
    'base-files': ['12ubuntu4.6', null, 'main', 'admin', 'required', 'Debian base system miscellaneous files', [], [], [], ['/etc/os-release', '/etc/issue'], ['/etc/issue'], 394, 63, null, 'amd64'],
    'libtinfo6': ['6.3-2ubuntu0.1', null, 'main', 'libs', 'required', 'shared low-level terminfo library for terminal handling', ['libc6'], [], [], ['/lib/x86_64-linux-gnu/libtinfo.so.6'], [], 572, 100],
    'libncursesw6': ['6.3-2ubuntu0.1', null, 'main', 'libs', 'required', 'shared libraries for terminal handling (wide character support)', ['libc6', 'libtinfo6'], [], [], ['/lib/x86_64-linux-gnu/libncursesw.so.6'], [], 444, 147],
    'coreutils': ['8.32-4.1ubuntu1.2', null, 'main', 'utils', 'required', 'GNU core utilities', ['libc6'], [], [], ['/bin/ls', '/bin/cp', '/bin/mv', '/bin/rm', '/bin/cat', '/bin/chmod', '/bin/chown', '/bin/ln', '/bin/mkdir', '/bin/touch', '/bin/date', '/bin/echo', '/usr/bin/head', '/usr/bin/tail', '/usr/bin/sort', '/usr/bin/wc'], [], 7112, 1436],
    'grep': ['3.7-1build1', null, 'main', 'utils', 'required', 'GNU grep, egrep and fgrep', ['libc6', 'libpcre3'], [], [], ['/bin/grep', '/bin/egrep', '/usr/share/man/man1/grep.1.gz'], [], 512, 157],
    'sed': ['4.8-1ubuntu2', null, 'main', 'utils', 'required', 'GNU stream editor for filtering/transforming text', ['libc6'], [], [], ['/bin/sed'], [], 328, 178],
    'tar': ['1.34+dfsg-1ubuntu0.1.22.04.2', null, 'main', 'utils', 'required', 'GNU version of the tar archiving utility', ['libc6'], [], ['xz-utils'], ['/bin/tar'], [], 960, 295],
    'findutils': ['4.8.0-1ubuntu3', null, 'main', 'utils', 'required', 'utilities for finding files--find, xargs', ['libc6'], [], [], ['/usr/bin/find', '/usr/bin/xargs'], [], 624, 293],
    'libpcre3': ['2:8.39-13ubuntu0.22.04.1', null, 'main', 'libs', 'important', 'Old Perl 5 Compatible Regular Expression Library - runtime files', ['libc6'], [], [], ['/lib/x86_64-linux-gnu/libpcre.so.3'], [], 679, 236],
    'dpkg': ['1.21.1ubuntu2.3', null, 'main', 'admin', 'required', 'Debian package management system', ['libc6', 'tar', 'zlib1g'], [], ['apt'], ['/usr/bin/dpkg', '/usr/bin/dpkg-query', '/usr/bin/dpkg-deb', '/usr/sbin/dpkg-reconfigure', '/etc/dpkg/dpkg.cfg'], ['/etc/dpkg/dpkg.cfg'], 6660, 1239],
    'apt': ['2.4.13', null, 'main', 'admin', 'important', 'commandline package manager', ['libc6', 'dpkg'], ['ca-certificates'], ['aptitude'], ['/usr/bin/apt', '/usr/bin/apt-get', '/usr/bin/apt-cache', '/usr/bin/apt-mark', '/etc/apt/apt.conf.d/01autoremove'], ['/etc/apt/apt.conf.d/01autoremove'], 4156, 1380],
    'ca-certificates': ['20240203~22.04.1', null, 'main', 'misc', 'important', 'Common CA certificates', [], [], [], ['/etc/ca-certificates.conf'], ['/etc/ca-certificates.conf'], 382, 160, null, 'all'],
    'nano': ['6.2-1', null, 'main', 'editors', 'important', 'small, friendly text editor inspired by Pico', ['libc6', 'libncursesw6', 'libtinfo6'], [], ['hunspell'], ['/bin/nano', '/etc/nanorc', '/usr/share/man/man1/nano.1.gz', '/usr/share/man/man5/nanorc.5.gz'], ['/etc/nanorc'], 868, 280],
    'less': ['590-1ubuntu0.22.04.3', null, 'main', 'text', 'important', 'pager program similar to more', ['libc6', 'libtinfo6'], [], [], ['/usr/bin/less', '/usr/share/man/man1/less.1.gz'], [], 316, 142],
    'tzdata': ['2024a-0ubuntu0.22.04.1', '2024b-0ubuntu0.22.04.1', 'main', 'localization', 'important', 'time zone and daylight-saving time data', [], [], [], ['/usr/share/zoneinfo/America/Sao_Paulo', '/usr/share/zoneinfo/Europe/Lisbon', '/usr/share/zoneinfo/Etc/UTC'], [], 3943, 349, null, 'all'],
    'libssl3': ['3.0.2-0ubuntu1.15', '3.0.2-0ubuntu1.18', 'main', 'libs', 'important', 'Secure Sockets Layer toolkit - shared libraries', ['libc6'], [], [], ['/lib/x86_64-linux-gnu/libssl.so.3'], [], 5870, 1905],
    'openssl': ['3.0.2-0ubuntu1.15', '3.0.2-0ubuntu1.18', 'main', 'utils', 'important', 'Secure Sockets Layer toolkit - cryptographic utility', ['libc6', 'libssl3'], ['ca-certificates'], [], ['/usr/bin/openssl', '/etc/ssl/openssl.cnf'], ['/etc/ssl/openssl.cnf'], 2088, 1185],
    'man-db': ['2.10.2-1', null, 'main', 'doc', 'standard', 'tools for reading manual pages', ['libc6', 'less'], [], ['groff'], ['/usr/bin/man', '/etc/manpath.config'], ['/etc/manpath.config'], 2788, 1187],
    'linux-generic': ['5.15.0.113.113', '5.15.0.119.119', 'main', 'kernel', 'optional', 'Complete Generic Linux kernel and headers', ['linux-image-generic'], [], [], [], [], 17, 2],
    'linux-image-generic': ['5.15.0.113.113', '5.15.0.119.119', 'main', 'kernel', 'optional', 'Generic Linux kernel image', ['linux-image-5.15.0-113-generic'], [], [], [], [], 17, 2],
    'linux-image-5.15.0-113-generic': ['5.15.0-113.123', null, 'main', 'kernel', 'optional', 'Signed kernel image generic', [], [], [], ['/boot/vmlinuz-5.15.0-113-generic'], [], 11616, 11533],
    'linux-image-5.15.0-119-generic': ['5.15.0-119.129', null, 'main', 'kernel', 'optional', 'Signed kernel image generic', [], [], [], ['/boot/vmlinuz-5.15.0-119-generic'], [], 11632, 11555],
    /* disponíveis em main */
    'htop': ['3.0.5-7build2', null, 'main', 'utils', 'optional', 'interactive processes viewer', ['libc6', 'libncursesw6', 'libnl-3-200', 'libnl-genl-3-200', 'libtinfo6'], [], ['lm-sensors', 'lsof', 'strace'], ['/usr/bin/htop', '/usr/share/man/man1/htop.1.gz', '/usr/share/doc/htop/README.gz'], [], 387, 128, '  CPU[||||      12.5%]   Tasks: 31, 52 thr; 1 running\n  Mem[|||||||  812M/7.7G]   Load average: 0.08 0.03 0.01\n(htop é interativo; aqui só a primeira tela)\n'],
    'libnl-3-200': ['3.5.0-0.1', null, 'main', 'libs', 'optional', 'library for dealing with netlink sockets', ['libc6'], [], [], ['/lib/x86_64-linux-gnu/libnl-3.so.200'], [], 196, 59],
    'libnl-genl-3-200': ['3.5.0-0.1', null, 'main', 'libs', 'optional', 'library for dealing with netlink sockets - generic netlink', ['libc6', 'libnl-3-200'], [], [], ['/lib/x86_64-linux-gnu/libnl-genl-3.so.200'], [], 64, 12],
    'nginx': ['1.18.0-6ubuntu14.4', null, 'main', 'httpd', 'optional', 'small, powerful, scalable web/proxy server', ['nginx-core'], [], ['fcgiwrap', 'nginx-doc'], ['/usr/share/doc/nginx/copyright'], [], 49, 3],
    'nginx-core': ['1.18.0-6ubuntu14.4', null, 'main', 'httpd', 'optional', 'nginx web/proxy server (standard version)', ['libc6', 'libpcre3', 'libssl3', 'nginx-common'], [], ['nginx-doc'], ['/usr/sbin/nginx'], [], 1215, 483],
    'nginx-common': ['1.18.0-6ubuntu14.4', null, 'main', 'httpd', 'optional', 'small, powerful, scalable web/proxy server - common files', [], [], ['fcgiwrap', 'nginx-doc'], ['/etc/nginx/nginx.conf', '/etc/nginx/sites-available/default', '/etc/logrotate.d/nginx', '/var/www/html/index.nginx-debian.html'], ['/etc/nginx/nginx.conf', '/etc/nginx/sites-available/default', '/etc/logrotate.d/nginx'], 263, 40, null, 'all'],
    'git': ['1:2.34.1-1ubuntu1.11', null, 'main', 'vcs', 'optional', 'fast, scalable, distributed revision control system', ['libc6', 'libcurl3-gnutls', 'liberror-perl', 'git-man', 'zlib1g'], ['less', 'patch', 'ssh-client'], ['gettext-base', 'git-doc', 'git-email', 'gitk'], ['/usr/bin/git', '/usr/share/doc/git/README.md'], [], 18732, 3166, 'usage: git [--version] [--help] [-C <path>] [-c <name>=<value>]\n           <command> [<args>]\n'],
    'git-man': ['1:2.34.1-1ubuntu1.11', null, 'main', 'doc', 'optional', 'fast, scalable, distributed revision control system (manual pages)', [], [], [], ['/usr/share/man/man1/git.1.gz'], [], 2088, 954, null, 'all'],
    'liberror-perl': ['0.17029-1', null, 'main', 'perl', 'optional', 'Perl module for error/exception handling in an OO-ish way', [], [], [], ['/usr/share/perl5/Error.pm'], [], 82, 26, null, 'all'],
    'libcurl3-gnutls': ['7.81.0-1ubuntu1.16', null, 'main', 'libs', 'optional', 'easy-to-use client-side URL transfer library (GnuTLS flavour)', ['libc6'], [], [], ['/usr/lib/x86_64-linux-gnu/libcurl-gnutls.so.4'], [], 693, 284],
    'zlib1g': ['1:1.2.11.dfsg-2ubuntu9.2', null, 'main', 'libs', 'required', 'compression library - runtime', ['libc6'], [], [], ['/lib/x86_64-linux-gnu/libz.so.1'], [], 164, 58],
    'patch': ['2.7.6-7build2', null, 'main', 'vcs', 'standard', 'Apply a diff file to an original', ['libc6'], [], ['diffutils-doc'], ['/usr/bin/patch'], [], 222, 112],
    'ssh-client': ['1:8.9p1-3ubuntu0.10', null, 'main', 'net', 'standard', 'secure shell (SSH) client (transitional package)', [], [], [], ['/usr/bin/ssh'], [], 4, 2],
    'jq': ['1.6-2.1ubuntu3', null, 'main', 'utils', 'optional', 'lightweight and flexible command-line JSON processor', ['libjq1', 'libc6'], [], [], ['/usr/bin/jq', '/usr/share/man/man1/jq.1.gz'], [], 102, 52, '{\n  "jq": "1.6"\n}\n'],
    'libjq1': ['1.6-2.1ubuntu3', null, 'main', 'libs', 'optional', 'lightweight and flexible command-line JSON processor - shared library', ['libonig5', 'libc6'], [], [], ['/usr/lib/x86_64-linux-gnu/libjq.so.1'], [], 357, 133],
    'libonig5': ['6.9.7.1-2build1', null, 'main', 'libs', 'optional', 'regular expressions library', ['libc6'], [], [], ['/usr/lib/x86_64-linux-gnu/libonig.so.5'], [], 643, 172],
    'tree': ['2.0.2-1', null, 'universe', 'utils', 'optional', 'displays an indented directory tree, in color', ['libc6'], [], [], ['/usr/bin/tree', '/usr/share/man/man1/tree.1.gz'], [], 116, 47, '.\n├── Desktop\n└── downloads\n\n2 directories, 0 files\n'],
    /* universe */
    'sl': ['5.02-1', null, 'universe', 'games', 'optional', 'Correct you if you type `sl\' by mistake', ['libc6', 'libncurses6', 'libtinfo6'], [], [], ['/usr/games/sl', '/usr/share/man/man6/sl.6.gz'], [], 60, 12, '      ====        ________                ___________\n  _D _|  |_______/        \\__I_I_____===__|_________|\n   |(_)---  |   H\\________/ |   |        =|___ ___|\n   /     |  |   H  |  |     |   |         ||_| |_||\n  |      |  |   H  |__--------------------| [___] |\n'],
    'libncurses6': ['6.3-2ubuntu0.1', null, 'main', 'libs', 'optional', 'shared libraries for terminal handling', ['libc6', 'libtinfo6'], [], [], ['/lib/x86_64-linux-gnu/libncurses.so.6'], [], 311, 111],
    'cowsay': ['3.03+dfsg2-8', null, 'universe', 'games', 'optional', 'configurable talking cow', ['perl'], ['cowsay-off'], ['filters'], ['/usr/games/cowsay', '/usr/share/cowsay/cows/default.cow'], [], 93, 18, ' _____\n< Muuu >\n -----\n        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||\n', 'all'],
    'cowsay-off': ['3.03+dfsg2-8', null, 'universe', 'games', 'optional', 'configurable talking cow (offensive cows)', ['cowsay'], [], [], ['/usr/share/cowsay/cows/off'], [], 26, 9, null, 'all'],
    'perl': ['5.34.0-3ubuntu1.3', null, 'main', 'perl', 'standard', 'Larry Wall\'s Practical Extraction and Report Language', ['libc6'], [], [], ['/usr/bin/perl'], [], 642, 232],
    'figlet': ['2.2.5-3', null, 'universe', 'misc', 'optional', 'Make large character ASCII banners out of ordinary text', ['libc6'], [], [], ['/usr/bin/figlet', '/usr/share/figlet/standard.flf'], [], 702, 133, ' _     ____ ___ ____       _\n| |   |  _ \\_ _/ ___|     / |\n| |   | |_) | | |   _____| |\n| |___|  __/| | |__|_____| |\n|_____|_|  |___\\____|    |_|\n']
  };
  const REPO = {};
  Object.keys(REPO_DEF).forEach(n => { const d = REPO_DEF[n]; REPO[n] = { v: d[0], vNova: d[1], comp: d[2], secao: d[3], prio: d[4], desc: d[5], dep: d[6], rec: d[7], sug: d[8], arqs: d[9], conf: d[10], kb: d[11], dl: d[12], saida: d[13], arch: d[14] || 'amd64' }; });
  const INSTALADOS0 = ['libc6', 'bash', 'base-files', 'libtinfo6', 'libncursesw6', 'coreutils', 'grep', 'sed', 'tar', 'findutils', 'libpcre3', 'dpkg', 'apt', 'ca-certificates', 'nano', 'less', 'tzdata', 'libssl3', 'openssl', 'man-db', 'linux-generic', 'linux-image-generic', 'linux-image-5.15.0-113-generic', 'zlib1g', 'perl'];
  const AUTO0 = ['libc6', 'libtinfo6', 'libncursesw6', 'libpcre3', 'ca-certificates', 'libssl3', 'linux-image-generic', 'linux-image-5.15.0-113-generic', 'zlib1g'];
  /* os "novos" de linux-*-generic dependem do kernel novo (o que o upgrade segura) */
  const DEP_NOVA = { 'linux-image-generic': ['linux-image-5.15.0-119-generic'] };

  function pkgDe(sh) {
    if (!sh.pkg) {
      sh.pkg = { db: {}, comps: new Set(['main', 'restricted']), suites: new Set(['jammy', 'jammy-updates', 'jammy-security']), cache: new Set(), debs: {} };
      INSTALADOS0.forEach(n => { sh.pkg.db[n] = { v: REPO[n].v, st: 'ii', auto: AUTO0.includes(n), arch: REPO[n].arch }; });
    }
    return sh.pkg;
  }
  const visivel = (sh, n) => { const P = pkgDe(sh), r = REPO[n]; return !!r && P.comps.has(r.comp); };
  const candidata = (sh, n) => { const P = pkgDe(sh), r = REPO[n]; if (!r) return null; return r.vNova && (P.suites.has('jammy-updates') || P.suites.has('jammy-security')) ? r.vNova : r.v; };
  const metaPkg = (sh, n) => REPO[n] || (pkgDe(sh).debs[n] || null);
  const instalado = (sh, n) => { const e = pkgDe(sh).db[n]; return !!e && e.st === 'ii'; };
  const depsDe = (sh, n, nova) => { const m = metaPkg(sh, n); if (!m) return []; const e = pkgDe(sh).db[n]; if (DEP_NOVA[n] && (nova || (e && REPO[n] && e.v === REPO[n].vNova))) return DEP_NOVA[n]; return m.dep; };
  function nArquivosDb(sh) { const P = pkgDe(sh); return 74000 + Object.keys(P.db).reduce((t, n) => t + ((metaPkg(sh, n) || { arqs: [] }).arqs.length + 8), 0); }
  const kbTxt = kb => kb >= 1000 ? `${(kb / 1000).toFixed(kb >= 10000 ? 0 : 1)} MB` : `${kb} kB`;
  const kbVirg = kb => kb >= 1000 ? `${Math.floor(kb / 1000)},${String(kb % 1000).padStart(3, '0')} kB` : `${kb} kB`;
  const debNome = (n, v, a) => `${n}_${v.replace(/^\d+:/, '')}_${a}.deb`;
  const PREAMB = 'Reading package lists... Done\nBuilding dependency tree... Done\nReading state information... Done\n';
  const travaApt = (sh, cmd) => sh._root ? null : { erro: cmd === 'update'
      ? 'Reading package lists... Done\nE: Could not open lock file /var/lib/apt/lists/lock - open (13: Permission denied)\nE: Unable to lock directory /var/lib/apt/lists/\nW: Problem unlinking the file /var/cache/apt/pkgcache.bin - RemoveCaches (13: Permission denied)\n'
      : 'E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?\n', status: 100 };

  /* grava/apaga os arquivos de um pacote no fs */
  function criarArquivosPkg(sh, n) {
    const m = metaPkg(sh, n);
    (m.arqs || []).forEach(p => {
      let d = paiDe(p);
      const faltam = [];
      while (d !== '/' && !sh.fs.__raw__[d]) { faltam.unshift(d); d = paiDe(d); }
      faltam.forEach(x => { sh.fs.__raw__[x] = { dir: true, modo: 0o755, dono: 'root', grupo: 'root', mtime: Date.now() }; });
      if (sh.fs.__raw__[p]) return;
      const exec = /\/s?bin\/|\/games\//.test(p);
      sh.fs.__raw__[p] = exec ? { conteudo: '', tam: m.kb * 300, exec: true, elf: { needed: [], saida: m.saida || '' }, modo: 0o755, dono: 'root', grupo: 'root', mtime: Date.now() }
        : { conteudo: m.conf.includes(p) ? `# ${p} — configuração padrão de ${n}\n` : '', modo: 0o644, dono: 'root', grupo: 'root', mtime: Date.now() };
    });
  }
  function apagarArquivosPkg(sh, n, purge) {
    const m = metaPkg(sh, n);
    (m.arqs || []).forEach(p => { if (BIN[p]) return; if (!purge && m.conf.includes(p)) return; delete sh.fs.__raw__[p]; });
    /* diretórios próprios do pacote (ex.: /etc/nginx) somem quando ficam vazios */
    const base = n.split('-')[0], raw = sh.fs.__raw__;
    const proprio = d => { for (let x = d; x !== '/'; x = paiDe(x)) if (x.split('/').pop().includes(base)) return true; return false; };
    let mudou = true;
    while (mudou) {
      mudou = false;
      Object.keys(raw).filter(d => raw[d] && raw[d].dir && proprio(d) && !Object.keys(raw).some(q => q.startsWith(d + '/'))).forEach(d => { delete raw[d]; mudou = true; });
    }
  }

  /* ----------------- resolvedor ----------------- */
  function resolverInstalacao(sh, pedidos, { recs = true, nova = false } = {}) {
    const novos = [], erros = [], extra = [];
    const visto = new Set();
    const visitar = (n, pedido) => {
      if (visto.has(n)) return;
      visto.add(n);
      if (instalado(sh, n) && !pedido) return;
      const m = metaPkg(sh, n);
      if (!m || (REPO[n] && !visivel(sh, n) && !pkgDe(sh).debs[n])) { erros.push(n); return; }
      depsDe(sh, n, nova).forEach(d => visitar(d, false));
      if (recs) (m.rec || []).forEach(d => { if (metaPkg(sh, d) && (!REPO[d] || visivel(sh, d))) visitar(d, false); });
      if (!instalado(sh, n) || pkgDe(sh).db[n].st !== 'ii') { novos.push(n); if (!pedido) extra.push(n); }
    };
    pedidos.forEach(n => visitar(n, true));
    return { novos, erros, extra };
  }
  const ninguemPrecisa = (sh, n, ignorar = []) => !Object.keys(pkgDe(sh).db).some(o => o !== n && !ignorar.includes(o) && instalado(sh, o) && (depsDe(sh, o).includes(n) || (metaPkg(sh, o).rec || []).includes(n)));
  function orfaos(sh, removendo = []) {
    const P = pkgDe(sh);
    let l = [], mudou = true;
    while (mudou) {
      mudou = false;
      Object.keys(P.db).forEach(n => { if (instalado(sh, n) && P.db[n].auto && !l.includes(n) && !removendo.includes(n) && ninguemPrecisa(sh, n, removendo.concat(l))) { l.push(n); mudou = true; } });
    }
    return l.sort();
  }
  const listaIndent = l => { let s = '', lin = ' '; l.forEach(x => { if ((lin + ' ' + x).length > 79) { s += lin + '\n'; lin = ' '; } lin += ' ' + x; }); return s + lin + '\n'; };

  /* passos do dpkg ao instalar uma lista */
  function dpkgInstalar(sh, lista, deArquivo) {
    const P = pkgDe(sh);
    let s = '';
    lista.forEach(n => {
      const m = metaPkg(sh, n), v = REPO[n] ? candidata(sh, n) : m.v, velho = P.db[n] && P.db[n].st !== 'rc' ? P.db[n].v : null;
      if (!velho) s += `Selecting previously unselected package ${n}.\n`;
      s += `(Reading database ... ${nArquivosDb(sh)} files and directories currently installed.)\n`;
      s += `Preparing to unpack ${deArquivo && deArquivo[n] ? deArquivo[n] : '.../' + debNome(n, v, m.arch)} ...\n`;
      s += velho && velho !== v ? `Unpacking ${n} (${v}) over (${velho}) ...\n` : `Unpacking ${n} (${v}) ...\n`;
      P.db[n] = { v, st: 'iU', auto: P.db[n] ? P.db[n].auto : true, arch: m.arch };
      criarArquivosPkg(sh, n);
    });
    lista.forEach(n => { P.db[n].st = 'ii'; s += `Setting up ${n} (${P.db[n].v}) ...\n`; });
    if (lista.some(n => (metaPkg(sh, n).arqs || []).some(p => p.includes('/man/')))) s += 'Processing triggers for man-db (2.10.2-1) ...\n';
    return s;
  }
  function dpkgRemover(sh, lista, purge) {
    const P = pkgDe(sh);
    let s = `(Reading database ... ${nArquivosDb(sh)} files and directories currently installed.)\n`;
    lista.forEach(n => { if (P.db[n].st !== 'rc') s += `Removing ${n} (${P.db[n].v}) ...\n`; });
    lista.forEach(n => {
      const m = metaPkg(sh, n);
      apagarArquivosPkg(sh, n, purge);
      if (purge) { if (m.conf.length) s += `Purging configuration files for ${n} (${P.db[n].v}) ...\n`; delete P.db[n]; }
      else if (m.conf.length) P.db[n].st = 'rc';
      else delete P.db[n];
    });
    if (lista.some(n => (metaPkg(sh, n).arqs || []).some(p => p.includes('/man/')))) s += 'Processing triggers for man-db (2.10.2-1) ...\n';
    return s;
  }
  function* confirmar(io, pergunta) {
    const r = (yield pergunta || 'Do you want to continue? [Y/n] ').trim();
    if (r && !/^y(es)?$/i.test(r)) { io.out += 'Abort.\n'; return false; }
    return true;
  }
  const quebrados = sh => Object.keys(pkgDe(sh).db).filter(n => pkgDe(sh).db[n].st === 'iU');

  /* ----------------- apt / apt-get ----------------- */
  function aptMain(sh, a, prog, stdin) {
    const args = a.slice(1), P = pkgDe(sh);
    const op = { y: false, s: false, recs: true, f: false, purge: false, d: false, instalados: false, upgradable: false, reinstall: false };
    const pos = [];
    for (const x of args) {
      if (x === '-y' || x === '--yes' || x === '--assume-yes') op.y = true;
      else if (x === '-s' || x === '--simulate' || x === '--dry-run') op.s = true;
      else if (x === '--no-install-recommends') op.recs = false;
      else if (x === '-f' || x === '--fix-broken') op.f = true;
      else if (x === '--purge') op.purge = true;
      else if (x === '-d' || x === '--download-only') op.d = true;
      else if (x === '--installed') op.instalados = true;
      else if (x === '--upgradable') op.upgradable = true;
      else if (x === '--reinstall') op.reinstall = true;
      else if (x === '-q' || x === '-qq') {}
      else if (/^-[ysfdq]+$/.test(x)) { if (x.includes('y')) op.y = true; if (x.includes('s')) op.s = true; if (x.includes('f')) op.f = true; if (x.includes('d')) op.d = true; }
      else if (x.startsWith('-')) return { erro: `E: Command line option '${x}' is not understood in combination with the other options.\n`, status: 100 };
      else pos.push(x);
    }
    const cmd = pos.shift();
    const ehApt = prog === 'apt';
    if (!cmd) return { saida: ehApt ? 'apt 2.4.13 (amd64)\nUsage: apt [options] command\n\nMost used commands:\n  list - list packages based on package names\n  search - search in package descriptions\n  show - show package details\n  install - install packages\n  reinstall - reinstall packages\n  remove - remove packages\n  autoremove - automatically remove all unused packages\n  update - update list of available packages\n  upgrade - upgrade the system by installing/upgrading packages\n  full-upgrade - upgrade the system by removing/installing/upgrading packages\n  edit-sources - edit the source information file\n' : 'apt 2.4.13 (amd64)\nUsage: apt-get [options] command\n', status: ehApt ? 0 : 1 };
    const consulta = ['search', 'show', 'list', 'policy', 'depends', 'rdepends', 'showpkg'];
    if (consulta.includes(cmd) && ehApt) return aptCache(sh, ['apt-cache', cmd, ...pos], op, true);
    if (!['update', 'install', 'remove', 'purge', 'autoremove', 'upgrade', 'full-upgrade', 'dist-upgrade', 'clean', 'autoclean', 'download', 'reinstall', 'check'].includes(cmd))
      return { erro: ehApt ? `E: Invalid operation ${cmd}\n` : `E: Invalid operation ${cmd}\n`, status: 100 };
    if (cmd === 'update') return aptUpdate(sh, ehApt);
    if (cmd === 'download') {
      let s = '', e = '';
      pos.forEach((n, i) => {
        if (!REPO[n] || !visivel(sh, n)) { e += `E: Unable to locate package ${n}\n`; return; }
        const r = REPO[n], v = candidata(sh, n), arq = debNome(n, v, r.arch);
        s += `Get:${i + 1} http://archive.ubuntu.com/ubuntu jammy/${r.comp} amd64 ${n} ${r.arch} ${v} [${kbTxt(r.dl)}]\n`;
        sh.fs[resolver(sh, arq)] = { conteudo: '', tam: r.dl * 1000, deb: n, modo: 0o644, dono: sh._comoUser || (sh._root ? 'root' : 'aluno'), grupo: sh._root ? 'root' : 'aluno', mtime: Date.now() };
      });
      if (s) s += `Fetched ${kbVirg(pos.reduce((t, n) => t + (REPO[n] ? REPO[n].dl : 0), 0))} in 0s (1,204 kB/s)\n`;
      return { saida: s, erro: e, status: e ? 100 : 0 };
    }
    if (cmd === 'check') return { saida: PREAMB.split('\n')[0] + '\n' + PREAMB.split('\n')[1] + '\n' };
    if (cmd === 'clean' || cmd === 'autoclean') {
      const t = travaApt(sh); if (t) return t;
      P.cache.forEach(f => delete sh.fs.__raw__['/var/cache/apt/archives/' + f]); P.cache.clear();
      return {};
    }
    if (!op.s) { const t = travaApt(sh); if (t) return t; }
    /* .deb locais passados como ./arquivo.deb */
    const deArquivo = {};
    const nomes = [];
    for (const x of pos) {
      if (x.endsWith('.deb') && x.includes('/')) {
        const f = sh.fs[resolver(sh, x)];
        if (!f || !f.deb) return { erro: `E: Unsupported file ${x} given on commandline\n`, status: 100 };
        deArquivo[f.deb] = x; nomes.push(f.deb);
      } else nomes.push(x);
    }
    let s = PREAMB;
    if (Object.keys(deArquivo).length) s = `Reading package lists... Done\nBuilding dependency tree... Done\nReading state information... Done\nNote, selecting '${Object.keys(deArquivo)[0]}' instead of '${pos.find(x => x.endsWith('.deb'))}'\n`;
    const naoAtual = () => Object.keys(P.db).filter(n => instalado(sh, n) && REPO[n] && candidata(sh, n) !== P.db[n].v);
    return iniciarPrograma(sh, function* (io) {
      const w = t => { io.out += t; };
      w(s);
      const brk = quebrados(sh);
      if (['install', 'reinstall'].includes(cmd) && brk.length && !op.f && !nomes.length) { w(`You might want to run 'apt --fix-broken install' to correct these.\nThe following packages have unmet dependencies:\n`); return 100; }
      if (cmd === 'install' || cmd === 'reinstall') {
        if (!nomes.length && !op.f) { w(''); io.out += ''; return 0; }
        const desconh = nomes.filter(n => !metaPkg(sh, n) || (REPO[n] && !visivel(sh, n) && !P.debs[n]));
        if (desconh.length) { w(desconh.map(n => `E: Unable to locate package ${n}\n`).join('')); return 100; }
        if (brk.length && !op.f) {
          const falta = brk.flatMap(n => depsDe(sh, n).filter(d => !instalado(sh, d) && !nomes.includes(d)));
          if (falta.length) {
            w(`You might want to run 'apt --fix-broken install' to correct these.\nThe following packages have unmet dependencies:\n${brk.map(n => ` ${n} : Depends: ${depsDe(sh, n).find(d => !instalado(sh, d))} but it is not going to be installed\n`).join('')}E: Unmet dependencies. Try 'apt --fix-broken install' with no packages (or specify a solution).\n`);
            return 100;
          }
        }
        const pedidos = nomes.concat(op.f ? brk : []);
        const jaOk = nomes.filter(n => instalado(sh, n) && !op.reinstall && !deArquivo[n]);
        const res = resolverInstalacao(sh, pedidos.filter(n => !jaOk.includes(n)), { recs: op.recs });
        if (res.erros.length) { w(res.erros.map(n => `E: Unable to locate package ${n}\n`).join('')); return 100; }
        jaOk.forEach(n => { w(`${n} is already the newest version (${P.db[n].v}).\n`); if (P.db[n].auto) { P.db[n].auto = false; w(`${n} set to manually installed.\n`); } });
        const novos = res.novos.filter(n => !brk.includes(n) || op.f);
        const recsNovos = nomes.flatMap(n => (metaPkg(sh, n).rec || [])).filter(n => !instalado(sh, n) && !op.recs && metaPkg(sh, n));
        const sugs = [...new Set(novos.flatMap(n => (metaPkg(sh, n).sug || [])).filter(n => !instalado(sh, n)))];
        const nup = naoAtual().length;
        if (op.f && brk.length && !nomes.length) w('Correcting dependencies... Done\n');
        if (!novos.length && !brk.length) { w(`0 upgraded, 0 newly installed, 0 to remove and ${nup} not upgraded.\n`); return 0; }
        const extra = novos.filter(n => !nomes.includes(n) && !(P.db[n] && P.db[n].st === 'iU'));
        if (extra.length) w('The following additional packages will be installed:\n' + listaIndent(extra.slice().sort()));
        if (sugs.length) w('Suggested packages:\n' + listaIndent(sugs));
        if (recsNovos.length) w('Recommended packages:\n' + listaIndent(recsNovos));
        const realmenteNovos = novos.filter(n => !(P.db[n] && P.db[n].st === 'iU'));
        if (realmenteNovos.length) w('The following NEW packages will be installed:\n' + listaIndent(realmenteNovos.slice().sort()));
        const dl = realmenteNovos.filter(n => REPO[n] && !deArquivo[n]).reduce((t, n) => t + REPO[n].dl, 0), kb = realmenteNovos.reduce((t, n) => t + metaPkg(sh, n).kb, 0);
        w(`0 upgraded, ${realmenteNovos.length} newly installed, 0 to remove and ${nup} not upgraded.\n`);
        if (brk.length && op.f) w(`${brk.length} not fully installed or removed.\n`);
        if (dl) w(`Need to get ${kbVirg(dl)} of archives.\n`);
        w(`After this operation, ${kbTxt(kb)} of additional disk space will be used.\n`);
        if (op.s) { realmenteNovos.forEach(n => w(`Inst ${n} (${candidata(sh, n) || metaPkg(sh, n).v} Ubuntu:22.04/jammy [${metaPkg(sh, n).arch}])\n`)); realmenteNovos.forEach(n => w(`Conf ${n} (${candidata(sh, n) || metaPkg(sh, n).v} Ubuntu:22.04/jammy [${metaPkg(sh, n).arch}])\n`)); return 0; }
        if (extra.length && !op.y) { if (!(yield* confirmar(io))) return 1; }
        realmenteNovos.filter(n => REPO[n] && !deArquivo[n]).forEach((n, i) => w(`Get:${i + 1} http://archive.ubuntu.com/ubuntu jammy/${REPO[n].comp} amd64 ${n} ${REPO[n].arch} ${candidata(sh, n)} [${kbTxt(REPO[n].dl)}]\n`));
        if (dl) w(`Fetched ${kbVirg(dl)} in 1s (${kbVirg(Math.round(dl * 0.9))}/s)\n`);
        if (op.d) { realmenteNovos.filter(n => REPO[n]).forEach(n => { const f = debNome(n, candidata(sh, n), REPO[n].arch); P.cache.add(f); sh.fs.__raw__['/var/cache/apt/archives/' + f] = { conteudo: '', tam: REPO[n].dl * 1000, deb: n, modo: 0o644, dono: 'root', grupo: 'root' }; }); w('Download complete and in download only mode\n'); return 0; }
        const ord = realmenteNovos.slice().reverse().sort((x, y) => (depsDe(sh, y).includes(x) ? -1 : depsDe(sh, x).includes(y) ? 1 : 0));
        w(dpkgInstalar(sh, ord, deArquivo));
        if (brk.length && op.f) brk.forEach(n => { P.db[n].st = 'ii'; w(`Setting up ${n} (${P.db[n].v}) ...\n`); });
        nomes.forEach(n => { if (P.db[n]) P.db[n].auto = false; });
        if (!ehApt) realmenteNovos.filter(n => REPO[n]).forEach(n => { const f = debNome(n, P.db[n].v, REPO[n].arch); P.cache.add(f); sh.fs.__raw__['/var/cache/apt/archives/' + f] = { conteudo: '', tam: REPO[n].dl * 1000, deb: n, modo: 0o644, dono: 'root', grupo: 'root' }; });
        return 0;
      }
      if (cmd === 'remove' || cmd === 'purge' || cmd === 'autoremove') {
        const purge = cmd === 'purge' || op.purge;
        let alvo = [];
        if (cmd === 'autoremove') alvo = orfaos(sh);
        else {
          for (const n of nomes) {
            if (!metaPkg(sh, n) && !P.db[n]) { w(`E: Unable to locate package ${n}\n`); return 100; }
            if (!P.db[n] || (P.db[n].st === 'rc' && !purge)) { w(`Package '${n}' is not installed, so not removed\n`); continue; }
            alvo.push(n);
          }
          /* quem depende do que sai também sai */
          let mudou = true;
          while (mudou) { mudou = false; Object.keys(P.db).forEach(o => { if (instalado(sh, o) && !alvo.includes(o) && depsDe(sh, o).some(d => alvo.includes(d))) { alvo.push(o); mudou = true; } }); }
        }
        const sobra = cmd === 'autoremove' ? [] : orfaos(sh, alvo);
        if (sobra.length) w(`The following packages were automatically installed and are no longer required:\n${listaIndent(sobra)}Use '${sh._root && !ehApt ? 'apt-get' : 'sudo apt'} autoremove' to remove them.\n`);
        const nup = naoAtual().length;
        if (!alvo.length) { w(`0 upgraded, 0 newly installed, 0 to remove and ${nup} not upgraded.\n`); return 0; }
        w(`The following packages will be REMOVED:\n${listaIndent(alvo.slice().sort().map(n => purge ? n + '*' : n))}`);
        w(`0 upgraded, 0 newly installed, ${alvo.length} to remove and ${nup} not upgraded.\n`);
        if (alvo.some(n => P.db[n].st === 'rc')) {}
        w(`After this operation, ${kbTxt(alvo.reduce((t, n) => t + metaPkg(sh, n).kb, 0))} disk space will be freed.\n`);
        if (op.s) { alvo.forEach(n => w(`${purge ? 'Purg' : 'Remv'} ${n} [${P.db[n].v}]\n`)); return 0; }
        if (!op.y && (ehApt || alvo.length > nomes.length)) { if (!(yield* confirmar(io))) return 1; }
        if (['ubuntu-minimal', 'dpkg', 'apt', 'bash', 'coreutils', 'libc6'].some(n => alvo.includes(n))) { w('E: Removing essential system-critical packages is not permitted. This might break the system.\n'); return 100; }
        w(dpkgRemover(sh, alvo, purge));
        return 0;
      }
      if (cmd === 'upgrade' || cmd === 'full-upgrade' || cmd === 'dist-upgrade') {
        const full = cmd !== 'upgrade';
        w('Calculating upgrade... Done\n');
        const cand = naoAtual();
        const precisaNovo = n => (DEP_NOVA[n] || []).some(d => !instalado(sh, d)) || (n === 'linux-generic' && !instalado(sh, 'linux-image-5.15.0-119-generic'));
        const segurados = full ? [] : cand.filter(precisaNovo);
        const sobe = cand.filter(n => !segurados.includes(n));
        const novos = full ? [...new Set(sobe.flatMap(n => DEP_NOVA[n] || []).filter(d => !instalado(sh, d)))] : [];
        const sobra = orfaos(sh);
        if (sobra.length) w(`The following packages were automatically installed and are no longer required:\n${listaIndent(sobra)}Use 'sudo apt autoremove' to remove them.\n`);
        if (novos.length) w('The following NEW packages will be installed:\n' + listaIndent(novos));
        if (segurados.length) w('The following packages have been kept back:\n' + listaIndent(segurados));
        if (sobe.length) w('The following packages will be upgraded:\n' + listaIndent(sobe.slice().sort()));
        w(`${sobe.length} upgraded, ${novos.length} newly installed, 0 to remove and ${segurados.length} not upgraded.\n`);
        if (!sobe.length && !novos.length) return 0;
        const dl = sobe.concat(novos).reduce((t, n) => t + REPO[n].dl, 0);
        w(`Need to get ${kbVirg(dl)} of archives.\nAfter this operation, ${kbTxt(novos.reduce((t, n) => t + REPO[n].kb, 0) + 12)} of additional disk space will be used.\n`);
        if (op.s) return 0;
        if (!op.y) { if (!(yield* confirmar(io))) return 1; }
        sobe.concat(novos).forEach((n, i) => w(`Get:${i + 1} http://archive.ubuntu.com/ubuntu jammy-updates/${REPO[n].comp} amd64 ${n} ${REPO[n].arch} ${candidata(sh, n)} [${kbTxt(REPO[n].dl)}]\n`));
        w(`Fetched ${kbVirg(dl)} in 2s (${kbVirg(Math.round(dl / 2))}/s)\n`);
        w(dpkgInstalar(sh, novos.concat(sobe)));
        novos.forEach(n => { P.db[n].auto = true; });
        return 0;
      }
      return 0;
    });
  }
  function linhasSources(sh) {
    const l = [];
    const ler = arq => ((sh.fs[arq] || {}).conteudo || '').split('\n').forEach(x => {
      const m = x.replace(/#.*/, '').trim().match(/^(deb|deb-src)\s+(?:\[[^\]]*\]\s+)?(\S+)\s+(\S+)\s*(.*)$/);
      if (m) l.push({ tipo: m[1], uri: m[2].replace(/\/$/, ''), suite: m[3], comps: m[4].split(/\s+/).filter(Boolean), arq });
    });
    ler('/etc/apt/sources.list');
    Object.keys(sh.fs.__raw__).filter(p => paiDe(p) === '/etc/apt/sources.list.d' && p.endsWith('.list')).sort().forEach(ler);
    return l;
  }
  function aptUpdate(sh, ehApt) {
    const t = travaApt(sh, 'update'); if (t) return t;
    const P = pkgDe(sh), ls = linhasSources(sh).filter(x => x.tipo === 'deb');
    let s = '', erro = '', k = 0, kb = 0;
    const comps = new Set(), suites = new Set();
    const validos = ['jammy', 'jammy-updates', 'jammy-security', 'jammy-backports', 'jammy-proposed'];
    ls.forEach(x => {
      k++;
      if (!validos.includes(x.suite)) {
        s += `Ign:${k} ${x.uri} ${x.suite} InRelease\nErr:${++k} ${x.uri} ${x.suite} Release\n  404  Not Found [IP: 91.189.91.83 80]\n`;
        erro += `E: The repository '${x.uri} ${x.suite} Release' does not have a Release file.\nN: Updating from such a repository can't be done securely, and is therefore disabled by default.\nN: See apt-secure(8) manpage for repository creation and user configuration details.\n`;
        return;
      }
      const novo = x.comps.some(c => !P.comps.has(c)) || !P.suites.has(x.suite);
      if (novo) { const t2 = 128 + x.comps.length * 40; kb += t2; s += `Get:${k} ${x.uri} ${x.suite} InRelease [${t2} kB]\n`; x.comps.filter(c => !P.comps.has(c)).forEach(c => { k++; const t3 = c === 'universe' ? 14102 : 1020; kb += t3; s += `Get:${k} ${x.uri} ${x.suite}/${c} amd64 Packages [${kbVirg(t3).replace(' kB', ' kB')}]\n`; }); }
      else s += `Hit:${k} ${x.uri} ${x.suite} InRelease\n`;
      x.comps.forEach(c => comps.add(c)); suites.add(x.suite);
    });
    if (kb) s += `Fetched ${kbVirg(kb)} in ${Math.max(1, Math.round(kb / 4000))}s (${kbVirg(Math.min(kb, 4000))}/s)\n`;
    s += 'Reading package lists... Done\n';
    if (!erro) { P.comps = comps; P.suites = suites; }
    if (ehApt && !erro) {
      s += 'Building dependency tree... Done\nReading state information... Done\n';
      const n = Object.keys(P.db).filter(x => instalado(sh, x) && REPO[x] && candidata(sh, x) !== P.db[x].v).length;
      s += n ? `${n} packages can be upgraded. Run 'apt list --upgradable' to see them.\n` : 'All packages are up to date.\n';
    }
    return { saida: s, erro, status: erro ? 100 : 0 };
  }

  /* ----------------- apt-cache (e apt search/show/list/policy) ----------------- */
  function aptCache(sh, a, op = {}, ehApt = false) {
    const P = pkgDe(sh), args = a.slice(1).filter(x => { if (x === '--installed') op.instalados = true; else if (x === '--upgradable') op.upgradable = true; else if (x.startsWith('-')) return false; return true; });
    const cmd = args.shift();
    const todos = Object.keys(REPO).filter(n => visivel(sh, n)).concat(Object.keys(P.debs).filter(n => P.db[n]));
    const ctrl = (n, comInst) => {
      const m = metaPkg(sh, n), v = REPO[n] ? candidata(sh, n) : m.v;
      let s = `Package: ${n}\nVersion: ${v}\nPriority: ${m.prio || 'optional'}\nSection: ${REPO[n] ? (m.comp === 'main' ? '' : m.comp + '/') + m.secao : m.secao}\n${REPO[n] ? 'Origin: Ubuntu\n' : ''}Maintainer: ${m.mant || MANT}\n`;
      if (!ehApt) s += `Architecture: ${m.arch}\n`;
      s += `Installed-Size: ${ehApt ? kbTxt(m.kb) : m.kb}\n`;
      if (m.dep.length) s += `Depends: ${m.dep.join(', ')}\n`;
      if (m.rec.length) s += `Recommends: ${m.rec.join(', ')}\n`;
      if (m.sug.length) s += `Suggests: ${m.sug.join(', ')}\n`;
      if (ehApt) s += `Download-Size: ${kbTxt(m.dl)}\n${instalado(sh, n) ? 'APT-Manual-Installed: ' + (P.db[n].auto ? 'no' : 'yes') + '\n' : ''}APT-Sources: http://archive.ubuntu.com/ubuntu jammy/${m.comp} amd64 Packages\n`;
      else s += `Filename: pool/${m.comp}/${n[0]}/${n}/${debNome(n, v, m.arch)}\nSize: ${m.dl * 1000}\n`;
      return s + `Description: ${m.desc}\n\n`;
    };
    if (cmd === 'search') {
      const pad = args.map(x => new RegExp(x, 'i'));
      if (!pad.length) return { erro: 'E: You must give at least one search pattern\n', status: 100 };
      const ach = todos.filter(n => pad.every(r => r.test(n) || r.test(metaPkg(sh, n).desc))).sort();
      if (!ehApt) return { saida: ach.map(n => `${n} - ${metaPkg(sh, n).desc}\n`).join('') };
      return { saida: 'Sorting... Done\nFull Text Search... Done\n' + ach.map(n => `${n}/jammy${REPO[n] && REPO[n].vNova ? '-updates' : ''} ${candidata(sh, n)} ${metaPkg(sh, n).arch}${instalado(sh, n) ? ` [installed${P.db[n].auto ? ',automatic' : ''}]` : ''}\n  ${metaPkg(sh, n).desc}\n\n`).join('') };
    }
    if (cmd === 'show' || cmd === 'showpkg') {
      let s = '', e = '';
      args.forEach(n => { if (!metaPkg(sh, n) || (REPO[n] && !visivel(sh, n))) e += ehApt ? `N: Unable to locate package ${n}\nE: No packages found\n` : `N: Unable to locate package ${n}\nE: No packages found\n`; else s += ctrl(n); });
      return { saida: s, erro: e, status: e ? 100 : 0 };
    }
    if (cmd === 'list') {
      let l = Object.keys(REPO).filter(n => visivel(sh, n) || instalado(sh, n));
      if (op.instalados) l = Object.keys(P.db).filter(n => instalado(sh, n));
      if (op.upgradable) l = l.filter(n => instalado(sh, n) && REPO[n] && candidata(sh, n) !== P.db[n].v);
      if (args.length) { const r = args.map(x => globTudo(x)); l = l.filter(n => r.some(x => x.test(n))); }
      return { saida: 'Listing... Done\n' + l.sort().map(n => {
        const m = metaPkg(sh, n), inst = P.db[n] && P.db[n].st === 'ii';
        if (op.upgradable) return `${n}/jammy-updates ${candidata(sh, n)} ${m.arch} [upgradable from: ${P.db[n].v}]\n`;
        const v = inst ? P.db[n].v : candidata(sh, n);
        return `${n}/jammy${REPO[n] ? (REPO[n].vNova && v === REPO[n].vNova ? '-updates' : '') + ',now' : ',now'} ${v} ${m.arch}${inst ? ` [installed${P.db[n].auto ? ',automatic' : ''}${REPO[n] && candidata(sh, n) !== v ? ',upgradable to: ' + candidata(sh, n) : ''}]` : P.db[n] && P.db[n].st === 'rc' ? ' [residual-config]' : ''}\n`.replace(',now ' + v + ' ' + m.arch + '\n', ' ' + v + ' ' + m.arch + '\n');
      }).join('') };
    }
    if (cmd === 'depends') {
      let s = '', e = '';
      args.forEach(n => { const m = metaPkg(sh, n); if (!m) { e += `E: No packages found\n`; return; } s += n + '\n' + m.dep.map(d => `  Depends: ${d}\n`).join('') + m.rec.map(d => `  Recommends: ${d}\n`).join('') + m.sug.map(d => `  Suggests: ${d}\n`).join(''); });
      return { saida: s, erro: e, status: e ? 100 : 0 };
    }
    if (cmd === 'rdepends') {
      let s = '';
      args.forEach(n => { s += `${n}\nReverse Depends:\n` + Object.keys(REPO).filter(o => REPO[o].dep.includes(n) || REPO[o].rec.includes(n)).sort().map(o => `  ${o}\n`).join(''); });
      return { saida: s };
    }
    if (cmd === 'policy') {
      if (!args.length) return { saida: 'Package files:\n 100 /var/lib/dpkg/status\n     release a=now\n' + linhasSources(sh).filter(x => x.tipo === 'deb').flatMap(x => x.comps.map(c => ` 500 ${x.uri} ${x.suite}/${c} amd64 Packages\n     release v=22.04,o=Ubuntu,a=${x.suite},n=jammy,l=Ubuntu,c=${c},b=amd64\n     origin ${x.uri.replace(/^https?:\/\//, '').split('/')[0]}\n`)).join('') + 'Pinned packages:\n' };
      return { saida: args.map(n => {
        const r = REPO[n];
        if (!r || !visivel(sh, n)) return P.db[n] ? `${n}:\n  Installed: ${P.db[n].v}\n  Candidate: (none)\n  Version table:\n *** ${P.db[n].v} 100\n        100 /var/lib/dpkg/status\n` : '';
        const inst = instalado(sh, n) ? P.db[n].v : '(none)', c = candidata(sh, n);
        let s = `${n}:\n  Installed: ${inst}\n  Candidate: ${c}\n  Version table:\n`;
        if (r.vNova && c === r.vNova) s += ` ${inst === c ? '***' : '   '} ${c} 500\n        500 http://archive.ubuntu.com/ubuntu jammy-updates/${r.comp} amd64 Packages\n${inst === c ? '        100 /var/lib/dpkg/status\n' : ''}`;
        s += ` ${inst === r.v ? '***' : '   '} ${r.v} 500\n        500 http://archive.ubuntu.com/ubuntu jammy/${r.comp} amd64 Packages\n${inst === r.v ? '        100 /var/lib/dpkg/status\n' : ''}`;
        return s;
      }).join('') };
    }
    if (cmd === 'pkgnames') return { saida: todos.filter(n => !args[0] || n.startsWith(args[0])).sort().join('\n') + '\n' };
    if (cmd === 'stats') return { saida: `Total package names: ${todos.length} (${todos.length * 64} )\n` };
    return { erro: `E: Invalid operation ${cmd || ''}\n`, status: 100 };
  }
  CMD.apt = (sh, a, stdin) => aptMain(sh, a, 'apt', stdin);
  CMD['apt-get'] = (sh, a, stdin) => aptMain(sh, a, 'apt-get', stdin);
  CMD['apt-cache'] = (sh, a) => aptCache(sh, a);

  /* ----------------- dpkg ----------------- */
  function dpkgLista(sh, pads) {
    const P = pkgDe(sh);
    let ns = Object.keys(P.db).sort();
    if (pads.length) {
      const res = pads.map(x => globTudo(x));
      const conhecidos = ns.concat(Object.keys(REPO).filter(n => !P.db[n]));
      ns = conhecidos.filter(n => res.some(r => r.test(n))).sort();
      if (!ns.length) return { erro: `dpkg-query: no packages found matching ${pads.join(' ')}\n`, status: 1 };
    }
    const linhas = ns.map(n => { const e = P.db[n], m = metaPkg(sh, n); return [e ? e.st : 'un', n, e ? e.v : '<none>', e ? e.arch : '<none>', e ? m.desc : '(no description available)']; });
    const w1 = Math.max(14, ...linhas.map(l => l[1].length)), w2 = Math.max(12, ...linhas.map(l => l[2].length)), w3 = 12;
    let s = 'Desired=Unknown/Install/Remove/Purge/Hold\n| Status=Not/Inst/Conf-files/Unpacked/halF-conf/Half-inst/trig-aWait/Trig-pend\n|/ Err?=(none)/Reinst-required (Status,Err: uppercase=bad)\n';
    s += `||/ ${'Name'.padEnd(w1)} ${'Version'.padEnd(w2)} ${'Architecture'.padEnd(w3)} Description\n`;
    s += `+++-${'='.repeat(w1)}-${'='.repeat(w2)}-${'='.repeat(w3)}-${'='.repeat(40)}\n`;
    linhas.forEach(l => { s += `${l[0].padEnd(3)} ${l[1].padEnd(w1)} ${l[2].padEnd(w2)} ${l[3].padEnd(w3)} ${l[4]}\n`; });
    return { saida: s };
  }
  CMD.dpkg = (sh, a) => {
    const args = a.slice(1), P = pkgDe(sh);
    const op = args[0] || '';
    const resto = args.slice(1).filter(x => !x.startsWith('--force'));
    const root = () => sh._root ? null : { erro: 'dpkg: error: requested operation requires superuser privilege\n', status: 2 };
    if (!op) return { erro: "dpkg: error: need an action option\n\nType dpkg --help for help about installing and deinstalling packages [*];\nUse 'apt' or 'aptitude' for user-friendly package management;\nType dpkg -Dhelp for a list of dpkg debug flag values;\nType dpkg --force-help for a list of forcing options;\nType dpkg-deb --help for help about manipulating *.deb files;\n\nOptions marked [*] produce a lot of output - pipe it through 'less' or 'more' !\n", status: 2 };
    if (op === '-l' || op === '--list') return dpkgLista(sh, resto);
    if (op === '--get-selections') return { saida: Object.keys(P.db).sort().map(n => `${n.padEnd(48, '\t').slice(0, 48)}${P.db[n].st === 'rc' ? 'deinstall' : 'install'}\n`).map(l => l.replace(/\t+/, m => '\t'.repeat(Math.max(1, 6 - Math.floor(l.indexOf('\t') / 8))))).join('') };
    if (op === '-L' || op === '--listfiles') {
      let s = '', e = '';
      resto.forEach(n => {
        if (!P.db[n]) { e += `dpkg-query: package '${n}' is not installed\nUse dpkg --contents (= dpkg-deb --contents) to list archive files contents.\n`; return; }
        const m = metaPkg(sh, n), dirs = new Set(['/.']);
        m.arqs.forEach(p => { let d = paiDe(p); const l = []; while (d !== '/') { l.unshift(d); d = paiDe(d); } l.forEach(x => dirs.add(x)); });
        const arqs = P.db[n].st === 'rc' ? m.conf : m.arqs;
        s += [...dirs].concat(arqs).filter((x, i, v) => v.indexOf(x) === i).map(x => x + '\n').join('');
        s += `/usr/share/doc/${n}\n/usr/share/doc/${n}/copyright\n`;
      });
      return { saida: s, erro: e, status: e ? 1 : 0 };
    }
    if (op === '-S' || op === '--search') {
      let s = '', e = '';
      resto.forEach(pad => {
        const abs = pad.startsWith('/');
        const re = /[*?[]/.test(pad) ? new RegExp(globParaRe(abs ? pad : '*' + pad + '*').source) : null;
        const hits = [];
        Object.keys(P.db).forEach(n => (metaPkg(sh, n).arqs || []).forEach(p => { if (re ? re.test(p) : abs ? p === pad : p.includes(pad)) hits.push([n, p]); }));
        if (!hits.length) { e += `dpkg-query: no path found matching pattern ${pad}\n`; return; }
        s += hits.map(([n, p]) => `${n}: ${p}\n`).join('');
      });
      return { saida: s, erro: e, status: e ? 1 : 0 };
    }
    if (op === '-s' || op === '--status' || op === '-p' || op === '--print-avail') {
      let s = '', e = '';
      resto.forEach(n => {
        const x = P.db[n], m = metaPkg(sh, n);
        if (!x) { e += `dpkg-query: package '${n}' is not installed and no information is available\nUse dpkg --info (= dpkg-deb --info) to examine archive files.\n`; return; }
        const st = x.st === 'ii' ? 'install ok installed' : x.st === 'rc' ? 'deinstall ok config-files' : 'install ok unpacked';
        s += `Package: ${n}\nStatus: ${st}\nPriority: ${m.prio || 'optional'}\nSection: ${m.secao}\nInstalled-Size: ${m.kb}\nMaintainer: ${m.mant || MANT}\nArchitecture: ${x.arch}\nVersion: ${x.v}\n`;
        if (m.dep.length) s += `Depends: ${m.dep.join(', ')}\n`;
        if (m.rec.length) s += `Recommends: ${m.rec.join(', ')}\n`;
        if (m.sug.length) s += `Suggests: ${m.sug.join(', ')}\n`;
        if (m.conf.length) s += 'Conffiles:\n' + m.conf.map(c => ` ${c} ${hex(32)}\n`).join('');
        s += `Description: ${m.desc}\n\n`;
      });
      return { saida: s.replace(/\n\n$/, '\n'), erro: e, status: e ? 1 : 0 };
    }
    if (op === '-c' || op === '--contents' || op === '-I' || op === '--info') {
      const arq = resto[0], f = arq && sh.fs[resolver(sh, arq)];
      if (!f) return { erro: `dpkg-deb: error: failed to read archive '${arq}': No such file or directory\n`, status: 2 };
      if (!f.deb) return { erro: `dpkg-deb: error: '${arq}' is not a Debian format archive\n`, status: 2 };
      const n = f.deb, m = metaPkg(sh, n), v = REPO[n] ? candidata(sh, n) : m.v;
      if (op === '-c' || op === '--contents') {
        const dirs = new Set(['./']);
        m.arqs.forEach(p => { let d = paiDe(p); const l = []; while (d !== '/') { l.unshift(d); d = paiDe(d); } l.forEach(x => dirs.add('.' + x + '/')); });
        return { saida: [...dirs].map(d => `drwxr-xr-x root/root         0 2024-03-10 12:00 ${d}\n`).join('') + m.arqs.map(p => `${/\/s?bin\/|games\//.test(p) ? '-rwxr-xr-x' : '-rw-r--r--'} root/root ${String(/bin|games/.test(p) ? m.kb * 300 : 1840).padStart(9)} 2024-03-10 12:00 .${p}\n`).join('') };
      }
      const ctl = [`Package: ${n}`, `Version: ${v}`, `Architecture: ${m.arch}`, `Maintainer: ${m.mant || MANT}`, `Installed-Size: ${m.kb}`].concat(m.dep.length ? [`Depends: ${m.dep.join(', ')}`] : []).concat([`Section: ${m.secao}`, `Priority: ${m.prio || 'optional'}`, `Description: ${m.desc}`]);
      return { saida: ` new Debian package, version 2.0.\n size ${f.tam || m.dl * 1000} bytes: control archive=612 bytes.\n     ${String(ctl.join('\n').length + 1).padStart(3)} bytes,    ${String(ctl.length).padStart(2)} lines      control\n` + ctl.map(l => ' ' + l + '\n').join('') };
    }
    if (op === '-i' || op === '--install') {
      const r0 = root(); if (r0) return r0;
      if (!resto.length) return { erro: 'dpkg: error: --install needs at least one package archive file argument\n', status: 2 };
      let s = '', e = '', status = 0;
      for (const arq of resto) {
        const f = sh.fs[resolver(sh, arq)];
        if (!f) { e += `dpkg: error: cannot access archive '${arq}': No such file or directory\n`; status = 1; continue; }
        if (!f.deb) { e += `dpkg-deb: error: '${arq}' is not a Debian format archive\ndpkg: error processing archive ${arq} (--install):\n dpkg-deb --control subprocess returned error exit status 2\nErrors were encountered while processing:\n ${arq}\n`; status = 1; continue; }
        const n = f.deb, m = metaPkg(sh, n), v = REPO[n] ? candidata(sh, n) : m.v, velho = P.db[n] && P.db[n].st !== 'rc' ? P.db[n].v : null;
        if (!velho) s += `Selecting previously unselected package ${n}.\n`;
        s += `(Reading database ... ${nArquivosDb(sh)} files and directories currently installed.)\nPreparing to unpack ${arq} ...\n`;
        s += velho ? `Unpacking ${n} (${v}) over (${velho}) ...\n` : `Unpacking ${n} (${v}) ...\n`;
        P.db[n] = { v, st: 'iU', auto: false, arch: m.arch };
        criarArquivosPkg(sh, n);
        const falta = m.dep.filter(d => !instalado(sh, d));
        if (falta.length) {
          e += `dpkg: dependency problems prevent configuration of ${n}:\n` + falta.map(d => ` ${n} depends on ${d}; however:\n  Package ${d} is not installed.\n`).join('') + `\ndpkg: error processing package ${n} (--install):\n dependency problems - leaving unconfigured\n`;
          if (m.arqs.some(p => p.includes('/man/'))) s += 'Processing triggers for man-db (2.10.2-1) ...\n';
          e += `Errors were encountered while processing:\n ${n}\n`;
          status = 1;
          continue;
        }
        P.db[n].st = 'ii';
        s += `Setting up ${n} (${v}) ...\n`;
        if (m.arqs.some(p => p.includes('/man/'))) s += 'Processing triggers for man-db (2.10.2-1) ...\n';
      }
      return { saida: s, erro: e, status };
    }
    if (op === '-r' || op === '--remove' || op === '-P' || op === '--purge') {
      const r0 = root(); if (r0) return r0;
      const purge = op === '-P' || op === '--purge';
      let s = '', e = '';
      for (const n of resto) {
        if (!P.db[n] || (P.db[n].st === 'rc' && !purge)) { s += `dpkg: warning: ignoring request to remove ${n} which isn't installed\n`; continue; }
        const dependentes = Object.keys(P.db).filter(o => instalado(sh, o) && o !== n && depsDe(sh, o).includes(n) && !resto.includes(o));
        if (dependentes.length) {
          e += `dpkg: dependency problems prevent removal of ${n}:\n` + dependentes.map(o => ` ${o} depends on ${n}.\n`).join('') + `\ndpkg: error processing package ${n} (${op.startsWith('--') ? op : op === '-r' ? '--remove' : '--purge'}):\n dependency problems - not removing\nErrors were encountered while processing:\n ${n}\n`;
          continue;
        }
        s += dpkgRemover(sh, [n], purge).replace(/^\(Reading database[^\n]*\n/, m => s.includes('(Reading database') ? '' : m);
      }
      return { saida: s, erro: e, status: e ? 1 : 0 };
    }
    if (op === '--configure') {
      const r0 = root(); if (r0) return r0;
      let s = '', e = '';
      const alvo = resto.includes('-a') || resto.includes('--pending') ? quebrados(sh) : resto;
      alvo.forEach(n => { const falta = depsDe(sh, n).filter(d => !instalado(sh, d)); if (falta.length) e += `dpkg: dependency problems prevent configuration of ${n}:\n` + falta.map(d => ` ${n} depends on ${d}; however:\n  Package ${d} is not installed.\n`).join(''); else { P.db[n].st = 'ii'; s += `Setting up ${n} (${P.db[n].v}) ...\n`; } });
      return { saida: s, erro: e, status: e ? 1 : 0 };
    }
    return { erro: `dpkg: error: unknown option ${op}\n\nType dpkg --help for help about installing and deinstalling packages [*];\n`, status: 2 };
  };
  CMD['dpkg-query'] = (sh, a) => CMD.dpkg(sh, ['dpkg', ...a.slice(1)]);

  /* ----------------- dpkg-reconfigure ----------------- */
  const TZ_AREAS = ['Africa', 'America', 'Antarctica', 'Australia', 'Arctic', 'Asia', 'Atlantic', 'Europe', 'Indian', 'Pacific', 'US', 'Etc'];
  const TZ_CIDADES = { America: ['Argentina/Buenos_Aires', 'Bahia', 'Belem', 'Bogota', 'Chicago', 'Fortaleza', 'Lima', 'Manaus', 'Mexico_City', 'New_York', 'Recife', 'Santiago', 'Sao_Paulo', 'Toronto'],
    Europe: ['Berlin', 'Lisbon', 'London', 'Madrid', 'Paris', 'Rome'], Etc: ['UTC', 'GMT'], Asia: ['Tokyo', 'Shanghai', 'Kolkata'], Africa: ['Luanda', 'Maputo', 'Johannesburg'], US: ['Eastern', 'Central', 'Pacific'] };
  const TZ_OFFSET = { 'America/Sao_Paulo': -3, 'America/Bahia': -3, 'America/Belem': -3, 'America/Fortaleza': -3, 'America/Recife': -3, 'America/Manaus': -4, 'America/New_York': -5, 'America/Chicago': -6, 'Europe/Lisbon': 0, 'Europe/London': 0, 'Europe/Berlin': 1, 'Europe/Paris': 1, 'Europe/Madrid': 1, 'Europe/Rome': 1, 'Asia/Tokyo': 9, 'Africa/Luanda': 1, 'Africa/Maputo': 2, 'Etc/UTC': 0 };
  function colunasNum(l) { const w = Math.max(...l.map((x, i) => `${i + 1}. ${x}`.length)) + 2, por = Math.max(1, Math.floor(78 / w)); let s = ''; for (let i = 0; i < l.length; i += por) s += '  ' + l.slice(i, i + por).map((x, k) => `${i + k + 1}. ${x}`.padEnd(w)).join('').trimEnd() + '\n'; return s; }
  CMD['dpkg-reconfigure'] = (sh, a) => {
    const args = a.slice(1), P = pkgDe(sh);
    let front = 'dialog';
    const ns = [];
    for (let i = 0; i < args.length; i++) { if (args[i] === '-f' || args[i] === '--frontend') front = args[++i]; else if (args[i].startsWith('--frontend=')) front = args[i].slice(11); else if (!args[i].startsWith('-')) ns.push(args[i]); }
    if (!sh._root) return { erro: '/usr/sbin/dpkg-reconfigure must be run as root\n', status: 1 };
    if (!ns.length) return { erro: 'Usage: dpkg-reconfigure [options] packages\n', status: 1 };
    const n = ns[0];
    if (!instalado(sh, n)) return { erro: `/usr/sbin/dpkg-reconfigure: ${n} is not installed\n`, status: 1 };
    const aplicarTz = (z, io) => {
      sh.fs.__raw__['/etc/timezone'] = { conteudo: z + '\n', modo: 0o644, dono: 'root', grupo: 'root', mtime: Date.now() };
      sh.fs.__raw__['/etc/localtime'] = { link: '/usr/share/zoneinfo/' + z, modo: 0o777, dono: 'root', grupo: 'root', mtime: Date.now() };
      sh.tz = z;
      const off = TZ_OFFSET[z] ?? 0, agora = new Date(), loc = new Date(agora.getTime() + off * 3600000);
      const fmt = (d, sufixo) => `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2)} ${d.toISOString().slice(11, 19)} ${sufixo} ${d.getUTCFullYear()}`;
      const sig = off === 0 ? (z === 'Etc/UTC' ? 'UTC' : 'GMT') : (off < 0 ? '-' : '+') + String(Math.abs(off)).padStart(2, '0');
      return `\nCurrent default time zone: '${z}'\nLocal time is now:      ${fmt(loc, sig)}.\nUniversal Time is now:  ${fmt(agora, 'UTC')}.\n\n`;
    };
    if (n === 'tzdata') {
      if (front === 'noninteractive') {
        const z = ((sh.fs['/etc/timezone'] || {}).conteudo || 'Etc/UTC').trim();
        return { saida: aplicarTz(z) };
      }
      return iniciarPrograma(sh, function* (io) {
        const w = t => { io.out += t; };
        w('Configuring tzdata\n------------------\n\nPlease select the geographic area in which you live. Subsequent configuration questions will narrow this down by presenting a list of cities, representing the time zones in which they are located.\n\n');
        w(colunasNum(TZ_AREAS));
        let area = null;
        while (!area) {
          const r = (yield 'Geographic area: ').trim();
          area = /^\d+$/.test(r) ? TZ_AREAS[+r - 1] : TZ_AREAS.find(x => x.toLowerCase() === r.toLowerCase());
          if (!r) area = 'Etc';
        }
        const cs = TZ_CIDADES[area] || ['UTC'];
        w(`\nPlease select the city or region corresponding to your time zone.\n\n${colunasNum(cs)}`);
        let cid = null;
        while (!cid) {
          const r = (yield 'Time zone: ').trim();
          cid = /^\d+$/.test(r) ? cs[+r - 1] : cs.find(x => x.toLowerCase() === r.toLowerCase().replace(/ /g, '_'));
        }
        w(aplicarTz(`${area}/${cid}`, io));
        return 0;
      });
    }
    return { saida: '' };
  };

  /* Cenário: Ubuntu 22.04 com sources.list só em main/restricted, listas
     já baixadas, 3+2 atualizações pendentes, e um .deb local cuja
     dependência (jq) não está instalada. */
  function ambiente1024(sh) {
    sh.pkg = null; pkgDe(sh);
    sh.vars.set('PATH', '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/games:/usr/local/games');
    const F = (p, e, m) => { sh.fs[p] = { modo: m ?? (e.dir ? 0o755 : 0o644), dono: 'root', grupo: 'root', mtime: Date.now() - 30 * 86400000, ...e }; };
    const D = p => { if (!sh.fs.__raw__[p]) F(p, { dir: true }); };
    ['/etc', '/etc/apt', '/etc/apt/sources.list.d', '/etc/apt/apt.conf.d', '/etc/apt/trusted.gpg.d', '/var', '/var/lib', '/var/lib/dpkg', '/var/lib/dpkg/info', '/var/lib/apt', '/var/lib/apt/lists', '/var/cache', '/var/cache/apt', '/var/cache/apt/archives', '/var/log', '/var/log/apt', '/usr/share/zoneinfo', '/home/aluno/downloads'].forEach(D);
    sh.fs.__raw__['/home/aluno/downloads'].dono = 'aluno'; sh.fs.__raw__['/home/aluno/downloads'].grupo = 'aluno';
    F('/etc/apt/sources.list', { conteudo: `# See http://help.ubuntu.com/community/UpgradeNotes for how to upgrade to
# newer versions of the distribution.
deb http://archive.ubuntu.com/ubuntu/ jammy main restricted
# deb-src http://archive.ubuntu.com/ubuntu/ jammy main restricted

## Major bug fix updates produced after the final release of the
## distribution.
deb http://archive.ubuntu.com/ubuntu/ jammy-updates main restricted
# deb-src http://archive.ubuntu.com/ubuntu/ jammy-updates main restricted

## N.B. software from this repository is ENTIRELY UNSUPPORTED by the Ubuntu
## team. Also, please note that software in universe WILL NOT receive any
## review or updates from the Ubuntu security team.
# deb http://archive.ubuntu.com/ubuntu/ jammy universe
# deb http://archive.ubuntu.com/ubuntu/ jammy-updates universe

deb http://security.ubuntu.com/ubuntu/ jammy-security main restricted
# deb-src http://security.ubuntu.com/ubuntu/ jammy-security main restricted
` });
    F('/etc/apt/apt.conf.d/01autoremove', { conteudo: 'APT\n{\n  NeverAutoRemove\n  {\n\t"^firmware-linux.*";\n\t"^linux-firmware$";\n  };\n};\n' });
    F('/var/lib/dpkg/status', { conteudo: '' });
    F('/etc/timezone', { conteudo: 'Etc/UTC\n' });
    sh.fs.__raw__['/etc/localtime'] = { link: '/usr/share/zoneinfo/Etc/UTC', modo: 0o777, dono: 'root', grupo: 'root' };
    Object.keys(sh.pkg.db).forEach(n => criarArquivosPkg(sh, n));
    /* o .deb local */
    sh.pkg.debs.ferramenta = { v: '1.4.2-1', comp: 'local', secao: 'utils', prio: 'optional', desc: 'ferramenta de relatórios internos em JSON', dep: ['jq', 'libc6'], rec: [], sug: [], arqs: ['/usr/bin/ferramenta', '/usr/share/man/man1/ferramenta.1.gz', '/etc/ferramenta.conf'], conf: ['/etc/ferramenta.conf'], kb: 52, dl: 19, saida: 'ferramenta 1.4.2: 3 relatórios processados (via jq)\n', arch: 'amd64', mant: 'Equipe de TI <ti@exemplo.com.br>' };
    sh.fs['/home/aluno/downloads/ferramenta_1.4.2-1_amd64.deb'] = { conteudo: '', tam: 18934, deb: 'ferramenta', modo: 0o644, dono: 'aluno', grupo: 'aluno', mtime: Date.now() - 86400000 };
  }

  /* ======================= 102.5: rpm / dnf (yum) / zypper ==============
     Mundo Rocky Linux 9.4. sh.rpm = { db: { nome: [inst…] }, meta: Set(repos
     com metadados), chaves: Set, locais: { nome: meta de .rpm avulso } }.
     inst = { v, r, arch, de: '@baseos'…, auto, orig: { caminho: conteúdo } }.
     Repositórios = /etc/yum.repos.d/*.repo (INI: enabled, gpgcheck…). */
  /* nome: [versão, release, arch, repo, resumo, requires, arquivos, conffiles, KB instalado, KB download, saída, nova [v, r] | null, docs] */
  const RPM_DEF = {
    'bash': ['5.1.8', '9.el9', 'x86_64', 'baseos', 'The GNU Bourne Again shell', ['glibc', 'ncurses-libs'], ['/usr/bin/bash', '/etc/skel/.bashrc'], ['/etc/skel/.bashrc'], 7557, 1700],
    'glibc': ['2.34', '100.el9_4.2', 'x86_64', 'baseos', 'The GNU libc libraries', [], ['/usr/lib64/libc.so.6', '/etc/ld.so.conf'], ['/etc/ld.so.conf'], 6297, 2000, null, ['2.34', '100.el9_4.4']],
    'ncurses-libs': ['6.2', '10.20210508.el9', 'x86_64', 'baseos', 'Ncurses libraries', ['glibc'], ['/usr/lib64/libncursesw.so.6'], [], 1007, 328],
    'coreutils': ['8.32', '35.el9', 'x86_64', 'baseos', 'A set of basic GNU tools commonly used in shell scripts', ['glibc'], ['/usr/bin/ls', '/usr/bin/cp', '/usr/bin/mv', '/usr/bin/cat', '/usr/bin/chmod'], [], 5888, 1200],
    'openssl': ['3.0.7', '27.el9', 'x86_64', 'baseos', 'Utilities from the general purpose cryptography library with TLS implementation', ['glibc', 'openssl-libs'], ['/usr/bin/openssl', '/etc/pki/tls/openssl.cnf'], ['/etc/pki/tls/openssl.cnf'], 1903, 1200, null, ['3.0.7', '28.el9_4'], 'epoch1'],
    'openssl-libs': ['3.0.7', '27.el9', 'x86_64', 'baseos', 'A general purpose cryptography library with TLS implementation', ['glibc'], ['/usr/lib64/libssl.so.3'], [], 6505, 2200, null, ['3.0.7', '28.el9_4'], 'epoch1'],
    'rpm': ['4.16.1.3', '29.el9', 'x86_64', 'baseos', 'The RPM package management system', ['glibc', 'bash'], ['/usr/bin/rpm', '/usr/bin/rpm2cpio', '/etc/rpm/macros.dist'], [], 2855, 541],
    'dnf': ['4.14.0', '9.el9', 'noarch', 'baseos', 'Package manager', ['rpm', 'python3-dnf'], ['/usr/bin/dnf-3', '/etc/dnf/dnf.conf'], ['/etc/dnf/dnf.conf'], 2361, 474],
    'python3-dnf': ['4.14.0', '9.el9', 'noarch', 'baseos', 'Python 3 interface to DNF', ['rpm'], ['/usr/lib/python3.9/site-packages/dnf/__init__.py'], [], 1810, 440],
    'yum': ['4.14.0', '9.el9', 'noarch', 'baseos', 'Package manager', ['dnf'], ['/usr/bin/yum'], [], 76, 87],
    'less': ['590', '4.el9_4', 'x86_64', 'baseos', 'A text file browser similar to more, but better', ['glibc', 'ncurses-libs'], ['/usr/bin/less', '/usr/share/man/man1/less.1.gz'], [], 368, 162],
    'tzdata': ['2024a', '1.el9', 'noarch', 'baseos', 'Timezone data', [], ['/usr/share/zoneinfo/America/Sao_Paulo'], [], 1621, 431],
    'rocky-release': ['9.4', '1.7.el9', 'noarch', 'baseos', 'Rocky Linux release files', [], ['/etc/rocky-release', '/etc/yum.repos.d/rocky.repo', '/etc/yum.repos.d/rocky-extras.repo', '/etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-9'], ['/etc/yum.repos.d/rocky.repo', '/etc/yum.repos.d/rocky-extras.repo'], 61, 23],
    'kernel-core': ['5.14.0', '427.13.1.el9_4', 'x86_64', 'baseos', 'The Linux kernel', [], ['/lib/modules/5.14.0-427.13.1.el9_4.x86_64/vmlinuz'], [], 63460, 18560, null, ['5.14.0', '427.22.1.el9_4'], 'installonly'],
    'hwloc-libs': ['2.4.1', '5.el9', 'x86_64', 'baseos', 'Run time libraries for the hwloc', ['glibc'], ['/usr/lib64/libhwloc.so.15'], [], 6144, 2100],
    'tree': ['1.8.0', '10.el9', 'x86_64', 'baseos', 'File system tree viewer', ['glibc'], ['/usr/bin/tree', '/usr/share/man/man1/tree.1.gz'], [], 113, 55, '.\n└── downloads\n\n1 directory, 0 files\n'],
    /* appstream */
    'nginx': ['1.20.1', '14.el9_2.1', 'x86_64', 'appstream', 'A high performance web server and reverse proxy server', ['nginx-core', 'nginx-filesystem'], ['/usr/share/doc/nginx/README'], [], 52, 36, null, null, 'epoch1'],
    'nginx-core': ['1.20.1', '14.el9_2.1', 'x86_64', 'appstream', 'nginx minimal core', ['glibc', 'openssl-libs', 'nginx-filesystem'], ['/usr/sbin/nginx', '/etc/nginx/nginx.conf', '/etc/nginx/mime.types'], ['/etc/nginx/nginx.conf', '/etc/nginx/mime.types'], 1660, 565, null, null, 'epoch1'],
    'nginx-filesystem': ['1.20.1', '14.el9_2.1', 'noarch', 'appstream', 'The basic directory layout for the Nginx server', [], ['/etc/nginx/conf.d/.keep', '/usr/share/nginx/html/index.html'], [], 1, 9, null, null, 'epoch1'],
    'jq': ['1.6', '16.el9', 'x86_64', 'appstream', 'Command-line JSON processor', ['glibc', 'oniguruma'], ['/usr/bin/jq', '/usr/share/man/man1/jq.1.gz'], [], 412, 189, '{\n  "jq": "1.6"\n}\n'],
    'oniguruma': ['6.9.6', '1.el9.5', 'x86_64', 'appstream', 'Regular expressions library', ['glibc'], ['/usr/lib64/libonig.so.5'], [], 649, 217],
    'git': ['2.43.5', '1.el9_4', 'x86_64', 'appstream', 'Fast Version Control System', ['git-core', 'perl-Error'], ['/usr/share/doc/git/README.md'], [], 85, 51],
    'git-core': ['2.43.5', '1.el9_4', 'x86_64', 'appstream', 'Core package of git with minimal functionality', ['glibc', 'openssl-libs'], ['/usr/bin/git'], [], 22474, 4500, 'usage: git [--version] [--help] [-C <path>] [-c <name>=<value>]\n'],
    'perl-Error': ['0.17029', '7.el9', 'noarch', 'appstream', 'Error/exception handling in an OO-ish way', [], ['/usr/share/perl5/vendor_perl/Error.pm'], [], 77, 41],
    /* extras */
    'epel-release': ['9', '7.el9', 'noarch', 'extras', 'Extra Packages for Enterprise Linux repository configuration', [], ['/etc/yum.repos.d/epel.repo', '/etc/yum.repos.d/epel-testing.repo', '/etc/pki/rpm-gpg/RPM-GPG-KEY-EPEL-9'], ['/etc/yum.repos.d/epel.repo', '/etc/yum.repos.d/epel-testing.repo'], 25, 19],
    /* epel */
    'htop': ['3.3.0', '1.el9', 'x86_64', 'epel', 'Interactive process viewer', ['glibc', 'ncurses-libs', 'hwloc-libs'], ['/usr/bin/htop', '/usr/share/man/man1/htop.1.gz'], [], 458, 182, '  CPU[||||      12.5%]   Tasks: 31, 52 thr; 1 running\n  Mem[|||||||  812M/7.7G]   Load average: 0.08 0.03 0.01\n(htop é interativo; aqui só a primeira tela)\n'],
    'sl': ['5.02', '1.el9', 'x86_64', 'epel', 'Joke command for when you type \'sl\' instead of \'ls\'', ['glibc', 'ncurses-libs'], ['/usr/bin/sl', '/usr/share/man/man1/sl.1.gz'], [], 27, 18, '      ====        ________                ___________\n  _D _|  |_______/        \\__I_I_____===__|_________|\n   |(_)---  |   H\\________/ |   |        =|___ ___|\n'],
    'figlet': ['2.2.5', '23.20151018gita565ae1.el9', 'x86_64', 'epel', 'A program for making large letters out of ordinary text', ['glibc'], ['/usr/bin/figlet'], [], 742, 132, ' _     ____ ___ ____       _\n| |   |  _ \\_ _/ ___|     / |\n| |___|  __/| | |__|_____| |\n|_____|_|  |___\\____|    |_|\n'],
    /* crb (desabilitado por padrão) */
    'ncurses-devel': ['6.2', '10.20210508.el9', 'x86_64', 'crb', 'Development files for the ncurses library', ['ncurses-libs'], ['/usr/include/ncurses.h'], [], 950, 482]
  };
  const globTudo = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
  const RPKG = {};
  Object.keys(RPM_DEF).forEach(n => { const d = RPM_DEF[n]; RPKG[n] = { v: d[0], r: d[1], arch: d[2], repo: d[3], sum: d[4], req: d[5], arqs: d[6], conf: d[7], kb: d[8], dl: d[9], saida: d[10], nova: d[11] ? { v: d[11][0], r: d[11][1] } : null, epoch: d[12] === 'epoch1' ? 1 : 0, installonly: d[12] === 'installonly' }; });
  const RPM_INST0 = ['bash', 'glibc', 'ncurses-libs', 'coreutils', 'openssl', 'openssl-libs', 'rpm', 'dnf', 'python3-dnf', 'yum', 'less', 'tzdata', 'rocky-release', 'kernel-core'];
  const RPM_PROTEGIDOS = ['dnf', 'rpm', 'glibc', 'bash', 'kernel-core', 'yum', 'python3-dnf', 'rocky-release'];
  const REPO_INFO = { baseos: 'Rocky Linux 9 - BaseOS', appstream: 'Rocky Linux 9 - AppStream', extras: 'Rocky Linux 9 - Extras', crb: 'Rocky Linux 9 - CRB', epel: 'Extra Packages for Enterprise Linux 9 - x86_64', 'epel-testing': 'Extra Packages for Enterprise Linux 9 - Testing - x86_64' };
  const CHAVES = { rocky: { id: '350d275d', data: '6279464b', arq: '/etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-9', uid: 'Rocky Enterprise Software Foundation - Release key 2022 <releng@rockylinux.org>', fp: '21CB 256A E16F C54C 6E65 2949 702D 426D 350D 275D' },
    epel: { id: '3228467c', data: '613798eb', arq: '/etc/pki/rpm-gpg/RPM-GPG-KEY-EPEL-9', uid: 'Fedora (epel9) <epel@fedoraproject.org>', fp: 'FF8A D134 4597 106E CE81 3B91 8A38 72BF 3228 467C' } };
  const chaveDoRepo = repo => repo.startsWith('epel') ? 'epel' : 'rocky';

  function rpmDe(sh) {
    if (!sh.rpm) {
      sh.rpm = { db: {}, meta: new Set(), chaves: new Set(['rocky']), locais: {} };
      RPM_INST0.forEach(n => { const m = RPKG[n]; sh.rpm.db[n] = [{ v: m.v, r: m.r, arch: m.arch, de: '@anaconda', auto: false, orig: {} }]; });
    }
    return sh.rpm;
  }
  const rMeta = (sh, n) => RPKG[n] || rpmDe(sh).locais[n] || null;
  const rInst = (sh, n) => { const l = rpmDe(sh).db[n]; return l && l.length ? l[l.length - 1] : null; };
  const evr = (m, x) => `${m.epoch ? m.epoch + ':' : ''}${x.v}-${x.r}`;
  const nevra = (n, x) => `${n}-${x.v}-${x.r}.${x.arch}`;
  const candR = (sh, n) => { const m = RPKG[n]; return m && m.nova ? { v: m.nova.v, r: m.nova.r, arch: m.arch } : m ? { v: m.v, r: m.r, arch: m.arch } : null; };
  const temAtualizacao = (sh, n) => { const m = RPKG[n], i = rInst(sh, n); return !!(m && m.nova && i && repoAtivo(sh, m.repo) && (i.v !== m.nova.v || i.r !== m.nova.r)); };

  /* /etc/yum.repos.d/*.repo → { id: { nome, ativo, gpg, arq } } */
  function lerRepos(sh) {
    const out = {};
    Object.keys(sh.fs.__raw__).filter(p => (paiDe(p) === '/etc/yum.repos.d' || paiDe(p) === '/etc/zypp/repos.d') && p.endsWith('.repo')).sort().forEach(arq => {
      let cur = null;
      ((sh.fs[arq] || {}).conteudo || '').split('\n').forEach(l => {
        l = l.trim();
        const s = l.match(/^\[([^\]]+)\]$/);
        if (s) { cur = out[s[1]] = { id: s[1], nome: s[1], ativo: true, gpg: true, arq }; return; }
        const kv = l.match(/^(\w+)\s*=\s*(.*)$/);
        if (cur && kv) { const k = kv[1].toLowerCase(), v = kv[2].trim(); if (k === 'name') cur.nome = v.replace(/\$releasever/g, '9').replace(/\$basearch/g, 'x86_64'); if (k === 'enabled') cur.ativo = v === '1'; if (k === 'gpgcheck') cur.gpg = v === '1'; }
      });
    });
    return out;
  }
  const repoAtivo = (sh, id) => { const r = lerRepos(sh)[id]; return !!(r && r.ativo); };
  const rVisivel = (sh, n) => !!RPKG[n] && repoAtivo(sh, RPKG[n].repo);
  const kTxt = kb => kb >= 1024 ? `${(kb / 1024).toFixed(1)} M` : `${kb} k`;
  const RAIZ_DNF = 'Error: This command has to be run with superuser privileges (under the Unix command line, this is root user).\n';

  function metadados(sh) {
    const R = rpmDe(sh), ativos = Object.values(lerRepos(sh)).filter(r => r.ativo);
    let s = '';
    ativos.forEach(r => { if (!R.meta.has(r.id)) { s += `${r.nome.padEnd(48).slice(0, 48)} ${(1 + Math.random() * 4).toFixed(1)} MB/s | ${r.id.startsWith('epel') ? '20 MB' : r.id === 'crb' ? '2.4 MB' : '7.2 MB'}     00:0${r.id.startsWith('epel') ? 4 : 1}    \n`; R.meta.add(r.id); } });
    const d = new Date();
    return s + `Last metadata expiration check: 0:${s ? '00:01' : '12:34'} ago on ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${String(d.getDate()).padStart(2, '0')} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getFullYear()} 08:01:12 AM -03.\n`;
  }

  /* arquivos no fs */
  function rCriarArquivos(sh, n, inst) {
    const m = rMeta(sh, n), raw = sh.fs.__raw__;
    (m.arqs || []).forEach(p => {
      let d = paiDe(p); const faltam = [];
      while (d !== '/' && !raw[d]) { faltam.unshift(d); d = paiDe(d); }
      faltam.forEach(x => { raw[x] = { dir: true, modo: 0o755, dono: 'root', grupo: 'root', mtime: Date.now() }; });
      if (raw[p] && m.conf.includes(p)) { /* configuração modificada é preservada: vai o .rpmnew */ return; }
      const exec = /\/s?bin\//.test(p);
      const conteudo = REPO_CONTEUDO[p] ? REPO_CONTEUDO[p](sh) : m.conf.includes(p) ? `# ${p} — configuração padrão de ${n}\n` : '';
      raw[p] = exec ? { conteudo: '', tam: m.kb * 200, exec: true, elf: { needed: [], saida: m.saida || '' }, modo: 0o755, dono: 'root', grupo: 'root', mtime: Date.now() }
        : { conteudo, modo: 0o644, dono: 'root', grupo: 'root', mtime: Date.now() };
      if (inst) inst.orig[p] = conteudo;
    });
  }
  function rApagarArquivos(sh, n) {
    const m = rMeta(sh, n), raw = sh.fs.__raw__, inst = rInst(sh, n);
    (m.arqs || []).forEach(p => {
      if (!raw[p] || BIN[p]) return;
      /* conffile alterado sobrevive como .rpmsave */
      if (m.conf.includes(p) && inst && inst.orig[p] != null && raw[p].conteudo !== inst.orig[p]) { raw[p + '.rpmsave'] = raw[p]; console.log; }
      delete raw[p];
    });
    const base = n.split('-')[0];
    let mudou = true;
    const proprio = d => { for (let x = d; x !== '/'; x = paiDe(x)) if (x.split('/').pop().includes(base)) return true; return false; };
    while (mudou) { mudou = false; Object.keys(raw).filter(d => raw[d] && raw[d].dir && proprio(d) && !Object.keys(raw).some(q => q.startsWith(d + '/'))).forEach(d => { delete raw[d]; mudou = true; }); }
  }
  const REPO_CONTEUDO = {
    '/etc/yum.repos.d/epel.repo': () => '[epel]\nname=Extra Packages for Enterprise Linux $releasever - $basearch\n#baseurl=https://download.example/pub/epel/$releasever/Everything/$basearch/\nmetalink=https://mirrors.fedoraproject.org/metalink?repo=epel-$releasever&arch=$basearch&infra=$infra&content=$contentdir\nenabled=1\ngpgcheck=1\ncountme=1\ngpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-EPEL-$releasever\n\n[epel-debuginfo]\nname=Extra Packages for Enterprise Linux $releasever - $basearch - Debug\nmetalink=https://mirrors.fedoraproject.org/metalink?repo=epel-debug-$releasever&arch=$basearch&infra=$infra&content=$contentdir\nenabled=0\ngpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-EPEL-$releasever\ngpgcheck=1\n',
    '/etc/yum.repos.d/epel-testing.repo': () => '[epel-testing]\nname=Extra Packages for Enterprise Linux $releasever - Testing - $basearch\nmetalink=https://mirrors.fedoraproject.org/metalink?repo=testing-epel$releasever&arch=$basearch&infra=$infra&content=$contentdir\nenabled=0\ngpgcheck=1\ngpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-EPEL-$releasever\n',
    '/etc/pki/rpm-gpg/RPM-GPG-KEY-EPEL-9': () => '-----BEGIN PGP PUBLIC KEY BLOCK-----\n\nmQINBGE3mOsBEACsU+XwJWDJVkItBaugXhXIIkb9oe+7aadELuVo0kBmc3HXt/Yp\n-----END PGP PUBLIC KEY BLOCK-----\n',
    '/etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-9': () => '-----BEGIN PGP PUBLIC KEY BLOCK-----\n\nmQINBGJ5RksBEADF/Lzssm7uryV6+VHAgL36klyCVcHwvx9Bk853LBOuHVEZWsme\n-----END PGP PUBLIC KEY BLOCK-----\n'
  };

  /* resolvedor */
  function rResolver(sh, pedidos) {
    const novos = [], erros = [], visto = new Set();
    const ir = (n, pedido) => {
      if (visto.has(n)) return; visto.add(n);
      if (rInst(sh, n)) return;
      const m = rMeta(sh, n);
      if (!m || (RPKG[n] && !rVisivel(sh, n) && !rpmDe(sh).locais[n])) { erros.push(n); return; }
      m.req.forEach(d => ir(d, false));
      novos.push({ n, pedido });
    };
    pedidos.forEach(n => ir(n, true));
    return { novos, erros };
  }
  const rDependentes = (sh, n, ignorar = []) => Object.keys(rpmDe(sh).db).filter(o => o !== n && !ignorar.includes(o) && rMeta(sh, o) && rMeta(sh, o).req.includes(n));
  function rOrfaos(sh, saindo) {
    const R = rpmDe(sh), l = [];
    let mudou = true;
    while (mudou) { mudou = false; Object.keys(R.db).forEach(n => { const i = rInst(sh, n); if (i && i.auto && !saindo.includes(n) && !l.includes(n) && !rDependentes(sh, n, saindo.concat(l)).length) { l.push(n); mudou = true; } }); }
    return l.sort();
  }
  function tabelaDnf(grupos) {
    const linhas = grupos.flatMap(g => g.itens);
    const w = [Math.max(16, ...linhas.map(x => x[0].length)), 12, Math.max(22, ...linhas.map(x => x[2].length)), Math.max(13, ...linhas.map(x => x[3].length))];
    const sep = '='.repeat(w[0] + w[1] + w[2] + w[3] + 9) + '\n';
    let s = sep + ` ${'Package'.padEnd(w[0])} ${'Architecture'.padEnd(w[1])} ${'Version'.padEnd(w[2])} ${'Repository'.padEnd(w[3])} ${'Size'.padStart(5)}\n` + sep;
    grupos.forEach(g => { if (!g.itens.length) return; s += g.titulo + ':\n'; g.itens.forEach(x => { s += ` ${x[0].padEnd(w[0])} ${x[1].padEnd(w[1])} ${x[2].padEnd(w[2])} ${x[3].padEnd(w[3])} ${x[4].padStart(5)}\n`; }); });
    return { s, sep };
  }
  function* perguntarDnf(io, y) {
    if (y) return true;
    const r = (yield 'Is this ok [y/N]: ').trim();
    if (!/^y(es)?$/i.test(r)) { io.out += 'Operation aborted.\n'; return false; }
    return true;
  }
  function* importarChave(sh, io, repo, y) {
    const R = rpmDe(sh), k = chaveDoRepo(repo);
    if (R.chaves.has(k) || !(lerRepos(sh)[repo] || {}).gpg) return true;
    const c = CHAVES[k];
    if (!sh.fs.__raw__[c.arq]) { io.out += `GPG key at file://${c.arq} (0x${c.id.toUpperCase()}) is already installed\nThe GPG keys listed for the "${REPO_INFO[repo]}" repository are already installed but they are not correct for this package.\nError: GPG check FAILED\n`; return false; }
    io.out += `${REPO_INFO[repo]}`.padEnd(48).slice(0, 48) + ' 1.6 MB/s | 1.6 kB     00:00    \n';
    io.out += `Importing GPG key 0x${c.id.toUpperCase()}:\n Userid     : "${c.uid}"\n Fingerprint: ${c.fp}\n From       : ${c.arq}\n`;
    if (!(yield* perguntarDnf(io, y))) return false;
    R.chaves.add(k);
    io.out += 'Key imported successfully\n';
    return true;
  }
  function transacao(io, passos) {
    io.out += 'Running transaction check\nTransaction check succeeded.\nRunning transaction test\nTransaction test succeeded.\nRunning transaction\n  Preparing        :                                                        1/1 \n';
    const tot = passos.length;
    passos.forEach(([acao, nome], i) => { io.out += `  ${acao.padEnd(17)}: ${nome.padEnd(55)}${String(i + 1).padStart(2)}/${tot} \n`; });
    passos.forEach(([acao, nome], i) => { if (acao !== 'Cleanup') io.out += `  ${'Verifying'.padEnd(17)}: ${nome.padEnd(55)}${String(i + 1).padStart(2)}/${tot} \n`; });
    io.out += '\n';
  }
  const colunas2 = l => { let s = ''; for (let i = 0; i < l.length; i += 2) s += '  ' + l[i].padEnd(45) + (l[i + 1] || '') + '\n'; return s.replace(/ +\n/g, '\n'); };

  function dnfMain(sh, a, prog) {
    const args = a.slice(1), R = rpmDe(sh);
    let y = false, assumeNo = false;
    const pos = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === '-y' || x === '--assumeyes') y = true;
      else if (x === '--assumeno') assumeNo = true;
      else if (x === '-q' || x === '--quiet' || x === '-C' || x === '--cacheonly') {}
      else if (x === '--enablerepo' || x === '--disablerepo') i++;
      else if (/^--(enable|disable)repo=/.test(x)) {}
      else pos.push(x);
    }
    let cmd = pos.shift();
    const alias = { update: 'upgrade', erase: 'remove', 'whatprovides': 'provides', localinstall: 'install', 'dist-upgrade': 'distro-sync', in: 'install', rm: 'remove', up: 'upgrade', se: 'search', if: 'info' };
    if (alias[cmd]) cmd = alias[cmd];
    if (!cmd) return { erro: `usage: ${prog} [options] COMMAND\n\nList of Main Commands:\n\nautoremove                remove all unneeded packages that were originally installed as dependencies\ncheck-update              check for available package upgrades\nclean                     remove cached data\ninfo                      display details about a package or group of packages\ninstall                   install a package or packages on your system\nlist                      list a package or groups of packages\nmakecache                 generate the metadata cache\nprovides                  find what package provides the given value\nreinstall                 reinstall a package\nremove                    remove a package or packages from your system\nrepolist                  display the configured software repositories\nsearch                    search package details for the given string\nupgrade                   upgrade a package or packages on your system\n`, status: 1 };
    const precisaRoot = ['install', 'remove', 'upgrade', 'autoremove', 'reinstall', 'distro-sync', 'config-manager', 'downgrade'];
    if (precisaRoot.includes(cmd) && !sh._root) return { erro: RAIZ_DNF, status: 1 };
    if (cmd === 'repolist') {
      const qual = pos[0] || 'enabled', rs = Object.values(lerRepos(sh)).filter(r => qual === 'all' || (qual === 'disabled' ? !r.ativo : r.ativo)).sort((x, y2) => x.id.localeCompare(y2.id));
      const w = Math.max(29, ...rs.map(r => r.id.length + 1));
      return { saida: `${'repo id'.padEnd(w)} ${qual === 'all' ? 'repo name'.padEnd(55) + ' status' : 'repo name'}\n` + rs.map(r => `${r.id.padEnd(w)} ${qual === 'all' ? r.nome.padEnd(55) + ' ' + (r.ativo ? 'enabled' : 'disabled') : r.nome}\n`).join('') };
    }
    if (cmd === 'clean') {
      if (!pos.length) return { erro: 'usage: dnf clean [-c CONFIG_FILE] ... {metadata,packages,dbcache,expire-cache,all}\n', status: 2 };
      const n = R.meta.size * 7 + 4; R.meta.clear();
      return { saida: `${n} files removed\n` };
    }
    if (cmd === 'makecache') { const s = metadados(sh); return { saida: s + 'Metadata cache created.\n' }; }
    if (cmd === 'config-manager') {
      const en = pos.indexOf('--set-enabled'), dis = pos.indexOf('--set-disabled');
      const k = en >= 0 ? en : dis;
      if (k < 0) return { erro: 'Error: one of --set-enabled, --set-disabled, --add-repo is required\n', status: 1 };
      const repos = lerRepos(sh), erro = [];
      pos.slice(k + 1).forEach(id => {
        const r = repos[id];
        if (!r) { erro.push(id); return; }
        const f = sh.fs.__raw__[r.arq], linhas = f.conteudo.split('\n');
        let dentro = false, feito = false;
        for (let i = 0; i < linhas.length; i++) {
          if (/^\[/.test(linhas[i])) { if (dentro && !feito) { linhas.splice(i, 0, `enabled=${en >= 0 ? 1 : 0}`); feito = true; } dentro = linhas[i] === `[${id}]`; continue; }
          if (dentro && /^enabled\s*=/.test(linhas[i])) { linhas[i] = `enabled=${en >= 0 ? 1 : 0}`; feito = true; }
        }
        f.conteudo = linhas.join('\n');
      });
      return erro.length ? { erro: `Error: No matching repo to modify: ${erro.join(', ')}.\n`, status: 1 } : {};
    }
    const s0 = metadados(sh);
    if (cmd === 'search') {
      if (!pos.length) return { erro: 'Error: Command line error: argument KEYWORD: no value given\n', status: 2 };
      const t = pos.join(' ').toLowerCase(), todos = Object.keys(RPKG).filter(n => rVisivel(sh, n) || rInst(sh, n));
      const exatos = todos.filter(n => n === t), nome = todos.filter(n => n !== t && n.includes(t)), resumo = todos.filter(n => !n.includes(t) && RPKG[n].sum.toLowerCase().includes(t));
      if (!exatos.length && !nome.length && !resumo.length) return { saida: s0, erro: 'No matches found.\n', status: 1 };
      const bloco = (titulo, l) => l.length ? `${('= ' + titulo + ' ').padEnd(78, '=')}\n`.replace(/^= /, '='.repeat(Math.max(1, 38 - Math.ceil(titulo.length / 2))) + ' ').slice(0, 79) + '\n' + l.sort().map(n => `${n}.${RPKG[n].arch} : ${RPKG[n].sum}\n`).join('') : '';
      return { saida: s0 + bloco(`Name Exactly Matched: ${t}`, exatos) + bloco(`Name Matched: ${t}`, nome) + bloco(`Summary Matched: ${t}`, resumo) };
    }
    if (cmd === 'info') {
      let inst = '', disp = '';
      pos.forEach(n => {
        const m = RPKG[n] || R.locais[n]; if (!m) return;
        const bloco = (x, repo) => `Name         : ${n}\n${m.epoch ? `Epoch        : ${m.epoch}\n` : ''}Version      : ${x.v}\nRelease      : ${x.r}\nArchitecture : ${m.arch}\nSize         : ${kTxt(repo.startsWith('@') ? m.kb : m.dl)}\nSource       : ${n.replace(/-(core|libs|filesystem)$/, '')}-${x.v}-${x.r}.src.rpm\n${repo.startsWith('@') ? 'Repository   : @System\nFrom repo    : ' + repo.slice(1) : 'Repository   : ' + repo}\nSummary      : ${m.sum}\nLicense      : GPLv2+\nDescription  : ${m.sum}.\n\n`;
        const i = rInst(sh, n);
        if (i) inst += bloco(i, i.de);
        if (RPKG[n] && rVisivel(sh, n) && (!i || temAtualizacao(sh, n))) disp += bloco(candR(sh, n), RPKG[n].repo);
      });
      if (!inst && !disp) return { saida: s0, erro: 'Error: No matching Packages to list\n', status: 1 };
      return { saida: s0 + (inst ? 'Installed Packages\n' + inst : '') + (disp ? (inst ? 'Available Upgrades\n' : 'Available Packages\n') + disp : '') };
    }
    if (cmd === 'list') {
      const qual = ['installed', 'available', 'updates', 'upgrades', 'all'].includes(pos[0]) ? pos.shift() : 'all';
      const filtro = pos.length ? pos.map(x => globTudo(x)) : null;
      const ok = n => !filtro || filtro.some(r => r.test(n));
      const linha = (n, x, repo) => `${(n + '.' + (rMeta(sh, n) || {}).arch).padEnd(40)} ${evr(rMeta(sh, n), x).padEnd(26)} ${repo}\n`;
      let s = '';
      const insts = Object.keys(R.db).filter(ok).sort();
      if (qual === 'installed' || qual === 'all') s += insts.length ? 'Installed Packages\n' + insts.flatMap(n => R.db[n].map(x => linha(n, x, x.de))).join('') : '';
      if (qual === 'available' || qual === 'all') { const l = Object.keys(RPKG).filter(n => ok(n) && rVisivel(sh, n) && !rInst(sh, n)).sort(); if (l.length) s += 'Available Packages\n' + l.map(n => linha(n, candR(sh, n), RPKG[n].repo)).join(''); }
      if (qual === 'updates' || qual === 'upgrades' || qual === 'all') { const l = Object.keys(R.db).filter(n => ok(n) && temAtualizacao(sh, n)).sort(); if (l.length) s += 'Available Upgrades\n' + l.map(n => linha(n, candR(sh, n), RPKG[n].repo)).join(''); }
      if (!s) return { saida: s0, erro: 'Error: No matching Packages to list\n', status: 1 };
      return { saida: s0 + s };
    }
    if (cmd === 'provides') {
      const pad = pos[0] || '', re = globTudo(pad.startsWith('/') || pad.includes('*') ? pad : '*/' + pad);
      const hits = Object.keys(RPKG).filter(n => rVisivel(sh, n) || rInst(sh, n)).map(n => [n, RPKG[n].arqs.find(p => re.test(p))]).filter(x => x[1]);
      if (!hits.length) return { saida: s0, erro: `Error: No matches found. If searching for a file, try specifying the full path or using a wildcard prefix ("*/") at the beginning.\n`, status: 1 };
      return { saida: s0 + hits.map(([n, p]) => { const i = rInst(sh, n), x = i || candR(sh, n); return `${n}-${evr(RPKG[n], x)}.${RPKG[n].arch} : ${RPKG[n].sum}\nRepo        : ${i ? '@System' : RPKG[n].repo}\nMatched from:\nFilename    : ${p}\n\n`; }).join('') };
    }
    if (cmd === 'check-update') {
      const l = Object.keys(R.db).filter(n => temAtualizacao(sh, n)).sort();
      return { saida: s0 + (l.length ? '\n' + l.map(n => `${(n + '.' + RPKG[n].arch).padEnd(40)} ${evr(RPKG[n], candR(sh, n)).padEnd(26)} ${RPKG[n].repo}\n`).join('') : ''), status: l.length ? 100 : 0 };
    }
    if (cmd === 'download') {
      let s = s0, e = '';
      pos.forEach(n => {
        if (!rVisivel(sh, n)) { e += `No package ${n} available.\n`; return; }
        const c = candR(sh, n), nome = `${nevra(n, c)}.rpm`;
        s += `${nome.padEnd(50)} 1.1 MB/s | ${kTxt(RPKG[n].dl).replace(' ', ' ')}B     00:00    \n`;
        sh.fs[resolver(sh, nome)] = { conteudo: '', tam: RPKG[n].dl * 1024, rpmpkg: n, assinado: chaveDoRepo(RPKG[n].repo), modo: 0o644, dono: sh._root ? 'root' : 'aluno', grupo: sh._root ? 'root' : 'aluno', mtime: Date.now() };
      });
      return { saida: s, erro: e ? e + 'Error: No packages marked for download.\n' : '', status: e ? 1 : 0 };
    }
    return iniciarPrograma(sh, function* (io) {
      const w = t => { io.out += t; };
      w(s0);
      if (cmd === 'install' || cmd === 'reinstall') {
        const nomes = [], locais = {};
        for (const x of pos) {
          if (x.endsWith('.rpm')) {
            const f = sh.fs[resolver(sh, x)];
            if (!f || !f.rpmpkg) { w(`Can not load RPM file: ${x}.\nCould not open: ${x}\n`); return 1; }
            locais[f.rpmpkg] = x; nomes.push(f.rpmpkg);
          } else {
            const porArq = x.startsWith('/') ? Object.keys(RPKG).find(n => RPKG[n].arqs.includes(x)) : null;
            nomes.push(porArq || x);
          }
        }
        const ja = nomes.filter(n => rInst(sh, n) && cmd === 'install');
        ja.forEach(n => w(`Package ${nevra(n, rInst(sh, n)).replace(/-(\d)/, (m0, d) => '-' + (RPKG[n] && RPKG[n].epoch ? RPKG[n].epoch + ':' : '') + d)} is already installed.\n`));
        const res = rResolver(sh, nomes.filter(n => !ja.includes(n)));
        if (res.erros.length) {
          const pedidosRuins = res.erros.filter(n => nomes.includes(n));
          if (pedidosRuins.length) { w(pedidosRuins.map(n => `No match for argument: ${n}\n`).join('') + 'Error: Unable to find a match: ' + pedidosRuins.join(' ') + '\n'); return 1; }
          w(`Error: \n Problem: conflicting requests\n  - nothing provides ${res.erros[0]} needed by ${nomes[0]}\n(try to add '--skip-broken' to skip uninstallable packages or '--nobest' to use not only best candidate packages)\n`); return 1;
        }
        if (!res.novos.length) { w('Dependencies resolved.\nNothing to do.\nComplete!\n'); return 0; }
        const item = ({ n }) => { const m = rMeta(sh, n), x = R.locais[n] ? { v: m.v, r: m.r } : candR(sh, n); return [n, m.arch, evr(m, x), locais[n] ? '@commandline' : m.repo, kTxt(m.dl)]; };
        const t = tabelaDnf([{ titulo: 'Installing', itens: res.novos.filter(x => x.pedido).map(item) }, { titulo: 'Installing dependencies', itens: res.novos.filter(x => !x.pedido).map(item) }]);
        const dl = res.novos.reduce((s, { n }) => s + rMeta(sh, n).dl, 0), kb = res.novos.reduce((s, { n }) => s + rMeta(sh, n).kb, 0);
        w('Dependencies resolved.\n' + t.s + `\nTransaction Summary\n${t.sep}Install  ${res.novos.length} Package${res.novos.length > 1 ? 's' : ''}\n\nTotal${Object.keys(locais).length ? '' : ' download'} size: ${kTxt(dl)}\nInstalled size: ${kTxt(kb)}\n`);
        if (assumeNo) { w('Operation aborted.\n'); return 1; }
        if (!(yield* perguntarDnf(io, y))) return 1;
        const baixar = res.novos.filter(({ n }) => !locais[n]);
        if (baixar.length) {
          w('Downloading Packages:\n');
          baixar.forEach(({ n }, i) => w(`(${i + 1}/${baixar.length}): ${(nevra(n, candR(sh, n)) + '.rpm').padEnd(45)} 2.1 MB/s | ${kTxt(RPKG[n].dl).padStart(6)}B     00:00    \n`));
          w('-'.repeat(80) + `\nTotal                                            3.4 MB/s | ${kTxt(dl).padStart(6)}B     00:00     \n`);
        }
        for (const r of [...new Set(baixar.map(({ n }) => RPKG[n].repo))]) if (!(yield* importarChave(sh, io, r, y))) return 1;
        const ord = res.novos.map(x => x.n);
        transacao(io, ord.map(n => ['Installing', nevra(n, R.locais[n] ? rMeta(sh, n) : candR(sh, n))]));
        ord.forEach(n => {
          const m = rMeta(sh, n), x = R.locais[n] ? { v: m.v, r: m.r } : candR(sh, n);
          const inst = { v: x.v, r: x.r, arch: m.arch, de: locais[n] ? '@commandline' : '@' + m.repo, auto: !nomes.includes(n), orig: {} };
          R.db[n] = [inst];
          rCriarArquivos(sh, n, inst);
        });
        w('Installed:\n' + colunas2(ord.slice().sort().map(n => nevra(n, rInst(sh, n)))) + '\nComplete!\n');
        return 0;
      }
      if (cmd === 'remove' || cmd === 'autoremove') {
        let alvo = [];
        if (cmd === 'remove') {
          const nao = pos.filter(n => !rInst(sh, n));
          nao.forEach(n => w(`No match for argument: ${n}\n`));
          alvo = pos.filter(n => rInst(sh, n));
          if (!alvo.length) { w('No packages marked for removal.\nDependencies resolved.\nNothing to do.\nComplete!\n'); return nao.length ? 1 : 0; }
        }
        const dependentes = [];
        let mudou = true;
        while (mudou) { mudou = false; Object.keys(R.db).forEach(o => { if (!alvo.includes(o) && !dependentes.includes(o) && rMeta(sh, o).req.some(d => alvo.includes(d) || dependentes.includes(d))) { dependentes.push(o); mudou = true; } }); }
        const orf = rOrfaos(sh, alvo.concat(dependentes));
        const prot = alvo.concat(dependentes, orf).filter(n => RPM_PROTEGIDOS.includes(n));
        if (prot.length) { w(`Error: \n Problem: The operation would result in removing the following protected packages: ${prot.join(', ')}\n(try to add '--skip-broken' to skip uninstallable packages)\n`); return 1; }
        const tudo = alvo.concat(dependentes, orf);
        if (!tudo.length) { w('Dependencies resolved.\nNothing to do.\nComplete!\n'); return 0; }
        const item = n => { const i = rInst(sh, n); return [n, i.arch, evr(rMeta(sh, n), i), i.de, kTxt(rMeta(sh, n).kb)]; };
        const t = tabelaDnf([{ titulo: 'Removing', itens: alvo.map(item) }, { titulo: 'Removing dependent packages', itens: dependentes.map(item) }, { titulo: cmd === 'autoremove' ? 'Removing' : 'Removing unused dependencies', itens: orf.map(item) }]);
        w('Dependencies resolved.\n' + t.s + `\nTransaction Summary\n${t.sep}Remove  ${tudo.length} Package${tudo.length > 1 ? 's' : ''}\n\nFreed space: ${kTxt(tudo.reduce((s, n) => s + rMeta(sh, n).kb, 0))}\n`);
        if (!(yield* perguntarDnf(io, y))) return 1;
        transacao(io, tudo.map(n => ['Erasing', nevra(n, rInst(sh, n))]));
        const nomesFim = tudo.map(n => nevra(n, rInst(sh, n)));
        tudo.forEach(n => {
          const m = rMeta(sh, n), i = rInst(sh, n);
          const salvos = m.conf.filter(p => sh.fs.__raw__[p] && i.orig[p] != null && sh.fs.__raw__[p].conteudo !== i.orig[p]);
          rApagarArquivos(sh, n);
          salvos.forEach(p => w(`warning: ${p} saved as ${p}.rpmsave\n`));
          delete R.db[n];
        });
        w('Removed:\n' + colunas2(nomesFim.sort()) + '\nComplete!\n');
        return 0;
      }
      if (cmd === 'upgrade' || cmd === 'distro-sync') {
        let l = Object.keys(R.db).filter(n => temAtualizacao(sh, n));
        if (pos.length) l = l.filter(n => pos.includes(n));
        if (!l.length) { w('Dependencies resolved.\nNothing to do.\nComplete!\n'); return 0; }
        const novosK = l.filter(n => RPKG[n].installonly), sobe = l.filter(n => !RPKG[n].installonly);
        const item = n => [n, RPKG[n].arch, evr(RPKG[n], candR(sh, n)), RPKG[n].repo, kTxt(RPKG[n].dl)];
        const t = tabelaDnf([{ titulo: 'Installing', itens: novosK.map(item) }, { titulo: 'Upgrading', itens: sobe.map(item) }]);
        w('Dependencies resolved.\n' + t.s + `\nTransaction Summary\n${t.sep}${novosK.length ? `Install  ${novosK.length} Package${novosK.length > 1 ? 's' : ''}\n` : ''}${sobe.length ? `Upgrade  ${sobe.length} Package${sobe.length > 1 ? 's' : ''}\n` : ''}\nTotal download size: ${kTxt(l.reduce((s, n) => s + RPKG[n].dl, 0))}\n`);
        if (!(yield* perguntarDnf(io, y))) return 1;
        w('Downloading Packages:\n');
        l.forEach((n, i) => w(`(${i + 1}/${l.length}): ${(nevra(n, candR(sh, n)) + '.rpm').padEnd(45)} 4.2 MB/s | ${kTxt(RPKG[n].dl).padStart(6)}B     00:00    \n`));
        const passos = [];
        novosK.forEach(n => passos.push(['Installing', nevra(n, candR(sh, n))]));
        sobe.forEach(n => passos.push(['Upgrading', nevra(n, candR(sh, n))]));
        sobe.forEach(n => passos.push(['Cleanup', nevra(n, rInst(sh, n))]));
        transacao(io, passos);
        sobe.forEach(n => { const i = rInst(sh, n), c = candR(sh, n); i.v = c.v; i.r = c.r; i.de = '@' + RPKG[n].repo; });
        novosK.forEach(n => { const c = candR(sh, n); R.db[n].push({ v: c.v, r: c.r, arch: RPKG[n].arch, de: '@' + RPKG[n].repo, auto: false, orig: {} }); const p = `/lib/modules/${c.v}-${c.r}.${RPKG[n].arch}/vmlinuz`; sh.fs.__raw__[paiDe(p)] = { dir: true, modo: 0o755, dono: 'root', grupo: 'root' }; sh.fs.__raw__[p] = { conteudo: '', tam: 13000000, modo: 0o755, dono: 'root', grupo: 'root' }; });
        if (sobe.length) w('Upgraded:\n' + colunas2(sobe.map(n => nevra(n, rInst(sh, n)))));
        if (novosK.length) w('Installed:\n' + colunas2(novosK.map(n => nevra(n, candR(sh, n)))));
        w('\nComplete!\n');
        return 0;
      }
      w(`No such command: ${cmd}. Please use /usr/bin/${prog} --help\nIt could be a ${prog} plugin command, try: "${prog} install 'dnf-command(${cmd})'"\n`);
      return 1;
    });
  }
  CMD.dnf = (sh, a) => dnfMain(sh, a, 'dnf');
  CMD.yum = (sh, a) => dnfMain(sh, a, 'yum');
  CMD.yumdownloader = (sh, a) => dnfMain(sh, ['dnf', 'download', ...a.slice(1)], 'dnf');

  /* ----------------- rpm ----------------- */
  const dataRpm = () => { const d = new Date(Date.now() - 170 * 86400000); return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${String(d.getDate()).padStart(2, '0')} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getFullYear()} 10:12:33 AM -03`; };
  function rpmInfo(sh, n, x, m, assinado) {
    return `Name        : ${n}\n${m.epoch ? `Epoch       : ${m.epoch}\n` : ''}Version     : ${x.v}\nRelease     : ${x.r}\nArchitecture: ${m.arch}\nInstall Date: ${x.de ? dataRpm() : '(not installed)'}\nGroup       : Unspecified\nSize        : ${m.kb * 1024}\nLicense     : GPLv2+\nSignature   : ${assinado ? `RSA/SHA256, Tue 30 Apr 2024 06:21:14 PM -03, Key ID ${assinado === 'epel' ? '8a3872bf3228467c' : '702d426d350d275d'}` : '(none)'}\nSource RPM  : ${n}-${x.v}-${x.r}.src.rpm\nBuild Date  : Tue 30 Apr 2024 05:58:02 PM -03\nBuild Host  : ${assinado === 'epel' ? 'buildvm-x86-12.iad2.fedoraproject.org' : assinado ? 'pb-04a1b6c3-5e1a-4f7e-9d2b-1f0c2e8a7d6b-b-x86-64' : 'build01.exemplo.com.br'}\nPackager    : ${assinado === 'epel' ? 'Fedora Project' : assinado ? 'Rocky Linux Build System (Peridot) <releng@rockylinux.org>' : 'Equipe de TI <ti@exemplo.com.br>'}\nVendor      : ${assinado === 'epel' ? 'Fedora Project' : assinado ? 'Rocky Enterprise Software Foundation' : '(none)'}\nSummary     : ${m.sum}\nDescription :\n${m.sum}.\n`;
  }
  CMD.rpm = (sh, a) => {
    const R = rpmDe(sh), args = a.slice(1);
    const fl = args.filter(x => /^-[a-zA-Z]+$/.test(x)).join('').replace(/-/g, '');
    const longas = args.filter(x => x.startsWith('--'));
    const alvos = args.filter(x => !x.startsWith('-'));
    const tem = c => fl.includes(c);
    const nodeps = longas.includes('--nodeps'), teste = longas.includes('--test'), force = longas.includes('--force');
    if (longas.includes('--import')) {
      if (!sh._root) return { erro: `error: ${alvos[0]}: key 1 import failed.\n`, status: 1 };
      const k = Object.keys(CHAVES).find(c => resolver(sh, alvos[0] || '') === CHAVES[c].arq);
      if (!sh.fs[resolver(sh, alvos[0] || '')]) return { erro: `error: ${alvos[0]}: import read failed(2).\n`, status: 1 };
      if (k) R.chaves.add(k);
      return {};
    }
    if (tem('K') || longas.includes('--checksig')) {
      let s = '', st = 0;
      alvos.forEach(x => { const f = sh.fs[resolver(sh, x)]; if (!f || !f.rpmpkg) { s += `error: ${x}: open failed: No such file or directory\n`; st = 1; return; } if (!f.assinado) s += `${x}: digests OK\n`; else if (R.chaves.has(f.assinado)) s += `${x}: digests signatures OK\n`; else { s += `${x}: digests SIGNATURES NOT OK\n`; st = 1; } });
      return { saida: s, status: st };
    }
    if (tem('V') || longas.includes('--verify')) {
      let s = '', st = 0;
      const lista = tem('a') ? Object.keys(R.db) : alvos;
      lista.forEach(n => {
        const i = rInst(sh, n); if (!i) { s += `package ${n} is not installed\n`; st = 1; return; }
        const m = rMeta(sh, n);
        m.arqs.forEach(p => {
          const f = sh.fs.__raw__[p], tipo = m.conf.includes(p) ? 'c' : ' ';
          if (!f) { s += `missing   ${tipo} ${p}\n`; st = 1; return; }
          if (i.orig[p] != null && f.conteudo !== i.orig[p]) { s += `S.5....T.  ${tipo} ${p}\n`; st = 1; }
        });
      });
      return { saida: s, status: st };
    }
    if (tem('q') || longas.includes('--query')) {
      const pkgArq = tem('p');
      const qual = tem('i') ? 'i' : tem('l') ? 'l' : tem('c') ? 'c' : tem('d') ? 'd' : tem('R') || longas.includes('--requires') ? 'R' : 'n';
      if (tem('f') || longas.includes('--file')) {
        let s = '', e = '';
        alvos.forEach(p => {
          const abs = resolver(sh, p);
          if (!sh.fs[abs] && !sh.fs.__raw__[abs]) { e += `error: file ${abs}: No such file or directory\n`; return; }
          const n = Object.keys(R.db).find(o => rMeta(sh, o).arqs.includes(abs));
          if (!n) s += `file ${abs} is not owned by any package\n`; else s += nevra(n, rInst(sh, n)) + '\n';
        });
        return { saida: s, erro: e, status: e || s.includes('not owned') ? 1 : 0 };
      }
      if (tem('a')) {
        let ns = Object.keys(R.db).sort();
        const out = [];
        ns.forEach(n => R.db[n].forEach(x => out.push(nevra(n, x))));
        [...R.chaves].sort().forEach(k => out.push(`gpg-pubkey-${CHAVES[k].id}-${CHAVES[k].data}`));
        let l = out;
        if (alvos.length) { const r = alvos.map(x => globTudo(x)); l = out.filter(x => r.some(y => y.test(x) || y.test(x.replace(/-[^-]+-[^-]+$/, '')))); }
        return { saida: l.map(x => x + '\n').join('') };
      }
      if (!alvos.length) return { erro: 'rpm: no arguments given for query\n', status: 1 };
      let s = '', e = '';
      for (const x of alvos) {
        let n, insts, m, assin = null;
        if (pkgArq) {
          const f = sh.fs[resolver(sh, x)];
          if (!f) { e += `error: open of ${x} failed: No such file or directory\n`; continue; }
          if (!f.rpmpkg) { e += `error: ${x}: not an rpm package (or package manifest)\n`; continue; }
          n = f.rpmpkg; m = rMeta(sh, n); insts = [R.locais[n] ? { v: m.v, r: m.r, arch: m.arch } : candR(sh, n)]; assin = f.assinado || null;
          if (assin && !R.chaves.has(assin)) e += `warning: ${x}: Header V4 RSA/SHA256 Signature, key ID ${CHAVES[assin].id}: NOKEY\n`;
        } else {
          n = x; insts = R.db[n]; m = rMeta(sh, n);
          if (!insts) { s += `package ${x} is not installed\n`; e += ''; continue; }
          assin = m && R.locais[n] ? null : chaveDoRepo(m.repo);
        }
        insts.forEach(i => {
          if (qual === 'n') s += nevra(n, i) + '\n';
          else if (qual === 'i') s += rpmInfo(sh, n, i, m, assin);
          else if (qual === 'l') s += m.arqs.join('\n') + '\n';
          else if (qual === 'c') s += m.conf.length ? m.conf.join('\n') + '\n' : '';
          else if (qual === 'd') { const d = m.arqs.filter(p => /\/(man|doc)\//.test(p)); s += d.length ? d.join('\n') + '\n' : '(contains no files)\n'; }
          else if (qual === 'R') s += m.req.concat(['rpmlib(CompressedFileNames) <= 3.0.4-1', 'rpmlib(PayloadFilesHavePrefix) <= 4.0-1']).join('\n') + '\n';
        });
      }
      return { saida: s, erro: e, status: s.includes('is not installed') || e.includes('error') ? 1 : 0 };
    }
    if (tem('e') || longas.includes('--erase')) {
      if (!sh._root) return { erro: 'error: can\'t create transaction lock on /var/lib/rpm/.rpm.lock (Permission denied)\n', status: 1 };
      let e = '';
      const ns = alvos.map(x => x.replace(/-\d.*$/, m0 => R.db[x] ? m0 : ''));
      const nao = ns.filter(n => !R.db[n]);
      nao.forEach(n => { e += `error: package ${n} is not installed\n`; });
      if (nao.length) return { erro: e, status: 1 };
      if (!nodeps) {
        const prob = ns.flatMap(n => rDependentes(sh, n, ns).map(o => `\t${n} is needed by (installed) ${nevra(o, rInst(sh, o))}\n`));
        if (prob.length) return { erro: 'error: Failed dependencies:\n' + prob.join(''), status: 1 };
      }
      if (teste) return {};
      let s = '';
      ns.forEach(n => { const m = rMeta(sh, n), i = rInst(sh, n); m.conf.filter(p => sh.fs.__raw__[p] && i.orig[p] != null && sh.fs.__raw__[p].conteudo !== i.orig[p]).forEach(p => { s += `warning: ${p} saved as ${p}.rpmsave\n`; }); rApagarArquivos(sh, n); delete R.db[n]; });
      return { erro: s };
    }
    if (tem('i') || tem('U') || tem('F') || longas.includes('--install') || longas.includes('--upgrade') || longas.includes('--freshen')) {
      if (!sh._root) return { erro: 'error: can\'t create transaction lock on /var/lib/rpm/.rpm.lock (Permission denied)\n', status: 1 };
      const modo = tem('F') ? 'F' : tem('U') ? 'U' : 'i', verb = tem('v'), hash = tem('h');
      let s = '', e = '';
      const pacotes = [];
      for (const x of alvos) {
        const f = sh.fs[resolver(sh, x)];
        if (!f) { e += `error: open of ${x} failed: No such file or directory\n`; continue; }
        if (!f.rpmpkg) { e += `error: ${x}: not an rpm package (or package manifest)\n`; continue; }
        if (f.assinado && !R.chaves.has(f.assinado)) e += `warning: ${x}: Header V4 RSA/SHA256 Signature, key ID ${CHAVES[f.assinado].id}: NOKEY\n`;
        pacotes.push({ x, n: f.rpmpkg, f });
      }
      if (e.includes('error:')) return { erro: e, status: 1 };
      const versaoDe = ({ n }) => { const m = rMeta(sh, n); return R.locais[n] ? { v: m.v, r: m.r, arch: m.arch } : candR(sh, n); };
      const lista = pacotes.filter(p => modo !== 'F' || rInst(sh, p.n));
      for (const p of lista) {
        const i = rInst(sh, p.n), v = versaoDe(p);
        if (i && i.v === v.v && i.r === v.r && !force) { e += `\tpackage ${nevra(p.n, v)} is already installed\n`; }
        else if (i && modo === 'i' && !RPKG[p.n].installonly && !force) { e += `\tfile conflicts: package ${nevra(p.n, v)} conflicts with ${nevra(p.n, i)} (use rpm -U to upgrade)\n`; }
      }
      if (e.includes('already installed') || e.includes('conflicts')) return { erro: e, status: 1 };
      if (!nodeps) {
        const falta = lista.flatMap(p => rMeta(sh, p.n).req.filter(d => !rInst(sh, d) && !lista.some(q => q.n === d)).map(d => `\t${d} is needed by ${nevra(p.n, versaoDe(p))}\n`));
        if (falta.length) return { erro: e + 'error: Failed dependencies:\n' + falta.join(''), status: 1 };
      }
      const barra = '#'.repeat(33);
      if (verb || hash) s += `Verifying...                          ${hash ? barra + ' [100%]' : ''}\nPreparing...                          ${hash ? barra + ' [100%]' : ''}\n`;
      if (teste) return { saida: s, erro: e };
      if (verb || hash) s += 'Updating / installing...\n';
      lista.forEach((p, k) => {
        const v = versaoDe(p), velho = rInst(sh, p.n);
        if (verb || hash) s += `   ${k + 1}:${nevra(p.n, v).replace(/\.[^.]+$/, '').padEnd(34)}${hash ? barra + ' [100%]' : ''}\n`;
        const inst = { v: v.v, r: v.r, arch: v.arch, de: '@System', auto: false, orig: {} };
        if (velho && modo !== 'i') { R.db[p.n] = [inst]; } else R.db[p.n] = (R.db[p.n] || []).concat([inst]);
        rCriarArquivos(sh, p.n, inst);
      });
      if ((verb || hash) && lista.some(p => rInst(sh, p.n) && R.db[p.n].length === 1 && modo === 'U')) {}
      return { saida: s, erro: e };
    }
    return { erro: "rpm: no operation specified (use --help for a list of options)\n" , status: 1 };
  };
  CMD.rpm2cpio = (sh, a) => {
    const x = a[1];
    if (!x) return { erro: 'rpm2cpio: usage: rpm2cpio [file.rpm]\n', status: 1 };
    const f = sh.fs[resolver(sh, x)];
    if (!f) return { erro: `rpm2cpio: ${x}: No such file or directory\n`, status: 1 };
    if (!f.rpmpkg) return { erro: 'argument is not an RPM package\n', status: 1 };
    const m = rMeta(sh, f.rpmpkg), dirs = new Set(), membros = [];
    m.arqs.forEach(p => { let d = paiDe(p); const l = []; while (d !== '/') { l.unshift(d); d = paiDe(d); } l.forEach(z => dirs.add(z)); });
    /* como no payload real, os diretórios do sistema não vêm no arquivo: sem -d o cpio falha */
    m.arqs.forEach(p => membros.push({ n: '.' + p, c: /\/s?bin\//.test(p) ? `#!/bin/sh\necho "${(m.saida || '').split('\n')[0].replace(/"/g, '\\"')}"\n` : m.conf.includes(p) ? `# ${p} — configuração padrão de ${f.rpmpkg}\n` : `(${p})\n`, x: /\/s?bin\//.test(p) ? 1 : 0 }));
    return { saida: empacotar('cpio', JSON.stringify(membros)) };
  };

  /* ----------------- zypper (mesmos repositórios, sintaxe do openSUSE) ----------------- */
  CMD.zypper = (sh, a) => {
    const args = a.slice(1).filter(x => x !== '--non-interactive' && x !== '-n');
    const nonInt = a.includes('--non-interactive') || a.includes('-n');
    const cmd = args.shift(), R = rpmDe(sh);
    const ab = { install: 'in', remove: 'rm', update: 'up', search: 'se', info: 'if', repos: 'lr', refresh: 'ref', addrepo: 'ar', removerepo: 'rr', 'list-updates': 'lu' };
    const c = ab[cmd] || cmd;
    const pos = args.filter(x => !x.startsWith('-'));
    const y = nonInt || args.includes('-y');
    if (!c) return { saida: '  Usage:\n\tzypper [--global-options] <command> [--command-options] [arguments]\n\tzypper <subcommand> [--command-options] [arguments]\n' };
    if (['in', 'rm', 'up', 'ref', 'ar', 'rr'].includes(c) && !sh._root) return { erro: 'Root privileges are required to run this command.\n', status: 5 };
    const cab = 'Loading repository data...\nReading installed packages...\n';
    if (c === 'lr') {
      const rs = Object.values(lerRepos(sh)).sort((x, z) => x.id.localeCompare(z.id));
      const w = Math.max(10, ...rs.map(r => r.id.length)), wn = Math.max(4, ...rs.map(r => r.nome.length));
      return { saida: `#  | ${'Alias'.padEnd(w)} | ${'Name'.padEnd(wn)} | Enabled | GPG Check | Refresh\n---+-${'-'.repeat(w)}-+-${'-'.repeat(wn)}-+---------+-----------+--------\n` + rs.map((r, i) => `${String(i + 1).padStart(2)} | ${r.id.padEnd(w)} | ${r.nome.padEnd(wn)} | ${(r.ativo ? 'Yes' : 'No').padEnd(7)} | ${r.gpg ? '(r ) Yes ' : '----     '} | No\n`).join('') };
    }
    if (c === 'ref') return { saida: Object.values(lerRepos(sh)).filter(r => r.ativo).map(r => `Repository '${r.nome}' is up to date.\n`).join('') + 'All repositories have been refreshed.\n' };
    if (c === 'se') {
      const t = (pos[0] || '').toLowerCase();
      const l = Object.keys(RPKG).filter(n => (rVisivel(sh, n) || rInst(sh, n)) && (n.includes(t) || RPKG[n].sum.toLowerCase().includes(t))).sort();
      if (!l.length) return { saida: cab + 'No matching items found.\n', status: 104 };
      const w = Math.max(4, ...l.map(n => n.length)), ws = Math.max(7, ...l.map(n => RPKG[n].sum.length));
      return { saida: cab + `\nS | ${'Name'.padEnd(w)} | ${'Summary'.padEnd(ws)} | Type\n--+-${'-'.repeat(w)}-+-${'-'.repeat(ws)}-+--------\n` + l.map(n => `${rInst(sh, n) ? 'i' : ' '} | ${n.padEnd(w)} | ${RPKG[n].sum.padEnd(ws)} | package\n`).join('') };
    }
    if (c === 'if') {
      return { saida: cab + pos.map(n => { const m = RPKG[n]; if (!m) return `package '${n}' not found.\n`; const i = rInst(sh, n), x = i || candR(sh, n); return `\n\nInformation for package ${n}:\n${'-'.repeat(24 + n.length)}\nRepository     : ${m.repo}\nName           : ${n}\nVersion        : ${evr(m, x)}\nArch           : ${m.arch}\nVendor         : Rocky Enterprise Software Foundation\nInstalled Size : ${kTxt(m.kb)}iB\nInstalled      : ${i ? 'Yes' : 'No'}\nStatus         : ${i ? (temAtualizacao(sh, n) ? 'out-of-date (version ' + evr(m, i) + ' installed)' : 'up-to-date') : 'not installed'}\nSummary        : ${m.sum}\nDescription    : \n    ${m.sum}.\n`; }).join('') };
    }
    if (c === 'lu') { const l = Object.keys(R.db).filter(n => temAtualizacao(sh, n)).sort(); return { saida: cab + (l.length ? `S | Repository | Name ${''.padEnd(10)}| Current Version | Available Version | Arch\n` + l.map(n => `v | ${RPKG[n].repo.padEnd(10)} | ${n.padEnd(14)} | ${evr(RPKG[n], rInst(sh, n))} | ${evr(RPKG[n], candR(sh, n))} | ${RPKG[n].arch}\n`).join('') : 'No updates found.\n') }; }
    if (c === 'ar') {
      const [url, alias] = pos;
      if (!url || !alias) return { erro: 'Too few arguments.\nAt least one URI and one alias are required.\n', status: 4 };
      ['/etc/zypp', '/etc/zypp/repos.d'].forEach(d => { if (!sh.fs.__raw__[d]) sh.fs.__raw__[d] = { dir: true, modo: 0o755, dono: 'root', grupo: 'root' }; });
      sh.fs.__raw__[`/etc/zypp/repos.d/${alias}.repo`] = { conteudo: `[${alias}]\nname=${alias}\nenabled=1\nautorefresh=0\nbaseurl=${url}\ntype=rpm-md\ngpgcheck=1\n`, modo: 0o644, dono: 'root', grupo: 'root', mtime: Date.now() };
      return { saida: `Adding repository '${alias}' ..................................[done]\nRepository '${alias}' successfully added\n\nURI         : ${url}\nEnabled     : Yes\nGPG Check   : Yes\nAutorefresh : No\nPriority    : 99 (default priority)\n\nRepository priorities are without effect. All enabled repositories share the same priority.\n` };
    }
    if (c === 'rr') {
      const r = lerRepos(sh)[pos[0]];
      if (!r) return { erro: `Repository '${pos[0]}' not found by alias, number or URI.\n`, status: 3 };
      delete sh.fs.__raw__[r.arq];
      return { saida: `Removing repository '${r.nome}' ..................................[done]\nRepository '${r.nome}' has been removed.\n` };
    }
    return iniciarPrograma(sh, function* (io) {
      const w = t => { io.out += t; };
      w(cab);
      if (c === 'in') {
        const naoAch = pos.filter(n => !rMeta(sh, n) || (RPKG[n] && !rVisivel(sh, n)));
        if (naoAch.length) { w(naoAch.map(n => `'${n}' not found in package names. Trying capabilities.\nNo provider of '${n}' found.\n`).join('')); return 104; }
        const ja = pos.filter(n => rInst(sh, n));
        ja.forEach(n => w(`'${n}' is already installed.\nNo update candidate for '${nevra(n, rInst(sh, n))}'. The highest available version is already installed.\n`));
        const res = rResolver(sh, pos.filter(n => !ja.includes(n)));
        w('Resolving package dependencies...\n\n');
        if (!res.novos.length) { w('Nothing to do.\n'); return 0; }
        w(`The following ${res.novos.length > 1 ? res.novos.length + ' NEW packages are' : 'NEW package is'} going to be installed:\n  ${res.novos.map(x => x.n).sort().join(' ')}\n\n${res.novos.length} new package${res.novos.length > 1 ? 's' : ''} to install.\nOverall download size: ${kTxt(res.novos.reduce((s, { n }) => s + RPKG[n].dl, 0))}iB. Already cached: 0 B. After the operation, additional ${kTxt(res.novos.reduce((s, { n }) => s + RPKG[n].kb, 0))}iB will be used.\n`);
        if (!y) { const r = (yield 'Continue? [y/n/v/...? shows all options] (y): ').trim(); if (r && !/^y/i.test(r)) return 1; }
        res.novos.forEach(({ n }, i) => w(`Retrieving: ${nevra(n, candR(sh, n))} (${REPO_INFO[RPKG[n].repo] || RPKG[n].repo})${''.padEnd(4)}(${i + 1}/${res.novos.length}), ${kTxt(RPKG[n].dl)}iB    \nRetrieving: ${nevra(n, candR(sh, n))}.rpm ...........................[done]\n`));
        w('\nChecking for file conflicts: .............................................[done]\n');
        res.novos.forEach(({ n, pedido }, i) => { const c2 = candR(sh, n), inst = { v: c2.v, r: c2.r, arch: RPKG[n].arch, de: '@' + RPKG[n].repo, auto: !pedido, orig: {} }; R.db[n] = [inst]; rCriarArquivos(sh, n, inst); w(`(${i + 1}/${res.novos.length}) Installing: ${nevra(n, c2)} ...................................[done]\n`); });
        return 0;
      }
      if (c === 'rm') {
        const alvo = pos.filter(n => rInst(sh, n));
        pos.filter(n => !rInst(sh, n)).forEach(n => w(`'${n}' not found in package names. Trying capabilities.\nNo provider of '${n}' found.\n`));
        if (!alvo.length) return 104;
        const dep = Object.keys(R.db).filter(o => !alvo.includes(o) && rMeta(sh, o).req.some(d => alvo.includes(d)));
        const tudo = alvo.concat(dep);
        w(`Resolving package dependencies...\n\nThe following ${tudo.length > 1 ? tudo.length + ' packages are' : 'package is'} going to be REMOVED:\n  ${tudo.sort().join(' ')}\n\n${tudo.length} package${tudo.length > 1 ? 's' : ''} to remove.\nAfter the operation, ${kTxt(tudo.reduce((s, n) => s + rMeta(sh, n).kb, 0))}iB will be freed.\n`);
        if (!y) { const r = (yield 'Continue? [y/n/v/...? shows all options] (y): ').trim(); if (r && !/^y/i.test(r)) return 1; }
        tudo.forEach((n, i) => { w(`(${i + 1}/${tudo.length}) Removing ${nevra(n, rInst(sh, n))} ...................................[done]\n`); rApagarArquivos(sh, n); delete R.db[n]; });
        return 0;
      }
      if (c === 'up') {
        const l = Object.keys(R.db).filter(n => temAtualizacao(sh, n) && (!pos.length || pos.includes(n)));
        if (!l.length) { w('Nothing to do.\n'); return 0; }
        w(`\nThe following ${l.length} package${l.length > 1 ? 's are' : ' is'} going to be upgraded:\n  ${l.sort().join(' ')}\n\n${l.length} package${l.length > 1 ? 's' : ''} to upgrade.\n`);
        if (!y) { const r = (yield 'Continue? [y/n/v/...? shows all options] (y): ').trim(); if (r && !/^y/i.test(r)) return 1; }
        l.forEach((n, i) => { const c2 = candR(sh, n); if (RPKG[n].installonly) R.db[n].push({ v: c2.v, r: c2.r, arch: RPKG[n].arch, de: '@' + RPKG[n].repo, auto: false, orig: {} }); else { const ii = rInst(sh, n); ii.v = c2.v; ii.r = c2.r; } w(`(${i + 1}/${l.length}) Installing: ${nevra(n, c2)} ...................................[done]\n`); });
        return 0;
      }
      w(`Unknown command '${cmd}'\n`);
      return 1;
    });
  };

  /* Cenário: Rocky Linux 9.4 com baseos/appstream/extras ativos, crb
     desligado, EPEL não instalado, 4 atualizações (uma de kernel, que é
     "installonly") e um .rpm interno que depende do jq. */
  function ambiente1025(sh) {
    sh.rpm = null; rpmDe(sh);
    const F = (p, e, m) => { sh.fs.__raw__[p] = { modo: m ?? (e.dir ? 0o755 : 0o644), dono: 'root', grupo: 'root', mtime: Date.now() - 30 * 86400000, ...e }; };
    const D = p => { if (!sh.fs.__raw__[p]) F(p, { dir: true }); };
    ['/etc', '/etc/yum.repos.d', '/etc/pki', '/etc/pki/rpm-gpg', '/etc/dnf', '/var', '/var/lib', '/var/lib/rpm', '/var/cache', '/var/cache/dnf', '/home/aluno/downloads', '/usr', '/usr/lib64', '/lib', '/lib/modules'].forEach(D);
    sh.fs.__raw__['/home/aluno/downloads'].dono = 'aluno'; sh.fs.__raw__['/home/aluno/downloads'].grupo = 'aluno';
    Object.keys(sh.rpm.db).forEach(n => rCriarArquivos(sh, n, sh.rpm.db[n][0]));
    const repo = (id, nome, ativo, extra = '') => `[${id}]\nname=${nome}\nmirrorlist=https://mirrors.rockylinux.org/mirrorlist?arch=$basearch&repo=${id.replace('appstream', 'AppStream').replace('baseos', 'BaseOS').replace('crb', 'CRB')}-$releasever$rltype\n#baseurl=http://dl.rockylinux.org/$contentdir/$releasever/${id === 'baseos' ? 'BaseOS' : id === 'appstream' ? 'AppStream' : id === 'crb' ? 'CRB' : id}/$basearch/os/\ngpgcheck=1\nenabled=${ativo ? 1 : 0}\ncountme=1\nmetadata_expire=6h\ngpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-Rocky-9\n${extra}`;
    F('/etc/yum.repos.d/rocky.repo', { conteudo: `# rocky.repo\n#\n# The mirrorlist system uses the connecting IP address of the client and the\n# update status of each mirror to pick current mirrors that are geographically\n# close to the client.\n\n${repo('baseos', 'Rocky Linux $releasever - BaseOS', true)}\n${repo('appstream', 'Rocky Linux $releasever - AppStream', true)}\n${repo('crb', 'Rocky Linux $releasever - CRB', false)}` });
    F('/etc/yum.repos.d/rocky-extras.repo', { conteudo: repo('extras', 'Rocky Linux $releasever - Extras', true) });
    F('/etc/dnf/dnf.conf', { conteudo: '[main]\ngpgcheck=1\ninstallonly_limit=3\nclean_requirements_on_remove=True\nbest=True\nskip_if_unavailable=False\n' });
    F('/etc/redhat-release', { conteudo: 'Rocky Linux release 9.4 (Blue Onyx)\n' });
    F('/etc/os-release', { conteudo: 'NAME="Rocky Linux"\nVERSION="9.4 (Blue Onyx)"\nID="rocky"\nID_LIKE="rhel centos fedora"\nVERSION_ID="9.4"\nPLATFORM_ID="platform:el9"\nPRETTY_NAME="Rocky Linux 9.4 (Blue Onyx)"\n' });
    sh.rpm.meta = new Set(['baseos', 'appstream', 'extras']);
    sh.rpm.locais.ferramenta = { v: '1.4.2', r: '1.el9', arch: 'x86_64', repo: '@commandline', sum: 'Ferramenta interna de relatórios em JSON', req: ['jq', 'glibc'], arqs: ['/usr/bin/ferramenta', '/etc/ferramenta.conf', '/usr/share/doc/ferramenta/LEIA-ME'], conf: ['/etc/ferramenta.conf'], kb: 52, dl: 19, saida: 'ferramenta 1.4.2: 3 relatórios processados (via jq)\n', epoch: 0 };
    sh.fs.__raw__['/home/aluno/downloads/ferramenta-1.4.2-1.el9.x86_64.rpm'] = { conteudo: '', tam: 19456, rpmpkg: 'ferramenta', assinado: null, modo: 0o644, dono: 'aluno', grupo: 'aluno', mtime: Date.now() - 86400000 };
  }

  /* ======================= 102.6: Linux como convidado de VM ==============
     sh.vm = { virt, produto, vendor, uuid, orig: { machineId, chaves } }.
     O machine-id mora em /etc/machine-id (e /var/lib/dbus/machine-id → link);
     as chaves de host em /etc/ssh/ssh_host_*_key(.pub). A impressão digital
     é derivada do conteúdo, então trocar a chave troca o fingerprint. */
  const hexAleatorio = n => { let s = ''; for (let i = 0; i < n; i++) s += '0123456789abcdef'[Math.floor(Math.random() * 16)]; return s; };
  const uuidAleatorio = () => { const h = hexAleatorio(32); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${'89ab'[Math.floor(Math.random() * 4)]}${h.slice(17, 20)}-${h.slice(20)}`; };
  function digest43(txt) {
    const b64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let h = 0x811c9dc5, s = '';
    for (let i = 0; i < txt.length; i++) h = Math.imul(h ^ txt.charCodeAt(i), 16777619) >>> 0;
    for (let k = 0; k < 43; k++) { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; s += b64[h & 63]; }
    return s;
  }
  const TIPOS_CHAVE = [['rsa', 'RSA', 3072], ['ecdsa', 'ECDSA', 256], ['ed25519', 'ED25519', 256]];
  function gravarChaveHost(sh, tipo, host) {
    const raw = sh.fs.__raw__, sem = hexAleatorio(40);
    const pub = `${{ rsa: 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQ', ecdsa: 'ecdsa-sha2-nistp256 AAAAE2VjZHNhLXNoYTItbmlzdHAyNTYAAAAI', ed25519: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI' }[tipo]}${btoa(sem).replace(/=/g, '')} root@${host}\n`;
    raw[`/etc/ssh/ssh_host_${tipo}_key`] = { conteudo: `-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQ${btoa(sem + tipo)}\n-----END OPENSSH PRIVATE KEY-----\n`, modo: 0o600, dono: 'root', grupo: 'root', mtime: Date.now() };
    raw[`/etc/ssh/ssh_host_${tipo}_key.pub`] = { conteudo: pub, modo: 0o644, dono: 'root', grupo: 'root', mtime: Date.now() };
  }
  const nomeHost = sh => ((sh.fs.__raw__['/etc/hostname'] || {}).conteudo || 'localhost\n').trim();
  const fingerprint = conteudo => 'SHA256:' + digest43(conteudo.split(' ')[1] || conteudo);

  CMD['systemd-detect-virt'] = (sh, a) => {
    const vm = sh.vm, q = a.includes('-q') || a.includes('--quiet');
    const soCont = a.includes('-c') || a.includes('--container'), soVm = a.includes('-v') || a.includes('--vm');
    if (a.includes('--list')) return { saida: 'none\nkvm\namazon\nqemu\nbochs\nxen\numl\nvmware\noracle\nmicrosoft\nzvm\nparallels\nbhyve\nqnx\nacrn\npowervm\napple\nsre\ngoogle\nvm-other\nsystemd-nspawn\nlxc-libvirt\nlxc\nopenvz\ndocker\npodman\nrkt\nwsl\nproot\npouch\ncontainer-other\n' };
    const v = !vm ? 'wsl' : soCont ? 'none' : vm.virt;
    const nada = v === 'none' || (soVm && !vm);
    return { saida: q ? '' : (soVm && !vm ? 'none' : v) + '\n', status: nada ? 1 : 0 };
  };
  CMD.hostname = (sh, a) => {
    if (a[1] && !a[1].startsWith('-')) { if (!sh._root) return { erro: 'hostname: you must be root to change the host name\n', status: 1 }; sh._nomeTemp = a[1]; return {}; }
    const n = sh._nomeTemp || nomeHost(sh);
    if (a.includes('-f') || a.includes('--fqdn')) return { saida: n + '\n' };
    if (a.includes('-I')) return { saida: '192.168.122.47 \n' };
    return { saida: n + '\n' };
  };
  CMD.hostnamectl = (sh, a) => {
    const sub = a[1] || 'status';
    if (sub === 'set-hostname') {
      if (!a[2]) return { erro: 'Too few arguments.\n', status: 1 };
      if (!sh._root) return { erro: 'Could not set static hostname: Access denied\n', status: 1 };
      sh.fs.__raw__['/etc/hostname'] = { conteudo: a[2] + '\n', modo: 0o644, dono: 'root', grupo: 'root', mtime: Date.now() };
      sh._nomeTemp = null;
      return {};
    }
    if (sub === 'hostname') return { saida: nomeHost(sh) + '\n' };
    if (sub !== 'status') return { erro: `Unknown command verb ${sub}.\n`, status: 1 };
    const mid = ((sh.fs.__raw__['/etc/machine-id'] || {}).conteudo || '').trim();
    const vm = sh.vm || { virt: 'wsl', vendor: 'Microsoft Corporation', produto: 'Virtual Machine' };
    return { saida: ` Static hostname: ${nomeHost(sh)}\n       Icon name: computer-vm\n         Chassis: vm 🖴\n      Machine ID: ${mid || '(none)'}\n         Boot ID: 6c1f0e9b2d0a4f7e8b3a5c9d1e2f4a6b\n  Virtualization: ${vm.virt}\nOperating System: Ubuntu 22.04.4 LTS\n          Kernel: Linux 5.15.0-113-generic\n    Architecture: x86-64\n Hardware Vendor: ${vm.vendor}\n  Hardware Model: ${vm.produto}\nFirmware Version: 1.15.0-1\n` };
  };
  CMD.uuidgen = (sh, a) => ({ saida: (a.includes('-t') ? `${hexAleatorio(8)}-${hexAleatorio(4)}-11ef-${hexAleatorio(4)}-525400a1b2c3` : uuidAleatorio()) + '\n' });
  CMD['dbus-uuidgen'] = (sh, a) => {
    const ensure = a.find(x => x.startsWith('--ensure'));
    if (a.includes('--get')) { const f = sh.fs['/var/lib/dbus/machine-id']; return f && f.conteudo.trim() ? { saida: f.conteudo } : { erro: 'D-Bus library appears to be incorrectly set up: see the manual page for dbus-uuidgen to correct this issue. (Failed to open "/var/lib/dbus/machine-id": No such file or directory)\n', status: 1 }; }
    if (ensure) {
      const alvo = ensure.includes('=') ? ensure.split('=')[1] : '/var/lib/dbus/machine-id';
      const f = sh.fs[resolver(sh, alvo)];
      if (f && /^[0-9a-f]{32}\n?$/.test(f.conteudo)) return {};
      if (!sh._root) return { erro: `Unable to create ${alvo}: Permission denied\n`, status: 1 };
      sh.fs[resolver(sh, alvo)] = { conteudo: hexAleatorio(32) + '\n', modo: 0o444, dono: 'root', grupo: 'root', mtime: Date.now() };
      return {};
    }
    return { saida: hexAleatorio(32) + '\n' };
  };
  CMD['systemd-machine-id-setup'] = (sh, a) => {
    if (!sh._root) return { erro: 'Failed to open /etc/machine-id: Permission denied\n', status: 1 };
    const raw = sh.fs.__raw__, f = raw['/etc/machine-id'];
    if (a.includes('--print')) return { saida: (f && f.conteudo.trim() ? f.conteudo.trim() : hexAleatorio(32)) + '\n' };
    if (f && /^[0-9a-f]{32}$/.test(f.conteudo.trim())) return { erro: '' };
    const novo = hexAleatorio(32);
    raw['/etc/machine-id'] = { conteudo: novo + '\n', modo: 0o444, dono: 'root', grupo: 'root', mtime: Date.now() };
    return { erro: `Initializing machine ID from random generator.\n` };
  };
  CMD.dmidecode = (sh, a) => {
    if (!sh._root) return { erro: '/sys/firmware/dmi/tables/smbios_entry_point: Permission denied\nScanning /dev/mem for entry point.\n/dev/mem: Permission denied\n', status: 1 };
    const vm = sh.vm || { uuid: '00000000-0000-0000-0000-000000000000', vendor: 'Microsoft Corporation', produto: 'Virtual Machine' };
    const k = a.indexOf('-s');
    if (k >= 0) {
      const m = { 'system-uuid': vm.uuid.toUpperCase(), 'system-manufacturer': vm.vendor, 'system-product-name': vm.produto, 'bios-vendor': 'SeaBIOS', 'system-serial-number': 'Not Specified' }[a[k + 1]];
      if (m == null) return { erro: `Invalid string keyword: ${a[k + 1]}\nValid string keywords are:\n  bios-vendor\n  system-manufacturer\n  system-product-name\n  system-serial-number\n  system-uuid\n`, status: 2 };
      return { saida: m + '\n' };
    }
    return { saida: `# dmidecode 3.3\nGetting SMBIOS data from sysfs.\nSMBIOS 2.8 present.\n\nHandle 0x0100, DMI type 1, 27 bytes\nSystem Information\n\tManufacturer: ${vm.vendor}\n\tProduct Name: ${vm.produto}\n\tVersion: pc-q35-8.2\n\tSerial Number: Not Specified\n\tUUID: ${vm.uuid}\n\tWake-up Type: Power Switch\n\tSKU Number: Not Specified\n\tFamily: Not Specified\n` };
  };
  CMD['ssh-keygen'] = (sh, a) => {
    if (a.includes('-A')) {
      const raw = sh.fs.__raw__, faltam = TIPOS_CHAVE.filter(([t]) => !raw[`/etc/ssh/ssh_host_${t}_key`]);
      if (!faltam.length) return {};
      if (!sh._root) return { erro: `ssh-keygen: generating new host keys: ${faltam[0][1]} Saving key "/etc/ssh/ssh_host_${faltam[0][0]}_key" failed: Permission denied\n`, status: 1 };
      faltam.forEach(([t]) => gravarChaveHost(sh, t, nomeHost(sh)));
      return { saida: `ssh-keygen: generating new host keys: ${faltam.map(x => x[1]).join(' ')} \n` };
    }
    const fl = a.slice(1).filter(x => /^-[a-zA-Z]+$/.test(x)).join('');
    if (fl.includes('l')) {
      const k = a.findIndex(x => /^-[a-zA-Z]*f$/.test(x)), arq = a[k + 1];
      if (k < 0 || !arq) return { erro: 'usage: ssh-keygen -l [-v] [-E fingerprint_hash] [-f input_keyfile]\n', status: 1 };
      let p = resolver(sh, arq);
      if (!sh.fs[p]) return { erro: `ssh-keygen: ${arq}: No such file or directory\n`, status: 1 };
      if (!p.endsWith('.pub') && sh.fs[p + '.pub']) { if (!pode(sh, p, 4)) return { erro: `${arq}: Permission denied\n`, status: 255 }; p += '.pub'; }
      const c = sh.fs[p].conteudo, tipo = (TIPOS_CHAVE.find(([t]) => c.startsWith({ rsa: 'ssh-rsa', ecdsa: 'ecdsa', ed25519: 'ssh-ed25519' }[t])) || TIPOS_CHAVE[0]);
      return { saida: `${tipo[2]} ${fingerprint(c)} ${c.trim().split(' ').slice(2).join(' ') || 'no comment'} (${tipo[1]})\n` };
    }
    return { erro: 'ssh-keygen: (simulador) use -A (chaves de host) ou -l -f ARQ (impressão digital)\n', status: 1 };
  };
  CMD['cloud-init'] = (sh, a) => {
    const ci = sh.cloudinit;
    if (a.includes('--version')) return { saida: '/usr/bin/cloud-init 24.1.3-0ubuntu1~22.04.5\n' };
    if (!ci) return { erro: 'bash: cloud-init: command not found\n', status: 127 };
    const sub = a[1];
    if (sub === 'status') {
      const longo = a.includes('--long');
      const st = ci.rodou ? 'done' : 'not started';
      return { saida: `status: ${st}\n` + (longo ? `extended_status: ${st}\nboot_status_code: enabled-by-generator\n${ci.rodou ? 'last_update: Tue, 22 Dec 2026 11:02:13 +0000\n' : ''}detail:\n${ci.rodou ? 'DataSourceNoCloud [seed=/dev/sr0][dsmode=net]' : 'Cloud-init enabled by systemd cloud-init-generator'}\nerrors: []\nrecoverable_errors: {}\n` : '') };
    }
    if (sub === 'clean') {
      if (!sh._root) return { erro: 'Error:\nCould not remove /var/lib/cloud/instances: Permission denied\n', status: 1 };
      const raw = sh.fs.__raw__;
      Object.keys(raw).filter(p => p.startsWith('/var/lib/cloud/') ).forEach(p => delete raw[p]);
      ci.rodou = false;
      if (a.includes('--logs')) ['/var/log/cloud-init.log', '/var/log/cloud-init-output.log'].forEach(p => delete raw[p]);
      if (a.includes('--machine-id')) raw['/etc/machine-id'] = { conteudo: 'uninitialized\n', modo: 0o444, dono: 'root', grupo: 'root', mtime: Date.now() };
      if (a.includes('--seed')) {}
      return {};
    }
    if (sub === 'query') {
      const k = a[2];
      const d = { 'instance-id': ci.instancia, 'local-hostname': ci.host, 'v1.cloud_name': 'nocloud', 'v1.platform': 'nocloud', 'cloud_name': 'nocloud' };
      if (a.includes('--all') || !k) return { saida: JSON.stringify({ v1: { cloud_name: 'nocloud', instance_id: ci.instancia, local_hostname: ci.host, platform: 'nocloud' } }, null, 1) + '\n' };
      return d[k] != null ? { saida: d[k] + '\n' } : { erro: `ERROR: Undefined jinja variable: "${k}"\n`, status: 1 };
    }
    if (sub === 'init' || sub === 'modules') return { erro: '(simulador) cloud-init init roda no boot (cloud-init.service); aqui use status, query, clean\n', status: 1 };
    return { erro: 'usage: /usr/bin/cloud-init [-h] [--version] [--debug] [--force]\n                           {init,modules,single,query,features,analyze,devel,collect-logs,clean,status,schema} ...\n', status: 2 };
  };
  const MODS_VM = [['virtio_net', 61440, 0, ''], ['net_failover', 24576, 1, 'virtio_net'], ['failover', 16384, 1, 'net_failover'], ['virtio_blk', 24576, 2, ''], ['virtio_balloon', 24576, 0, ''], ['virtio_console', 32768, 1, ''], ['virtio_rng', 16384, 0, ''], ['virtio_gpu', 77824, 0, ''], ['qemu_fw_cfg', 20480, 0, ''], ['virtio_pci', 32768, 0, ''], ['virtio_pci_legacy_dev', 16384, 1, 'virtio_pci'], ['virtio_pci_modern_dev', 16384, 1, 'virtio_pci'], ['virtio_ring', 40960, 6, 'virtio_net,virtio_blk,virtio_balloon,virtio_console,virtio_rng,virtio_pci'], ['virtio', 20480, 6, 'virtio_net,virtio_blk,virtio_balloon,virtio_console,virtio_rng,virtio_pci'], ['ext4', 958464, 1, ''], ['crc32c_intel', 24576, 2, '']];
  CMD.lsmod = sh => sh.hw ? hwLsmod(sh) : ({ saida: 'Module                  Size  Used by\n' + (sh.vm ? MODS_VM : MODS_VM.slice(-2)).map(([n, s, u, por]) => `${n.padEnd(24)}${String(s).padStart(6)}  ${u}${por ? ' ' + por : ''}`).join('\n') + '\n' });
  CMD.lspci = (sh, a) => {
    if (sh.hw) return hwLspci(sh, a);
    if (!sh.vm) return { saida: '' };
    const l = [['00:00.0', 'Host bridge', 'Intel Corporation 82G33/G31/P35/P31 Express DRAM Controller', ''], ['00:01.0', 'VGA compatible controller', 'Red Hat, Inc. Virtio 1.0 GPU (rev 01)', 'virtio-pci'], ['01:00.0', 'Ethernet controller', 'Red Hat, Inc. Virtio 1.0 network device (rev 01)', 'virtio-pci'], ['02:00.0', 'Communication controller', 'Red Hat, Inc. Virtio 1.0 console (rev 01)', 'virtio-pci'], ['03:00.0', 'SCSI storage controller', 'Red Hat, Inc. Virtio 1.0 block device (rev 01)', 'virtio-pci'], ['04:00.0', 'Unclassified device [00ff]', 'Red Hat, Inc. Virtio 1.0 memory balloon (rev 01)', 'virtio-pci'], ['05:00.0', 'Unclassified device [00ff]', 'Red Hat, Inc. Virtio 1.0 RNG (rev 01)', 'virtio-pci']];
    const k = a.includes('-k');
    return { saida: l.map(([s, c, d, drv]) => `${s} ${c}: ${d}\n` + (k && drv ? `\tSubsystem: Red Hat, Inc. Device 1100\n\tKernel driver in use: ${drv}\n` : '')).join('') };
  };
  CMD.modinfo = (sh, a) => {
    if (sh.hw) return hwModinfo(sh, a);
    const n = a.filter(x => !x.startsWith('-'))[1], m = MODS_VM.find(x => x[0] === n || x[0] === (n || '').replace(/-/g, '_'));
    if (!m) return { erro: `modinfo: ERROR: Module ${n} not found.\n`, status: 1 };
    if (a.includes('-d')) return { saida: { virtio_net: 'Virtio network driver', virtio_blk: 'Virtio block driver', virtio_balloon: 'Virtio balloon driver' }[n] + '\n' || '\n' };
    return { saida: `filename:       /lib/modules/5.15.0-113-generic/kernel/drivers/${n.includes('net') ? 'net' : n.includes('blk') ? 'block' : 'virtio'}/${n}.ko\nlicense:        GPL\ndescription:    ${{ virtio_net: 'Virtio network driver', virtio_blk: 'Virtio block driver' }[n] || n}\ndepends:        ${n === 'virtio_net' ? 'net_failover' : ''}\nintree:         Y\nname:           ${n}\nvermagic:       5.15.0-113-generic SMP mod_unload modversions \n` };
  };
  CMD.truncate = (sh, a) => {
    const k = a.indexOf('-s'), tam = a[k + 1], arqs = a.slice(1).filter((x, i) => !x.startsWith('-') && i !== k);
    if (k < 0 || tam !== '0') return { erro: "truncate: (simulador) use -s 0\n", status: 1 };
    for (const n of arqs) {
      const p = resolver(sh, n);
      if (!podeGravar(sh, p) && sh.fs[p]) return { erro: `truncate: cannot open '${n}' for writing: Permission denied\n`, status: 1 };
      const f = sh.fs.__raw__[p];
      if (f) f.conteudo = ''; else sh.fs.__raw__[p] = { conteudo: '', modo: 0o644, dono: usuarioAtual(sh), grupo: usuarioAtual(sh), mtime: Date.now() };
    }
    return {};
  };

  /* Cenário: VM KVM "web02" acabada de clonar do modelo "ubuntu-modelo".
     machine-id e chaves SSH ainda são as do modelo (anotadas em ~/modelo.txt). */
  function ambiente1026(sh) {
    const raw = sh.fs.__raw__;
    const F = (p, e) => { raw[p] = { modo: e.dir ? 0o755 : 0o644, dono: 'root', grupo: 'root', mtime: Date.now() - 40 * 86400000, ...e }; };
    ['/etc/ssh', '/var/lib/dbus', '/var/lib/cloud', '/var/lib/cloud/instances', '/var/lib/cloud/instances/ubuntu-modelo', '/etc/cloud', '/etc/cloud/cloud.cfg.d', '/sys', '/sys/class', '/sys/class/dmi', '/sys/class/dmi/id', '/var/log'].forEach(d => { if (!raw[d]) F(d, { dir: true }); });
    sh.vm = { virt: 'kvm', vendor: 'QEMU', produto: 'Standard PC (Q35 + ICH9, 2009)', uuid: uuidAleatorio() };
    const mid = '4c3b2a1908f7e6d5c4b3a29180f7e6d5';
    F('/etc/hostname', { conteudo: 'ubuntu-modelo\n' });
    F('/etc/machine-id', { conteudo: mid + '\n', modo: 0o444 });
    raw['/var/lib/dbus/machine-id'] = { link: '/etc/machine-id', dono: 'root', grupo: 'root', mtime: Date.now() - 40 * 86400000 };
    TIPOS_CHAVE.forEach(([t]) => gravarChaveHost(sh, t, 'ubuntu-modelo'));
    const fpOrig = fingerprint(raw['/etc/ssh/ssh_host_ed25519_key.pub'].conteudo);
    sh.vm.orig = { machineId: mid, chaves: TIPOS_CHAVE.map(([t]) => raw[`/etc/ssh/ssh_host_${t}_key.pub`].conteudo) };
    F('/sys/class/dmi/id/product_uuid', { conteudo: sh.vm.uuid + '\n', modo: 0o400 });
    F('/sys/class/dmi/id/sys_vendor', { conteudo: 'QEMU\n' });
    F('/sys/class/dmi/id/product_name', { conteudo: sh.vm.produto + '\n' });
    F('/etc/cloud/cloud.cfg', { conteudo: '# The top level settings are used as module\n# and base configuration.\nusers:\n   - default\ndisable_root: true\npreserve_hostname: false\ncloud_init_modules:\n - seed_random\n - bootcmd\n - write_files\n - growpart\n - resizefs\n - set_hostname\n - update_hostname\n - update_etc_hosts\n - ssh\n' });
    F('/var/lib/cloud/instances/ubuntu-modelo/user-data.txt', { conteudo: '#cloud-config\nhostname: ubuntu-modelo\n' });
    F('/var/log/cloud-init.log', { conteudo: '2026-11-12 14:02:11,402 - util.py[DEBUG]: Cloud-init v. 24.1.3 running \'init\'\n' });
    sh.cloudinit = { rodou: true, instancia: 'ubuntu-modelo', host: 'ubuntu-modelo' };
    raw['/home/aluno/modelo.txt'] = { conteudo: `Anotado no modelo "ubuntu-modelo" antes de desligá-lo para virar template:\nmachine-id: ${mid}\nED25519 host key: ${fpOrig}\n`, modo: 0o644, dono: 'aluno', grupo: 'aluno', mtime: Date.now() - 40 * 86400000 };
  }

  /* ======================= 101.1: hardware, módulos, udev ==============
     sh.hw = { mods: { nome: { refs } }, log: [[t, msg]], t }. Catálogo HWMOD
     com tamanho, dependências, descrição, parâmetros e caminho do .ko.
     Carregar/descarregar sincroniza /proc/modules, /sys/module/* e os nós
     de /dev que o "udev" cria (ex.: /dev/video0 com uvcvideo). */
  const KVER = '5.15.0-113-generic', KDIR = `/lib/modules/${KVER}`;
  /* nome: [tamanho, deps, descrição, caminho relativo, parâmetros, símbolo que exige, alias] */
  const HWMOD_DEF = {
    e1000e: [339968, [], 'Intel(R) PRO/1000 Network Driver', 'drivers/net/ethernet/intel/e1000e', [['InterruptThrottleRate', 'Interrupt Throttling Rate (array of int)'], ['SmartPowerDownEnable', 'Enable PHY smart power down (array of int)']], '', 'pci:v00008086d000015BCsv*sd*bc*sc*i*'],
    snd_hda_intel: [57344, ['snd_hda_codec', 'snd_pcm', 'snd'], 'Intel HDA driver', 'sound/pci/hda', [['enable', 'Enable Intel HD audio interface. (array of bool)'], ['power_save', 'Automatic power-saving timeout (in second, 0 = disable). (xint)']], 'snd_hda_codec_new', 'pci:v00008086d0000A348sv*sd*bc*sc*i*'],
    snd_hda_codec: [188416, ['snd_pcm', 'snd'], 'HDA codec core', 'sound/pci/hda', [], 'snd_pcm_new', ''],
    snd_pcm: [151552, ['snd'], 'Midlevel PCM code for ALSA.', 'sound/core', [], 'snd_card_new', ''],
    snd: [114688, ['soundcore'], 'Advanced Linux Sound Architecture driver for soundcards.', 'sound/core', [['cards_limit', 'Count of auto-loadable soundcards. (int)']], 'register_sound_special', ''],
    soundcore: [16384, [], 'Core sound module', 'sound', [], '', ''],
    uvcvideo: [114688, ['videobuf2_vmalloc', 'videobuf2_v4l2', 'videobuf2_common', 'videodev', 'mc'], 'USB Video Class driver', 'drivers/media/usb/uvc', [['nodrop', "Don't drop incomplete frames (uint)"], ['quirks', 'Forced device quirks (uint)'], ['trace', 'Trace level bitmask (uint)']], 'video_ioctl2', 'usb:v*p*d*dc*dsc*dp*ic0Eisc01ip00in*'],
    videobuf2_vmalloc: [20480, ['videobuf2_memops'], 'vmalloc memory handling routines for videobuf2', 'drivers/media/common/videobuf2', [], 'vb2_common_vm_ops', ''],
    videobuf2_memops: [20480, [], 'common memory handling routines for videobuf2', 'drivers/media/common/videobuf2', [], '', ''],
    videobuf2_v4l2: [36864, ['videobuf2_common', 'videodev'], 'Driver helper framework for Video for Linux 2', 'drivers/media/common/videobuf2', [], 'vb2_core_queue_init', ''],
    videobuf2_common: [81920, ['videodev', 'mc'], 'Media buffer core framework', 'drivers/media/common/videobuf2', [], 'video_device_release', ''],
    videodev: [258048, ['mc'], 'Video4Linux2 core driver', 'drivers/media/v4l2-core', [], 'media_device_init', ''],
    mc: [65536, [], 'Device node registration for media drivers', 'drivers/media/mc', [], '', ''],
    usb_storage: [81920, [], 'USB Mass Storage driver for Linux', 'drivers/usb/storage', [['delay_use', 'seconds to delay before using a new device (uint)'], ['quirks', 'supplemental list of device IDs and their quirks (string)']], '', 'usb:v*p*d*dc*dsc*dp*ic08isc06ip50in*'],
    uas: [32768, ['usb_storage'], 'USB Attached SCSI driver', 'drivers/usb/storage', [], 'usb_stor_sense_invalidCDB', ''],
    btusb: [65536, ['btrtl', 'btintel', 'bluetooth'], 'Generic Bluetooth USB driver ver 0.8', 'drivers/bluetooth', [['disable_scofix', 'Disable fixup of wrong SCO buffer size (bool)'], ['reset', 'Send HCI reset command on initialization (bool)']], 'hci_register_dev', 'usb:v8087p0029d*dc*dsc*dp*ic*isc*ip*in*'],
    btrtl: [28672, ['bluetooth'], 'Bluetooth support for Realtek devices ver 0.1', 'drivers/bluetooth', [], 'hci_register_dev', ''],
    btintel: [45056, ['bluetooth'], 'Bluetooth support for Intel devices ver 0.1', 'drivers/bluetooth', [], 'hci_register_dev', ''],
    bluetooth: [737280, [], 'Bluetooth Core ver 2.22', 'net/bluetooth', [['disable_esco', 'Disable eSCO connection creation (bool)'], ['disable_ertm', 'Disable enhanced retransmission mode (bool)']], '', ''],
    i915: [3117056, ['drm_kms_helper', 'drm'], 'Intel Graphics', 'drivers/gpu/drm/i915', [['modeset', 'Use kernel modesetting [KMS] (0=disable, 1=on, -1=force vga console preference [default]) (int)']], 'drm_dev_register', 'pci:v00008086d00003E92sv*sd*bc03sc*i*'],
    drm_kms_helper: [311296, ['drm'], 'DRM KMS helper', 'drivers/gpu/drm', [], 'drm_dev_register', ''],
    drm: [622592, [], 'DRM shared core routines', 'drivers/gpu/drm', [], '', ''],
    ext4: [987136, ['mbcache', 'jbd2'], 'Fourth Extended Filesystem', 'fs/ext4', [], 'jbd2_journal_start', 'fs-ext4'],
    mbcache: [16384, [], 'Meta block cache (for extended attributes)', 'fs', [], '', ''],
    jbd2: [167936, [], 'Journaling Block Device', 'fs/jbd2', [], '', ''],
    floppy: [131072, [], 'Floppy disk driver', 'drivers/block', [['floppy', '(charp)']], '', 'block-major-2-*'],
    dummy: [16384, [], 'Dummy netdevice driver', 'drivers/net', [['numdummies', 'Number of dummy pseudo devices (int)']], '', 'rtnl-link-dummy']
  };
  const HWMOD = {};
  Object.keys(HWMOD_DEF).forEach(n => { const d = HWMOD_DEF[n]; HWMOD[n] = { tam: d[0], deps: d[1], desc: d[2], ko: `${KDIR}/kernel/${d[3]}/${n}.ko`, params: d[4], simbolo: d[5], alias: d[6] }; });
  /* módulos carregados no boot e referências "externas" (processos usando) */
  const HW_BOOT = { e1000e: 0, snd_hda_intel: 3, snd_hda_codec: 0, snd_pcm: 0, snd: 0, soundcore: 0, usb_storage: 1, uas: 0, btusb: 0, btrtl: 0, btintel: 0, bluetooth: 2, i915: 18, drm_kms_helper: 0, drm: 2, ext4: 1, mbcache: 0, jbd2: 0 };
  /* nós de /dev que o udev cria quando o driver está carregado */
  const HW_NOS = { uvcvideo: [['/dev/video0', 81, 0, 'video'], ['/dev/video1', 81, 1, 'video'], ['/dev/media0', 239, 0, 'video']], snd_hda_intel: [['/dev/snd/pcmC0D0p', 116, 16, 'audio'], ['/dev/snd/controlC0', 116, 0, 'audio']], usb_storage: [['/dev/sdb', 8, 16, 'disk'], ['/dev/sdb1', 8, 17, 'disk']], dummy: [] };
  const HW_MSG = {
    uvcvideo: ['mc: Linux media interface: v0.10', 'videodev: Linux video capture interface: v2.00', 'uvcvideo: Found UVC 1.00 device C270 HD WEBCAM (046d:0825)', 'input: C270 HD WEBCAM as /devices/pci0000:00/0000:00:14.0/usb1/1-3/1-3:1.0/input/input21', 'usbcore: registered new interface driver uvcvideo'],
    usb_storage: ['usb-storage 1-4:1.0: USB Mass Storage device detected', 'scsi host6: usb-storage 1-4:1.0', 'usbcore: registered new interface driver usb-storage', 'sd 6:0:0:0: [sdb] 60088320 512-byte logical blocks: (30.8 GB/28.7 GiB)', ' sdb: sdb1', 'sd 6:0:0:0: [sdb] Attached SCSI removable disk'],
    dummy: [], floppy: ['floppy: no floppy controllers found', 'work still pending'],
    e1000e: ['e1000e: Intel(R) PRO/1000 Network Driver', 'e1000e 0000:00:1f.6 enp0s31f6: NIC Link is Up 1000 Mbps Full Duplex, Flow Control: Rx/Tx']
  };
  const nomeMod = n => (n || '').replace(/\.ko$/, '').split('/').pop().replace(/-/g, '_');
  function hwLog(sh, msg) { sh.hw.t += 0.37 + Math.random() * 3; sh.hw.log.push([sh.hw.t, msg]); }
  const usadoPor = (sh, n) => Object.keys(sh.hw.mods).filter(o => HWMOD[o] && HWMOD[o].deps.includes(n));
  function hwSync(sh) {
    const raw = sh.fs.__raw__, D = p => { if (!raw[p]) raw[p] = { dir: true, modo: 0o755, dono: 'root', grupo: 'root', mtime: Date.now() }; };
    const ord = Object.keys(sh.hw.mods).reverse();
    raw['/proc/modules'] = { conteudo: ord.map(n => { const u = usadoPor(sh, n); return `${n} ${HWMOD[n].tam} ${u.length + sh.hw.mods[n].refs} ${u.length ? u.join(',') + ',' : '-'} Live 0x0000000000000000`; }).join('\n') + '\n', modo: 0o444, dono: 'root', grupo: 'root', mtime: Date.now() };
    D('/sys/module');
    Object.keys(raw).filter(p => /^\/sys\/module\/[^/]+/.test(p)).forEach(p => { const n = p.split('/')[3]; if (HWMOD[n] && !sh.hw.mods[n]) delete raw[p]; });
    Object.keys(sh.hw.mods).forEach(n => {
      D(`/sys/module/${n}`); D(`/sys/module/${n}/parameters`);
      raw[`/sys/module/${n}/refcnt`] = { conteudo: `${usadoPor(sh, n).length + sh.hw.mods[n].refs}\n`, modo: 0o444, dono: 'root', grupo: 'root' };
      HWMOD[n].params.forEach(([p]) => { raw[`/sys/module/${n}/parameters/${p}`] = { conteudo: (sh.hw.params[n] && sh.hw.params[n][p]) || ({ power_save: '1', nodrop: '1', quirks: '4294967295', delay_use: '1', modeset: '-1', disable_esco: 'N', reset: 'N', InterruptThrottleRate: '3', cards_limit: '1' }[p] || '0') + '\n', modo: 0o644, dono: 'root', grupo: 'root' }; });
    });
    Object.keys(HW_NOS).forEach(n => HW_NOS[n].forEach(([p, ma, mi, g]) => {
      if (sh.hw.mods[n]) { D(paiDe(p)); raw[p] = { dispositivo: { tipo: p.match(/sd/) ? 'b' : 'c', major: ma, minor: mi }, conteudo: '', modo: 0o660, dono: 'root', grupo: g, mtime: Date.now() }; }
      else delete raw[p];
    }));
    /* regra do udev em /etc/udev/rules.d: SYMLINK+="webcam" */
    const regra = Object.keys(raw).filter(p => paiDe(p) === '/etc/udev/rules.d' && p.endsWith('.rules')).map(p => raw[p].conteudo || '').join('\n');
    const ln = (regra.split('\n').find(l => !l.trim().startsWith('#') && /video4linux/.test(l) && /SYMLINK\+="([^"]+)"/.test(l)) || '').match(/SYMLINK\+="([^"]+)"/);
    Object.keys(raw).filter(p => raw[p] && raw[p].udevLink).forEach(p => delete raw[p]);
    if (sh.hw.mods.uvcvideo && ln) raw['/dev/' + ln[1]] = { link: 'video0', udevLink: true, dono: 'root', grupo: 'root', mtime: Date.now() };
  }
  function hwCarregar(sh, n, params) {
    sh.hw.mods[n] = { refs: 0 };
    if (params && Object.keys(params).length) sh.hw.params[n] = params;
    (HW_MSG[n] || []).forEach(m => hwLog(sh, m));
  }
  const ERR_PERM = n => `modprobe: ERROR: could not insert '${n}': Operation not permitted\n`;
  const lerBlacklist = sh => { const l = []; Object.keys(sh.fs.__raw__).filter(p => paiDe(p) === '/etc/modprobe.d' && p.endsWith('.conf')).forEach(p => ((sh.fs.__raw__[p] || {}).conteudo || '').split('\n').forEach(x => { const m = x.trim().match(/^blacklist\s+(\S+)/); if (m) l.push(nomeMod(m[1])); })); return l; };

  function hwLsmod(sh) {
    const ord = Object.keys(sh.hw.mods).reverse();
    return { saida: 'Module                  Size  Used by\n' + ord.map(n => { const u = usadoPor(sh, n); return `${n.padEnd(19)} ${String(HWMOD[n].tam).padStart(8)}  ${u.length + sh.hw.mods[n].refs}${u.length ? ' ' + u.join(',') : ''}`; }).join('\n') + '\n' };
  }
  CMD.modprobe = (sh, a) => {
    if (!sh.hw) return { erro: `modprobe: FATAL: Module ${a[a.length - 1]} not found in directory ${KDIR}\n`, status: 1 };
    const fl = a.slice(1).filter(x => /^-[a-zA-Z]+$/.test(x)).join(''), longas = a.filter(x => x.startsWith('--'));
    const remover = fl.includes('r') || longas.includes('--remove'), verb = fl.includes('v') || longas.includes('--verbose'), seco = fl.includes('n') || longas.includes('--dry-run'), show = longas.includes('--show-depends');
    const resto = a.slice(1).filter(x => !x.startsWith('-'));
    if (fl.includes('c') || longas.includes('--showconfig')) { return { saida: lerBlacklist(sh).map(n => `blacklist ${n}`).join('\n') + '\n' + Object.keys(HWMOD).filter(n => HWMOD[n].alias).map(n => `alias ${HWMOD[n].alias} ${n}`).join('\n') + '\n' }; }
    if (!resto.length) return { erro: 'modprobe: ERROR: missing parameters. See -h.\n', status: 1 };
    const alvos = remover ? resto.map(nomeMod) : [nomeMod(resto[0])];
    const params = {};
    if (!remover) resto.slice(1).forEach(x => { const m = x.match(/^(\w+)=(.*)$/); if (m) params[m[1]] = m[2]; });
    for (const n of alvos) if (!HWMOD[n]) return { erro: remover && !sh.hw.mods[n] ? `modprobe: FATAL: Module ${n} not found.\n` : `modprobe: FATAL: Module ${n} not found in directory ${KDIR}\n`, status: 1 };
    if (remover) {
      let s = '';
      if (!sh._root && !seco) return { erro: `modprobe: ERROR: ../libkmod/libkmod-module.c:799 kmod_module_remove_module() could not remove '${alvos[0]}': Operation not permitted\n`, status: 1 };
      for (const n of alvos) {
        if (!sh.hw.mods[n]) continue;
        const u = usadoPor(sh, n);
        if (u.length || sh.hw.mods[n].refs) return { saida: s, erro: `modprobe: FATAL: Module ${n} is in use.\n`, status: 1 };
        const fila = [n];
        const vistos = new Set();
        while (fila.length) {
          const m = fila.shift();
          if (vistos.has(m) || !sh.hw.mods[m]) continue;
          if (m !== n && (usadoPor(sh, m).filter(x => !vistos.has(x)).length || sh.hw.mods[m].refs)) continue;
          vistos.add(m);
          if (verb) s += `rmmod ${m}\n`;
          if (!seco) delete sh.hw.mods[m];
          HWMOD[m].deps.forEach(d => fila.push(d));
        }
      }
      if (!seco) hwSync(sh);
      return { saida: s };
    }
    const n = alvos[0];
    const ordem = [], vis = new Set();
    const ir = m => { if (vis.has(m)) return; vis.add(m); HWMOD[m].deps.forEach(ir); ordem.push(m); };
    ir(n);
    if (show) return { saida: ordem.map(m => `insmod ${HWMOD[m].ko} ${m === n ? Object.entries(params).map(([k, v]) => k + '=' + v).join(' ') : ''}`.trimEnd() + (m === n ? ' ' : '')).join('\n').replace(/ $/gm, ' ') + '\n' };
    const faltam = ordem.filter(m => !sh.hw.mods[m]);
    if (!faltam.length) return {};
    if (!sh._root && !seco) return { erro: ERR_PERM(n), status: 1 };
    let s = '';
    faltam.forEach(m => { if (verb) s += `insmod ${HWMOD[m].ko} ${m === n ? Object.entries(params).map(([k, v]) => k + '=' + v).join(' ') : ''}`.trimEnd() + '\n'; if (!seco) hwCarregar(sh, m, m === n ? params : null); });
    if (!seco) hwSync(sh);
    return { saida: s };
  };
  CMD.rmmod = (sh, a) => {
    if (!sh.hw) return { erro: 'rmmod: ERROR: Module not loaded\n', status: 1 };
    const ns = a.slice(1).filter(x => !x.startsWith('-')).map(nomeMod);
    if (!ns.length) return { erro: 'rmmod: ERROR: missing module name.\n', status: 1 };
    let e = '';
    for (const n of ns) {
      if (!sh.hw.mods[n]) { e += `rmmod: ERROR: Module ${n} is not currently loaded\n`; continue; }
      if (!sh._root) { e += `rmmod: ERROR: ../libkmod/libkmod-module.c:799 kmod_module_remove_module() could not remove '${n}': Operation not permitted\nrmmod: ERROR: could not remove module ${n}: Operation not permitted\n`; continue; }
      const u = usadoPor(sh, n);
      if (u.length) { e += `rmmod: ERROR: Module ${n} is in use by: ${u.join(' ')}\n`; continue; }
      if (sh.hw.mods[n].refs) { e += `rmmod: ERROR: Module ${n} is in use\n`; continue; }
      delete sh.hw.mods[n];
    }
    hwSync(sh);
    return { erro: e, status: e ? 1 : 0 };
  };
  CMD.insmod = (sh, a) => {
    const arq = a[1];
    if (!arq) return { erro: 'insmod: ERROR: missing filename.\n', status: 1 };
    if (!sh.hw) return { erro: `insmod: ERROR: could not load module ${arq}: No such file or directory\n`, status: 1 };
    const p = resolver(sh, arq), n = nomeMod(arq);
    if (!sh.fs[p] || !HWMOD[n]) return { erro: `insmod: ERROR: could not load module ${arq}: No such file or directory\n`, status: 1 };
    if (!sh._root) return { erro: `insmod: ERROR: could not insert module ${arq}: Operation not permitted\n`, status: 1 };
    if (sh.hw.mods[n]) return { erro: `insmod: ERROR: could not insert module ${arq}: File exists\n`, status: 1 };
    const falta = HWMOD[n].deps.find(d => !sh.hw.mods[d]);
    if (falta) { hwLog(sh, `${n}: Unknown symbol ${HWMOD[n].simbolo} (err -2)`); return { erro: `insmod: ERROR: could not insert module ${arq}: Unknown symbol in module\n`, status: 1 }; }
    const params = {}; a.slice(2).forEach(x => { const m = x.match(/^(\w+)=(.*)$/); if (m) params[m[1]] = m[2]; });
    hwCarregar(sh, n, params); hwSync(sh);
    return {};
  };
  function hwModinfo(sh, a) {
    const args = a.slice(1), campo = args.includes('-F') ? args[args.indexOf('-F') + 1] : args.includes('-d') ? 'description' : args.includes('-p') ? 'parm' : args.includes('-n') ? 'filename' : null;
    const nomeArg = args.filter((x, i) => !x.startsWith('-') && args[i - 1] !== '-F').pop();
    const n = nomeMod(nomeArg), m = HWMOD[n];
    if (!m) return { erro: `modinfo: ERROR: Module ${nomeArg} not found.\n`, status: 1 };
    if (campo === 'parm' && args.includes('-p')) return { saida: m.params.map(([p, d]) => `${p}:${d}`).join('\n') + (m.params.length ? '\n' : '') };
    const linhas = [['filename', m.ko], ['license', 'GPL'], ['description', m.desc], ['author', { e1000e: 'Intel Corporation, <linux.nics@intel.com>', uvcvideo: 'Laurent Pinchart <laurent.pinchart@ideasonboard.com>' }[n] || 'Linux kernel developers'], ...(m.alias ? [['alias', m.alias]] : []), ['depends', m.deps.join(',')], ['retpoline', 'Y'], ['intree', 'Y'], ['name', n], ['vermagic', `${KVER} SMP mod_unload modversions `], ...m.params.map(([p, d]) => ['parm', `${p}:${d}`])];
    if (campo) return { saida: linhas.filter(x => x[0] === campo).map(x => x[1]).join('\n') + '\n' };
    return { saida: linhas.map(([k, v]) => `${(k + ':').padEnd(16)}${v}`).join('\n') + '\n' };
  }
  CMD.depmod = sh => sh._root ? {} : { erro: `depmod: ERROR: could not open directory ${KDIR}: Permission denied\n`, status: 1 };
  CMD.dmesg = (sh, a) => {
    if (!sh.hw) return { erro: 'dmesg: read kernel buffer failed: Operation not permitted\n', status: 1 };
    if (!sh._root) return { erro: 'dmesg: read kernel buffer failed: Operation not permitted\n', status: 1 };
    if (a.includes('-c') || a.includes('-C') || a.includes('--clear')) { const s = a.includes('-c') ? sh.hw.log.map(([t, m]) => `[${t.toFixed(6).padStart(12)}] ${m}`).join('\n') + '\n' : ''; sh.hw.log = []; return { saida: s }; }
    const T = a.includes('-T') || a.includes('--ctime');
    const inicio = Date.now() - sh.hw.t * 1000 - 5000;
    const fmt = t => { if (!T) return `[${t.toFixed(6).padStart(12)}]`; const d = new Date(inicio + t * 1000); return `[${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${String(d.getDate()).padStart(2)} ${d.toTimeString().slice(0, 8)} ${d.getFullYear()}]`; };
    return { saida: sh.hw.log.map(([t, m]) => `${fmt(t)} ${m}`).join('\n') + '\n' };
  };
  const USB_DEVS = [['001', '001', '1d6b:0002', 'Linux Foundation 2.0 root hub', ''], ['001', '002', '046d:c52b', 'Logitech, Inc. Unifying Receiver', 'usbhid'], ['001', '003', '046d:0825', 'Logitech, Inc. Webcam C270', 'uvcvideo'], ['001', '004', '0781:5583', 'SanDisk Corp. Ultra Fit', 'usb-storage'], ['001', '005', '8087:0029', 'Intel Corp. AX200 Bluetooth', 'btusb'], ['002', '001', '1d6b:0003', 'Linux Foundation 3.0 root hub', '']];
  CMD.lsusb = (sh, a) => {
    if (!sh.hw) return { saida: '' };
    if (a.includes('-t')) {
      const d = n => { const m = { uvcvideo: 'uvcvideo', 'usb-storage': 'usb-storage', btusb: 'btusb', usbhid: 'usbhid' }[n]; return (n === 'usb-storage' && !sh.hw.mods.usb_storage) || (n === 'uvcvideo' && !sh.hw.mods.uvcvideo) || (n === 'btusb' && !sh.hw.mods.btusb) ? '' : m; };
      return { saida: `/:  Bus 02.Port 1: Dev 1, Class=root_hub, Driver=xhci_hcd/10p, 10000M\n/:  Bus 01.Port 1: Dev 1, Class=root_hub, Driver=xhci_hcd/16p, 480M\n    |__ Port 2: Dev 2, If 0, Class=Human Interface Device, Driver=usbhid, 12M\n    |__ Port 3: Dev 3, If 0, Class=Video, Driver=${d('uvcvideo')}, 480M\n    |__ Port 3: Dev 3, If 1, Class=Video, Driver=${d('uvcvideo')}, 480M\n    |__ Port 3: Dev 3, If 2, Class=Audio, Driver=snd-usb-audio, 480M\n    |__ Port 4: Dev 4, If 0, Class=Mass Storage, Driver=${d('usb-storage')}, 480M\n    |__ Port 10: Dev 5, If 0, Class=Wireless, Driver=${d('btusb')}, 12M\n` };
    }
    const k = a.indexOf('-d'), filtro = k >= 0 ? a[k + 1] : null;
    const l = USB_DEVS.filter(x => !filtro || x[2] === filtro || x[2].startsWith(filtro));
    if (a.includes('-v')) return { saida: l.map(([b, d, id, desc]) => `\nBus ${b} Device ${d}: ID ${id} ${desc}\nDevice Descriptor:\n  bLength                18\n  bcdUSB               2.00\n  idVendor           0x${id.split(':')[0]} ${desc.split(/ (?=[A-Z][a-z]+ ?[A-Z0-9])/)[0]}\n  idProduct          0x${id.split(':')[1]} ${desc.split('. ').pop()}\n  bNumConfigurations      1\n`).join('') };
    return { saida: l.map(([b, d, id, desc]) => `Bus ${b} Device ${d}: ID ${id} ${desc}\n`).join(''), status: l.length ? 0 : 1 };
  };
  const PCI_DEVS = [['00:00.0', 'Host bridge [0600]', 'Intel Corporation 8th Gen Core Processor Host Bridge/DRAM Registers [8086:3ec2] (rev 07)', '', ''], ['00:02.0', 'VGA compatible controller [0300]', 'Intel Corporation CoffeeLake-S GT2 [UHD Graphics 630] [8086:3e92]', 'i915', 'i915'], ['00:14.0', 'USB controller [0c03]', 'Intel Corporation Cannon Lake PCH USB 3.1 xHCI Host Controller [8086:a36d] (rev 10)', 'xhci_hcd', 'xhci_pci'], ['00:17.0', 'SATA controller [0106]', 'Intel Corporation Cannon Lake PCH SATA AHCI Controller [8086:a352] (rev 10)', 'ahci', 'ahci'], ['00:1f.3', 'Audio device [0403]', 'Intel Corporation Cannon Lake PCH cAVS [8086:a348] (rev 10)', 'snd_hda_intel', 'snd_hda_intel, snd_sof_pci_intel_cnl'], ['00:1f.6', 'Ethernet controller [0200]', 'Intel Corporation Ethernet Connection (7) I219-V [8086:15bc] (rev 10)', 'e1000e', 'e1000e'], ['03:00.0', 'Network controller [0280]', 'Intel Corporation Wi-Fi 6 AX200 [8086:2723] (rev 1a)', 'iwlwifi', 'iwlwifi']];
  function hwLspci(sh, a) {
    const k = a.includes('-k') || /^-[a-z]*k/.test(a.slice(1).join(' ')), nn = a.some(x => /^-[a-z]*n/.test(x)), v = a.some(x => /^-[a-z]*v/.test(x));
    const ks = a.indexOf('-s'), slot = ks >= 0 ? a[ks + 1] : null;
    return { saida: PCI_DEVS.filter(x => !slot || x[0] === slot || x[0].endsWith(slot)).map(([s, c, d, drv, mods]) => {
      const cc = nn ? c : c.replace(/ \[[0-9a-f]{4}\]$/, ''), dd = nn ? d : d.replace(/ \[[0-9a-f]{4}:[0-9a-f]{4}\]/, '');
      const ativo = drv && (HWMOD[drv] ? sh.hw.mods[drv] : true);
      let l = `${s} ${cc}: ${dd}\n`;
      if (v) l += `\tSubsystem: ASUSTeK Computer Inc. Device 8694\n\tFlags: bus master, fast devsel, latency 0, IRQ ${{ '00:02.0': 131, '00:14.0': 125, '00:17.0': 126, '00:1f.3': 132, '00:1f.6': 130, '03:00.0': 16 }[s] || 0}\n`;
      if ((k || v) && drv) { if (!v) l += '\tSubsystem: ASUSTeK Computer Inc. Device 8694\n'; if (ativo) l += `\tKernel driver in use: ${drv}\n`; l += `\tKernel modules: ${mods}\n`; }
      return l;
    }).join('') };
  }
  CMD.udevadm = (sh, a) => {
    const sub = a[1];
    if (sub === 'info') {
      const kn = a.indexOf('-n'), dev = kn >= 0 ? a[kn + 1] : a.slice(2).find(x => x.startsWith('/dev/'));
      const p = dev && resolver(sh, dev.startsWith('/') ? dev : '/dev/' + dev), f = p && sh.fs[p];
      if (!f || !f.dispositivo) return { erro: `Unknown device "${dev}": No such device\n`, status: 4 };
      const nm = p.slice(5), info = { video0: ['/devices/pci0000:00/0000:00:14.0/usb1/1-3/1-3:1.0/video4linux/video0', 'video4linux', 'uvcvideo', 'ID_VENDOR_ID=046d', 'ID_MODEL=C270_HD_WEBCAM'], sdb: ['/devices/pci0000:00/0000:00:14.0/usb1/1-4/1-4:1.0/host6/target6:0:0/6:0:0:0/block/sdb', 'block', 'usb-storage', 'ID_VENDOR=SanDisk', 'ID_MODEL=Ultra_Fit'], sda: ['/devices/pci0000:00/0000:00:17.0/ata1/host0/target0:0:0/0:0:0:0/block/sda', 'block', 'ahci', 'ID_VENDOR=ATA', 'ID_MODEL=Samsung_SSD_870_EVO_500GB'] }[nm.replace(/\d$/, m0 => nm.startsWith('video') ? m0 : '')] || [`/devices/virtual/${nm}`, 'misc', '', '', ''];
      if (a.includes('-q') && a[a.indexOf('-q') + 1] === 'path') return { saida: info[0] + '\n' };
      return { saida: `P: ${info[0]}\nN: ${nm}\nL: 0\nE: DEVPATH=${info[0]}\nE: DEVNAME=${p}\nE: MAJOR=${f.dispositivo.major}\nE: MINOR=${f.dispositivo.minor}\nE: SUBSYSTEM=${info[1]}\n${info[3] ? 'E: ' + info[3] + '\n' : ''}${info[4] ? 'E: ' + info[4] + '\n' : ''}${info[2] ? 'E: ID_USB_DRIVER=' + info[2] + '\n' : ''}` };
    }
    if (sub === 'control' && a.includes('--reload')) return sh._root ? {} : { erro: 'Failed to send reload request: Permission denied\n', status: 1 };
    if (sub === 'trigger') return sh._root ? {} : { erro: 'Failed to write \'change\' to \'/sys/devices/...\': Permission denied\n', status: 1 };
    if (sub === 'monitor') return { saida: 'monitor will print the received events for:\nUDEV - the event which udev sends out after rule processing\nKERNEL - the kernel uevent\n\n(simulador: o monitor fica esperando eventos; plugue/desplugue algo — aqui, carregue/descarregue um módulo e veja o dmesg)\n' };
    return { erro: "udevadm: missing or unknown command\nTry 'udevadm --help' for more information.\n", status: 2 };
  };

  /* Cenário: desktop físico (Ubuntu 22.04). A webcam USB não funciona porque
     uvcvideo está na blacklist; o som está em uso (pulseaudio). */
  function ambiente1011(sh) {
    sh.vm = null;
    const raw = sh.fs.__raw__;
    const F = (p, e) => { raw[p] = { modo: e.dir ? 0o755 : 0o644, dono: 'root', grupo: 'root', mtime: Date.now() - 3 * 86400000, ...e }; };
    const D = p => { const ps = []; for (let x = p; x !== '/' && !raw[x]; x = paiDe(x)) ps.unshift(x); ps.forEach(x => F(x, { dir: true })); };
    sh.hw = { mods: {}, log: [], t: 0, params: {} };
    ['Linux version 5.15.0-113-generic (buildd@lcy02-amd64-072) (gcc (Ubuntu 11.4.0-1ubuntu1~22.04) 11.4.0, GNU ld (GNU Binutils for Ubuntu) 2.38) #123-Ubuntu SMP Mon Jun 10 08:16:17 UTC 2024 (Ubuntu 5.15.0-113.123-generic 5.15.152)',
     'Command line: BOOT_IMAGE=/vmlinuz-5.15.0-113-generic root=UUID=3e6b9f1a-8c42-4d7e-b915-2a0f6c8d4e71 ro quiet splash',
     'DMI: ASUSTeK COMPUTER INC. PRIME B365M-A/PRIME B365M-A, BIOS 2808 03/08/2023',
     'Memory: 16241356K/16655504K available (16393K kernel code, 4398K rwdata)',
     'smpboot: CPU0: Intel(R) Core(TM) i5-9400 CPU @ 2.90GHz (family: 0x6, model: 0x9e, stepping: 0xa)',
     'ACPI: Added _OSI(Linux-Dell-Video)', 'pci 0000:00:1f.6: [8086:15bc] type 00 class 0x020000',
     'ahci 0000:00:17.0: AHCI 0001.0301 32 slots 6 ports 6 Gbps 0x3 impl SATA mode',
     'ata1: SATA link up 6.0 Gbps (SStatus 133 SControl 300)', 'sd 0:0:0:0: [sda] 976773168 512-byte logical blocks: (500 GB/466 GiB)', ' sda: sda1 sda2',
     'EXT4-fs (sda2): mounted filesystem with ordered data mode. Opts: (null). Quota mode: none.',
     'usb 1-2: new full-speed USB device number 2 using xhci_hcd', 'usb 1-2: Product: USB Receiver', 'input: Logitech USB Receiver as /devices/pci0000:00/0000:00:14.0/usb1/1-2/1-2:1.0/0003:046D:C52B.0001/input/input5',
     'usb 1-3: new high-speed USB device number 3 using xhci_hcd', 'usb 1-3: New USB device found, idVendor=046d, idProduct=0825, bcdDevice= 0.12', 'usb 1-3: New USB device strings: Mfr=0, Product=0, SerialNumber=2', 'usb 1-3: SerialNumber: 8E3A4B50',
     'usb 1-4: new high-speed USB device number 4 using xhci_hcd', 'usb 1-4: New USB device found, idVendor=0781, idProduct=5583, bcdDevice= 1.00', 'usb 1-4: Product: Ultra Fit', 'usb 1-4: Manufacturer: SanDisk'].forEach(m => hwLog(sh, m));
    Object.keys(HW_BOOT).reverse().forEach(n => { hwCarregar(sh, n); sh.hw.mods[n].refs = HW_BOOT[n]; });
    ['snd_hda_intel 0000:00:1f.3: enabling device (0000 -> 0002)', 'Bluetooth: hci0: Firmware revision 0.0 build 191 week 21 2021', 'i915 0000:00:02.0: [drm] Finished loading DMC firmware i915/kbl_dmc_ver1_04.bin (v1.4)'].forEach(m => hwLog(sh, m));
    /* .ko no disco */
    Object.values(HWMOD).forEach(m => { D(paiDe(m.ko)); F(m.ko, { conteudo: '\x7fELF (módulo do kernel)\n', tam: m.tam }); });
    F(`${KDIR}/modules.dep`, { conteudo: Object.keys(HWMOD).map(n => `${HWMOD[n].ko.slice(KDIR.length + 1)}: ${HWMOD[n].deps.map(d => HWMOD[d].ko.slice(KDIR.length + 1)).join(' ')}`.trimEnd()).join('\n') + '\n' });
    F(`${KDIR}/modules.alias`, { conteudo: '# Aliases extracted from modules themselves.\n' + Object.keys(HWMOD).filter(n => HWMOD[n].alias).map(n => `alias ${HWMOD[n].alias} ${n}`).join('\n') + '\n' });
    D('/etc/modprobe.d'); D('/etc/modules-load.d'); D('/etc/udev/rules.d'); D('/lib/udev/rules.d');
    F('/etc/modprobe.d/blacklist.conf', { conteudo: '# This file lists those modules which we don\'t want to be loaded by\n# alias expansion, usually so some other driver will be loaded for the\n# device instead.\n\n# evbug is a debug tool that should be loaded explicitly\nblacklist evbug\n\n# replaced by e100\nblacklist eepro100\n\n# floppy: não há controladora neste PC\nblacklist floppy\n' });
    F('/etc/modprobe.d/blacklist-webcam.conf', { conteudo: '# Desligado em 03/2025 a pedido da segurança (reunião sem câmera)\nblacklist uvcvideo\n' });
    F('/etc/modprobe.d/alsa-base.conf', { conteudo: '# autoloader aliases\ninstall sound-slot-0 /sbin/modprobe snd-card-0\n\noptions snd-hda-intel power_save=1\n' });
    F('/etc/modules-load.d/modules.conf', { conteudo: '# /etc/modules: kernel modules to load at boot time.\n#\n# This file contains the names of kernel modules that should be loaded\n# at boot time, one per line. Lines beginning with "#" are ignored.\n' });
    F('/etc/modules', { link: '/etc/modules-load.d/modules.conf' });
    F('/lib/udev/rules.d/60-persistent-storage.rules', { conteudo: '# do not edit this file, it will be overwritten on update\n# persistent storage links: /dev/disk/{by-id,by-uuid,by-label,by-path}\nACTION=="remove", GOTO="persistent_storage_end"\nSUBSYSTEM!="block", GOTO="persistent_storage_end"\n...\n' });
    F('/etc/udev/rules.d/70-webcam.rules', { conteudo: '# webcam da sala: link fixo /dev/webcam, grupo video\nSUBSYSTEM=="video4linux", ATTRS{idVendor}=="046d", ATTRS{idProduct}=="0825", SYMLINK+="webcam", GROUP="video", MODE="0660"\n' });
    /* /proc */
    D('/proc');
    F('/proc/cpuinfo', { modo: 0o444, conteudo: [0, 1, 2, 3, 4, 5].map(i => `processor\t: ${i}\nvendor_id\t: GenuineIntel\ncpu family\t: 6\nmodel\t\t: 158\nmodel name\t: Intel(R) Core(TM) i5-9400 CPU @ 2.90GHz\nstepping\t: 10\ncpu MHz\t\t: 2900.000\ncache size\t: 9216 KB\nphysical id\t: 0\nsiblings\t: 6\ncore id\t\t: ${i}\ncpu cores\t: 6\nflags\t\t: fpu vme de pse tsc msr pae mce cx8 apic sep mtrr pge mca cmov pat pse36 clflush dts acpi mmx fxsr sse sse2 ss ht tm pbe syscall nx pdpe1gb rdtscp lm constant_tsc arch_perfmon pebs bts rep_good nopl xtopology nonstop_tsc cpuid aperfmperf pni pclmulqdq dtes64 monitor ds_cpl vmx est tm2 ssse3 sdbg fma cx16 xtpr pdcm pcid sse4_1 sse4_2 x2apic movbe popcnt aes xsave avx f16c rdrand lahf_lm abm 3dnowprefetch avx2 smep bmi2 erms invpcid\nbogomips\t: 5799.77\n`).join('\n') });
    F('/proc/meminfo', { modo: 0o444, conteudo: 'MemTotal:       16241356 kB\nMemFree:         9826432 kB\nMemAvailable:   13502148 kB\nBuffers:          312584 kB\nCached:          3524180 kB\nSwapCached:            0 kB\nActive:          2953012 kB\nInactive:        2864704 kB\nSwapTotal:       2097148 kB\nSwapFree:        2097148 kB\nDirty:               184 kB\nShmem:            412236 kB\n' });
    F('/proc/interrupts', { modo: 0o444, conteudo: '            CPU0       CPU1       CPU2       CPU3       CPU4       CPU5       \n   0:         10          0          0          0          0          0   IO-APIC    2-edge      timer\n   1:          0          0          0          0          0          9   IO-APIC    1-edge      i8042\n   8:          0          0          0          0          1          0   IO-APIC    8-edge      rtc0\n   9:          0          4          0          0          0          0   IO-APIC    9-fasteoi   acpi\n 125:          0      48211          0          0          0          0   PCI-MSI 327680-edge      xhci_hcd\n 126:          0          0      31877          0          0          0   PCI-MSI 376832-edge      ahci[0000:00:17.0]\n 130:          0          0          0      91240          0          0   PCI-MSI 520192-edge      enp0s31f6\n 131:          0          0          0          0     118603          0   PCI-MSI 32768-edge      i915\n 132:          0          0          0          0          0        872   PCI-MSI 514048-edge      snd_hda_intel:card0\nNMI:          3          3          3          3          3          3   Non-maskable interrupts\nLOC:     412044     398112     401987     388760     405321     392004   Local timer interrupts\n' });
    F('/proc/ioports', { modo: 0o444, conteudo: '0000-0cf7 : PCI Bus 0000:00\n  0000-001f : dma1\n  0020-0021 : pic1\n  0040-0043 : timer0\n  0050-0053 : timer1\n  0060-0060 : keyboard\n  0064-0064 : keyboard\n  0070-0077 : rtc0\n  0080-008f : dma page reg\n  00c0-00df : dma2\n  00f0-00ff : fpu\n0cf8-0cff : PCI conf1\n  f000-f03f : 0000:00:02.0\n  f090-f097 : 0000:00:17.0\n    f090-f097 : ahci\n' });
    F('/proc/dma', { modo: 0o444, conteudo: ' 4: cascade\n' });
    F('/proc/version', { modo: 0o444, conteudo: 'Linux version 5.15.0-113-generic (buildd@lcy02-amd64-072) (gcc (Ubuntu 11.4.0-1ubuntu1~22.04) 11.4.0, GNU ld (GNU Binutils for Ubuntu) 2.38) #123-Ubuntu SMP Mon Jun 10 08:16:17 UTC 2024\n' });
    F('/proc/cmdline', { modo: 0o444, conteudo: 'BOOT_IMAGE=/vmlinuz-5.15.0-113-generic root=UUID=3e6b9f1a-8c42-4d7e-b915-2a0f6c8d4e71 ro quiet splash\n' });
    D('/proc/sys/kernel'); F('/proc/sys/kernel/dmesg_restrict', { conteudo: '1\n' });
    /* /sys */
    D('/sys/class/net/enp0s31f6'); D('/sys/class/net/lo'); D('/sys/block/sda'); D('/sys/bus/usb/devices'); D('/sys/bus/pci/devices');
    F('/sys/class/net/enp0s31f6/address', { conteudo: '04:d9:f5:7c:3a:12\n', modo: 0o444 });
    F('/sys/class/net/enp0s31f6/speed', { conteudo: '1000\n', modo: 0o444 });
    F('/sys/class/net/enp0s31f6/operstate', { conteudo: 'up\n', modo: 0o444 });
    F('/sys/class/net/lo/address', { conteudo: '00:00:00:00:00:00\n', modo: 0o444 });
    F('/sys/block/sda/size', { conteudo: '976773168\n', modo: 0o444 });
    F('/sys/block/sda/removable', { conteudo: '0\n', modo: 0o444 });
    PCI_DEVS.forEach(([s]) => F(`/sys/bus/pci/devices/0000:${s}`, { link: `../../../devices/pci0000:00/0000:${s}` }));
    ['1-2', '1-3', '1-4', '1-10'].forEach(u => F(`/sys/bus/usb/devices/${u}`, { link: `../../../devices/pci0000:00/0000:00:14.0/usb1/${u}` }));
    /* /dev */
    D('/dev'); D('/dev/snd'); D('/dev/input');
    [['/dev/sda', 'b', 8, 0, 'disk'], ['/dev/sda1', 'b', 8, 1, 'disk'], ['/dev/sda2', 'b', 8, 2, 'disk'], ['/dev/null', 'c', 1, 3, 'root'], ['/dev/zero', 'c', 1, 5, 'root'], ['/dev/random', 'c', 1, 8, 'root'], ['/dev/urandom', 'c', 1, 9, 'root'], ['/dev/tty0', 'c', 4, 0, 'tty'], ['/dev/ttyS0', 'c', 4, 64, 'dialout'], ['/dev/input/event0', 'c', 13, 64, 'input'], ['/dev/input/mice', 'c', 13, 63, 'input']].forEach(([p, t, ma, mi, g]) => F(p, { dispositivo: { tipo: t, major: ma, minor: mi }, conteudo: '', modo: /null|zero|random/.test(p) ? 0o666 : 0o660, grupo: g }));
    hwSync(sh);
  }

  /* ======================= 101.2: boot, journal, initramfs ==============
     sh.journal = { boots: [{ id, ini(ms), fim(ms), ents: [[ms, prio, ident, pid, msg, kernel?]] }] }
     — o último é o boot atual. sh.initrd = { versão: { mods: [...], mtime } }. */
  const jPRIOS = ['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug'];
  const jMES3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const jDIA3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const jP2 = n => String(n).padStart(2, '0');
  const jDataJ = ms => { const d = new Date(ms); return `${jMES3[d.getMonth()]} ${jP2(d.getDate())} ${jP2(d.getHours())}:${jP2(d.getMinutes())}:${jP2(d.getSeconds())}`; };
  const jDataLonga = ms => { const d = new Date(ms); return `${jDIA3[d.getDay()]} ${d.getFullYear()}-${jP2(d.getMonth() + 1)}-${jP2(d.getDate())} ${jP2(d.getHours())}:${jP2(d.getMinutes())}:${jP2(d.getSeconds())} -03`; };
  const jNomeHostJ = sh => ((sh.fs.__raw__['/etc/hostname'] || {}).conteudo || 'srv01\n').trim();
  function jPrioDe(x) {
    if (x == null) return null;
    const um = y => /^\d$/.test(y) ? +y : jPRIOS.indexOf(y);
    if (x.includes('..')) { const [a, b] = x.split('..'); return [um(a), um(b)]; }
    const v = um(x); return v < 0 ? null : [0, v];
  }
  function jQuandoDe(txt, agora) {
    if (!txt) return null;
    const d = new Date(agora); d.setSeconds(0, 0);
    if (txt === 'today') { d.setHours(0, 0); return +d; }
    if (txt === 'yesterday') { d.setHours(0, 0); return +d - 86400000; }
    if (txt === 'now') return agora;
    let m = txt.match(/^-?(\d+)\s*(min|m|h|hour|hours|d|day|days)\s*(ago)?$/);
    if (m) return agora - (+m[1]) * ({ min: 60, m: 60, h: 3600, hour: 3600, hours: 3600, d: 86400, day: 86400, days: 86400 }[m[2]]) * 1000;
    m = txt.match(/^(?:(\d{4})-(\d\d)-(\d\d))?\s*(?:(\d\d):(\d\d)(?::(\d\d))?)?$/);
    if (m && (m[1] || m[4])) { const r = new Date(agora); if (m[1]) r.setFullYear(+m[1], +m[2] - 1, +m[3]); r.setHours(m[4] ? +m[4] : 0, m[5] ? +m[5] : 0, m[6] ? +m[6] : 0, 0); return +r; }
    return NaN;
  }
  CMD.journalctl = (sh, a) => {
    const J = sh.journal;
    if (!J) return { saida: '-- No entries --\n' };
    const args = a.slice(1);
    let boot = null, kern = false, prio = null, unidades = [], n = null, rev = false, since = null, until = null, lista = false, disk = false, fim = false, segue = false, grep = null, saidaFmt = 'short';
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      const val = () => { const m = x.match(/^--?[\w-]+=(.*)$/); return m ? m[1] : args[++i]; };
      if (x === '-b' || x === '--boot') { boot = (args[i + 1] && /^(-?\d+|[0-9a-f]{32})$/.test(args[i + 1])) ? args[++i] : '0'; }
      else if (/^-b-?\d+$/.test(x)) boot = x.slice(2);
      else if (x.startsWith('--boot=')) boot = x.slice(7);
      else if (x === '-k' || x === '--dmesg') { kern = true; if (boot == null) boot = '0'; }
      else if (x === '-p' || x.startsWith('--priority')) prio = jPrioDe(val());
      else if (/^-p\S+$/.test(x)) prio = jPrioDe(x.slice(2));
      else if (x === '-u' || x.startsWith('--unit')) unidades.push(val().replace(/\.service$/, ''));
      else if (x === '-n' || x.startsWith('--lines')) n = +val();
      else if (/^-n\d+$/.test(x)) n = +x.slice(2);
      else if (x === '-r' || x === '--reverse') rev = true;
      else if (x === '-S' || x.startsWith('--since')) since = val();
      else if (x === '-U' || x.startsWith('--until')) until = val();
      else if (x === '--list-boots') lista = true;
      else if (x === '--disk-usage') disk = true;
      else if (x === '-e' || x === '--pager-end') { fim = true; }
      else if (x === '-f' || x === '--follow') segue = true;
      else if (x === '-g' || x.startsWith('--grep')) grep = val();
      else if (x === '-o' || x.startsWith('--output')) saidaFmt = val();
      else if (x === '-x' || x === '--catalog' || x === '--no-pager' || x === '-a' || x === '--all' || x === '-q') {}
      else if (x === '-xe' || x === '-ex') fim = true;
      else return { erro: `journalctl: unrecognized option '${x}'\n`, status: 1 };
    }
    const nb = J.boots.length;
    if (lista) return { saida: J.boots.map((b, i) => `${String(i - nb + 1).padStart(3)} ${b.id} ${jDataLonga(b.ini)}—${jDataLonga(b.fim)}`).join('\n') + '\n' };
    if (disk) return { saida: 'Archived and active journals take 48.0M in the file system.\n' };
    let boots = J.boots.map((b, i) => [b, i]);
    if (boot != null) {
      let idx;
      if (/^[0-9a-f]{32}$/.test(boot)) idx = J.boots.findIndex(b => b.id === boot);
      else { const k = +boot; idx = k <= 0 ? nb - 1 + k : k - 1; }
      if (idx < 0 || idx >= nb) return { erro: `Data from the specified boot (${boot}) is not available: No such boot ID in journal\n`, status: 1 };
      boots = [[J.boots[idx], idx]];
    }
    const agora = Date.now(), t0 = jQuandoDe(since, agora), t1 = jQuandoDe(until, agora);
    if (Number.isNaN(t0) || Number.isNaN(t1)) return { erro: `Failed to parse timestamp: ${Number.isNaN(t0) ? since : until}\n`, status: 1 };
    const host = jNomeHostJ(sh);
    let linhas = [];
    boots.forEach(([b, bi]) => {
      let ents = b.ents.filter(e => {
        if (kern && !e[5]) return false;
        if (prio && (e[1] < prio[0] || e[1] > prio[1])) return false;
        if (unidades.length && !unidades.some(u => e[6] === u || e[2] === u)) return false;
        if (t0 != null && e[0] < t0) return false;
        if (t1 != null && e[0] > t1) return false;
        if (grep && !new RegExp(grep, /[A-Z]/.test(grep) ? '' : 'i').test(e[4])) return false;
        return true;
      });
      if (!ents.length) return;
      if (boots.length > 1 && linhas.length) linhas.push(`-- Boot ${b.id} --`);
      ents.forEach(e => {
        let l;
        if (saidaFmt === 'short-monotonic') l = `[${((e[0] - b.ini) / 1000).toFixed(6).padStart(12)}] ${host} ${e[2]}${e[3] ? `[${e[3]}]` : ''}: ${e[4]}`;
        else if (saidaFmt === 'cat') l = e[4];
        else if (saidaFmt === 'verbose') l = `${jDataLonga(e[0])} [s=0;i=1]\n    _BOOT_ID=${b.id}\n    PRIORITY=${e[1]}\n    SYSLOG_IDENTIFIER=${e[2]}\n    MESSAGE=${e[4]}`;
        else l = `${jDataJ(e[0])} ${host} ${e[2]}${e[3] ? `[${e[3]}]` : ''}: ${e[4]}`;
        linhas.push(l);
      });
    });
    if (!linhas.length) return { saida: '-- No entries --\n' };
    if (rev) linhas.reverse();
    if (n != null || segue) linhas = linhas.slice(-(n ?? 10));
    else if (fim) linhas = linhas.slice(-1000);
    return { saida: linhas.join('\n') + '\n' + (segue ? '(simulador: o -f continuaria mostrando novas linhas até Ctrl+C)\n' : '') };
  };

  CMD['systemd-analyze'] = (sh, a) => {
    const sub = a[1] || 'time', B = sh.bootInfo;
    if (!B) return { erro: 'Bootup is not yet finished (org.freedesktop.systemd1.Manager.FinishTimestampMonotonic=0).\n', status: 1 };
    if (sub === 'time') return { saida: `Startup finished in ${B.fw}s (firmware) + ${B.loader}s (loader) + ${B.kernel}s (kernel) + ${B.initrd}s (initrd) + ${B.user}s (userspace) = ${B.total}s \ngraphical.target reached after ${(B.user - 0.035).toFixed(3)}s in userspace\n` };
    if (sub === 'blame') return { saida: B.blame.map(([t, u]) => `${t.padStart(8)} ${u}`).join('\n') + '\n' };
    if (sub === 'critical-chain') return { saida: 'The time when unit became active or started is printed after the "@" character.\nThe time the unit took to start is printed after the "+" character.\n\ngraphical.target @21.355s\n└─multi-user.target @21.354s\n  └─postfix.service @20.112s +1.241s\n    └─network-online.target @20.101s\n      └─NetworkManager-wait-online.service @3.987s +16.113s\n        └─NetworkManager.service @3.401s +580ms\n          └─dbus.service @3.398s\n            └─basic.target @3.389s\n              └─sockets.target @3.388s\n                └─sysinit.target @3.370s\n                  └─systemd-timesyncd.service @3.102s +267ms\n                    └─systemd-tmpfiles-setup.service @3.011s +85ms\n                      └─local-fs.target @3.005s\n' };
    return { erro: `Unknown command verb '${sub}'.\n`, status: 1 };
  };

  /* initramfs */
  const jINITRD_BASE = ['.', 'bin', 'conf', 'conf/arch.conf', 'conf/initramfs.conf', 'etc', 'etc/fstab', 'etc/modprobe.d', 'etc/udev/udev.conf', 'init', 'lib', 'lib/modules', 'run', 'sbin', 'scripts', 'scripts/init-top', 'scripts/local', 'scripts/local-premount', 'scripts/local-top', 'usr/bin/busybox', 'usr/bin/kmod', 'usr/bin/udevadm', 'usr/lib/systemd/systemd-udevd', 'usr/sbin/modprobe', 'usr/sbin/fsck', 'usr/sbin/fsck.ext4', 'usr/sbin/lvm', 'usr/sbin/cryptsetup'];
  const jINITRD_MODS0 = ['ahci', 'libahci', 'nvme', 'nvme_core', 'ext4', 'jbd2', 'mbcache', 'crc32c_generic', 'dm_mod', 'dm_crypt', 'xhci_pci', 'usbhid', 'hid_generic', 'sd_mod'];
  const jMOD_DIRS = { ahci: 'drivers/ata', libahci: 'drivers/ata', nvme: 'drivers/nvme/host', nvme_core: 'drivers/nvme/host', ext4: 'fs/ext4', jbd2: 'fs/jbd2', mbcache: 'fs', crc32c_generic: 'crypto', dm_mod: 'drivers/md', dm_crypt: 'drivers/md', xhci_pci: 'drivers/usb/host', usbhid: 'drivers/hid/usbhid', hid_generic: 'drivers/hid', sd_mod: 'drivers/scsi', e1000e: 'drivers/net/ethernet/intel/e1000e', igb: 'drivers/net/ethernet/intel/igb', raid1: 'drivers/md', bcache: 'drivers/md/bcache', megaraid_sas: 'drivers/scsi/megaraid', vfio_pci: 'drivers/vfio/pci', i915: 'drivers/gpu/drm/i915', xfs: 'fs/xfs', btrfs: 'fs/btrfs', dummy: 'drivers/net' };
  const jKversoes = sh => kernelsBoot(sh).map(p => p.replace('/boot/vmlinuz-', ''));
  CMD.lsinitramfs = (sh, a) => {
    const arq = a.filter(x => !x.startsWith('-'))[1];
    if (!arq) return { erro: 'Usage: lsinitramfs [-l] initramfs-file...\n', status: 1 };
    const p = resolver(sh, arq), f = sh.fs[p];
    if (!f) return { erro: `${arq}: No such file or directory\n`, status: 1 };
    const k = (p.match(/initrd\.img-(.+)$/) || [])[1];
    const ir = sh.initrd && sh.initrd[k];
    if (!ir) return { erro: `${arq}: not an initramfs image\n`, status: 1 };
    const mods = ir.mods.map(m => `usr/lib/modules/${k}/kernel/${jMOD_DIRS[m] || 'drivers/misc'}/${m}.ko`);
    return { saida: jINITRD_BASE.concat([`usr/lib/modules/${k}`, `usr/lib/modules/${k}/modules.dep`], mods).join('\n') + '\n' };
  };
  function jGerarInitrd(sh, k) {
    const extra = (((sh.fs['/etc/initramfs-tools/modules'] || {}).conteudo) || '').split('\n').map(l => l.trim().split(/\s+/)[0]).filter(x => x && !x.startsWith('#')).map(x => x.replace(/-/g, '_'));
    sh.initrd[k] = { mods: [...new Set(jINITRD_MODS0.concat(extra))], mtime: Date.now() };
    const raw = sh.fs.__raw__, ant = raw['/boot/initrd.img-' + k] || {};
    raw['/boot/initrd.img-' + k] = { conteudo: '', tam: (ant.tam || 70000000) + extra.length * 210000, modo: 0o644, dono: 'root', grupo: 'root', mtime: Date.now() };
  }
  CMD['update-initramfs'] = (sh, a) => {
    const args = a.slice(1), op = args.find(x => /^-[ucd]$/.test(x));
    const ki = args.indexOf('-k'), kv = ki >= 0 ? args[ki + 1] : null;
    if (!op) return { erro: 'Usage: update-initramfs {-c|-d|-u} [-k version] [-v] [-b directory]\n\nOptions:\n -k version\tSpecify kernel version or \'all\'\n -c\t\tCreate a new initramfs\n -u\t\tUpdate an existing initramfs\n -d\t\tRemove an existing initramfs\n', status: 2 };
    if (!sh._root) return { erro: 'update-initramfs: failed for /boot/initrd.img (permission denied)\n', status: 1 };
    sh.initrd = sh.initrd || {};
    const todas = jKversoes(sh);
    let alvo;
    if (kv === 'all') alvo = op === '-c' ? todas : todas.filter(k => sh.fs.__raw__['/boot/initrd.img-' + k]);
    else if (kv) alvo = [kv];
    else alvo = op === '-c' ? [] : [todas[0]];
    if (op === '-c' && !kv) return { erro: 'update-initramfs: -c requires -k\n', status: 1 };
    let s = '', e = '';
    for (const k of alvo) {
      if (!todas.includes(k)) { e += `update-initramfs: ${k} has no modules directory /lib/modules/${k}\n`; continue; }
      if (op === '-d') { delete sh.fs.__raw__['/boot/initrd.img-' + k]; delete sh.initrd[k]; s += `update-initramfs: Deleting /boot/initrd.img-${k}\n`; continue; }
      if (op === '-u' && !sh.fs.__raw__['/boot/initrd.img-' + k]) { e += `update-initramfs: /boot/initrd.img-${k} does not exist. Cannot update.\n`; continue; }
      s += `update-initramfs: Generating /boot/initrd.img-${k}\n`;
      jGerarInitrd(sh, k);
    }
    return { saida: s, erro: e, status: e && !s ? 1 : 0 };
  };
  CMD.mkinitramfs = (sh, a) => {
    const oi = a.indexOf('-o'), out = oi >= 0 ? a[oi + 1] : null, k = a.filter((x, i) => !x.startsWith('-') && i > 0 && a[i - 1] !== '-o')[0] || jKversoes(sh)[0];
    if (!out) return { erro: 'Usage: mkinitramfs [option]... -o outfile [version]\n', status: 1 };
    if (!sh._root && !podeGravar(sh, resolver(sh, out))) return { erro: `mkinitramfs: ${out}: Permission denied\n`, status: 1 };
    sh.initrd = sh.initrd || {};
    jGerarInitrd(sh, k);
    sh.fs[resolver(sh, out)] = { ...sh.fs.__raw__['/boot/initrd.img-' + k] };
    return {};
  };
  CMD.dracut = (sh, a) => ({ erro: 'bash: dracut: command not found (no Ubuntu o equivalente é update-initramfs; o dracut é o gerador do RHEL/Fedora: dracut -f)\n', status: 127 });

  /* Cenário: servidor Ubuntu 22.04 (UEFI) após um boot problemático (o anterior)
     e um boot atual lento. GRUB do 102.2, kernel 6.8.0-31. */
  function ambiente1012(sh) {
    ambiente1022(sh);
    const raw = sh.fs.__raw__, K = '6.8.0-31-generic', KOLD = '6.5.0-41-generic';
    const F = (p, e) => { raw[p] = { modo: e.dir ? 0o755 : 0o644, dono: 'root', grupo: 'root', mtime: Date.now() - 86400000, ...e }; };
    const D = p => { const ps = []; for (let x = p; x !== '/' && !raw[x]; x = paiDe(x)) ps.unshift(x); ps.forEach(x => F(x, { dir: true })); };
    F('/etc/hostname', { conteudo: 'srv01\n' });
    const cmdline = `BOOT_IMAGE=/boot/vmlinuz-${K} root=UUID=${uuidRaiz(sh)} ro quiet splash vt.handoff=7`;
    D('/proc'); F('/proc/cmdline', { conteudo: cmdline + '\n', modo: 0o444 });
    F('/proc/version', { conteudo: `Linux version ${K} (buildd@lcy02-amd64-080) (x86_64-linux-gnu-gcc-12 (Ubuntu 12.3.0-1ubuntu1~22.04) 12.3.0, GNU ld (GNU Binutils for Ubuntu) 2.38) #31~22.04.1-Ubuntu SMP PREEMPT_DYNAMIC Wed Apr 17 15:56:49 UTC 2024\n`, modo: 0o444 });
    D('/sys/firmware/efi/efivars'); F('/sys/firmware/efi/fw_platform_size', { conteudo: '64\n', modo: 0o444 });
    D('/lib/modules/' + K); D('/lib/modules/' + KOLD);
    D('/etc/initramfs-tools/conf.d'); D('/etc/initramfs-tools/hooks'); D('/etc/initramfs-tools/scripts');
    F('/etc/initramfs-tools/initramfs.conf', { conteudo: '#\n# initramfs.conf\n# Configuration file for mkinitramfs(8). See initramfs.conf(5).\n#\n\n# MODULES: [ most | netboot | dep | list ]\n#\n# most - Add most filesystem and all harddrive drivers.\n# dep - Try and guess which modules to load.\n\nMODULES=most\n\n# COMPRESS: [ gzip | bzip2 | lz4 | lzma | lzop | xz | zstd ]\nCOMPRESS=zstd\n' });
    F('/etc/initramfs-tools/modules', { conteudo: '# List of modules that you want to include in your initramfs.\n# They will be loaded at boot time in the order below.\n#\n# Syntax:  module_name [args ...]\n#\n# You must run update-initramfs(8) to effect this change.\n#\n# Examples:\n#\n# raid1\n# sd_mod\n' });
    sh.initrd = {}; [K, KOLD].forEach(k => { sh.initrd[k] = { mods: jINITRD_MODS0.slice(), mtime: Date.now() - 10 * 86400000 }; raw['/boot/initrd.img-' + k].mtime = Date.now() - 10 * 86400000; });
    F('/etc/fstab', { conteudo: `# /etc/fstab: static file system information.\n#\n# <file system> <mount point>   <type>  <options>       <dump>  <pass>\nUUID=${uuidRaiz(sh)} /               ext4    errors=remount-ro 0       1\nUUID=4A1C-77E2  /boot/efi       vfat    umask=0077      0       1\n/swapfile       none            swap    sw              0       0\n# disco de dados (corrigido ontem: UUID errado, agora com nofail)\nUUID=8b1e4c2a-5d3f-4e7a-9c60-1f2a3b4c5d6e /dados ext4 defaults,nofail 0 2\n` });
    /* journal: boot -1 (problemático, há 1 dia) e boot 0 (atual, hoje cedo) */
    const agora = Date.now(), ini0 = agora - 3 * 3600000, ini1 = agora - 27 * 3600000, fim1 = ini1 + 40 * 60000;
    const kmsg = (k, kl) => [`Linux version ${k} (buildd@lcy02-amd64-080) (x86_64-linux-gnu-gcc-12 (Ubuntu 12.3.0-1ubuntu1~22.04) 12.3.0, GNU ld (GNU Binutils for Ubuntu) 2.38) #31~22.04.1-Ubuntu SMP PREEMPT_DYNAMIC Wed Apr 17 15:56:49 UTC 2024 (Ubuntu ${k.replace('-generic', '')}.31~22.04.1-generic 6.8.1)`,
      `Command line: BOOT_IMAGE=/boot/vmlinuz-${k} root=UUID=${uuidRaiz(sh)} ro ${kl}`,
      'efi: EFI v2.7 by American Megatrends', 'efi: ACPI=0x8b7fe000 ACPI 2.0=0x8b7fe014 SMBIOS=0x8c0f7000 ESRT=0x8d2fa018 MEMATTR=0x87d3f018',
      'secureboot: Secure boot enabled', 'DMI: Dell Inc. PowerEdge T150/0C3J8P, BIOS 1.10.2 02/26/2024', 'Memory: 32563740K/33363156K available',
      `Kernel command line: BOOT_IMAGE=/boot/vmlinuz-${k} root=UUID=${uuidRaiz(sh)} ro ${kl}`,
      'Unpacking initramfs...', 'Freeing initrd memory: 70124K', 'Run /init as init process', 'ahci 0000:00:17.0: AHCI 0001.0301 32 slots 8 ports 6 Gbps 0xff impl SATA mode',
      'sd 0:0:0:0: [sda] 937703088 512-byte logical blocks: (480 GB/447 GiB)', ' sda: sda1 sda2', 'EXT4-fs (sda2): mounted filesystem ${uuidRaiz(sh)} ro with ordered data mode. Quota mode: none.',
      'Run /sbin/init as init process', 'EXT4-fs (sda2): re-mounted ${uuidRaiz(sh)} r/w. Quota mode: none.'];
    const ents = (ini, k, falha) => {
      const L = []; let t = ini + 4500;
      const add = (dt, prio, ident, pid, msg, kern, unit) => { t += dt; L.push([t, prio, ident, pid, msg, kern || false, unit || null]); };
      kmsg(k, 'quiet splash vt.handoff=7').forEach((m, i) => add(i === 0 ? 0 : 180, i < 8 ? 5 : 6, 'kernel', 0, m, true));
      add(300, 6, 'systemd', 1, 'systemd 249.11-0ubuntu3.12 running in system mode (+PAM +AUDIT +SELINUX +APPARMOR +IMA +SMACK +SECCOMP +GCRYPT +GNUTLS +OPENSSL +ACL +BLKID +CURL +ELFUTILS +FIDO2 +IDN2 -IDN +IPTC +KMOD +LIBCRYPTSETUP +LIBFDISK +PCRE2 -PWQUALITY -P11KIT -QRENCODE +BZIP2 +LZ4 +XZ +ZLIB +ZSTD -XKBCOMMON +UTMP +SYSVINIT default-hierarchy=unified)');
      add(20, 6, 'systemd', 1, 'Detected architecture x86-64.');
      add(30, 6, 'systemd', 1, 'Hostname set to <srv01>.');
      add(900, 6, 'systemd', 1, 'Started Journal Service.', false, 'systemd-journald');
      add(400, 6, 'systemd-fsck', 512, '/dev/sda1: 12 files, 1534/130812 clusters', false, 'systemd-fsck@dev-disk-by\\x2duuid-4A1C\\x2d77E2');
      if (falha) {
        add(90000, 3, 'systemd', 1, 'dev-disk-by\\x2duuid-8b1e4c2a\\x2d5d3f\\x2d4e7a\\x2d9c60\\x2d1f2a3b4c5d6f.device: Job dev-disk-by\\x2duuid-8b1e4c2a\\x2d5d3f\\x2d4e7a\\x2d9c60\\x2d1f2a3b4c5d6f.device/start timed out.', false, 'dados.mount');
        add(10, 3, 'systemd', 1, 'Timed out waiting for device /dev/disk/by-uuid/8b1e4c2a-5d3f-4e7a-9c60-1f2a3b4c5d6f.', false, 'dados.mount');
        add(10, 3, 'systemd', 1, 'Dependency failed for /dados.', false, 'dados.mount');
        add(10, 3, 'systemd', 1, 'Dependency failed for Local File Systems.', false, 'local-fs.target');
        add(10, 5, 'systemd', 1, 'local-fs.target: Job local-fs.target/start failed with result \'dependency\'.', false, 'local-fs.target');
        add(10, 5, 'systemd', 1, 'local-fs.target: Triggering OnFailure= dependencies.', false, 'local-fs.target');
        add(400, 6, 'systemd', 1, 'Started Emergency Shell.', false, 'emergency.service');
        add(10, 6, 'systemd', 1, 'Reached target Emergency Mode.', false, 'emergency.target');
        add(1500000, 5, 'sudo', 0, 'root : TTY=tty1 ; PWD=/root ; USER=root ; COMMAND=/usr/bin/nano /etc/fstab');
        add(600000, 6, 'systemd', 1, 'Stopped target Emergency Mode.');
        add(5000, 6, 'systemd-shutdown', 1, 'Syncing filesystems and block devices.');
        return L;
      }
      add(300, 6, 'systemd', 1, 'Mounting /dados...', false, 'dados.mount');
      add(250, 6, 'kernel', 0, 'EXT4-fs (sdb1): mounted filesystem 8b1e4c2a-5d3f-4e7a-9c60-1f2a3b4c5d6e r/w with ordered data mode. Quota mode: none.', true);
      add(5, 6, 'systemd', 1, 'Mounted /dados.', false, 'dados.mount');
      add(30, 6, 'systemd', 1, 'Reached target Local File Systems.', false, 'local-fs.target');
      add(600, 6, 'systemd', 1, 'Starting Network Manager...', false, 'NetworkManager');
      add(580, 6, 'NetworkManager', 802, '<info>  [1734858081.1234] NetworkManager (version 1.36.6) is starting...', false, 'NetworkManager');
      add(500, 4, 'NetworkManager', 802, '<warn>  [1734858081.6402] device (eno2): carrier: link connected, but no DHCP offer (no cable on switch port?)', false, 'NetworkManager');
      add(15600, 4, 'systemd', 1, 'NetworkManager-wait-online.service: start operation took 16.113s', false, 'NetworkManager-wait-online');
      add(20, 6, 'systemd', 1, 'Finished Network Manager Wait Online.', false, 'NetworkManager-wait-online');
      add(1200, 6, 'systemd', 1, 'Started The Postfix Mail Transport Agent.', false, 'postfix');
      add(80, 6, 'systemd', 1, 'Reached target Multi-User System.');
      add(10, 6, 'systemd', 1, 'Reached target Graphical Interface.');
      add(30, 6, 'systemd', 1, `Startup finished in 4.512s (firmware) + 3.201s (loader) + 2.118s (kernel) + 6.704s (initrd) + 21.390s (userspace) = 37.926s.`);
      add(3600000, 3, 'smartd', 911, 'Device: /dev/sdb [SAT], 8 Currently unreadable (pending) sectors', false, 'smartd');
      add(900000, 6, 'sshd', 1450, 'Accepted publickey for aluno from 192.168.1.40 port 51022 ssh2: ED25519 SHA256:Wq3v...', false, 'ssh');
      return L;
    };
    const b1 = { id: 'c41f87a20b9e4d1a8e3f5b6c7d8e9f01', ini: ini1, fim: fim1, ents: ents(ini1, K, true) };
    const b2 = { id: '7e2a9d4b1c3f4e5a9b8c7d6e5f4a3b2c', ini: ini0, fim: agora, ents: ents(ini0, K, false) };
    const bOld = { id: '0a1b2c3d4e5f60718293a4b5c6d7e8f9', ini: agora - 9 * 86400000, fim: agora - 2 * 86400000, ents: ents(agora - 9 * 86400000, KOLD, false).slice(0, 30) };
    sh.journal = { boots: [bOld, b1, b2] };
    /* dmesg = mensagens de kernel do boot atual */
    sh.hw = { mods: {}, log: b2.ents.filter(e => e[5]).map(e => [(e[0] - ini0) / 1000 - 4.4, e[4]]), t: 999, params: {} };
    sh.bootInfo = { total: '37.926', fw: '4.512', loader: '3.201', kernel: '2.118', initrd: '6.704', user: '21.390', blame: [['16.113s', 'NetworkManager-wait-online.service'], ['3.882s', 'snapd.seeded.service'], ['2.904s', 'snapd.service'], ['1.241s', 'postfix@-.service'], ['1.102s', 'dev-sda2.device'], ['982ms', 'apt-daily-upgrade.service'], ['742ms', 'systemd-udev-settle.service'], ['580ms', 'NetworkManager.service'], ['412ms', 'smartd.service'], ['390ms', 'accounts-daemon.service'], ['267ms', 'systemd-timesyncd.service'], ['231ms', 'dados.mount'], ['198ms', 'ssh.service'], ['85ms', 'systemd-tmpfiles-setup.service']] };
    /* /var/log */
    D('/var/log/journal/' + 'a3f9c2d17b4e4f0d9e1c8b2a6d5f4e3c'); D('/var/log/apt'); D('/var/log/installer');
    const txt = (b, f) => b.ents.filter(f).map(e => `${jDataJ(e[0])} srv01 ${e[2]}${e[3] ? `[${e[3]}]` : ''}: ${e[4]}`).join('\n') + '\n';
    F('/var/log/syslog', { conteudo: txt(b2, () => true), grupo: 'adm', modo: 0o640, dono: 'syslog' });
    F('/var/log/syslog.1', { conteudo: txt(b1, () => true), grupo: 'adm', modo: 0o640, dono: 'syslog' });
    F('/var/log/kern.log', { conteudo: txt(b2, e => e[5]), grupo: 'adm', modo: 0o640, dono: 'syslog' });
    F('/var/log/auth.log', { conteudo: txt(b2, e => e[2] === 'sshd' || e[2] === 'sudo'), grupo: 'adm', modo: 0o640, dono: 'syslog' });
    F('/var/log/boot.log', { conteudo: '------------ Tue Dec 22 08:01:04 -03 2026 ------------\n[  OK  ] Finished Load Kernel Module drm.\n[  OK  ] Mounted /dados.\n[  OK  ] Reached target Local File Systems.\n[  OK  ] Started Network Manager.\n         Starting Network Manager Wait Online...\n[  OK  ] Finished Network Manager Wait Online.\n[  OK  ] Started The Postfix Mail Transport Agent.\n[  OK  ] Reached target Multi-User System.\n', modo: 0o600 });
    F('/var/log/dmesg', { conteudo: sh.hw.log.map(([t, m]) => `[${t.toFixed(6).padStart(12)}] kernel: ${m}`).join('\n') + '\n', grupo: 'adm', modo: 0o640 });
    F('/var/log/wtmp', { conteudo: '', tam: 38400, grupo: 'utmp', modo: 0o664 });
    F('/var/log/apt/history.log', { conteudo: 'Start-Date: 2026-12-10  03:12:44\nCommandline: apt-get -y upgrade\nUpgrade: linux-image-generic-hwe-22.04:amd64 (6.5.0.41.41~22.04.21, 6.8.0-31.31~22.04.1)\nEnd-Date: 2026-12-10  03:14:10\n' });
  }

  /* ======================= 101.3: targets, runlevels, shutdown ==========
     sh.sysd = { atual, ant (runlevel anterior ou 'N'), agendado: {ms, tipo, msg} | null,
     boots, avisos }. O alvo padrão é o LINK /etc/systemd/system/default.target.
     Desligar/reiniciar "reinicia" o shell simulado: volta ao alvo padrão. */
  const TGT_RL = { 'poweroff.target': '0', 'rescue.target': '1', 'multi-user.target': '3', 'graphical.target': '5', 'reboot.target': '6', 'emergency.target': 'S' };
  const RL_TGT = { 0: 'poweroff.target', 1: 'rescue.target', s: 'rescue.target', S: 'rescue.target', single: 'rescue.target', 2: 'multi-user.target', 3: 'multi-user.target', 4: 'multi-user.target', 5: 'graphical.target', 6: 'reboot.target' };
  const TGT_DESC = { 'graphical.target': 'Graphical Interface', 'multi-user.target': 'Multi-User System', 'rescue.target': 'Rescue Mode', 'emergency.target': 'Emergency Mode', 'basic.target': 'Basic System', 'sysinit.target': 'System Initialization', 'local-fs.target': 'Local File Systems', 'network.target': 'Network', 'network-online.target': 'Network is Online', 'sockets.target': 'Socket Units', 'timers.target': 'Timer Units', 'paths.target': 'Path Units', 'swap.target': 'Swaps', 'getty.target': 'Login Prompts', 'poweroff.target': 'System Power Off', 'reboot.target': 'System Reboot', 'halt.target': 'System Halt' };
  /* serviço: [descrição, alvo mínimo em que roda] */
  const TGT_SERV = { 'gdm.service': ['GNOME Display Manager', 'graphical.target'], 'ssh.service': ['OpenBSD Secure Shell server', 'multi-user.target'], 'cron.service': ['Regular background program processing daemon', 'multi-user.target'], 'acpid.service': ['ACPI event daemon', 'multi-user.target'], 'NetworkManager.service': ['Network Manager', 'multi-user.target'], 'cups.service': ['CUPS Scheduler', 'multi-user.target'], 'rsyslog.service': ['System Logging Service', 'multi-user.target'], 'systemd-journald.service': ['Journal Service', 'sysinit.target'], 'rescue.service': ['Rescue Shell', 'rescue.target'], 'emergency.service': ['Emergency Shell', 'emergency.target'] };
  const NIVEL = { 'emergency.target': 0, 'rescue.target': 1, 'multi-user.target': 2, 'graphical.target': 3 };
  const tgtAtivos = t => {
    const n = NIVEL[t] ?? 3;
    if (t === 'emergency.target') return ['emergency.target'];
    const l = ['sysinit.target', 'local-fs.target', 'swap.target', 'basic.target', 'sockets.target', 'timers.target', 'paths.target'];
    if (n === 1) return l.concat(['rescue.target']);
    l.push('network.target', 'network-online.target', 'getty.target', 'multi-user.target');
    if (n >= 3) l.push('graphical.target');
    return l;
  };
  const servAtivo = (sh, s) => { const t = TGT_SERV[s]; if (!t) return false; const at = sh.sysd.atual; if (t[1] === 'rescue.target' || t[1] === 'emergency.target') return at === t[1]; if (t[1] === 'sysinit.target') return true; if (at === 'emergency.target' || at === 'rescue.target') return false; return (NIVEL[at] ?? 3) >= NIVEL[t[1]]; };
  const lerDefault = sh => { const l = sh.fs.__raw__['/etc/systemd/system/default.target']; return l && l.link ? l.link.split('/').pop() : 'graphical.target'; };
  const resolverAlvo = n => { if (!n) return null; const b = /\.target$/.test(n) ? n : n + '.target'; const m = b.match(/^runlevel(\d)\.target$/); return m ? RL_TGT[m[1]] : b; };
  const dataSysd = ms => { const d = new Date(ms); return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')} -03`; };
  const hostT = sh => ((sh.fs.__raw__['/etc/hostname'] || {}).conteudo || 'srv01\n').trim();
  const broadcast = (sh, de, corpo) => `\nBroadcast message from ${de}@${hostT(sh)} on pts/0 (${dataSysd(Date.now())}):\n\n${corpo}\n\n`;
  function trocarAlvo(sh, t) {
    const rlAnt = TGT_RL[sh.sysd.atual] || 'N';
    sh.sysd.ant = rlAnt; sh.sysd.atual = t;
  }
  /* "liga de novo": volta ao alvo padrão, zera agendamento */
  function religar(sh, tipo) {
    sh.sysd.boots++; sh.sysd.agendado = null; sh.sysd.ultimo = tipo;
    sh.sysd.atual = lerDefault(sh); sh.sysd.ant = 'N';
    return `\n(simulador) *** ${tipo === 'reboot' ? 'O sistema reiniciou' : tipo === 'halt' ? 'O sistema parou (halt) e foi religado no botão' : 'O sistema desligou e foi religado no botão'} — novo boot no alvo padrão: ${sh.sysd.atual} ***\n`;
  }
  function desligarAgora(sh, tipo, quem) {
    if (!sh._root) return { erro: `Failed to ${tipo === 'reboot' ? 'reboot' : tipo === 'halt' ? 'halt' : 'power off'} system via logind: Interactive authentication required.\nFailed to start ${tipo}.target: Interactive authentication required.\nSee system logs and 'systemctl status ${tipo}.target' for details.\n`, status: 1 };
    return { saida: broadcast(sh, 'root', `The system will ${tipo === 'reboot' ? 'reboot' : tipo === 'halt' ? 'halt' : 'power off'} now!`).trimEnd() + '\n' + religar(sh, tipo) };
  }

  function sysdTargets(sh, a) {
    const args = a.slice(1);
    const pos = args.filter(x => !x.startsWith('-'));
    const tipoF = (args.find(x => x.startsWith('--type=')) || '').slice(7) || (args.includes('-t') ? args[args.indexOf('-t') + 1] : null);
    const acao = pos[0] || 'list-units';
    const raiz = () => sh._root;
    const AUTH = v => ({ erro: `Failed to ${v}: Interactive authentication required.\n`, status: 1 });
    if (acao === 'get-default') return { saida: lerDefault(sh) + '\n' };
    if (acao === 'set-default') {
      const t = resolverAlvo(pos[1]);
      if (!t) return { erro: 'Too few arguments.\n', status: 1 };
      if (!TGT_DESC[t]) return { erro: `Failed to set default target: Unit file ${t} does not exist.\n`, status: 1 };
      if (!raiz()) return AUTH('set default target');
      const raw = sh.fs.__raw__, link = '/etc/systemd/system/default.target', ant = raw[link];
      raw[link] = { link: '/lib/systemd/system/' + t, dono: 'root', grupo: 'root', mtime: Date.now() };
      return { erro: (ant ? `Removed ${link}.\n` : '') + `Created symlink ${link} → /lib/systemd/system/${t}.\n` };
    }
    if (['isolate', 'rescue', 'emergency', 'default'].includes(acao)) {
      const t = acao === 'isolate' ? resolverAlvo(pos[1]) : acao === 'default' ? lerDefault(sh) : acao + '.target';
      if (!t) return { erro: 'Too few arguments.\n', status: 1 };
      if (!TGT_DESC[t]) return { erro: `Failed to start ${t}: Unit ${t} not found.\n`, status: 5 };
      if (['basic.target', 'sysinit.target', 'network.target', 'local-fs.target', 'sockets.target', 'timers.target', 'paths.target', 'swap.target', 'getty.target', 'network-online.target'].includes(t)) return { erro: `Failed to start ${t}: Operation refused, unit may not be isolated.\nSee system logs and 'systemctl status ${t}' for details.\n`, status: 1 };
      if (!raiz()) return AUTH(`start ${t}`);
      if (t === 'poweroff.target') return desligarAgora(sh, 'poweroff');
      if (t === 'reboot.target') return desligarAgora(sh, 'reboot');
      if (t === 'halt.target') return desligarAgora(sh, 'halt');
      const antes = TGT_SERV;
      const paravam = Object.keys(antes).filter(s => servAtivo(sh, s));
      trocarAlvo(sh, t);
      const pararam = paravam.filter(s => !servAtivo(sh, s));
      let s = '';
      if (t === 'rescue.target' || t === 'emergency.target') s = broadcast(sh, 'root', `The system is going down to ${t === 'rescue.target' ? 'rescue' : 'emergency'} mode NOW!`).trimEnd() + '\n' + `(simulador) agora no ${t}: só a raiz montada${t === 'rescue.target' ? ' e os serviços básicos' : ' (somente leitura)'}; rede, ssh e interface gráfica parados.\nYou are in ${t === 'rescue.target' ? 'rescue' : 'emergency'} mode. After logging in, type "journalctl -xb" to view\nsystem logs, "systemctl reboot" to reboot, "systemctl default" or "exit"\nto boot into default mode.\n`;
      else if (pararam.length) s = `(simulador) unidades paradas: ${pararam.join(', ')}\n`;
      return { saida: s };
    }
    if (['poweroff', 'reboot', 'halt'].includes(acao)) return desligarAgora(sh, acao);
    if (acao === 'suspend' || acao === 'hibernate') return raiz() ? { saida: `(simulador) o sistema entraria em ${acao === 'suspend' ? 'suspensão (RAM)' : 'hibernação (disco)'} e voltaria ao tocar uma tecla.\n` } : AUTH(acao);
    if (acao === 'list-units' || acao === 'list-unit-files') {
      const at = tgtAtivos(sh.sysd.atual);
      if (tipoF === 'target' || pos.slice(1).some(x => x.endsWith('.target'))) {
        if (acao === 'list-unit-files') {
          const l = Object.keys(TGT_DESC).sort().concat(['runlevel0.target', 'runlevel1.target', 'runlevel2.target', 'runlevel3.target', 'runlevel4.target', 'runlevel5.target', 'runlevel6.target', 'default.target']).sort();
          return { saida: 'UNIT FILE                     STATE    VENDOR PRESET\n' + l.map(n => `${n.padEnd(29)} ${(n === 'default.target' ? 'alias' : /^runlevel/.test(n) ? 'alias' : 'static').padEnd(8)} -\n`).join('') + `\n${l.length} unit files listed.\n` };
        }
        const todos = args.includes('--all') || args.includes('-a');
        const l = (todos ? Object.keys(TGT_DESC) : at).slice().sort();
        return { saida: '  UNIT                   LOAD   ACTIVE   SUB    DESCRIPTION\n' + l.map(n => `  ${n.padEnd(22)} loaded ${(at.includes(n) ? 'active' : 'inactive').padEnd(8)} ${(at.includes(n) ? 'active' : 'dead').padEnd(6)} ${TGT_DESC[n]}\n`).join('') + '\nLOAD   = Reflects whether the unit definition was properly loaded.\nACTIVE = The high-level unit activation state, i.e. generalization of SUB.\nSUB    = The low-level unit activation state, values depend on unit type.\n' + `${l.length} loaded units listed.${todos ? '' : ' Pass --all to see loaded but inactive units, too.'}\nTo show all installed unit files use 'systemctl list-unit-files'.\n` };
      }
      if (tipoF === 'service') {
        const l = Object.keys(TGT_SERV).filter(s => servAtivo(sh, s)).sort();
        return { saida: '  UNIT                     LOAD   ACTIVE SUB     DESCRIPTION\n' + l.map(n => `  ${n.padEnd(24)} loaded active running ${TGT_SERV[n][0]}\n`).join('') + `\n${l.length} loaded units listed.\n` };
      }
      return null;
    }
    if (acao === 'list-dependencies') {
      const t = resolverAlvo(pos[1]) || lerDefault(sh);
      const ok = x => at2.includes(x) ? '●' : '○', at2 = tgtAtivos(sh.sysd.atual);
      if (t === 'graphical.target') return { saida: `graphical.target\n${ok('graphical.target') === '●' ? '●' : '○'} ├─gdm.service\n● ├─systemd-update-utmp-runlevel.service\n${ok('multi-user.target')} └─multi-user.target\n●   ├─acpid.service\n●   ├─cron.service\n●   ├─NetworkManager.service\n●   ├─ssh.service\n●   ├─basic.target\n●   ├─getty.target\n●   └─remote-fs.target\n` };
      if (t === 'multi-user.target') return { saida: 'multi-user.target\n● ├─acpid.service\n● ├─cron.service\n● ├─cups.service\n● ├─NetworkManager.service\n● ├─rsyslog.service\n● ├─ssh.service\n● ├─basic.target\n● ├─getty.target\n● └─remote-fs.target\n' };
      return { saida: `${t}\n● ├─${t === 'rescue.target' ? 'rescue.service' : 'emergency.service'}\n● └─sysinit.target\n` };
    }
    const n = pos[1] || '';
    const ehAlvo = /\.target$/.test(n) || /^runlevel\d$/.test(n), ehServ = TGT_SERV[/\.\w+$/.test(n) ? n : n + '.service'];
    if (['is-active', 'status', 'cat', 'is-enabled', 'start', 'stop', 'restart', 'enable', 'disable'].includes(acao) && (ehAlvo || ehServ)) {
      const u = ehAlvo ? resolverAlvo(n) : (/\.\w+$/.test(n) ? n : n + '.service');
      const ativo = ehAlvo ? tgtAtivos(sh.sysd.atual).includes(u) : servAtivo(sh, u);
      if (acao === 'is-active') return { saida: (ativo ? 'active' : 'inactive') + '\n', status: ativo ? 0 : 3 };
      if (acao === 'is-enabled') return { saida: (ehAlvo ? (u === lerDefault(sh) ? 'indirect' : 'static') : 'enabled') + '\n' };
      if (acao === 'cat' && ehAlvo) return { saida: `# /lib/systemd/system/${u}\n#  SPDX-License-Identifier: LGPL-2.1-or-later\n#\n#  This file is part of systemd.\n\n[Unit]\nDescription=${TGT_DESC[u]}\nDocumentation=man:systemd.special(7)\n${u === 'graphical.target' ? 'Requires=multi-user.target\nWants=display-manager.service\nConflicts=rescue.service rescue.target\nAfter=multi-user.target rescue.service rescue.target display-manager.service\nAllowIsolate=yes\n' : u === 'multi-user.target' ? 'Requires=basic.target\nConflicts=rescue.service rescue.target\nAfter=basic.target rescue.service rescue.target\nAllowIsolate=yes\n' : u === 'rescue.target' ? 'Requires=sysinit.target rescue.service\nAfter=sysinit.target rescue.service\nAllowIsolate=yes\n' : 'AllowIsolate=yes\n'}` };
      if (acao === 'status') {
        const desc = ehAlvo ? TGT_DESC[u] : TGT_SERV[u][0];
        return { saida: `${ativo ? '●' : '○'} ${u} - ${desc}\n     Loaded: loaded (/lib/systemd/system/${u}; ${ehAlvo ? 'static' : 'enabled; vendor preset: enabled'})\n     Active: ${ativo ? `active (${ehAlvo ? 'active' : 'running'}) since ${dataSysd(Date.now() - 3600000)}; 1h ago` : 'inactive (dead)'}\n${ehAlvo ? '       Docs: man:systemd.special(7)\n' : ''}`, status: ativo ? 0 : 3 };
      }
      if (['start', 'stop', 'restart', 'enable', 'disable'].includes(acao) && ehServ) {
        if (!raiz()) return AUTH(`${acao} ${u}`);
        return { erro: acao === 'enable' || acao === 'disable' ? '' : '', saida: '' };
      }
    }
    return null;
  }
  CMD.runlevel = sh => {
    if (!sh.sysd) return { saida: 'N 5\n' };
    const at = TGT_RL[sh.sysd.atual];
    if (at === 'S') return { saida: 'unknown\n', status: 1 };
    return { saida: `${sh.sysd.ant} ${at}\n` };
  };
  function telinitCmd(sh, a) {
    const n = a[1];
    if (!n) return { erro: `${a[0]}: missing argument\n`, status: 1 };
    if (!sh.sysd) return { erro: 'Couldn\'t find an alternative telinit implementation to spawn.\n', status: 1 };
    if (/^[qQ]$/.test(n)) return sh._root ? {} : { erro: 'Failed to reload daemon: Interactive authentication required.\n', status: 1 };
    const t = RL_TGT[n];
    if (!t) return { erro: `Unknown command '${n}'.\n`, status: 1 };
    return sysdTargets(sh, ['systemctl', 'isolate', t]);
  }
  CMD.init = (sh, a) => (a[1] ? telinitCmd(sh, a) : { erro: 'Couldn\'t find an alternative telinit implementation to spawn.\n', status: 1 });
  CMD.telinit = telinitCmd;
  CMD.wall = (sh, a, stdin) => {
    const msg = a.slice(1).filter(x => !x.startsWith('-')).join(' ') || (stdin || '').replace(/\n$/, '');
    if (!msg) return { erro: 'wall: (simulador) passe a mensagem como argumento ou pela entrada (echo msg | wall)\n', status: 1 };
    const quem = sh._root ? 'root' : usuarioAtual(sh);
    const d = new Date();
    sh.sysd && (sh.sysd.walls = (sh.sysd.walls || 0) + 1);
    return { saida: `\nBroadcast message from ${quem}@${hostT(sh)} (pts/0) (${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${String(d.getDate()).padStart(2)} ${d.toTimeString().slice(0, 8)} ${d.getFullYear()}):\n\n${msg}\n\n` };
  };
  CMD.shutdown = (sh, a) => {
    const args = a.slice(1);
    const fl = args.filter(x => /^-[a-zA-Z]+$/.test(x)).join('');
    const longas = args.filter(x => x.startsWith('--'));
    const resto = args.filter(x => !x.startsWith('-'));
    if (longas.includes('--show') || fl.includes('S')) {
      const g = sh.sysd && sh.sysd.agendado;
      return g ? { saida: `Shutdown scheduled for ${dataSysd(g.ms)}, use 'shutdown -c' to cancel.\n` } : { erro: 'No scheduled shutdown.\n', status: 1 };
    }
    if (!sh._root) return { erro: 'Failed to set wall message, ignoring: Interactive authentication required.\nFailed to call ScheduleShutdown in logind, proceeding with immediate shutdown: Interactive authentication required.\nFailed to power off system via logind: Interactive authentication required.\nFailed to start poweroff.target: Interactive authentication required.\nSee system logs and \'systemctl status poweroff.target\' for details.\n', status: 1 };
    if (!sh.sysd) return { erro: '(simulador) este cenário não simula desligamento\n', status: 1 };
    if (fl.includes('c') || longas.includes('--cancel')) {
      const g = sh.sysd.agendado; sh.sysd.agendado = null;
      return g ? { saida: broadcast(sh, 'root', 'System shutdown has been cancelled').replace(/\n+$/, '\n') } : {};
    }
    const tipo = fl.includes('r') || longas.includes('--reboot') ? 'reboot' : fl.includes('H') || longas.includes('--halt') ? 'halt' : 'poweroff';
    const soAviso = fl.includes('k');
    const quando = resto[0] && /^(now|\+\d+|\d{1,2}:\d{2})$/.test(resto[0]) ? resto.shift() : '+1';
    const msg = resto.join(' ');
    let ms;
    if (quando === 'now' || quando === '+0') ms = Date.now();
    else if (quando[0] === '+') ms = Date.now() + (+quando.slice(1)) * 60000;
    else { const [h, m] = quando.split(':').map(Number); if (h > 23 || m > 59) return { erro: `Failed to parse time specification: ${quando}\n`, status: 1 }; const d = new Date(); d.setHours(h, m, 0, 0); if (+d < Date.now()) d.setDate(d.getDate() + 1); ms = +d; }
    const verbo = { poweroff: 'poweroff', reboot: 'reboot', halt: 'halt' }[tipo];
    if (soAviso) return { saida: broadcast(sh, 'root', `${msg ? msg + '\n' : ''}The system is going down for ${verbo} at ${dataSysd(ms)}!`).replace(/\n+$/, '\n'), erro: `Shutdown scheduled for ${dataSysd(ms)}, use 'shutdown -c' to cancel.\n(simulador) com -k NADA é agendado de verdade: só a mensagem foi enviada.\n` };
    if (ms <= Date.now()) return { saida: broadcast(sh, 'root', `${msg ? msg + '\n' : ''}The system is going down for ${verbo} NOW!`).replace(/\n+$/, '\n') + religar(sh, tipo) };
    sh.sysd.agendado = { ms, tipo, msg };
    return { saida: broadcast(sh, 'root', `${msg ? msg + '\n' : ''}The system is going down for ${verbo} at ${dataSysd(ms)}!`).replace(/\n+$/, '\n'), erro: `Shutdown scheduled for ${dataSysd(ms)}, use 'shutdown -c' to cancel.\n` };
  };
  CMD.poweroff = (sh, a) => sh.sysd ? desligarAgora(sh, 'poweroff') : { erro: '(simulador) este cenário não simula desligamento\n', status: 1 };
  CMD.reboot = (sh, a) => sh.sysd ? desligarAgora(sh, 'reboot') : { erro: '(simulador) este cenário não simula desligamento\n', status: 1 };
  CMD.halt = (sh, a) => sh.sysd ? desligarAgora(sh, a.includes('-p') ? 'poweroff' : 'halt') : { erro: '(simulador) este cenário não simula desligamento\n', status: 1 };

  /* Cenário: servidor Ubuntu 22.04 com interface gráfica instalada por engano
     (default = graphical.target). Em ~/legado/ estão arquivos do servidor antigo (SysV). */
  function ambiente1013(sh) {
    const raw = sh.fs.__raw__;
    const F = (p, e) => { raw[p] = { modo: e.dir ? 0o755 : e.link ? 0o777 : 0o644, dono: 'root', grupo: 'root', mtime: Date.now() - 20 * 86400000, ...e }; };
    const D = p => { const ps = []; for (let x = p; x !== '/' && !raw[x]; x = paiDe(x)) ps.unshift(x); ps.forEach(x => F(x, { dir: true })); };
    sh.sysd = { atual: 'graphical.target', ant: 'N', agendado: null, boots: 1 };
    F('/etc/hostname', { conteudo: 'srv01\n' });
    D('/lib/systemd/system'); D('/etc/systemd/system'); D('/etc/acpi/events'); D('/home/aluno/legado');
    Object.keys(TGT_DESC).forEach(t => F('/lib/systemd/system/' + t, { conteudo: `[Unit]\nDescription=${TGT_DESC[t]}\nDocumentation=man:systemd.special(7)\n` }));
    [0, 1, 2, 3, 4, 5, 6].forEach(n => F(`/lib/systemd/system/runlevel${n}.target`, { link: RL_TGT[n] }));
    F('/lib/systemd/system/ctrl-alt-del.target', { link: 'reboot.target' });
    F('/etc/systemd/system/default.target', { link: '/lib/systemd/system/graphical.target' });
    Object.keys(TGT_SERV).forEach(s => F('/lib/systemd/system/' + s, { conteudo: `[Unit]\nDescription=${TGT_SERV[s][0]}\n\n[Install]\nWantedBy=${TGT_SERV[s][1]}\n` }));
    F('/etc/systemd/logind.conf', { conteudo: '#  This file is part of systemd.\n#\n# See logind.conf(5) for details.\n\n[Login]\n#NAutoVTs=6\n#KillUserProcesses=no\n#HandlePowerKey=poweroff\n#HandleSuspendKey=suspend\n#HandleHibernateKey=hibernate\n#HandleLidSwitch=suspend\n#HandleLidSwitchExternalPower=suspend\n#IdleAction=ignore\n' });
    F('/etc/acpi/events/powerbtn', { conteudo: '# /etc/acpi/events/powerbtn\n# This is called when the user presses the power button and calls\n# /etc/acpi/powerbtn.sh for further processing.\n\n# Optionally you can specify the placeholder %e. It will pass\n# through the whole kernel event message to the program you\'ve\n# specified.\n\nevent=button/power\naction=/etc/acpi/powerbtn.sh\n' });
    F('/etc/acpi/events/lidbtn', { conteudo: 'event=button/lid.*\naction=/etc/acpi/lid.sh\n' });
    F('/etc/acpi/powerbtn.sh', { conteudo: '#!/bin/sh\n# /etc/acpi/powerbtn.sh\n# Initiates a shutdown when the power putton has been\n# pressed.\n\n/sbin/shutdown -h now "Power button pressed"\n', modo: 0o755 });
    F('/home/aluno/legado/inittab', { dono: 'aluno', grupo: 'aluno', conteudo: '#\n# inittab       This file describes how the INIT process should set up\n#               the system in a certain run-level.\n#\n# (cópia do servidor antigo, CentOS 5 — SysV init)\n#\n# Default runlevel. The runlevels used by RHS are:\n#   0 - halt (Do NOT set initdefault to this)\n#   1 - Single user mode\n#   2 - Multiuser, without NFS (The same as 3, if you do not have networking)\n#   3 - Full multiuser mode\n#   4 - unused\n#   5 - X11\n#   6 - reboot (Do NOT set initdefault to this)\n#\nid:5:initdefault:\n\n# System initialization.\nsi::sysinit:/etc/rc.d/rc.sysinit\n\nl0:0:wait:/etc/rc.d/rc 0\nl1:1:wait:/etc/rc.d/rc 1\nl2:2:wait:/etc/rc.d/rc 2\nl3:3:wait:/etc/rc.d/rc 3\nl4:4:wait:/etc/rc.d/rc 4\nl5:5:wait:/etc/rc.d/rc 5\nl6:6:wait:/etc/rc.d/rc 6\n\n# Trap CTRL-ALT-DELETE\nca::ctrlaltdel:/sbin/shutdown -t3 -r now\n\n# When our UPS tells us power has failed, schedule a shutdown for 2 minutes from now.\npf::powerfail:/sbin/shutdown -f -h +2 "Power Failure; System Shutting Down"\n\n# Run gettys in standard runlevels\n1:2345:respawn:/sbin/mingetty tty1\n2:2345:respawn:/sbin/mingetty tty2\n3:2345:respawn:/sbin/mingetty tty3\n\n# Run xdm in runlevel 5\nx:5:respawn:/etc/X11/prefdm -nodaemon\n' });
    ['rc0.d', 'rc1.d', 'rc3.d', 'rc5.d', 'rc6.d'].forEach(d => D('/home/aluno/legado/rc.d/' + d));
    F('/home/aluno/legado/rc.d/rc3.d/S10network', { link: '../init.d/network' }); F('/home/aluno/legado/rc.d/rc3.d/S55sshd', { link: '../init.d/sshd' }); F('/home/aluno/legado/rc.d/rc3.d/K15httpd', { link: '../init.d/httpd' });
    F('/home/aluno/legado/rc.d/rc5.d/S10network', { link: '../init.d/network' }); F('/home/aluno/legado/rc.d/rc5.d/S55sshd', { link: '../init.d/sshd' }); F('/home/aluno/legado/rc.d/rc5.d/S99xdm', { link: '../init.d/xdm' });
    F('/home/aluno/legado/rc.d/rc0.d/K90network', { link: '../init.d/network' }); F('/home/aluno/legado/rc.d/rc0.d/S00killall', { link: '../init.d/killall' });
    Object.keys(raw).filter(p => p.startsWith('/home/aluno/legado')).forEach(p => { raw[p].dono = 'aluno'; raw[p].grupo = 'aluno'; });
  }

  const systemctlMount = CMD.systemctl;
  CMD.systemctl = (sh, a) => { if (sh.sysd) { const r = sysdTargets(sh, a); if (r) return r; } return systemctlMount(sh, a); };

  function ambiente(sh, nome) {
    if (nome === '101.3') return ambiente1013(sh);
    if (nome === '101.2') return ambiente1012(sh);
    if (nome === '101.1') return ambiente1011(sh);
    if (nome === '102.6') return ambiente1026(sh);
    if (nome === '102.5') return ambiente1025(sh);
    if (nome === '102.4') return ambiente1024(sh);
    if (nome === '102.3') return ambiente1023(sh);
    if (nome === '102.2') return ambiente1022(sh);
    if (nome === '102.1') return ambiente1021(sh);
    if (nome === '104.7') return ambiente1047(sh);
    if (nome === '104.6') return ambiente1046(sh);
    if (nome === '104.5') return ambiente1045(sh);
    if (nome === '104.3') return ambiente1043(sh);
    if (nome !== '104.2') return;
    const d = sh.discos['/dev/sdb'];
    const S = g => g * GiB / SETOR;
    const p1 = { n: 1, ini: 2048, fim: 2048 + S(4) - 1, tipo: 'linux' };
    const p2 = { n: 2, ini: p1.fim + 1, fim: p1.fim + S(2), tipo: 'linux' };
    const p3 = { n: 3, ini: p2.fim + 1, fim: p2.fim + S(1), tipo: 'linux' };
    d.rotulo = 'dos'; d.id = '0x2c41d9e0'; d.parts = [p1, p2, p3]; d.kparts = clonarParts(d.parts);
    const MB = n => Math.round(n * MiB);
    const dados = extNovo(S(4) * SETOR, 'ext4', {
      label: 'dados', criado: 'Mon Mar  2 10:14:07 2026', montagens: 34, estado: 'not clean with errors',
      arquivos: {
        'lost+found': { dir: true }, docs: { dir: true }, fotos: { dir: true }, backup: { dir: true },
        'docs/contrato.pdf': { tam: MB(2.4) }, 'docs/ata.txt': { conteudo: 'ata da reunião de março\n' },
        'docs/relatorio-final.odt': { tam: 0 },
        'fotos/ferias-001.jpg': { tam: MB(3.8) }, 'fotos/ferias-002.jpg': { tam: MB(4.1) }, 'fotos/ferias-003.jpg': { tam: MB(3.3) },
        'backup/banco.sql.gz': { tam: MB(183) }, 'backup/site.tar.gz': { tam: MB(41.5) }
      },
      problemas: [
        { passo: 2, linha: "Entry 'relatorio-final.odt' in /docs (12) has deleted/unused inode 27.  Clear",
          efeito: f => { delete f.arquivos['docs/relatorio-final.odt']; } },
        { passo: 4, linha: 'Unattached inode 31\nConnect to /lost+found', efeito: f => { f.arquivos['lost+found/#31'] = { tam: 18432 }; } },
        { passo: 4, linha: 'Inode 31 ref count is 2, should be 1.  Fix' },
        { passo: 5, antes: 'Block bitmap differences:  -(34816--34823)\n', linha: 'Fix', seguro: true },
        { passo: 5, linha: 'Free blocks count wrong for group #1 (31735, counted=31743).\nFix', seguro: true },
        { passo: 5, linha: 'Free blocks count wrong (1011634, counted=1011642).\nFix', seguro: true }
      ]
    });
    dados.problemas.forEach(p => { if (p.linha.includes('\n')) { const i = p.linha.lastIndexOf('\n'); p.antes = (p.antes || '') + p.linha.slice(0, i + 1); p.linha = p.linha.slice(i + 1); } });
    const arquivo = { tipo: 'xfs', uuid: novoUuid(), label: 'arquivo', ver: '', logSujo: true, frag: { atual: 1543, ideal: 1201 },
      arquivos: { planilhas: { dir: true }, 'planilhas/vendas-2026.ods': { tam: MB(1.2) }, 'leiame.txt': { conteudo: 'volume XFS de arquivo morto\n' } },
      problemas: [{ n: 'entry "old.tmp" in shortform directory 128 references free inode 133\nwould have junked entry "old.tmp" in directory inode 128',
        y: 'entry "old.tmp" in shortform directory 128 references free inode 133\njunking entry "old.tmp" in directory inode 128' }] };
    const antigo = extNovo(S(1) * SETOR, 'ext4', { label: 'antigo', criado: 'Tue Jan 13 08:40:51 2026', sbRuim: true, estado: 'not clean',
      arquivos: { 'lost+found': { dir: true }, 'notas-2025.txt': { conteudo: 'notas fiscais de 2025\n' } },
      problemas: [
        { passo: 5, antes: 'Free blocks count wrong for group #0 (31740, counted=31718).\n', linha: 'Fix', seguro: true },
        { passo: 5, antes: 'Free blocks count wrong (249769, counted=249747).\n', linha: 'Fix', seguro: true }
      ] });
    d.assin = { [p1.ini]: dados, [p2.ini]: arquivo, [p3.ini]: antigo };
    ['/mnt', '/mnt/dados', '/mnt/arquivo', '/mnt/antigo'].forEach(p => { sh.fs[p] = { dir: true }; });
    montar(sh, '/dev/sdb1', '/mnt/dados');
    dados.montagens = 34;
  }

  /* `texto` pode ter várias linhas: a 1ª é o comando, o resto é o corpo do
     here document que o terminal coletou até o delimitador. */
  function rodar(sh, texto) {
    const bruto = String(texto).replace(/[ \t]+$/, '');
    let linha = bruto, heredoc = null;

    if (bruto.includes('\n')) {
      const ls = bruto.split('\n');
      linha = ls[0];
      const corpo = ls.slice(1).join('\n');
      heredoc = { texto: corpo ? corpo + '\n' : '' };
    }

    const saidas = [];
    if (!linha.trim()) return { linhas: [], expandida: null };

    const he = expandirHistorico(sh, linha);
    if (he.erro) {
      sh.status = 1;
      return { linhas: [{ tipo: 'err', txt: he.erro }], expandida: null };
    }

    const efetiva = he.linha;
    /* HISTCONTROL=ignorespace: linha começando com espaço não entra no histórico */
    const hc = sh.vars.get('HISTCONTROL') || '';
    const ignoraEspaco = /ignorespace|ignoreboth/.test(hc) && /^\s/.test(bruto);
    const ignoraDup = /ignoredups|ignoreboth/.test(hc) && sh.history[sh.history.length - 1] === efetiva;
    const hi = (sh.vars.get('HISTIGNORE') || '').split(':').filter(Boolean);
    const ignoraPadrao = hi.some(p => new RegExp('^' + p.replace(/\*/g, '.*') + '$').test(efetiva));

    if (!ignoraEspaco && !ignoraDup && !ignoraPadrao) sh.history.push(efetiva);
    sh.log.push(efetiva);

    /* set -x ecoa a linha ANTES de executar (e não traça o próprio `set -x`) */
    const tracando = sh.opcoes.xtrace;
    const r = executarLinha(sh, efetiva, { heredoc, podeBloquear: true });
    if (tracando) saidas.push({ tipo: 'sys', txt: '+ ' + efetiva });
    saidas.push(...r.linhas);

    if (!r.bloqueado) saidas.push(...notificacoes(sh));
    return { linhas: saidas, expandida: he.mudou ? efetiva : null, limpar: r.limpar, status: sh.status, bloqueado: !!r.bloqueado };
  }

  function prompt(sh) {
    const home = sh.vars.get('HOME');
    let p = sh.cwd === home ? '~' : (sh.cwd.startsWith(home + '/') ? '~' + sh.cwd.slice(home.length) : sh.cwd);
    return `aluno@wsl-lpic:${p}$`;
  }

  /* ---- verificadores declarativos usados pelas tarefas do JSON ---- */
  function verificar(sh, v) {
    if (!v) return false;
    switch (v.tipo) {
      case 'var': {
        if (!sh.vars.has(v.nome)) return false;
        if (v.valor != null && sh.vars.get(v.nome) !== v.valor) return false;
        if (v.contem != null && !String(sh.vars.get(v.nome)).includes(v.contem)) return false;
        if (v.exportada === true && !sh.exportadas.has(v.nome)) return false;
        if (v.exportada === false && sh.exportadas.has(v.nome)) return false;
        return true;
      }
      case 'semvar':
        return !sh.vars.has(v.nome);
      case 'comando':
        return sh.log.some(c => new RegExp(v.padrao).test(c.trim()));
      case 'saida':
        return (sh._saidaTotal || '').includes(v.contem);
      case 'opcao':
        return !!sh.opcoes[v.nome] === (v.valor !== false);
      case 'cwd':
        return sh.cwd === v.valor;
      case 'historico':
        return sh.history.some(c => new RegExp(v.padrao).test(c.trim()));
      /* ---- 103.4: o resultado de um redirecionamento é o ARQUIVO ---- */
      case 'arquivo': {
        const f = sh.fs[resolver(sh, v.caminho)];
        if (!f || f.dir) return false;
        const texto = f.conteudo ?? '';
        if (v.valor != null && texto !== v.valor) return false;
        if (v.contem != null && !texto.includes(v.contem)) return false;
        if (v.naoContem != null && texto.includes(v.naoContem)) return false;
        if (v.linhas != null && (texto === '' ? 0 : texto.replace(/\n$/, '').split('\n').length) !== v.linhas) return false;
        if (v.vazio === true && texto !== '') return false;
        if (v.vazio === false && texto === '') return false;
        return true;
      }
      case 'dir':
        return ehDir(sh, resolver(sh, v.caminho));
      case 'formato': {
        const f = sh.fs[resolver(sh, v.caminho)];
        return !!f && !f.dir && formatoDe(f.conteudo) === v.valor;
      }
      case 'pacote': {
        /* nomes dentro de um tar/cpio (descomprime o que precisar) */
        const f = sh.fs[resolver(sh, v.caminho)];
        if (!f) return false;
        let c = f.conteudo;
        while (['gz', 'bz2', 'xz'].includes(formatoDe(c))) c = desempacotar(c);
        if (!['tar', 'cpio'].includes(formatoDe(c))) return false;
        const nomes = JSON.parse(desempacotar(c)).map(m => m.n.replace(/\/$/, ''));
        return (v.contem || []).every(n => nomes.includes(n)) && (v.naoContem || []).every(n => !nomes.includes(n));
      }
      /* ---- 103.5: processos, jobs, sessões ---- */
      case 'proc': {
        atualizarProcs(sh);
        const re = new RegExp(v.padrao);
        const ps = [...sh.procs.values()].filter(p => vivo(p) && re.test(p.cmd) && (!v.usuario || p.user === v.usuario) && (!v.estado || p.estado === v.estado) && (v.semHup == null || p.semHup === v.semHup) && (v.ni == null || (p.ni || 0) === v.ni) && (v.niMin == null || (p.ni || 0) >= v.niMin));
        return v.existe === false ? ps.length === 0 : ps.length > 0;
      }
      case 'job': {
        atualizarProcs(sh);
        const re = new RegExp(v.padrao);
        const js = jobsVivos(sh).filter(p => vivo(p) && re.test(p.cmdJob) && (!v.estado || ESTADO_JOB(p) === v.estado));
        return v.existe === false ? js.length === 0 : js.length > 0;
      }
      case 'sessao': {
        const s = sh.sessoes.some(x => x.tipo === v.tipoSessao && (!v.nome || x.nome === v.nome));
        return v.existe === false ? !s : s;
      }
      case 'editor':
        return (sh.editorLog || []).some(x => (!v.caminho || x.caminho === resolver(sh, v.caminho)) && (v.descartou == null || x.descartou === v.descartou) && (!v.editor || x.tipo === v.editor));
      case 'semarquivo':
        return !sh.fs[resolver(sh, v.caminho)];
      /* ---- 104.1: discos ---- */
      case 'tabela': {
        const d = sh.discos[v.dev];
        return !!d && d.rotulo === v.rotulo;
      }
      case 'particao': {
        const r = localizarDev(sh, v.dev, !v.kernel);
        if (!r || !r.p) return v.existe === false;
        if (v.existe === false) return false;
        if (v.ptipo && r.p.tipo !== v.ptipo) return false;
        const mib = bytesP(r.p) / MiB;
        if (v.minMiB != null && mib < v.minMiB) return false;
        if (v.maxMiB != null && mib > v.maxMiB) return false;
        if (v.nome != null && r.p.nome !== v.nome) return false;
        return true;
      }
      case 'fs': {
        const f = assinDe(sh, v.dev);
        if (!f) return false;
        if (v.fstipo && f.tipo !== v.fstipo) return false;
        if (v.label != null && f.label !== v.label) return false;
        return true;
      }
      /* ---- 104.2 ---- */
      case 'fslimpo': {
        const f = assinDe(sh, v.dev);
        const limpo = !!f && !f.sbRuim && !f.logSujo && !(f.problemas || []).length && (!ehExt(f) || f.estado === 'clean');
        return limpo === (v.valor !== false);
      }
      case 'montado':
        if (v.valor === false) return !sh.montagens[v.dev];
        return !!sh.montagens[v.dev] && (!v.dir || sh.montagens[v.dev] === v.dir)
          && (!v.opcao || (sh.optMont[v.dev] || '').split(',').includes(v.opcao))
          && (v.usuario == null || !!sh.montUser[v.dev] === v.usuario);
      /* ---- 101.3 ---- */
      case 'alvo': {
        const y = sh.sysd; if (!y) return false;
        if (v.default && lerDefault(sh) !== v.default) return false;
        if (v.atual && y.atual !== v.atual) return false;
        if (v.agendado != null && !!y.agendado !== v.agendado) return false;
        if (v.desligar && !(y.agendado && y.agendado.tipo === v.desligar)) return false;
        if (v.boots != null && y.boots < v.boots) return false;
        if (v.ultimo && y.ultimo !== v.ultimo) return false;
        return true;
      }
      /* ---- 101.2 ---- */
      case 'initrd': {
        const ir = (sh.initrd || {})[v.kernel];
        if (!ir) return v.existe === false;
        if (v.contem && !ir.mods.includes(v.contem)) return false;
        if (v.recente && Date.now() - ir.mtime > 3600000) return false;
        return true;
      }
      /* ---- 101.1 ---- */
      case 'modulo': {
        const ok = !!(sh.hw && sh.hw.mods[v.nome]);
        if (v.carregado != null && ok !== v.carregado) return false;
        if (v.blacklist != null && lerBlacklist(sh).includes(v.nome) !== v.blacklist) return false;
        if (v.param && !(ok && sh.hw.params[v.nome] && sh.hw.params[v.nome][v.param] === v.valor)) return false;
        return true;
      }
      /* ---- 102.6 ---- */
      case 'vmid': {
        const raw = sh.fs.__raw__, o = (sh.vm || {}).orig || {};
        if (v.alvo === 'machine-id') {
          const m = ((raw['/etc/machine-id'] || {}).conteudo || '').trim();
          return /^[0-9a-f]{32}$/.test(m) && (m !== o.machineId) === (v.mudou !== false);
        }
        if (v.alvo === 'chaves') {
          const ag = TIPOS_CHAVE.map(([t]) => (raw[`/etc/ssh/ssh_host_${t}_key.pub`] || {}).conteudo);
          if (ag.some(x => !x)) return false;
          return ag.every((x, i) => x !== o.chaves[i]) === (v.mudou !== false);
        }
        return false;
      }
      /* ---- 102.5 ---- */
      case 'rpm': {
        const l = rpmDe(sh).db[v.pkg], ok = !!(l && l.length);
        if (v.instalado != null && ok !== v.instalado) return false;
        if (v.versao && !(ok && l.some(x => `${x.v}-${x.r}` === v.versao))) return false;
        if (v.qtd != null && (l ? l.length : 0) !== v.qtd) return false;
        if (v.auto != null && !(ok && l[l.length - 1].auto === v.auto)) return false;
        return true;
      }
      case 'repo': {
        const r = lerRepos(sh)[v.id];
        if (v.existe === false) return !r;
        if (!r) return false;
        if (v.ativo != null && r.ativo !== v.ativo) return false;
        return true;
      }
      case 'gpgchave':
        return rpmDe(sh).chaves.has(v.chave) === (v.valor !== false);
      /* ---- 102.4 ---- */
      case 'dpkg': {
        const e = pkgDe(sh).db[v.pkg];
        const st = e ? e.st : 'ausente';
        if (v.estado && st !== v.estado) return false;
        if (v.auto != null && (!e || e.auto !== v.auto)) return false;
        if (v.versao && (!e || e.v !== v.versao)) return false;
        return true;
      }
      case 'aptcomp':
        return pkgDe(sh).comps.has(v.comp) === (v.valor !== false);
      /* ---- 102.3 ---- */
      case 'ldcache': {
        const p = (sh.ldCache || {})[v.lib];
        if (v.valor === false) return !p;
        return !!p && (!v.caminho || p === v.caminho);
      }
      /* ---- 102.2 ---- */
      case 'grub': {
        const G = sh.grub || { mbr: {}, efi: {} };
        if (v.mbr) return !!G.mbr[v.mbr] === (v.valor !== false);
        if (v.efiId) return !!G.efi[v.efiId] === (v.valor !== false);
        return false;
      }
      case 'efi': {
        const e = efiDe(sh);
        if (v.next !== undefined && e.next !== v.next) return false;
        if (v.primeiro && e.ordem[0] !== v.primeiro) return false;
        if (v.ordem && e.ordem.join(',') !== v.ordem) return false;
        if (v.label) { const k = Object.keys(e.ent).find(x => e.ent[x].label === v.label); if (!k) return v.existe === false; if (v.existe === false) return false; if (v.ativo != null && e.ent[k].ativo !== v.ativo) return false; }
        if (v.timeout != null && e.timeout !== v.timeout) return false;
        return true;
      }
      /* ---- 102.1 ---- */
      case 'lvm': {
        const L = lvmDe(sh);
        if (v.pv) { const p = L.pvs[v.pv]; if (!p) return v.existe === false; if (v.vg && p.vg !== v.vg) return false; if (!v.lv) return v.existe !== false; }
        const g = L.vgs[v.vg];
        if (!g) return v.existe === false;
        if (v.npv != null && g.pvs.length < v.npv) return false;
        if (!v.lv) return v.existe !== false;
        const l = g.lvs[v.lv];
        if (!l) return v.existe === false;
        if (v.existe === false) return false;
        const gib = l.pe * PE / GiB;
        if (v.minGiB != null && gib < v.minGiB - 1e-9) return false;
        if (v.maxGiB != null && gib > v.maxGiB + 1e-9) return false;
        const f = l.obj.assin[0];
        if (v.fstipo && (!f || f.tipo !== v.fstipo)) return false;
        if (v.fsCheio && (!f || (f.bytesFs != null && f.bytesFs < l.pe * PE))) return false;
        return true;
      }
      /* ---- 104.7 ---- */
      case 'locatedb':
        return (sh.locateDb || []).includes(v.caminho) === (v.valor !== false);
      /* ---- 104.6 ---- */
      case 'link': {
        const p = resolver(sh, v.caminho), e = lst(sh, p);
        if (!e || e.link === undefined) return v.existe === false;
        if (v.existe === false) return false;
        if (v.alvo != null && e.link.replace(/\/+$/, '') !== v.alvo) return false;
        if (v.quebrado != null && !sh.fs[p] !== v.quebrado) return false;
        return true;
      }
      case 'hardlink': {
        const a1 = lst(sh, resolver(sh, v.caminho)), a2 = lst(sh, resolver(sh, v.com));
        return !!a1 && a1 === a2 && a1.link === undefined;
      }
      case 'nlinks':
        return !!lst(sh, resolver(sh, v.caminho)) && nLinks(sh, resolver(sh, v.caminho)) === v.valor;
      /* ---- 104.5 ---- */
      case 'modo': {
        const e = meta(sh, v.caminho);
        if (!e) return false;
        if (v.valor != null && (e.modo & 0o7777).toString(8) !== String(v.valor).replace(/^0+(?=.)/, '')) return false;
        if (v.dono && e.dono !== v.dono) return false;
        if (v.grupo && e.grupo !== v.grupo) return false;
        return true;
      }
      case 'umask':
        return oct4(sh.umask) === String(v.valor).padStart(4, '0');
      /* ---- 104.3 ---- */
      case 'fstab': {
        const e = lerFstab(sh).ent.find(x => x.dir.replace(/\/+$/, '') === v.dir);
        if (!e) return v.existe === false;
        if (v.existe === false) return false;
        if (v.dev && resolverFonte(sh, e.src) !== v.dev) return false;
        if (v.fonte && !new RegExp(v.fonte).test(e.src)) return false;
        if (v.fstipo && e.tipo !== v.fstipo) return false;
        if (v.opcao && ![].concat(v.opcao).every(o => e.opts.split(',').includes(o))) return false;
        if (v.pass != null && e.pass !== String(v.pass)) return false;
        return true;
      }
      case 'superbloco': {
        const r = localizarDev(sh, v.dev);
        const f = r && r.d.assin[r.ini];
        if (!ehExt(f)) return false;
        garantirExt(f, r.bytes);
        return String(f[v.campo]) === String(v.valor);
      }
      case 'swapativo':
        return sh.swaps.includes(v.dev) !== (v.valor === false);
      default:
        return false;
    }
  }

  return { criar, rodar, prompt, verificar, executarLinha, delimHeredoc, UNAME, teclado, tique, emPrimeiroPlano, editorTecla, editorTela, dialogo, ambiente };
})();
