export interface RwandaAdministrativeAreaSpec {
  readonly canonicalCode: string;
  readonly label: string;
  readonly province: string;
  readonly centroidLatitude: number;
  readonly centroidLongitude: number;
  readonly legacyAliases: ReadonlyArray<string>;
}

/**
 * Canonical coarse administrative area catalog for Rwanda (district-level centroids only;
 * zero street-level or personal coordinates — DP-001, T-036, INTEGRATIONS.md §9).
 */
export const RWANDA_ADMINISTRATIVE_AREAS: ReadonlyArray<RwandaAdministrativeAreaSpec> = [
  {
    canonicalCode: 'RW-01-GASABO',
    label: 'Gasabo District, City of Kigali',
    province: 'City of Kigali',
    centroidLatitude: -1.9441,
    centroidLongitude: 30.0619,
    legacyAliases: ['RW-KGL-GASABO'],
  },
  {
    canonicalCode: 'RW-01-NYARUGENGE',
    label: 'Nyarugenge District, City of Kigali',
    province: 'City of Kigali',
    centroidLatitude: -1.9536,
    centroidLongitude: 30.0606,
    legacyAliases: ['RW-KGL-NYARUGENGE'],
  },
  {
    canonicalCode: 'RW-01-KICUKIRO',
    label: 'Kicukiro District, City of Kigali',
    province: 'City of Kigali',
    centroidLatitude: -1.9854,
    centroidLongitude: 30.1035,
    legacyAliases: ['RW-KGL-KICUKIRO'],
  },
  {
    canonicalCode: 'RW-02-RWAMAGANA',
    label: 'Rwamagana District, Eastern Province',
    province: 'Eastern Province',
    centroidLatitude: -1.9487,
    centroidLongitude: 30.4347,
    legacyAliases: ['RW-EAST-RWAMAGANA'],
  },
  {
    canonicalCode: 'RW-03-MUSANZE',
    label: 'Musanze District, Northern Province',
    province: 'Northern Province',
    centroidLatitude: -1.4998,
    centroidLongitude: 29.635,
    legacyAliases: ['RW-NORTH-MUSANZE'],
  },
  {
    canonicalCode: 'RW-04-RUBAVU',
    label: 'Rubavu District, Western Province',
    province: 'Western Province',
    centroidLatitude: -1.6763,
    centroidLongitude: 29.2608,
    legacyAliases: ['RW-WEST-RUBAVU'],
  },
  {
    canonicalCode: 'RW-05-HUYE',
    label: 'Huye District, Southern Province',
    province: 'Southern Province',
    centroidLatitude: -2.5967,
    centroidLongitude: 29.7394,
    legacyAliases: ['RW-SOUTH-HUYE'],
  },
] as const;

export const CANONICAL_RWANDA_AREA_CODES: ReadonlyArray<string> = RWANDA_ADMINISTRATIVE_AREAS.map(
  (area) => area.canonicalCode,
);

export const APPROVED_RWANDA_AREA_CODES: ReadonlyArray<string> =
  RWANDA_ADMINISTRATIVE_AREAS.flatMap((area) => [area.canonicalCode, ...area.legacyAliases]);

const AREA_BY_CODE = new Map<string, RwandaAdministrativeAreaSpec>();
for (const area of RWANDA_ADMINISTRATIVE_AREAS) {
  AREA_BY_CODE.set(area.canonicalCode, area);
  for (const alias of area.legacyAliases) {
    AREA_BY_CODE.set(alias, area);
  }
}

export function resolveRwandaAreaSpec(
  rawCode: string | null | undefined,
): RwandaAdministrativeAreaSpec | null {
  if (!rawCode) {
    return null;
  }
  const cleaned = rawCode.trim().toUpperCase();
  return AREA_BY_CODE.get(cleaned) ?? null;
}

export function normalizeRwandaAreaCode(rawCode: string | null | undefined): string | null {
  if (!rawCode) {
    return null;
  }
  const spec = resolveRwandaAreaSpec(rawCode);
  return spec ? spec.canonicalCode : rawCode.trim().toUpperCase();
}

export function getRwandaAreaQueryVariants(rawCode: string): string[] {
  const spec = resolveRwandaAreaSpec(rawCode);
  if (!spec) {
    return [rawCode.trim().toUpperCase()];
  }
  return [spec.canonicalCode, ...spec.legacyAliases];
}
