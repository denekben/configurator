// src/core/calc/safetyValveTabCalc.ts

import safetyData from '../../data/Данные_для_ПК.json';

interface SafetyRow {
  G: number;
  P: number[];
}

interface SafetyTable {
  headers: { pressure_columns: number[] };
  rows: SafetyRow[];
}

const TABLE = safetyData as unknown as SafetyTable;

export const SAFETY_VALVE_TABLE = TABLE;

/** Давление настройки ПК = давление пара + 0.5 бар. */
export const SAFETY_VALVE_PRESSURE_MARGIN = 0.5;

/**
 * Авто-подбор Ду отвода ПК.
 *
 * Логика (ответ заказчика, вопрос 12):
 * 1. P_calc = steamPressure + 0.5.
 * 2. Найти строку G >= P_calc (наименьшее такое).
 * 3. В строке P[] найти первый расход >= requiredFlow.
 * 4. Вернуть Ду из pressure_columns по индексу.
 *
 * Возвращает { dn, rowG, capacity } или null.
 */
export function selectSafetyValveDu(
  steamPressureBar: number,
  requiredFlowKgH: number,
): { dn: number; rowG: number; capacity: number } | null {
  if (steamPressureBar == null || steamPressureBar < 0) return null;
  if (!requiredFlowKgH || requiredFlowKgH <= 0) return null;

  const pCalc = steamPressureBar + SAFETY_VALVE_PRESSURE_MARGIN;

  // 1. Найти строку G >= pCalc (наименьшее такое)
  const row = TABLE.rows.find((r) => r.G >= pCalc);
  if (!row) return null; // pCalc > 18 — вне таблицы

  // 2. В строке P[] найти первый расход >= requiredFlow
  const columns = TABLE.headers.pressure_columns;
  for (let i = 0; i < row.P.length; i++) {
    const capacity = row.P[i];
    if (capacity == null || capacity <= 0) continue; // 0 = нет данных
    if (capacity >= requiredFlowKgH) {
      return {
        dn: columns[i],
        rowG: row.G,
        capacity,
      };
    }
  }

  return null; // расход больше всех в этой строке
}