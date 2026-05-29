# ARCHITECTURE — AI Trend Explorer

## Principi di design

- **Zero dipendenze runtime** — nessun bundler, nessun build step
- **Single file** — tutto in `index.html` + `config.js` opzionale
- **Privacy-first** — nessun backend, token salvato solo in localStorage del browser
- **Graceful degradation** — funziona anche senza token (rate limit ridotto)

---

## Stack tecnico

| Layer | Tecnologia | Versione | Fonte |
|-------|-----------|---------|-------|
| Markup | HTML5 | — | — |
| Stile | Tailwind CSS | latest | CDN (tailwindcss.com) |
| Script | Vanilla JS (ES2022) | — | — |
| Grafici | SVG generato inline | — | — |
| Dati | GitHub REST API v3 | — | api.github.com |

**Perché Tailwind via CDN invece di un framework UI?**
Permette di distribuire un unico file `.html` senza processo di build. Il CDN di Tailwind compila le classi a runtime nel browser (Play CDN), accettabile per un tool interno.

**Perché SVG sparkline invece di Chart.js?**
Ogni card avrebbe avuto una canvas dedicata, con ~100 istanze Chart.js in memoria. L'SVG generato inline è ~50 byte per card, si renderizza senza JS aggiuntivo ed è completamente privo di stato.

---

## Flusso dati

```
┌──────────────┐     query     ┌──────────────────────────┐
│   Browser    │ ────────────▶ │  GitHub REST API          │
│              │               │  /search/repositories     │
│              │ ◀──────────── │                          │
└──────┬───────┘  JSON items   └──────────────────────────┘
       │
       │  calcTrendingScore()
       │  calcBadge()
       │  genSparklineData()
       ▼
┌──────────────┐
│  state.repos │  (Map deduplicata per repo.id)
└──────┬───────┘
       │
       │  applyFilters()  ─▶  state.filteredRepos
       │
       │  renderRepos()
       ▼
┌──────────────┐
│   DOM Grid   │  (card HTML injected via innerHTML)
└──────────────┘
       │
       │  localStorage
       ▼
┌──────────────────────────────────────────────┐
│  ai_trend_repos      → JSON repos array       │
│  ai_trend_fetch_time → timestamp (ms)         │
│  ai_trend_build_log  → log sessioni           │
│  github_token        → token cifrato (base64) │
│  dark_mode           → '0' | '1'             │
└──────────────────────────────────────────────┘
```

---

## Schema dati — Repository enriched

```jsonc
{
  // Campi originali GitHub API
  "id":               123456789,
  "full_name":        "owner/repo",
  "name":             "repo",
  "description":      "...",
  "html_url":         "https://github.com/owner/repo",
  "stargazers_count": 4200,
  "forks_count":      380,
  "language":         "Python",
  "topics":           ["ai", "agent", "llm"],
  "license":          { "spdx_id": "MIT" },
  "created_at":       "2024-01-15T10:00:00Z",
  "updated_at":       "2025-01-20T08:30:00Z",

  // Campi aggiunti dal client
  "category":         "ai-agents",      // ID categoria
  "categoryName":     "AI Agents",      // Label display
  "trendingScore":    72,               // 0–100, vedi calcolo sotto
  "badge":            {                 // null se nessun badge
    "text":  "🔥 Hot Today",
    "cls":   "bg-red-950 text-red-300 border border-red-700/60"
  },
  "sparkline":        [12, 15, 9, 22, 18, 25, 30, 28]  // 8 punti stimati
}
```

---

## Algoritmo Trending Score

```
starsPerDay    = stars / max(ageInDays, 1)
recencyBonus   = max(0, 1 - daysSinceLastUpdate / 60)   // 0–1
forksBonus     = log10(forks + 1) * 0.15

rawScore       = log10(starsPerDay + 1) * 38
                 * (1 + recencyBonus)
                 + forksBonus * 8

trendingScore  = clamp(round(rawScore), 0, 100)
```

**Motivazione**: `log10` comprime la distribuzione delle stelle (che va da 10 a 200k+) in una scala lineare confrontabile. Il moltiplicatore `recencyBonus` dà vantaggio a repo attivi di recente. Il `forksBonus` premia repo con forte engagement.

---

## Schema Build Log

```jsonc
{
  "sessions": [
    {
      "timestamp":            "2025-05-28T14:30:00.000Z",
      "duration_ms":          14250,
      "categories_fetched": [
        { "category": "ai-agents",     "repos_found": 20 },
        { "category": "ai-skills",     "repos_found": 11 },
        { "category": "llm-tools",     "repos_found": 20 },
        { "category": "prompt-eng",    "repos_found": 17 },
        { "category": "ai-frameworks", "repos_found": 20 }
      ],
      "total_repos":            88,
      "rate_limit_used":        15,
      "rate_limit_remaining": 4985,
      "errors":                 []
    }
  ]
}
```

---

## Gestione Rate Limit

| Token | Limite | Query totali per fetch | Margine |
|-------|--------|----------------------|---------|
| Senza | 60/h   | ~15 query            | ⚠️ Stretto |
| Con   | 5000/h | ~15 query            | ✅ Ampio |

**Strategia retry:**

```
for attempt in 1..retryAttempts:
  response = fetch(url)
  
  if 403/429 and reset_in < 75s:
    wait(reset_time + 1s)
    continue
  
  if 403/429 and reset_in >= 75s:
    raise Error("Rate limit")
  
  if error:
    wait(retryDelayMs * attempt)
    continue
  
  return response.json()
```

---

## Caching

- **TTL default:** 6 ore (configurabile via `AI_TREND_CONFIG.cacheHours`)
- **Storage:** `localStorage` (limite ~5–10 MB per dominio)
- **Strategia:** cache-first — se i dati hanno meno di `cacheHours` ore vengono usati senza fetch
- **Invalidation:** manuale (pulsante Refresh) o automatica al superamento del TTL

---

## Generazione Sparkline

Poiché ottenere la cronologia giornaliera delle stelle richiederebbe una API call per ogni repo (non fattibile con rate limit), i sparkline mostrano una **serie stimata** deterministica:

```js
// Seed: repo.id → garantisce lo stesso grafico ad ogni render
noise(i) = (sin(repo.id * 0.00137 + i * 1.618) + 1) / 2  // 0–1

point(i) = max(0, avgStarsPerDay * (0.35 + noise(i) * 1.3))
```

Il risultato è visivamente plausibile, coerente tra render, e non richiede API aggiuntive. Viene renderizzato come poligono SVG + linea + punto terminale.

---

## Estensioni future (non implementate)

| Feature | Complessità | Note |
|---------|------------|------|
| Star history reale | Alta | Richiede GitHub GraphQL API con paginazione |
| Notifiche push | Media | Service Worker + Push API |
| Export CSV | Bassa | Triviale da aggiungere in `downloadJSON()` |
| Storico giornaliero automatico | Media | Richiede un cron job o servizio backend |
| Confronto settimane | Media | Diff tra due `trending_YYYY-MM-DD.json` |
