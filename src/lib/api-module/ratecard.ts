// FILE: src/lib/api-module/ratecard.ts
// Rate card: CPI by region x IR band x LOI band (copied from PanelIQ as a starting point).

export type RateCard = {
  name: string;
  loadedAt: string;
  currency: string;
  validUntil: string;
  b2bPremiumPct: number;
  enforceFloor: boolean;
  irBands: Array<[number, number]>;
  loiBands: Array<[number, number]>;
  regions: string[];
  /** region -> rows (IR bands) x columns (LOI bands) */
  grids: Record<string, number[][]>;
  /** country code -> region; missing = price on request */
  countryRegion: Record<string, string>;
};

export const DEFAULT_RATE_CARD: RateCard = {
  "name": "PanelIQ (Feb)",
  "loadedAt": "2026-11-08",
  "currency": "USD",
  "validUntil": "",
  "b2bPremiumPct": 0,
  "enforceFloor": false,
  "irBands": [
    [
      1,
      2
    ],
    [
      2.1,
      4.9
    ],
    [
      5,
      9.9
    ],
    [
      10,
      14.9
    ],
    [
      15,
      19.9
    ],
    [
      20,
      29.9
    ],
    [
      30,
      59.9
    ],
    [
      60,
      79.9
    ],
    [
      80,
      100
    ]
  ],
  "loiBands": [
    [
      0,
      4
    ],
    [
      5,
      9
    ],
    [
      10,
      14
    ],
    [
      15,
      20
    ],
    [
      20,
      25
    ],
    [
      25,
      30
    ],
    [
      30,
      40
    ],
    [
      41,
      44
    ],
    [
      45,
      50
    ]
  ],
  "regions": [
    "USA/CA",
    "LATAM",
    "EU5",
    "UAE",
    "Nordics + ROEU",
    "APAC"
  ],
  "grids": {
    "USA/CA": [
      [
        6.0,
        6.25,
        6.5,
        6.75,
        7.0,
        8.0,
        15.0,
        17.0,
        19.0
      ],
      [
        5.5,
        5.75,
        6.0,
        6.25,
        6.5,
        7.5,
        12.0,
        14.0,
        15.0
      ],
      [
        5.0,
        5.25,
        5.5,
        5.75,
        6.0,
        7.0,
        8.0,
        9.0,
        10.0
      ],
      [
        3.25,
        3.5,
        3.75,
        4.0,
        4.25,
        5.25,
        6.25,
        7.25,
        8.25
      ],
      [
        3.0,
        3.25,
        3.5,
        3.75,
        4.0,
        5.0,
        6.0,
        7.0,
        8.0
      ],
      [
        2.5,
        2.75,
        3.0,
        3.25,
        3.5,
        4.5,
        5.5,
        6.5,
        7.5
      ],
      [
        2.0,
        2.25,
        2.5,
        2.75,
        3.0,
        4.0,
        5.0,
        6.0,
        7.0
      ],
      [
        1.5,
        1.75,
        2.0,
        2.25,
        2.5,
        3.5,
        4.5,
        5.5,
        6.5
      ],
      [
        1.0,
        1.25,
        1.5,
        1.75,
        2.0,
        3.0,
        4.0,
        5.0,
        6.0
      ]
    ],
    "LATAM": [
      [
        12.5,
        12.75,
        13.0,
        13.25,
        13.5,
        14.5,
        16.5,
        18.5,
        20.5
      ],
      [
        9.5,
        9.75,
        10.0,
        10.25,
        10.5,
        11.5,
        13.5,
        15.5,
        17.5
      ],
      [
        5.5,
        5.75,
        6.0,
        6.25,
        6.5,
        7.5,
        8.5,
        9.5,
        10.5
      ],
      [
        4.5,
        4.75,
        5.0,
        5.25,
        5.5,
        6.5,
        7.5,
        8.5,
        9.5
      ],
      [
        4.0,
        4.25,
        4.5,
        4.75,
        5.0,
        6.0,
        7.0,
        8.0,
        9.0
      ],
      [
        3.0,
        3.25,
        3.5,
        3.75,
        4.0,
        5.0,
        6.0,
        7.0,
        8.0
      ],
      [
        2.5,
        2.75,
        3.0,
        3.25,
        3.5,
        4.5,
        5.5,
        6.5,
        7.5
      ],
      [
        2.0,
        2.25,
        2.5,
        2.75,
        3.0,
        4.0,
        5.0,
        6.0,
        7.0
      ],
      [
        1.5,
        1.75,
        2.0,
        2.25,
        2.5,
        3.5,
        4.5,
        5.5,
        6.5
      ]
    ],
    "EU5": [
      [
        12.5,
        12.75,
        13.0,
        13.25,
        13.5,
        14.5,
        16.5,
        18.5,
        20.5
      ],
      [
        9.5,
        9.75,
        10.0,
        10.25,
        10.5,
        11.5,
        13.5,
        15.5,
        17.5
      ],
      [
        5.5,
        5.75,
        6.0,
        6.25,
        6.5,
        7.5,
        8.5,
        9.5,
        10.5
      ],
      [
        4.5,
        4.75,
        5.0,
        5.25,
        5.5,
        6.5,
        7.5,
        8.5,
        9.5
      ],
      [
        4.0,
        4.25,
        4.5,
        4.75,
        5.0,
        6.0,
        7.0,
        8.0,
        9.0
      ],
      [
        3.0,
        3.25,
        3.5,
        3.75,
        4.0,
        5.0,
        6.0,
        7.0,
        8.0
      ],
      [
        2.5,
        2.75,
        3.0,
        3.25,
        3.5,
        4.5,
        5.5,
        6.5,
        7.5
      ],
      [
        2.0,
        2.25,
        2.5,
        2.75,
        3.0,
        4.0,
        5.0,
        6.0,
        7.0
      ],
      [
        1.5,
        1.75,
        2.0,
        2.25,
        2.5,
        3.5,
        4.5,
        5.5,
        6.5
      ]
    ],
    "UAE": [
      [
        6.5,
        6.75,
        7.0,
        7.25,
        7.5,
        8.5,
        15.0,
        17.0,
        19.0
      ],
      [
        6.25,
        6.5,
        6.75,
        7.0,
        7.25,
        8.25,
        12.0,
        14.0,
        15.0
      ],
      [
        6.0,
        6.25,
        6.5,
        6.75,
        7.0,
        8.0,
        9.0,
        10.0,
        11.0
      ],
      [
        4.25,
        4.5,
        4.75,
        5.0,
        5.25,
        6.25,
        7.25,
        8.25,
        9.25
      ],
      [
        3.75,
        4.0,
        4.25,
        4.5,
        4.75,
        5.75,
        6.75,
        7.75,
        8.75
      ],
      [
        3.5,
        3.75,
        4.0,
        4.25,
        4.5,
        5.5,
        6.5,
        7.5,
        8.5
      ],
      [
        3.0,
        3.25,
        3.5,
        3.75,
        4.0,
        5.0,
        6.0,
        7.0,
        8.0
      ],
      [
        2.0,
        2.25,
        2.5,
        2.75,
        3.0,
        4.0,
        5.0,
        6.0,
        7.0
      ],
      [
        1.5,
        1.75,
        2.0,
        2.25,
        2.5,
        3.5,
        4.5,
        5.5,
        6.5
      ]
    ],
    "Nordics + ROEU": [
      [
        13.5,
        13.75,
        14.0,
        14.25,
        14.5,
        15.5,
        17.5,
        19.5,
        21.5
      ],
      [
        10.5,
        10.75,
        11.0,
        11.25,
        11.5,
        12.5,
        14.5,
        16.5,
        18.5
      ],
      [
        6.5,
        6.75,
        7.0,
        7.25,
        7.5,
        8.5,
        9.5,
        10.5,
        11.5
      ],
      [
        5.5,
        5.75,
        6.0,
        6.25,
        6.5,
        7.5,
        8.5,
        9.5,
        10.5
      ],
      [
        5.0,
        5.25,
        5.5,
        5.75,
        6.0,
        7.0,
        8.0,
        9.0,
        10.0
      ],
      [
        4.0,
        4.25,
        4.5,
        4.75,
        5.0,
        6.0,
        7.0,
        8.0,
        9.0
      ],
      [
        3.5,
        3.75,
        4.0,
        4.25,
        4.5,
        5.5,
        6.5,
        7.5,
        8.5
      ],
      [
        3.0,
        3.25,
        3.5,
        3.75,
        4.0,
        5.0,
        6.0,
        7.0,
        8.0
      ],
      [
        2.5,
        2.75,
        3.0,
        3.25,
        3.5,
        4.5,
        5.5,
        6.5,
        7.5
      ]
    ],
    "APAC": [
      [
        5.0,
        5.25,
        5.5,
        5.75,
        6.0,
        7.0,
        14.0,
        17.0,
        19.0
      ],
      [
        4.5,
        4.75,
        5.0,
        5.25,
        5.5,
        6.5,
        11.0,
        14.0,
        15.0
      ],
      [
        4.25,
        4.25,
        4.5,
        4.75,
        5.0,
        6.0,
        7.5,
        9.0,
        10.0
      ],
      [
        4.0,
        4.0,
        4.25,
        4.5,
        4.75,
        5.0,
        6.0,
        7.25,
        8.25
      ],
      [
        3.75,
        3.75,
        4.0,
        4.25,
        4.5,
        4.75,
        5.5,
        7.0,
        8.0
      ],
      [
        3.5,
        3.5,
        3.75,
        4.0,
        4.25,
        4.5,
        5.25,
        6.5,
        7.5
      ],
      [
        3.0,
        3.0,
        3.25,
        3.0,
        3.25,
        3.75,
        5.0,
        6.0,
        7.0
      ],
      [
        1.5,
        1.75,
        2.0,
        2.5,
        2.75,
        3.0,
        4.75,
        5.5,
        6.5
      ],
      [
        1.0,
        1.25,
        1.5,
        1.75,
        2.0,
        2.5,
        4.5,
        5.0,
        6.0
      ]
    ]
  },
  "countryRegion": {
    "CA": "USA/CA",
    "PR": "USA/CA",
    "US": "USA/CA",
    "AR": "LATAM",
    "BO": "LATAM",
    "BR": "LATAM",
    "BS": "LATAM",
    "BZ": "LATAM",
    "CL": "LATAM",
    "CO": "LATAM",
    "CR": "LATAM",
    "DO": "LATAM",
    "EC": "LATAM",
    "GT": "LATAM",
    "GY": "LATAM",
    "HN": "LATAM",
    "HT": "LATAM",
    "JM": "LATAM",
    "MX": "LATAM",
    "NI": "LATAM",
    "PA": "LATAM",
    "PE": "LATAM",
    "PY": "LATAM",
    "SV": "LATAM",
    "UY": "LATAM",
    "VE": "LATAM",
    "DE": "EU5",
    "ES": "EU5",
    "FR": "EU5",
    "GB": "EU5",
    "IT": "EU5",
    "AE": "UAE",
    "AT": "Nordics + ROEU",
    "BE": "Nordics + ROEU",
    "BG": "Nordics + ROEU",
    "CH": "Nordics + ROEU",
    "CZ": "Nordics + ROEU",
    "DK": "Nordics + ROEU",
    "EE": "Nordics + ROEU",
    "FI": "Nordics + ROEU",
    "GR": "Nordics + ROEU",
    "HR": "Nordics + ROEU",
    "HU": "Nordics + ROEU",
    "IE": "Nordics + ROEU",
    "IS": "Nordics + ROEU",
    "LT": "Nordics + ROEU",
    "LU": "Nordics + ROEU",
    "LV": "Nordics + ROEU",
    "MT": "Nordics + ROEU",
    "NL": "Nordics + ROEU",
    "NO": "Nordics + ROEU",
    "PL": "Nordics + ROEU",
    "PT": "Nordics + ROEU",
    "RO": "Nordics + ROEU",
    "RS": "Nordics + ROEU",
    "SE": "Nordics + ROEU",
    "SI": "Nordics + ROEU",
    "SK": "Nordics + ROEU",
    "UA": "Nordics + ROEU",
    "AU": "APAC",
    "BD": "APAC",
    "CN": "APAC",
    "HK": "APAC",
    "ID": "APAC",
    "IN": "APAC",
    "JP": "APAC",
    "KR": "APAC",
    "LK": "APAC",
    "MM": "APAC",
    "MY": "APAC",
    "NZ": "APAC",
    "PH": "APAC",
    "PK": "APAC",
    "SG": "APAC",
    "TH": "APAC",
    "TW": "APAC",
    "VN": "APAC"
  }
};

function bandIndex(bands: Array<[number, number]>, v: number) {
  for (let i = 0; i < bands.length; i++) {
    const [lo, hi] = bands[i];
    if (v >= lo && v <= hi) return i;
  }
  // between bands (e.g. IR 4.95) -> next band up; above the last band -> last
  for (let i = 0; i < bands.length; i++) if (v < bands[i][0]) return Math.max(0, i - 1);
  return bands.length - 1;
}

/** Rate card CPI for a country/IR/LOI, or null when the country is price on request. */
export function rateCardPrice(
  card: RateCard,
  args: { countryCode: string; ir: number; loi: number; b2b?: boolean }
): { region: string; cpi: number } | null {
  const region = card.countryRegion[String(args.countryCode || "").toUpperCase()];
  const grid = region ? card.grids[region] : null;
  if (!region || !grid) return null;
  const row = grid[bandIndex(card.irBands, args.ir)];
  const base = row?.[bandIndex(card.loiBands, args.loi)];
  if (base == null) return null;
  const premium = args.b2b ? (Number(card.b2bPremiumPct) || 0) / 100 : 0;
  return { region, cpi: Math.round(base * (1 + premium) * 100) / 100 };
}
