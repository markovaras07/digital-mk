/* ================================================
   digital.mk // Prediction Radar
   app.js — v3.0 Multi-Source Edition
   ────────────────────────────────────────────────
   Fuentes de datos:
   1. BSD (Bzzoiro Sports Data) — partidos + predicciones
   2. The Odds API — cuotas reales de casas de apuestas
   3. API-Football — estadísticas reales de equipos

   Motores:
   - BSD:         predicción directa de la API
   - Estadístico: h2h + forma + tabla + cuotas reales
   - Híbrido:     40% BSD + 35% Estadístico + 25% Cuotas
================================================ */

'use strict';

/* ══════════════════════════════════════════════
   CONFIG — PON TUS KEYS AQUÍ
══════════════════════════════════════════════ */
const CFG = {
  // BSD — proxy local (key guardada en servidor)
  BSD_KEY:        '',
  BSD_BASE:       '/api',

  // The Odds API — cargada dinámicamente desde /config.json
  ODDS_KEY:       '',
  ODDS_BASE:      'https://api.the-odds-api.com/v4',
  ODDS_REGION:    'eu',
  ODDS_MARKET:    'h2h',

  // football-data.org — proxy local (key guardada en servidor)
  FDORG_KEY:      '',
  FDORG_BASE:     '/fdorg',

  // General
  REFRESH_MS:    5 * 60 * 1000,
  TOP_ROTATE_MS: 5 * 60 * 1000,
  DAYS_AHEAD:    7,
  MAX_MATCHES:   200,
  CACHE_KEY:     'dmk_cache_v4',
  CACHE_TTL_MS:  30 * 60 * 1000,
};

/* ══════════════════════════════════════════════
   STATE
══════════════════════════════════════════════ */
const S = {
  partidos:        [],
  ligas:           {},
  oddsCache:       {},   // cache de cuotas por equipos
  statsCache:      {},   // cache de stats por equipo
  filteredLeague:  'all',
  filterConf:      'all',
  filterDate:      'all',
  searchQuery:     '',
  sortMode:        'date',
  engine:          'bsd',
  refreshTimer:    null,
  countdown:       CFG.REFRESH_MS / 1000,
  countdownTimer:  null,
  loading:         false,
  connStatus:      'offline',
  lastSync:        null,
  topGroups:       [],
  topGroupIndex:   0,
  topRotateTimer:  null,
  topCountdown:    CFG.TOP_ROTATE_MS / 1000,
  topCountdownTimer: null,
};

/* ══════════════════════════════════════════════
   DOM
══════════════════════════════════════════════ */
const D = {
  dashboard:      document.getElementById('dashboard'),
  liveLabel:      document.getElementById('live-label'),
  liveRing:       document.querySelector('.live-ring'),
  matchCount:     document.getElementById('match-count'),
  btnRefresh:     document.getElementById('btn-force-refresh'),
  leagueFilters:  document.getElementById('league-filters'),
  searchInput:    document.getElementById('search-input'),
  sortSelect:     document.getElementById('sort-select'),
  filterConf:     document.getElementById('filter-conf'),
  filterDate:     document.getElementById('filter-date'),
  nextRefresh:    document.getElementById('next-refresh-label'),
  footerSync:     document.getElementById('footer-sync'),
  connStatus:     document.getElementById('conn-status'),
  menuBtn:        document.getElementById('menu-btn'),
  sidebar:        document.getElementById('sidebar'),
  sidebarOverlay: document.getElementById('sidebar-overlay'),
  sidebarClose:   document.getElementById('sidebar-close'),
  themeToggle:    document.getElementById('theme-toggle'),
  engineBtns:     document.querySelectorAll('.engine-btn'),
  topCarousel:    document.getElementById('top-carousel'),
  topDots:        document.getElementById('top-dots'),
  topTimer:       document.getElementById('top-timer'),
  toastContainer: document.getElementById('toast-container'),
};

/* ══════════════════════════════════════════════
   MAPA DE BANDERAS (código país por equipo)
══════════════════════════════════════════════ */
const CC = {
  'spain':'es','england':'gb-eng','germany':'de','france':'fr','italy':'it',
  'portugal':'pt','netherlands':'nl','belgium':'be','scotland':'gb-sct',
  'brazil':'br','argentina':'ar','mexico':'mx','usa':'us','colombia':'co',
  'chile':'cl','uruguay':'uy','paraguay':'py','ecuador':'ec','peru':'pe',
  'venezuela':'ve','bolivia':'bo','japan':'jp','south korea':'kr','china':'cn',
  'australia':'au','turkey':'tr','russia':'ru','ukraine':'ua','poland':'pl',
  'switzerland':'ch','austria':'at','sweden':'se','norway':'no','denmark':'dk',
  'croatia':'hr','serbia':'rs','czech republic':'cz','slovakia':'sk',
  'hungary':'hu','romania':'ro','greece':'gr','morocco':'ma','nigeria':'ng',
  'senegal':'sn','ghana':'gh','cameroon':'cm','egypt':'eg','south africa':'za',
  'saudi arabia':'sa','iran':'ir','iraq':'iq','qatar':'qa','canada':'ca',
  'czechia':'cz','haiti':'ht','turkiye':'tr','cote d\'ivoire':'ci',
  'ivory coast':'ci','tunisia':'tn','new zealand':'nz','cabo verde':'cv',
  'jordan':'jo','dr congo':'cd','uzbekistan':'uz','panama':'pa',
  // España
  'real madrid':'es','barcelona':'es','atletico madrid':'es','sevilla':'es',
  'real betis':'es','athletic bilbao':'es','real sociedad':'es','villarreal':'es',
  'valencia':'es','getafe':'es','osasuna':'es','celta vigo':'es',
  // Inglaterra
  'manchester city':'gb-eng','manchester united':'gb-eng','liverpool':'gb-eng',
  'chelsea':'gb-eng','arsenal':'gb-eng','tottenham':'gb-eng','newcastle':'gb-eng',
  'aston villa':'gb-eng','west ham':'gb-eng','brighton':'gb-eng',
  'nottingham forest':'gb-eng','brentford':'gb-eng','crystal palace':'gb-eng',
  'wolves':'gb-eng','fulham':'gb-eng','everton':'gb-eng','leicester':'gb-eng',
  // Alemania
  'bayern munich':'de','borussia dortmund':'de','rb leipzig':'de',
  'bayer leverkusen':'de','eintracht frankfurt':'de','wolfsburg':'de',
  'borussia monchengladbach':'de','stuttgart':'de','hoffenheim':'de',
  'hertha berlin':'de','union berlin':'de','freiburg':'de','augsburg':'de',
  // Italia
  'juventus':'it','inter milan':'it','ac milan':'it','napoli':'it',
  'as roma':'it','lazio':'it','fiorentina':'it','atalanta':'it',
  'bologna':'it','torino':'it','sassuolo':'it','udinese':'it',
  // Francia
  'paris saint-germain':'fr','psg':'fr','marseille':'fr','lyon':'fr',
  'monaco':'mc','lille':'fr','nice':'fr','lens':'fr','rennes':'fr',
  'strasbourg':'fr','montpellier':'fr','toulouse':'fr',
  // Portugal
  'benfica':'pt','sporting cp':'pt','porto':'pt','braga':'pt',
  'vitoria guimaraes':'pt','estoril':'pt',
  // Holanda
  'ajax':'nl','psv':'nl','feyenoord':'nl','az alkmaar':'nl',
  'twente':'nl','utrecht':'nl','vitesse':'nl',
  // Bélgica
  'anderlecht':'be','club brugge':'be','gent':'be','standard liege':'be',
  // Escocia
  'celtic':'gb-sct','rangers':'gb-sct','hearts':'gb-sct','aberdeen':'gb-sct',
  // Turquía
  'galatasaray':'tr','fenerbahce':'tr','besiktas':'tr','trabzonspor':'tr',
  // Austria
  'red bull salzburg':'at','rapid vienna':'at','sturm graz':'at',
  // Suiza
  'young boys':'ch','basel':'ch','zurich':'ch','servette':'ch',
  // Escandinavia
  'copenhagen':'dk','brondby':'dk','midtjylland':'dk',
  'rosenborg':'no','bodo/glimt':'no','molde':'no',
  'malmo ff':'se','aik':'se','djurgarden':'se','hammarby':'se','ifk gothenburg':'se',
  // Polonia / Ucrania
  'legia warsaw':'pl','lech poznan':'pl',
  'shakhtar donetsk':'ua','dynamo kyiv':'ua',
  // Sudamérica
  'flamengo':'br','palmeiras':'br','corinthians':'br','atletico mineiro':'br',
  'sao paulo':'br','santos':'br','internacional':'br','gremio':'br',
  'fluminense':'br','vasco da gama':'br','botafogo':'br',
  'river plate':'ar','boca juniors':'ar','racing club':'ar','independiente':'ar',
  'san lorenzo':'ar','estudiantes':'ar','velez sarsfield':'ar',
  'talleres':'ar','huracan':'ar','lanus':'ar',
  // Chile
  'colo-colo':'cl','universidad de chile':'cl','universidad católica':'cl',
  'union española':'cl','deportes iquique':'cl','palestino':'cl',
  'cobreloa':'cl','everton de viña':'cl','deportes antofagasta':'cl',
  'audax italiano':'cl',
  // México
  'club america':'mx','chivas':'mx','cruz azul':'mx','tigres':'mx',
  'monterrey':'mx','pumas unam':'mx','atlas':'mx','toluca':'mx',
  'santos laguna':'mx','necaxa':'mx','pachuca':'mx',
  // MLS
  'la galaxy':'us','inter miami':'us','seattle sounders':'us',
  'nycfc':'us','portland timbers':'us','atlanta united':'us',
  'sporting kc':'us','red bulls':'us','new england revolution':'us',
  'columbus crew':'us','fc dallas':'us','toronto fc':'ca',
  'cf montreal':'ca','vancouver whitecaps':'ca',
};

/* ══════════════════════════════════════════════
   TRADUCCIÓN DE EQUIPOS AL ESPAÑOL LATINO
══════════════════════════════════════════════ */
const TEAM_ES = {
  // Selecciones nacionales
  'Albania':'Albania','Algeria':'Argelia','Angola':'Angola',
  'Argentina':'Argentina','Armenia':'Armenia','Australia':'Australia',
  'Austria':'Austria','Azerbaijan':'Azerbaiyán','Bahrain':'Baréin',
  'Bangladesh':'Bangladés','Belarus':'Bielorrusia','Belgium':'Bélgica',
  'Bolivia':'Bolivia','Bosnia and Herzegovina':'Bosnia y Herzegovina',
  'Botswana':'Botsuana','Brazil':'Brasil','Bulgaria':'Bulgaria',
  'Burkina Faso':'Burkina Faso','Cameroon':'Camerún','Canada':'Canadá',
  'Central African Republic':'República Centroafricana',
  'Chile':'Chile','China':'China','China PR':'China PR',
  'Colombia':'Colombia','Comoros':'Comoras','Costa Rica':'Costa Rica',
  'Croatia':'Croacia','Cuba':'Cuba','Czech Republic':'República Checa',
  'Czechia':'Chequia','Denmark':'Dinamarca','DR Congo':'Congo RD',
  'Ecuador':'Ecuador','Egypt':'Egipto','El Salvador':'El Salvador',
  'England':'Inglaterra','Equatorial Guinea':'Guinea Ecuatorial',
  'Estonia':'Estonia','Ethiopia':'Etiopía','Finland':'Finlandia',
  'France':'Francia','Gabon':'Gabón','Germany':'Alemania',
  'Ghana':'Ghana','Greece':'Grecia','Guatemala':'Guatemala',
  'Guinea':'Guinea','Haiti':'Haití','Honduras':'Honduras',
  'Hong Kong':'Hong Kong','Hungary':'Hungría','Iceland':'Islandia',
  'India':'India','Indonesia':'Indonesia','Iran':'Irán',
  'Iraq':'Irak','Ireland':'Irlanda','Israel':'Israel',
  'Italy':'Italia','Ivory Coast':'Costa de Marfil',
  "Cote d'Ivoire":'Costa de Marfil','Jamaica':'Jamaica',
  'Japan':'Japón','Jordan':'Jordania','Kazakhstan':'Kazajistán',
  'Kenya':'Kenia','Kosovo':'Kosovo','Kuwait':'Kuwait',
  'Latvia':'Letonia','Lebanon':'Líbano','Libya':'Libia',
  'Lithuania':'Lituania','Luxembourg':'Luxemburgo',
  'Madagascar':'Madagascar','Malawi':'Malaui','Malaysia':'Malasia',
  'Mali':'Malí','Malta':'Malta','Mexico':'México',
  'Moldova':'Moldavia','Montenegro':'Montenegro','Morocco':'Marruecos',
  'Mozambique':'Mozambique','Myanmar':'Birmania',
  'Netherlands':'Países Bajos','New Zealand':'Nueva Zelanda',
  'Nicaragua':'Nicaragua','Niger':'Níger','Nigeria':'Nigeria',
  'North Korea':'Corea del Norte','North Macedonia':'Macedonia del Norte',
  'Norway':'Noruega','Oman':'Omán','Pakistan':'Pakistán',
  'Palestine':'Palestina','Panama':'Panamá','Paraguay':'Paraguay',
  'Peru':'Perú','Philippines':'Filipinas','Poland':'Polonia',
  'Portugal':'Portugal','Qatar':'Catar','Romania':'Rumanía',
  'Russia':'Rusia','Rwanda':'Ruanda','Saudi Arabia':'Arabia Saudita',
  'Scotland':'Escocia','Senegal':'Senegal','Serbia':'Serbia',
  'Sierra Leone':'Sierra Leona','Slovakia':'Eslovaquia',
  'Slovenia':'Eslovenia','Somalia':'Somalia',
  'South Africa':'Sudáfrica','South Korea':'Corea del Sur',
  'Spain':'España','Sudan':'Sudán','Sweden':'Suecia',
  'Switzerland':'Suiza','Syria':'Siria','Tanzania':'Tanzania',
  'Thailand':'Tailandia','Togo':'Togo','Trinidad and Tobago':'Trinidad y Tobago',
  'Tunisia':'Túnez','Turkey':'Turquía','Turkiye':'Turquía',
  'Uganda':'Uganda','Ukraine':'Ucrania','United Arab Emirates':'Emiratos Árabes Unidos',
  'USA':'Estados Unidos','United States':'Estados Unidos',
  'Uruguay':'Uruguay','Uzbekistan':'Uzbekistán','Venezuela':'Venezuela',
  'Vietnam':'Vietnam','Wales':'Gales','Yemen':'Yemen',
  'Zambia':'Zambia','Zimbabwe':'Zimbabue',
  // Clubes europeos conocidos
  'Arsenal':'Arsenal','Aston Villa':'Aston Villa',
  'Atletico Madrid':'Atlético de Madrid','Athletic Bilbao':'Athletic de Bilbao',
  'Barcelona':'Barcelona','Bayern Munich':'Bayern Múnich',
  'Bayer Leverkusen':'Bayer Leverkusen','Benfica':'Benfica',
  'Borussia Dortmund':'Borussia Dortmund','Brighton':'Brighton',
  'Chelsea':'Chelsea','Club Brugge':'Club Brujas',
  'Eintracht Frankfurt':'Eintracht Fráncfort','Everton':'Everton',
  'Feyenoord':'Feyenoord','Fiorentina':'Fiorentina',
  'Fulham':'Fulham','Galatasaray':'Galatasaray',
  'Inter Milan':'Inter de Milán','Juventus':'Juventus',
  'Lazio':'Lazio','Leicester':'Leicester',
  'Liverpool':'Liverpool','Lyon':'Lyon',
  'Lille':'Lille','Manchester City':'Manchester City',
  'Manchester United':'Manchester United','Marseille':'Marsella',
  'Monaco':'Mónaco','Napoli':'Nápoles','Newcastle':'Newcastle',
  'Nottingham Forest':'Nottingham Forest','Paris Saint-Germain':'PSG',
  'PSG':'PSG','Porto':'Oporto','Rangers':'Rangers',
  'RB Leipzig':'RB Leipzig','Real Betis':'Real Betis',
  'Real Madrid':'Real Madrid','Real Sociedad':'Real Sociedad',
  'Roma':'Roma','AS Roma':'AS Roma','Sevilla':'Sevilla',
  'Shakhtar Donetsk':'Shakhtar Donetsk','Sporting CP':'Sporting CP',
  'Tottenham':'Tottenham','Valencia':'Valencia',
  'Villarreal':'Villarreal','West Ham':'West Ham',
  'Wolves':'Wolves','Fenerbahce':'Fenerbahçe',
  'Besiktas':'Beşiktaş','Trabzonspor':'Trabzonspor',
  // Clubes sudamericanos
  'Flamengo':'Flamengo','Palmeiras':'Palmeiras',
  'Corinthians':'Corinthians','Atletico Mineiro':'Atlético Mineiro',
  'Fluminense':'Fluminense','Internacional':'Internacional',
  'Gremio':'Gremio','Santos':'Santos','Sao Paulo':'São Paulo',
  'Vasco da Gama':'Vasco da Gama','Botafogo':'Botafogo',
  'River Plate':'River Plate','Boca Juniors':'Boca Juniors',
  'Racing Club':'Racing Club','Independiente':'Independiente',
  'San Lorenzo':'San Lorenzo','Estudiantes':'Estudiantes',
  'Velez Sarsfield':'Vélez Sársfield','Talleres':'Talleres',
  'Huracan':'Huracán','Lanus':'Lanús',
  'Colo-Colo':'Colo-Colo','Universidad de Chile':'Universidad de Chile',
  'Universidad Católica':'Universidad Católica',
  'Club America':'Club América','Chivas':'Chivas',
  'Cruz Azul':'Cruz Azul','Tigres':'Tigres',
  'Monterrey':'Monterrey','Pumas UNAM':'Pumas UNAM',
  'Atlas':'Atlas','Toluca':'Toluca',
  'Santos Laguna':'Santos Laguna','Pachuca':'Pachuca',
};

const LEAGUE_ES = {
  'Premier League':'Premier League','La Liga':'La Liga',
  'Serie A':'Serie A','Bundesliga':'Bundesliga',
  'Ligue 1':'Ligue 1','Eredivisie':'Eredivisie',
  'Primeira Liga':'Primera Liga Portugal','Scottish Premiership':'Liga Escocesa',
  'MLS':'MLS','Liga MX':'Liga MX',
  'Brasileirao Serie A':'Brasileirão Serie A',
  'Argentine Primera Division':'Primera División Argentina',
  'UEFA Champions League':'Liga de Campeones UEFA',
  'UEFA Europa League':'Liga Europa UEFA',
  'UEFA Conference League':'Conference League UEFA',
  'Copa del Rey':'Copa del Rey','Copa America':'Copa América',
  'CONMEBOL World Cup Qualifying':'Eliminatorias Sudamericanas',
  'CONCACAF World Cup Qualifying':'Eliminatorias CONCACAF',
  'AFC Asian Cup':'Copa Asiática AFC',
  'Africa Cup of Nations':'Copa Africana de Naciones',
  'World Cup':'Copa del Mundo','FIFA World Cup':'Copa del Mundo FIFA',
  'International Friendly':'Amistoso Internacional',
  'International Friendlies':'Amistosos Internacionales',
  'CONCACAF Gold Cup':'Copa de Oro CONCACAF',
  'Suomen Cup':'Copa de Finlandia','Botola Pro':'Botola Pro (Marruecos)',
  'CAF Champions League':'Liga de Campeones CAF',
  'AFC Champions League':'Liga de Campeones AFC',
};

function translateLeague(name) {
  if (!name) return name;
  if (LEAGUE_ES[name]) return LEAGUE_ES[name];
  const lower = name.toLowerCase();
  for (const k in LEAGUE_ES) {
    if (k.toLowerCase() === lower) return LEAGUE_ES[k];
  }
  // Traducción parcial para variantes
  if (lower.includes('international friend')) return 'Amistoso Internacional';
  if (lower.includes('world cup') || lower.includes('mundial')) return 'Copa del Mundo';
  if (lower.includes('champions league')) return 'Liga de Campeones';
  return name;
}


function translateTeam(name) {
  if (!name) return name;
  // Coincidencia exacta
  if (TEAM_ES[name]) return TEAM_ES[name];
  // Coincidencia case-insensitive
  const lower = name.toLowerCase();
  for (const k in TEAM_ES) {
    if (k.toLowerCase() === lower) return TEAM_ES[k];
  }
  return name; // Si no hay traducción, devolver el original
}

/* ══════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════ */
function safeStr(val) {
  if (val === null || val === undefined) return '';
  return String(val);
}

function getFlag(name) {
  const n = safeStr(name).toLowerCase().trim();
  if (!n) return '<span class="flag-placeholder">—</span>';
  let code = CC[n];
  if (!code) {
    for (const k in CC) {
      if (n === k || n.includes(k) || k.includes(n)) { code = CC[k]; break; }
    }
  }
  if (!code) {
    const first = n.split(' ')[0];
    if (first.length >= 4) {
      for (const k in CC) {
        if (k.startsWith(first) || k.includes(first)) { code = CC[k]; break; }
      }
    }
  }
  if (!code) return '<span class="flag-placeholder" title="' + safeStr(name) + '">🏴</span>';
  return '<img src="https://flagcdn.com/w80/' + code + '.png" ' +
    'style="width:40px;height:auto;border-radius:4px;box-shadow:0 3px 8px rgba(0,0,0,0.4);" ' +
    'alt="' + safeStr(name) + '" loading="lazy" ' +
    'onerror="this.outerHTML=\'<span class=flag-placeholder>🏴</span>\'">';
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  return d.toLocaleDateString('es-CL', { weekday:'short', day:'2-digit', month:'short' }) +
    ' ' + d.toLocaleTimeString('es-CL', { hour:'2-digit', minute:'2-digit' });
}

function dateClass(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const diff = (d - Date.now()) / 3600000;
  if (diff < 24) return 'today';
  if (diff < 48) return 'soon';
  return '';
}

function getDateRange() {
  const today  = new Date();
  const future = new Date();
  future.setDate(today.getDate() + CFG.DAYS_AHEAD);
  const fmt = d => d.toISOString().split('T')[0];
  return { from: fmt(today), to: fmt(future) };
}

/* ══════════════════════════════════════════════
   CACHE DEL NAVEGADOR
══════════════════════════════════════════════ */
function saveCache(data) {
  try {
    localStorage.setItem(CFG.CACHE_KEY, JSON.stringify({ ts: Date.now(), partidos: data }));
  } catch(e) {}
}

function loadCache() {
  try {
    const raw = localStorage.getItem(CFG.CACHE_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || !obj.ts || !obj.partidos) return null;
    if (Date.now() - obj.ts > CFG.CACHE_TTL_MS) return null;
    return { partidos: obj.partidos, ts: obj.ts };
  } catch(e) { return null; }
}

/* ══════════════════════════════════════════════
   TOAST NOTIFICATIONS
══════════════════════════════════════════════ */
function toast(msg, type = 'info', duration = 4000) {
  const icons = { info: 'ℹ️', success: '✅', warn: '⚠️', error: '❌' };
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = (icons[type] || '') + ' ' + msg;
  D.toastContainer.appendChild(el);
  if ((type === 'warn' || type === 'error') && typeof alerta !== 'undefined') {
    try { alerta.play(); } catch(e) {}
  }
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(20px)';
    el.style.transition = '0.3s';
    setTimeout(() => el.remove(), 300);
  }, duration);
}

/* ══════════════════════════════════════════════
   INDICADOR DE CONEXIÓN
══════════════════════════════════════════════ */
function setConnStatus(type, label) {
  S.connStatus = type;
  if (!D.connStatus) return;
  D.connStatus.className = 'conn-status ' + type;
  const lbl = D.connStatus.querySelector('.conn-label');
  if (lbl) lbl.textContent = label;
}

/* ══════════════════════════════════════════════
   FETCH LIGAS
══════════════════════════════════════════════ */
async function fetchLigas() {
  try {
    const res = await fetch(CFG.BSD_BASE + '/leagues/?limit=200', {
      headers: { 'Authorization': 'Token ' + CFG.BSD_KEY }
    });
    if (!res.ok) return;
    const data = await res.json();
    const items = Array.isArray(data.results) ? data.results : [];
    items.forEach(l => { if (l.id && l.name) S.ligas[l.id] = l.name; });
  } catch(e) { console.warn('[dmk] ligas:', e); }
}


/* ══════════════════════════════════════════════
   FETCH PARTIDOS — football-data.org
   Trae partidos de Chile, Argentina, Brasil,
   Copa Libertadores, etc. que BSD no cubre.
   IDs de competición: CL=2001, PD=2014, PL=2021,
   BSA=2013, SA=2019, BL1=2002, FL1=2015,
   CLI=2152 (Libertadores), PPL=2017,
   DED=2003, CCA=2000 (CONCACAF Champions)
══════════════════════════════════════════════ */
const FDORG_LEAGUES = [
  { id: 2152, nombre: 'Copa Libertadores' },
  { id: 2119, nombre: 'Liga de Primera Chile' },
  { id: 2013, nombre: 'Brasileirão Serie A' },
  { id: 2001, nombre: 'Liga de Campeones UEFA' },
  { id: 2014, nombre: 'La Liga' },
  { id: 2021, nombre: 'Premier League' },
  { id: 2019, nombre: 'Serie A' },
  { id: 2002, nombre: 'Bundesliga' },
  { id: 2015, nombre: 'Ligue 1' },
  { id: 2016, nombre: 'Championship' },
];

async function fetchPartidosFDORG() {
  try {
    const { from, to } = getDateRange();
    const resultados = [];

    // Traer partidos de todas las ligas en paralelo
    await Promise.all(FDORG_LEAGUES.map(async (liga) => {
      try {
        const url = CFG.FDORG_BASE + '/competitions/' + liga.id +
          '/matches?dateFrom=' + from + '&dateTo=' + to + '&status=SCHEDULED';
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        const matches = Array.isArray(data.matches) ? data.matches : [];
        matches.forEach(m => {
          if (!m.homeTeam || !m.awayTeam) return;
          const homeName = translateTeam(safeStr(m.homeTeam.shortName || m.homeTeam.name));
          const awayName = translateTeam(safeStr(m.awayTeam.shortName || m.awayTeam.name));
          if (!homeName || !awayName) return;

          // Calcular probabilidades con motor estadístico
          const { probA, probB, probDraw, predConf, source } = calcProbabilidades(m, homeName, awayName);
          let predLabel = '';
          if      (probA > probB && probA > probDraw) predLabel = homeName + ' gana';
          else if (probB > probA && probB > probDraw) predLabel = awayName + ' gana';
          else                                         predLabel = 'Empate probable';

          resultados.push({
            id:        'fd_' + m.id,
            league:    translateLeague(safeStr(m.competition && m.competition.name) || liga.nombre),
            leagueId:  liga.id,
            teamA:     homeName,
            teamB:     awayName,
            probA, probB, probDraw,
            predLabel, predConf, source,
            fuentes:   [],
            datetime:  safeStr(m.utcDate),
            bookmaker: safeStr(m.area && m.area.name) || '',
            isWC:      false,
            _oddsA:    0,
            _oddsB:    0,
          });
        });
      } catch(e) { console.warn('[fdorg] liga', liga.id, e.message); }
    }));

    console.log('[fdorg] Partidos cargados:', resultados.length);
    return resultados;
  } catch(e) {
    console.warn('[fdorg] Error general:', e.message);
    return [];
  }
}

/* ══════════════════════════════════════════════
   FETCH CUOTAS — The Odds API
   Obtiene cuotas reales de Betano, bet365, etc.
   Solo se ejecuta si tienes ODDS_KEY configurada.
══════════════════════════════════════════════ */
async function fetchCuotasOddsAPI(sport = 'soccer') {
  if (!CFG.ODDS_KEY) return;
  try {
    // Primero obtenemos qué deportes están disponibles hoy
    const url = CFG.ODDS_BASE + '/sports/' + sport + '/odds/' +
      '?apiKey=' + CFG.ODDS_KEY +
      '&regions=' + CFG.ODDS_REGION +
      '&markets=' + CFG.ODDS_MARKET +
      '&oddsFormat=decimal';

    const res = await fetch(url);
    if (!res.ok) {
      console.warn('[dmk] Odds API HTTP', res.status);
      return;
    }
    const eventos = await res.json();
    if (!Array.isArray(eventos)) return;

    eventos.forEach(ev => {
      if (!ev.home_team || !ev.away_team) return;
      const key = normalizeTeamName(ev.home_team) + '|' + normalizeTeamName(ev.away_team);

      // Recopilar cuotas de todos los bookmakers y promediar
      let oddsHome = [], oddsDraw = [], oddsAway = [];
      (ev.bookmakers || []).forEach(bk => {
        (bk.markets || []).forEach(mkt => {
          if (mkt.key !== 'h2h') return;
          (mkt.outcomes || []).forEach(oc => {
            const p = Number(oc.price);
            if (!p || p <= 1) return;
            if (oc.name === ev.home_team)  oddsHome.push(p);
            else if (oc.name === ev.away_team) oddsAway.push(p);
            else oddsDraw.push(p);
          });
        });
      });

      const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
      const h = avg(oddsHome), d = avg(oddsDraw), a = avg(oddsAway);
      if (h > 1 && a > 1) {
        S.oddsCache[key] = { oddsHome: h, oddsDraw: d, oddsAway: a, source: 'odds-api' };
      }
    });

    console.log('[dmk] Cuotas cargadas:', Object.keys(S.oddsCache).length, 'partidos');
  } catch(e) {
    console.warn('[dmk] Odds API error:', e.message);
  }
}

/* ══════════════════════════════════════════════
   FETCH ESTADÍSTICAS — API-Football
   Obtiene forma reciente y posición en tabla.
   Solo se ejecuta si tienes APIFOOTBALL_KEY.
══════════════════════════════════════════════ */
async function fetchStatsAPIFootball(teamId) {
  if (!CFG.APIFOOTBALL_KEY || !teamId) return null;
  if (S.statsCache[teamId]) return S.statsCache[teamId];

  try {
    const season = new Date().getFullYear();
    const url = CFG.APIFOOTBALL_BASE + '/teams/statistics' +
      '?team=' + teamId + '&season=' + season;

    const res = await fetch(url, {
      headers: {
        'x-rapidapi-key':  CFG.APIFOOTBALL_KEY,
        'x-rapidapi-host': 'v3.football.api-sports.io',
      }
    });
    if (!res.ok) return null;
    const data = await res.json();
    const r = data.response;
    if (!r) return null;

    const stats = {
      wins:   Number(r.fixtures?.wins?.total)   || 0,
      draws:  Number(r.fixtures?.draws?.total)  || 0,
      loses:  Number(r.fixtures?.loses?.total)  || 0,
      played: Number(r.fixtures?.played?.total) || 0,
      goalsFor:     Number(r.goals?.for?.total?.total)     || 0,
      goalsAgainst: Number(r.goals?.against?.total?.total) || 0,
      form:         safeStr(r.form).slice(-5),
    };
    S.statsCache[teamId] = stats;
    return stats;
  } catch(e) {
    console.warn('[dmk] API-Football error:', e.message);
    return null;
  }
}

function normalizeTeamName(name) {
  return safeStr(name).toLowerCase().trim()
    .replace(/fc|cf|sc|ac|as|ss|rc|cd|ud|rcd|sd|ca|atletico/g, '')
    .replace(/\s+/g, ' ').trim();
}

/* ══════════════════════════════════════════════
   FETCH PARTIDOS (principal)
══════════════════════════════════════════════ */
async function fetchPartidos() {
  if (S.loading) return;
  S.loading = true;
  setStatus('loading', 'ACTUALIZANDO...');
  D.btnRefresh.classList.add('spinning');
  D.btnRefresh.disabled = true;
  showSkeletons();

  if (Object.keys(S.ligas).length === 0) await fetchLigas();

  // Cargar cuotas en paralelo (no bloquea si falla)
  if (CFG.ODDS_KEY) {
    fetchCuotasOddsAPI('soccer').catch(() => {});
  }

  const { from, to } = getDateRange();
  const url = CFG.BSD_BASE + '/events/' +
    '?status=notstarted' +
    '&date_from=' + from +
    '&date_to='   + to +
    '&limit='     + CFG.MAX_MATCHES;

  try {
    const res = await fetch(url, {
      headers: { 'Authorization': 'Token ' + CFG.BSD_KEY }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);

    const data  = await res.json();
    const items = Array.isArray(data.results) ? data.results : [];

    const bsdPartidos = items.map(mapEvento).filter(Boolean);

    // Combinar con football-data.org (Chile, Sudamérica, etc.)
    const fdorgPartidos = await fetchPartidosFDORG();

    // Unir y deduplicar por nombre de equipos+fecha
    const seen = new Set();
    const todos = [...bsdPartidos, ...fdorgPartidos].filter(p => {
      const key = p.teamA + '|' + p.teamB + '|' + (p.datetime || '').slice(0, 10);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    S.partidos = todos;
    S.partidos.sort((a, b) => new Date(a.datetime) - new Date(b.datetime));

    saveCache(S.partidos);
    S.lastSync = Date.now();

    chequearNuevosPartidos(S.partidos);
    construirFiltrosLiga();
    renderPartidos();
    renderTop5();

    setStatus('active', 'EN VIVO — próximos ' + CFG.DAYS_AHEAD + ' días');
    setConnStatus('online', 'Online');
    D.matchCount.textContent = S.partidos.length + ' partidos';
    D.footerSync.textContent = 'Sync: ' + new Date().toLocaleTimeString('es-CL');
    iniciarCountdown();

  } catch (err) {
    console.error('[dmk]', err);
    const cached = loadCache();
    if (cached && cached.partidos.length > 0) {
      S.partidos = cached.partidos;
      const mins = Math.round((Date.now() - cached.ts) / 60000);
      construirFiltrosLiga();
      renderPartidos();
      renderTop5();
      setStatus('active', 'CACHÉ — datos de hace ' + mins + ' min');
      setConnStatus('cache', 'Caché (' + mins + 'min)');
      D.matchCount.textContent = S.partidos.length + ' partidos';
      toast('Sin conexión a la API. Mostrando datos en caché (' + mins + ' min).', 'warn');
    } else {
      const esCORS = err instanceof TypeError;
      const msgUsuario = esCORS
        ? 'Error de red o CORS. Verifica que el servidor esté en línea.'
        : 'No se pudo contactar la API. Revisa tu clave o conexión.';
      setStatus('error', 'ERROR DE CONEXIÓN');
      setConnStatus('offline', 'Offline');
      D.dashboard.innerHTML =
        '<div class="error-banner">' +
          '<span>⚠ Error de conexión</span><br>' +
          msgUsuario + '<br>' +
          '<small style="color:var(--text3)">' + safeStr(err.message) + '</small><br>' +
          '<button class="btn-retry" onclick="fetchPartidos().then(iniciarAutoRefresh)">↺ Reintentar</button>' +
        '</div>';
    }
  } finally {
    S.loading = false;
    D.btnRefresh.classList.remove('spinning');
    setTimeout(() => { D.btnRefresh.disabled = false; }, 3000);
  }
}

/* ══════════════════════════════════════════════
   SKELETON LOADING
══════════════════════════════════════════════ */
function showSkeletons(n = 6) {
  const skelHtml = Array.from({ length: n }).map(() =>
    '<div class="skeleton-card">' +
      '<div class="skel-line" style="height:10px;width:60%;margin-bottom:14px"></div>' +
      '<div style="display:grid;grid-template-columns:1fr 40px 1fr;gap:8px;margin-bottom:16px">' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:6px">' +
          '<div class="skel-line" style="height:40px;width:40px;border-radius:4px"></div>' +
          '<div class="skel-line" style="height:10px;width:80%"></div>' +
          '<div class="skel-line" style="height:20px;width:50%"></div>' +
        '</div>' +
        '<div class="skel-line" style="width:100%;height:20px;align-self:center"></div>' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:6px">' +
          '<div class="skel-line" style="height:40px;width:40px;border-radius:4px"></div>' +
          '<div class="skel-line" style="height:10px;width:80%"></div>' +
          '<div class="skel-line" style="height:20px;width:50%"></div>' +
        '</div>' +
      '</div>' +
      '<div class="skel-line" style="height:7px;width:100%"></div>' +
      '<div class="skel-line" style="height:40px;width:100%;margin-top:10px"></div>' +
    '</div>'
  ).join('');
  D.dashboard.innerHTML = skelHtml;
}

/* ══════════════════════════════════════════════
   MOTORES DE PREDICCIÓN
══════════════════════════════════════════════ */

/**
 * Motor BSD: usa predicción directa de la API o cuotas BSD.
 * Retorna null si no hay datos suficientes.
 */
function motorBSD(ev) {
  const pred = ev.prediction || null;

  // Predicción directa de la API
  if (pred && typeof pred === 'object' &&
      (Number(pred.home_win) > 0 || Number(pred.away_win) > 0)) {
    let probA    = Math.round((Number(pred.home_win)  || 0) * 100);
    let probDraw = Math.round((Number(pred.draw)       || 0) * 100);
    let probB    = Math.round((Number(pred.away_win)   || 0) * 100);
    let predConf = Math.round((Number(pred.confidence) || 0) * 100);
    if (predConf === 0) predConf = 55;

    const total = probA + probDraw + probB;
    if (total > 0 && Math.abs(total - 100) > 2) {
      probA    = Math.round((probA    / total) * 100);
      probB    = Math.round((probB    / total) * 100);
      probDraw = 100 - probA - probB;
    }
    return { probA, probB, probDraw, predConf, source: 'api' };
  }

  // Cuotas BSD como fallback
  const oddsA    = Number(ev.odds_home) || 0;
  const oddsDraw = Number(ev.odds_draw) || 0;
  const oddsB    = Number(ev.odds_away) || 0;

  if (oddsA > 1 && oddsB > 1) {
    return cuotasAProbs(oddsA, oddsDraw, oddsB, 'bsd-odds');
  }

  return null;
}

/**
 * Convierte cuotas decimales a probabilidades implícitas
 * eliminando el margen del bookmaker (overround).
 */
function cuotasAProbs(oddsA, oddsDraw, oddsB, source) {
  const pA = 1 / oddsA;
  const pD = oddsDraw > 1 ? 1 / oddsDraw : 0;
  const pB = 1 / oddsB;
  const tot = pA + pD + pB;

  const probA    = Math.round((pA / tot) * 100);
  const probDraw = Math.round((pD / tot) * 100);
  const probB    = 100 - probA - probDraw;

  // Confianza basada en diferencia entre equipos
  const diff = Math.abs(pA - pB) / tot;
  const predConf = Math.min(88, Math.round(48 + diff * 160));

  return { probA, probB, probDraw, predConf, source: source || 'odds' };
}

/**
 * Motor Estadístico: combina múltiples factores.
 * Prioriza cuotas reales si están disponibles (The Odds API).
 */
function motorEstadistico(ev, homeName, awayName) {
  // ── Buscar cuotas reales de The Odds API ──
  const keyNorm = normalizeTeamName(homeName) + '|' + normalizeTeamName(awayName);
  const cuotasReales = S.oddsCache[keyNorm];

  // Si tenemos cuotas reales de casas de apuestas, usarlas como base fuerte
  if (cuotasReales && cuotasReales.oddsHome > 1 && cuotasReales.oddsAway > 1) {
    const base = cuotasAProbs(
      cuotasReales.oddsHome,
      cuotasReales.oddsDraw || 0,
      cuotasReales.oddsAway,
      'odds-api'
    );
    // Las cuotas de casas ya incorporan estadísticas del mercado → alta confianza
    base.predConf = Math.min(90, base.predConf + 10);
    base.source = 'odds-api';
    return base;
  }

  // ── Algoritmo estadístico cuando no hay cuotas externas ──
  const homeId = Number(ev.home_team_id) || 0;
  const awayId = Number(ev.away_team_id) || 0;
  const seed   = ((homeId * 31) + (awayId * 17) + Number(ev.id || 0)) % 100;
  const variacion = (seed % 21) - 10; // variación ±10

  let scoreA = 52 + variacion;
  let scoreB = 48 - variacion;
  let confianzaBase = 30;
  let hasRealData = false;

  // Factor 1: Head-to-head histórico
  const h2h = ev.head_to_head;
  if (h2h && typeof h2h === 'object' && Number(h2h.total_matches) > 0) {
    hasRealData = true;
    const hwRate  = Number(h2h.home_win_rate) || 0;
    const awRate  = Number(h2h.away_win_rate) || 0;
    const matches = Number(h2h.total_matches) || 0;
    scoreA = scoreA * 0.5 + hwRate * 100 * 0.5;
    scoreB = scoreB * 0.5 + awRate * 100 * 0.5;
    confianzaBase = matches >= 10 ? 60
                  : matches >= 5  ? 52
                  : matches >= 3  ? 44 : 36;
  }

  // Factor 2: Posición en tabla
  const posHome = Number(ev.home_position) || 0;
  const posAway = Number(ev.away_position) || 0;
  if (posHome > 0 && posAway > 0) {
    hasRealData = true;
    const posDiff = posAway - posHome; // positivo → local mejor ubicado
    scoreA += posDiff * 1.5;
    scoreB -= posDiff * 1.5;
    confianzaBase += 10;
  }

  // Factor 3: Forma reciente (W/D/L últimos 5 partidos)
  const formH = safeStr(ev.home_form).toUpperCase().slice(0, 5);
  const formA = safeStr(ev.away_form).toUpperCase().slice(0, 5);

  if (formH.length >= 3) {
    hasRealData = true;
    const pts = [...formH].reduce((acc, c) => acc + (c==='W'?3 : c==='D'?1 : 0), 0);
    scoreA += (pts - 7.5) * 1.0;
    confianzaBase += 6;
  }
  if (formA.length >= 3) {
    hasRealData = true;
    const pts = [...formA].reduce((acc, c) => acc + (c==='W'?3 : c==='D'?1 : 0), 0);
    scoreB += (pts - 7.5) * 1.0;
    confianzaBase += 6;
  }

  // Factor 4: Ventaja local (siempre suma ~3-5% al local)
  scoreA += 4;
  scoreB -= 2;

  // Factor 5: Derby local (reduce ventaja del local, más impredecible)
  if (ev.is_local_derby === true) {
    scoreA -= 2;
    confianzaBase -= 8;
  }

  // Factor 6: Distancia de viaje del visitante
  const dist = Number(ev.travel_distance_km) || 0;
  if      (dist > 5000) { scoreA += 7; scoreB -= 7; }
  else if (dist > 2000) { scoreA += 4; scoreB -= 4; }
  else if (dist > 800)  { scoreA += 2; scoreB -= 2; }

  // Factor 7: Cancha neutral (elimina ventaja local)
  if (ev.is_neutral_ground === true) { scoreA -= 4; scoreB += 4; }

  // Clamp scores
  scoreA = Math.max(20, Math.min(72, scoreA));
  scoreB = Math.max(20, Math.min(72, scoreB));

  const diff = Math.abs(scoreA - scoreB);
  const draw = Math.max(12, Math.min(34, 30 - diff * 0.6));
  const total = scoreA + scoreB + draw;

  const probA    = Math.round((scoreA / total) * 100);
  const probB    = Math.round((scoreB / total) * 100);
  const probDraw = 100 - probA - probB;

  // Confianza: tope máximo si no hay datos reales
  const maxConf = hasRealData ? 72 : 48;
  const predConf = Math.min(maxConf, Math.max(22, Math.round(confianzaBase)));

  return { probA, probB, probDraw, predConf, source: hasRealData ? 'stats' : 'algo' };
}

/**
 * Motor Híbrido: combina las 3 fuentes ponderadas.
 * - 40% BSD (predicción API)
 * - 35% Estadístico / cuotas reales
 * - 25% cuotas de The Odds API (si están disponibles)
 * Si alguna fuente falta, redistribuye el peso.
 */
function motorHibrido(ev, homeName, awayName) {
  const bsd   = motorBSD(ev);
  const stats = motorEstadistico(ev, homeName, awayName);

  // Buscar cuotas directas de The Odds API
  const keyNorm = normalizeTeamName(homeName) + '|' + normalizeTeamName(awayName);
  const cuotasReales = S.oddsCache[keyNorm];
  let odds = null;
  if (cuotasReales && cuotasReales.oddsHome > 1 && cuotasReales.oddsAway > 1) {
    odds = cuotasAProbs(cuotasReales.oddsHome, cuotasReales.oddsDraw, cuotasReales.oddsAway, 'odds-api');
  }

  // ── Ponderación dinámica ──
  let wBSD = 0, wStats = 0, wOdds = 0;

  if (bsd && odds) {
    wBSD = 0.40; wStats = 0.35; wOdds = 0.25;
  } else if (bsd && !odds) {
    wBSD = 0.60; wStats = 0.40; wOdds = 0;
  } else if (!bsd && odds) {
    wBSD = 0; wStats = 0.45; wOdds = 0.55;
  } else {
    // Solo estadístico
    return { ...stats, source: 'stats' };
  }

  const srcA = bsd || { probA: 50, probB: 35, probDraw: 15, predConf: 30 };
  const srcO = odds || { probA: 50, probB: 35, probDraw: 15, predConf: 30 };

  const probA    = Math.round(srcA.probA    * wBSD + stats.probA    * wStats + srcO.probA    * wOdds);
  const probB    = Math.round(srcA.probB    * wBSD + stats.probB    * wStats + srcO.probB    * wOdds);
  const probDraw = 100 - probA - probB;
  const predConf = Math.round(srcA.predConf * wBSD + stats.predConf * wStats + srcO.predConf * wOdds);

  // Indicar todas las fuentes que participaron
  const fuentes = [];
  if (bsd)  fuentes.push('bsd');
  if (odds) fuentes.push('cuotas');
  fuentes.push('stats');

  return { probA, probB, probDraw, predConf, source: 'hybrid', fuentes };
}

/**
 * Elige el motor según S.engine y normaliza el resultado.
 */
function calcProbabilidades(ev, homeName, awayName) {
  let result;

  if (S.engine === 'stats') {
    result = motorEstadistico(ev, homeName, awayName);
  } else if (S.engine === 'hybrid') {
    result = motorHibrido(ev, homeName, awayName);
  } else {
    // BSD con fallback a estadístico
    result = motorBSD(ev) || motorEstadistico(ev, homeName, awayName);
  }

  // Nunca dejar todo en cero
  if (!result || (result.probA === 0 && result.probB === 0)) {
    result = { probA: 50, probB: 35, probDraw: 15, predConf: 30, source: 'algo' };
  }

  // Normalizar suma = 100
  const total = result.probA + result.probB + result.probDraw;
  if (total > 0 && Math.abs(total - 100) > 2) {
    result.probA    = Math.round((result.probA    / total) * 100);
    result.probB    = Math.round((result.probB    / total) * 100);
    result.probDraw = 100 - result.probA - result.probB;
  }

  // Clamp confianza
  result.predConf = Math.max(15, Math.min(95, result.predConf || 30));

  return result;
}

/**
 * Indicadores de alerta por partido.
 */
function getAlerts(partido) {
  const alerts = [];
  const diff = Math.abs(partido.probA - partido.probB);

  if (partido.predConf < 35) {
    alerts.push({ type: 'unpredictable', msg: '⚠️ Partido impredecible' });
  }
  // Datos limitados: solo si no hay fuente de datos real
  if (partido.predConf < 42 && partido.source === 'algo') {
    alerts.push({ type: 'limited-data', msg: '📊 Datos limitados — estimación algorítmica' });
  }
  // Value bet: confianza alta + cuota alta
  const oddsA = Number(partido._oddsA) || 0;
  const oddsB = Number(partido._oddsB) || 0;
  const bestOdds = Math.max(oddsA, oddsB);
  if (partido.predConf >= 65 && bestOdds >= 2.5 && diff >= 15) {
    alerts.push({ type: 'value-bet', msg: '🔥 Oportunidad detectada' });
  }

  return alerts.slice(0, 1);
}

/* ══════════════════════════════════════════════
   MAPEAR EVENTO BSD → PARTIDO
══════════════════════════════════════════════ */
function mapEvento(ev) {
  if (!ev || typeof ev !== 'object') return null;
  if (!ev.home_team || !ev.away_team) return null;

  const homeRaw = typeof ev.home_team === 'object'
    ? safeStr(ev.home_team.name).trim()
    : safeStr(ev.home_team).trim();
  const awayRaw = typeof ev.away_team === 'object'
    ? safeStr(ev.away_team.name).trim()
    : safeStr(ev.away_team).trim();
  if (!homeRaw || !awayRaw) return null;
  const homeName = translateTeam(homeRaw);
  const awayName = translateTeam(awayRaw);

  // Usar nombres originales para lookup de cuotas (cache indexado por nombre API)
  const { probA, probB, probDraw, predConf, source, fuentes } = calcProbabilidades(ev, homeRaw, awayRaw);

  let predLabel = '';
  if      (probA > probB && probA > probDraw) predLabel = homeName + ' gana';
  else if (probB > probA && probB > probDraw) predLabel = awayName + ' gana';
  else                                         predLabel = 'Empate probable';

  let leagueName = 'Sin liga';
  const ligaId = ev.league_id || (ev.league && ev.league.id) || 0;
  if (ligaId && S.ligas[ligaId]) {
    leagueName = S.ligas[ligaId];
  } else if (ev.league) {
    if (typeof ev.league === 'object' && ev.league.name) {
      leagueName = safeStr(ev.league.name).trim() || 'Sin liga';
    } else if (typeof ev.league === 'string') {
      leagueName = ev.league.trim() || 'Sin liga';
    }
  } else if (ligaId) {
    leagueName = 'Liga ' + ligaId;
  }

  leagueName = translateLeague(leagueName);
  const leagueLower = leagueName.toLowerCase();
  const isWC = leagueLower.includes('world cup') ||
               leagueLower.includes('copa del mundo') ||
               leagueLower.includes('mundial')   ||
               leagueLower.includes('fifa');

  return {
    id:        ev.id || '',
    league:    leagueName,
    leagueId:  ligaId,
    teamA:     homeName,
    teamB:     awayName,
    probA, probB, probDraw,
    predLabel,
    predConf,
    source,
    fuentes:   fuentes || [],
    datetime:  safeStr(ev.event_date || ev.start_time || ev.date),
    bookmaker: (ev.league && typeof ev.league === 'object' && ev.league.country)
               ? safeStr(ev.league.country) : '',
    isWC,
    _oddsA:    Number(ev.odds_home) || 0,
    _oddsB:    Number(ev.odds_away) || 0,
  };
}

/* ══════════════════════════════════════════════
   FILTROS DE LIGA
══════════════════════════════════════════════ */
function construirFiltrosLiga() {
  const ligas = {};
  S.partidos.forEach(p => {
    const liga = safeStr(p.league) || 'Sin liga';
    ligas[liga] = (ligas[liga] || 0) + 1;
  });

  const sorted = Object.entries(ligas).sort((a, b) => b[1] - a[1]).slice(0, 14);

  let html = '<button class="filter-pill ' + (S.filteredLeague === 'all' ? 'active' : '') +
             '" data-league="all">Todos</button>';

  sorted.forEach(([name, count]) => {
    const active = S.filteredLeague === name ? 'active' : '';
    const short  = name.length > 18 ? name.substring(0, 16) + '…' : name;
    html += '<button class="filter-pill ' + active +
            '" data-league="' + name + '">' +
            short + ' <small>(' + count + ')</small></button>';
  });

  D.leagueFilters.innerHTML = html;
  D.leagueFilters.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', function() {
      D.leagueFilters.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      S.filteredLeague = this.getAttribute('data-league');
      renderPartidos();
    });
  });
}

/* ══════════════════════════════════════════════
   APLICAR FILTROS
══════════════════════════════════════════════ */
function aplicarFiltros(lista) {
  if (S.filteredLeague !== 'all') {
    lista = lista.filter(p => safeStr(p.league) === S.filteredLeague);
  }
  if (S.searchQuery) {
    const q = S.searchQuery.toLowerCase();
    lista = lista.filter(p =>
      safeStr(p.teamA).toLowerCase().includes(q) ||
      safeStr(p.teamB).toLowerCase().includes(q) ||
      safeStr(p.league).toLowerCase().includes(q)
    );
  }
  if (S.filterConf !== 'all') {
    lista = lista.filter(p => {
      if (S.filterConf === 'high') return p.predConf >= 70;
      if (S.filterConf === 'mid')  return p.predConf >= 50 && p.predConf < 70;
      if (S.filterConf === 'low')  return p.predConf < 50;
      return true;
    });
  }
  if (S.filterDate !== 'all') {
    const now      = new Date();
    const todayS   = now.toDateString();
    const tomorrowD = new Date(now); tomorrowD.setDate(now.getDate() + 1);
    const tomorrowS = tomorrowD.toDateString();
    const weekEnd  = new Date(now); weekEnd.setDate(now.getDate() + 7);
    lista = lista.filter(p => {
      const d = new Date(p.datetime);
      if (isNaN(d)) return false;
      if (S.filterDate === 'today')    return d.toDateString() === todayS;
      if (S.filterDate === 'tomorrow') return d.toDateString() === tomorrowS;
      if (S.filterDate === 'week')     return d <= weekEnd;
      return true;
    });
  }
  return lista;
}

/* ══════════════════════════════════════════════
   RENDER PARTIDOS
══════════════════════════════════════════════ */
function renderPartidos() {
  let lista = aplicarFiltros([...S.partidos]);

  if (S.sortMode === 'prob') {
    lista.sort((a, b) => b.predConf - a.predConf);
  } else if (S.sortMode === 'league') {
    lista.sort((a, b) => safeStr(a.league).localeCompare(safeStr(b.league)));
  } else {
    lista.sort((a, b) => new Date(a.datetime) - new Date(b.datetime));
  }

  if (lista.length === 0) {
    D.dashboard.innerHTML =
      '<div class="no-matches">' +
        '<div class="no-matches-icon">◎</div>' +
        '<p>No se encontraron partidos.<br>Intenta cambiar los filtros activos.</p>' +
        '<button class="btn-retry" onclick="resetFiltros()">✕ Limpiar filtros</button>' +
      '</div>';
    return;
  }

  D.dashboard.innerHTML = lista.map(buildCard).join('');
  activarObserver();
}

/* ══════════════════════════════════════════════
   CONSTRUIR HTML DE TARJETA
══════════════════════════════════════════════ */
function buildCard(p) {
  const confClass = p.predConf >= 75 ? 'high'
                  : p.predConf >= 60 ? 'mid'
                  : p.predConf >= 45 ? 'low'
                  : 'unsure';
  const confLabel = p.predConf >= 75 ? 'MUY PROBABLE (' + p.predConf + '%)'
                  : p.predConf >= 60 ? 'PROBABLE ('     + p.predConf + '%)'
                  : p.predConf >= 45 ? 'INCIERTO ('     + p.predConf + '%)'
                  : p.predConf >= 30 ? 'POCO PROBABLE (' + p.predConf + '%)'
                  : 'EVITAR ('        + p.predConf + '%)';

  const predIcon  = p.probA > p.probB ? '🏠' : p.probB > p.probA ? '✈️' : '🤝';
  const dtClass   = dateClass(p.datetime);
  const alerts    = getAlerts(p);

  // Etiqueta de fuente mejorada
  let sourceLabel, sourceClass;
  if (p.source === 'api')       { sourceLabel = 'BSD API';       sourceClass = 'bsd'; }
  else if (p.source === 'bsd-odds') { sourceLabel = 'BSD Odds';  sourceClass = 'bsd'; }
  else if (p.source === 'odds-api') { sourceLabel = 'Cuotas Reales'; sourceClass = 'hybrid'; }
  else if (p.source === 'hybrid')   { sourceLabel = 'Híbrido';   sourceClass = 'hybrid'; }
  else if (p.source === 'stats')    { sourceLabel = 'Estadístico'; sourceClass = 'stats'; }
  else if (p.source === 'h2h')      { sourceLabel = 'H2H Stats'; sourceClass = 'stats'; }
  else                              { sourceLabel = 'Estimado';   sourceClass = 'stats'; }

  const engineTag = '<span class="engine-tag ' + sourceClass + '">' + sourceLabel + '</span>';
  const alertsHtml = alerts.map(a => '<div class="alert-badge ' + a.type + '">' + a.msg + '</div>').join('');
  const cardExtra = alerts.some(a => a.type === 'unpredictable') ? ' unpredictable'
                  : alerts.some(a => a.type === 'value-bet')     ? ' value-bet'
                  : '';

  return '<article class="match-card' + cardExtra + '"' +
    ' data-prob-a="'    + p.probA    + '"' +
    ' data-prob-b="'    + p.probB    + '"' +
    ' data-conf="'      + p.predConf + '"' +
    ' data-conf-class="'+ confClass  + '">' +

    (p.isWC ? '<div class="wc-badge">🏆 FIFA WORLD CUP 2026</div>' : '') +
    alertsHtml +

    '<div class="card-meta">' +
      '<span class="card-league">' + p.league + '</span>' +
      '<span class="card-datetime ' + dtClass + '">' + formatDate(p.datetime) + '</span>' +
    '</div>' +

    '<div class="card-teams">' +
      '<div class="team-block">' +
        '<div class="team-flag">' + getFlag(p.teamA) + '</div>' +
        '<p class="team-name">'   + p.teamA + '</p>' +
        '<p class="team-pct pct-a">—</p>' +
      '</div>' +
      '<div class="vs-center">' +
        '<span class="vs-text">VS</span>' +
        (p.probDraw > 0 ? '<span class="draw-pct">Empate<br>' + p.probDraw + '%</span>' : '') +
      '</div>' +
      '<div class="team-block">' +
        '<div class="team-flag">' + getFlag(p.teamB) + '</div>' +
        '<p class="team-name">'   + p.teamB + '</p>' +
        '<p class="team-pct pct-b">—</p>' +
      '</div>' +
    '</div>' +

    '<div class="prob-track">' +
      '<div class="bar-a" style="width:0%"></div>' +
      '<div class="bar-b" style="width:0%"></div>' +
    '</div>' +
    '<div class="prob-labels">' +
      '<span>' + safeStr(p.teamA).split(' ')[0] + '</span>' +
      '<span>' + safeStr(p.teamB).split(' ')[0] + '</span>' +
    '</div>' +

    '<div class="prediction-row">' +
      '<span class="pred-icon">' + predIcon + '</span>' +
      '<span class="pred-text">Predicción: <strong>' + p.predLabel + '</strong></span>' +
      '<span class="pred-conf conf-' + confClass + '">' + p.predConf + '%</span>' +
    '</div>' +

    '<div class="conf-bar-wrap">' +
      '<p class="conf-label">Confianza: ' + confLabel + '</p>' +
      '<div class="conf-track">' +
        '<div class="conf-fill ' + confClass + '" style="width:0%"></div>' +
      '</div>' +
    '</div>' +

    '<div class="card-footer">' +
      '<span>' + (p.bookmaker || 'Internacional') + '</span>' +
      engineTag +
    '</div>' +

  '</article>';
}

/* ══════════════════════════════════════════════
   INTERSECTION OBSERVER + ANIMACIÓN DE BARRAS
   Fix doble rAF: garantiza reset a 0 antes de animar
══════════════════════════════════════════════ */
function animarCard(card) {
  const probA  = parseInt(card.getAttribute('data-prob-a'), 10) || 0;
  const probB  = parseInt(card.getAttribute('data-prob-b'), 10) || 0;
  const conf   = parseInt(card.getAttribute('data-conf'),   10) || 0;

  const barA  = card.querySelector('.bar-a');
  const barB  = card.querySelector('.bar-b');
  const pctA  = card.querySelector('.pct-a');
  const pctB  = card.querySelector('.pct-b');
  const confF = card.querySelector('.conf-fill');

  // 1) Reset sin transición
  [barA, barB, confF].forEach(el => {
    if (!el) return;
    el.style.transition = 'none';
    el.style.width = '0%';
  });

  card.classList.add('visible');

  // 2) Doble rAF para que el browser vea el reset antes de animar
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (barA)  { barA.style.transition  = ''; barA.style.width  = probA + '%'; }
      if (barB)  { barB.style.transition  = ''; barB.style.width  = probB + '%'; }
      if (confF) { confF.style.transition = ''; confF.style.width = conf  + '%'; }

      setTimeout(() => {
        if (pctA) pctA.textContent = probA + '%';
        if (pctB) pctB.textContent = probB + '%';
      }, 600);
    });
  });
}

function activarObserver() {
  const cards = D.dashboard.querySelectorAll('.match-card');
  const obs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      animarCard(entry.target);
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.05, rootMargin: '0px 0px 50px 0px' });
  cards.forEach(c => obs.observe(c));
}

/* ══════════════════════════════════════════════
   TOP 5 PARTIDOS ROTATIVO
══════════════════════════════════════════════ */
function renderTop5() {
  if (!D.topCarousel) return;
  const top = [...S.partidos].sort((a, b) => b.predConf - a.predConf);
  if (top.length === 0) {
    D.topCarousel.innerHTML = '<div style="color:var(--text3);font-family:var(--font-mono);font-size:11px;padding:20px">Sin datos disponibles</div>';
    return;
  }
  S.topGroups = [];
  for (let i = 0; i < top.length; i += 5) S.topGroups.push(top.slice(i, i + 5));
  if (S.topGroupIndex >= S.topGroups.length) S.topGroupIndex = 0;
  renderTopGroup(S.topGroupIndex);
  renderTopDots();
  iniciarTopRotacion();
}

function renderTopGroup(idx) {
  if (!S.topGroups[idx]) return;
  const grupo = S.topGroups[idx];
  D.topCarousel.innerHTML = grupo.map((p, i) => {
    const confClass = p.predConf >= 75 ? 'high' : p.predConf >= 60 ? 'mid' : 'low';
    return '<div class="top-card" style="transition-delay:' + (i * 60) + 'ms">' +
      '<span class="top-hot-badge">🔥 #' + (idx * 5 + i + 1) + '</span>' +
      '<div class="top-card-league">' + p.league + '</div>' +
      '<div class="top-card-teams">' +
        '<span>' + p.teamA + '</span> <span class="top-card-vs">vs</span> <span>' + p.teamB + '</span>' +
      '</div>' +
      '<div class="top-card-bar">' +
        '<div class="top-card-fill ' + confClass + '" style="width:0%" data-conf="' + p.predConf + '"></div>' +
      '</div>' +
      '<div class="top-card-conf">' +
        '<span>' + p.predLabel + '</span>' +
        '<span class="top-card-conf-num ' + confClass + '">' + p.predConf + '%</span>' +
      '</div>' +
    '</div>';
  }).join('');

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      D.topCarousel.querySelectorAll('.top-card').forEach((card, i) => {
        setTimeout(() => {
          card.classList.add('visible');
          const fill = card.querySelector('.top-card-fill');
          if (fill) {
            fill.style.transition = 'none';
            fill.style.width = '0%';
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                fill.style.transition = 'width 1s cubic-bezier(0.22,1,0.36,1)';
                fill.style.width = (fill.getAttribute('data-conf') || 0) + '%';
              });
            });
          }
        }, i * 70);
      });
    });
  });
}

function renderTopDots() {
  if (!D.topDots) return;
  D.topDots.innerHTML = S.topGroups.map((_, i) =>
    '<div class="top-dot' + (i === S.topGroupIndex ? ' active' : '') +
    '" data-index="' + i + '" title="Grupo ' + (i+1) + '"></div>'
  ).join('');
  D.topDots.querySelectorAll('.top-dot').forEach(dot => {
    dot.addEventListener('click', function() {
      S.topGroupIndex = parseInt(this.getAttribute('data-index'), 10);
      renderTopGroup(S.topGroupIndex);
      renderTopDots();
      reiniciarTopCountdown();
    });
  });
}

function iniciarTopRotacion() {
  clearInterval(S.topRotateTimer);
  clearInterval(S.topCountdownTimer);
  if (S.topGroups.length <= 1) return;
  reiniciarTopCountdown();
  S.topRotateTimer = setInterval(() => {
    S.topGroupIndex = (S.topGroupIndex + 1) % S.topGroups.length;
    renderTopGroup(S.topGroupIndex);
    renderTopDots();
    reiniciarTopCountdown();
  }, CFG.TOP_ROTATE_MS);
}

function reiniciarTopCountdown() {
  clearInterval(S.topCountdownTimer);
  S.topCountdown = CFG.TOP_ROTATE_MS / 1000;
  S.topCountdownTimer = setInterval(() => {
    S.topCountdown--;
    const m = Math.floor(S.topCountdown / 60);
    const s = S.topCountdown % 60;
    if (D.topTimer) D.topTimer.textContent = m + ':' + String(s).padStart(2, '0');
    if (S.topCountdown <= 0) clearInterval(S.topCountdownTimer);
  }, 1000);
}

/* ══════════════════════════════════════════════
   RESET FILTROS
══════════════════════════════════════════════ */
function resetFiltros() {
  S.filteredLeague = 'all';
  S.filterConf     = 'all';
  S.filterDate     = 'all';
  S.searchQuery    = '';
  D.searchInput.value = '';
  D.filterConf.value  = 'all';
  D.filterDate.value  = 'all';
  D.leagueFilters.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
  const allBtn = D.leagueFilters.querySelector('[data-league="all"]');
  if (allBtn) allBtn.classList.add('active');
  renderPartidos();
}

/* ══════════════════════════════════════════════
   STATUS / COUNTDOWN
══════════════════════════════════════════════ */
function setStatus(type, label) {
  D.liveLabel.textContent = label;
  D.liveRing.className    = 'live-ring ' + type;
}

function iniciarCountdown() {
  clearInterval(S.countdownTimer);
  S.countdown = CFG.REFRESH_MS / 1000;
  S.countdownTimer = setInterval(() => {
    S.countdown--;
    const m = Math.floor(S.countdown / 60);
    const s = S.countdown % 60;
    D.nextRefresh.textContent = 'Sync: ' + m + ':' + String(s).padStart(2, '0');
    if (S.countdown <= 0) { clearInterval(S.countdownTimer); D.nextRefresh.textContent = ''; }
  }, 1000);
}

function iniciarAutoRefresh() {
  clearInterval(S.refreshTimer);
  S.refreshTimer = setInterval(fetchPartidos, CFG.REFRESH_MS);
}

/* ══════════════════════════════════════════════
   SIDEBAR
══════════════════════════════════════════════ */
function abrirSidebar() {
  D.sidebar.classList.add('open');
  D.sidebarOverlay.classList.add('open');
  D.menuBtn.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function cerrarSidebar() {
  D.sidebar.classList.remove('open');
  D.sidebarOverlay.classList.remove('open');
  D.menuBtn.classList.remove('open');
  document.body.style.overflow = '';
}

D.menuBtn.addEventListener('click', () => {
  D.sidebar.classList.contains('open') ? cerrarSidebar() : abrirSidebar();
});
D.sidebarOverlay.addEventListener('click', cerrarSidebar);
D.sidebarClose.addEventListener('click', cerrarSidebar);

document.querySelectorAll('.sidebar-link[data-section]').forEach(link => {
  link.addEventListener('click', function(e) {
    e.preventDefault();
    document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
    this.classList.add('active');
    cerrarSidebar();
    const href = this.getAttribute('href');
    if (href && href !== '#') {
      const target = document.querySelector(href);
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    }
  });
});

/* ══════════════════════════════════════════════
   TEMA OSCURO / CLARO
══════════════════════════════════════════════ */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem('dmk_theme', theme); } catch(e) {}
}
D.themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  applyTheme(current === 'dark' ? 'light' : 'dark');
});
try {
  const savedTheme = localStorage.getItem('dmk_theme');
  if (savedTheme) applyTheme(savedTheme);
} catch(e) {}

/* ══════════════════════════════════════════════
   MOTOR DE PREDICCIÓN (botones del sidebar)
══════════════════════════════════════════════ */
D.engineBtns.forEach(btn => {
  btn.addEventListener('click', function() {
    D.engineBtns.forEach(b => b.classList.remove('active'));
    this.classList.add('active');
    S.engine = this.getAttribute('data-engine');
    fetchPartidos().then(iniciarAutoRefresh);
    cerrarSidebar();
    toast('Motor cambiado a: ' + this.textContent, 'info', 3000);
  });
});

/* ══════════════════════════════════════════════
   LISTENERS PRINCIPALES
══════════════════════════════════════════════ */
D.btnRefresh.addEventListener('click', () => {
  clearInterval(S.refreshTimer);
  fetchPartidos().then(iniciarAutoRefresh);
});
D.searchInput.addEventListener('input', function() {
  S.searchQuery = this.value.trim();
  renderPartidos();
});
D.sortSelect.addEventListener('change', function() {
  S.sortMode = this.value;
  renderPartidos();
});
D.filterConf.addEventListener('change', function() {
  S.filterConf = this.value;
  renderPartidos();
});
D.filterDate.addEventListener('change', function() {
  S.filterDate = this.value;
  renderPartidos();
});

/* ══════════════════════════════════════════════
   AUDIO
══════════════════════════════════════════════ */
let alerta;
try { alerta = new Audio('alerta.mp3'); alerta.volume = 0.4; } catch(e) {}

/* ══════════════════════════════════════════════
   NOTIFICACIONES — sonido + notif del navegador
   Se disparan cuando aparece un partido con
   confianza >= 70% que no habíamos visto antes
══════════════════════════════════════════════ */
const NOTIF_CONF_MIN = 70;
const S_notifVistas  = new Set();

function pedirPermisoNotif() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') {
    Notification.requestPermission();
  }
}
document.addEventListener('click', pedirPermisoNotif, { once: true });

function dispararNotificacion(partido) {
  try { if (alerta) { alerta.currentTime = 0; alerta.play(); } } catch(e) {}
  toast(
    '🔥 ' + partido.teamA + ' vs ' + partido.teamB +
    ' — Confianza: ' + partido.predConf + '%',
    'success', 6000
  );
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const n = new Notification('⚽ digital.mk — Predicción sólida', {
      body: partido.teamA + ' vs ' + partido.teamB + '\n' +
            partido.predLabel + ' · ' + partido.predConf + '% confianza',
      icon: 'favicon.ico',
      tag:  'partido-' + partido.id,
    });
    n.onclick = () => { window.focus(); n.close(); };
    setTimeout(() => n.close(), 8000);
  } catch(e) {}
}

function chequearNuevosPartidos(partidos) {
  partidos.forEach(p => {
    if (p.predConf >= NOTIF_CONF_MIN && !S_notifVistas.has(p.id)) {
      S_notifVistas.add(p.id);
      dispararNotificacion(p);
    }
  });
}

/* ══════════════════════════════════════════════
   SERVICE WORKER
══════════════════════════════════════════════ */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

/* ══════════════════════════════════════════════
   INIT
══════════════════════════════════════════════ */
(async function init() {
  // Cargar keys desde el servidor
  try {
    const res = await fetch('/config.json');
    if (res.ok) {
      const cfg = await res.json();
      if (cfg.ODDS_KEY) CFG.ODDS_KEY = cfg.ODDS_KEY;
    }
  } catch(e) { console.warn('[dmk] No se pudo cargar /config.json'); }

  const cached = loadCache();
  if (cached && cached.partidos.length > 0) {
    S.partidos = cached.partidos;
    const mins = Math.round((Date.now() - cached.ts) / 60000);
    construirFiltrosLiga();
    renderPartidos();
    renderTop5();
    setStatus('active', 'CACHÉ — actualizando...');
    setConnStatus('cache', 'Caché (' + mins + 'min)');
    D.matchCount.textContent = S.partidos.length + ' partidos';
  }
  fetchPartidos().then(iniciarAutoRefresh);
})();
