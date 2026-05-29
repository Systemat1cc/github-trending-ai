---
project: "Github Trending AI"
version: "1.0.0"
owner: "Timothy (timothylisto1999@gmail.com)"
created: "2026-05-29"
last_updated: "2026-05-29"
session_count: 1
status: "IN PROGRESS"
---

# 📁 PROJECT LOG — Github Trending AI
> Documento ufficiale di tracciamento sessioni, decisioni architetturali e storico attività.
> Aggiornato automaticamente al termine di ogni sessione di lavoro.

---

## 🎯 OVERVIEW PROGETTO

| Campo | Valore |
|-------|--------|
| **Nome** | AI Trend Explorer |
| **Descrizione** | Dashboard browser-only per scoprire le top AI repository trending su GitHub (agenti, LLM tools, framework, prompt engineering) |
| **Obiettivo principale** | Tool zero-dipendenze, single-file HTML, privacy-first per il monitoraggio quotidiano dei trend AI su GitHub |
| **Stack tecnologico** | HTML5, Vanilla JS (ES2022), Tailwind CSS (CDN), SVG inline, GitHub REST API v3 |
| **Repository** | `C:\Progetti\Github trending AI\` |
| **Ambiente** | Browser locale (file://) |
| **Owner** | Timothy |

---

## 📊 STATO CORRENTE

**Fase:** Sviluppo / Manutenzione attiva
**Completamento stimato:** ~80%
**Ultima sessione:** 2026-05-29
**Prossima priorità:** Da definire nella prima sessione attiva

### ⚠️ Blocchi / Rischi aperti
- [ ] Sparkline basate su dati stimati (non reali) — accettato by design, ma da documentare per utenti
- [ ] Rate limit stretto senza token GitHub (60 req/h con ~15 query per fetch)
- [ ] Nessun backend: no storico giornaliero automatico, export solo manuale

### ✅ Milestone raggiunte
- 2026-05-29 — Setup iniziale progetto: `index.html`, `config.js`, `build_log.json`, `README.md`, `ARCHITECTURE.md`, `SISTEMA_GESTIONE_SESSIONI_v1.0.md`
- 2026-05-29 — Architettura zero-dipendenze definita e documentata
- 2026-05-29 — Algoritmo Trending Score implementato (log10 + recency bonus + forks bonus)
- 2026-05-29 — Sistema caching localStorage (TTL 6h configurabile) implementato
- 2026-05-29 — Categorie: AI Agents, AI Skills, LLM Tools, Prompt Engineering, AI Frameworks

---

## 🏗️ DECISIONI ARCHITETTURALI

### 2026-05-29 — Zero dipendenze runtime / Single file HTML
- **Contesto:** Distribuzione tool interno senza infrastruttura server
- **Opzioni valutate:** React SPA con bundler, Vue CDN, Vanilla JS single-file
- **Scelta:** Vanilla JS + Tailwind Play CDN in singolo `index.html`
- **Motivazione:** Distribuzione via doppio clic, nessun build step, nessun server
- **Impatto:** Nessuna dipendenza npm; Tailwind compilato a runtime nel browser

### 2026-05-29 — SVG sparkline inline vs Chart.js
- **Contesto:** Visualizzazione trend per ogni repo card (~100 istanze)
- **Opzioni valutate:** Chart.js (canvas per card), D3, SVG inline generato
- **Scelta:** SVG poligono generato inline
- **Motivazione:** ~50 byte per card, zero JS aggiuntivo, zero stato, senza memory leak
- **Impatto:** Sparkline stimate (non reali) — dati deterministici basati su `repo.id`

### 2026-05-29 — Trending Score algoritmo
- **Contesto:** Ranking repos significativo oltre il semplice conteggio stelle
- **Opzioni valutate:** Raw stars count, stars/day, score composito
- **Scelta:** Score composito: `log10(starsPerDay+1)*38 * (1+recencyBonus) + forksBonus*8`
- **Motivazione:** Compressione distribuzione stelle, premia repo attivi e con engagement
- **Impatto:** Score 0–100 confrontabile tra repo di età e dimensione diverse

---

## 📦 INVENTARIO ARTEFATTI

| Artefatto | Tipo | Percorso | Sessione | Note |
|-----------|------|----------|----------|------|
| index.html | Applicazione | `./index.html` | Pre-S1 | Entry point principale |
| config.js | Configurazione | `./config.js` | Pre-S1 | Token GitHub + config cache |
| build_log.json | Log | `./build_log.json` | Pre-S1 | Template log fetch sessioni |
| README.md | Documentazione | `./README.md` | Pre-S1 | Guida utente |
| ARCHITECTURE.md | Documentazione | `./ARCHITECTURE.md` | Pre-S1 | Decisioni tecniche e schema dati |
| SISTEMA_GESTIONE_SESSIONI_v1.0.md | Documentazione | `./SISTEMA_GESTIONE_SESSIONI_v1.0.md` | Pre-S1 | Template sistema sessioni Claude |
| PROJECT_LOG_GithubTrendingAI.md | Log | `./PROJECT_LOG_GithubTrendingAI.md` | S1 | Questo file |

---

## 📚 DIPENDENZE E RIFERIMENTI

| Nome | Versione | Tipo | Documentazione |
|------|----------|------|----------------|
| Tailwind CSS (Play CDN) | latest | UI / Styling | https://tailwindcss.com/docs/installation/play-cdn |
| GitHub REST API | v3 | Data source | https://docs.github.com/en/rest/search/search#search-repositories |
| GitHub Search Syntax | — | Query | https://docs.github.com/en/search-github/searching-on-github/searching-for-repositories |

---

## 🔄 STORICO SESSIONI
<!-- Le sessioni più recenti vengono aggiunte IN CIMA a questa sezione -->

---

### 📋 SESSION REPORT — Sessione #1 | 2026-05-29

**Durata stimata:** —
**Conduttore:** Timothy
**Obiettivo dichiarato a inizio sessione:** Prima sessione — setup PROJECT_LOG e avvio sistema di tracciamento

#### 📝 Attività svolte
1. Analisi dei file esistenti nel progetto (ARCHITECTURE.md, README.md, build_log.json, SISTEMA_GESTIONE_SESSIONI_v1.0.md)
2. Ricostruzione stato progetto da documentazione esistente
3. Creazione PROJECT_LOG_GithubTrendingAI.md (questo file)

#### 🔧 Modifiche tecniche

| Elemento | Tipo modifica | Descrizione |
|----------|---------------|-------------|
| PROJECT_LOG_GithubTrendingAI.md | CREATO | Log ufficiale di tracciamento sessioni del progetto |

#### 🧠 Decisioni prese
- **Setup sistema sessioni:** Adottato il template SISTEMA_GESTIONE_SESSIONI_v1.0.md per tracciamento strutturato

#### ⏭️ Prossimi step
- [ ] Definire obiettivi della prossima sessione di sviluppo
- [ ] Valutare estensioni future dalla lista in ARCHITECTURE.md (export CSV, star history reale, notifiche push)
- [ ] Verificare funzionamento corrente di index.html nel browser

#### 💬 Note libere
> Prima sessione di setup. Il progetto è già in uno stato avanzato con architettura documentata. Il sistema di sessioni viene attivato ora per tracciare le evoluzioni future.

---
<!-- FINE SESSION REPORT #1 -->
