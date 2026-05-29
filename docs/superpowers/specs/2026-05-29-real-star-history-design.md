---
project: "AI Trend Explorer"
feature: "Real Star History"
version: "1.0.0"
author: "Timothy"
date: "2026-05-29"
status: "APPROVED"
---

# Design — Star History Reale (Real Star History)

## 1. Obiettivo

Sostituire le sparkline **stimate** (attualmente generate in modo deterministico da `repo.id`, non dati reali) con la **cronologia stelle reale** recuperata da GitHub, per tutta la griglia, al momento del refresh. Obiettivo dichiarato dall'utente: rendere il tool **il più utile possibile**, attaccando il rischio #1 documentato nel `PROJECT_LOG` (dati non reali).

Effetti collaterali utili:
- Trending Score basato sulla **crescita reale recente** invece che su `stars/created_at`.
- Indicatore di affidabilità per card (`reale` / `parziale` / `stimato`).

## 2. Decisioni acquisite (brainstorming)

| Decisione | Scelta | Motivazione |
|-----------|--------|-------------|
| Direzione | Dati più reali | Attacca il limite #1 documentato |
| Scope | Intera griglia | L'utente vuole copertura completa |
| Quando | Tutto al refresh | Semplice, prevedibile; mitigato da cache |
| Tecnica | REST stargazers sampling (Approccio A) | REST permette page-jump → campionamento sparso facile, riusa auth/fetch esistenti |
| Repo >40k★ | Interpolazione con ancore reali | Due ancore reali > sparkline finto |
| Token | Obbligatorio per modalità reale | Senza, rate limit rende impossibile; fallback graceful a stimato |

## 3. Vincoli del progetto (invarianti)

- **Zero dipendenze runtime**, nessun build step, single-file `index.html` + `config.js`.
- **Privacy-first**: nessun backend, token solo in localStorage.
- **Graceful degradation**: l'app deve funzionare anche senza token (fallback a sparkline stimato).
- Le funzioni pure vanno in `utils.js` per essere testabili con Vitest; la rete resta in `index.html`.

## 4. Limite tecnico GitHub (dichiarato)

La paginazione REST dell'endpoint `GET /repos/{owner}/{repo}/stargazers` è limitata alle **prime 400 pagine** (`per_page=100` → **40.000 stelle**). Oltre la pagina 400 l'API risponde **422**.

Conseguenza:
- Repo **≤ 40.000★** → curva **100% reale** (tutti i punti campionati esistono).
- Repo **> 40.000★** → si campiona solo entro le 400 pagine accessibili (storia *iniziale* reale) + si àncora il punto finale a `(now, stargazers_count attuale)`. Il segmento tra l'ultimo punto reale accessibile e oggi è **interpolato**. Questi repo sono marcati **`parziale`** nella UI.

## 5. Architettura

```
┌──────────────┐   search    ┌────────────────────────────┐
│   Browser    │ ──────────▶ │ GitHub REST /search/repos   │  (flusso esistente)
└──────┬───────┘ ◀────────── └────────────────────────────┘
       │ items
       ▼
  enrich repos  (calcBadge, category…)               (esistente)
       │
       ▼  SE token presente && modalità "reale":
┌──────────────────────────────────────────────────────────┐
│  per ogni repo (throttled, concorrenza limitata):         │
│    1. cache hit fresca? → usa                              │
│    2. altrimenti fetchStarHistory(repo, token)            │
│         → GET /stargazers?per_page=100&page=N (sampled)   │
│         → header Accept: application/vnd.github.star+json │
│    3. salva in cache localStorage                         │
│    4. errore → fallback genSparklineData (stimato)        │
└──────────────────────────────────────────────────────────┘
       │  history [{date, stars}]
       ▼
  starHistoryToSparkline(history)  → number[8]    (pura, utils.js)
  recentStarGrowth(history, 30)    → number       (pura, utils.js)
  calcTrendingScore(repo, now, history)            (pura, utils.js, history opzionale)
       │
       ▼
  renderRepos()  →  sparkline reale + indicatore reale/parziale/stimato
```

## 6. Componenti

### 6.1 Funzioni pure (in `utils.js`, testate)

#### `samplePages(totalPages, sampleCount)`
- **Input:** `totalPages` (int ≥ 1), `sampleCount` (int, default 8).
- **Output:** array di numeri di pagina **unici, ordinati, equispaziati** in `[1, totalPages]`.
- **Regole:**
  - Se `totalPages ≤ sampleCount` → ritorna `[1, 2, …, totalPages]` (tutte).
  - Altrimenti → `sampleCount` pagine equispaziate, **clampate a max 400** (limite GitHub). Include sempre pagina `1` e l'ultima pagina accessibile (`min(totalPages, 400)`).
  - Dedup dopo il clamp.
- **Dipendenze:** nessuna.

#### `starHistoryToSparkline(history, points = 8)`
- **Input:** `history` = array `[{date: ISOString, stars: number}]` ordinato per data; `points` (int, default 8 = allineato a `starHistorySamplePoints`).
- **Output:** array di `points` numeri ≥ 0 = conteggio stelle **cumulativo** ricampionato uniformemente sull'asse temporale (curva di crescita).
- **Regole:**
  - `history` con < 2 punti → ritorna `[]` (renderer mostrerà vuoto, fallback a stimato a monte).
  - Ricampionamento lineare sul tempo tra `history[0].date` e `history[last].date`. È interpolazione su una curva reale (non fabbricazione di risoluzione): repo piccoli possono avere più punti reali, repo campionati ne hanno ~8.
- **Dipendenze:** nessuna.

#### `recentStarGrowth(history, days = 30, now = Date.now())`
- **Input:** `history`, finestra in giorni, `now` iniettabile.
- **Output:** numero di stelle stimate guadagnate negli ultimi `days` giorni, derivato interpolando la `history`. ≥ 0.
- **Regole:**
  - `history` con < 2 punti → ritorna `0`.
  - Interpola le stelle cumulative al timestamp `now - days*86_400_000`; growth = `starsNow - starsThen`.
- **Dipendenze:** nessuna.

#### `calcTrendingScore(repo, now = Date.now(), history = null)` — *modifica retro-compatibile*
- Aggiunge **terzo parametro opzionale** `history`, default `null`.
- Se `history === null` → comportamento **identico a oggi** (i test esistenti passano invariati).
- Se `history` presente → sostituisce il termine `starsPerDay` con `recentStarGrowth(history, 30, now) / 30` (crescita reale recente/giorno), mantenendo la stessa scala `log10`. Recency/forks bonus invariati.

### 6.2 Funzione di rete (in `index.html`, non unit-testata)

#### `fetchStarHistory(repo, token, opts)`
- **Input:** `repo` (richiede `full_name`, `stargazers_count`, `id`), `token`, `opts` `{ samplePoints, signal }`.
- **Output:** `Promise<{ history: [{date, stars}], partial: boolean }>`.
- **Logica:**
  1. `stars = repo.stargazers_count`. Se `stars === 0` → `{ history: [], partial: false }`.
  2. `totalPages = ceil(stars / 100)`. `pages = samplePages(totalPages, samplePoints)`.
  3. `partial = totalPages > 400`.
  4. Per ogni pagina (throttled, vedi 6.4): `GET /repos/{full_name}/stargazers?per_page=100&page=N` con header `Accept: application/vnd.github.star+json` + `Authorization: token {token}`.
  5. Punto = `{ date: body[0].starred_at, stars: (N-1)*100 }`.
  6. Aggiungi sempre punto finale `{ date: nowISO, stars }`.
  7. Ordina per data, ritorna.
- **Errori:** propaga; il chiamante gestisce il fallback per-repo. Riusa la strategia retry 403/429 esistente.

### 6.3 Cache (localStorage)

- **Chiave:** `ai_trend_starhist_{repo.id}`.
- **Valore:** `{ fetchedAt: ms, stars: number, partial: bool, history: [...] }`.
- **Validità:** fresca se `now - fetchedAt < cacheDays*86_400_000` **E** il conteggio stelle corrente non differisce dal cached `stars` più di una soglia (default 2%). Altrimenti refetch (nuovi dati recenti disponibili).
- **Default TTL:** 7 giorni (configurabile via `AI_TREND_CONFIG.starHistoryCacheDays`).
- **Dimensione:** ~10 punti × ~88 repo ≈ trascurabile (< 100 KB).

### 6.4 Integrazione nel flusso di refresh (`index.html`)

- Nuovo flag `AI_TREND_CONFIG.realStarHistory` (default `true`) + stato runtime `state.dataMode` (`'real' | 'estimated'`).
- Dopo l'enrich dei repo, **se** `token` presente **e** modalità reale:
  - Coda di fetch con **concorrenza limitata** (default 3) e piccolo delay tra batch.
  - Progress bar esistente aggiornata: `"Star history reale… {done}/{total}"`.
  - Per ogni repo: cache → `fetchStarHistory` → `starHistoryToSparkline` → assegna `repo.sparkline`, `repo.dataMode` (`real`/`partial`), ricalcola `repo.trendingScore` con `history`.
  - Errore per-repo → `repo.sparkline = genSparklineData(repo)`, `repo.dataMode = 'estimated'`, push in `build_log.errors`.
- **Senza token** o `realStarHistory=false` → flusso attuale invariato (`genSparklineData`), `repo.dataMode = 'estimated'`.

### 6.5 UX

- **Toggle "Reale / Stimato"** nell'header → setta `state.dataMode`, persistito in localStorage. In "Stimato" salta i fetch (browse veloce).
- **Avviso senza token:** se modalità reale ma nessun token → banner non bloccante "Aggiungi un token GitHub per la star history reale" + link al pannello token esistente; intanto usa stimato.
- **Indicatore per card:** piccola etichetta/icona accanto allo sparkline → `● reale` (verde) / `◐ parziale` (giallo) / `○ stimato` (grigio), con tooltip esplicativo.

## 7. Gestione errori

| Caso | Comportamento |
|------|---------------|
| Nessun token, modalità reale | Banner avviso + fallback stimato, app funzionante |
| 403/429 (rate limit) durante fetch | Riusa retry esistente; se persiste, fallback stimato per i repo rimanenti + avviso |
| 422 (pagina > 400) | Atteso per >40k★; gestito da clamp in `samplePages`, marca `partial` |
| Errore rete su un repo | Fallback stimato per quel repo, log in `build_log.errors`, continua gli altri |
| `history` con < 2 punti | `starHistoryToSparkline` ritorna `[]` → fallback stimato per quel repo |

## 8. Testing (Vitest)

Nuovi test in `utils.test.js`:
- `samplePages`: ≤sampleCount → tutte; >sampleCount → equispaziate uniche; clamp a 400; include prima e ultima accessibile.
- `starHistoryToSparkline`: lunghezza = `points`; valori ≥ 0; <2 punti → `[]`; monotonicità cumulativa preservata.
- `recentStarGrowth`: <2 punti → 0; interpolazione corretta su history nota; `now` iniettabile.
- `calcTrendingScore` con `history`: senza history → identico ai test attuali; con history → usa crescita recente (repo con forte crescita recente ottiene score maggiore di repo con stesse stelle ma crescita piatta).

`fetchStarHistory` (rete) non è unit-testata; la logica testabile (page math, transform) è isolata nelle funzioni pure.

## 9. File toccati

| File | Modifica |
|------|----------|
| `utils.js` | + `samplePages`, `starHistoryToSparkline`, `recentStarGrowth`; mod. `calcTrendingScore` (param `history` opzionale) |
| `utils.test.js` | + test per le nuove funzioni e per `calcTrendingScore` con history |
| `index.html` | + `fetchStarHistory`, cache, integrazione refresh, toggle UI, banner, indicatore card |
| `config.js` | + `realStarHistory`, `starHistorySamplePoints`, `starHistoryCacheDays` |
| `ARCHITECTURE.md` | aggiorna sezione Sparkline, aggiunge sezione Star History reale + limite 40k |
| `README.md` | documenta modalità reale/stimata, requisito token, toggle |
| `build_log.json` schema | Opzionale (nice-to-have): campo `star_history` per sessione con `{repos_real, repos_partial, repos_estimated, requests_used}`. Non bloccante per v1. |

## 10. Fuori scope (YAGNI)

- Snapshot locali quotidiani / storico forward-looking (era opzione alternativa non scelta).
- GraphQL batch.
- Star history per repo on-demand in un modal di dettaglio.
- Export CSV, confronto settimane, notifiche push.

## 11. Criteri di successo

1. Con token, il refresh popola sparkline **reali** per i repo ≤40k★ e **parziali** per i >40k★, con indicatore corretto.
2. Senza token, l'app funziona come prima (stimato) + mostra l'avviso.
3. I refresh successivi entro il TTL non rifanno fetch (cache hit).
4. Il Trending Score riflette la crescita recente reale dove disponibile.
5. Tutti i test Vitest passano, inclusi quelli esistenti (invariati).
