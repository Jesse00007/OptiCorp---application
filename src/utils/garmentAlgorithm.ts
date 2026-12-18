import { WardrobeViewItem } from '../types/opticorp';

export const CLEAN_COST = 10.5;
export const MAINTENANCE_COST = 20.0;
export const DISCARD_COST = 40.0;
export const MIN_DEPOSIT = 50.0;
export const MAX_DEPOSIT = 10000.0;
export const DEFAULT_TEMP = 20.0;
const NO_SCORE = -999999;

export interface OutfitSelection {
  top: WardrobeViewItem | null;
  bottom: WardrobeViewItem | null;
  shoes: WardrobeViewItem | null;
  outerwear: WardrobeViewItem | null;
}

export interface WeatherInfo {
  city: string;
  temp: number;
  feelsLike: number;
  minTemp: number;
  maxTemp: number;
  humidity: number;
  windSpeed: number;
  description: string;
  isFallback: boolean;
  lines: string[];
}

const CITY_COORDS: Record<string, { lat: number; lon: number }> = {
  Pretoria: { lat: -25.7479, lon: 28.2293 },
  Johannesburg: { lat: -26.2041, lon: 28.0473 },
  'Cape Town': { lat: -33.9249, lon: 18.4241 },
  'Port Elizabeth': { lat: -33.9608, lon: 25.6022 },
  Durban: { lat: -29.8587, lon: 31.0218 },
  Nelspruit: { lat: -25.4753, lon: 30.9694 },
  Bloemfontein: { lat: -29.0852, lon: 26.1596 },
};

function weatherCodeToText(code: number): string {
  if (code === 0) return 'Clear, clear sky';
  if (code <= 3) return 'Clouds, partly cloudy';
  if (code <= 48) return 'Mist, foggy conditions';
  if (code <= 57) return 'Drizzle, light drizzle';
  if (code <= 67) return 'Rain, moderate rain';
  if (code <= 77) return 'Snow, wintry showers';
  if (code <= 82) return 'Rain, rain showers';
  if (code >= 95) return 'Thunderstorm, storm activity';
  return 'Clouds, overcast';
}

export function isNeutralColour(colour: string): boolean {
  return colour === 'Black' || colour === 'Brown' || colour === 'Grey' || colour === 'White';
}

export function inFormalityBand(score: number, low: number, high: number): boolean {
  return score >= low && score <= high;
}

export function getFormalityBounds(bandIndex: number): { low: number; high: number; label: string } {
  if (bandIndex === 1) return { low: 1, high: 3, label: 'Casual' };
  if (bandIndex === 2) return { low: 4, high: 7, label: 'Smart Casual' };
  if (bandIndex === 3) return { low: 8, high: 10, label: 'Formal' };
  return { low: 1, high: 10, label: 'All' };
}

export function needOuterwear(temp: number): boolean {
  return temp <= 18;
}

export function warmthTarget(temp: number): number {
  let target = 30 - temp * 0.6;
  if (target < 6) target = 6;
  if (target > 32) target = 32;
  return Math.round(target);
}

export function warmthPenalty(target: number, total: number): number {
  const low = target - 4;
  const high = target + 4;
  let miss = 0;
  if (total < low) miss = low - total;
  else if (total > high) miss = total - high;
  return miss * 5;
}

export function accentsToPoints(accents: number): number {
  if (accents === 0) return 6;
  if (accents === 1) return 10;
  if (accents === 2) return -8;
  return -25;
}

export function matchScore(missPenalty: number, colourAdjustment: number): number {
  return 100 - missPenalty + colourAdjustment;
}

export function formatGarmentLine(g: WardrobeViewItem): string {
  const padMap: Record<string, string> = {
    Top: 'Top       : ',
    Bottom: 'Bottom    : ',
    Shoes: 'Shoes     : ',
    Outerwear: 'Outerwear : ',
  };
  const prefix = padMap[g.Category] ?? `${g.Category}: `;
  return `${prefix}${g.Item_Name} (${g.Color_Family}, warmth ${g.Warmth_Rating}, formality ${g.Formality_Score})`;
}

export async function fetchCityWeather(city: string): Promise<WeatherInfo> {
  const coords = CITY_COORDS[city];
  if (!coords) {
    const t = DEFAULT_TEMP;
    return {
      city: city || 'Unknown',
      temp: t,
      feelsLike: t,
      minTemp: t - 2,
      maxTemp: t + 2,
      humidity: 50,
      windSpeed: 3.0,
      description: 'Default weather (city unmapped)',
      isFallback: true,
      lines: [
        'Your city could not be found.',
        `Using default temperature of ${t.toFixed(1)} C.`,
        `Warmth target for an outfit today: ${warmthTarget(t)}`,
        needOuterwear(t) ? 'Outerwear will be included.' : 'Outerwear is not needed today.',
      ],
    };
  }

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
      `&daily=temperature_2m_max,temperature_2m_min&wind_speed_unit=ms&timezone=Africa%2FJohannesburg`;

    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const temp = Number(data.current.temperature_2m);
    const feelsLike = Number(data.current.apparent_temperature);
    const humidity = Number(data.current.relative_humidity_2m);
    const windSpeed = Number(data.current.wind_speed_10m);
    const minTemp = Number(data.daily.temperature_2m_min[0]);
    const maxTemp = Number(data.daily.temperature_2m_max[0]);
    const description = weatherCodeToText(Number(data.current.weather_code));

    const lines = [
      '=========================================',
      `   CURRENT WEATHER - ${city.toUpperCase()}`,
      '=========================================',
      `Temperature : ${temp.toFixed(1)} C`,
      `Feels like  : ${feelsLike.toFixed(1)} C`,
      `Range       : ${minTemp.toFixed(1)} - ${maxTemp.toFixed(1)} C`,
      `Conditions  : ${description}`,
      `Humidity    : ${humidity.toFixed(0)} %`,
      `Wind        : ${windSpeed.toFixed(1)} m/s`,
      '-----------------------------------------',
      `Warmth target for an outfit today: ${warmthTarget(temp)}`,
      needOuterwear(temp) ? 'Outerwear will be included.' : 'Outerwear is not needed today.',
    ];

    return {
      city,
      temp,
      feelsLike,
      minTemp,
      maxTemp,
      humidity,
      windSpeed,
      description,
      isFallback: false,
      lines,
    };
  } catch {
    const t = DEFAULT_TEMP;
    return {
      city,
      temp: t,
      feelsLike: t,
      minTemp: t - 2,
      maxTemp: t + 2,
      humidity: 55,
      windSpeed: 2.5,
      description: 'Unavailable (default fallback)',
      isFallback: true,
      lines: [
        'Weather service unavailable.',
        `Using a default of ${t.toFixed(1)} C.`,
        `Warmth target for an outfit today: ${warmthTarget(t)}`,
        needOuterwear(t) ? 'Outerwear will be included.' : 'Outerwear is not needed today.',
      ],
    };
  }
}

export function recommendOutfit(
  wardrobe: WardrobeViewItem[],
  formalityBand: number,
  temp: number
): { outfit?: OutfitSelection; lines?: string[]; error?: string } {
  const { low, high, label } = getFormalityBounds(formalityBand);
  const cleanInBand = wardrobe.filter(
    (g) => g.Is_Clean && inFormalityBand(g.Formality_Score, low, high)
  );

  const tops = cleanInBand.filter((g) => g.Category === 'Top');
  const bottoms = cleanInBand.filter((g) => g.Category === 'Bottom');
  const shoes = cleanInBand.filter((g) => g.Category === 'Shoes');
  const outerwear = cleanInBand.filter((g) => g.Category === 'Outerwear');

  const bOuter = needOuterwear(temp);
  const missing: string[] = [];
  if (tops.length === 0) missing.push('tops');
  if (bottoms.length === 0) missing.push('bottoms');
  if (shoes.length === 0) missing.push('shoes');
  if (bOuter && outerwear.length === 0) missing.push('outerwear');

  if (missing.length > 0) {
    return {
      error: `No clean ${missing.join(', ')} available in this dress code (${label}). Clean or buy items before generating an outfit.`,
    };
  }

  const target = warmthTarget(temp);
  let bestScore = NO_SCORE;
  let best: OutfitSelection = { top: null, bottom: null, shoes: null, outerwear: null };

  if (bOuter) {
    for (const t of tops) {
      for (const b of bottoms) {
        for (const s of shoes) {
          for (const o of outerwear) {
            const totalWarmth = t.Warmth_Rating + b.Warmth_Rating + s.Warmth_Rating + o.Warmth_Rating;
            let accents = 0;
            if (!isNeutralColour(t.Color_Family)) accents++;
            if (!isNeutralColour(b.Color_Family)) accents++;
            if (!isNeutralColour(s.Color_Family)) accents++;
            if (!isNeutralColour(o.Color_Family)) accents++;
            const score = matchScore(warmthPenalty(target, totalWarmth), accentsToPoints(accents));
            if (score > bestScore) {
              bestScore = score;
              best = { top: t, bottom: b, shoes: s, outerwear: o };
            }
          }
        }
      }
    }
  } else {
    for (const t of tops) {
      for (const b of bottoms) {
        for (const s of shoes) {
          const totalWarmth = t.Warmth_Rating + b.Warmth_Rating + s.Warmth_Rating;
          let accents = 0;
          if (!isNeutralColour(t.Color_Family)) accents++;
          if (!isNeutralColour(b.Color_Family)) accents++;
          if (!isNeutralColour(s.Color_Family)) accents++;
          const score = matchScore(warmthPenalty(target, totalWarmth), accentsToPoints(accents));
          if (score > bestScore) {
            bestScore = score;
            best = { top: t, bottom: b, shoes: s, outerwear: null };
          }
        }
      }
    }
  }

  const warmthTotal =
    (best.top?.Warmth_Rating ?? 0) +
    (best.bottom?.Warmth_Rating ?? 0) +
    (best.shoes?.Warmth_Rating ?? 0) +
    (best.outerwear?.Warmth_Rating ?? 0);

  const lines = [
    '=========================================',
    '        RECOMMENDED OUTFIT',
    '=========================================',
    `Dress code   : ${label}`,
    `Temperature  : ${temp.toFixed(1)} C`,
    `Warmth target: ${target}  (${target - 4}-${target + 4})`,
    '-----------------------------------------',
    best.top ? formatGarmentLine(best.top) : '',
    best.bottom ? formatGarmentLine(best.bottom) : '',
    best.shoes ? formatGarmentLine(best.shoes) : '',
    best.outerwear
      ? formatGarmentLine(best.outerwear)
      : 'OUTERWEAR: not needed at this temperature',
    '-----------------------------------------',
    `Outfit warmth: ${warmthTotal}`,
    `MATCH SCORE  : ${bestScore} / 110`,
  ].filter(Boolean);

  return { outfit: best, lines };
}

export function checkOutfitCompatibility(
  outfit: OutfitSelection,
  formalityBand: number,
  temp: number
): string[] {
  const { low, high, label } = getFormalityBounds(formalityBand);
  const target = warmthTarget(temp);
  let total = 0;
  let accents = 0;
  let bInBand = true;
  let bClean = true;

  const lines: string[] = [
    '=========================================',
    '      OUTFIT COMPATIBILITY CHECK',
    '=========================================',
  ];

  const pieces = [outfit.top, outfit.bottom, outfit.shoes, outfit.outerwear].filter(
    (p): p is WardrobeViewItem => p !== null
  );

  for (const piece of pieces) {
    total += piece.Warmth_Rating;
    if (!isNeutralColour(piece.Color_Family)) accents++;
    if (!inFormalityBand(piece.Formality_Score, low, high)) {
      lines.push(
        `X ${piece.Item_Name} is formality ${piece.Formality_Score} - outside ${low}-${high}`
      );
      bInBand = false;
    }
    if (!piece.Is_Clean) {
      lines.push(`X ${piece.Item_Name} is in the wash.`);
      bClean = false;
    }
  }

  if (bInBand) lines.push(`OK - every piece suits a ${label} event.`);
  if (bClean) lines.push('OK - every piece is clean.');

  lines.push('-----------------------------------------');
  lines.push(`Warmth : ${total}  (target ${target - 4}-${target + 4})`);

  if (warmthPenalty(target, total) === 0) {
    lines.push(`   OK - suited to ${temp.toFixed(1)} C.`);
  } else if (total < target) {
    lines.push('   X Too light - you will feel cold.');
  } else {
    lines.push('   X Too warm - you will overheat.');
  }

  lines.push(`Accents: ${accents}`);
  if (accents <= 1) lines.push('   OK - well balanced.');
  else lines.push('   X Too many accent colours.');

  const score = matchScore(warmthPenalty(target, total), accentsToPoints(accents));
  lines.push('-----------------------------------------');
  lines.push(`MATCH SCORE : ${score} / 110`);

  if (!bInBand) lines.push('VERDICT     : Wrong dress code.');
  else if (score >= 95) lines.push('VERDICT     : Excellent choice.');
  else if (score >= 75) lines.push('VERDICT     : Good, with minor issues.');
  else lines.push('VERDICT     : Poor match.');

  return lines;
}
