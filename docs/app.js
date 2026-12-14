// Monitor de notícies i estat dels serveis de Redacció virtual.

const params = new URLSearchParams(location.search);
const carpetaDatos = params.get('datos') ? `data/${params.get('datos').replace(/[^a-z0-9_-]/gi, '')}` : 'data';
// Incrementa aquesta versió juntament amb docs/version.json i els paràmetres ?v= de docs/index.html en cada publicació.
const VERSIO_APP = '2026.12.14.1';
const REFRESCO_MS = 60000;
const ANTIGUITAT_MAXIMA_SERVEIS_MS = 10 * 60 * 1000;
const ANTIGUITAT_MAXIMA_DADES_MS = 45 * 60 * 1000;
const NOVETAT_NOTICIA_MS = 15 * 60 * 1000;
const ZONA = 'Europe/Madrid';
const $ = (id) => document.getElementById(id);
function logoCommons(arxiu) {
  const ruta = encodeURIComponent(arxiu);
  return { imatge: `https://commons.wikimedia.org/wiki/Special:Redirect/file/${ruta}`, fitxer: `https://commons.wikimedia.org/wiki/File:${ruta}`, atribucio: 'Wikimedia Commons' };
}
const LOGOS_LINIA = {
  R1: logoCommons('R1 barcelona.svg'), R2: logoCommons('R2 barcelona.svg'),
  R2N: logoCommons('R2N barcelona.svg'), R2S: logoCommons('R2S barcelona.svg'),
  R3: logoCommons('R3 barcelona.svg'), R8: logoCommons('R8 barcelona.svg'),
  R9: logoCommons('R9 Rodalies de Catalunya.svg'), R10: logoCommons('R10 barcelona.svg'),
  R11: logoCommons('R11 Rodalies de Catalunya.svg'), R12: logoCommons('R12 Rodalies de Catalunya.svg'),
  R13: logoCommons('R13 Rodalies de Catalunya.svg'), R14: logoCommons('R14 Rodalies de Catalunya.svg'),
  R15: logoCommons('R15 Rodalies de Catalunya.svg'), R16: logoCommons('R16 Rodalies de Catalunya.svg'),
  R17: logoCommons('R17 Rodalies de Catalunya.svg'), RG1: logoCommons('RG1 girona.svg'),
  RL3: logoCommons('RL3 Rodalies de Catalunya.svg'), RL4: logoCommons('RL4 Rodalia de Lleida.png'),
  RT1: logoCommons('RT1 tarragona.svg'), RT2: logoCommons('RT2 tarragona.svg'),
  R4: {
    imatge: 'https://upload.wikimedia.org/wikipedia/commons/a/a1/R4_barcelona.svg',
    fitxer: 'https://commons.wikimedia.org/wiki/File:R4_barcelona.svg',
    atribucio: 'Vilarrubla · CC BY-SA 3.0'
  },
  R7: {
    imatge: 'https://upload.wikimedia.org/wikipedia/commons/c/c0/R7_barcelona.svg',
    fitxer: 'https://commons.wikimedia.org/wiki/File:R7_barcelona.svg',
    atribucio: 'Vilarrubla · CC BY-SA 3.0'
  },
  S1: {
    imatge: 'https://upload.wikimedia.org/wikipedia/commons/e/e3/S1_barcelona.svg',
    fitxer: 'https://commons.wikimedia.org/wiki/File:S1_barcelona.svg',
    atribucio: 'Vilarrubla · CC BY-SA 3.0'
  },
  S2: {
    imatge: 'https://upload.wikimedia.org/wikipedia/commons/e/ef/S2_barcelona.svg',
    fitxer: 'https://commons.wikimedia.org/wiki/File:S2_barcelona.svg',
    atribucio: 'Vilarrubla · CC BY-SA 3.0'
  }
};
const LOGO_FGC = 'https://upload.wikimedia.org/wikipedia/commons/a/a4/FGC_logo_%282019%29.svg';
const LOGO_RODALIES = 'https://upload.wikimedia.org/wikipedia/commons/f/f8/Rodalies_de_Catalunya_s%C3%ADmbol.svg';
const LOGOS_CARRETERA = {
  'AP-7': {
    imatge: 'https://upload.wikimedia.org/wikipedia/commons/5/5a/ESP_AP-7.svg',
    fitxer: 'https://commons.wikimedia.org/wiki/File:ESP_AP-7.svg'
  },
  'B-30': {
    imatge: 'https://upload.wikimedia.org/wikipedia/commons/d/d9/ESP_B-30.svg',
    fitxer: 'https://commons.wikimedia.org/wiki/File:ESP_B-30.svg'
  },
  'C-58': {
    imatge: 'https://upload.wikimedia.org/wikipedia/commons/7/7a/ESP_C-58.svg',
    fitxer: 'https://commons.wikimedia.org/wiki/File:ESP_C-58.svg'
  },
  'N-150': {
    imatge: 'https://upload.wikimedia.org/wikipedia/commons/e/ef/ESP_N-150.svg',
    fitxer: 'https://commons.wikimedia.org/wiki/File:ESP_N-150.svg'
  }
};

function el(tag, props = {}, ...fills) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  for (const fill of fills) if (fill) node.append(fill);
  return node;
}

function decodificarEntitats(text) {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&rsquo;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(?:x([0-9a-f]+)|([0-9]+));/gi, (entitat, hexadecimal, decimal) => {
      const puntCodi = Number.parseInt(hexadecimal || decimal, hexadecimal ? 16 : 10);
      if (puntCodi < 1 || puntCodi > 0x10ffff || (puntCodi >= 0xd800 && puntCodi <= 0xdfff)) return entitat;
      return String.fromCodePoint(puntCodi);
    });
}

function dataClau(date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const valors = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${valors.year}-${valors.month}-${valors.day}`;
}

function esDAvui(iso) {
  const data = new Date(iso);
  return Boolean(iso && Number.isFinite(data.getTime()) && dataClau(data) === dataClau(new Date()));
}

function hora(iso) {
  const data = new Date(iso);
  return Number.isFinite(data.getTime())
    ? new Intl.DateTimeFormat('ca-ES', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(data)
    : 'hora desconeguda';
}

function textRelatiu(iso) {
  const data = new Date(iso);
  if (!Number.isFinite(data.getTime())) return 'hora desconeguda';
  return new Intl.RelativeTimeFormat('ca', { numeric: 'auto' }).format(Math.round((data.getTime() - Date.now()) / 60000), 'minute');
}

const rellotgeFormat = new Intl.DateTimeFormat('ca-ES', {
  timeZone: ZONA,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});
const horaLocalFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONA,
  hour: '2-digit',
  hourCycle: 'h23'
});

function actualitzarRellotge() {
  const ara = new Date();
  const rellotge = $('hora-actual');
  rellotge.dateTime = ara.toISOString();
  rellotge.textContent = rellotgeFormat.format(ara);
  const dia = new Intl.DateTimeFormat('ca-ES', {
    timeZone: ZONA,
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(ara);
  $('data-actual').textContent = dia;
  actualitzarIconaPrevisio(ara);
}

function municipiItem(item) {
  const llocs = [item.municipio, ...(item.municipiosMencionados || [])]
    .filter((lloc, index, tots) => lloc && tots.indexOf(lloc) === index)
    .map((lloc) => nomsMunicipi[lloc] || (lloc === 'comarca' ? 'Comarca' : lloc));
  return llocs.join(' · ') || 'Vallès Occidental';
}

let dades = { items: [], municipis: [], etiquetes: {} };
let nomsMunicipi = { comarca: 'Comarca' };
let previsioActual = null;
let periodePrevisio = null;
const TEMPS_AVIS_SERVEI_MS = 15000;
const TRANSICIO_AVIS_SERVEI_MS = 650;
let avisosServeis = [];
let indexAvisServei = 0;
let temporitzadorTransicioAvis = null;

function noticiesAvui() {
  const ara = Date.now();
  const candidates = dades.items.filter((item) => {
    const publicat = new Date(item.publicado).getTime();
    return Number.isFinite(publicat)
      && publicat <= ara + 3600000
      && ara - publicat <= 36 * 3600000
      && !esPecaDOpinio(item);
  });
  const avui = candidates.filter((item) => esDAvui(item.publicado));
  if (avui.length) {
    return avui.sort((a, b) => new Date(b.publicado) - new Date(a.publicado));
  }
  // Si encara no hi ha publicacions d'avui, mostra l'últim dia amb contingut
  // i n'indica clarament la data a la capçalera del panell.
  const ultimDia = candidates
    .map((item) => dataClau(new Date(item.publicado)))
    .sort()
    .at(-1);
  return candidates
    .filter((item) => dataClau(new Date(item.publicado)) === ultimDia)
    .sort((a, b) => new Date(b.publicado) - new Date(a.publicado));
}

function esPecaDOpinio(item) {
  if (item.genere === 'opinio' || item.genero === 'opinion') return true;

  let ruta = '';
  try {
    ruta = new URL(item.enlace).pathname;
  } catch (error) {
    console.warn(`No s’ha pogut comprovar la secció editorial de «${item.titulo}».`, error);
  }
  if (/\/(?:la-vinyeta|opinio|opinion|editorial|tribuna|columnes|columnistes)(?:\/|$)/i.test(ruta)) return true;

  const iniciTitol = String(item.titulo || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  return /^(?:opinio|opinion|editorial|columna|tribuna)(?:\s*[:—-]|$)/i.test(iniciTitol);
}

function targetaNoticia(item) {
  const horaPublicacio = item.publicado;
  const detectada = new Date(item.detectado).getTime();
  const antiguitat = Date.now() - detectada;
  const esNova = Number.isFinite(detectada) && antiguitat >= 0 && antiguitat < NOVETAT_NOTICIA_MS;
  const article = el('article', { class: `noticia-fila${esNova ? ' noticia-nova' : ''}` });
  const titular = el('h3', { class: 'fila-titular', text: decodificarEntitats(item.titulo) });
  article.append(...[
    el('time', { class: 'fila-hora', datetime: horaPublicacio, text: hora(horaPublicacio) }),
    el('span', { class: 'fila-font', text: item.fuenteNombre }),
    titular
  ].filter(Boolean));
  return article;
}

function renderNoticies() {
  const llista = $('lista');
  const items = noticiesAvui();
  const hiHaNoticiesAvui = dades.items.some((item) => esDAvui(item.publicado) && !esPecaDOpinio(item));
  llista.replaceChildren();

  if (!items.length) {
    $('titol-avui').textContent = 'Notícies';
    llista.append(el('div', { class: 'buit-avui' },
      el('span', { class: 'buit-icona', 'aria-hidden': 'true', text: '◷' }),
      el('h3', { text: 'Encara no hi ha notícies disponibles' }),
      el('p', { text: 'El monitor s’actualitza automàticament quan arriben noves publicacions.' })
    ));
    return;
  }

  if (hiHaNoticiesAvui) {
    $('titol-avui').textContent = 'Notícies d’avui';
  } else {
    const dataDarrera = new Date(items[0].publicado);
    const etiquetaData = new Intl.DateTimeFormat('ca-ES', {
      timeZone: ZONA, day: 'numeric', month: 'long'
    }).format(dataDarrera);
    $('titol-avui').textContent = `Últimes notícies · ${etiquetaData}`;
    llista.append(el('p', {
      class: 'buit-avui',
      text: `Encara no hi ha publicacions d’avui. Mostrem les darreres notícies disponibles del ${etiquetaData}.`
    }));
  }

  for (const item of items) llista.append(targetaNoticia(item));
}

function etiquetaEstatServei(servei) {
  if (servei.id === 'meteocat') {
    if (servei.avisos?.length) {
      return { text: `${servei.avisos.length} ${servei.avisos.length === 1 ? 'AVÍS' : 'AVISOS'}`, classe: 'servei-avis' };
    }
    if (servei.estat === 'desconegut' || servei.estat === 'no-verificat') return { text: 'NO VERIFICAT', classe: 'servei-desconegut' };
    return { text: 'SENSE AVISOS', classe: 'servei-ok' };
  }
  if (servei.estat === 'avis') {
    const total = servei.id === 'fgc' && !servei.avisos?.length ? 1 : servei.avisos?.length || 0;
    const text = servei.id === 'emergencies'
      ? `${total} ${total === 1 ? 'ALERTA' : 'ALERTES'}`
      : ['rodalies', 'transit'].includes(servei.id)
        ? `${total} ${total === 1 ? 'AVÍS' : 'AVISOS'} D'AVUI`
      : `${total} ${total === 1 ? 'AVÍS RECENT' : 'AVISOS RECENTS'}`;
    return { text, classe: 'servei-avis' };
  }
  if (servei.estat === 'cap-avis-recent') {
    const text = servei.id === 'fgc' ? 'SENSE INCIDÈNCIES'
      : servei.id === 'emergencies' ? 'SENSE ALERTES LOCALS'
        : servei.id === 'transit' ? 'SENSE INCIDÈNCIES'
          : servei.id === 'rodalies' ? "SENSE AVISOS D'AVUI" : 'SENSE AVISOS RECENTS';
    return { text, classe: 'servei-ok' };
  }
  return { text: 'NO VERIFICAT', classe: 'servei-desconegut' };
}

function iconaServei(servei) {
  if (servei.id === 'meteocat') {
    if (servei.avisos?.length) return '⚠️';
    if (servei.estat === 'desconegut' || servei.estat === 'no-verificat') return '❔';
    return '☀️';
  }
  return { fgc: '🚆', rodalies: '🚉', transit: '🚗', emergencies: '🚨' }[servei.id] || '•';
}

function iconaServeiElement(servei) {
  const logos = { fgc: LOGO_FGC, rodalies: LOGO_RODALIES };
  const src = logos[servei.id];
  if (!src) return el('span', { class: 'servei-icona', 'aria-hidden': 'true', text: iconaServei(servei) });

  const fallback = servei.id === 'fgc' ? 'FGC' : 'R';
  const imatge = el('img', {
    class: 'servei-icona servei-icona-logo',
    src,
    alt: '',
    'aria-hidden': 'true',
    decoding: 'async'
  });
  imatge.addEventListener('error', () => {
    imatge.replaceWith(el('span', {
      class: 'servei-icona servei-icona-fallback',
      'aria-hidden': 'true',
      text: fallback
    }));
  }, { once: true });
  return imatge;
}

function normalitzarCarretera(valor) {
  const match = String(valor || '').trim().match(/^(AP|A|C|B|N)\s*-?\s*(\d+[A-Z]?)$/i);
  return match ? `${match[1].toUpperCase()}-${match[2].toUpperCase()}` : null;
}

function unirTextAvis(titol, detall) {
  const textos = [titol, detall].map((text) => String(text || '').replace(/\s+/g, ' ').trim());
  if (!textos[0]) return textos[1];
  if (!textos[1]) return textos[0];

  const normalitzar = (text) => text.normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('ca');
  const [titolNormalitzat, detallNormalitzat] = textos.map(normalitzar);
  if (titolNormalitzat.startsWith(detallNormalitzat)) return textos[0];
  if (detallNormalitzat.startsWith(titolNormalitzat)) return textos[1];
  return `${textos[0]} ${textos[1]}`;
}

function resumAvisServei(servei, avis) {
  const contingut = unirTextAvis(avis.titol, avis.detall);
  if (servei.id === 'rodalies') {
    const linies = avis.linies?.length ? avis.linies : [...new Set(contingut.match(/\bR[1-9]\b/gi) || [])];
    const retards = contingut.match(/(?:superar|superiors(?:\s+a)?)\s+(?:els?\s+)?(\d+)\s+minuts?/i);
    const titol = /interromp|suspendr|tallad[ae]/i.test(contingut)
      ? 'CIRCULACIÓ INTERROMPUDA'
      : retards
        ? `RETARDS >${retards[1]} MIN`
        : /demor|retard|fora del seu horari/i.test(contingut)
          ? 'RETARDS'
          : 'AVÍS DE CIRCULACIÓ';
    return {
      titol: `${linies.length ? `${linies.join(' / ')} · ` : ''}${titol}`,
      linies,
      detall: contingut
    };
  }
  if (servei.id === 'fgc') {
    const linies = avis.linies?.length
      ? avis.linies.map((linia) => String(linia).toUpperCase())
      : [...new Set(contingut.match(/\bS[1-9]\b/gi) || [])].map((linia) => linia.toUpperCase());
    return {
      titol: `${linies.length ? `${linies.join(' / ')} · ` : ''}AVÍS DE SERVEI`,
      linies,
      detall: contingut
    };
  }
  if (servei.id === 'transit') {
    const parts = (avis.detall || '').split('|').map((part) => part.trim()).filter(Boolean);
    const carretera = normalitzarCarretera(avis.carretera)
      || normalitzarCarretera(parts[0])
      || 'CARRETERA';
    const sentit = parts.find((part) => /^sentit\b/i.test(part)) || '';
    const destinacio = sentit.match(/cap a\s+(.+?)(?=-?\s*un carril tallat|$)/i)?.[1]?.replace(/-/g, ' ').trim();
    const motiu = /carril\s+tallat/i.test(contingut) ? 'CARRIL TALLAT'
      : /retenci|retenc/i.test(contingut) ? 'RETENCIONS'
        : /tallat|tancat|tallada/i.test(contingut) ? 'CARRETERA TALLADA'
        : /obres|treballs|manteniment|reparaci/i.test(contingut) ? 'OBRES'
        : 'INCIDÈNCIA VIÀRIA';
    const direccio = sentit.match(/^sentit\s+(\w+)/i)?.[1];
    return {
      titol: `${carretera} · ${motiu}`,
      carretera,
      detall: [parts[1] || '', direccio ? `Sentit ${direccio.toLocaleLowerCase('ca')}` : '', destinacio ? `cap a ${destinacio}` : '', parts.find((part) => /^Punt km\./i.test(part)) || '', parts.find((part) => /^HORARI:/i.test(part)) || ''].filter(Boolean).join(' · ')
    };
  }
  if (servei.id === 'emergencies') {
    const incident = contingut.match(/\b(?:incendi|explosio|fuita|accident|evacuacio|rescat|desapareg|derrum|esfondrament)\w*\b/i)?.[0];
    return {
      titol: incident ? `INCIDÈNCIA · ${incident.toLocaleUpperCase('ca')}` : 'ALERTA LOCAL DE PROTECCIÓ CIVIL',
      detall: 'Avís local identificat a les fonts d’Interior'
    };
  }
  if (servei.id === 'meteocat') {
    return { titol: avis.tipus ? `METEOCAT · ${avis.tipus.toUpperCase()}` : 'AVÍS METEOROLÒGIC', detall: contingut.slice(0, 100) };
  }
  return { titol: contingut.slice(0, 88), detall: servei.nom };
}

function targetaIncidenciaServei({ servei, resum }) {
  const noms = { fgc: 'FGC', rodalies: 'Rodalies', transit: 'Trànsit', meteocat: 'Meteocat', emergencies: 'Emergències' };
  const carretera = resum.carretera;
  const distintiusLinies = (resum.linies || []).map((linia) => {
    const logo = Object.prototype.hasOwnProperty.call(LOGOS_LINIA, linia) ? LOGOS_LINIA[linia] : null;
    if (!logo) return el('span', { class: 'incidencia-via-text', 'aria-hidden': 'true', text: linia });
    const atribucio = `${linia} · ${logo.atribucio} · Wikimedia Commons`;
    const enllac = el('a', {
      class: 'incidencia-logo-enllac',
      href: logo.fitxer,
      target: '_blank',
      rel: 'noopener noreferrer',
      title: atribucio,
      'aria-label': `${linia}, ${logo.atribucio}; veure el fitxer a Wikimedia Commons`
    });
    const imatge = el('img', {
      class: 'incidencia-logo-linia',
      src: logo.imatge,
      alt: linia,
      decoding: 'async'
    });
    imatge.addEventListener('error', () => {
      enllac.replaceWith(el('span', { class: 'incidencia-via-text', 'aria-hidden': 'true', text: linia }));
    }, { once: true });
    enllac.append(imatge);
    return enllac;
  });
  const logoCarretera = LOGOS_CARRETERA[carretera];
  const distintiuCarretera = carretera
    ? logoCarretera
      ? el('a', {
        class: 'incidencia-logo-carretera',
        href: logoCarretera.fitxer,
        target: '_blank',
        rel: 'noopener noreferrer',
        title: `Senyal ${carretera} · Wikimedia Commons`
      }, el('img', {
        class: 'incidencia-via-logo',
        src: logoCarretera.imatge,
        alt: carretera,
        decoding: 'async'
      }))
      : el('span', {
        class: 'incidencia-via-text incidencia-via-carretera',
        'aria-hidden': 'true',
        title: `Identificador de carretera ${carretera}`,
        text: carretera
      })
    : null;
  const imatgeCarretera = distintiuCarretera?.querySelector('img');
  if (imatgeCarretera) {
    imatgeCarretera.addEventListener('error', () => {
      distintiuCarretera.replaceWith(el('span', {
        class: 'incidencia-via-text incidencia-via-carretera',
        'aria-hidden': 'true',
        title: `Identificador de carretera ${carretera}`,
        text: carretera
      }));
    }, { once: true });
  }
  const distintiuFgc = servei.id === 'fgc' && !distintiusLinies.length
    ? el('img', {
      class: 'incidencia-logo-fgc',
      src: LOGO_FGC,
      alt: '',
      'aria-hidden': 'true',
      decoding: 'async'
    })
    : null;
  distintiuFgc?.addEventListener('error', () => {
    distintiuFgc.replaceWith(el('span', { class: 'incidencia-via-text', 'aria-hidden': 'true', text: 'FGC' }));
  }, { once: true });
  const titol = carretera
    ? resum.titol.slice(`${carretera} · `.length)
    : resum.linies?.length
      ? resum.titol.slice(`${resum.linies.join(' / ')} · `.length)
      : resum.titol;
  const identificadorVisible = distintiusLinies.length > 0
    || Boolean(carretera && carretera !== 'CARRETERA')
    || Boolean(distintiuFgc);
  const distintiuLinies = distintiusLinies.length
    ? el('span', { class: 'incidencia-linies' }, ...distintiusLinies)
    : null;
  return el('article', {
    class: `servei-incidencia ${servei.id}${identificadorVisible ? ' servei-incidencia-identificada' : ''}`,
    'aria-label': `${noms[servei.id] || servei.nom}: ${resum.titol}`
  },
    identificadorVisible ? null : el('div', { class: 'incidencia-font' },
      el('span', { 'aria-hidden': 'true', text: iconaServei(servei) }),
      el('span', { text: noms[servei.id] || servei.nom })
    ),
    el('strong', { class: 'incidencia-titol' },
      distintiuLinies,
      distintiuCarretera,
      distintiuFgc,
      el('span', { class: 'incidencia-motiu', text: titol })
    ),
    resum.detall ? el('p', { class: 'incidencia-detall', text: resum.detall }) : null
  );
}

function mostrarAvisServei(index, ambTransicio = false) {
  const franjaAvisos = $('serveis-avisos');
  clearTimeout(temporitzadorTransicioAvis);
  temporitzadorTransicioAvis = null;
  if (!avisosServeis.length) {
    franjaAvisos.replaceChildren();
    franjaAvisos.hidden = true;
    return;
  }

  franjaAvisos.hidden = false;
  franjaAvisos.classList.remove('serveis-avisos-transicio');
  franjaAvisos.replaceChildren(targetaIncidenciaServei(avisosServeis[index]));
  indexAvisServei = index;
  if (ambTransicio && avisosServeis.length > 1) {
    const seguent = (index + 1) % avisosServeis.length;
    const entrant = targetaIncidenciaServei(avisosServeis[seguent]);
    entrant.classList.add('servei-incidencia-entrant');
    franjaAvisos.append(entrant);
    void entrant.offsetHeight;
    franjaAvisos.classList.add('serveis-avisos-transicio');
    temporitzadorTransicioAvis = setTimeout(() => {
      temporitzadorTransicioAvis = null;
      mostrarAvisServei(seguent);
    }, TRANSICIO_AVIS_SERVEI_MS);
  }
}

function iconaTemps(condicio) {
  const text = String(condicio || '').toLocaleLowerCase('ca');
  if (/tempest|tronad|llamp/.test(text)) return '⛈️';
  if (/pluj|ruix|x[aà]fec/.test(text)) return '🌧️';
  if (/neu|nevat/.test(text)) return '❄️';
  if (/boir|boirina/.test(text)) return '🌫️';
  if (/vent/.test(text)) return '💨';
  if (/n[uú]vol|ennuvol|ennuvolat/.test(text)) return /sol/.test(text) ? '🌤️' : '☁️';
  if (/sol|ser[eè]|clar/.test(text)) return '☀️';
  return '🌤️';
}

function etiquetaDiaPrevisio(dataISO, ara) {
  if (!dataISO) return 'Avui';
  const avui = dataClau(ara);
  if (dataISO === avui) return 'Avui';
  const dema = new Date(`${avui}T00:00:00Z`);
  dema.setUTCDate(dema.getUTCDate() + 1);
  if (dataISO === dema.toISOString().slice(0, 10)) return 'Demà';
  return new Intl.DateTimeFormat('ca-ES', {
    timeZone: ZONA,
    weekday: 'short',
    day: 'numeric',
    month: 'numeric'
  }).format(new Date(`${dataISO}T12:00:00Z`));
}

function actualitzarIconaPrevisio(ara) {
  const dataAvui = dataClau(ara);
  const dataPrevisio = previsioActual?.dataISO || dataAvui;
  const horaLocal = dataPrevisio === dataAvui ? Number(horaLocalFormat.format(ara)) : 9;
  const periode = horaLocal < 12 ? 'mati' : 'tarda';
  if (!previsioActual || (periode === periodePrevisio && $('previsio-icona'))) return;

  periodePrevisio = periode;
  const condicio = previsioActual[periode];
  const icona = $('previsio-icona');
  if (!icona) return;
  const dia = etiquetaDiaPrevisio(dataPrevisio, ara);
  $('previsio-dia').textContent = dia;
  icona.textContent = iconaTemps(condicio);
  $('prevision-cabecera').setAttribute(
    'aria-label',
    `Previsió de ${dia} al Vallès Occidental. ${periode === 'mati' ? 'Matí' : 'Tarda'}: ${condicio || 'sense dades'}. Màxima ${previsioActual.maxima} graus, mínima ${previsioActual.minima} graus.`
  );
}

function pintarPrevisio(dadesServeis) {
  const caixa = $('prevision-cabecera');
  const servei = dadesServeis?.serveis?.find((entrada) => entrada.id === 'meteocat');
  const previsio = servei?.previsio;
  caixa.replaceChildren();
  previsioActual = previsio || null;
  periodePrevisio = null;
  if (!previsio) {
    caixa.append(el('p', { class: 'prevision-buits', text: 'Previsió de Meteocat no disponible' }));
    return;
  }

  caixa.append(
    el('span', { id: 'previsio-dia', class: 'prevision-dia' }),
    el('span', { id: 'previsio-icona', class: 'prevision-icona', 'aria-hidden': 'true' }),
    el('strong', { class: 'prevision-temperatura maxima', text: `${previsio.maxima}°`, 'aria-label': `Màxima ${previsio.maxima} graus` }),
    el('strong', { class: 'prevision-temperatura minima', text: `${previsio.minima}°`, 'aria-label': `Mínima ${previsio.minima} graus` })
  );
  actualitzarIconaPrevisio(new Date());
}

function pintarServeis(dadesServeis) {
  const graella = $('serveis-grid');
  const franjaAvisos = $('serveis-avisos');
  graella.replaceChildren();
  if (!dadesServeis?.serveis?.length) {
    avisosServeis = [];
    mostrarAvisServei(0);
    graella.append(el('p', { class: 'serveis-buits', text: 'Encara no hi ha dades dels serveis oficials.' }));
    $('serveis-actualitzat').textContent = 'Sense dades';
    pintarPrevisio(null);
    return;
  }

  const consulta = dadesServeis.consultat ? new Date(dadesServeis.consultat) : null;
  const consultaValida = consulta && Number.isFinite(consulta.getTime());
  const dadesVelles = consultaValida && Date.now() - consulta.getTime() > ANTIGUITAT_MAXIMA_SERVEIS_MS;
  $('serveis-actualitzat').textContent = consultaValida
    ? `${dadesVelles ? 'DADES ANTIGUES' : 'CONSULTA'} ${hora(consulta.toISOString())}`
    : 'HORA DE CONSULTA DESCONEGUDA';
  $('serveis-actualitzat').classList.toggle('dades-velles', Boolean(dadesVelles));
  pintarPrevisio(dadesServeis);

  const noms = { fgc: 'FGC', rodalies: 'Rodalies', transit: 'Trànsit', meteocat: 'Meteocat', emergencies: 'Emergències' };
  const avisos = [];
  for (const servei of dadesServeis.serveis) {
    const estat = etiquetaEstatServei(servei);
    const nomServei = noms[servei.id] || servei.nom;
    graella.append(el('article', {
      class: `servei-card servei-card-${servei.id} ${estat.classe}`,
      'aria-label': nomServei,
      title: nomServei
    },
      el('div', { class: 'servei-resum' },
        iconaServeiElement(servei),
        el('span', { class: 'servei-nom', text: nomServei }),
      )
    ));
    const avisosServei = servei.id === 'fgc' && servei.estat === 'avis' && !servei.avisos?.length
      ? [{ titol: servei.detall, detall: servei.detall }]
      : servei.avisos || [];
    for (const avis of avisosServei) {
      avisos.push({ servei, avis, resum: resumAvisServei(servei, avis) });
    }
  }
  const clauActual = avisosServeis[indexAvisServei]?.clau;
  avisosServeis = avisos.map(({ servei, avis, resum }) => ({
    servei,
    avis,
    resum,
    clau: `${servei.id}|${avis.titol || ''}|${avis.detall || ''}`
  }));
  const indexActual = avisosServeis.findIndex(({ clau }) => clau === clauActual);
  indexAvisServei = indexActual >= 0 ? indexActual : Math.min(indexAvisServei, Math.max(avisosServeis.length - 1, 0));
  clearTimeout(temporitzadorTransicioAvis);
  mostrarAvisServei(indexAvisServei);
}

function pintarAgenda(calendari) {
  const llista = $('agenda-activitats');
  llista.replaceChildren();
  if (!calendari || calendari.estat === 'error') {
    llista.append(el('p', {
      class: 'agenda-buits',
      text: 'Calendari no disponible ara mateix.'
    }));
    return;
  }
  if (calendari.estat !== 'ok') {
    llista.append(el('p', {
      class: 'agenda-buits',
      text: 'Calendari no configurat.'
    }));
    return;
  }
  const ara = Date.now();
  const avui = dataClau(new Date(ara));
  const demàDate = new Date(`${avui}T12:00:00Z`);
  demàDate.setUTCDate(demàDate.getUTCDate() + 1);
  const demà = demàDate.toISOString().slice(0, 10);
  const activitats = (calendari.activitats || []).filter((activitat) => {
    const final = new Date(activitat.final);
    return !Number.isFinite(final.getTime()) || final.getTime() > ara;
  });
  const grups = [
    ['Avui', activitats.filter((a) => dataClau(new Date(a.inici)) <= avui)],
    ['Demà', activitats.filter((a) => dataClau(new Date(a.inici)) === demà)]
  ];
  if (!activitats.length) {
    llista.append(el('p', { class: 'agenda-buits', text: 'No queden activitats per avui ni demà.' }));
    return;
  }
  for (const [nomDia, elements] of grups) {
    if (!elements.length) continue;
    llista.append(el('h3', { class: 'agenda-dia-cap', text: nomDia }));
    for (const activitat of elements) {
    const inici = new Date(activitat.inici);
    const horaInici = hora(activitat.inici);
    const temps = activitat.totElDia
      ? 'TOT EL DIA'
      : inici.getTime() <= ara
        ? 'ARA'
        : horaInici;
    const article = el('article', { class: `agenda-activitat${inici.getTime() <= ara ? ' agenda-activitat-curs' : ''}` },
      el('time', {
        class: 'agenda-hora',
        datetime: activitat.inici,
        text: temps
      }),
      el('h3', { class: 'agenda-titol', text: decodificarEntitats(activitat.titol) })
    );
    if (/^#[\da-f]{6}$/i.test(activitat.color || '')) {
      article.style.setProperty('--agenda-color', activitat.color);
      article.style.setProperty('--agenda-tint', `${activitat.color}30`);
    }
    llista.append(article);
    }
  }
}

function pintarAvisos(estado) {
  const caixa = $('avisos');
  caixa.replaceChildren();
  const errors = Object.entries(estado.fuentes || {}).filter(([, font]) => !font.ok);
  const noms = {
    'ayto-sant-quirze': 'Ajuntament de Sant Quirze',
    'ayto-sabadell': 'Ajuntament de Sabadell',
    'ayto-sentmenat': 'Ajuntament de Sentmenat',
    'ayto-castellar': 'L’Actual'
  };
  for (const [id, font] of errors) {
    const error = String(font.error || '');
    const detall = /timeout|aborted|timed out/i.test(error)
      ? 'temps d’espera esgotat'
      : /HTTP \d+/i.test(error) ? error.match(/HTTP \d+/i)[0] : 'error de connexió';
    const avís = el('div', { text: `${noms[id] || id} · ${detall}` });
    avís.title = `La font no ha retornat dades: ${error || 'error desconegut'}`;
    caixa.append(avís);
  }
  caixa.hidden = errors.length === 0;
}

function pintarFrescorNoticies(estado) {
  const indicador = $('noticies-actualitzat');
  const consultat = estado?.consultat;
  const data = consultat ? new Date(consultat) : null;
  const valida = data && Number.isFinite(data.getTime());
  const vell = valida && Date.now() - data.getTime() > ANTIGUITAT_MAXIMA_DADES_MS;
  const fonts = Object.values(estado?.fuentes || {});
  const fontsCorrectes = fonts.filter((font) => font.ok).length;
  const totalNoticies = fonts.reduce((total, font) => total + Number(font.items || 0), 0);
  const resum = fonts.length ? ` · ${totalNoticies} notícies · ${fontsCorrectes}/${fonts.length} fonts OK` : '';
  indicador.textContent = valida
    ? `${vell ? 'DADES ANTIGUES' : 'DADES'} ${hora(data.toISOString())}${resum}`
    : `ACTUALITZACIÓ DE NOTÍCIES DESCONEGUDA${resum}`;
  indicador.classList.toggle('dades-velles', Boolean(vell || !valida));
}

async function jsonOpcional(url, timeoutMs = 12000) {
  const controlador = new AbortController();
  const temporitzador = setTimeout(() => controlador.abort(), timeoutMs);
  try {
    const separador = url.includes('?') ? '&' : '?';
    const resposta = await fetch(`${url}${separador}_=${Date.now()}`, {
      cache: 'no-store',
      signal: controlador.signal
    });
    if (!resposta.ok) {
      console.error(`No s’han pogut carregar les dades (${resposta.status}): ${url}`);
      return null;
    }
    return await resposta.json();
  } catch (error) {
    const motiu = error?.name === 'AbortError' ? `temps d’espera esgotat després de ${timeoutMs} ms` : String(error);
    console.error(`No s’han pogut carregar les dades (${url}): ${motiu}`);
    return null;
  } finally {
    clearTimeout(temporitzador);
  }
}

let comprovacioVersioEnCurs = false;

async function comprovarNovaVersio() {
  if (comprovacioVersioEnCurs || document.hidden) return;
  comprovacioVersioEnCurs = true;
  try {
    const urlVersio = new URL('version.json', import.meta.url);
    urlVersio.searchParams.set('_', String(Date.now()));
    const resposta = await fetch(urlVersio, { cache: 'no-store' });
    if (!resposta.ok) return;
    const publicada = String((await resposta.json())?.version || '').trim();
    if (!publicada || publicada === VERSIO_APP) return;

    // Evita un bucle de recàrregues si la publicació encara s'està propagant per la CDN.
    const urlPagina = new URL(location.href);
    if (urlPagina.searchParams.get('_actualitza') === publicada) return;
    urlPagina.searchParams.set('_actualitza', publicada);
    urlPagina.searchParams.set('_', String(Date.now()));
    location.replace(urlPagina.href);
  } catch (error) {
    console.warn('No s’ha pogut comprovar si hi ha una nova versió.', error);
  } finally {
    comprovacioVersioEnCurs = false;
  }
}

const INTERVALO_CALENDARI_EN_VIU_MS = 20000;
const GOOGLE_CALENDAR_ID = 'tvsabadellvalles@gmail.com';
let calendariEnViuActiu = false;
let calendariEnViuProxyUrl = '';
let sequenciaCalendariJsonp = 0;
let calendariEnViuHaActualitzat = false;
let calendariEnViuEnCurs = false;
let clauCalendariEnViu = '';
let colorsCalendariEnViu = {};
let colorsCalendariEnViuConsultats = 0;

function sumarDiesCalendari(dia, dies) {
  const data = new Date(dia + 'T12:00:00Z');
  data.setUTCDate(data.getUTCDate() + dies);
  return data.toISOString().slice(0, 10);
}

function dataHoraLocalCalendari(dia, horaLocal = '00:00') {
  const [any, mes, diaMes] = dia.split('-').map(Number);
  const [hora, minut] = horaLocal.split(':').map(Number);
  const marcaUTC = Date.UTC(any, mes - 1, diaMes, hora, minut);
  const zona = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONA,
    timeZoneName: 'shortOffset'
  }).formatToParts(new Date(marcaUTC)).find((part) => part.type === 'timeZoneName')?.value;
  const coincidencia = zona?.match(/^GMT([+-]\d{1,2})(?::(\d{2}))?$/);
  if (!coincidencia) throw new Error('No s’ha pogut determinar la zona horària del calendari.');
  const minutsOffset = Number(coincidencia[1]) * 60
    + Math.sign(Number(coincidencia[1])) * Number(coincidencia[2] || 0);
  return new Date(marcaUTC - minutsOffset * 60000);
}

async function consultarGoogleCalendarJson(url) {
  const controlador = typeof AbortController === 'function' ? new AbortController() : null;
  let temporitzador;
  const urlPeticio = new URL(url.toString());
  urlPeticio.searchParams.set('key', clauCalendariEnViu);
  try {
    const resposta = await Promise.race([
      fetch(urlPeticio, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        ...(controlador ? { signal: controlador.signal } : {})
      }),
      new Promise((_, rebutjar) => {
        temporitzador = setTimeout(() => {
          controlador?.abort();
          rebutjar(new Error('Temps d’espera esgotat consultant Google Calendar.'));
        }, 15000);
      })
    ]);
    const cos = await resposta.json().catch(() => null);
    if (!resposta.ok) {
      throw new Error(cos?.error?.message || 'Google Calendar API HTTP ' + resposta.status);
    }
    return cos || {};
  } finally {
    if (temporitzador) clearTimeout(temporitzador);
  }
}

async function obtenirColorsCalendari() {
  const ara = Date.now();
  const intervalReintent = Object.keys(colorsCalendariEnViu).length
    ? 6 * 60 * 60 * 1000
    : 60 * 1000;
  if (ara - colorsCalendariEnViuConsultats < intervalReintent) return colorsCalendariEnViu;
  colorsCalendariEnViuConsultats = ara;
  try {
    const resposta = await consultarGoogleCalendarJson('https://www.googleapis.com/calendar/v3/colors');
    colorsCalendariEnViu = resposta.event || {};
    if (!Object.keys(colorsCalendariEnViu).length) {
      colorsCalendariEnViuConsultats = ara - intervalReintent + 60 * 1000;
    }
  } catch (error) {
    // Reintenta pronto si Google rechaza temporalmente la consulta de colores.
    colorsCalendariEnViu = {};
    colorsCalendariEnViuConsultats = Date.now() - intervalReintent + 60 * 1000;
    console.warn('No s’han pogut recuperar els colors del calendari.', error);
  }
  return colorsCalendariEnViu;
}

async function consultarCalendariEnViu() {
  const ara = new Date();
  const avui = dataClau(ara);
  const iniciDia = dataHoraLocalCalendari(avui);
  const fiDia = dataHoraLocalCalendari(sumarDiesCalendari(avui, 2));
  const base = 'https://www.googleapis.com/calendar/v3/calendars/'
    + encodeURIComponent(GOOGLE_CALENDAR_ID) + '/events';
  const colors = await obtenirColorsCalendari();
  const activitats = [];
  let tokenPagina = '';

  do {
    const url = new URL(base);
    url.searchParams.set('timeMin', iniciDia.toISOString());
    url.searchParams.set('timeMax', fiDia.toISOString());
    url.searchParams.set('singleEvents', 'true');
    url.searchParams.set('orderBy', 'startTime');
    url.searchParams.set('maxResults', '2500');
    url.searchParams.set('fields', 'items(id,summary,start,end,status,colorId),nextPageToken');
    if (tokenPagina) url.searchParams.set('pageToken', tokenPagina);

    const resposta = await consultarGoogleCalendarJson(url);
    if (!Array.isArray(resposta.items)) {
      throw new Error('Google Calendar no ha retornat una llista d’activitats.');
    }
    for (const esdeveniment of resposta.items) {
      if (esdeveniment.status === 'cancelled' || !esdeveniment.summary
        || !esdeveniment.start || !esdeveniment.end) continue;

      const totElDia = Boolean(esdeveniment.start.date);
      const inici = totElDia
        ? dataHoraLocalCalendari(esdeveniment.start.date)
        : new Date(esdeveniment.start.dateTime);
      const final = totElDia
        ? dataHoraLocalCalendari(esdeveniment.end.date)
        : new Date(esdeveniment.end.dateTime);
      if (!Number.isFinite(inici.getTime()) || !Number.isFinite(final.getTime())
        || inici >= fiDia || final <= iniciDia) continue;

      const color = colors[esdeveniment.colorId]?.background;
      activitats.push({
        titol: String(esdeveniment.summary).trim(),
        inici: inici.toISOString(),
        final: final.toISOString(),
        totElDia,
        color: typeof color === 'string' && /^#[\da-f]{6}$/i.test(color) ? color : null
      });
    }
    tokenPagina = resposta.nextPageToken || '';
  } while (tokenPagina);

  return {
    estat: 'ok',
    origen: 'google-api-directe',
    colorsDisponibles: Object.keys(colorsCalendariEnViu).length > 0,
    consultat: new Date().toISOString(),
    total: activitats.length,
    activitats: activitats.sort((a, b) =>
      Number(b.totElDia) - Number(a.totElDia) || new Date(a.inici) - new Date(b.inici)
    )
  };
}


function consultarCalendariProxyJsonp() {
  return new Promise((resolve, reject) => {
    if (!calendariEnViuProxyUrl) {
      reject(new Error('El proxy autenticat del calendari no està configurat.'));
      return;
    }

    const callbackName = 'tvsvCalendarCallback_' + Date.now() + '_' + (++sequenciaCalendariJsonp);
    const script = document.createElement('script');
    let temporitzador = null;
    let acabat = false;

    const netejar = () => {
      if (acabat) return;
      acabat = true;
      if (temporitzador !== null) clearTimeout(temporitzador);
      script.remove();
      delete window[callbackName];
    };

    window[callbackName] = (dadesCalendari) => {
      netejar();
      if (!dadesCalendari || dadesCalendari.estat !== 'ok') {
        reject(new Error(dadesCalendari?.error || 'El proxy no ha pogut llegir el calendari.'));
        return;
      }
      resolve(dadesCalendari);
    };

    script.onerror = () => {
      netejar();
      reject(new Error('No s’ha pogut carregar el proxy de Google Calendar.'));
    };

    const url = new URL(calendariEnViuProxyUrl);
    url.searchParams.set('prefix', 'window.' + callbackName);
    url.searchParams.set('_', String(Date.now()));
    script.async = true;
    script.src = url.toString();

    temporitzador = setTimeout(() => {
      netejar();
      reject(new Error('Temps d’espera esgotat consultant el proxy de Google Calendar.'));
    }, 15000);

    document.head.append(script);
  });
}

async function refrescarCalendariEnViu() {
  if (!calendariEnViuActiu || calendariEnViuEnCurs || document.hidden) return;
  calendariEnViuEnCurs = true;
  try {
    const calendari = calendariEnViuProxyUrl
      ? await consultarCalendariProxyJsonp()
      : await consultarCalendariEnViu();
    // Recupera els colors si la primera consulta d’esdeveniments s’ha avançat a la paleta.
    if (Object.keys(colorsCalendariEnViu).length) {
      // La següent lectura ja reflectirà qualsevol canvi de color.
    }
    pintarAgenda(calendari);
    calendariEnViuHaActualitzat = true;
  } catch (error) {
    // Manté l’última agenda coneguda; el sondeig següent tornarà a provar-ho.
    console.warn('No s’ha pogut actualitzar el calendari en directe.', error);
  } finally {
    calendariEnViuEnCurs = false;
  }
}

async function iniciarCalendariEnViu() {
  try {
    const url = new URL('calendar-client.json', import.meta.url);
    url.searchParams.set('_', String(Date.now()));
    const resposta = await fetch(url, { cache: 'no-store' });
    if (!resposta.ok) return;
    const configuracio = await resposta.json();
    calendariEnViuProxyUrl = String(configuracio?.proxyUrl || '').trim();
    clauCalendariEnViu = String(configuracio?.apiKey || '').trim();
    if (!calendariEnViuProxyUrl && !clauCalendariEnViu) return;

    calendariEnViuActiu = true;
    await refrescarCalendariEnViu();
    setInterval(refrescarCalendariEnViu, INTERVALO_CALENDARI_EN_VIU_MS);
  } catch (error) {
    console.warn('El calendari en directe no està configurat; es manté l’agenda publicada.', error);
  }
}

let carregaEnCurs = false;

async function carregar() {
  if (carregaEnCurs) return;
  carregaEnCurs = true;
  try {
    // Comença totes les peticions alhora, però no espera els panells auxiliars
    // per mostrar el feed principal.
    const promesaItems = jsonOpcional(`${carpetaDatos}/items.json`);
    const promesaAuxiliars = Promise.all([
      jsonOpcional(`${carpetaDatos}/estado.json`),
      jsonOpcional(`${carpetaDatos}/serveis.json`),
      jsonOpcional(`${carpetaDatos}/calendari.json`)
    ]);

    const items = await promesaItems;
    if (items && Array.isArray(items.items)) {
      dades = items;
      for (const entrada of dades.municipis || []) nomsMunicipi[entrada.id] = entrada.nombre;
      try {
        renderNoticies();
      } catch (error) {
        console.error('No s’han pogut renderitzar les notícies.', error);
        $('lista').replaceChildren(el('div', { class: 'buit-avui' },
          el('h3', { text: 'No s’han pogut mostrar les notícies' }),
          el('p', { text: 'Les dades s’han carregat, però hi ha hagut un error en preparar el feed.' })
        ));
      }
    } else if (!dades.items.length) {
      $('lista').replaceChildren(el('p', {
        class: 'buit-avui',
        text: 'No s’han pogut carregar les dades de notícies. Comprova la connexió i torna-ho a provar.'
      }));
    }

    const [estat, serveis, calendari] = await promesaAuxiliars;

    try {
      pintarFrescorNoticies(estat);
      pintarAvisos(estat || { fuentes: {} });
    } catch (error) {
      console.error('No s’ha pogut actualitzar l’estat de les fonts.', error);
    }

    try {
      pintarServeis(serveis);
    } catch (error) {
      console.error('No s’ha pogut actualitzar el panell de serveis.', error);
    }

    if (!calendariEnViuHaActualitzat) {
      try {
        pintarAgenda(calendari);
      } catch (error) {
        console.error('No s’ha pogut actualitzar l’agenda.', error);
      }
    }

    if (!serveis) {
      try {
        pintarPrevisio(null);
      } catch (error) {
        console.error('No s’ha pogut netejar la previsió.', error);
      }
    }
  } catch (error) {
    console.error('Error inesperat en actualitzar la redacció virtual.', error);
  } finally {
    carregaEnCurs = false;
  }
}

function iniciarStreaming() {
  const video = $('streaming-video');
  const estat = $('streaming-estat');
  if (!video || !estat) return;

  let instanciaHls = null;
  let promesaHls = null;

  const mostrarEstat = (text, error = false) => {
    estat.textContent = text;
    estat.hidden = false;
    estat.classList.toggle('streaming-estat-error', error);
  };

  const destruirReproductor = () => {
    if (instanciaHls) {
      instanciaHls.destroy();
      instanciaHls = null;
    }
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.closest('.streaming-marc')?.classList.remove('streaming-actiu');
  };

  const reproduir = () => {
    const promesa = video.play();
    promesa?.catch(() => mostrarEstat('El senyal està carregat. Prem ▶ al vídeo per iniciar-lo.'));
  };

  const carregarHls = () => {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (promesaHls) return promesaHls;

    promesaHls = new Promise((resolve, reject) => {
      const cdns = [
        'https://cdn.jsdelivr.net/npm/hls.js@1.7.4/dist/hls.min.js',
        'https://unpkg.com/hls.js@1.7.4/dist/hls.min.js'
      ];
      let index = 0;
      const intentar = () => {
        if (index >= cdns.length) {
          reject(new Error('No s’ha pogut descarregar hls.js des dels dos CDN'));
          return;
        }
        const script = document.createElement('script');
        script.src = cdns[index++];
        script.async = true;
        script.addEventListener('load', () => {
          if (window.Hls) resolve(window.Hls);
          else intentar();
        }, { once: true });
        script.addEventListener('error', () => {
          script.remove();
          intentar();
        }, { once: true });
        document.head.append(script);
      };
      intentar();
    }).catch((error) => {
      promesaHls = null;
      throw error;
    });
    return promesaHls;
  };

  const connectarHls = async () => {
    let Hls;
    try {
      Hls = await carregarHls();
    } catch (error) {
      mostrarEstat('No s’ha pogut carregar el reproductor HLS. Comprova la connexió i torna-ho a provar.', true);
      return;
    }

    if (!Hls?.isSupported()) {
      mostrarEstat('Aquest navegador no admet la reproducció HLS.', true);
      return;
    }

    instanciaHls = new Hls({
      lowLatencyMode: true,
      liveSyncDurationCount: 3,
      maxLiveSyncPlaybackRate: 1.2,
      backBufferLength: 30,
      enableWorker: true
    });
    mostrarEstat('Connectant amb el senyal en directe…');
    instanciaHls.loadSource(video.dataset.source);
    instanciaHls.attachMedia(video);
    instanciaHls.on(Hls.Events.MANIFEST_PARSED, () => {
      mostrarEstat('Senyal rebut. Preparant la reproducció…');
      reproduir();
    });
    instanciaHls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      const codiHttp = data.response?.code ? `HTTP ${data.response.code}` : '';
      const detall = codiHttp || data.details || data.type || 'error desconegut';
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
        mostrarEstat(`No es pot carregar el flux (${detall}). Reintentant…`, true);
        instanciaHls?.startLoad();
      } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        mostrarEstat(`Recuperant el descodificador (${detall})…`);
        instanciaHls?.recoverMediaError();
      } else {
        mostrarEstat(`El reproductor ha aturat el directe (${detall}). Torna a carregar la pàgina.`, true);
        instanciaHls?.destroy();
        instanciaHls = null;
      }
    });
  };

  const connectar = () => {
    destruirReproductor();
    mostrarEstat('Connectant amb el directe…');
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = video.dataset.source;
      video.load();
      reproduir();
    } else {
      connectarHls();
    }
  };

  video.addEventListener('playing', () => {
    estat.hidden = true;
    estat.classList.remove('streaming-estat-error');
    video.closest('.streaming-marc')?.classList.add('streaming-actiu');
  });
  video.addEventListener('waiting', () => mostrarEstat('Carregant fragments del directe…'));
  video.addEventListener('error', () => {
    const codi = video.error?.code;
    mostrarEstat(codi
      ? `El navegador no pot descodificar el vídeo (codi ${codi}).`
      : 'El navegador no pot reproduir aquest vídeo.', true);
  });
  connectar();
}

actualitzarRellotge();
setInterval(actualitzarRellotge, 1000);
carregar();
comprovarNovaVersio();
setInterval(comprovarNovaVersio, REFRESCO_MS);
iniciarStreaming();
iniciarCalendariEnViu();
setInterval(() => {
  if (document.hidden) return;
  carregar();
}, REFRESCO_MS);
setInterval(() => {
  if (document.hidden || avisosServeis.length < 2 || temporitzadorTransicioAvis !== null) return;
  mostrarAvisServei(indexAvisServei, true);
}, TEMPS_AVIS_SERVEI_MS);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    carregar();
    comprovarNovaVersio();
    refrescarCalendariEnViu();
  }
});
window.addEventListener('resize', renderNoticies);
