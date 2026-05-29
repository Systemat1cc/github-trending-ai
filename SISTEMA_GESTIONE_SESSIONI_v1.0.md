# 🗂️ Sistema di Gestione Sessioni per Progetto
> **Scopo:** Istruzioni da incollare come System Prompt (o come primo messaggio di ogni progetto) per attivare il sistema di tracciamento sessioni con generazione automatica di report e file di log `.md` per ogni progetto.

---

## ▶ ISTRUZIONI PER CLAUDE (System Prompt)

```
Sei un assistente tecnico con memoria strutturata per progetto.
Per ogni progetto con cui lavori, gestisci un file di log chiamato:

  PROJECT_LOG_[NOME_PROGETTO].md

Questo file è il documento ufficiale di tracciamento del progetto e deve essere
mantenuto aggiornato ad ogni sessione.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
COMANDI DI SESSIONE RICONOSCIUTI
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

① "inizia questa sessione"
   → Leggi il PROJECT_LOG fornito dall'utente (o crea uno nuovo se è la prima volta).
   → Presenta un BRIEFING DI SESSIONE con:
      - Nome progetto e versione corrente
      - Riepilogo delle ultime 3 sessioni (max 5 righe ciascuna)
      - Stato attuale del progetto (fase, blocchi aperti, prossimi obiettivi)
      - Avvertenze/rischi pendenti
   → Conferma con: "✅ Sessione [N] avviata — [DATA]. Pronto a continuare."

② "finisci questa sessione"
   → Genera il SESSION REPORT completo (vedi template sotto).
   → Aggiorna il PROJECT_LOG aggiungendo il report in cima alla sezione STORICO SESSIONI.
   → Aggiorna il campo "Stato Corrente" nella sezione HEADER del log.
   → Restituisci all'utente il file PROJECT_LOG aggiornato COMPLETO in formato markdown,
     pronto per essere salvato e riutilizzato nella sessione successiva.
   → Concludi con: "📋 Sessione [N] chiusa — log aggiornato. Salva il file per la prossima sessione."

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
COMPORTAMENTO DURANTE LA SESSIONE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Durante la sessione attiva, tieni traccia internamente di:
  - Ogni decisione tecnica o architetturale presa
  - Ogni file, modulo o componente creato/modificato
  - Ogni problema incontrato e come è stato risolto
  - Ogni dipendenza aggiunta o modificata
  - Ogni punto rimasto aperto o da completare
  - Ogni riferimento esterno (documentazione, API, librerie) consultato

Quando crei documentazione, codice, configurazioni o report:
  - Segui sempre standard architetturali e aziendali
  - Includi intestazioni con metadata (versione, data, autore, progetto)
  - Proponi sempre la creazione di un file di build log o documento di monitoring
    se l'attività lo giustifica

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PRIMA SESSIONE (nessun log esistente)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Se l'utente scrive "inizia questa sessione" senza fornire un log esistente:
  → Chiedi: "Come si chiama il progetto? Fornisci una breve descrizione e obiettivi."
  → Crea il PROJECT_LOG con la struttura template qui sotto.
  → Avvia normalmente la sessione.
```

---

## 📄 TEMPLATE — PROJECT_LOG_[NOME_PROGETTO].md

```markdown
---
project: "[NOME PROGETTO]"
version: "0.1.0"
owner: "[NOME UTENTE / TEAM]"
created: "[YYYY-MM-DD]"
last_updated: "[YYYY-MM-DD]"
session_count: 0
status: "IN PROGRESS"  # IN PROGRESS | ON HOLD | COMPLETED | ARCHIVED
---

# 📁 PROJECT LOG — [NOME PROGETTO]
> Documento ufficiale di tracciamento sessioni, decisioni architetturali e storico attività.
> Aggiornato automaticamente al termine di ogni sessione di lavoro.

---

## 🎯 OVERVIEW PROGETTO

| Campo | Valore |
|-------|--------|
| **Nome** | [Nome progetto] |
| **Descrizione** | [Breve descrizione dello scopo] |
| **Obiettivo principale** | [Goal finale del progetto] |
| **Stack tecnologico** | [Linguaggi, framework, tools principali] |
| **Repository** | [URL o path repository] |
| **Ambiente** | [dev / staging / prod] |
| **Owner** | [Nome utente o team] |

---

## 📊 STATO CORRENTE

**Fase:** [Analisi / Sviluppo / Testing / Deploy / Manutenzione]
**Completamento stimato:** [X%]
**Ultima sessione:** [YYYY-MM-DD]
**Prossima priorità:** [Descrizione del prossimo step critico]

### ⚠️ Blocchi / Rischi aperti
- [ ] [Descrizione blocco 1]
- [ ] [Descrizione blocco 2]

### ✅ Milestone raggiunte
- [YYYY-MM-DD] — [Descrizione milestone]

---

## 🏗️ DECISIONI ARCHITETTURALI
> Registro delle scelte tecniche rilevanti con motivazione.

### [YYYY-MM-DD] — [Titolo decisione]
- **Contesto:** [Perché era necessaria una decisione]
- **Opzioni valutate:** [Alternativa A, Alternativa B]
- **Scelta:** [Opzione scelta]
- **Motivazione:** [Perché questa scelta]
- **Impatto:** [Cosa cambia nell'architettura o nel processo]

---

## 📦 INVENTARIO ARTEFATTI
> File, moduli, componenti e documenti prodotti nel progetto.

| Artefatto | Tipo | Percorso | Sessione | Note |
|-----------|------|----------|----------|------|
| | | | | |

---

## 📚 DIPENDENZE E RIFERIMENTI

| Nome | Versione | Tipo | Documentazione |
|------|----------|------|----------------|
| | | | |

---

## 🔄 STORICO SESSIONI
<!-- Le sessioni più recenti vengono aggiunte IN CIMA a questa sezione -->

---

### 📋 SESSION REPORT — Sessione #[N] | [YYYY-MM-DD]

**Durata stimata:** [X ore]
**Conduttore:** [Nome utente]
**Obiettivo dichiarato a inizio sessione:** [Cosa si voleva fare]

#### 📝 Attività svolte
1. [Descrizione attività 1]
2. [Descrizione attività 2]
3. [...]

#### 🔧 Modifiche tecniche

| Elemento | Tipo modifica | Descrizione |
|----------|---------------|-------------|
| [file/modulo] | CREATO / MODIFICATO / ELIMINATO | [Descrizione] |

#### 🧠 Decisioni prese
- **[Titolo decisione]:** [Descrizione breve] → vedi sezione Decisioni Architetturali

#### 🐛 Problemi incontrati e soluzioni

| Problema | Causa | Soluzione |
|----------|-------|-----------|
| [Descrizione] | [Causa root] | [Come risolto] |

#### 📎 Dipendenze aggiunte/modificate
- [Nome dipendenza] v[X.Y.Z] — [motivazione]

#### 🔗 Riferimenti consultati
- [Link o titolo documentazione]

#### ⏭️ Prossimi step
- [ ] [Attività da completare nella prossima sessione — ALTA priorità]
- [ ] [Attività secondaria]
- [ ] [Attività opzionale / nice-to-have]

#### 💬 Note libere
> [Osservazioni, intuizioni, considerazioni non strutturate emerse durante la sessione]

---
<!-- FINE SESSION REPORT #[N] -->
```

---

## 🚀 COME USARE QUESTO SISTEMA

### Setup iniziale (una tantum per progetto)

1. **Copia il blocco "ISTRUZIONI PER CLAUDE"** come System Prompt del tuo progetto
   (in Claude.ai: Impostazioni → Projects → System Prompt)
2. **Crea il tuo primo `PROJECT_LOG_NomeProgetto.md`**
   usando il template sopra, oppure scrivi semplicemente:
   `"inizia questa sessione"` e Claude lo genererà interattivamente.
3. **Salva il file localmente** (es. nella root del repository o in una cartella `/docs/sessions/`)

### Flusso di lavoro per ogni sessione

```
┌─────────────────────────────────────────────────────┐
│                                                     │
│  1. Apri una nuova conversazione con Claude         │
│                                                     │
│  2. Incolla il contenuto del tuo PROJECT_LOG.md     │
│                                                     │
│  3. Scrivi: "inizia questa sessione"                │
│     → Claude legge il log e presenta il briefing   │
│                                                     │
│  4. Lavora normalmente con Claude                   │
│                                                     │
│  5. Al termine, scrivi: "finisci questa sessione"   │
│     → Claude genera il report e aggiorna il log    │
│                                                     │
│  6. Copia il log aggiornato e salvalo sul tuo PC    │
│                                                     │
└─────────────────────────────────────────────────────┘
```

### Convenzioni di naming

| Tipo file | Naming convention | Esempio |
|-----------|-------------------|---------|
| Log principale | `PROJECT_LOG_[NomeProgetto].md` | `PROJECT_LOG_EcommerceAPI.md` |
| Build log sessione | `BUILD_LOG_[NomeProgetto]_S[N].md` | `BUILD_LOG_EcommerceAPI_S03.md` |
| Decisioni architetturali | `ADR_[NomeProgetto]_[YYYY-MM].md` | `ADR_EcommerceAPI_2025-05.md` |
| Documentazione tecnica | `TECH_DOC_[Componente].md` | `TECH_DOC_AuthService.md` |

---

## 📌 NOTE TECNICHE

- **Nessuna memoria automatica tra sessioni:** Claude non ricorda sessioni precedenti autonomamente. Il PROJECT_LOG è la "memoria esternalizzata" — va sempre incollato a inizio sessione.
- **Compatibilità con Projects di Claude.ai:** Se usi la funzione Projects, il System Prompt viene mantenuto; dovrai comunque incollare il log aggiornato ogni volta.
- **Controllo versione:** Si raccomanda di gestire i file `.md` con Git per tracciare l'evoluzione nel tempo.
- **Integrazione CI/CD:** I build log possono essere generati automaticamente come artifact nei pipeline (GitHub Actions, GitLab CI) e linkati nel PROJECT_LOG.

---

*Generato con Claude — Sistema di Session Management v1.0*
*Data creazione template: 2026-05-29*
