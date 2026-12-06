// src/core/calc/makeUpTabCalc.ts

// ---------------------------------------------------------------------------
// Константы авторежима (ответы заказчика, вопросы 17–18)
// ---------------------------------------------------------------------------

/** Коэффициент объёма в авторежиме (вопрос 17). */
export const AUTO_MAKEUP_VOLUME_COEF = 15;

/** Скорость воды в первом приближении в авторежиме, м/с (вопрос 18). */
export const AUTO_MAKEUP_SPEED_MS = 0.8;

/** Стандартные Ду подпитки для авто-подбора (вопрос 19). */
export const MAKEUP_STANDARD_DUS = [15, 20, 25, 32, 40, 50, 65, 80] as const;

// ---------------------------------------------------------------------------
// Расчёты
// ---------------------------------------------------------------------------

/**
 * Расход подпитки, м³/ч.
 * Если объём системы не задан (0):
 *   G = (Q * coef) / (5 * 1000)
 * Иначе:
 *   G = V / 5000
 *
 * Q — кВт, coef — л/кВт, V — л.
 */
export function calcMakeupFlow(
  loadKw: number,
  volumeCoef: number,
  systemVolumeL: number | undefined,
): number {
  const volume = systemVolumeL ?? 0;

  if (volume === 0) {
    if (!loadKw || !volumeCoef) return 0;
    return (loadKw * volumeCoef) / (5 * 1000);
  }

  return volume / 5000;
}

/**
 * Ориентировочный Ду, мм.
 * d' = 18.8 * sqrt(G / v)
 * G — м³/ч, v — м/с.
 */
export function calcMakeupEstimatedDu(flowM3h: number, speedMs: number): number {
  if (!flowM3h || !speedMs || speedMs <= 0) return 0;
  return 18.8 * Math.sqrt(flowM3h / speedMs);
}

/**
 * Скорость воды при выбранном стандартном Ду, м/с.
 * v = G * (18.8 / Ду)^2
 */
export function calcMakeupActualSpeed(flowM3h: number, standardDuMm: number): number {
  if (!flowM3h || !standardDuMm || standardDuMm <= 0) return 0;
  const k = 18.8 / standardDuMm;
  return flowM3h * k * k;
}

// ---------------------------------------------------------------------------
// Авто-подбор Ду и скорости
// ---------------------------------------------------------------------------

/**
 * Авто-подбор Ду и скорости для подпитки.
 *
 * Логика (ответ заказчика, вопросы 19–20):
 * - Перебираем стандартные Ду (15…80).
 * - Для каждого считаем v = G * (18.8 / Ду)².
 * - Оставляем те, где v <= AUTO_MAKEUP_SPEED_MS (0.8).
 * - Из них берём НАИБОЛЬШУЮ скорость (это при НАИМЕНЬШЕМ подходящем Ду).
 * - Возвращаем { dn, speed }.
 *
 * Если ни один не подошёл — null.
 */
export function selectMakeupStandardDu(
  flowM3h: number,
): { dn: number; speed: number } | null {
  if (!flowM3h || flowM3h <= 0) return null;

  let best: { dn: number; speed: number } | null = null;

  for (const dn of MAKEUP_STANDARD_DUS) {
    const speed = calcMakeupActualSpeed(flowM3h, dn);
    if (speed <= 0) continue;
    if (speed > AUTO_MAKEUP_SPEED_MS) continue;

    if (best === null || speed > best.speed) {
      best = { dn, speed };
    }
  }

  return best;
}