// src/core/calc/secondaryArmatureTabCalc.ts

export type ConnectionType = 'thread' | 'weld' | 'flange' | 'interflange';

export interface SecondaryArmatureSelection {
  connectionType: ConnectionType;
  valveName: string;
  checkValveName: string;
  filterName: string;
}

/**
 * Авто-подбор арматуры вторичного контура.
 *
 * Логика (ответ заказчика):
 * 1. Ду — из вторичного контура (secondaryStandardDu).
 * 2. Тип присоединения — Ду >= 65 ? 'Фланец' : 'Резьба'.
 * 3. Наименование — Тип присоединения = 'Резьба' ? 'BVR-R' : 'РИДАН-ЗДМ'.
 * 4. Обратный клапан — Ду >= 65 ? 'РИДАН-ЗОД' : 'NRV-R'.
 * 5. Фильтр — Ду >= 65 ? 'ФСФ' : 'FVR-R'.
 */
export function selectSecondaryArmature(
  standardDuMm: number,
): SecondaryArmatureSelection | null {
  if (!standardDuMm || standardDuMm <= 0) return null;

  const connectionType: ConnectionType = standardDuMm >= 65 ? 'flange' : 'thread';

  const valveName = connectionType === 'thread' ? 'BVR-R' : 'RIDAN_ZDM';
  const checkValveName = standardDuMm >= 65 ? 'RIDAN_ZOD' : 'NRV_R';
  const filterName = standardDuMm >= 65 ? 'FSF' : 'FVR-R';

  return { connectionType, valveName, checkValveName, filterName };
}