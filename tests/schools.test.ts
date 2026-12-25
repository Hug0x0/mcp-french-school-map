import { describe, expect, it } from 'vitest';
import { compare, nearby, type FetchJson } from '../src/schools.js';

const reply = (handler: (url: URL) => unknown): FetchJson => async <T>(url: string) => handler(new URL(url)) as T;
const school = { identifiant_de_l_etablissement: '0740003B', nom_etablissement: 'Lycée Berthollet', type_etablissement: 'Lycée', hebergement: 1, ulis: 0 };

describe('schools', () => {
  it('keeps the latest year, compares with similar lycées, and lists unknown schools', async () => {
    const result = await compare(['0740003b', '9999999Z'], reply((url) => {
      if (url.pathname.includes('annuaire')) return { results: [school] };
      if (url.pathname.includes('ips-lycees')) return { results: [{ uai: '0740003B', rentree_scolaire: '2025-2026', type_de_lycee: 'LEGT', ips_etab: '136.5', ips_national_legt: 120.2 }] };
      if (url.pathname.includes('lycees-gt_v2')) return { results: [{ uai: '0740003B', annee: '2025', taux_reu_total: 98, va_reu_total: 0 }, { uai: '0740003B', annee: '2024', taux_reu_total: 90 }] };
      return { results: [] };
    }));
    expect(result.schools[0]).toMatchObject({
      uai: '0740003B', boarding: true, ulis: false,
      social_position_index: { value: 136.5, national_average: 120.2 },
      general_technological_baccalaureate: { year: '2025', pass_rate_percent: 98, pass_rate_added_value: 0 },
    });
    expect(result.not_found).toEqual(['9999999Z']);
  });

  it('still lists schools when results are unavailable', async () => {
    const result = await nearby({ lat: 45.9, lon: 6.1, radius_km: 2, level: 'lycee', limit: 5 }, reply((url) => {
      if (url.pathname.includes('annuaire')) return { total_count: 1, results: [{ ...school, distance: 122.6 }] };
      throw new Error('down');
    }));
    expect(result.schools[0]).toMatchObject({ uai: '0740003B', distance_m: 123, social_position_index: null });
    expect(result.unavailable).toHaveLength(6);
  });

  it('needs a place', async () => {
    await expect(nearby({ radius_km: 1, limit: 1 }, reply(() => ({})))).rejects.toThrow(/address/);
  });
});
