// src/components/form/tabs/CondensateTrapTab.tsx

import { useEffect, useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import {
  Box,
  Typography,
  Divider,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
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
import { RadioControl } from '../../controls/RadioControl';
import { GlobalDataWrapper } from '../GlobalDataWrapper';
import { ResultRow } from '../ResultRow';
import type { InputData } from '../../../core/types';
import { calcSteamFlow } from '../../../core/calc/steamPipeTabCalc';
import {
  getSelectedTrapCapacity,
  AUTO_TRAP_RESERVE_FACTOR,
  TRAP_DESIGN_DELTA_P_OPTIONS,
  TRAP_TYPE_DELTA_P_OPTIONS,
  TRAP_DUS,
  selectTrapDesignDeltaP,
  selectTrapTypeDeltaP,
  selectTrapDu,
} from '../../../core/calc/condensateTrapTabCalc';

const RESERVE_MIN = 2;
const RESERVE_MAX = 3;
const REQUIRED_MSG = 'Обязательное поле';
const NEGATIVE_MSG = 'Значение не может быть отрицательным';
const MODE_REQUIRED_MSG = 'Выберите режим подбора';

function toNumberOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function CondensateTrapTab() {
  const { control, setValue, watch } = useFormContext<InputData>();

  const tabModeRaw = useWatch({ control, name: 'condensateTrap.mode' });
  const tabMode = tabModeRaw ?? '';
  const modeEmpty = tabMode === '';
  const isAuto = tabMode === 'auto';
  const isManual = tabMode === 'manual';

  const loadKwInput = useWatch({ control, name: 'system.loadKw' });
  const enthalpySteamInput = useWatch({ control, name: 'steamThermo.enthalpySteam' });
  const enthalpyCondensateInput = useWatch({ control, name: 'steamThermo.enthalpyCondensate' });
  const steamPressureInput = useWatch({ control, name: 'steamFlow.steamPressureBar' });
  const condensatePressureInput = useWatch({ control, name: 'steamFlow.condensateLinePressureBar' });
  const trapReserveFactorInput = useWatch({ control, name: 'condensateTrap.trapReserveFactor' });

  const prevModeRef = useRef<string>('');

  // Ручной выбор (в авто не используется)
  const selectedDu = watch('results.trap.trapDu');
  const selectedDeltaP = watch('results.trap.trapDesignDeltaP');
  const selectedTrapType = watch('results.trap.trapTypeDeltaP');

  useEffect(() => {
    const prev = prevModeRef.current;
    prevModeRef.current = tabMode;

    if (prev && prev !== tabMode && isManual) {
      setValue('results.trap.trapDu', undefined);
      setValue('results.trap.trapDesignDeltaP', undefined);
      setValue('results.trap.trapTypeDeltaP', undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabMode]);

  // 1. Приведение к числам
  const loadKw = toNumberOrNull(loadKwInput);
  const enthalpySteam = toNumberOrNull(enthalpySteamInput);
  const enthalpyCondensate = toNumberOrNull(enthalpyCondensateInput);
  const steamPressure = toNumberOrNull(steamPressureInput);
  const condensatePressure = toNumberOrNull(condensatePressureInput);

  // В авторежиме запас фиксирован — 2.5
  const trapReserveFactor = isAuto
    ? AUTO_TRAP_RESERVE_FACTOR
    : toNumberOrNull(trapReserveFactorInput);

  // 2. Валидация обязательности
  const loadKwEmpty = loadKw === null;
  const enthalpySteamEmpty = enthalpySteam === null;
  const enthalpyCondensateEmpty = enthalpyCondensate === null;
  const steamPressureEmpty = steamPressure === null;
  const condensatePressureEmpty = condensatePressure === null;
  // В авто reserve всегда 2.5 — не валидируем
  const reserveEmpty = !isAuto && trapReserveFactor === null;

  // 2a. Валидация отрицательных значений
  const loadKwNegative = loadKw !== null && loadKw < 0;
  const enthalpySteamNegative = enthalpySteam !== null && enthalpySteam < 0;
  const enthalpyCondensateNegative = enthalpyCondensate !== null && enthalpyCondensate < 0;
  const steamPressureNegative = steamPressure !== null && steamPressure < 0;
  const condensatePressureNegative = condensatePressure !== null && condensatePressure < 0;
  const reserveNegative =
    !isAuto && trapReserveFactor !== null && trapReserveFactor < 0;

  // 3. Валидация диапазона запаса 2–3 (только ручной)
  const reserveOutOfRange =
    !isAuto &&
    !reserveEmpty &&
    !reserveNegative &&
    trapReserveFactor !== null &&
    (trapReserveFactor < RESERVE_MIN || trapReserveFactor > RESERVE_MAX);

  // 4. Есть ли ошибки во входных полях
  const hasInputErrors =
    modeEmpty ||
    loadKwEmpty || loadKwNegative ||
    enthalpySteamEmpty || enthalpySteamNegative ||
    enthalpyCondensateEmpty || enthalpyCondensateNegative ||
    steamPressureEmpty || steamPressureNegative ||
    condensatePressureEmpty || condensatePressureNegative ||
    reserveEmpty || reserveNegative || reserveOutOfRange;

  const canCalc = !hasInputErrors;

  // 5. Ручной режим: обязательные селекты
  const duMissing = isManual && toNumberOrNull(selectedDu) === null;
  const deltaPMissing = isManual && toNumberOrNull(selectedDeltaP) === null;
  const trapTypeMissing = isManual && toNumberOrNull(selectedTrapType) === null;

  // 6. Расчёты
  const steamFlow =
    canCalc && loadKw !== null && enthalpySteam !== null && enthalpyCondensate !== null
      ? calcSteamFlow(loadKw, enthalpySteam, enthalpyCondensate)
      : 0;

  const deltaP =
    canCalc && steamPressure !== null && condensatePressure !== null
      ? Math.max(steamPressure - condensatePressure, 0)
      : 0;

  const requiredFlow =
    canCalc && steamFlow && trapReserveFactor
      ? steamFlow * trapReserveFactor
      : 0;

  // 7. Авторежим: подбор designDeltaP, typeDeltaP, du
  const autoDesignDeltaP = isAuto ? selectTrapDesignDeltaP(deltaP) : null;
  const autoTypeDeltaP = isAuto && steamPressure !== null
    ? selectTrapTypeDeltaP(steamPressure)
    : null;
  const autoDuResult = isAuto && canCalc
    ? selectTrapDu(autoDesignDeltaP, autoTypeDeltaP, requiredFlow)
    : null;

  // Финальные выбранные значения для отображения
  const effectiveDesignDeltaP = isAuto ? autoDesignDeltaP : toNumberOrNull(selectedDeltaP);
  const effectiveTypeDeltaP = isAuto ? autoTypeDeltaP : toNumberOrNull(selectedTrapType);
  const effectiveDu = isAuto ? (autoDuResult?.du ?? null) : toNumberOrNull(selectedDu);

  // 8. Итоговая пропускная способность
  const finalCapacity =
    effectiveDu !== null &&
    effectiveDesignDeltaP !== null &&
    effectiveTypeDeltaP !== null
      ? getSelectedTrapCapacity(effectiveDu, effectiveDesignDeltaP, effectiveTypeDeltaP)
      : null;

  // 9. Проверка достаточности
  const isSufficient = finalCapacity !== null && finalCapacity >= requiredFlow;

  // Авто: не удалось подобрать Ду
  const autoDuNotFound =
    isAuto && canCalc && autoDuResult === null;

  // Ручной: выбран тип, но capacity нет
  const capacityMissing =
    isManual &&
    effectiveDu !== null &&
    effectiveDesignDeltaP !== null &&
    effectiveTypeDeltaP !== null &&
    finalCapacity === null;

  // 10. Сохранение результатов
  useEffect(() => {
    if (!canCalc) {
      setValue('results.trap.trapSteamFlowKgH', undefined);
      setValue('results.trap.trapReserveFactor', undefined);
      setValue('results.trap.trapDeltaP', undefined);
      setValue('results.trap.trapRequiredFlowKgH', undefined);
      setValue('results.trap.trapActualCapacityKgH', undefined);
      setValue('results.trap.trapIsSufficient', undefined);
      if (isAuto) {
        setValue('results.trap.trapDu', undefined);
        setValue('results.trap.trapDesignDeltaP', undefined);
        setValue('results.trap.trapTypeDeltaP', undefined);
      }
      return;
    }

    setValue('results.trap.trapSteamFlowKgH', steamFlow);
    setValue('results.trap.trapReserveFactor', trapReserveFactor ?? undefined);
    setValue('results.trap.trapDeltaP', deltaP);
    setValue('results.trap.trapRequiredFlowKgH', requiredFlow);

    if (isAuto) {
      setValue('results.trap.trapDesignDeltaP', autoDesignDeltaP ?? undefined);
      setValue('results.trap.trapTypeDeltaP', autoTypeDeltaP ?? undefined);
      setValue('results.trap.trapDu', autoDuResult?.du ?? undefined);
    }

    setValue('results.trap.trapActualCapacityKgH', finalCapacity ?? undefined);
    setValue('results.trap.trapIsSufficient', isSufficient);
  }, [
    canCalc,
    steamFlow,
    trapReserveFactor,
    deltaP,
    requiredFlow,
    finalCapacity,
    isSufficient,
    setValue,
    isAuto,
    autoDesignDeltaP,
    autoTypeDeltaP,
    autoDuResult,
  ]);

  // 11. LaTeX
  const flowFormula =
    steamFlow > 0
      ? `G = \\frac{${loadKw} \\cdot 3600}{${enthalpySteam} - ${enthalpyCondensate}} \\cdot 0.99 = ${steamFlow.toFixed(6)}`
      : '';

  const deltaPFormula =
    deltaP > 0
      ? `\\Delta P = ${steamPressure} - ${condensatePressure} = ${deltaP.toFixed(6)}`
      : '';

  const requiredFlowFormula =
    requiredFlow > 0 && trapReserveFactor
      ? `G_{тр} = ${steamFlow.toFixed(6)} \\cdot ${trapReserveFactor} = ${requiredFlow.toFixed(6)}`
      : '';

  const helperSx = {
    mx: 1.75,
    mt: 0.5,
    color: 'error.main',
  } as const;

  const buildHelper = (
    empty: boolean,
    negative: boolean,
    rangeMsg?: string,
  ): string | undefined => {
    if (empty) return REQUIRED_MSG;
    if (negative) return NEGATIVE_MSG;
    return rangeMsg;
  };

  // Показывать табличку: в ручном — после выбора designDeltaP;
  // в авто — если удалось подобрать designDeltaP.
  const showTable =
    canCalc &&
    effectiveDesignDeltaP !== null;

  return (
    <Box>
      <Box sx={{ mb: 3, p: 2, bgcolor: '#f0f4ff', borderRadius: 1 }}>
        <RadioControl
          name="condensateTrap.mode"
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
          <TextControl
            name="steamFlow.condensateLinePressureBar"
            label="Давление в конденсатной линии, Бар (и)"
            control={control}
            type="number"
            error={condensatePressureEmpty || condensatePressureNegative}
            helperText={buildHelper(condensatePressureEmpty, condensatePressureNegative)}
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

      {/* Блок «Доп. параметры» — только в ручном режиме.
          В авторежиме запас фиксирован (AUTO_TRAP_RESERVE_FACTOR = 2.5). */}
      {isManual && (
        <SectionCard title="Дополнительные параметры Конденсатоотводчика">
          <TextControl
            name="condensateTrap.trapReserveFactor"
            label={`Запас на расход (${RESERVE_MIN}-${RESERVE_MAX})`}
            control={control}
            type="number"
            error={reserveEmpty || reserveNegative || reserveOutOfRange}
            helperText={buildHelper(
              reserveEmpty,
              reserveNegative,
              reserveOutOfRange
                ? `Вне диапазона ${RESERVE_MIN}–${RESERVE_MAX} (сейчас ${trapReserveFactor?.toFixed(6)}).`
                : undefined,
            )}
          />
        </SectionCard>
      )}

      {canCalc && (
        <>
          <Divider sx={{ my: 4, borderBottomWidth: 2, borderColor: '#8B0000' }} />
          <Box>
            <Typography variant="h6" gutterBottom>
              Результаты расчёта
            </Typography>

            <ResultRow
              label="Расход пара"
              value={steamFlow.toFixed(6)}
              unit="кг/ч"
              latexFormulaWithNumbers={flowFormula}
            />

            <ResultRow
              label="Перепад давления"
              value={deltaP.toFixed(6)}
              unit="бар"
              latexFormulaWithNumbers={deltaPFormula}
            />

            <ResultRow
              label="Запас на расход"
              value={trapReserveFactor !== null ? trapReserveFactor.toFixed(6) : '—'}
              unit=""
            />

            <ResultRow
              label="Расход для конденсатоотводчика"
              value={requiredFlow.toFixed(6)}
              unit="кг/ч"
              latexFormulaWithNumbers={requiredFlowFormula}
            />

            {/* Ручной режим: селекты */}
            {isManual && (
              <>
                <FormControl
                  fullWidth
                  size="small"
                  error={deltaPMissing}
                  variant="outlined"
                  sx={{ mb: 2 }}
                >
                  <InputLabel>Выбор расчётного перепада (бар)</InputLabel>
                  <Select
                    value={selectedDeltaP ?? ''}
                    label="Выбор расчётного перепада (бар)"
                    onChange={(e) => {
                      const v = String(e.target.value);
                      setValue('results.trap.trapDesignDeltaP', v === '' ? undefined : Number(v));
                    }}
                  >
                    {TRAP_DESIGN_DELTA_P_OPTIONS.map((dp) => (
                      <MenuItem key={dp} value={dp}>
                        {dp}
                      </MenuItem>
                    ))}
                  </Select>
                  {deltaPMissing && (
                    <FormHelperText sx={helperSx}>{REQUIRED_MSG}</FormHelperText>
                  )}
                </FormControl>

                {toNumberOrNull(selectedDeltaP) !== null && (
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                      gap: 2,
                      mb: 3,
                    }}
                  >
                    <FormControl
                      fullWidth
                      size="small"
                      error={trapTypeMissing || capacityMissing}
                      variant="outlined"
                    >
                      <InputLabel>Выбор перепада конденсатоотводчика (бар)</InputLabel>
                      <Select
                        value={selectedTrapType ?? ''}
                        label="Выбор перепада конденсатоотводчика (бар)"
                        onChange={(e) => {
                          const v = String(e.target.value);
                          setValue('results.trap.trapTypeDeltaP', v === '' ? undefined : Number(v));
                        }}
                      >
                        {TRAP_TYPE_DELTA_P_OPTIONS.map((dp) => (
                          <MenuItem key={dp} value={dp}>
                            {dp}
                          </MenuItem>
                        ))}
                      </Select>
                      {trapTypeMissing && (
                        <FormHelperText sx={helperSx}>{REQUIRED_MSG}</FormHelperText>
                      )}
                      {capacityMissing && (
                        <FormHelperText sx={helperSx}>
                          Для Ду {selectedDu} мм, расчётного перепада {selectedDeltaP} бар и типа{' '}
                          {selectedTrapType} бар пропускной способности нет.
                        </FormHelperText>
                      )}
                    </FormControl>

                    <FormControl
                      fullWidth
                      size="small"
                      error={duMissing || capacityMissing}
                      variant="outlined"
                    >
                      <InputLabel>Выбор Ду (мм)</InputLabel>
                      <Select
                        value={selectedDu ?? ''}
                        label="Выбор Ду (мм)"
                        onChange={(e) => {
                          const v = String(e.target.value);
                          setValue('results.trap.trapDu', v === '' ? undefined : Number(v));
                        }}
                      >
                        {TRAP_DUS.map((du) => (
                          <MenuItem key={du} value={du}>
                            {du}
                          </MenuItem>
                        ))}
                      </Select>
                      {duMissing && (
                        <FormHelperText sx={helperSx}>{REQUIRED_MSG}</FormHelperText>
                      )}
                      {capacityMissing && (
                        <FormHelperText sx={helperSx}>
                          Для Ду {selectedDu} мм, расчётного перепада {selectedDeltaP} бар и типа{' '}
                          {selectedTrapType} бар пропускной способности нет.
                        </FormHelperText>
                      )}
                    </FormControl>
                  </Box>
                )}
              </>
            )}

            {/* Авторежим: показываем выбранные значения */}
            {isAuto && (
              <Box sx={{ display: 'grid', gap: 1, mb: 3 }}>
                {autoDuNotFound ? (
                  <FormHelperText error sx={helperSx}>
                    Не удалось подобрать конденсатоотводчик: расход {requiredFlow.toFixed(6)} кг/ч
                    превышает пропускную способность всех вариантов при расчётном перепаде{' '}
                    {effectiveDesignDeltaP ?? '—'} бар и типе {effectiveTypeDeltaP ?? '—'} бар.
                  </FormHelperText>
                ) : (
                  <>
                    <ResultRow
                      label="Расчётный перепад (наибольший стандартный ≤ Перепад давления)"
                      value={effectiveDesignDeltaP !== null ? String(effectiveDesignDeltaP) : '—'}
                      unit="бар"
                    />
                    <ResultRow
                      label="Выбранный перепад (наименьший стандартный ≥ Давление пара)"
                      value={effectiveTypeDeltaP !== null ? String(effectiveTypeDeltaP) : '—'}
                      unit="бар"
                    />
                    <ResultRow
                      label="Ду конденсатоотводчика (наименьший стандартный подходящий)"
                      value={effectiveDu !== null ? String(effectiveDu) : '—'}
                      unit="мм"
                    />
                  </>
                )}
              </Box>
            )}

            {/* Табличка «Ду × Тип» — в ручном и в авто */}
            {showTable && (
              <TableContainer component={Paper} variant="outlined" sx={{ mb: 3 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                      <TableCell sx={{ fontWeight: 'bold' }}>Тип (перепад)</TableCell>
                      {TRAP_DUS.map((du) => {
                        const isDuSelected = effectiveDu !== null && du === effectiveDu;
                        return (
                          <TableCell
                            key={du}
                            align="right"
                            sx={
                              isDuSelected
                                ? { fontWeight: 'bold', bgcolor: '#fdecea' }
                                : { fontWeight: 'bold' }
                            }
                          >
                            Ду {du}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {TRAP_TYPE_DELTA_P_OPTIONS.map((type) => {
                      const isTypeSelected =
                        effectiveTypeDeltaP !== null && type === effectiveTypeDeltaP;
                      return (
                        <TableRow
                          key={type}
                          sx={
                            isTypeSelected
                              ? {
                                  bgcolor: '#fdecea',
                                  '& td': { fontWeight: 'bold' },
                                }
                              : undefined
                          }
                        >
                          <TableCell>{type} бар</TableCell>
                          {TRAP_DUS.map((du) => {
                            const isDuSelected =
                              effectiveDu !== null && du === effectiveDu;
                            const capacity = getSelectedTrapCapacity(
                              du,
                              effectiveDesignDeltaP!,
                              type,
                            );
                            return (
                              <TableCell
                                key={du}
                                align="right"
                                sx={
                                  isDuSelected
                                    ? { bgcolor: '#fdecea', fontWeight: 'bold' }
                                    : undefined
                                }
                              >
                                {capacity !== null ? capacity : '—'}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}

            {/* Итог + проверка достаточности */}
            {!capacityMissing &&
              !autoDuNotFound &&
              effectiveTypeDeltaP !== null &&
              effectiveDu !== null && (
                <>
                  {finalCapacity !== null && (
                    <>
                      <ResultRow
                        label={`Пропускная способность при перепаде ${effectiveTypeDeltaP} бар (расчётный ${effectiveDesignDeltaP} бар) и Ду ${effectiveDu}`}
                        value={finalCapacity.toString()}
                        unit="кг/ч"
                      />

                      {!isSufficient && (
                        <FormHelperText error sx={helperSx}>
                          Пропускная способность {finalCapacity} кг/ч меньше требуемой{' '}
                          {requiredFlow.toFixed(6)} кг/ч.
                        </FormHelperText>
                      )}
                    </>
                  )}
                </>
              )}
          </Box>
        </>
      )}

      {!isManual && !isAuto && !modeEmpty && (
        <Box
          sx={{
            mt: 4,
            p: 4,
            textAlign: 'center',
            bgcolor: '#fafafa',
            borderRadius: 2,
            border: '1px dashed #ccc',
          }}
        >
          <Typography color="text.secondary">
            Выберите режим подбора.
          </Typography>
        </Box>
      )}
    </Box>
  );
}