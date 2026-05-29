# 🤖 AI Trend Explorer

Scopri le **top AI repository trending** su GitHub — agenti, tool LLM, framework, prompt engineering — aggiornate ogni giorno.

## ⚡ Avvio rapido

1. **Apri** `index.html` nel browser (doppio clic, o trascina su Chrome/Edge/Firefox)
2. **Aggiungi il token GitHub** per evitare il limite di 60 richieste/ora (vedi sotto)
3. Clicca **"🔄 Refresh Trending"** e aspetta ~15 secondi
4. Esplora, filtra, scarica

> Nessun server necessario. Tutto gira nel browser.

---

## 🔑 Setup GitHub Token (consigliato)

### Opzione A — file `config.js` (permanente, apre già compilato)

1. Vai su <https://github.com/settings/tokens/new>
2. **Note:** `AI Trend Explorer`
3. Spunta **solo** `public_repo`
4. Clicca **Generate token** e copia il valore (`ghp_…`)
5. Apri `config.js` e sostituisci la riga:
   ```js
   window.GITHUB_TOKEN = 'INCOLLA_IL_TUO_TOKEN_QUI';
   ```
   con il tuo token reale, ad esempio:
   ```js
   window.GITHUB_TOKEN = 'ghp_abc123…';
   ```
6. Salva e ricarica `index.html`

### Opzione B — interfaccia grafica (temporaneo, salvato in localStorage)

1. Clicca **🔑 Token** nell'header
2. Incolla il token nel campo
3. Clicca **Salva**

| Modalità | Richieste/ora |
|----------|--------------|
| Senza token | 60 |
| Con token | 5.000 |

---

## 🗂️ Categorie

| Categoria | Cosa include |
|-----------|-------------|
| 🤖 AI Agents | Agenti autonomi, agenti LLM, assistant framework |
| ⚡ AI Skills | Skill per agenti, plugin Claude, capability modules |
| 🔧 LLM Tools | Utility e integrazioni per modelli linguistici |
| ✍️ Prompt Engineering | Template, ottimizzatori, prompt toolkit |
| 🏗️ AI Frameworks | Framework multi-agent (LangChain, CrewAI, AutoGen…) |

---

## 🏷️ Badge

| Badge | Significato |
|-------|------------|
| 🏆 All-Time Top | Più di 10.000 stelle |
| 🔥 Hot Today | Aggiornato nelle ultime 48h con ≥ 500 stelle |
| ⚡ Rising | Creato negli ultimi 60 giorni con ≥ 100 stelle |

---

## 📊 Download & Export

| Pulsante | Output |
|----------|--------|
| **📥 Log** | `build_log.json` — log di ogni sessione fetch |
| **📄 Report** | `fetch_report_YYYY-MM-DD.md` — sommario giornaliero leggibile |
| **💾 JSON** | `trending_YYYY-MM-DD.json` — dati grezzi della vista corrente |

---

## 📁 Struttura file

```
Github trending AI/
├── index.html          ← Applicazione principale (apri questo)
├── config.js           ← Inserisci qui il tuo GitHub token
├── build_log.json      ← Template log (aggiornato automaticamente)
├── README.md           ← Questa guida
└── ARCHITECTURE.md     ← Dettagli tecnici e decisioni architetturali
```

---

## 🔧 Personalizzazione

### Cambiare TTL della cache

In `config.js`:
```js
window.AI_TREND_CONFIG = {
  cacheHours: 12,  // Aumenta se vuoi fetch meno frequenti
};
```

### Opzioni Star History

In `config.js`:
```js
window.AI_TREND_CONFIG = {
  realStarHistory: true,         // false = solo sparkline stimate
  starHistorySamplePoints: 8,    // campioni (≈ richieste API) per repo
  starHistoryCacheDays: 7,       // validità cache star history
};
```

### Aggiungere nuove query

In `index.html`, nella sezione `CATEGORIES`, aggiungi query all'array `queries` della categoria desiderata:
```js
{ id: 'ai-agents', queries: [
  '"ai agent" stars:>50',
  '"mia nuova query" topic:llm',   // ← aggiunta
]}
```

Le query usano la sintassi di [GitHub Search](https://docs.github.com/en/search-github/searching-on-github/searching-for-repositories).

---

## ⚠️ Note

- I **mini-grafici sparkline** mostrano la **crescita stelle reale** (modalità predefinita, richiede token GitHub). Senza token o in modalità "Stimato" mostrano una stima deterministica. L'indicatore su ogni card segnala `● reale` / `◐ parziale` (repo >40.000 stelle) / `○ stimato`.
- Usa il pulsante **★ Reale / ~ Stimato** nell'header per cambiare modalità; clicca **🔄 Refresh** per applicarla. La modalità reale fa ~8 richieste API per repo al primo refresh (poi usa la cache per `starHistoryCacheDays` giorni).
- Il **Trending Score** è un indice calcolato localmente: pesatura di stelle/giorno, recency, fork.
- I dati vengono **cachati in localStorage** del browser per `cacheHours` ore (default: 6).
