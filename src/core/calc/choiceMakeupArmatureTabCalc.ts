// src/core/calc/choiceMakeupArmatureTabCalc.ts

export type ConnectionType = 'thread' | 'weld' | 'flange' | 'interflange';

export interface MakeupArmatureSelection {
  connectionType: ConnectionType;
  valveName: string;
  checkValveName: string;
}

/**
 * Авто-подбор арматуры подпитки.
 *
 * Логика (ответ заказчика):
 * 1. Ду — из makeUp.makeupStandardDu.
 * 2. Тип присоединения — Ду >= 65 ? 'Фланец' : 'Резьба'.
 * 3. Наименование — Тип присоединения = 'Резьба' ? 'BVR-R' : 'РИДАН-ЗДМ'.
 * 4. Обратный клапан — Ду >= 65 ? 'РИДАН-ЗОД' : 'NRV-R'.
 */
export function selectMakeupArmature(
  standardDuMm: number,
): MakeupArmatureSelection | null {
  if (!standardDuMm || standardDuMm <= 0) return null;

  const connectionType: ConnectionType = standardDuMm >= 65 ? 'flange' : 'thread';
  const valveName = connectionType === 'thread' ? 'BVR-R' : 'RIDAN_ZDM';
  const checkValveName = standardDuMm >= 65 ? 'RIDAN_ZOD' : 'NRV_R';

  return { connectionType, valveName, checkValveName };
}