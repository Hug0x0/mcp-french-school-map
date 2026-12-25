export type FetchJson = <T>(url: string, timeoutMs?: number) => Promise<T>;
export type Row = Record<string, unknown>;

/** Quotes a text for an Opendatasoft query. A doubled quote is refused by the API: it needs a backslash. */
export function quote(value: string): string {
  return `'${value.replace(/[\\']/g, '\\$&')}'`;
}

export function records(portal: string, dataset: string, params: Record<string, string | number | undefined>): string {
  const url = new URL(`${portal}/api/explore/v2.1/catalog/datasets/${dataset}/records`);
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  return url.toString();
}

export interface Point { lat: number; lon: number; label?: string }

export async function locate(place: { address?: string; lat?: number; lon?: number }, fetchJson: FetchJson): Promise<Point> {
  if (place.lat !== undefined && place.lon !== undefined) return { lat: place.lat, lon: place.lon };
  if (!place.address) throw new Error('Give an address, or both lat and lon.');
  const url = new URL('https://data.geopf.fr/geocodage/search');
  url.searchParams.set('q', place.address);
  url.searchParams.set('limit', '1');
  const { features } = await fetchJson<{ features?: Array<{ geometry: { coordinates: [number, number] }; properties: Row }> }>(url.toString());
  const best = features?.[0];
  if (!best) throw new Error(`Address not found: ${place.address}`);
  return { lon: best.geometry.coordinates[0], lat: best.geometry.coordinates[1], label: String(best.properties.label ?? '') };
}

const EDUCATION = 'https://data.education.gouv.fr';
export const LEVELS = { primary: 'Ecole', college: 'Collège', lycee: 'Lycée' } as const;
export type Level = keyof typeof LEVELS;

const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

async function latest(dataset: string, yearField: string, uais: string[], fetchJson: FetchJson): Promise<Map<string, Row>> {
  const { results } = await fetchJson<{ results: Row[] }>(records(EDUCATION, dataset, {
    where: `uai in (${uais.map(quote).join(',')})`, order_by: `${yearField} desc`, limit: 100,
  }));
  const byUai = new Map<string, Row>();
  for (const row of results) if (!byUai.has(String(row.uai))) byUai.set(String(row.uai), row);
  return byUai;
}

const lyceeResults = (row: Row) => ({
  year: row.annee, candidates: num(row.presents_total), pass_rate_percent: num(row.taux_reu_total), pass_rate_added_value: num(row.va_reu_total),
  honours_percent: num(row.taux_men_total), from_first_year_to_diploma_percent: num(row.taux_acces_2nde), access_added_value: num(row.va_acces_2nde),
});

/** Lycées are compared with lycées of the same kind. */
function nationalAverage(row: Row): number | null {
  const kind = { LEGT: 'legt', LPO: 'lpo', LP: 'lp' }[String(row.type_de_lycee)];
  return num(row.ips_national ?? (kind && row[`ips_national_${kind}`]));
}

/** Social index and exam results of each school, for the levels that publish them. */
export async function results(uais: string[], fetchJson: FetchJson) {
  const missing: string[] = [];
  const safe = async (label: string, dataset: string, yearField: string) => {
    try { return await latest(dataset, yearField, uais, fetchJson); } catch { missing.push(label); return new Map<string, Row>(); }
  };
  const [primary, college, lycee, brevet, general, professional] = await Promise.all([
    safe('primary social index', 'fr-en-ips-ecoles-ap2022', 'rentree_scolaire'),
    safe('college social index', 'fr-en-ips-colleges-ap2023', 'rentree_scolaire'),
    safe('lycee social index', 'fr-en-ips-lycees-ap2023', 'rentree_scolaire'),
    safe('brevet results', 'fr-en-indicateurs-valeur-ajoutee-colleges', 'session'),
    safe('general and technological baccalaureate results', 'fr-en-indicateurs-de-resultat-des-lycees-gt_v2', 'annee'),
    safe('professional baccalaureate results', 'fr-en-indicateurs-de-resultat-des-lycees-pro_v2', 'annee'),
  ]);
  const byUai = new Map(uais.map((uai) => {
    const social = primary.get(uai) ?? college.get(uai) ?? lycee.get(uai);
    const exam = brevet.get(uai);
    const gt = general.get(uai);
    const pro = professional.get(uai);
    return [uai, {
      social_position_index: social ? { school_year: social.rentree_scolaire, value: num(social.ips ?? social.ips_etab), national_average: nationalAverage(social) } : null,
      ...(exam && { brevet: { year: exam.session, candidates: num(exam.nb_candidats_g), pass_rate_percent: num(exam.taux_de_reussite_g), pass_rate_added_value: num(exam.va_du_taux_de_reussite_g), written_mark_out_of_20: num(exam.note_a_l_ecrit_g) } }),
      ...(gt && { general_technological_baccalaureate: lyceeResults(gt) }),
      ...(pro && { professional_baccalaureate: lyceeResults(pro) }),
    }] as const;
  }));
  return { byUai, missing };
}

export const RESULTS_NOTE = 'Added value compares results with those expected given the pupils: above 0 is better than expected. The social index describes pupils\' background, not teaching quality. Primary schools publish no results.';

const FIELDS = 'identifiant_de_l_etablissement,nom_etablissement,type_etablissement,statut_public_prive,adresse_1,code_postal,nom_commune,telephone,web,restauration,hebergement,ulis,section_internationale,section_europeenne,section_sport,position';

function school(row: Row) {
  const yes = (field: string) => (row[field] === null || row[field] === undefined ? null : Number(row[field]) === 1);
  return {
    uai: String(row.identifiant_de_l_etablissement), name: row.nom_etablissement, type: row.type_etablissement, sector: row.statut_public_prive,
    address: [row.adresse_1, row.code_postal, row.nom_commune].filter(Boolean).join(', '), phone: row.telephone, website: row.web,
    canteen: yes('restauration'), boarding: yes('hebergement'), ulis: yes('ulis'),
    international_section: yes('section_internationale'), european_section: yes('section_europeenne'), sport_section: yes('section_sport'),
  };
}

export async function nearby(search: { address?: string; lat?: number; lon?: number; radius_km: number; level?: Level; sector?: 'public' | 'private'; limit: number }, fetchJson: FetchJson) {
  const point = await locate(search, fetchJson);
  const geom = `geom'POINT(${point.lon} ${point.lat})'`;
  const types = search.level ? [LEVELS[search.level]] : Object.values(LEVELS);
  const where = [
    `within_distance(position,${geom},${search.radius_km}km)`, `etat='OUVERT'`, `type_etablissement in (${types.map(quote).join(',')})`,
    search.sector && `statut_public_prive='${search.sector === 'public' ? 'Public' : 'Privé'}'`,
  ].filter(Boolean).join(' and ');
  const { total_count, results: rows } = await fetchJson<{ total_count: number; results: Row[] }>(records(EDUCATION, 'fr-en-annuaire-education', {
    select: `${FIELDS},distance(position,${geom}) as distance`, where, order_by: 'distance', limit: search.limit,
  }));
  const schools = rows.map((r) => ({ ...school(r), distance_m: Math.round(num(r.distance) ?? 0) }));
  const extra = schools.length ? await results(schools.map((s) => s.uai), fetchJson) : { byUai: new Map(), missing: [] };
  return {
    searched_from: point, total_count,
    schools: schools.map((s) => ({ ...s, ...extra.byUai.get(s.uai) })),
    ...(extra.missing.length && { unavailable: extra.missing }),
    note: `${RESULTS_NOTE} Distance is a straight line. Public schools assign pupils by catchment area: check with the town hall or the académie.`,
    source: `${EDUCATION}/`,
  };
}

export async function compare(uais: string[], fetchJson: FetchJson) {
  const wanted = [...new Set(uais.map((u) => u.trim().toUpperCase()))];
  const [{ results: rows }, extra] = await Promise.all([
    fetchJson<{ results: Row[] }>(records(EDUCATION, 'fr-en-annuaire-education', {
      select: FIELDS, where: `identifiant_de_l_etablissement in (${wanted.map(quote).join(',')})`, limit: 100,
    })),
    results(wanted, fetchJson),
  ]);
  const found = new Map(rows.map((r) => [String(r.identifiant_de_l_etablissement), school(r)]));
  return {
    schools: wanted.filter((u) => found.has(u)).map((u) => ({ ...found.get(u), ...extra.byUai.get(u) })),
    ...(wanted.some((u) => !found.has(u)) && { not_found: wanted.filter((u) => !found.has(u)) }),
    ...(extra.missing.length && { unavailable: extra.missing }),
    note: RESULTS_NOTE,
    source: `${EDUCATION}/`,
  };
}
