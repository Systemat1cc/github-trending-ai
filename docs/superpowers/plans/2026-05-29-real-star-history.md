# Real Star History — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sostituire le sparkline stimate di AI Trend Explorer con la cronologia stelle reale recuperata da GitHub (REST stargazers sampling), per tutta la griglia al refresh, con token obbligatorio e fallback graceful a stimato.

**Architecture:** Funzioni pure (campionamento pagine, interpolazione, transform sparkline, crescita recente) vivono in `utils.js` e sono testate con Vitest. La rete (`fetchStarHistory`) e l'integrazione UI restano in `index.html`. **Vincolo chiave:** `index.html` gira da `file://` e NON importa `utils.js` (ES module bloccati su file://); ha copie inline delle funzioni pure. Quindi ogni funzione pura nuova/modificata va replicata in **entrambi** i file, mantenendole in sync.

**Tech Stack:** Vanilla JS (ES2022), Vitest 4, GitHub REST API v3 (endpoint `/repos/{owner}/{repo}/stargazers` con header `Accept: application/vnd.github.star+json`), localStorage.

**Spec di riferimento:** `docs/superpowers/specs/2026-05-29-real-star-history-design.md`

---

## File Structure

| File | Responsabilità | Modifica |
|------|----------------|----------|
| `utils.js` | Funzioni pure testabili (fonte di verità per i test) | + `samplePages`, `interpolateStars`, `starHistoryToSparkline`, `recentStarGrowth`; mod. `calcTrendingScore` (param `history` opzionale) |
| `utils.test.js` | Suite Vitest | + test per le nuove funzioni e per `calcTrendingScore` con history |
| `index.html` | App runtime (copie inline delle pure + rete + UI) | mirror funzioni pure, + `fetchStarHistory`, cache, `enrichStarHistory`, integrazione `startFetch`, toggle UI, indicatore card |
| `config.js` | Config opzionale | + `realStarHistory`, `starHistorySamplePoints`, `starHistoryCacheDays` |
| `ARCHITECTURE.md` | Doc tecnica | aggiorna sezione Sparkline, aggiunge Star History reale + limite 40k |
| `README.md` | Guida utente | documenta modalità reale/stimata, requisito token, toggle |

**Convenzione commit:** ogni commit termina con `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`.

---

### Task 1: `samplePages` (funzione pura)

**Files:**
- Modify: `utils.js` (aggiungere funzione + export)
- Test: `utils.test.js`

- [ ] **Step 1: Write the failing test**

In `utils.test.js`, aggiungi l'import della nuova funzione nel blocco `import { … } from './utils.js'` (aggiungi `samplePages,`) e in fondo al file:

```js
// ─────────────────────────────────────────── samplePages
describe('samplePages', () => {
  it('ritorna tutte le pagine se totalPages <= sampleCount', () => {
    expect(samplePages(5, 8)).toEqual([1, 2, 3, 4, 5]);
    expect(samplePages(8, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('campiona sampleCount pagine equispaziate per totalPages grande', () => {
    const pages = samplePages(100, 8);
    expect(pages.length).toBeLessThanOrEqual(8);
    expect(pages[0]).toBe(1);
    expect(pages[pages.length - 1]).toBe(100);
    // strettamente crescente e unica
    for (let i = 1; i < pages.length; i++) expect(pages[i]).toBeGreaterThan(pages[i - 1]);
  });

  it('clampa le pagine al massimo di 400 (limite GitHub 40k stelle)', () => {
    const pages = samplePages(1000, 8);
    expect(Math.max(...pages)).toBe(400);
    expect(pages[0]).toBe(1);
    pages.forEach(p => expect(p).toBeLessThanOrEqual(400));
  });

  it('per totalPages enorme l\'ultima pagina è 400', () => {
    expect(samplePages(5000, 8).at(-1)).toBe(400);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- utils.test.js -t samplePages`
Expected: FAIL — `samplePages is not defined` (o import error).

- [ ] **Step 3: Write minimal implementation**

In `utils.js`, prima della sezione `// ──── EXPORTS`, aggiungi:

```js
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

  const pages = new Set();
  for (let i = 0; i < sampleCount; i++) {
    pages.add(Math.round(1 + (i * (cap - 1)) / (sampleCount - 1)));
  }
  return [...pages].sort((a, b) => a - b);
}
```

E aggiungi `samplePages,` all'`export { … }` finale.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- utils.test.js -t samplePages`
Expected: PASS (4 test).

- [ ] **Step 5: Commit**

```bash
git add utils.js utils.test.js
git commit -m "feat: samplePages — campionamento pagine stargazers con cap 400

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: `interpolateStars` + `starHistoryToSparkline` (funzioni pure)

**Files:**
- Modify: `utils.js`
- Test: `utils.test.js`

- [ ] **Step 1: Write the failing test**

Aggiungi `starHistoryToSparkline,` all'import in `utils.test.js`, poi in fondo:

```js
// ─────────────────────────────────────────── starHistoryToSparkline
describe('starHistoryToSparkline', () => {
  it('ritorna [] con meno di 2 punti', () => {
    expect(starHistoryToSparkline([], 8)).toEqual([]);
    expect(starHistoryToSparkline([{ date: '2025-01-01T00:00:00Z', stars: 10 }], 8)).toEqual([]);
    expect(starHistoryToSparkline(null, 8)).toEqual([]);
  });

  it('ritorna esattamente `points` valori', () => {
    const hist = [
      { date: '2025-01-01T00:00:00Z', stars: 0 },
      { date: '2025-01-11T00:00:00Z', stars: 100 },
    ];
    expect(starHistoryToSparkline(hist, 8)).toHaveLength(8);
  });

  it('interpola linearmente: primo=0, ultimo=100, crescente', () => {
    const hist = [
      { date: '2025-01-01T00:00:00Z', stars: 0 },
      { date: '2025-01-11T00:00:00Z', stars: 100 },
    ];
    const out = starHistoryToSparkline(hist, 8);
    expect(out[0]).toBe(0);
    expect(out.at(-1)).toBe(100);
    for (let i = 1; i < out.length; i++) expect(out[i]).toBeGreaterThanOrEqual(out[i - 1]);
  });

  it('tutti i valori sono >= 0', () => {
    const hist = [
      { date: '2024-06-01T00:00:00Z', stars: 50 },
      { date: '2025-06-01T00:00:00Z', stars: 5000 },
    ];
    starHistoryToSparkline(hist, 8).forEach(v => expect(v).toBeGreaterThanOrEqual(0));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- utils.test.js -t starHistoryToSparkline`
Expected: FAIL — `starHistoryToSparkline is not defined`.

- [ ] **Step 3: Write minimal implementation**

In `utils.js`, sotto `samplePages`, aggiungi:

```js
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
```

Aggiungi `starHistoryToSparkline,` all'`export { … }`. (`interpolateStars` resta interna, non esportata.)

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- utils.test.js -t starHistoryToSparkline`
Expected: PASS (4 test).

- [ ] **Step 5: Commit**

```bash
git add utils.js utils.test.js
git commit -m "feat: starHistoryToSparkline + interpolateStars

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: `recentStarGrowth` (funzione pura)

**Files:**
- Modify: `utils.js`
- Test: `utils.test.js`

- [ ] **Step 1: Write the failing test**

Aggiungi `recentStarGrowth,` all'import in `utils.test.js`, poi:

```js
// ─────────────────────────────────────────── recentStarGrowth
describe('recentStarGrowth', () => {
  const NOW2 = new Date('2026-06-01T00:00:00Z').getTime();

  it('ritorna 0 con meno di 2 punti', () => {
    expect(recentStarGrowth([], 30, NOW2)).toBe(0);
    expect(recentStarGrowth([{ date: '2026-05-01T00:00:00Z', stars: 10 }], 30, NOW2)).toBe(0);
  });

  it('calcola la crescita lineare negli ultimi 30 giorni', () => {
    // da 60g fa (0 stelle) a now (600 stelle), lineare → ultimi 30g = 300
    const hist = [
      { date: new Date(NOW2 - 60 * 86_400_000).toISOString(), stars: 0 },
      { date: new Date(NOW2).toISOString(),                   stars: 600 },
    ];
    expect(recentStarGrowth(hist, 30, NOW2)).toBeCloseTo(300, 0);
  });

  it('non ritorna mai valori negativi', () => {
    const hist = [
      { date: new Date(NOW2 - 10 * 86_400_000).toISOString(), stars: 100 },
      { date: new Date(NOW2).toISOString(),                   stars: 100 },
    ];
    expect(recentStarGrowth(hist, 30, NOW2)).toBeGreaterThanOrEqual(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- utils.test.js -t recentStarGrowth`
Expected: FAIL — `recentStarGrowth is not defined`.

- [ ] **Step 3: Write minimal implementation**

In `utils.js`, sotto `starHistoryToSparkline`, aggiungi:

```js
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
```

Aggiungi `recentStarGrowth,` all'`export { … }`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- utils.test.js -t recentStarGrowth`
Expected: PASS (3 test).

- [ ] **Step 5: Commit**

```bash
git add utils.js utils.test.js
git commit -m "feat: recentStarGrowth — crescita stelle ultimi N giorni

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: estendere `calcTrendingScore` con history opzionale

**Files:**
- Modify: `utils.js` (funzione `calcTrendingScore`)
- Test: `utils.test.js`

- [ ] **Step 1: Write the failing test**

In `utils.test.js`, dentro il `describe('calcTrendingScore', …)` esistente, aggiungi:

```js
  it('senza history usa la formula attuale (retro-compatibile)', () => {
    const repo = makeRepo();
    expect(calcTrendingScore(repo, NOW)).toBe(calcTrendingScore(repo, NOW, null));
  });

  it('con history premia la crescita recente reale', () => {
    const repo = makeRepo({ stargazers_count: 1000 });
    const histAttiva = [
      { date: new Date(NOW - 40 * 86_400_000).toISOString(), stars: 100 },
      { date: new Date(NOW).toISOString(),                   stars: 1000 }, // +900 in 40g
    ];
    const histPiatta = [
      { date: new Date(NOW - 40 * 86_400_000).toISOString(), stars: 990 },
      { date: new Date(NOW).toISOString(),                   stars: 1000 }, // +10 in 40g
    ];
    expect(calcTrendingScore(repo, NOW, histAttiva))
      .toBeGreaterThan(calcTrendingScore(repo, NOW, histPiatta));
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- utils.test.js -t calcTrendingScore`
Expected: FAIL sul nuovo test "con history premia la crescita recente" (il 3° param viene ignorato → i due score sono uguali).

- [ ] **Step 3: Write minimal implementation**

In `utils.js`, sostituisci l'intera funzione `calcTrendingScore` con:

```js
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
```

- [ ] **Step 4: Run the full suite**

Run: `npm test`
Expected: PASS — tutti i test (esistenti invariati + nuovi).

- [ ] **Step 5: Commit**

```bash
git add utils.js utils.test.js
git commit -m "feat: calcTrendingScore usa crescita recente reale quando history disponibile

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: mirror delle funzioni pure in `index.html`

**Files:**
- Modify: `index.html` (sezione `// ──── DATA PROCESSING`, attorno a `calcTrendingScore`/`genSparklineData`)

> Nessun test automatico (è il runtime browser). Il codice è copiato 1:1 dalle funzioni già testate in `utils.js`. La parità è il criterio.

- [ ] **Step 1: Aggiungi le 3 nuove pure + helper in `index.html`**

In `index.html`, subito **dopo** la funzione `genSparklineData` (che termina con la sua `}` prima di `function sparklineSVG`), inserisci:

```js
// ── Star history pure helpers (mirror di utils.js — tenere in sync) ──
function samplePages(totalPages, sampleCount = 8) {
  const MAX = 400;
  const cap = Math.min(Math.max(0, totalPages), MAX);
  if (cap <= 0) return [];
  if (cap <= sampleCount) return Array.from({ length: cap }, (_, i) => i + 1);
  const pages = new Set();
  for (let i = 0; i < sampleCount; i++) {
    pages.add(Math.round(1 + (i * (cap - 1)) / (sampleCount - 1)));
  }
  return [...pages].sort((a, b) => a - b);
}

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

function starHistoryToSparkline(history, points = 8) {
  if (!history || history.length < 2) return [];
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

function recentStarGrowth(history, days = 30, now = Date.now()) {
  if (!history || history.length < 2) return 0;
  const starsNow  = interpolateStars(history, now);
  const starsThen = interpolateStars(history, now - days * 86_400_000);
  return Math.max(0, starsNow - starsThen);
}
```

- [ ] **Step 2: Aggiorna `calcTrendingScore` inline in `index.html`**

Sostituisci la funzione `calcTrendingScore` inline (quella che inizia con `function calcTrendingScore(repo) {` e usa `const now = Date.now();`) con:

```js
function calcTrendingScore(repo, history = null) {
  const now        = Date.now();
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
```

> Nota: la versione inline usa la firma `(repo, history)` (senza `now` esplicito), coerente con le chiamate esistenti `calcTrendingScore(repo)` in `fetchCategoryRepos`.

- [ ] **Step 3: Verifica manuale di parità**

Apri `index.html` nel browser (doppio clic). La console non deve mostrare errori di sintassi. La griglia (da cache o dopo un refresh) deve renderizzare come prima — `calcTrendingScore(repo)` senza history mantiene il comportamento attuale.

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: mirror funzioni pure star history in index.html (runtime file://)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: config + default di stato

**Files:**
- Modify: `config.js`
- Modify: `index.html` (default `state.config` + caricamento `state.dataMode`)

- [ ] **Step 1: Aggiungi le chiavi di config**

In `config.js`, dentro `window.AI_TREND_CONFIG = { … }`, aggiungi le righe:

```js
  realStarHistory: true,        // true = recupera star history reale (richiede token)
  starHistorySamplePoints: 8,   // pagine campionate per repo (≈ richieste per repo)
  starHistoryCacheDays: 7,      // giorni di validità cache star history per repo
```

- [ ] **Step 2: Aggiorna il default di `state.config` in `index.html`**

In `index.html`, trova la riga del fallback config (attorno a `state.config = { cacheHours: 6, maxResultsPerCategory: 20, retryAttempts: 3, retryDelayMs: 2000 };`) e sostituiscila con:

```js
    state.config = { cacheHours: 6, maxResultsPerCategory: 20, retryAttempts: 3, retryDelayMs: 2000,
                     realStarHistory: true, starHistorySamplePoints: 8, starHistoryCacheDays: 7 };
```

E subito dopo il blocco che assegna `state.config = AI_TREND_CONFIG;`, garantisci i default mancanti aggiungendo:

```js
  state.config.realStarHistory        = state.config.realStarHistory        ?? true;
  state.config.starHistorySamplePoints = state.config.starHistorySamplePoints ?? 8;
  state.config.starHistoryCacheDays    = state.config.starHistoryCacheDays    ?? 7;
```

- [ ] **Step 3: Carica `state.dataMode` da localStorage**

In `index.html`, nella stessa funzione di init (dopo il caricamento del token, vicino a `state.token = cfgToken || …`), aggiungi:

```js
  // Modalità dati: 'real' (default) o 'estimated'
  state.dataMode = localStorage.getItem('ai_trend_data_mode') || 'real';
```

> Se l'oggetto `state` non ha già la proprietà, viene creata; verifica che `state` sia definito sopra (cerca `const state = {` o `let state = {`) e che non serva inizializzarla esplicitamente lì. Se preferisci, aggiungi `dataMode: 'real',` nell'oggetto letterale `state`.

- [ ] **Step 4: Verifica manuale**

Apri `index.html`, in console esegui `state.config.starHistoryCacheDays` → deve dare `7`; `state.dataMode` → `'real'`.

- [ ] **Step 5: Commit**

```bash
git add config.js index.html
git commit -m "feat: config star history (realStarHistory, samplePoints, cacheDays) + state.dataMode

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: `fetchStarHistory` + header `star+json`

**Files:**
- Modify: `index.html` (sezione `// ──── GITHUB API`: `apiHeaders`, `fetchWithRetry`; + nuova `fetchStarHistory`)

- [ ] **Step 1: Parametrizza l'header Accept**

Sostituisci `apiHeaders` con:

```js
function apiHeaders(accept = 'application/vnd.github.v3+json') {
  const h = { 'Accept': accept };
  if (state.token) h['Authorization'] = `Bearer ${state.token}`;
  return h;
}
```

E nella firma di `fetchWithRetry`, propaga l'accept:

```js
async function fetchWithRetry(url, attempts = 3, accept) {
```

e all'interno cambia la riga del fetch in:

```js
      const res = await fetch(url, { headers: apiHeaders(accept) });
```

> Le chiamate esistenti `fetchWithRetry(url, state.config.retryAttempts)` restano valide (accept = default v3+json).

- [ ] **Step 2: Aggiungi `fetchStarHistory`**

Subito dopo `fetchCategoryRepos` (prima della sezione `// ──── FETCH FLOW`), aggiungi:

```js
/**
 * Recupera la star history reale (campionata) di un repo via REST stargazers.
 * @returns {Promise<{history:{date:string,stars:number}[], partial:boolean}>}
 */
async function fetchStarHistory(repo) {
  const stars = repo.stargazers_count || 0;
  if (stars === 0) return { history: [], partial: false };

  const totalPages = Math.ceil(stars / 100);
  const partial    = totalPages > 400;
  const pages      = samplePages(totalPages, state.config.starHistorySamplePoints || 8);

  const points = [];
  for (const page of pages) {
    const url = `https://api.github.com/repos/${repo.full_name}/stargazers?per_page=100&page=${page}`;
    try {
      const items = await fetchWithRetry(url, state.config.retryAttempts, 'application/vnd.github.star+json');
      if (Array.isArray(items) && items.length && items[0].starred_at) {
        points.push({ date: items[0].starred_at, stars: (page - 1) * 100 });
      }
    } catch (e) {
      // pagina singola fallita (es. 422 account cancellati): salta il punto
      console.warn(`stargazers page ${page} failed for ${repo.full_name}:`, e.message);
    }
  }
  points.push({ date: new Date().toISOString(), stars });
  points.sort((a, b) => new Date(a.date) - new Date(b.date));
  return { history: points, partial };
}
```

- [ ] **Step 3: Verifica manuale (con token valido in localStorage)**

Apri `index.html`, in console:
```js
await fetchStarHistory({ full_name: 'sindresorhus/awesome', stargazers_count: 300000, id: 1 })
```
Expected: oggetto `{ history: [...≥2 punti con date crescenti...], partial: true }`. Per un repo piccolo (`stargazers_count` basso) `partial:false`.

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: fetchStarHistory + header Accept parametrico (star+json)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 8: cache star history per-repo

**Files:**
- Modify: `index.html` (vicino a `fetchStarHistory`)

- [ ] **Step 1: Aggiungi i helper di cache**

Dopo `fetchStarHistory`, aggiungi:

```js
function getCachedStarHistory(repo) {
  try {
    const raw = localStorage.getItem(`ai_trend_starhist_${repo.id}`);
    if (!raw) return null;
    const c = JSON.parse(raw);
    const ageDays = (Date.now() - c.fetchedAt) / 86_400_000;
    if (ageDays > (state.config.starHistoryCacheDays || 7)) return null;
    // refetch se le stelle sono cambiate sensibilmente (nuovi dati recenti)
    const drift = c.stars ? Math.abs(repo.stargazers_count - c.stars) / c.stars : 1;
    if (drift > 0.02) return null;
    return c; // { fetchedAt, stars, partial, history }
  } catch { return null; }
}

function setCachedStarHistory(repo, history, partial) {
  try {
    localStorage.setItem(`ai_trend_starhist_${repo.id}`, JSON.stringify({
      fetchedAt: Date.now(),
      stars:     repo.stargazers_count,
      partial,
      history,
    }));
  } catch (e) {
    console.warn('cache star history fallita (localStorage pieno?):', e.message);
  }
}
```

- [ ] **Step 2: Verifica manuale**

Apri `index.html`, in console:
```js
setCachedStarHistory({ id: 999, stargazers_count: 100 }, [{date:'2025-01-01T00:00:00Z',stars:0},{date:'2025-06-01T00:00:00Z',stars:100}], false);
getCachedStarHistory({ id: 999, stargazers_count: 100 });
```
Expected: ritorna l'oggetto cache. Poi `getCachedStarHistory({ id: 999, stargazers_count: 200 })` → `null` (drift > 2%).

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: cache localStorage per star history (TTL + drift stelle)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 9: `enrichStarHistory` + integrazione in `startFetch`

**Files:**
- Modify: `index.html` (`fetchCategoryRepos` per default `dataMode`; nuova `enrichStarHistory`; `startFetch`)

- [ ] **Step 1: Imposta `dataMode` di default nell'enrich repo**

In `fetchCategoryRepos`, nell'oggetto repo creato (`seen.set(repo.id, { … })`), aggiungi il campo:

```js
              dataMode:      'estimated',
```

(subito dopo `sparkline: genSparklineData(repo),`).

- [ ] **Step 2: Aggiungi `enrichStarHistory`**

Prima di `async function startFetch()`, aggiungi:

```js
/**
 * Arricchisce i repo con star history reale (campionata), con concorrenza limitata.
 * Errore per-repo → mantiene lo sparkline stimato e dataMode 'estimated'.
 */
async function enrichStarHistory(repos, onProgress) {
  const CONCURRENCY = 3;
  const queue = [...repos];
  let done = 0;
  const total = repos.length;

  async function worker() {
    while (queue.length) {
      const repo = queue.shift();
      try {
        let cached = getCachedStarHistory(repo);
        let history, partial;
        if (cached) {
          history = cached.history; partial = cached.partial;
        } else {
          const r = await fetchStarHistory(repo);
          history = r.history; partial = r.partial;
          setCachedStarHistory(repo, history, partial);
        }
        const spark = starHistoryToSparkline(history, 8);
        if (spark.length >= 2) {
          repo.sparkline     = spark;
          repo.dataMode      = partial ? 'partial' : 'real';
          repo.trendingScore = calcTrendingScore(repo, history);
        } else {
          repo.dataMode = 'estimated'; // mantiene sparkline stimato già presente
        }
      } catch (e) {
        repo.dataMode = 'estimated';
        console.warn('star history fallita per', repo.full_name, e.message);
      }
      done++;
      onProgress && onProgress(done, total);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
}
```

- [ ] **Step 3: Riduci la quota di progress della fase di ricerca**

In `startFetch`, nella callback di `fetchCategoryRepos`, cambia:

```js
        setProgress(5 + (queriesDone / totalQueries) * 88);
```
in:
```js
        setProgress(5 + (queriesDone / totalQueries) * 35);
```

- [ ] **Step 4: Inserisci la fase di enrichment**

In `startFetch`, **rimuovi** la riga `setProgress(96);` che si trova **subito prima** di `state.repos = [...allRepos.values()];` (verrà reintrodotta dopo l'enrichment, per evitare che la barra salti indietro).

Poi, **dopo** `state.repos = [...allRepos.values()];` e `state.lastFetchTime = Date.now();`, ma **prima** della persistenza (`localStorage.setItem('ai_trend_repos', …)`), inserisci:

```js
    // Fase star history reale (richiede token + modalità 'real')
    const wantReal = state.config.realStarHistory !== false && state.dataMode === 'real';
    if (wantReal && state.token) {
      setLoadingText('Recupero star history reale...');
      await enrichStarHistory(state.repos, (d, t) => {
        setLoadingText(`Star history reale… ${d}/${t}`);
        setProgress(40 + (d / t) * 56);
      });
      sessionEntry.star_history = {
        repos_real:      state.repos.filter(r => r.dataMode === 'real').length,
        repos_partial:   state.repos.filter(r => r.dataMode === 'partial').length,
        repos_estimated: state.repos.filter(r => r.dataMode === 'estimated').length,
      };
    } else if (wantReal && !state.token) {
      showTokenBanner();
    }
    setProgress(96);
```

> La fase di ricerca termina ~40 (Step 3); l'enrichment porta la barra 40→96; il `setProgress(100)` esistente più in basso resta invariato. Nel ramo senza enrichment, `setProgress(96)` finale evita che la barra resti a 40.

- [ ] **Step 5: Aggiungi `showTokenBanner` (stub minimale)**

Per ora, finché la UI completa è nel Task 10, aggiungi vicino a `showToast`:

```js
function showTokenBanner() {
  showToast('Aggiungi un token GitHub per la star history reale (icona 🔑). Uso dati stimati.', 'error');
}
```

- [ ] **Step 6: Verifica manuale**

Con token valido e `state.dataMode='real'`: clicca **🔄 Refresh**. Atteso: la barra avanza nella fase "Star history reale… X/N" (lenta, è normale), poi la griglia mostra sparkline con curve di crescita reali. Senza token: toast di avviso + sparkline stimati come prima.

- [ ] **Step 7: Commit**

```bash
git add index.html
git commit -m "feat: enrichStarHistory integrato in startFetch (concorrenza 3, progress, token gate)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 10: UI — toggle Reale/Stimato + indicatore per card

**Files:**
- Modify: `index.html` (header HTML, nuova `toggleDataMode`, `renderCard`)

- [ ] **Step 1: Aggiungi il pulsante toggle nell'header**

Nell'header, accanto al pulsante Token (cerca `🔑` nel markup dell'header, attorno alle righe 120-135), aggiungi prima/dopo di esso:

```html
      <button id="btn-datamode" onclick="toggleDataMode()"
        class="px-2.5 h-8 rounded-lg text-xs font-medium border border-gray-700 text-gray-300 hover:bg-gray-800 transition flex items-center gap-1"
        title="Modalità dati: reale (richiede token) o stimata">
        <span id="datamode-label">★ Reale</span>
      </button>
```

- [ ] **Step 2: Aggiungi `toggleDataMode` e l'aggiornamento label**

Vicino alle altre funzioni UI (es. dopo la gestione del token), aggiungi:

```js
function updateDataModeLabel() {
  const el = document.getElementById('datamode-label');
  if (el) el.textContent = state.dataMode === 'real' ? '★ Reale' : '~ Stimato';
}

function toggleDataMode() {
  state.dataMode = state.dataMode === 'real' ? 'estimated' : 'real';
  localStorage.setItem('ai_trend_data_mode', state.dataMode);
  updateDataModeLabel();
  if (state.dataMode === 'real' && !state.token) {
    showTokenBanner();
  }
  showToast(`Modalità ${state.dataMode === 'real' ? 'reale' : 'stimata'} — clicca 🔄 Refresh per applicare`, 'success');
}
```

E chiama `updateDataModeLabel();` nella funzione di init (dopo aver caricato `state.dataMode`).

- [ ] **Step 3: Indicatore per card in `renderCard`**

In `renderCard`, sostituisci il blocco statico:

```js
        <div class="text-[10px] text-gray-700 mt-0.5 flex items-center gap-1.5">
          <span>7d est.</span>
          <span class="text-violet-700 font-semibold">Score ${repo.trendingScore}</span>
        </div>
```

con (basato su `repo.dataMode`):

```js
        <div class="text-[10px] mt-0.5 flex items-center gap-1.5">
          ${repo.dataMode === 'real'
            ? '<span class="text-green-500" title="Star history reale">● reale</span>'
            : repo.dataMode === 'partial'
              ? '<span class="text-yellow-500" title="Reale fino a 40k stelle, recente interpolato">◐ parziale</span>'
              : '<span class="text-gray-600" title="Crescita stimata (nessun dato reale)">○ stimato</span>'}
          <span class="text-violet-700 font-semibold">Score ${repo.trendingScore}</span>
        </div>
```

E aggiorna il tooltip dello sparkline: cambia `title="Attività stimata (7 giorni)"` in `title="Crescita stelle nel tempo"`.

- [ ] **Step 4: Verifica manuale**

Apri `index.html`. Il toggle nell'header alterna `★ Reale` / `~ Stimato` e mostra il toast. Dopo un refresh in modalità reale con token, le card mostrano `● reale` (verdi) e i repo >40k★ mostrano `◐ parziale` (gialli). Senza token o in modalità stimata, mostrano `○ stimato`.

- [ ] **Step 5: Commit**

```bash
git add index.html
git commit -m "feat: toggle Reale/Stimato + indicatore affidabilità dati per card

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 11: documentazione

**Files:**
- Modify: `ARCHITECTURE.md`
- Modify: `README.md`

- [ ] **Step 1: Aggiorna `ARCHITECTURE.md`**

Nella sezione "Generazione Sparkline", sostituisci la spiegazione della stima con una nota che ora esistono due modalità, e aggiungi una nuova sezione dopo di essa:

```markdown
## Star History Reale

Modalità predefinita (richiede token GitHub). Per ogni repo si recupera una
cronologia stelle **reale** campionando l'endpoint REST stargazers:

`GET /repos/{owner}/{repo}/stargazers?per_page=100&page=N`
con header `Accept: application/vnd.github.star+json` (espone `starred_at`).

- Si campionano ~8 pagine equispaziate (`samplePages`); ogni pagina dà un punto
  `(starred_at, (page-1)*100)`. Punto finale ancorato a `(now, stelle_attuali)`.
- **Limite GitHub:** la paginazione stargazers è bloccata alle prime **400 pagine
  (40.000 stelle)**. Repo ≤40k★ → curva 100% reale. Repo >40k★ → segmento recente
  interpolato fra l'ultimo punto reale accessibile e oggi (marcati `parziale`).
- **Cache:** per-repo in `localStorage` (`ai_trend_starhist_{id}`), TTL
  `starHistoryCacheDays` giorni (default 7); refetch se le stelle variano >2%.
- **Costo:** ~8 richieste/repo al primo refresh; i refresh successivi entro il TTL
  sono serviti da cache. Senza token → fallback alla sparkline stimata.

Il **Trending Score** usa la crescita reale degli ultimi 30 giorni (`recentStarGrowth`)
quando la history è disponibile, altrimenti la formula basata su `created_at`.

> **Nota manutenzione:** le funzioni pure (`samplePages`, `starHistoryToSparkline`,
> `recentStarGrowth`, `interpolateStars`, `calcTrendingScore`) sono duplicate tra
> `utils.js` (testato con Vitest) e `index.html` (runtime `file://`, dove gli ES
> module sono bloccati). Vanno mantenute in sync.
```

- [ ] **Step 2: Aggiorna `README.md`**

Nella sezione "Note", aggiorna il primo bullet sui mini-grafici e aggiungi la modalità dati. Sostituisci la riga sui sparkline stimati con:

```markdown
- I **mini-grafici sparkline** mostrano la **crescita stelle reale** (modalità predefinita, richiede token GitHub). Senza token o in modalità "Stimato" mostrano una stima deterministica. L'indicatore su ogni card segnala `● reale` / `◐ parziale` (repo >40.000 stelle) / `○ stimato`.
- Usa il pulsante **★ Reale / ~ Stimato** nell'header per cambiare modalità; clicca **🔄 Refresh** per applicarla. La modalità reale fa ~8 richieste API per repo al primo refresh (poi usa la cache per `starHistoryCacheDays` giorni).
```

E nella sezione "Personalizzazione", sotto "Cambiare TTL della cache", aggiungi:

```markdown
### Opzioni Star History

In `config.js`:
```js
window.AI_TREND_CONFIG = {
  realStarHistory: true,         // false = solo sparkline stimate
  starHistorySamplePoints: 8,    // campioni (≈ richieste API) per repo
  starHistoryCacheDays: 7,       // validità cache star history
};
```
```

- [ ] **Step 3: Commit**

```bash
git add ARCHITECTURE.md README.md
git commit -m "docs: star history reale (ARCHITECTURE + README)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 12: verifica finale

**Files:** nessuna modifica (solo verifica)

- [ ] **Step 1: Suite completa**

Run: `npm test`
Expected: PASS — tutti i test (esistenti + ~14 nuovi). 0 falliti.

- [ ] **Step 2: Smoke test manuale nel browser**

Apri `index.html` (doppio clic). Verifica nell'ordine:
1. Con token valido, modalità `★ Reale`: clicca 🔄 Refresh → barra mostra "Star history reale… X/N", poi griglia con sparkline reali; card con `● reale`, repo grandi con `◐ parziale`.
2. Apri DevTools → Application → Local Storage: esistono chiavi `ai_trend_starhist_*`.
3. Rilancia Refresh subito: molto più veloce (cache hit), nessuna nuova chiamata stargazers in Network.
4. Toggle su `~ Stimato` + Refresh → sparkline stimate, card `○ stimato`.
5. Rimuovi il token (pannello 🔑 → cancella) + modalità Reale + Refresh → toast di avviso + dati stimati, app funzionante.

- [ ] **Step 3: Commit finale (se servono fix dallo smoke test)**

```bash
git add -A
git commit -m "fix: rifiniture star history dopo smoke test

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Note finali

- **DRY/sync:** ogni modifica alle funzioni pure va replicata in `utils.js` e `index.html`. Documentato in ARCHITECTURE.md.
- **YAGNI:** fuori scope (non implementare) — snapshot locali quotidiani, GraphQL batch, modal di dettaglio per-repo, export CSV.
- **Sicurezza (separato dalla feature):** revocare il token reale presente in `config.js` e ripristinare il placeholder.
