// src/components/form/tabs/SafetyValveTab.tsx

import { useEffect } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import {
  Box,
  Typography,
  Divider,
  FormHelperText,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
} from '@mui/material';
import { SectionCard } from '../../controls/SectionCard';
import { TextControl } from '../../controls/TextControl';
import { SelectControl } from '../../controls/SelectControl';
import { RadioControl } from '../../controls/RadioControl';
import { GlobalDataWrapper } from '../GlobalDataWrapper';
import { ResultRow } from '../ResultRow';
import type { InputData } from '../../../core/types';
import { calcSteamFlow } from '../../../core/calc/steamPipeTabCalc';
import {
  selectSafetyValveDu,
  SAFETY_VALVE_PRESSURE_MARGIN,
  SAFETY_VALVE_TABLE,
} from '../../../core/calc/safetyValveTabCalc';

const SAFETY_VALVE_DUS = [20, 25, 32, 40, 50, 65, 80, 100, 125, 150, 200];

const REQUIRED_MSG = 'Обязательное поле';
const NEGATIVE_MSG = 'Значение не может быть отрицательным';
const MODE_REQUIRED_MSG = 'Выберите режим подбора';

function toNumberOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function SafetyValveTab() {
  const { control, setValue } = useFormContext<InputData>();

  const tabModeRaw = useWatch({ control, name: 'safetyValve.mode' });
  const tabMode = tabModeRaw ?? '';
  const modeEmpty = tabMode === '';
  const isAuto = tabMode === 'auto';
  const isManual = tabMode === 'manual';

  const safetyValveDuInput = useWatch({ control, name: 'safetyValve.safetyValveDu' });

  const loadKwInput = useWatch({ control, name: 'system.loadKw' });
  const enthalpySteamInput = useWatch({ control, name: 'steamThermo.enthalpySteam' });
  const enthalpyCondensateInput = useWatch({ control, name: 'steamThermo.enthalpyCondensate' });
  const steamPressureInput = useWatch({ control, name: 'steamFlow.steamPressureBar' });

  const safetyValveDuNum = toNumberOrNull(safetyValveDuInput);
  const loadKw = toNumberOrNull(loadKwInput);
  const enthalpySteam = toNumberOrNull(enthalpySteamInput);
  const enthalpyCondensate = toNumberOrNull(enthalpyCondensateInput);
  const steamPressure = toNumberOrNull(steamPressureInput);

  // === Валидация ===
  const loadKwEmpty = loadKw === null;
  const enthalpySteamEmpty = enthalpySteam === null;
  const enthalpyCondensateEmpty = enthalpyCondensate === null;
  const steamPressureEmpty = steamPressure === null;

  const loadKwNegative = loadKw !== null && loadKw < 0;
  const enthalpySteamNegative = enthalpySteam !== null && enthalpySteam < 0;
  const enthalpyCondensateNegative = enthalpyCondensate !== null && enthalpyCondensate < 0;
  const steamPressureNegative = steamPressure !== null && steamPressure < 0;

  // Ручной: Ду выбран из допустимых
  const duSelected =
    safetyValveDuNum !== null && SAFETY_VALVE_DUS.includes(safetyValveDuNum);

  const duEmpty = isManual && !duSelected;

  // В авто нужны: loadKw, энтальпии, давление пара
  const autoDataReady =
    isAuto &&
    loadKw !== null &&
    enthalpySteam !== null &&
    enthalpyCondensate !== null &&
    steamPressure !== null &&
    steamPressure >= 0;

  const canCalc =
    !modeEmpty &&
    !loadKwEmpty && !loadKwNegative &&
    !enthalpySteamEmpty && !enthalpySteamNegative &&
    !enthalpyCondensateEmpty && !enthalpyCondensateNegative &&
    !steamPressureEmpty && !steamPressureNegative &&
    (isManual ? duSelected : autoDataReady);

  // Расход пара (D13) — нужен для авто
  const steamFlow =
    canCalc && loadKw && enthalpySteam && enthalpyCondensate
      ? calcSteamFlow(loadKw, enthalpySteam, enthalpyCondensate)
      : 0;

  // Авто-подбор
  const autoResult = isAuto && canCalc && steamFlow > 0 && steamPressure !== null
    ? selectSafetyValveDu(steamPressure, steamFlow)
    : null;

  // Итоговый Ду
  const effectiveDu = isAuto
    ? (autoResult?.dn ?? null)
    : (duSelected ? safetyValveDuNum : null);

  // Сохранение результата
  useEffect(() => {
    if (!canCalc) {
      setValue('results.safetyValve.safetyValveDuMm', undefined);
      return;
    }
    setValue('results.safetyValve.safetyValveDuMm', effectiveDu ?? undefined);
  }, [canCalc, effectiveDu, setValue]);

  const options = SAFETY_VALVE_DUS.map(v => ({ value: String(v), label: String(v) }));

  const buildHelper = (empty: boolean, negative: boolean): string | undefined =>
    empty ? REQUIRED_MSG : negative ? NEGATIVE_MSG : undefined;

  return (
    <Box>
      <Box sx={{ mb: 3, p: 2, bgcolor: '#f0f4ff', borderRadius: 1 }}>
        <RadioControl
          name="safetyValve.mode"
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

      {/* === Входные данные — только в авторежиме === */}
      {isAuto && (
        <GlobalDataWrapper>
          <SectionCard title="Данные по системам">
            <TextControl
              name="system.loadKw"
              label="Мощность, кВт"
              control={control}
              type="number"
              error={loadKwEmpty || loadKwNegative}
              helperText={buildHelper(loadKwEmpty, loadKwNegative)}
            />
          </SectionCard>

          <SectionCard title="Данные по пару в первичном контуре">
            <TextControl
              name="steamFlow.steamPressureBar"
              label="Давление пара, Бар (и)"
              control={control}
              type="number"
              error={steamPressureEmpty || steamPressureNegative}
              helperText={buildHelper(steamPressureEmpty, steamPressureNegative)}
            />
          </SectionCard>

          <SectionCard title="Данные по параметрам пара">
            <TextControl
              name="steamThermo.enthalpySteam"
              label="Энтальпия пара, кДж/кг"
              control={control}
              type="number"
              error={enthalpySteamEmpty || enthalpySteamNegative}
              helperText={buildHelper(enthalpySteamEmpty, enthalpySteamNegative)}
            />
            <TextControl
              name="steamThermo.enthalpyCondensate"
              label="Энтальпия конденсата, кДж/кг"
              control={control}
              type="number"
              error={enthalpyCondensateEmpty || enthalpyCondensateNegative}
              helperText={buildHelper(enthalpyCondensateEmpty, enthalpyCondensateNegative)}
            />
          </SectionCard>
        </GlobalDataWrapper>
      )}

      {/* Ручной режим — селект Ду */}
      {isManual && (
        <SectionCard title="Дополнительные параметры Предохранительного клапана">
          <SelectControl
            name="safetyValve.safetyValveDu"
            label="Диаметр отвода, мм"
            control={control}
            options={options}
            error={duEmpty}
            helperText={duEmpty ? REQUIRED_MSG : undefined}
          />
        </SectionCard>
      )}

      {/* Авторежим — результаты показываются ТОЛЬКО когда canCalc = true */}
      {isAuto && canCalc && (
        <>
          <Divider sx={{ my: 4, borderBottomWidth: 2, borderColor: '#8B0000' }} />
          <Box>
            <Typography variant="h6" gutterBottom>Результаты расчёта</Typography>

            <ResultRow
              label="Давление пара"
              value={steamPressure !== null ? steamPressure.toFixed(6) : '—'}
              unit="бар"
            />

            <ResultRow
              label="Давление для ПК"
              value={
                steamPressure !== null
                  ? (steamPressure + SAFETY_VALVE_PRESSURE_MARGIN).toFixed(6)
                  : '—'
              }
              unit="бар"
              latexFormulaWithNumbers={
                steamPressure !== null
                  ? `P_{ПК} = ${steamPressure} + ${SAFETY_VALVE_PRESSURE_MARGIN} = ${(steamPressure + SAFETY_VALVE_PRESSURE_MARGIN).toFixed(6)}`
                  : ''
              }
            />

            {autoResult === null ? (
              <FormHelperText error sx={{ mx: 1.75, mt: 1, color: 'error.main' }}>
                Не удалось подобрать ПК: расход {steamFlow.toFixed(6)} кг/ч
                превышает пропускную способность всех Ду при давлении настройки{' '}
                {(steamPressure ?? 0) + SAFETY_VALVE_PRESSURE_MARGIN} бар
                (или давление вне таблицы).
              </FormHelperText>
            ) : (
              <>
                <ResultRow
                  label="Давление настройки (наименьшее стандартное ≥ Давление для ПК)"
                  value={String(autoResult.rowG)}
                  unit="бар"
                />

                <ResultRow
                  label="Расход пара"
                  value={steamFlow.toFixed(6)}
                  unit="кг/ч"
                  latexFormulaWithNumbers={`G = \\frac{${loadKw} \\cdot 3600}{${enthalpySteam} - ${enthalpyCondensate}} \\cdot 0.99 = ${steamFlow.toFixed(6)}`}
                />

                {/* Табличка ПК с подсветкой строки и столбца */}
                <TableContainer component={Paper} variant="outlined" sx={{ my: 3 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                        <TableCell sx={{ fontWeight: 'bold' }}>
                          P (бар) \ Ду (мм)
                        </TableCell>
                        {SAFETY_VALVE_TABLE.headers.pressure_columns.map((du) => {
                          const isColSelected = du === autoResult.dn;
                          return (
                            <TableCell
                              key={du}
                              align="right"
                              sx={
                                isColSelected
                                  ? { fontWeight: 'bold', bgcolor: '#fdecea' }
                                  : { fontWeight: 'bold' }
                              }
                            >
                              {du}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {SAFETY_VALVE_TABLE.rows.map((row) => {
                        const isRowSelected = row.G === autoResult.rowG;
                        return (
                          <TableRow
                            key={row.G}
                            sx={
                              isRowSelected
                                ? { bgcolor: '#fdecea', '& td': { fontWeight: 'bold' } }
                                : undefined
                            }
                          >
                            <TableCell>{row.G}</TableCell>
                            {row.P.map((cap, i) => {
                              const du = SAFETY_VALVE_TABLE.headers.pressure_columns[i];
                              const isColSelected = du === autoResult.dn;
                              return (
                                <TableCell
                                  key={du}
                                  align="right"
                                  sx={
                                    isColSelected && !isRowSelected
                                      ? { bgcolor: '#fdecea', fontWeight: 'bold' }
                                      : undefined
                                  }
                                >
                                  {cap === 0 ? '—' : cap}
                                </TableCell>
                              );
                            })}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>

                <ResultRow
                  label="Расход пара по таблице"
                  value={String(autoResult.capacity)}
                  unit="кг/ч"
                />

                <ResultRow
                  label="Диаметр отвода"
                  value={String(autoResult.dn)}
                  unit="мм"
                />
              </>
            )}
          </Box>
        </>
      )}
    </Box>
  );
}