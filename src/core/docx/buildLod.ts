// src/core/spec/buildLod.ts

import type { InputData } from '../types';
import {
  findRowByDn,
  type SteamCatalog,
} from './lookup';

import steamCatalogJson from '../../data/Компоненты_на_ПАР.json';

const STEAM_CATALOG = steamCatalogJson as unknown as SteamCatalog;
const VALVES = STEAM_CATALOG.sections.valves_fittings;

export type LodData = Record<string, string | number | undefined>;

export function buildLod(input: InputData): LodData {
  return {
    ...steamPipeDu(input),       // Ду паропровода (dn_outlet сепаратора)
    ...maxTempPrimary(input),    // Максимальная температура первичного контура
  };
}

// ============================================================
// 1. Ду паропровода (dn_outlet сепаратора)
//    Логика НЕ менялась — перенесена 1-в-1 из старого buildLod.
// ============================================================
function steamPipeDu(input: InputData): LodData {
  const dnSteam = input.results.steamPipe?.standardDiameterMm;
  if (dnSteam == null) return {};

  const sepRow = findRowByDn(dnSteam, VALVES.separators);
  if (!sepRow || typeof sepRow['dn_outlet'] !== 'number') return {};

  return {
    steamPipeDu: sepRow['dn_outlet'],
  };
}

// ============================================================
// 2. Максимальная температура первичного контура
//    =ЕСЛИ(D4<=180; 180; 220)
//    D4 = steamFlow.steamTempC
// ============================================================
function maxTempPrimary(input: InputData): LodData {
  const t = input.steamFlow.steamTempC;
  if (t == null) return {};   // ← убрали t === ''

  const tNum = typeof t === 'number' ? t : Number(t);
  if (!Number.isFinite(tNum)) return {};

  const maxTemp = tNum <= 180 ? 180 : 220;

  return {
    maxTempPrimary: maxTemp,
  };
}