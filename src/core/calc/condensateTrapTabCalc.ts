// src/core/calc/condensateTrapTabCalc.ts

import trapTable from '../../data/Данные_для_конденсатоотводчика.json';

export interface TrapDataBlock {
  title: string | null;
  dn: string; // "Ду25", "Ду40", "Ду50"
  header: {
    columns: string[]; // ["0.1", "0.3", ..., "14"]
  };
  rows: {
    type: string; // "4.5", "10", "14"
    values: (number | null)[];
  }[];
}

export interface TrapTableRow {
  deltaPType: string; // "4.5 бар"
  capacity: number | null; // Расход
}

/** Стандартные расчётные перепады (для E28). */
export const TRAP_DESIGN_DELTA_P_OPTIONS = [
  0.1, 0.3, 0.5, 0.7, 1, 1.5, 2, 3, 4.5, 6, 7, 8, 9, 10, 12, 14,
] as const;

/** Стандартные перепады конденсатоотводчика (для E32). */
export const TRAP_TYPE_DELTA_P_OPTIONS = [4.5, 10, 14] as const;

/** Ду, для которых есть данные в каталоге. */
export const TRAP_DUS = [25, 40, 50] as const;

/** Запас на расход в авторежиме (ответ заказчика, вопрос 3). */
export const AUTO_TRAP_RESERVE_FACTOR = 2.5;

/**
 * Возвращает данные для таблицы 3x2 (Тип перепада | Расход)
 * @param du Выбранный Ду (25, 40, 50)
 * @param selectedDeltaP Выбранный расчетный перепад (0.1, 0.3 ... 14)
 */
export function getTrapSelectionTable(du: number, selectedDeltaP: number): TrapTableRow[] {
  const blocks = (trapTable as any).blocks as TrapDataBlock[];

  // 1. Ищем блок по Ду
  const dnString = `Ду${du}`;
  const block = blocks.find(b => b.dn === dnString);
  if (!block) return [];

  // 2. Находим индекс столбца, соответствующего выбранному перепаду
  const dpString = selectedDeltaP.toString();
  const colIndex = block.header.columns.indexOf(dpString);

  if (colIndex === -1) {
    // Если такого перепада нет в таблице, возвращаем пустые значения
    return block.rows.map(row => ({ deltaPType: `${row.type} бар`, capacity: null }));
  }

  // 3. Формируем строки для таблицы
  return block.rows.map(row => ({
    deltaPType: `${row.type} бар`,
    capacity: row.values[colIndex],
  }));
}

/**
 * Возвращает пропускную способность для конкретного типа (4.5, 10, 14)
 * по выбранному Ду и расчетному перепаду.
 */
export function getSelectedTrapCapacity(
  du: number,
  designDeltaP: number,
  typeDeltaP: number,
): number | null {
  const table = getTrapSelectionTable(du, designDeltaP);
  const row = table.find(r => r.deltaPType === `${typeDeltaP} бар`);
  return row ? row.capacity : null;
}

/**
 * E28: наибольший табличный перепад <= расчётного (deltaP).
 * Возвращает null, если deltaP меньше минимального табличного (0.1).
 */
export function selectTrapDesignDeltaP(deltaPBar: number): number | null {
  if (deltaPBar == null || deltaPBar <= 0) return null;

  let best: number | null = null;
  for (const dp of TRAP_DESIGN_DELTA_P_OPTIONS) {
    if (dp <= deltaPBar && (best === null || dp > best)) best = dp;
  }
  return best; // null, если deltaP < 0.1
}

/**
 * E32: наименьший стандартный перепад >= давления пара.
 * Возвращает null, если давление > 14.
 */
export function selectTrapTypeDeltaP(steamPressureBar: number): number | null {
  if (steamPressureBar == null || steamPressureBar < 0) return null;

  for (const dp of TRAP_TYPE_DELTA_P_OPTIONS) {
    if (dp >= steamPressureBar) return dp;
  }
  return null; // давление > 14
}

/**
 * E27: подбор Ду для АВТОРЕЖИМА.
 *
 * Логика (ответ заказчика, вопрос 6):
 * - Идём по всем Ду (25, 40, 50).
 * - Для каждого берём capacity при (designDeltaP, typeDeltaP).
 * - Оставляем те, где capacity != null и capacity >= requiredFlow.
 * - Из них выбираем с НАИМЕНЬШЕЙ capacity (наименьший подходящий).
 * - Возвращаем Ду этой строки.
 *
 * Если ни один не подошёл — null.
 */
export function selectTrapDu(
  designDeltaP: number | null,
  typeDeltaP: number | null,
  requiredFlowKgH: number,
): { du: number; capacity: number } | null {
  if (designDeltaP == null || typeDeltaP == null) return null;
  if (!requiredFlowKgH || requiredFlowKgH <= 0) return null;

  let best: { du: number; capacity: number } | null = null;

  for (const du of TRAP_DUS) {
    const capacity = getSelectedTrapCapacity(du, designDeltaP, typeDeltaP);
    if (capacity == null) continue;
    if (capacity < requiredFlowKgH) continue;

    if (best === null || capacity < best.capacity) {
      best = { du, capacity };
    }
  }

  return best;
}