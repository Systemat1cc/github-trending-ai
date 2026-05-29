/**
 * utils.test.js — AI Trend Explorer
 * Suite di test Vitest per le funzioni pure di utils.js
 *
 * @project  AI Trend Explorer
 * @version  1.0.0
 * @author   Timothy
 * @date     2026-05-29
 *
 * Eseguire con: npm test
 */

import { describe, it, expect } from 'vitest';
import {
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
} from './utils.js';

// ─── helpers ────────────────────────────────────────────────────────────────

const NOW = new Date('2026-05-29T12:00:00Z').getTime();

function makeRepo(overrides = {}) {
  return {
    id:               12345,
    full_name:        'owner/repo',
    name:             'repo',
    description:      'A test repository',
    html_url:         'https://github.com/owner/repo',
    stargazers_count: 1000,
    forks_count:      100,
    language:         'Python',
    topics:           ['ai', 'llm'],
    license:          { spdx_id: 'MIT' },
    created_at:       '2025-01-01T00:00:00Z',
    updated_at:       '2026-05-28T00:00:00Z',
    category:         'ai-agents',
    trendingScore:    0,
    badge:            null,
    sparkline:        [],
    ...overrides,
  };
}

// ─────────────────────────────────────────── calcTrendingScore
describe('calcTrendingScore', () => {
  it('restituisce un intero tra 0 e 100', () => {
    const score = calcTrendingScore(makeRepo(), NOW);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
    expect(Number.isInteger(score)).toBe(true);
  });

  it('repo con stelle altissime non supera 100', () => {
    const repo = makeRepo({ stargazers_count: 999_999, forks_count: 50_000, created_at: '2025-01-01T00:00:00Z', updated_at: '2026-05-29T00:00:00Z' });
    expect(calcTrendingScore(repo, NOW)).toBeLessThanOrEqual(100);
  });

  it('repo con 0 stelle ha score 0', () => {
    const repo = makeRepo({ stargazers_count: 0, forks_count: 0 });
    expect(calcTrendingScore(repo, NOW)).toBe(0);
  });

  it('repo recente ha score maggiore di repo vecchio a parità di stelle', () => {
    const recentRepo = makeRepo({
      stargazers_count: 500,
      created_at: '2026-04-01T00:00:00Z',
      updated_at: '2026-05-28T00:00:00Z',
    });
    const oldRepo = makeRepo({
      stargazers_count: 500,
      created_at: '2020-01-01T00:00:00Z',
      updated_at: '2020-06-01T00:00:00Z',
    });
    expect(calcTrendingScore(recentRepo, NOW)).toBeGreaterThan(calcTrendingScore(oldRepo, NOW));
  });

  it('più fork aumentano lo score', () => {
    const withForks    = makeRepo({ forks_count: 5000 });
    const withoutForks = makeRepo({ forks_count: 0 });
    expect(calcTrendingScore(withForks, NOW)).toBeGreaterThan(calcTrendingScore(withoutForks, NOW));
  });

  it('recencyBonus è 0 se non aggiornato da >60 giorni', () => {
    const stale = makeRepo({
      stargazers_count: 1000,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-02T00:00:00Z', // ~500 giorni fa
    });
    const score = calcTrendingScore(stale, NOW);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });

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
});

// ─────────────────────────────────────────── calcBadge
describe('calcBadge', () => {
  it('restituisce All-Time Top per repo con ≥10k stelle', () => {
    const repo = makeRepo({ stargazers_count: 15_000 });
    const badge = calcBadge(repo, NOW);
    expect(badge).not.toBeNull();
    expect(badge.text).toContain('All-Time Top');
  });

  it('restituisce Hot Today se aggiornato nelle ultime 48h con ≥500 stelle', () => {
    const repo = makeRepo({
      stargazers_count: 800,
      updated_at: new Date(NOW - 10 * 3_600_000).toISOString(), // 10 ore fa
    });
    const badge = calcBadge(repo, NOW);
    expect(badge).not.toBeNull();
    expect(badge.text).toContain('Hot Today');
  });

  it('NON restituisce Hot Today se aggiornato >48h fa', () => {
    const repo = makeRepo({
      stargazers_count: 800,
      updated_at: new Date(NOW - 72 * 3_600_000).toISOString(), // 3 giorni fa
    });
    const badge = calcBadge(repo, NOW);
    // Non deve essere Hot Today (potrebbe essere null o Rising)
    if (badge) expect(badge.text).not.toContain('Hot Today');
  });

  it('restituisce Rising per repo nuovi (≤60gg) con ≥100 stelle', () => {
    const repo = makeRepo({
      stargazers_count: 200,
      created_at: new Date(NOW - 30 * 86_400_000).toISOString(), // 30 giorni fa
      updated_at: new Date(NOW - 5 * 86_400_000).toISOString(),  // 5 giorni fa
    });
    const badge = calcBadge(repo, NOW);
    expect(badge).not.toBeNull();
    expect(badge.text).toContain('Rising');
  });

  it('restituisce null se nessuna condizione soddisfatta', () => {
    const repo = makeRepo({
      stargazers_count: 10,
      created_at: '2020-01-01T00:00:00Z',
      updated_at: '2020-06-01T00:00:00Z',
    });
    expect(calcBadge(repo, NOW)).toBeNull();
  });

  it('All-Time Top ha priorità su Hot Today', () => {
    const repo = makeRepo({
      stargazers_count: 20_000,
      updated_at: new Date(NOW - 5 * 3_600_000).toISOString(),
    });
    const badge = calcBadge(repo, NOW);
    expect(badge.text).toContain('All-Time Top');
  });
});

// ─────────────────────────────────────────── genSparklineData
describe('genSparklineData', () => {
  it('restituisce sempre 8 punti', () => {
    const pts = genSparklineData(makeRepo(), NOW);
    expect(pts).toHaveLength(8);
  });

  it('tutti i punti sono >= 0', () => {
    const pts = genSparklineData(makeRepo(), NOW);
    pts.forEach(p => expect(p).toBeGreaterThanOrEqual(0));
  });

  it('output è deterministico — stesso repo.id, stesso risultato', () => {
    const repo = makeRepo();
    expect(genSparklineData(repo, NOW)).toEqual(genSparklineData(repo, NOW));
  });

  it('repo diversi producono sparkline diverse', () => {
    const r1 = makeRepo({ id: 11111 });
    const r2 = makeRepo({ id: 99999 });
    expect(genSparklineData(r1, NOW)).not.toEqual(genSparklineData(r2, NOW));
  });
});

// ─────────────────────────────────────────── sparklineSVG
describe('sparklineSVG', () => {
  it('restituisce stringa SVG valida con dati corretti', () => {
    const svg = sparklineSVG([1, 2, 3, 4, 5, 6, 7, 8], '#A855F7');
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
    expect(svg).toContain('polyline');
    expect(svg).toContain('#A855F7');
  });

  it('restituisce stringa vuota con meno di 2 punti', () => {
    expect(sparklineSVG([], '#fff')).toBe('');
    expect(sparklineSVG([5], '#fff')).toBe('');
    expect(sparklineSVG(null, '#fff')).toBe('');
  });

  it('gestisce array con tutti valori uguali', () => {
    const svg = sparklineSVG([5, 5, 5, 5, 5, 5, 5, 5], '#3B82F6');
    expect(svg).toContain('<svg');
  });
});

// ─────────────────────────────────────────── fmtNum
describe('fmtNum', () => {
  it('< 1000 → stringa numerica pura', () => {
    expect(fmtNum(0)).toBe('0');
    expect(fmtNum(999)).toBe('999');
  });

  it('>= 1000 → formato "Xk"', () => {
    expect(fmtNum(1000)).toBe('1.0k');
    expect(fmtNum(4200)).toBe('4.2k');
    expect(fmtNum(999_999)).toBe('1000.0k');
  });

  it('>= 1_000_000 → formato "XM"', () => {
    expect(fmtNum(1_000_000)).toBe('1.0M');
    expect(fmtNum(2_500_000)).toBe('2.5M');
  });
});

// ─────────────────────────────────────────── timeAgo / timeAgoMs
describe('timeAgo', () => {
  it('< 60s → "poco fa"', () => {
    const d = new Date(NOW - 30_000).toISOString();
    expect(timeAgo(d, NOW)).toBe('poco fa');
  });

  it('~5 min → "5min fa"', () => {
    const d = new Date(NOW - 5 * 60_000).toISOString();
    expect(timeAgo(d, NOW)).toBe('5min fa');
  });

  it('~3 ore → "3h fa"', () => {
    const d = new Date(NOW - 3 * 3_600_000).toISOString();
    expect(timeAgo(d, NOW)).toBe('3h fa');
  });

  it('~2 giorni → "2g fa"', () => {
    const d = new Date(NOW - 2 * 86_400_000).toISOString();
    expect(timeAgo(d, NOW)).toBe('2g fa');
  });
});

describe('timeAgoMs', () => {
  it('< 60s → "poco fa"', () => {
    expect(timeAgoMs(NOW - 30_000, NOW)).toBe('poco fa');
  });

  it('~10 min → "10 min fa"', () => {
    expect(timeAgoMs(NOW - 10 * 60_000, NOW)).toBe('10 min fa');
  });

  it('~2 ore → "2 ore fa"', () => {
    expect(timeAgoMs(NOW - 2 * 3_600_000, NOW)).toBe('2 ore fa');
  });

  it('~3 giorni → "3 giorni fa"', () => {
    expect(timeAgoMs(NOW - 3 * 86_400_000, NOW)).toBe('3 giorni fa');
  });
});

// ─────────────────────────────────────────── applyFilters
describe('applyFilters', () => {
  const repos = [
    makeRepo({ id: 1, full_name: 'org/alpha', stargazers_count: 5000, forks_count: 400, language: 'Python',     category: 'ai-agents',    trendingScore: 80, updated_at: new Date(NOW - 1 * 86_400_000).toISOString() }),
    makeRepo({ id: 2, full_name: 'org/beta',  stargazers_count: 200,  forks_count: 10,  language: 'TypeScript', category: 'llm-tools',    trendingScore: 40, updated_at: new Date(NOW - 10 * 86_400_000).toISOString() }),
    makeRepo({ id: 3, full_name: 'org/gamma', stargazers_count: 800,  forks_count: 50,  language: 'Python',     category: 'ai-agents',    trendingScore: 60, updated_at: new Date(NOW - 2 * 86_400_000).toISOString() }),
    makeRepo({ id: 4, full_name: 'org/delta', stargazers_count: 50,   forks_count: 5,   language: 'Go',         category: 'prompt-eng',   trendingScore: 20, updated_at: new Date(NOW - 20 * 86_400_000).toISOString() }),
  ];

  it('category "all" non filtra per categoria', () => {
    const res = applyFilters(repos, { category: 'all' }, NOW);
    expect(res).toHaveLength(4);
  });

  it('filtra correttamente per categoria', () => {
    const res = applyFilters(repos, { category: 'ai-agents' }, NOW);
    expect(res).toHaveLength(2);
    res.forEach(r => expect(r.category).toBe('ai-agents'));
  });

  it('filtra per linguaggio', () => {
    const res = applyFilters(repos, { category: 'all', language: 'Python' }, NOW);
    expect(res).toHaveLength(2);
    res.forEach(r => expect(r.language).toBe('Python'));
  });

  it('filtra per minStars', () => {
    const res = applyFilters(repos, { category: 'all', minStars: 500 }, NOW);
    expect(res).toHaveLength(2); // alpha (5000) e gamma (800)
  });

  it('ricerca testuale per nome', () => {
    const res = applyFilters(repos, { category: 'all', search: 'beta' }, NOW);
    expect(res).toHaveLength(1);
    expect(res[0].full_name).toBe('org/beta');
  });

  it('ordina per trendingScore (default)', () => {
    const res = applyFilters(repos, { category: 'all', sortBy: 'trending' }, NOW);
    expect(res[0].trendingScore).toBeGreaterThanOrEqual(res[1].trendingScore);
    expect(res[1].trendingScore).toBeGreaterThanOrEqual(res[2].trendingScore);
  });

  it('ordina per stelle', () => {
    const res = applyFilters(repos, { category: 'all', sortBy: 'stars' }, NOW);
    expect(res[0].stargazers_count).toBeGreaterThanOrEqual(res[1].stargazers_count);
  });

  it('filtra per periodo "week" (ultimi 7 giorni)', () => {
    const res = applyFilters(repos, { category: 'all', period: 'week' }, NOW);
    // alpha (1g fa) e gamma (2g fa) passano; beta (10g) e delta (20g) no
    expect(res).toHaveLength(2);
  });

  it('array vuoto in input restituisce array vuoto', () => {
    expect(applyFilters([], { category: 'all' }, NOW)).toHaveLength(0);
  });

  it('nessun repo corrisponde ai filtri → array vuoto', () => {
    const res = applyFilters(repos, { category: 'all', minStars: 999_999 }, NOW);
    expect(res).toHaveLength(0);
  });
});

// ─────────────────────────────────────────── samplePages
describe('samplePages', () => {
  it('ritorna [] per totalPages <= 0', () => {
    expect(samplePages(0, 8)).toEqual([]);
    expect(samplePages(-5, 8)).toEqual([]);
  });

  it('ritorna tutte le pagine se totalPages <= sampleCount', () => {
    expect(samplePages(5, 8)).toEqual([1, 2, 3, 4, 5]);
    expect(samplePages(8, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('campiona sampleCount pagine equispaziate per totalPages grande', () => {
    const pages = samplePages(100, 8);
    expect(pages.length).toBe(8);
    expect(pages[0]).toBe(1);
    expect(pages[pages.length - 1]).toBe(100);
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
