/**
 * utils.js — AI Trend Explorer
 * Funzioni pure estratte da index.html per consentire unit testing.
 *
 * @project  AI Trend Explorer
 * @version  1.0.0
 * @author   Timothy
 * @date     2026-05-29
 */

'use strict';

// ─────────────────────────────────────────── TRENDING SCORE

/**
 * Calcola il Trending Score (0–100) di un repository.
 * Formula: log10(starsPerDay+1)*38 * (1+recencyBonus) + forksBonus*8
 * Se viene fornita una history reale, usa recentStarGrowth per starsPerDay.
 *
 * @param {object} repo - Oggetto repository GitHub (campi: stargazers_count, forks_count, created_at, updated_at)
 * @param {number} [now=Date.now()] - Timestamp corrente in ms (iniettabile per test deterministici)
 * @param {{date:string,stars:number}[]|null} [history=null] - Star history opzionale
 * @returns {number} Score intero tra 0 e 100
 */
function calcTrendingScore(repo, now = Date.now(), history = null) {
  const ageMs      = Math.max(86_400_000, now - new Date(repo.created_at).getTime());
  const updatedMs  = now - new Date(repo.updated_at).getTime();

  const ageInDays       = ageMs / 86_400_000;
  const daysSinceUpdate = updatedMs / 86_400_000;

  const starsPerDay  = (history && history.length >= 2)
    ? recentStarGrowth(history, 30, now) / 30
    : repo.stargazers_count / ageInDays;
  const recencyBonus = Math.max(0, 1 - daysSinceUpdate / 60);
  const forksBonus   = Math.log10((repo.forks_count || 0) + 1) * 0.15;
  const raw          = (Math.log10(starsPerDay + 1) * 38) * (1 + recencyBonus) + forksBonus * 8;

  return Math.min(100, Math.max(0, Math.round(raw)));
}

// ─────────────────────────────────────────── BADGE

/**
 * Calcola il badge di un repository (All-Time Top / Hot Today / Rising) o null.
 *
 * @param {object} repo - Oggetto repository GitHub
 * @param {number} [now=Date.now()] - Timestamp corrente in ms
 * @returns {{ text: string, cls: string } | null}
 */
function calcBadge(repo, now = Date.now()) {
  const hoursAgo = (now - new Date(repo.updated_at).getTime()) / 3_600_000;
  const daysOld  = (now - new Date(repo.created_at).getTime()) / 86_400_000;
  const stars    = repo.stargazers_count;

  if (stars >= 10_000)
    return { text: '🏆 All-Time Top', cls: 'bg-yellow-950 text-yellow-300 border border-yellow-700/60' };
  if (hoursAgo <= 48 && stars >= 500)
    return { text: '🔥 Hot Today',    cls: 'bg-red-950 text-red-300 border border-red-700/60' };
  if (daysOld <= 60 && stars >= 100)
    return { text: '⚡ Rising',        cls: 'bg-blue-950 text-blue-300 border border-blue-700/60' };
  return null;
}

// ─────────────────────────────────────────── SPARKLINE

/**
 * Genera una serie deterministica di 8 punti per il mini-grafico sparkline.
 * Usa repo.id come seed, garantisce lo stesso output ad ogni render.
 *
 * @param {object} repo - Oggetto repository GitHub
 * @param {number} [now=Date.now()] - Timestamp corrente in ms
 * @returns {number[]} Array di 8 numeri >= 0
 */
function genSparklineData(repo, now = Date.now()) {
  const id     = repo.id;
  const stars  = repo.stargazers_count;
  const ageMs  = Math.max(86_400_000, now - new Date(repo.created_at).getTime());
  const avgDay = stars / (ageMs / 86_400_000);
  const pts    = [];

  for (let i = 0; i < 8; i++) {
    const noise = (Math.sin(id * 0.00137 + i * 1.618) + 1) / 2;
    pts.push(Math.max(0, Math.round(avgDay * (0.35 + noise * 1.3))));
  }
  return pts;
}

/**
 * Genera il markup SVG per uno sparkline.
 *
 * @param {number[]} data - Array di punti numerici
 * @param {string}   color - Colore CSS (hex o nome)
 * @returns {string} SVG inline string (vuoto se dati insufficienti)
 */
function sparklineSVG(data, color) {
  if (!data || data.length < 2) return '';
  const W = 72, H = 28, P = 2;
  const max   = Math.max(...data, 1);
  const min   = Math.min(...data);
  const range = max - min || 1;

  const pts = data.map((v, i) => {
    const x = P + (i / (data.length - 1)) * (W - P * 2);
    const y = H - P - ((v - min) / range) * (H - P * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const lastPt       = pts[pts.length - 1];
  const [lx, ly]    = lastPt.split(',').map(Number);
  const area         = `${P},${H - P} ${pts.join(' ')} ${W - P},${H - P}`;

  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">` +
    `<polygon points="${area}" fill="${color}" opacity="0.12"/>` +
    `<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2.2" fill="${color}"/>` +
    `</svg>`;
}

// ─────────────────────────────────────────── FORMATTERS

/**
 * Formatta un numero in formato compatto (es. 1.2k, 3.4M).
 * @param {number} n
 * @returns {string}
 */
function fmtNum(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(1) + 'k';
  return String(n);
}

/**
 * Restituisce una stringa "X fa" relativa a una data ISO.
 * @param {string} dateStr - Data ISO 8601
 * @param {number} [now=Date.now()]
 * @returns {string}
 */
function timeAgo(dateStr, now = Date.now()) {
  const sec = Math.floor((now - new Date(dateStr)) / 1000);
  if (sec < 60)        return 'poco fa';
  if (sec < 3600)      return `${Math.floor(sec / 60)}min fa`;
  if (sec < 86400)     return `${Math.floor(sec / 3600)}h fa`;
  if (sec < 2_592_000) return `${Math.floor(sec / 86400)}g fa`;
  return new Date(dateStr).toLocaleDateString('it-IT', { month: 'short', year: '2-digit' });
}

/**
 * Restituisce una stringa "X fa" relativa a un timestamp in ms.
 * @param {number} ms - Timestamp Unix in millisecondi
 * @param {number} [now=Date.now()]
 * @returns {string}
 */
function timeAgoMs(ms, now = Date.now()) {
  const sec = Math.floor((now - ms) / 1000);
  if (sec < 60)    return 'poco fa';
  if (sec < 3600)  return `${Math.floor(sec / 60)} min fa`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} ore fa`;
  return `${Math.floor(sec / 86400)} giorni fa`;
}

// ─────────────────────────────────────────── FILTERS

/**
 * Filtra e ordina un array di repository in base ai criteri forniti.
 *
 * @param {object[]} repos - Array di repository arricchiti
 * @param {object}   opts
 * @param {string}   opts.category   - ID categoria attiva ('all' = nessun filtro)
 * @param {string}   opts.search     - Testo di ricerca (nome + descrizione)
 * @param {string}   opts.language   - Linguaggio da filtrare ('' = tutti)
 * @param {number}   opts.minStars   - Minimo di stelle
 * @param {string}   opts.sortBy     - Campo di ordinamento: 'trending'|'stars'|'forks'|'updated'|'newest'
 * @param {string}   opts.period     - Periodo: 'all'|'week'|'month'|'year'
 * @param {number}   [now=Date.now()]
 * @returns {object[]}
 */
function applyFilters(repos, opts, now = Date.now()) {
  const { category = 'all', search = '', language = '', minStars = 0, sortBy = 'trending', period = 'all' } = opts;
  const periodMs = { all: Infinity, week: 7 * 86_400_000, month: 30 * 86_400_000, year: 365 * 86_400_000 };
  const maxAge   = periodMs[period] ?? Infinity;
  const q        = search.toLowerCase();

  let filtered = repos.filter(r => {
    if (category !== 'all' && r.category !== category) return false;
    if (language && r.language !== language) return false;
    if (r.stargazers_count < minStars) return false;
    if (maxAge !== Infinity && now - new Date(r.updated_at).getTime() > maxAge) return false;
    if (q) {
      const hay = `${r.full_name} ${r.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  switch (sortBy) {
    case 'stars':   filtered.sort((a, b) => b.stargazers_count - a.stargazers_count); break;
    case 'forks':   filtered.sort((a, b) => b.forks_count - a.forks_count);           break;
    case 'updated': filtered.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)); break;
    case 'newest':  filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); break;
    default:        filtered.sort((a, b) => b.trendingScore - a.trendingScore);
  }

  return filtered;
}

// ─────────────────────────────────────────── STAR HISTORY (pure helpers)

/**
 * Calcola i numeri di pagina da campionare sull'endpoint stargazers.
 * GitHub limita la paginazione stargazers alle prime 400 pagine (40.000 stelle).
 *
 * @param {number} totalPages - ceil(stars / 100)
 * @param {number} [sampleCount=8] - numero di campioni desiderati
 * @returns {number[]} pagine uniche, ordinate, equispaziate in [1, min(totalPages,400)]
 */
function samplePages(totalPages, sampleCount = 8) {
  const MAX = 400; // limite GitHub stargazers pagination
  const cap = Math.min(Math.max(0, totalPages), MAX);
  if (cap <= 0) return [];
  if (cap <= sampleCount) return Array.from({ length: cap }, (_, i) => i + 1);
  if (sampleCount <= 1) return [1];

  const pages = new Set();
  for (let i = 0; i < sampleCount; i++) {
    pages.add(Math.round(1 + (i * (cap - 1)) / (sampleCount - 1)));
  }
  return [...pages].sort((a, b) => a - b);
}

/**
 * Interpola il numero di stelle cumulative a un dato timestamp.
 * @param {{date:string,stars:number}[]} history - ordinata per data crescente
 * @param {number} t - timestamp ms
 * @returns {number}
 */
function interpolateStars(history, t) {
  const first = history[0];
  const last  = history[history.length - 1];
  if (t <= new Date(first.date).getTime()) return first.stars;
  if (t >= new Date(last.date).getTime())  return last.stars;
  for (let i = 1; i < history.length; i++) {
    const ta = new Date(history[i - 1].date).getTime();
    const tb = new Date(history[i].date).getTime();
    if (t >= ta && t <= tb) {
      const frac = (tb - ta) ? (t - ta) / (tb - ta) : 0;
      return history[i - 1].stars + (history[i].stars - history[i - 1].stars) * frac;
    }
  }
  return last.stars;
}

/**
 * Converte una star history reale in un array di `points` valori cumulativi
 * ricampionati uniformemente sull'asse temporale (curva di crescita per sparkline).
 *
 * @param {{date:string,stars:number}[]} history - ordinata per data crescente
 * @param {number} [points=8]
 * @returns {number[]} `points` valori >= 0 (vuoto se < 2 punti)
 */
function starHistoryToSparkline(history, points = 8) {
  if (!history || history.length < 2) return [];
  if (points < 2) return [Math.max(0, Math.round(history[history.length - 1].stars))];
  const t0   = new Date(history[0].date).getTime();
  const t1   = new Date(history[history.length - 1].date).getTime();
  const span = (t1 - t0) || 1;
  const out  = [];
  for (let i = 0; i < points; i++) {
    const t = t0 + (span * i) / (points - 1);
    out.push(Math.max(0, Math.round(interpolateStars(history, t))));
  }
  return out;
}

/**
 * Stima le stelle guadagnate negli ultimi `days` giorni interpolando la history.
 *
 * @param {{date:string,stars:number}[]} history
 * @param {number} [days=30]
 * @param {number} [now=Date.now()]
 * @returns {number} >= 0
 */
function recentStarGrowth(history, days = 30, now = Date.now()) {
  if (!history || history.length < 2) return 0;
  const starsNow  = interpolateStars(history, now);
  const starsThen = interpolateStars(history, now - days * 86_400_000);
  return Math.max(0, starsNow - starsThen);
}

// ─────────────────────────────────────────── EXPORTS

export {
  calcTrendingScore,
  calcBadge,
  genSparklineData,
  sparklineSVG,
  fmtNum,
  timeAgo,
  timeAgoMs,
  applyFilters,
  samplePages,
  starHistoryToSparkline,
  recentStarGrowth,
};
