// src/components/form/tabs/ChoiceMakeupArmatureTab.tsx

import { useEffect, useMemo, useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import {
  Box,
  Typography,
  Divider,
  FormHelperText,
} from '@mui/material';
import { SectionCard } from '../../controls/SectionCard';
import { SelectControl } from '../../controls/SelectControl';
import { RadioControl } from '../../controls/RadioControl';
import { ResultRow } from '../ResultRow';
import type { InputData } from '../../../core/types';
import { selectMakeupArmature } from '../../../core/calc/choiceMakeupArmatureTabCalc';

const REQUIRED_MSG = 'Обязательное поле';
const MODE_REQUIRED_MSG = 'Выберите режим подбора';

const CONNECTION_OPTIONS = [
  { value: 'thread', label: 'Резьба' },
  { value: 'weld', label: 'Сварка' },
  { value: 'flange', label: 'Фланец' },
  { value: 'interflange', label: 'Межфланцевое' },
];

const VALVE_OPTIONS = [
  { value: 'BVR-R', label: 'BVR-R' },
  { value: 'BVS-R', label: 'BVS-R' },
  { value: 'RJIP_Premium_FF', label: 'RJIP Premium FF' },
  { value: 'RJIP_Premium_WW', label: 'RJIP Premium WW' },
  { value: 'RJIP_Standard_FF', label: 'RJIP Standard FF' },
  { value: 'RJIP_Standard_WW', label: 'RJIP Standard WW' },
  { value: 'RJIP_Premium_FF_Reducer_25', label: 'RJIP Premium FF (Редуктор) 25 бар' },
  { value: 'RJIP_Premium_FF_Reducer_16', label: 'RJIP Premium FF (Редуктор) 16 бар' },
  { value: 'RIDAN_ZDM', label: 'РИДАН-ЗДМ' },
];

const CHECK_VALVE_OPTIONS = [
  { value: 'RIDAN_ZOD', label: 'РИДАН-ЗОД' },
  { value: 'NVD_812R', label: 'NVD-812R' },
  { value: 'NRV_R', label: 'NRV-R' },
];

function isEmptyString(v: unknown): boolean {
  return v === undefined || v === null || v === '';
}

function toNumberOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

const CONNECTION_LABEL: Record<string, string> = {
  thread: 'Резьба',
  weld: 'Сварка',
  flange: 'Фланец',
  interflange: 'Межфланцевое',
};

const VALVE_LABEL: Record<string, string> = Object.fromEntries(
  VALVE_OPTIONS.map(o => [o.value, o.label]),
);

const CHECK_LABEL: Record<string, string> = Object.fromEntries(
  CHECK_VALVE_OPTIONS.map(o => [o.value, o.label]),
);

export function ChoiceMakeupArmatureTab() {
  const { control, setValue } = useFormContext<InputData>();

  const tabModeRaw = useWatch({ control, name: 'makeupArmature.mode' });
  const tabMode = tabModeRaw ?? '';
  const modeEmpty = tabMode === '';
  const isAuto = tabMode === 'auto';
  const isManual = tabMode === 'manual';

  const makeupStandardDuInput = useWatch({ control, name: 'makeUp.makeupStandardDu' });
  const connectionTypeInput = useWatch({ control, name: 'makeupArmature.connectionType' });
  const valveNameInput = useWatch({ control, name: 'makeupArmature.valveName' });
  const checkValveNameInput = useWatch({ control, name: 'makeupArmature.checkValveName' });

  const standardDuNum = toNumberOrNull(makeupStandardDuInput);

  const standardDuEmpty = isEmptyString(makeupStandardDuInput);
  const connectionTypeEmpty = isEmptyString(connectionTypeInput);
  const valveNameEmpty = isEmptyString(valveNameInput);
  const checkValveNameEmpty = isEmptyString(checkValveNameInput);

  // Общие ошибки
  const commonErrors =
    modeEmpty ||
    (isAuto
      ? standardDuEmpty
      : standardDuEmpty);

  // Ручной: обязательные селекты
  const manualErrors =
    isManual &&
    (connectionTypeEmpty || valveNameEmpty || checkValveNameEmpty);

  const hasInputErrors = commonErrors || manualErrors;
  const canCalc = !hasInputErrors;

  // Авто-подбор (useMemo — чтобы ссылка не менялась при каждом рендере)
  const autoResult = useMemo(
    () =>
      isAuto && canCalc && standardDuNum !== null
        ? selectMakeupArmature(standardDuNum)
        : null,
    [isAuto, canCalc, standardDuNum],
  );

  // В авто — записываем вычисленные значения в форму (чтобы buildSpec их видел)
  useEffect(() => {
    if (!isAuto) return;
    if (!canCalc) {
      setValue('makeupArmature.connectionType', '');
      setValue('makeupArmature.valveName', '');
      setValue('makeupArmature.checkValveName', '');
      return;
    }
    setValue(
      'makeupArmature.connectionType',
      (autoResult?.connectionType ?? '') as '' | 'thread' | 'weld' | 'flange' | 'interflange',
    );
    setValue(
      'makeupArmature.valveName',
      (autoResult?.valveName ?? '') as '' | 'BVR-R' | 'BVS-R' | 'RIDAN_ZDM' | 'RJIP_Premium_FF' | 'RJIP_Premium_FF_Reducer_16' | 'RJIP_Premium_FF_Reducer_25' | 'RJIP_Premium_WW' | 'RJIP_Standard_FF' | 'RJIP_Standard_WW',
    );
    setValue(
      'makeupArmature.checkValveName',
      (autoResult?.checkValveName ?? '') as '' | 'NRV_R' | 'NVD_812R' | 'RIDAN_ZOD',
    );
  }, [isAuto, canCalc, autoResult, setValue]);

  // При переходе в ручной — очищаем авто-вычисленные значения.
  const prevModeRef = useRef<string>('');

  useEffect(() => {
    const prev = prevModeRef.current;
    prevModeRef.current = tabMode;

    if (prev && prev !== tabMode && isManual) {
      setValue('makeupArmature.connectionType', '');
      setValue('makeupArmature.valveName', '');
      setValue('makeupArmature.checkValveName', '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabMode]);

  return (
    <Box>
      <Box sx={{ mb: 3, p: 2, bgcolor: '#f0f4ff', borderRadius: 1 }}>
        <RadioControl
          name="makeupArmature.mode"
          label="Режим подбора"
          control={control}
          options={[
            { value: 'auto', label: 'Автоматический' },
            { value: 'manual', label: 'Ручной' },
          ]}
          error={modeEmpty}
          helperText={modeEmpty ? MODE_REQUIRED_MSG : undefined}
        />
      </Box>

      <Divider sx={{ mb: 3 }} />

      {/* Ручной — только 3 селекта (Ду не редактируется) */}
      {isManual && (
        <SectionCard title="Дополнительные параметры Выбор запорной арматуры (Подпитка)">
          <SelectControl
            name="makeupArmature.connectionType"
            label="Тип присоединения"
            control={control}
            options={CONNECTION_OPTIONS}
            error={connectionTypeEmpty}
            helperText={connectionTypeEmpty ? REQUIRED_MSG : undefined}
          />
          <SelectControl
            name="makeupArmature.valveName"
            label="Наименование"
            control={control}
            options={VALVE_OPTIONS}
            error={valveNameEmpty}
            helperText={valveNameEmpty ? REQUIRED_MSG : undefined}
          />
          <SelectControl
            name="makeupArmature.checkValveName"
            label="Обратный клапан"
            control={control}
            options={CHECK_VALVE_OPTIONS}
            error={checkValveNameEmpty}
            helperText={checkValveNameEmpty ? REQUIRED_MSG : undefined}
          />
        </SectionCard>
      )}

      {/* Авто — результаты */}
      {isAuto && canCalc && standardDuNum !== null && (
        <>
          <Divider sx={{ my: 4, borderBottomWidth: 2, borderColor: '#8B0000' }} />
          <Box>
            <Typography variant="h6" gutterBottom>Результаты расчёта</Typography>

            <ResultRow
              label="Ду (из Подпитки)"
              value={String(standardDuNum)}
              unit="мм"
            />

            {autoResult === null ? (
              <FormHelperText error sx={{ mx: 1.75, mt: 1, color: 'error.main' }}>
                Не удалось подобрать арматуру: Ду некорректен.
              </FormHelperText>
            ) : (
              <>
                <ResultRow
                  label="Тип присоединения"
                  value={CONNECTION_LABEL[autoResult.connectionType] ?? autoResult.connectionType}
                  unit=""
                />
                <ResultRow
                  label="Наименование (запорный клапан)"
                  value={VALVE_LABEL[autoResult.valveName] ?? autoResult.valveName}
                  unit=""
                />
                <ResultRow
                  label="Обратный клапан"
                  value={CHECK_LABEL[autoResult.checkValveName] ?? autoResult.checkValveName}
                  unit=""
                />
              </>
            )}
          </Box>
        </>
      )}
    </Box>
  );
}