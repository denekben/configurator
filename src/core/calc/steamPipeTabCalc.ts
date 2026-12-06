// src/core/calc/steamPipeTabCalc.ts

/**
 * Скорость пара в первом приближении для АВТОМАТИЧЕСКОГО режима, м/с.
 *
 * Методичка (стр. 5, ф-ла 2) рекомендует 25 м/с — для РУЧНОГО подбора,
 * где инженер потом проверяет скорость (20–40 м/с) и при необходимости
 * меняет Ду. В АВТОМАТИЧЕСКОМ режиме берём 20 м/с, чтобы расчётный Ду
 * получался больше и стандартный Ду выбирался с запасом — иначе автомат
 * может «заузить» паропровод (ответ заказчика на вопрос 1).
 */
export const AUTO_STEAM_SPEED_MS_DEFAULT = 20;

/** Допустимый диапазон скорости пара в паропроводе, м/с (по методичке). */
export const STEAM_SPEED_MIN_MS = 20;
export const STEAM_SPEED_MAX_MS = 40;

/** Максимальный допустимый Ду паропровода, мм (по методичке). */
export const MAX_STANDARD_DU_MM = 300;

export const STANDARD_DIAMETERS = [15, 20, 25, 32, 40, 50, 65, 80, 100, 125, 150, 200, 250, 300];

export function calcSteamFlow(loadKw: number, enthalpySteam: number, enthalpyCondensate: number): number {
  return (loadKw * 3600) / (enthalpySteam - enthalpyCondensate) * 0.99;
}

export function calcEstimatedPipeArea(flowKgH: number, specificVolume: number, speedMs: number): number {
  return (flowKgH * specificVolume) / (speedMs * 3600);
}

export function calcEstimatedDiameter(estimatedPipeAreaM2: number): number {
  return Math.sqrt((4 * estimatedPipeAreaM2) / Math.PI) * 1000;
}

export function calcStandardPipeArea(standardDuMm: number): number {
  const d = standardDuMm / 1000;
  return (Math.PI * d * d) / 4;
}

export function calcActualSteamSpeed(flowKgH: number, standardPipeAreaM2: number, specificVolume: number): number {
  return (flowKgH * specificVolume) / (standardPipeAreaM2 * 3600);
}

/** Проверка: скорость в допустимом диапазоне (20–40 м/с). */
export function isSpeedInRange(speedMs: number): boolean {
  if (!speedMs || speedMs <= 0) return false;
  return speedMs >= STEAM_SPEED_MIN_MS && speedMs <= STEAM_SPEED_MAX_MS;
}

/** Проверка: ориентировочный Ду не превышает 300 мм. */
export function isDuInRange(duMm: number): boolean {
  if (!duMm || duMm <= 0) return false;
  return duMm <= MAX_STANDARD_DU_MM;
}

/**
 * Подбор стандартного Ду для АВТОМАТИЧЕСКОГО режима.
 *
 * По ответу заказчика (вопрос 2): выбирается НАИБОЛЬШИЙ стандартный Ду,
 * который <= ориентировочного (округление ВНИЗ). В Excel это реализовано
 * через "Вне подбора" для Ду > ориентировочного + НАИМЕНЬШЕЕ.
 *
 * Если ориентировочный Ду меньше минимального стандартного — возвращаем
 * минимальный стандартный (15).
 * Если ориентировочный Ду больше максимального стандартного — возвращаем 0
 * (сигнал «вне диапазона»; UI покажет предупреждение duOutOfRange).
 */
export function selectStandardDu(estimatedDuMm: number): number {
  if (!estimatedDuMm || estimatedDuMm <= 0) return 0;

  // Если больше максимума — не подбираем (UI покажет ошибку)
  if (estimatedDuMm > MAX_STANDARD_DU_MM) return 0;

  // Наибольший стандартный, который <= ориентировочного
  let best = 0;
  for (const du of STANDARD_DIAMETERS) {
    if (du <= estimatedDuMm && du > best) {
      best = du;
    }
  }

  // Если ориентировочный меньше минимального — берём минимальный
  if (best === 0) {
    best = STANDARD_DIAMETERS[0]; // 15
  }

  return best;
}