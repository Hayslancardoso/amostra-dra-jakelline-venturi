/* Dra. Jakelline Venturi · Império Facial · amostra demonstrativa
   "Backend" simulado no navegador: auth, db, agenda, notify + casca visual (topo, menu, rodapé, conversa simulada).
   Nada é enviado a servidor algum: tudo fica no localStorage deste navegador. */
(function () {
  'use strict';
  var K = { user: 'jv_user', db: 'jv_db_v1', gcal: 'jv_gcal', plano: 'jv_plano', levar: 'jv_levar', cuid: 'jv_cuidados' };
  var page = document.body.dataset.page || 'index';
  var qs = new URLSearchParams(location.search);
  var SHOT = qs.get('shot') === '1';
  if (SHOT) document.documentElement.classList.add('shot');

  /* ---------- utilidades ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDias(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var HOJE = new Date(); HOJE.setHours(12, 0, 0, 0);
  var MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var DIA3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var fmt = {
    brl: function (n) { return n === 0 ? 'Cortesia' : 'R$ ' + Math.round(n).toLocaleString('pt-BR'); },
    data: function (s) { var d = new Date(s + 'T12:00:00'); return DIA[d.getDay()] + ', ' + d.getDate() + ' de ' + MES[d.getMonth()]; },
    curta: function (s) { var d = new Date(s + 'T12:00:00'); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); },
    dur: function (m) { return m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? pad(m % 60) : '') : m + ' min'; },
    iniciais: function (n) { return (n || '?').replace(/^Dra?\.\s*/i, '').trim().split(/\s+/).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase(); },
    primeiro: function (n) { return (n || '').trim().split(/\s+/)[0] || 'Paciente'; },
    rel: function (iso) {
      var m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
      if (m < 1) return 'agora'; if (m < 60) return 'há ' + m + ' min';
      var h = Math.round(m / 60); if (h < 24) return 'há ' + h + ' h';
      var d = Math.round(h / 24); return d === 1 ? 'ontem' : 'há ' + d + ' dias';
    }
  };

  /* ---------- auth ---------- */
  var auth = {
    user: function () { try { return JSON.parse(localStorage.getItem(K.user)); } catch (e) { return null; } },
    login: function (nome, email, perfil) {
      var u = { nome: nome.trim(), email: email.trim().toLowerCase(), perfil: perfil || 'paciente', desde: new Date().toISOString() };
      localStorage.setItem(K.user, JSON.stringify(u)); return u;
    },
    logout: function () { localStorage.removeItem(K.user); location.href = 'login.html'; },
    guard: function () {
      if (page === 'login') return true;
      if (!auth.user()) {
        if (qs.get('demo') === '1') { auth.login('Convidada', 'convidada@demo.jakellineventuri', qs.get('view') === 'doutora' ? 'doutora' : 'paciente'); return true; }
        location.replace('login.html?volta=' + encodeURIComponent(location.pathname.split('/').pop() || 'index.html')); return false;
      }
      return true;
    }
  };
  if (!auth.guard()) return;

  /* ---------- dados fictícios ---------- */
  var seed = {
    cats: [
      { id: 'consulta', nome: 'Consulta' }, { id: 'toxina', nome: 'Toxina botulínica' }, { id: 'preenchedores', nome: 'Preenchedores' },
      { id: 'bioestimuladores', nome: 'Bioestimuladores' }, { id: 'pele', nome: 'Pele e ritual' }
    ],
    servicos: [
      { id: 'av', cat: 'consulta', nome: 'Primeira consulta de avaliação', dur: 60, preco: 250, desc: 'Conversa, análise facial, fotos padronizadas e plano de tratamento por escrito. Valor abatido se o tratamento começar em até 30 dias.' },
      { id: 'ret', cat: 'consulta', nome: 'Retorno de revisão', dur: 20, preco: 0, desc: 'Revisão de 15 dias após toxina ou preenchedor, com ajuste fino quando necessário.' },
      { id: 'tx-sup', cat: 'toxina', nome: 'Toxina · terço superior', dur: 45, preco: 1390, desc: 'Testa, glabela e pés de galinha. Expressão leve, sem congelar o rosto.' },
      { id: 'tx-mas', cat: 'toxina', nome: 'Toxina para bruxismo (masseter)', dur: 40, preco: 1290, desc: 'Alivia a tensão da mandíbula e afina o contorno inferior do rosto.' },
      { id: 'tx-sor', cat: 'toxina', nome: 'Sorriso gengival e lip flip', dur: 30, preco: 690, desc: 'Pequenas doses que equilibram o sorriso e valorizam o lábio superior.' },
      { id: 'pr-lab', cat: 'preenchedores', nome: 'Preenchimento labial', dur: 60, preco: 1690, desc: 'Hidratação, contorno e proporção. Volume na medida do seu rosto.' },
      { id: 'pr-olh', cat: 'preenchedores', nome: 'Preenchimento de olheiras', dur: 60, preco: 1890, desc: 'Suaviza o sulco abaixo dos olhos e a aparência de cansaço.' },
      { id: 'pr-mal', cat: 'preenchedores', nome: 'Projeção malar', dur: 60, preco: 2400, desc: 'Devolve sustentação ao terço médio e ilumina o olhar.' },
      { id: 'pr-man', cat: 'preenchedores', nome: 'Contorno de mandíbula e mento', dur: 75, preco: 3200, desc: 'Define a linha do rosto e melhora o perfil com técnica de cânula.' },
      { id: 'bio-ha', cat: 'bioestimuladores', nome: 'Bioestimulador · hidroxiapatita de cálcio', dur: 60, preco: 2900, desc: 'Estimula colágeno e dá firmeza imediata e progressiva.' },
      { id: 'bio-pl', cat: 'bioestimuladores', nome: 'Bioestimulador · ácido poli-L-láctico', dur: 60, preco: 2600, desc: 'Protocolo em sessões para flacidez e qualidade da pele.' },
      { id: 'bio-sb', cat: 'bioestimuladores', nome: 'Skinbooster com ácido hialurônico', dur: 45, preco: 1200, desc: 'Hidratação profunda, viço e textura mais uniforme.' },
      { id: 'pe-pee', cat: 'pele', nome: 'Peeling químico', dur: 40, preco: 480, desc: 'Renovação para manchas leves, poros e luminosidade.' },
      { id: 'pe-mic', cat: 'pele', nome: 'Microagulhamento com drug delivery', dur: 60, preco: 650, desc: 'Estímulo de colágeno com ativos aplicados na hora.' },
      { id: 'pe-lim', cat: 'pele', nome: 'Limpeza de pele profunda', dur: 75, preco: 290, desc: 'Ritual de limpeza, extração e máscara calmante.' }
    ],
    profissionais: [
      { id: 'jv', nome: 'Dra. Jakelline Venturi', cargo: 'Harmonização facial e bioestimuladores', foto: 'img/doutora-retrato.webp', faz: ['av', 'ret', 'tx-sup', 'tx-mas', 'tx-sor', 'pr-lab', 'pr-olh', 'pr-mal', 'pr-man', 'bio-ha', 'bio-pl', 'bio-sb', 'pe-pee', 'pe-mic'] },
      { id: 'cr', nome: 'Camila Rocha', cargo: 'Enfermeira esteta · protocolos de pele', foto: '', faz: ['ret', 'bio-sb', 'pe-pee', 'pe-mic', 'pe-lim'] }
    ],
    depoimentos: [
      { txt: 'Saí com o rosto descansado, não com outro rosto. Era exatamente o que eu queria.', nome: 'Mariana K.', proc: 'Toxina · terço superior' },
      { txt: 'A doutora explicou cada etapa com calma e me mostrou o plano por escrito antes de começar. Me senti segura.', nome: 'Fernanda B.', proc: 'Preenchimento labial' },
      { txt: 'Três sessões de bioestimulador e minhas amigas perguntam qual creme eu estou usando.', nome: 'Patrícia L.', proc: 'Bioestimuladores' },
      { txt: 'Atendimento pontual, consultório lindo e um pós-procedimento muito bem acompanhado.', nome: 'Juliana S.', proc: 'Skinbooster' },
      { txt: 'Fui só para uma avaliação e saí com um plano de um ano, sem nenhuma pressão para fazer tudo de uma vez.', nome: 'Aline W.', proc: 'Primeira consulta' },
      { txt: 'Ela tem o olho treinado para o detalhe. O resultado é sutil e elegante.', nome: 'Camila T.', proc: 'Contorno de mandíbula' }
    ],
    pacientes: ['Mariana Krüger', 'Fernanda Bossle', 'Patrícia Lenzi', 'Juliana Schroeder', 'Aline Weiss', 'Camila Tomazi', 'Renata Hoffmann', 'Bianca Zimmermann', 'Larissa Pacheco', 'Gabriela Moser'],
    artigos: [
      { id: 'a1', cat: 'Toxina', titulo: 'Toxina botulínica: o que é mito e o que é verdade', resumo: 'Congela o rosto? Vicia? Precisa fazer para sempre? As dúvidas que mais escuto no consultório, respondidas sem rodeios.', img: 'img/toxina.webp', min: 6, data: '28 nov 2026',
        texto: ['A toxina botulínica é um dos procedimentos mais estudados da medicina estética. Usada na dose certa e no ponto certo, ela relaxa a musculatura que forma as linhas de expressão, sem tirar a sua capacidade de sorrir, franzir ou se emocionar.', 'O famoso "rosto congelado" não é efeito da substância, é efeito de excesso. Por isso o planejamento começa com você se expressando na minha frente: observo a força de cada músculo antes de decidir quantas unidades usar.', 'Ela não vicia e não "cai" a pele quando o efeito passa. O que acontece é o contrário: quem mantém aplicações regulares costuma formar menos rugas estáticas ao longo dos anos.', 'O retorno de 15 dias faz parte do tratamento. É nele que fazemos o ajuste fino, se for preciso.'] },
      { id: 'a2', cat: 'Preenchedores', titulo: 'Lábios naturais: como chegamos à proporção certa', resumo: 'Volume não é sinônimo de beleza. Proporção, hidratação e contorno contam muito mais.', img: 'img/preenchedor.webp', min: 5, data: '19 nov 2026',
        texto: ['Antes de pensar em mililitros, eu penso em proporção. O lábio superior e o inferior têm uma relação ideal entre si, e os dois precisam conversar com o nariz, o queixo e o formato do seu sorriso.', 'Em muitas pacientes, o melhor resultado vem de hidratar e contornar, e não de aumentar. O ácido hialurônico permite trabalhar em camadas, com segurança e possibilidade de ajuste.', 'Inchaço nas primeiras 48 horas é esperado. O resultado real aparece entre 7 e 15 dias, quando revisamos juntas.'] },
      { id: 'a3', cat: 'Bioestimuladores', titulo: 'Bioestimuladores: por que o resultado vem aos poucos', resumo: 'O seu próprio colágeno é o protagonista. Entenda por que a paciência compensa.', img: 'img/bioestimulador.webp', min: 7, data: '06 nov 2026',
        texto: ['A partir dos 25 anos, produzimos menos colágeno a cada ano. Os bioestimuladores não preenchem: eles sinalizam para a pele voltar a produzir a própria sustentação.', 'Por isso o resultado é progressivo. Ele começa a aparecer entre 30 e 60 dias e se consolida em torno de 90 dias, com aparência natural e duração prolongada.', 'Em geral, o protocolo tem de 2 a 3 sessões com intervalo de 30 a 45 dias. No pós, a massagem orientada e o protetor solar fazem toda a diferença.'] },
      { id: 'a4', cat: 'Cuidados', titulo: 'O roteiro dos 7 dias depois do procedimento', resumo: 'Gelo, sol, treino, maquiagem: o que pode, o que não pode e quando.', img: 'img/serum.webp', min: 4, data: '24 out 2026',
        texto: ['Nas primeiras 4 horas após a toxina, evite deitar e não massageie a região. Depois do preenchedor, compressas frias ajudam no inchaço.', 'Exercício intenso, sauna e sol direto ficam para depois de 48 horas. A maquiagem pode voltar no dia seguinte, com pincéis limpos.', 'Qualquer dor forte, mudança de cor da pele ou assimetria importante deve ser comunicada no mesmo dia. Acompanhamento de perto é parte do tratamento.'] },
      { id: 'a5', cat: 'Filosofia', titulo: 'Harmonização sem exagero: o rosto que continua sendo seu', resumo: 'Por que eu digo "não" para alguns pedidos e por que isso protege o seu resultado.', img: 'img/espelho.webp', min: 5, data: '10 out 2026',
        texto: ['Harmonizar é equilibrar, não padronizar. Cada rosto tem a sua arquitetura, e o meu trabalho é respeitá-la.', 'Às vezes a melhor indicação é fazer menos, ou fazer em etapas. Um plano anual permite resultados graduais, que as pessoas percebem como "você está ótima", e não como "o que você fez?".', 'Quando um pedido não combina com a sua anatomia ou com a sua saúde, eu explico o motivo e proponho alternativas. Essa honestidade é o que sustenta a confiança.'] },
      { id: 'a6', cat: 'Primeira consulta', titulo: 'O que perguntar antes de qualquer procedimento', resumo: 'Cinco perguntas simples que toda paciente deveria fazer, em qualquer consultório.', img: 'img/frasco.webp', min: 4, data: '26 set 2026',
        texto: ['Qual produto será usado, qual o lote e qual a validade? Você tem o direito de ver a embalagem aberta na sua frente.', 'Quem vai aplicar, qual a formação e como é o acompanhamento depois? Pergunte também o que acontece se houver uma intercorrência.', 'Qual o resultado esperado, em quanto tempo e por quanto tempo? Um bom plano responde a tudo isso por escrito, antes de começar.'] }
    ]
  };

  function seedAgendamentos() {
    var arr = [], hoje = ymd(HOJE);
    var fixos = [['09:00', 0, 'tx-sup', 'confirmado'], ['10:30', 1, 'pr-lab', 'confirmado'], ['14:15', 2, 'av', 'confirmado'], ['15:45', 3, 'bio-pl', 'confirmado'], ['17:15', 4, 'ret', 'aguardando']];
    fixos.forEach(function (f, i) { arr.push({ id: 's' + i, servico: f[2], prof: 'jv', data: hoje, hora: f[0], nome: seed.pacientes[f[1]], status: f[3], origem: 'WhatsApp' }); });
    var horas = ['09:00', '09:45', '10:30', '11:15', '13:30', '14:15', '15:00', '15:45', '16:30', '17:15', '18:00'];
    var servs = ['tx-sup', 'pr-lab', 'bio-ha', 'av', 'pr-olh', 'bio-sb', 'tx-mas', 'pe-mic', 'ret', 'pr-mal'];
    for (var i = 1; i <= 9; i++) {
      var d = addDias(HOJE, i); if (d.getDay() === 0) continue;
      var s = servs[i % servs.length];
      arr.push({ id: 'f' + i, servico: s, prof: (s.indexOf('pe-') === 0 && i % 2) ? 'cr' : 'jv', data: ymd(d), hora: horas[(i * 3) % horas.length], nome: seed.pacientes[(i + 4) % seed.pacientes.length], status: i % 4 === 0 ? 'aguardando' : 'confirmado', origem: i % 3 === 0 ? 'Site' : 'WhatsApp' });
    }
    return arr;
  }
  function seedNotificacoes() {
    var agora = Date.now();
    function m(min) { return new Date(agora - min * 60000).toISOString(); }
    return [
      { tipo: 'ag', titulo: 'Novo agendamento: Preenchimento labial', txt: 'Fernanda B. · sábado, 09:45 · pelo site', quando: m(12) },
      { tipo: 'av', titulo: 'Nova avaliação 5 estrelas no Google', txt: '"Atendimento impecável, resultado natural." (exemplo)', quando: m(64) },
      { tipo: 'msg', titulo: 'Mensagem no WhatsApp (simulada)', txt: 'Aline W. perguntou sobre o pós da toxina', quando: m(130) },
      { tipo: 'ret', titulo: 'Retorno confirmado', txt: 'Juliana S. confirmou a sessão 2 do bioestimulador', quando: m(200) },
      { tipo: 'ag', titulo: 'Agendamento remarcado', txt: 'Patrícia L. · de quinta para sexta, 14:15', quando: m(1500) }
    ];
  }

  var db = {
    _d: null,
    load: function () {
      if (db._d) return db._d;
      try { db._d = JSON.parse(localStorage.getItem(K.db)); } catch (e) { db._d = null; }
      if (!db._d || db._d.dia !== ymd(HOJE)) {
        var meus = (db._d && db._d.meus) || [];
        db._d = { dia: ymd(HOJE), agendamentos: seedAgendamentos(), notificacoes: seedNotificacoes(), meus: meus };
        db.save();
      }
      return db._d;
    },
    save: function () { localStorage.setItem(K.db, JSON.stringify(db._d)); },
    get: function (k) { return db.load()[k]; },
    push: function (k, v) { var d = db.load(); (d[k] = d[k] || []).unshift(v); db.save(); return v; },
    servico: function (id) { return seed.servicos.filter(function (s) { return s.id === id; })[0]; },
    prof: function (id) { return seed.profissionais.filter(function (p) { return p.id === id; })[0]; },
    notificar: function (tipo, titulo, txt) { db.push('notificacoes', { tipo: tipo, titulo: titulo, txt: txt, quando: new Date().toISOString(), novo: true }); }
  };

  /* ---------- agenda ---------- */
  var LOCAL = 'Império Facial · Dra. Jakelline Venturi, Joinville - SC';
  var agenda = {
    slots: function (dow) {
      if (dow === 0) return [];
      if (dow === 6) return ['09:00', '09:45', '10:30', '11:15', '12:00'];
      return ['09:00', '09:45', '10:30', '11:15', '13:30', '14:15', '15:00', '15:45', '16:30', '17:15', '18:00', '18:45'];
    },
    horarios: function (dataStr, profId) {
      var d = new Date(dataStr + 'T12:00:00'), agora = new Date();
      var ocupados = db.get('agendamentos').concat(db.get('meus')).filter(function (a) { return a.data === dataStr && a.prof === profId; }).map(function (a) { return a.hora; });
      return agenda.slots(d.getDay()).map(function (h) {
        var livre = hash(dataStr + profId + h) % 10 > 3 && ocupados.indexOf(h) < 0;
        if (dataStr === ymd(agora)) { var p = h.split(':'); if (+p[0] * 60 + +p[1] <= agora.getHours() * 60 + agora.getMinutes() + 60) livre = false; }
        return { h: h, livre: livre };
      });
    },
    livres: function (dataStr, profId) { return agenda.horarios(dataStr, profId).filter(function (h) { return h.livre; }).length; },
    criar: function (dados) {
      var ag = Object.assign({ id: 'm' + Date.now(), status: 'confirmado', origem: 'Site', criado: new Date().toISOString() }, dados);
      db.push('meus', ag);
      var s = db.servico(ag.servico);
      db.notificar('ag', 'Novo agendamento: ' + s.nome, fmt.primeiro(ag.nome) + ' · ' + fmt.data(ag.data) + ', ' + ag.hora + ' · pelo site');
      return ag;
    },
    _t: function (ag) {
      var s = db.servico(ag.servico), p = ag.hora.split(':');
      var ini = new Date(ag.data + 'T00:00:00'); ini.setHours(+p[0], +p[1], 0, 0);
      var fim = new Date(ini.getTime() + (s.dur || 60) * 60000);
      function f(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00'; }
      return { ini: f(ini), fim: f(fim) };
    },
    gcalUrl: function (ag) {
      var s = db.servico(ag.servico), pr = db.prof(ag.prof), t = agenda._t(ag);
      var det = s.nome + ' com ' + pr.nome + '.\nChegue 10 minutos antes e venha sem maquiagem, se possível.\n\nAgendamento demonstrativo · Império Facial (site de exemplo).';
      return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(s.nome + ' · Dra. Jakelline Venturi') +
        '&dates=' + t.ini + '/' + t.fim + '&details=' + encodeURIComponent(det) + '&location=' + encodeURIComponent(LOCAL) + '&ctz=America/Sao_Paulo';
    },
    ics: function (ag) {
      var s = db.servico(ag.servico), pr = db.prof(ag.prof), t = agenda._t(ag);
      var txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Imperio Facial//Demo//PT-BR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
        'UID:' + ag.id + '@jakellineventuri.demo', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
        'DTSTART;TZID=America/Sao_Paulo:' + t.ini, 'DTEND;TZID=America/Sao_Paulo:' + t.fim,
        'SUMMARY:' + s.nome + ' · Dra. Jakelline Venturi', 'DESCRIPTION:' + s.nome + ' com ' + pr.nome + '. Agendamento demonstrativo.',
        'LOCATION:' + LOCAL.replace(/,/g, '\\,'), 'BEGIN:VALARM', 'TRIGGER:-PT24H', 'ACTION:DISPLAY', 'DESCRIPTION:Lembrete do seu horário', 'END:VALARM',
        'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar;charset=utf-8' }));
      a.download = 'consulta-jakelline-venturi.ics'; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    }
  };

  /* ---------- notify (toasts) ---------- */
  function notify(msg, tipo) {
    var box = $('.toasts'); if (!box) { box = el('div', 'toasts'); document.body.appendChild(box); }
    var t = el('div', 'toast' + (tipo === 'erro' ? ' erro' : ''), ic(tipo === 'erro' ? 'alert' : 'check') + '<span>' + msg + '</span>');
    box.appendChild(t);
    requestAnimationFrame(function () { requestAnimationFrame(function () { t.classList.add('on'); }); });
    setTimeout(function () { t.classList.remove('on'); setTimeout(function () { t.remove(); }, 450); }, 4200);
  }

  /* ---------- ícones (SVG inline) ---------- */
  var P = {
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', arrowUR: '<path d="M7 17 17 7M8 7h9v9"/>', arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    check: '<path d="m5 12 5 5L20 7"/>', bell: '<path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    chat: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9.3 8.6c0 3.1 3 6.1 6.1 6.1l.8-1.7-2-.9-.9.8a4.4 4.4 0 0 1-2.3-2.3l.8-.9-.9-2z"/>',
    down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', pin: '<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    menu: '<path d="M4 8h16M4 16h10"/>', leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19c3-4 6-6 10-8"/>',
    syringe: '<path d="m18 2 4 4M15 5l4 4M17 7l-9.5 9.5-3-3L14 4M7.5 16.5 3 21M10 10l2 2"/>', drop: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>',
    spark: '<path d="M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z"/>', heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="m9 12 2 2 4-4"/>', file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    face: '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.5 15a5 5 0 0 0 7 0"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    coffee: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M11 3v3"/>', send: '<path d="M4 12 20 4l-6 16-3-7z"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor" stroke="none"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 0 2 2h13"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
    split: '<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>', refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/>'
  };
  function ic(n, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>'; }
  var GCAL = '<svg class="gcal-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" fill="#fff" stroke="#4285F4" stroke-width="1.5"/><path d="M3 7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v1H3z" fill="#4285F4"/><text x="12" y="18.2" text-anchor="middle" font-family="Arial, sans-serif" font-size="8.6" font-weight="700" fill="#1A73E8">31</text></svg>';
  window.JV = { ic: ic };
  $$('[data-ic]').forEach(function (s) { s.outerHTML = ic(s.dataset.ic, s.dataset.cls); });
  $$('[data-gcal]').forEach(function (s) { s.outerHTML = GCAL; });

  /* ---------- casca: topo, menu, rodapé ---------- */
  var MENU = [['index', 'Início'], ['sobre', 'Sobre'], ['harmonizacao', 'Harmonização'], ['servicos', 'Procedimentos'], ['conteudos', 'Conteúdos'], ['primeira-consulta', '1ª consulta'], ['contato', 'Contato']];
  function shell() {
    if (page === 'login') return;
    var u = auth.user(), ativo = document.body.dataset.menu || page;
    var top = el('div', 'topbar', '<div class="wrap"><span class="t-esq">Harmonização facial · Joinville/SC · atendimento com hora marcada</span>' +
      '<a href="contato.html"><span class="estrelas">★★★★★</span>5,0 no Google · 233 avaliações</a></div>');
    var links = MENU.slice(1).map(function (m) { return '<a href="' + m[0] + '.html"' + (ativo === m[0] ? ' class="ativo"' : '') + '>' + m[1] + '</a>'; }).join('');
    var nav = el('header', 'nav', '<div class="wrap">' +
      '<a class="marca" href="index.html" aria-label="Início"><img src="img/apple-touch-icon.png" alt="Monograma JV"><span class="marca-txt"><small>Império Facial</small><span class="assin">Jakelline Venturi</span></span></a>' +
      '<nav class="menu" aria-label="Principal">' + links + '</nav>' +
      '<div class="nav-acoes"><a class="btn btn-terra btn-sm" href="agenda.html">Agendar</a>' +
      '<div class="usuario"><button class="usuario-btn" type="button" aria-haspopup="true"><span class="avatar">' + esc(fmt.iniciais(u.nome)) + '</span>' + esc(fmt.primeiro(u.nome)) + '</button>' +
      '<div class="usuario-menu"><div class="quem">' + esc(u.nome) + '<small>' + esc(u.email) + '</small></div>' +
      '<a href="painel.html">' + ic('grid') + 'Minha área</a>' + (u.perfil === 'doutora' ? '<a href="painel.html?view=doutora">' + ic('bell') + 'Visão da doutora</a>' : '') +
      '<a href="agenda.html">' + ic('cal') + 'Agendar horário</a><button type="button" data-sair>' + ic('out') + 'Sair</button></div></div>' +
      '<button class="burger" type="button" aria-label="Abrir menu">' + ic('menu') + '</button></div></div>');
    var mob = el('div', 'menu-mob', '<div class="mm-topo"><span class="assin">Jakelline Venturi</span><button class="fechar" type="button" aria-label="Fechar menu">' + ic('x') + '</button></div>' +
      '<p class="folio">Sumário</p><nav>' + MENU.concat([['painel', 'Minha área'], ['agenda', 'Agendar']]).map(function (m, i) {
        return '<a href="' + m[0] + '.html"' + (ativo === m[0] ? ' class="ativo"' : '') + ' style="transition-delay:' + (0.12 + i * 0.04).toFixed(2) + 's"><span>' + pad(i + 1) + '</span>' + m[1] + '</a>';
      }).join('') + '</nav><div class="mm-pe"><span class="quem">Conectada como ' + esc(u.nome) + '</span>' +
      '<a class="btn btn-claro btn-bloco" href="agenda.html">Agendar avaliação ' + ic('arrow') + '</a><button class="btn btn-linha btn-bloco" style="--fg:var(--creme);border-color:rgba(245,240,230,.3)" type="button" data-sair>Sair ' + ic('out') + '</button></div>');
    document.body.insertBefore(mob, document.body.firstChild);
    document.body.insertBefore(nav, document.body.firstChild);
    document.body.insertBefore(top, document.body.firstChild);

    var foot = el('footer', 'rodape', '<div class="wrap">' +
      '<div class="rodape-cta"><h2>Seu rosto,<br><em>sua história</em>.</h2><div class="acoes"><a class="btn btn-terra" href="agenda.html">Agendar avaliação ' + ic('arrow') + '</a><button class="btn btn-claro" type="button" data-chat>' + ic('chat') + 'Conversar</button></div></div>' +
      '<div class="rodape-grid"><div><img class="logo-r" src="img/logo-claro.png" alt="Império Facial · Dra. Jakelline Venturi"><p>Harmonização facial com olhar clínico, naturalidade e acompanhamento de perto. Joinville, Santa Catarina.</p></div>' +
      '<div><h4>Navegue</h4><ul><li><a href="sobre.html">A doutora</a></li><li><a href="harmonizacao.html">Harmonização</a></li><li><a href="servicos.html">Procedimentos e valores</a></li><li><a href="conteudos.html">Conteúdos</a></li><li><a href="primeira-consulta.html">Primeira consulta</a></li></ul></div>' +
      '<div><h4>Atendimento</h4><ul><li>Segunda a sexta · 9h às 19h30</li><li>Sábado · 9h às 13h</li><li>Somente com hora marcada</li><li><a href="contato.html">Joinville · SC</a></li></ul></div>' +
      '<div><h4>Acompanhe</h4><ul><li><a href="painel.html">Minha área</a></li><li><a href="agenda.html">Agenda online</a></li></ul><div class="social" style="display:flex;gap:10px;margin-top:18px">' +
      '<a href="#" data-ig aria-label="Instagram">' + ic('ig') + '</a><a href="#" data-chat aria-label="WhatsApp (simulado)">' + ic('chat') + '</a><a href="contato.html" aria-label="Contato">' + ic('mail') + '</a></div></div></div>' +
      '<div class="rodape-base"><span>© ' + HOJE.getFullYear() + ' Império Facial · Dra. Jakelline Venturi</span><span>Site demonstrativo · dados fictícios</span><span>Fotos ilustrativas: Unsplash</span></div></div>' +
      '<span class="rodape-assin assin" aria-hidden="true">Jakelline</span>');
    document.body.appendChild(foot);
    var wpp = el('button', 'wpp-float', ic('chat')); wpp.type = 'button'; wpp.setAttribute('aria-label', 'Conversa simulada'); wpp.dataset.chat = '';
    document.body.appendChild(wpp);

    var usr = $('.usuario');
    $('.usuario-btn').addEventListener('click', function (e) { e.stopPropagation(); usr.classList.toggle('aberto'); });
    document.addEventListener('click', function (e) { if (!usr.contains(e.target)) usr.classList.remove('aberto'); });
    $('.burger').addEventListener('click', function () { mob.classList.add('aberto'); document.body.classList.add('noscroll'); });
    $('.fechar', mob).addEventListener('click', function () { mob.classList.remove('aberto'); document.body.classList.remove('noscroll'); });
    var onScroll = function () { nav.classList.toggle('rolou', window.scrollY > 12); };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* ---------- modal + conversa simulada ---------- */
  function modal(html, cls) {
    var m = el('div', 'modal', '<div class="modal-caixa ' + (cls || '') + '" role="dialog" aria-modal="true"><button class="modal-x" type="button" aria-label="Fechar">' + ic('x') + '</button>' + html + '</div>');
    document.body.appendChild(m); document.body.classList.add('noscroll');
    requestAnimationFrame(function () { requestAnimationFrame(function () { m.classList.add('on'); }); });
    function fechar() { m.classList.remove('on'); document.body.classList.remove('noscroll'); document.removeEventListener('keydown', esc_); setTimeout(function () { m.remove(); }, 420); }
    function esc_(e) { if (e.key === 'Escape') fechar(); }
    m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('.modal-x') || e.target.closest('[data-fechar]')) fechar(); });
    document.addEventListener('keydown', esc_);
    return { el: m, fechar: fechar };
  }
  var RESP = {
    'Quero agendar uma avaliação': 'Que bom! A primeira consulta dura cerca de 1 hora e custa R$ 250, valor abatido se o tratamento começar em até 30 dias. Você pode escolher o horário direto na <a href="agenda.html?serv=av"><u>agenda online</u></a>.',
    'Quais são os valores?': 'Os valores ficam na página de <a href="servicos.html"><u>procedimentos</u></a>. Toxina no terço superior a partir de R$ 1.390, preenchimento labial a partir de R$ 1.690. O plano exato sai na avaliação.',
    'Onde fica o consultório?': 'Ficamos em Joinville/SC, com atendimento só com hora marcada. O endereço completo vai na confirmação do agendamento.',
    'Dúvida sobre o pós': 'Nas primeiras 4 horas após a toxina, evite deitar e massagear a região. Sem academia e sauna por 48 h. Qualquer sinal diferente, fale com a gente no mesmo dia.'
  };
  function chatSimulado() {
    var u = auth.user();
    var m = modal('<div class="chat"><div class="chat-topo"><img src="img/doutora-retrato.webp" alt=""><div><b>Equipe Dra. Jakelline</b><small>Conversa simulada · demonstração</small></div></div>' +
      '<div class="chat-msgs"></div><div class="chat-rapidas">' + Object.keys(RESP).map(function (k) { return '<button type="button">' + k + '</button>'; }).join('') + '</div>' +
      '<form class="chat-form"><input type="text" placeholder="Escreva uma mensagem…" aria-label="Mensagem"><button type="submit" aria-label="Enviar">' + ic('send') + '</button></form>' +
      '<div class="chat-aviso">Demonstração: nenhuma mensagem é enviada ao WhatsApp real.</div></div>', 'chat-cx');
    var box = $('.chat-msgs', m.el);
    function bolha(txt, quem) { var b = el('div', 'bolha ' + quem, txt); box.appendChild(b); box.scrollTop = box.scrollHeight; return b; }
    function responde(txt) {
      var d = bolha('digitando…', 'ela digitando');
      setTimeout(function () { d.remove(); bolha(txt, 'ela'); }, SHOT ? 0 : 1100);
    }
    bolha('Olá, ' + esc(fmt.primeiro(u.nome)) + '! Aqui é a equipe da Dra. Jakelline. Como podemos ajudar? 🌿', 'ela');
    function enviar(txt) {
      if (!txt.trim()) return;
      bolha(esc(txt), 'eu');
      db.notificar('msg', 'Mensagem no WhatsApp (simulada)', fmt.primeiro(u.nome) + ': "' + txt.slice(0, 60) + '"');
      responde(RESP[txt] || 'Recebemos sua mensagem! Numa conversa real, a equipe responde em horário comercial. Enquanto isso, você pode <a href="agenda.html"><u>agendar pelo site</u></a>.');
    }
    $$('.chat-rapidas button', m.el).forEach(function (b) { b.addEventListener('click', function () { enviar(b.textContent); }); });
    $('.chat-form', m.el).addEventListener('submit', function (e) { e.preventDefault(); var i = $('input', this); enviar(i.value); i.value = ''; });
  }
  function igSimulado() {
    modal('<div class="modal-corpo"><p class="kicker">Instagram</p><h3>Perfil da doutora</h3><p class="muted">Nesta demonstração o botão não sai do site. Na versão final, ele abre o perfil oficial do Instagram da Dra. Jakelline Venturi, com os bastidores e resultados publicados por ela.</p><button class="btn btn-sm" type="button" data-fechar>Entendi</button></div>');
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-chat]'); if (c) { e.preventDefault(); chatSimulado(); return; }
    var g = e.target.closest('[data-ig]'); if (g) { e.preventDefault(); igSimulado(); return; }
    var s = e.target.closest('[data-sair]'); if (s) { e.preventDefault(); auth.logout(); return; }
    var a = e.target.closest('[data-artigo]'); if (a) { e.preventDefault(); abrirArtigo(a.dataset.artigo); }
  });

  /* ---------- animações de entrada ---------- */
  function revelar() {
    var alvos = $$('.reveal, .reveal-img, .split-linha, .tl-item, .jornada li, [data-conta]');
    if (SHOT || !('IntersectionObserver' in window)) { alvos.forEach(entrou); return; }
    $$('[data-conta]').forEach(function (a) { a.textContent = (a.dataset.pre || '') + '0' + (a.dataset.suf || ''); });
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { entrou(e.target); io.unobserve(e.target); } }); }, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
    alvos.forEach(function (a) { io.observe(a); });
    // garantia: o que já passou pela tela (rolagem rápida ou link para âncora) aparece mesmo sem o observer disparar
    var pend = false;
    function varrer() {
      pend = false;
      alvos = alvos.filter(function (a) {
        if (a.classList.contains('in')) return false;
        if (a.getBoundingClientRect().top < innerHeight) { entrou(a); io.unobserve(a); return false; }
        return true;
      });
      if (!alvos.length) removeEventListener('scroll', agendar);
    }
    function agendar() { if (!pend) { pend = true; setTimeout(varrer, 250); } }
    addEventListener('scroll', agendar, { passive: true });
    addEventListener('load', agendar);
  }
  function entrou(a) {
    a.classList.add('in');
    if (a.dataset.conta != null) contar(a);
  }
  function contar(a) {
    var alvo = parseFloat(a.dataset.conta), dec = (a.dataset.conta.split('.')[1] || '').length, pre = a.dataset.pre || '', suf = a.dataset.suf || '';
    function f(v) { return pre + v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf; }
    if (SHOT) { a.textContent = f(alvo); return; }
    var t0 = null; function passo(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / 1600); a.textContent = f(alvo * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(passo); }
    requestAnimationFrame(passo);
  }

  /* ---------- componentes ---------- */
  function initBA() {
    $$('.ba').forEach(function (ba) {
      var mover = function (x) { var r = ba.getBoundingClientRect(); var p = Math.max(3, Math.min(97, (x - r.left) / r.width * 100)); ba.style.setProperty('--p', p + '%'); };
      var ativo = false;
      ba.addEventListener('pointerdown', function (e) { ativo = true; ba.setPointerCapture(e.pointerId); mover(e.clientX); });
      ba.addEventListener('pointermove', function (e) { if (ativo) mover(e.clientX); });
      ba.addEventListener('pointerup', function () { ativo = false; });
      ba.addEventListener('keydown', function (e) {
        var p = parseFloat(getComputedStyle(ba).getPropertyValue('--p')) || 50;
        if (e.key === 'ArrowLeft') ba.style.setProperty('--p', Math.max(3, p - 5) + '%');
        if (e.key === 'ArrowRight') ba.style.setProperty('--p', Math.min(97, p + 5) + '%');
      });
    });
  }
  function initAcc() {
    $$('.acc-item button').forEach(function (b) {
      b.addEventListener('click', function () { var it = b.closest('.acc-item'); var ab = !it.classList.contains('aberto'); $$('.acc-item', it.parentNode).forEach(function (x) { x.classList.remove('aberto'); }); it.classList.toggle('aberto', ab); b.setAttribute('aria-expanded', ab); });
    });
  }
  function cartaPaciente(d) {
    return '<article class="carta-p reveal"><div class="estrelas">★★★★★</div><blockquote>' + esc(d.txt) + '</blockquote>' +
      '<div class="quem"><span class="avatar">' + fmt.iniciais(d.nome) + '</span><span>' + esc(d.nome) + '<small>' + esc(d.proc) + ' · depoimento ilustrativo</small></span></div></article>';
  }
  function cardArtigo(a, i) {
    return '<button class="artigo-card reveal" type="button" data-artigo="' + a.id + '" style="--d:' + (i % 3) * 0.1 + 's"><div class="img"><img src="' + a.img + '" alt="" loading="lazy"><span class="cat">' + esc(a.cat) + '</span></div>' +
      '<span class="meta">' + a.data + ' · ' + a.min + ' min de leitura</span><h3>' + esc(a.titulo) + '</h3><p class="muted">' + esc(a.resumo) + '</p><span class="link-seta">Ler artigo ' + ic('arrow') + '</span></button>';
  }
  function abrirArtigo(id) {
    var a = seed.artigos.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    modal('<article class="leitura"><div class="capa-art"><img src="' + a.img + '" alt=""></div><div class="texto"><span class="kicker">' + esc(a.cat) + ' · ' + a.min + ' min</span><h2>' + esc(a.titulo) + '</h2>' +
      a.texto.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
      '<div class="assina"><img src="img/doutora-retrato.webp" alt=""><span><b>Dra. Jakelline Venturi</b><br><span class="muted">Texto demonstrativo · conteúdo informativo, não substitui consulta.</span></span></div>' +
      '<p style="margin-top:22px"><a class="btn btn-terra btn-sm" href="agenda.html?serv=av">Agendar avaliação ' + ic('arrow') + '</a></p></div></article>', 'larga');
  }

  /* ---------- páginas ---------- */
  var paginas = {};

  paginas.login = function () {
    var f = $('#form-login'), u = auth.user();
    var volta = qs.get('volta') || 'index.html';
    if (!/^[\w.-]+\.html$/.test(volta)) volta = 'index.html';
    if (u) { $('#nome').value = u.nome; $('#email').value = u.email; }
    var regras = {
      nome: function (v) { return v.trim().length >= 3 && /[A-Za-zÀ-ú]{2,}/.test(v) ? '' : 'Digite seu nome (mínimo de 3 letras).'; },
      email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Digite um e-mail válido, como nome@email.com.'; },
      senha: function (v) { return v.length >= 6 ? '' : 'A senha precisa ter pelo menos 6 caracteres.'; }
    };
    function checa(id, mostrar) {
      var inp = $('#' + id), c = inp.closest('.campo'), erro = regras[id](inp.value);
      if (mostrar) { c.classList.toggle('erro', !!erro); $('.erro-msg', c).textContent = erro; }
      c.classList.toggle('ok', !erro);
      return !erro;
    }
    Object.keys(regras).forEach(function (id) {
      var inp = $('#' + id);
      inp.addEventListener('blur', function () { if (inp.value) checa(id, true); });
      inp.addEventListener('input', function () { if (inp.closest('.campo').classList.contains('erro')) checa(id, true); else checa(id, false); });
    });
    var barras = $$('.forca i');
    $('#senha').addEventListener('input', function () {
      var v = this.value, n = 0;
      if (v.length >= 6) n++; if (v.length >= 10) n++; if (/[A-Z]/.test(v) && /[a-z]/.test(v)) n++; if (/\d/.test(v) || /[^\w]/.test(v)) n++;
      var cor = ['#C0533F', '#C47A5A', '#8A9A7B', '#5F6E52'][Math.max(0, n - 1)];
      barras.forEach(function (b, i) { b.style.background = i < n ? cor : ''; });
      $('#forca-txt').textContent = v ? ['Senha fraca', 'Senha razoável', 'Senha boa', 'Senha forte'][Math.max(0, n - 1)] : '';
    });
    $('#ver-senha').addEventListener('click', function () {
      var s = $('#senha'), ver = s.type === 'password'; s.type = ver ? 'text' : 'password';
      this.innerHTML = ic(ver ? 'eyeOff' : 'eye'); this.setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha');
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = ['nome', 'email', 'senha'].map(function (id) { return checa(id, true); }).every(Boolean);
      if (!ok) { notify('Confira os campos destacados.', 'erro'); var p = $('.campo.erro input'); if (p) p.focus(); return; }
      var perfil = ($('input[name="perfil"]:checked') || {}).value || 'paciente';
      auth.login($('#nome').value, $('#email').value, perfil);
      var btn = $('button[type="submit"]', f); btn.disabled = true; btn.innerHTML = 'Entrando…';
      setTimeout(function () { location.href = perfil === 'doutora' ? 'painel.html?view=doutora' : volta; }, 650);
    });
  };

  paginas.index = function () {
    $('#cartas-home').innerHTML = seed.depoimentos.slice(0, 3).map(cartaPaciente).join('');
    $('#artigos-home').innerHTML = seed.artigos.slice(0, 3).map(cardArtigo).join('');
    var fl = $('.flutua'), img = fl && $('img', fl);
    if (fl && matchMedia('(hover: hover)').matches) {
      $$('.sumario a').forEach(function (a) {
        a.addEventListener('mouseenter', function () { img.src = a.dataset.img; fl.classList.add('on'); });
        a.addEventListener('mouseleave', function () { fl.classList.remove('on'); });
        a.addEventListener('mousemove', function (e) { fl.style.left = e.clientX + 'px'; fl.style.top = e.clientY + 'px'; });
      });
    }
  };

  paginas.harmonizacao = function () {
    var Z = {
      testa: { zona: 'Terço superior', t: 'Linhas da testa', p: 'A toxina botulínica relaxa o músculo frontal na medida certa: as linhas suavizam e a sobrancelha continua se movendo.', proc: 'Toxina botulínica', link: '#toxina' },
      glabela: { zona: 'Terço superior', t: 'Glabela, o "11" entre as sobrancelhas', p: 'É a região que mais transmite cansaço e preocupação. Pequenas doses devolvem um olhar mais leve.', proc: 'Toxina botulínica', link: '#toxina' },
      olhos: { zona: 'Terço superior', t: 'Pés de galinha', p: 'Tratamos as linhas do sorriso dos olhos sem tirar a expressão, que é parte da sua personalidade.', proc: 'Toxina botulínica', link: '#toxina' },
      olheiras: { zona: 'Terço médio', t: 'Olheiras e sulco lacrimal', p: 'Com ácido hialurônico de baixa densidade, suavizamos a sombra abaixo dos olhos. Exige técnica e anatomia precisas.', proc: 'Preenchedores', link: '#preenchedores' },
      malar: { zona: 'Terço médio', t: 'Maçãs do rosto', p: 'Repor a sustentação do malar ilumina o olhar e suaviza o bigode chinês de forma indireta.', proc: 'Preenchedores', link: '#preenchedores' },
      labios: { zona: 'Terço inferior', t: 'Lábios', p: 'Hidratação, contorno e proporção. O volume vem depois, se fizer sentido para o seu rosto.', proc: 'Preenchedores', link: '#preenchedores' },
      mandibula: { zona: 'Terço inferior', t: 'Contorno da mandíbula', p: 'Definimos a linha do rosto com preenchedor e, quando há flacidez, associamos bioestimuladores.', proc: 'Preenchedores + bioestimuladores', link: '#bioestimuladores' },
      mento: { zona: 'Terço inferior', t: 'Queixo (mento)', p: 'Pequenas projeções no queixo equilibram o perfil e harmonizam nariz e lábios.', proc: 'Preenchedores', link: '#preenchedores' }
    };
    var info = $('.mapa-info .det');
    function mostra(z) {
      var d = Z[z]; if (!d) return;
      $$('.ponto-mapa, .mapa-chips .chip').forEach(function (b) { b.classList.toggle('ativo', b.dataset.z === z); });
      info.innerHTML = '<span class="zona">' + d.zona + '</span><h3>' + d.t + '</h3><p class="lead">' + d.p + '</p><p class="muted" style="font-size:14px">Indicação mais comum: <b>' + d.proc + '</b></p>' +
        '<a class="link-seta" href="' + d.link + '">Ver o procedimento ' + ic('arrow') + '</a>';
      info.animate && info.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.22,.8,.2,1)' });
    }
    $$('.ponto-mapa, .mapa-chips .chip').forEach(function (b) { b.addEventListener('click', function () { mostra(b.dataset.z); }); });
    mostra('glabela');
    initBA(); initAcc();
  };

  paginas.sobre = function () {
    var tl = $('.timeline'), fill = $('.tl-fill');
    function enche() { var r = tl.getBoundingClientRect(), vh = innerHeight; var p = Math.max(0, Math.min(1, (vh * 0.6 - r.top) / r.height)); fill.style.setProperty('--fill', (SHOT ? 100 : p * 100) + '%'); }
    window.addEventListener('scroll', enche, { passive: true }); enche();
  };

  paginas.conteudos = function () {
    var d = seed.artigos[2];
    $('#destaque').innerHTML = '<div class="img reveal-img"><img src="' + d.img + '" alt=""></div><div class="reveal"><span class="kicker">Em destaque · ' + d.cat + '</span><h2>' + esc(d.titulo) + '</h2><p class="lead">' + esc(d.resumo) + '</p><p class="muted" style="font-size:14px">' + d.data + ' · ' + d.min + ' min de leitura</p><span class="link-seta">Ler artigo ' + ic('arrow') + '</span></div>';
    $('#destaque').dataset.artigo = d.id;
    var cats = ['Todos'].concat(seed.artigos.map(function (a) { return a.cat; }).filter(function (c, i, arr) { return arr.indexOf(c) === i; }));
    var fil = $('#filtros-art');
    fil.innerHTML = cats.map(function (c, i) { return '<button class="chip' + (i ? '' : ' ativo') + '" type="button">' + c + '</button>'; }).join('');
    function render(cat) {
      $('#lista-art').innerHTML = seed.artigos.filter(function (a) { return cat === 'Todos' || a.cat === cat; }).map(cardArtigo).join('');
      $$('#lista-art .reveal').forEach(function (x) { x.classList.add('in'); });
    }
    $$('.chip', fil).forEach(function (b) { b.addEventListener('click', function () { $$('.chip', fil).forEach(function (x) { x.classList.remove('ativo'); }); b.classList.add('ativo'); render(b.textContent); }); });
    $('#lista-art').innerHTML = seed.artigos.map(cardArtigo).join('');
    $('#form-news').addEventListener('submit', function (e) {
      e.preventDefault(); var v = $('input', this).value;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { notify('Digite um e-mail válido.', 'erro'); return; }
      this.reset(); notify('Inscrição simulada! Nenhum e-mail foi cadastrado de verdade.');
    });
  };

  paginas['primeira-consulta'] = function () {
    var salvos = []; try { salvos = JSON.parse(localStorage.getItem(K.levar)) || []; } catch (e) { }
    var cks = $$('.levar input');
    function atualiza() {
      var n = cks.filter(function (c) { return c.checked; }).length;
      $('.progresso i').style.setProperty('--v', (n / cks.length * 100) + '%');
      $('#levar-txt').textContent = n === cks.length ? 'Tudo pronto para a sua consulta!' : n + ' de ' + cks.length + ' itens separados';
    }
    cks.forEach(function (c, i) {
      c.checked = salvos.indexOf(i) > -1;
      c.addEventListener('change', function () { localStorage.setItem(K.levar, JSON.stringify(cks.map(function (x, j) { return x.checked ? j : -1; }).filter(function (j) { return j > -1; }))); atualiza(); });
    });
    atualiza();
    var R = {
      'Linhas de expressão': ['Toxina botulínica', 'Na avaliação, observamos a força dos músculos da testa, glabela e olhos para definir a dose sem congelar a expressão.', 'tx-sup'],
      'Olheiras': ['Preenchimento de olheiras', 'Primeiro entendemos se a olheira é de volume, de pigmento ou mista. Só a de volume responde ao preenchedor.', 'pr-olh'],
      'Lábios finos': ['Preenchimento labial', 'Começamos por hidratação e contorno. O volume entra na medida da proporção do seu rosto.', 'pr-lab'],
      'Flacidez': ['Bioestimuladores de colágeno', 'Um protocolo de 2 a 3 sessões estimula o seu próprio colágeno, com resultado progressivo e natural.', 'bio-pl'],
      'Contorno do rosto': ['Mandíbula, mento e malar', 'Pequenos pontos de sustentação redesenham o contorno, sempre respeitando a sua anatomia.', 'pr-man'],
      'Textura e manchas': ['Skinbooster e protocolos de pele', 'Viço, poros e manchas leves melhoram com skinbooster, peelings e microagulhamento.', 'bio-sb']
    };
    var res = $('.queixa-res');
    $$('#queixas .chip').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#queixas .chip').forEach(function (x) { x.classList.toggle('ativo', x === b); });
        var r = R[b.textContent];
        res.innerHTML = '<span class="kicker">Possível caminho</span><h3 style="font-size:1.6rem;margin:4px 0 8px">' + r[0] + '</h3><p style="margin:0 0 14px">' + r[1] + '</p>' +
          '<div style="display:flex;gap:12px;flex-wrap:wrap"><a class="btn btn-sm" href="agenda.html?serv=av">Agendar avaliação ' + ic('arrow') + '</a><a class="link-seta" href="agenda.html?serv=' + r[2] + '">Ver horários do procedimento</a></div>' +
          '<p class="muted" style="font-size:12.5px;margin:12px 0 0">Sugestão ilustrativa. A indicação real só acontece na consulta.</p>';
        res.classList.remove('on'); void res.offsetWidth; res.classList.add('on');
      });
    });
    var q0 = $('#queixas .chip'); if (q0) q0.click();
    initAcc();
  };

  paginas.servicos = function () {
    var plano = []; try { plano = JSON.parse(localStorage.getItem(K.plano)) || []; } catch (e) { }
    var lista = $('#cardapio');
    lista.innerHTML = seed.cats.map(function (c) {
      var itens = seed.servicos.filter(function (s) { return s.cat === c.id; });
      return '<section class="cardapio-grupo reveal" data-cat="' + c.id + '"><h2>' + c.nome + ' <small>' + itens.length + ' opç' + (itens.length > 1 ? 'ões' : 'ão') + '</small></h2>' + itens.map(function (s) {
        return '<div class="item-serv"><div><div class="linha1"><h3>' + s.nome + '</h3><span class="pontilhado"></span><span class="preco">' + (s.preco ? 'R$ ' + s.preco.toLocaleString('pt-BR') : 'Cortesia') + '</span></div>' +
          '<p>' + s.desc + '</p><div class="meta"><span>' + ic('clock') + ' ' + fmt.dur(s.dur) + '</span><span>' + ic('user') + ' ' + seed.profissionais.filter(function (p) { return p.faz.indexOf(s.id) > -1; }).map(function (p) { return p.nome.replace('Dra. ', 'Dra. ').split(' ').slice(0, 2).join(' '); }).join(' ou ') + '</span></div></div>' +
          '<div class="acoes"><button class="add-plano" type="button" data-id="' + s.id + '">' + ic('plus') + '<span>Adicionar ao plano</span></button><a class="btn btn-sm btn-linha" href="agenda.html?serv=' + s.id + '">Agendar</a></div></div>';
      }).join('') + '</section>';
    }).join('');
    function salva() { localStorage.setItem(K.plano, JSON.stringify(plano)); }
    function render() {
      $$('.add-plano').forEach(function (b) { var tem = plano.indexOf(b.dataset.id) > -1; b.classList.toggle('no', tem); b.innerHTML = ic(tem ? 'check' : 'plus') + '<span>' + (tem ? 'No seu plano' : 'Adicionar ao plano') + '</span>'; });
      var box = $('#plano-itens'), tot = 0;
      if (!plano.length) { box.innerHTML = '<div class="vazio">Toque em "Adicionar ao plano" para montar uma estimativa.</div>'; }
      else box.innerHTML = '<ul>' + plano.map(function (id) { var s = db.servico(id); tot += s.preco; return '<li><span>' + s.nome + '</span><span>' + fmt.brl(s.preco) + ' <button type="button" data-tira="' + id + '" aria-label="Remover">' + ic('x') + '</button></span></li>'; }).join('') + '</ul>';
      $('#plano-total').textContent = fmt.brl(tot).replace('Cortesia', 'R$ 0');
      $('#plano-n').textContent = plano.length + (plano.length === 1 ? ' item' : ' itens');
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.add-plano'); if (b) { var id = b.dataset.id, i = plano.indexOf(id); if (i > -1) plano.splice(i, 1); else { plano.push(id); notify('Adicionado ao seu plano: ' + db.servico(id).nome); } salva(); render(); }
      var t = e.target.closest('[data-tira]'); if (t) { plano.splice(plano.indexOf(t.dataset.tira), 1); salva(); render(); }
    });
    $$('#filtros-serv .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        $$('#filtros-serv .chip').forEach(function (x) { x.classList.toggle('ativo', x === c); });
        $$('.cardapio-grupo').forEach(function (g) { g.hidden = !(c.dataset.cat === 'todos' || g.dataset.cat === c.dataset.cat); g.classList.add('in'); });
      });
    });
    $('#plano-enviar').addEventListener('click', function () {
      if (!plano.length) { notify('Seu plano está vazio. Adicione ao menos um procedimento.', 'erro'); return; }
      location.href = 'agenda.html?serv=av&plano=1';
    });
    render();
  };

  paginas.agenda = function () {
    var u = auth.user();
    var st = { cat: 'consulta', serv: null, prof: null, data: null, hora: null, mes: new Date(HOJE.getFullYear(), HOJE.getMonth(), 1) };
    var pre = db.servico(qs.get('serv') || '');
    if (pre) {
      st.cat = pre.cat; st.serv = pre.id;
      var so = seed.profissionais.filter(function (p) { return p.faz.indexOf(pre.id) > -1; });
      if (so.length === 1) st.prof = so[0].id;
      if (SHOT && st.prof) {
        for (var i = 1; i < 21; i++) {
          var dd = addDias(HOJE, i), sd = ymd(dd), lv = agenda.horarios(sd, st.prof).filter(function (h) { return h.livre; });
          if (dd.getDay() > 0 && dd.getDay() < 6 && lv.length > 2) { st.data = sd; st.hora = lv[2].h; st.mes = new Date(dd.getFullYear(), dd.getMonth(), 1); break; }
        }
      }
    }
    var E = { tabs: $('#cat-tabs'), servs: $('#servs'), pros: $('#pros'), cal: $('#cal'), horas: $('#horas'), resumo: $('#resumo') };
    E.tabs.innerHTML = seed.cats.map(function (c) { return '<button class="chip" type="button" data-cat="' + c.id + '">' + c.nome + '</button>'; }).join('');
    E.tabs.addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (!b) return; st.cat = b.dataset.cat; render(); });
    function profsDo(id) { return seed.profissionais.filter(function (p) { return p.faz.indexOf(id) > -1; }); }
    function etapa(n, feita, bloq) { var x = $('#etapa-' + n); x.classList.toggle('feita', !!feita); x.classList.toggle('bloq', !!bloq); }
    function render() {
      $$('[data-cat]', E.tabs).forEach(function (b) { b.classList.toggle('ativo', b.dataset.cat === st.cat); });
      E.servs.innerHTML = seed.servicos.filter(function (s) { return s.cat === st.cat; }).map(function (s) {
        return '<button class="serv-op' + (st.serv === s.id ? ' sel' : '') + '" type="button" data-s="' + s.id + '"><b>' + s.nome + '</b><br><small>' + fmt.dur(s.dur) + ' · ' + fmt.brl(s.preco) + '</small></button>';
      }).join('');
      var ps = st.serv ? profsDo(st.serv) : [];
      if (st.serv && ps.length === 1) st.prof = ps[0].id;
      if (st.prof && ps.map(function (p) { return p.id; }).indexOf(st.prof) < 0) { st.prof = null; }
      E.pros.innerHTML = seed.profissionais.map(function (p) {
        var pode = !st.serv || ps.indexOf(p) > -1;
        return '<button class="pro-op' + (st.prof === p.id ? ' sel' : '') + '" type="button" data-p="' + p.id + '"' + (pode ? '' : ' disabled') + '>' +
          (p.foto ? '<img src="' + p.foto + '" alt="">' : '<span class="avatar">' + fmt.iniciais(p.nome) + '</span>') + '<span><b>' + p.nome + '</b><small>' + (pode ? p.cargo : 'Não realiza este procedimento') + '</small></span></button>';
      }).join('');
      renderCal(); renderHoras(); renderResumo();
      etapa(1, st.serv); etapa(2, st.prof, !st.serv); etapa(3, st.data && st.hora, !st.prof);
    }
    function renderCal() {
      var m = st.mes, ano = m.getFullYear(), mes = m.getMonth();
      var ini = new Date(ano, mes, 1).getDay(), dias = new Date(ano, mes + 1, 0).getDate();
      var podeVoltar = new Date(ano, mes, 1) > new Date(HOJE.getFullYear(), HOJE.getMonth(), 1);
      var limite = addDias(HOJE, 60);
      var h = '<div class="cal-topo"><button type="button" data-mes="-1" aria-label="Mês anterior"' + (podeVoltar ? '' : ' disabled') + '>' + ic('left') + '</button><h3>' + MES[mes].charAt(0).toUpperCase() + MES[mes].slice(1) + ' ' + ano + '</h3><button type="button" data-mes="1" aria-label="Próximo mês"' + (new Date(ano, mes + 1, 1) > limite ? ' disabled' : '') + '>' + ic('right') + '</button></div>';
      h += '<div class="cal-grid">' + ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(function (d) { return '<span class="dow">' + d + '</span>'; }).join('');
      for (var i = 0; i < ini; i++) h += '<span></span>';
      for (var d = 1; d <= dias; d++) {
        var dt = new Date(ano, mes, d, 12), s = ymd(dt), passado = dt < HOJE && s !== ymd(HOJE), livres = (!passado && st.prof && dt <= limite) ? agenda.livres(s, st.prof) : 0;
        var dis = passado || dt.getDay() === 0 || dt > limite || (st.prof && !livres);
        h += '<button type="button" data-d="' + s + '" class="' + (s === ymd(HOJE) ? 'hoje ' : '') + (st.data === s ? 'sel ' : '') + (!dis && livres && livres <= 3 ? 'poucos' : '') + '"' + (dis ? ' disabled' : '') + '>' + d + '</button>';
      }
      h += '</div><div class="cal-legenda"><span><i style="display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--salvia);margin-right:6px"></i>Últimos horários</span><span><i style="display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--terra);margin-right:6px"></i>Hoje</span><span>Domingo fechado · sábado até 13h</span></div>';
      E.cal.innerHTML = h;
    }
    function renderHoras() {
      if (!st.data || !st.prof) { E.horas.innerHTML = '<p class="vazio-msg">' + (st.prof ? 'Escolha um dia no calendário para ver os horários.' : 'Escolha o procedimento e a profissional primeiro.') + '</p>'; return; }
      var hs = agenda.horarios(st.data, st.prof), grupos = [['Manhã', function (h) { return h < '12:30'; }], ['Tarde', function (h) { return h >= '12:30' && h < '18:00'; }], ['Noite', function (h) { return h >= '18:00'; }]];
      E.horas.innerHTML = '<p class="muted" style="margin:0 0 4px;font-size:14px">' + fmt.data(st.data) + '</p>' + grupos.map(function (g) {
        var l = hs.filter(function (x) { return g[1](x.h); }); if (!l.length) return '';
        return '<p class="periodo">' + g[0] + '</p><div class="horas">' + l.map(function (x) { return '<button type="button" data-h="' + x.h + '"' + (x.livre ? '' : ' disabled') + (st.hora === x.h ? ' class="sel"' : '') + '>' + x.h + '</button>'; }).join('') + '</div>';
      }).join('');
    }
    function renderResumo() {
      var s = st.serv && db.servico(st.serv), p = st.prof && db.prof(st.prof);
      var linhas = [['Procedimento', s ? s.nome : '—'], ['Profissional', p ? p.nome : '—'], ['Data', st.data ? fmt.data(st.data) : '—'], ['Horário', st.hora || '—'], ['Duração', s ? fmt.dur(s.dur) : '—'], ['Valor', s ? fmt.brl(s.preco) : '—']];
      $('#resumo-dl').innerHTML = linhas.map(function (l) { return '<div><dt>' + l[0] + '</dt><dd>' + l[1] + '</dd></div>'; }).join('');
      $('#confirmar').disabled = !(s && p && st.data && st.hora);
    }
    E.servs.addEventListener('click', function (e) { var b = e.target.closest('[data-s]'); if (!b) return; st.serv = b.dataset.s; st.hora = null; render(); if (innerWidth < 1020) $('#etapa-2').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    E.pros.addEventListener('click', function (e) { var b = e.target.closest('[data-p]'); if (!b || b.disabled) return; st.prof = b.dataset.p; st.data = null; st.hora = null; render(); });
    E.cal.addEventListener('click', function (e) {
      var m = e.target.closest('[data-mes]'); if (m && !m.disabled) { st.mes = new Date(st.mes.getFullYear(), st.mes.getMonth() + +m.dataset.mes, 1); renderCal(); return; }
      var d = e.target.closest('[data-d]'); if (!d || d.disabled) return; st.data = d.dataset.d; st.hora = null; render();
    });
    E.horas.addEventListener('click', function (e) { var b = e.target.closest('[data-h]'); if (!b || b.disabled) return; st.hora = b.dataset.h; render(); });
    $('#ag-nome').value = u.nome; $('#ag-email').value = u.email;
    if (qs.get('plano') === '1') { var pl = []; try { pl = JSON.parse(localStorage.getItem(K.plano)) || []; } catch (e) { } if (pl.length) $('#ag-obs').value = 'Tenho interesse em: ' + pl.map(function (id) { return db.servico(id).nome; }).join(', ') + '.'; }
    $('#confirmar').addEventListener('click', function () {
      var nome = $('#ag-nome').value.trim(), email = $('#ag-email').value.trim();
      if (nome.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { notify('Confira seu nome e e-mail no resumo.', 'erro'); return; }
      var ag = agenda.criar({ servico: st.serv, prof: st.prof, data: st.data, hora: st.hora, nome: nome, email: email, obs: $('#ag-obs').value.trim() });
      var s = db.servico(ag.servico), p = db.prof(ag.prof);
      var m = modal('<div class="confirmado"><div class="selo-ok">' + ic('check') + '</div><span class="kicker">Horário reservado</span><h2>Até breve, ' + esc(fmt.primeiro(nome)) + '!</h2>' +
        '<div class="bilhete"><span><b>' + s.nome + '</b></span><span>' + ic('cal') + ' ' + fmt.data(ag.data) + ' · ' + ag.hora + '</span><span>' + ic('user') + ' ' + p.nome + '</span><span>' + ic('pin') + ' Joinville · SC (endereço enviado na confirmação)</span><span class="muted" style="font-size:12.5px">Protocolo ' + ag.id.toUpperCase().slice(-6) + ' · agendamento demonstrativo</span></div>' +
        '<div class="acoes"><a class="btn btn-terra" target="_blank" rel="noopener" href="' + agenda.gcalUrl(ag) + '">' + GCAL + 'Adicionar ao Google Agenda</a><button class="btn btn-linha" type="button" id="baixar-ics">' + ic('down') + 'Baixar .ics</button></div>' +
        '<p style="margin-top:18px"><a class="link-seta" href="painel.html">Ver na minha área ' + ic('arrow') + '</a></p></div>', 'larga');
      $('#baixar-ics', m.el).addEventListener('click', function () { agenda.ics(ag); notify('Arquivo .ics gerado.'); });
      notify('Agendamento confirmado (demonstração). A doutora foi notificada no painel.');
      st.hora = null; render();
    });
    render();
  };

  paginas.painel = function () {
    var u = auth.user();
    var view = qs.get('view') || (u.perfil === 'doutora' ? 'doutora' : 'paciente');
    $('#ola').innerHTML = view === 'doutora' ? 'Bom dia, <em>doutora</em>.' : 'Olá, <em>' + esc(fmt.primeiro(u.nome)) + '</em>.';
    function troca(v) {
      view = v;
      $$('.abas button').forEach(function (b) { b.classList.toggle('ativo', b.dataset.v === v); b.setAttribute('aria-selected', b.dataset.v === v); });
      $('#view-paciente').hidden = v !== 'paciente'; $('#view-doutora').hidden = v !== 'doutora';
      $('#ola').innerHTML = v === 'doutora' ? 'Bom dia, <em>doutora</em>.' : 'Olá, <em>' + esc(fmt.primeiro(u.nome)) + '</em>.';
      $('#painel-sub').textContent = v === 'doutora' ? 'Visão da doutora: agenda do dia, Google Agenda conectado e notificações de cada novo agendamento.' : 'Seu plano de tratamento, próximos retornos e os cuidados desta semana.';
      history.replaceState(null, '', 'painel.html' + (v === 'doutora' ? '?view=doutora' : ''));
      if (v === 'doutora') renderDoutora(); else renderPaciente();
    }
    $$('.abas button').forEach(function (b) { b.addEventListener('click', function () { troca(b.dataset.v); }); });

    /* paciente */
    function renderPaciente() {
      var etapas = [
        ['Consulta de avaliação e mapeamento facial', -84, 'feito'], ['Toxina botulínica · terço superior', -70, 'feito'], ['Revisão da toxina (15 dias)', -55, 'feito'],
        ['Bioestimulador de colágeno · sessão 1', -35, 'feito'], ['Bioestimulador de colágeno · sessão 2', 11, 'proximo'], ['Skinbooster + fotos de evolução', 46, '']
      ];
      var feitos = etapas.filter(function (e) { return e[2] === 'feito'; }).length, pct = feitos / etapas.length, C = 2 * Math.PI * 66;
      $('#anel-valor').style.strokeDasharray = C; $('#anel-valor').style.strokeDashoffset = C;
      $('#anel-num').textContent = feitos + '/' + etapas.length;
      setTimeout(function () { $('#anel-valor').style.strokeDashoffset = C * (1 - pct); }, SHOT ? 0 : 200);
      if (SHOT) $('#anel-valor').style.transition = 'none';
      $('#etapas').innerHTML = etapas.map(function (e) {
        var d = ymd(addDias(HOJE, e[1]));
        return '<li class="' + e[2] + '"><span class="b">' + (e[2] === 'feito' ? ic('check') : '') + '</span><span><b>' + e[0] + '</b><small>' + fmt.data(d) + '</small></span>' +
          (e[2] === 'feito' ? '<span class="tag verde">Feito</span>' : e[2] === 'proximo' ? '<span class="tag terra">Próximo</span>' : '<span class="tag">Planejado</span>') + '</li>';
      }).join('');
      var prox = { servico: 'bio-pl', prof: 'jv', data: ymd(addDias(HOJE, 11)), hora: '14:15', id: 'plano-s2' };
      var pd = new Date(prox.data + 'T12:00:00');
      $('#prox-box').innerHTML = '<div class="dia-box" style="background:var(--papel)"><b>' + pd.getDate() + '</b><small>' + MES3[pd.getMonth()] + '</small></div><div><b style="display:block;font-weight:500">Bioestimulador · sessão 2</b><span class="muted" style="font-size:14px">' + DIA[pd.getDay()] + ', 14:15 · Dra. Jakelline</span></div>';
      $('#prox-gcal').href = agenda.gcalUrl(prox);
      var rets = [[11, '14:15', 'Bioestimulador · sessão 2', 'Dra. Jakelline Venturi', '<span class="tag terra">Confirmado</span>'], [25, '10:30', 'Revisão pós-bioestimulador', 'Dra. Jakelline Venturi', '<span class="tag">A confirmar</span>'], [46, '15:00', 'Skinbooster + fotos de evolução', 'Dra. Jakelline Venturi', '<span class="tag cafe">Sugerido</span>']];
      $('#retornos').innerHTML = rets.map(function (r) {
        var d = addDias(HOJE, r[0]);
        return '<li><div class="dia-box"><b>' + d.getDate() + '</b><small>' + MES3[d.getMonth()] + '</small></div><div class="t"><b>' + r[2] + '</b><small>' + DIA[d.getDay()] + ' · ' + r[1] + ' · ' + r[3] + '</small></div>' + r[4] + '</li>';
      }).join('');
      var cuid = ['Protetor solar FPS 50, reaplicado a cada 3 horas', 'Massagem 5-5-5: 5 minutos, 5 vezes ao dia, por 5 dias', 'Sem sauna e treino intenso por 48 horas após a sessão', 'Beber 2 litros de água por dia', 'Suspender ácidos noturnos 3 dias antes da sessão 2'];
      var marc = []; try { marc = JSON.parse(localStorage.getItem(K.cuid)) || [0, 3]; } catch (e) { marc = [0, 3]; }
      $('#cuidados').innerHTML = cuid.map(function (c, i) { return '<label><input type="checkbox" data-i="' + i + '"' + (marc.indexOf(i) > -1 ? ' checked' : '') + '><span>' + c + '</span></label>'; }).join('');
      $$('#cuidados input').forEach(function (c) { c.addEventListener('change', function () { var m = $$('#cuidados input').filter(function (x) { return x.checked; }).map(function (x) { return +x.dataset.i; }); localStorage.setItem(K.cuid, JSON.stringify(m)); if (c.checked) notify('Cuidado marcado. Continue assim!'); }); });
      var meus = db.get('meus').filter(function (a) { return a.email === u.email; });
      $('#meus').innerHTML = meus.length ? '<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Procedimento</th><th>Data</th><th>Profissional</th><th>Status</th><th></th></tr></thead><tbody>' + meus.map(function (a) {
        var s = db.servico(a.servico);
        return '<tr><td>' + s.nome + '</td><td>' + fmt.curta(a.data) + ' · ' + a.hora + '</td><td>' + db.prof(a.prof).nome + '</td><td><span class="tag verde">Confirmado</span></td><td><a class="link-seta" target="_blank" rel="noopener" href="' + agenda.gcalUrl(a) + '">Google Agenda</a></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="vazio-msg">Você ainda não marcou nenhum horário pelo site. <a class="link-seta" href="agenda.html">Agendar agora ' + ic('arrow') + '</a></p>';
    }

    /* doutora */
    var conectado = localStorage.getItem(K.gcal) === '1';
    function renderDoutora() {
      var todos = db.get('agendamentos').concat(db.get('meus'));
      var hoje = todos.filter(function (a) { return a.data === ymd(HOJE); }).sort(function (a, b) { return a.hora < b.hora ? -1 : 1; });
      $('#dia-agenda').innerHTML = hoje.map(function (a) {
        return '<li><span class="h">' + a.hora + '</span><span><b>' + esc(a.nome) + '</b><small>' + db.servico(a.servico).nome + '</small></span>' + (a.status === 'confirmado' ? '<span class="tag verde">Confirmada</span>' : '<span class="tag terra">Aguardando</span>') + '</li>';
      }).join('') || '<li><span class="h">—</span><span>Sem horários hoje</span></li>';
      $('#hoje-n').textContent = hoje.length + ' pacientes';
      $('#kpi-hoje').textContent = hoje.length;
      $('#kpi-site').textContent = 14 + db.get('meus').length;
      $$('.barras div').forEach(function (d) { d.classList.toggle('hoje', +d.dataset.dow === HOJE.getDay()); });
      var ns = db.get('notificacoes').slice(0, 6);
      var IC = { ag: ['ag', 'cal'], av: ['av', 'star'], msg: ['', 'chat'], ret: ['av', 'check'] };
      $('#notifs').innerHTML = ns.map(function (n) {
        var t = IC[n.tipo] || ['', 'bell'];
        return '<li' + (n.novo ? ' class="novo"' : '') + '><span class="ico ' + t[0] + '">' + ic(t[1]) + '</span><span><b>' + esc(n.titulo) + '</b><small>' + esc(n.txt) + '</small></span><small>' + fmt.rel(n.quando) + '</small></li>';
      }).join('');
      var prox = todos.filter(function (a) { return a.data >= ymd(HOJE); }).sort(function (a, b) { return (a.data + a.hora) < (b.data + b.hora) ? -1 : 1; }).slice(0, 8);
      $('#prox-pac').innerHTML = prox.map(function (a) {
        return '<tr><td><span class="pessoa"><span class="avatar">' + fmt.iniciais(a.nome) + '</span>' + esc(a.nome) + (a.id.charAt(0) === 'm' ? ' <span class="tag terra">novo</span>' : '') + '</span></td><td>' + db.servico(a.servico).nome + '</td><td>' + fmt.curta(a.data) + ' · ' + a.hora + '</td><td>' + (a.origem || 'Site') + '</td>' +
          '<td>' + (a.status === 'confirmado' ? '<span class="tag verde">Confirmada</span>' : '<span class="tag terra">Aguardando</span>') + '</td><td><button class="btn btn-sm btn-linha" type="button" data-lembrete="' + esc(a.nome) + '">' + ic('bell') + 'Lembrete</button></td></tr>';
      }).join('');
      renderGcal();
    }
    function renderGcal() {
      var c = $('#gcal-card'); c.classList.toggle('on', conectado);
      $('#gcal-status').innerHTML = '<i></i>' + (conectado ? 'Conectado (demonstração) · agenda "Consultório Império Facial"' : 'Desconectado · conecte para receber cada novo agendamento no celular');
      $('#gcal-btn').innerHTML = conectado ? ic('x') + 'Desconectar' : GCAL + 'Conectar Google Agenda';
      $('#gcal-btn').className = conectado ? 'btn btn-sm btn-linha' : 'btn btn-sm';
      var agora = new Date();
      $('#cel-hora').textContent = pad(agora.getHours()) + ':' + pad(agora.getMinutes());
      $('#cel-data').textContent = DIA[agora.getDay()] + ', ' + agora.getDate() + ' de ' + MES[agora.getMonth()];
      var ns = db.get('notificacoes').filter(function (n) { return n.tipo === 'ag' || n.tipo === 'ret'; }).slice(0, 3);
      $('#pushes').innerHTML = conectado ? ns.map(function (n) {
        return '<div class="push"><span class="app">' + GCAL + '</span><span><b>Google Agenda <small>' + fmt.rel(n.quando) + '</small></b>' + esc(n.titulo) + '<br><span style="color:#666">' + esc(n.txt) + '</span></span></div>';
      }).join('') : '<div class="push" style="opacity:.75"><span class="app">' + ic('bell') + '</span><span><b>Avisos desligados <small>agora</small></b>Conecte o Google Agenda para receber cada novo agendamento aqui.</span></div>';
    }
    $('#gcal-btn').addEventListener('click', function () {
      var b = this;
      if (conectado) { conectado = false; localStorage.setItem(K.gcal, '0'); renderGcal(); notify('Google Agenda desconectado (demonstração).'); return; }
      b.disabled = true; b.innerHTML = 'Conectando…';
      setTimeout(function () { b.disabled = false; conectado = true; localStorage.setItem(K.gcal, '1'); renderGcal(); notify('Google Agenda conectado (demonstração). Cada novo agendamento vira aviso no celular.'); }, SHOT ? 0 : 900);
    });
    $('#simular').addEventListener('click', function () {
      var nomes = ['Renata Hoffmann', 'Bianca Zimmermann', 'Larissa Pacheco', 'Gabriela Moser'], servs = ['pr-lab', 'tx-sup', 'bio-sb', 'av'];
      var i = Math.floor(Math.random() * 4), d = addDias(HOJE, 2 + i), s = db.servico(servs[i]);
      if (d.getDay() === 0) d = addDias(d, 1);
      db.push('meus', { id: 'm' + Date.now(), servico: s.id, prof: 'jv', data: ymd(d), hora: ['09:45', '11:15', '14:15', '16:30'][i], nome: nomes[i], email: 'exemplo' + i + '@demo', status: 'confirmado', origem: 'Site' });
      db.notificar('ag', 'Novo agendamento: ' + s.nome, nomes[i].split(' ')[0] + ' ' + nomes[i].split(' ')[1][0] + '. · ' + fmt.data(ymd(d)) + ' · pelo site');
      renderDoutora();
      notify(conectado ? 'Novo agendamento! O aviso chegou no celular da doutora.' : 'Novo agendamento! Conecte o Google Agenda para receber no celular.');
    });
    $('#ler-todas').addEventListener('click', function () { var d = db.load(); d.notificacoes.forEach(function (n) { n.novo = false; }); db.save(); renderDoutora(); notify('Notificações marcadas como lidas.'); });
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-lembrete]'); if (b) notify('Lembrete simulado para ' + fmt.primeiro(b.dataset.lembrete) + '. Nada foi enviado de verdade.'); });
    troca(view);
  };

  paginas.contato = function () {
    var f = $('#form-contato'), u = auth.user();
    $('#c-nome').value = u.nome; $('#c-email').value = u.email;
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var ok = true;
      [['c-nome', function (v) { return v.trim().length >= 3; }], ['c-email', function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }], ['c-msg', function (v) { return v.trim().length >= 10; }]].forEach(function (r) {
        var i = $('#' + r[0]), c = i.closest('.campo'), v = r[1](i.value); c.classList.toggle('erro', !v); c.classList.toggle('ok', v); if (!v) ok = false;
      });
      if (!ok) { notify('Confira os campos destacados.', 'erro'); return; }
      db.notificar('msg', 'Nova mensagem pelo site', fmt.primeiro($('#c-nome').value) + ': ' + $('#c-assunto').value);
      $('#c-msg').value = ''; $$('.campo', f).forEach(function (c) { c.classList.remove('ok'); });
      notify('Mensagem simulada enviada. Ela aparece nas notificações do painel da doutora.');
    });
  };

  /* ---------- início ---------- */
  shell();
  if (paginas[page]) paginas[page]();
  if (page === 'index') initBA();
  revelar();
})();
