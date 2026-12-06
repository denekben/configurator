// src/components/form/tabs/ChoiceSecondaryArmatureTab.tsx

import { useEffect, useMemo } from 'react';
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
import { selectSecondaryArmature } from '../../../core/calc/choiceSecondaryArmatureTabCalc';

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

const FILTER_OPTIONS = [
  { value: 'FSF', label: 'ФСФ' },
  { value: 'FVR-R', label: 'FVR-R' },
  { value: 'FVF_Standard', label: 'FVF-Standard' },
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

const FILTER_LABEL: Record<string, string> = Object.fromEntries(
  FILTER_OPTIONS.map(o => [o.value, o.label]),
);

export function ChoiceSecondaryArmatureTab() {
  const { control, setValue } = useFormContext<InputData>();

  const tabModeRaw = useWatch({ control, name: 'secondaryArmature.mode' });
  const tabMode = tabModeRaw ?? '';
  const modeEmpty = tabMode === '';
  const isAuto = tabMode === 'auto';
  const isManual = tabMode === 'manual';

  const loadKwInput = useWatch({ control, name: 'system.loadKw' });
  const supplyTempCInput = useWatch({ control, name: 'system.supplyTempC' });
  const returnTempCInput = useWatch({ control, name: 'system.returnTempC' });

  const standardDuInput = useWatch({ control, name: 'secondaryCircuit.secondaryStandardDu' });
  const connectionTypeInput = useWatch({ control, name: 'secondaryArmature.connectionType' });
  const valveNameInput = useWatch({ control, name: 'secondaryArmature.valveName' });
  const checkValveNameInput = useWatch({ control, name: 'secondaryArmature.checkValveName' });
  const filterNameInput = useWatch({ control, name: 'secondaryArmature.filterName' });

  const loadKwNum = toNumberOrNull(loadKwInput);
  const supplyTempCNum = toNumberOrNull(supplyTempCInput);
  const returnTempCNum = toNumberOrNull(returnTempCInput);
  const standardDuNum = toNumberOrNull(standardDuInput);

  const loadKwEmpty = loadKwNum === null;
  const supplyTempCEmpty = supplyTempCNum === null;
  const returnTempCEmpty = returnTempCNum === null;

  const standardDuEmpty = isEmptyString(standardDuInput);
  const connectionTypeEmpty = isEmptyString(connectionTypeInput);
  const valveNameEmpty = isEmptyString(valveNameInput);
  const checkValveNameEmpty = isEmptyString(checkValveNameInput);
  const filterNameEmpty = isEmptyString(filterNameInput);

  const loadKwNegative = loadKwNum !== null && loadKwNum < 0;
  const supplyTempCNegative = supplyTempCNum !== null && supplyTempCNum < 0;
  const returnTempCNegative = returnTempCNum !== null && returnTempCNum < 0;

  // Общие ошибки (режим + входные поля в авто + Ду в ручном/авто)
  const commonErrors =
    modeEmpty ||
    (isAuto
      ? loadKwEmpty || loadKwNegative ||
        supplyTempCEmpty || supplyTempCNegative ||
        returnTempCEmpty || returnTempCNegative ||
        standardDuEmpty
      : standardDuEmpty);

  // Ручной: обязательные селекты
  const manualErrors =
    isManual &&
    (connectionTypeEmpty || valveNameEmpty || checkValveNameEmpty || filterNameEmpty);

  const hasInputErrors = commonErrors || manualErrors;
  const canCalc = !hasInputErrors;

  // Авто-подбор (useMemo — чтобы ссылка не менялась при каждом рендере)
  const autoResult = useMemo(
    () =>
      isAuto && canCalc && standardDuNum !== null
        ? selectSecondaryArmature(standardDuNum)
        : null,
    [isAuto, canCalc, standardDuNum],
  );

  // В авто — записываем вычисленные значения в форму (чтобы buildSpec их видел)
  useEffect(() => {
    if (!isAuto) return;
    if (!canCalc) {
      setValue('secondaryArmature.connectionType', '');
      setValue('secondaryArmature.valveName', '');
      setValue('secondaryArmature.checkValveName', '');
      setValue('secondaryArmature.filterName', '');
      return;
    }
    setValue(
      'secondaryArmature.connectionType',
      (autoResult?.connectionType ?? '') as '' | 'thread' | 'weld' | 'flange' | 'interflange',
    );
    setValue(
      'secondaryArmature.valveName',
      (autoResult?.valveName ?? '') as '' | 'BVR-R' | 'BVS-R' | 'RIDAN_ZDM' | 'RJIP_Premium_FF' | 'RJIP_Premium_FF_Reducer_16' | 'RJIP_Premium_FF_Reducer_25' | 'RJIP_Premium_WW' | 'RJIP_Standard_FF' | 'RJIP_Standard_WW',
    );
    setValue(
      'secondaryArmature.checkValveName',
      (autoResult?.checkValveName ?? '') as '' | 'NRV_R' | 'NVD_812R' | 'RIDAN_ZOD',
    );
    setValue(
      'secondaryArmature.filterName',
      (autoResult?.filterName ?? '') as '' | 'FSF' | 'FVF_Standard' | 'FVR-R',
    );
  }, [isAuto, canCalc, autoResult, setValue]);

  return (
    <Box>
      <Box sx={{ mb: 3, p: 2, bgcolor: '#f0f4ff', borderRadius: 1 }}>
        <RadioControl
          name="secondaryArmature.mode"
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

      {/* Ручной — только 4 селекта (Ду не редактируется) */}
      {isManual && (
        <SectionCard title="Дополнительные параметры запорной арматуры (Вторичный контур)">
          <SelectControl
            name="secondaryArmature.connectionType"
            label="Тип присоединения"
            control={control}
            options={CONNECTION_OPTIONS}
            error={connectionTypeEmpty}
            helperText={connectionTypeEmpty ? REQUIRED_MSG : undefined}
          />
          <SelectControl
            name="secondaryArmature.valveName"
            label="Наименование"
            control={control}
            options={VALVE_OPTIONS}
            error={valveNameEmpty}
            helperText={valveNameEmpty ? REQUIRED_MSG : undefined}
          />
          <SelectControl
            name="secondaryArmature.checkValveName"
            label="Обратный клапан"
            control={control}
            options={CHECK_VALVE_OPTIONS}
            error={checkValveNameEmpty}
            helperText={checkValveNameEmpty ? REQUIRED_MSG : undefined}
          />
          <SelectControl
            name="secondaryArmature.filterName"
            label="Фильтр"
            control={control}
            options={FILTER_OPTIONS}
            error={filterNameEmpty}
            helperText={filterNameEmpty ? REQUIRED_MSG : undefined}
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
              label="Ду (из Вторичного контура)"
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
                <ResultRow
                  label="Фильтр"
                  value={FILTER_LABEL[autoResult.filterName] ?? autoResult.filterName}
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