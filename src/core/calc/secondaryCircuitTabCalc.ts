// src/core/calc/secondaryCircuitTabCalc.ts

/** Скорость воды в первом приближении для АВТОРЕЖИМА, м/с (ответ заказчика, вопрос 13). */
export const AUTO_SECONDARY_SPEED_MS = 1.3;

/** Стандартные Ду вторичного контура, мм. */
export const SECONDARY_STANDARD_DUS = [
  15, 20, 25, 32, 40, 50, 65, 80, 100, 125, 150, 200, 250, 300, 350, 400, 500,
] as const;

/**
 * Расход воды во вторичном контуре, м³/ч.
 * Формула: G = 0.86 * Q / (Tподачи - Tобратки)
 * Q — кВт, T — °C.
 */
export function calcSecondaryFlow(
  loadKw: number,
  supplyTempC: number,
  returnTempC: number,
): number {
  const dt = supplyTempC - returnTempC;
  if (!loadKw || dt <= 0) return 0;
  return (0.86 * loadKw) / dt;
}

/**
 * Ориентировочный Ду, мм.
 * Формула: d' = 18.8 * sqrt(G / v)
 * G — м³/ч, v — м/с.
 */
export function calcSecondaryEstimatedDu(
  flowM3h: number,
  speedMs: number,
): number {
  if (!flowM3h || !speedMs || speedMs <= 0) return 0;
  return 18.8 * Math.sqrt(flowM3h / speedMs);
}

/**
 * Скорость воды при выбранном стандартном Ду, м/с.
 * Формула: v = G * (18.8 / Ду)^2
 * G — м³/ч, Ду — мм.
 */
export function calcSecondaryActualSpeed(
  flowM3h: number,
  standardDuMm: number,
): number {
  if (!flowM3h || !standardDuMm || standardDuMm <= 0) return 0;
  const k = 18.8 / standardDuMm;
  return flowM3h * k * k;
}

/**
 * Авто-подбор Ду и скорости для вторичного контура.
 *
 * Логика (ответ заказчика, вопросы 13–15):
 * - Скорость в первом приближении = AUTO_SECONDARY_SPEED_MS (1.3 м/с).
 * - Перебираем стандартные Ду, для каждого считаем v = G * (18.8 / Ду)².
 * - Оставляем только те, где v <= 1.3.
 * - Из них берём НАИБОЛЬШУЮ скорость (это будет при НАИМЕНЬШЕМ подходящем Ду).
 * - Возвращаем { dn, speed }.
 *
 * Если ни один Ду не подошёл — null.
 */
export function selectSecondaryStandardDu(
  flowM3h: number,
): { dn: number; speed: number } | null {
  if (!flowM3h || flowM3h <= 0) return null;

  let best: { dn: number; speed: number } | null = null;

  for (const dn of SECONDARY_STANDARD_DUS) {
    const speed = calcSecondaryActualSpeed(flowM3h, dn);
    if (speed <= 0) continue;
    if (speed > AUTO_SECONDARY_SPEED_MS) continue; // не подходит

    if (best === null || speed > best.speed) {
      best = { dn, speed };
    }
  }

  return best;
}