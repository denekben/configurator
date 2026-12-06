// src/components/form/tabs/MakeUpTab.tsx

import { useEffect } from 'react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import {
  Box,
  Typography,
  Divider,
  Checkbox,
  FormControlLabel,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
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
import {
  calcMakeupFlow,
  calcMakeupEstimatedDu,
  calcMakeupActualSpeed,
  AUTO_MAKEUP_VOLUME_COEF,
  AUTO_MAKEUP_SPEED_MS,
  MAKEUP_STANDARD_DUS,
  selectMakeupStandardDu,
} from '../../../core/calc/makeUpTabCalc';

const REQUIRED_MSG = 'Обязательное поле';
const NEGATIVE_MSG = 'Значение не может быть отрицательным';
const MODE_REQUIRED_MSG = 'Выберите режим подбора';

function toNumberOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function isEmptyString(v: unknown): boolean {
  return v === undefined || v === null || v === '';
}

export function MakeUpTab() {
  const { control, setValue } = useFormContext<InputData>();

  const tabModeRaw = useWatch({ control, name: 'makeUp.mode' });
  const tabMode = tabModeRaw ?? '';
  const modeEmpty = tabMode === '';
  const isAuto = tabMode === 'auto';
  const isManual = tabMode === 'manual';

  const loadKwInput = useWatch({ control, name: 'system.loadKw' });
  const systemVolumeLInput = useWatch({ control, name: 'system.systemVolumeL' });

  const volumeCoefInput = useWatch({ control, name: 'makeUp.makeupVolumeCoef' });
  const preliminarySpeedInput = useWatch({ control, name: 'makeUp.makeupPreliminarySpeed' });
  const standardDuInput = useWatch({ control, name: 'makeUp.makeupStandardDu' });
  const editStandardDu = useWatch({ control, name: 'makeUp.editStandardDu' }) ?? false;

  const loadKw = toNumberOrNull(loadKwInput);
  const systemVolumeL = toNumberOrNull(systemVolumeLInput);
  const preliminarySpeed = toNumberOrNull(preliminarySpeedInput);
  const standardDuNum = toNumberOrNull(standardDuInput);

  // В авто — фиксированные значения (по ответам заказчика).
  const volumeCoef = isAuto
    ? AUTO_MAKEUP_VOLUME_COEF
    : toNumberOrNull(volumeCoefInput);

  const effectiveSpeedMs = isAuto
    ? AUTO_MAKEUP_SPEED_MS
    : preliminarySpeed;

  const loadKwEmpty = loadKw === null;
  const volumeCoefEmpty = !isAuto && isEmptyString(volumeCoefInput);
  const preliminarySpeedEmpty = !isAuto && preliminarySpeed === null;
  const standardDuEmpty = isManual && isEmptyString(standardDuInput);

  const loadKwNegative = loadKw !== null && loadKw < 0;
  const systemVolumeLNegative = systemVolumeL !== null && systemVolumeL < 0;
  const preliminarySpeedNegative = !isAuto && preliminarySpeed !== null && preliminarySpeed < 0;

  const commonErrors =
    modeEmpty ||
    loadKwEmpty || loadKwNegative;

  const manualErrors =
    isManual &&
    (volumeCoefEmpty || preliminarySpeedEmpty || preliminarySpeedNegative || standardDuEmpty);

  const hasInputErrors = commonErrors || manualErrors;
  const canCalc = !hasInputErrors;

  const standardDus = MAKEUP_STANDARD_DUS.map(v => ({ value: String(v), label: String(v) }));

  const flow = canCalc
    ? calcMakeupFlow(loadKw ?? 0, volumeCoef ?? 0, systemVolumeL ?? undefined)
    : 0;

  const estimatedDu = (canCalc && flow && effectiveSpeedMs)
    ? calcMakeupEstimatedDu(flow, effectiveSpeedMs)
    : 0;

  // АВТО: подбор Ду и скорости
  const autoResult = isAuto && canCalc && flow > 0
    ? selectMakeupStandardDu(flow)
    : null;

  // Финальные Ду и скорость
  const effectiveStandardDu = isAuto
    ? (autoResult?.dn ?? null)
    : standardDuNum;

  const actualSpeed = isAuto
    ? (autoResult?.speed ?? 0)
    : (canCalc && flow && standardDuNum
        ? calcMakeupActualSpeed(flow, standardDuNum)
        : 0);

  // Сохранение результатов (вложенные пути results.makeUp.*).
  useEffect(() => {
    if (!canCalc) {
      setValue('results.makeUp.makeupVolumeCoef', undefined);
      setValue('results.makeUp.makeupFlowM3h', undefined);
      setValue('results.makeUp.makeupPreliminarySpeed', undefined);
      setValue('results.makeUp.makeupEstimatedDuMm', undefined);
      setValue('results.makeUp.makeupStandardDuMm', undefined);
      setValue('results.makeUp.makeupActualSpeedMs', undefined);
      return;
    }

    setValue(
      'results.makeUp.makeupVolumeCoef',
      volumeCoef != null ? String(volumeCoef) : undefined,
    );
    setValue('results.makeUp.makeupFlowM3h', flow);
    setValue('results.makeUp.makeupPreliminarySpeed', effectiveSpeedMs ?? undefined);
    setValue(
      'results.makeUp.makeupEstimatedDuMm',
      estimatedDu > 0 ? estimatedDu : undefined,
    );
    setValue('results.makeUp.makeupStandardDuMm', effectiveStandardDu ?? undefined);
    setValue(
      'results.makeUp.makeupActualSpeedMs',
      actualSpeed > 0 ? actualSpeed : undefined,
    );
  }, [
    canCalc,
    volumeCoef,
    flow,
    effectiveSpeedMs,
    estimatedDu,
    effectiveStandardDu,
    actualSpeed,
    setValue,
  ]);

  const isVolumeBased = (systemVolumeL ?? 0) > 0;

  const flowFormula = flow > 0
    ? isVolumeBased
      ? `G = \\frac{${systemVolumeL}}{5000} = ${flow.toFixed(6)}`
      : `G = \\frac{${loadKw} \\cdot ${volumeCoef}}{5 \\cdot 1000} = ${flow.toFixed(6)}`
    : '';

  const estimatedDuFormula = estimatedDu > 0
    ? `d' = 18.8 \\cdot \\sqrt{\\frac{${flow.toFixed(6)}}{${effectiveSpeedMs}}} = ${estimatedDu.toFixed(6)}`
    : '';

  const actualSpeedFormula = actualSpeed > 0 && effectiveStandardDu
    ? `v = ${flow.toFixed(6)} \\cdot \\left(\\frac{18.8}{${effectiveStandardDu}}\\right)^2 = ${actualSpeed.toFixed(6)}`
    : '';

  const buildHelper = (empty: boolean, negative: boolean): string | undefined =>
    empty ? REQUIRED_MSG : negative ? NEGATIVE_MSG : undefined;

  return (
    <Box>
      <Box sx={{ mb: 3, p: 2, bgcolor: '#f0f4ff', borderRadius: 1 }}>
        <RadioControl
          name="makeUp.mode"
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
          <TextControl
            name="system.systemVolumeL"
            label="Объём системы (если есть), л"
            control={control}
            type="number"
            error={systemVolumeLNegative}
            helperText={systemVolumeLNegative ? NEGATIVE_MSG : undefined}
          />
        </SectionCard>
      </GlobalDataWrapper>

      {/* Доп. параметры — только в ручном */}
      {isManual && (
        <SectionCard title="Дополнительные параметры Подпитки">
          <SelectControl
            name="makeUp.makeupVolumeCoef"
            label="Коэффициент объёма, л/кВт"
            control={control}
            options={[
              { value: '15', label: '15' },
              { value: '8.5', label: '8.5' },
            ]}
            error={volumeCoefEmpty}
            helperText={volumeCoefEmpty ? REQUIRED_MSG : undefined}
          />

          <TextControl
            name="makeUp.makeupPreliminarySpeed"
            label="Скорость в первом приближении, м/с"
            control={control}
            type="number"
            error={preliminarySpeedEmpty || preliminarySpeedNegative}
            helperText={buildHelper(preliminarySpeedEmpty, preliminarySpeedNegative)}
          />

          <Controller
            name="makeUp.editStandardDu"
            control={control}
            render={({ field }) => (
              <Tooltip title="Может повлиять на расчёты других компонентов">
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={!!field.value}
                      onChange={(e) => field.onChange(e.target.checked)}
                      size="small"
                    />
                  }
                  label={
                    <Typography variant="body2" color="text.secondary">
                      Редактировать Ду (повлияет на Выбор запорной арматуры (Подпитка))
                    </Typography>
                  }
                  sx={{ mt: -1, mb: -1.5 }}
                />
              </Tooltip>
            )}
          />

          <Controller
            name="makeUp.makeupStandardDu"
            control={control}
            render={({ field }) => (
              <FormControl
                fullWidth
                size="small"
                error={standardDuEmpty}
                disabled={!editStandardDu}
              >
                <InputLabel id="makeup-standard-du-label">Стандартный Ду</InputLabel>
                <Select
                  labelId="makeup-standard-du-label"
                  id="makeup-standard-du-select"
                  value={field.value ?? ''}
                  label="Стандартный Ду"
                  onChange={(e) => field.onChange(e.target.value)}
                  onBlur={field.onBlur}
                  inputRef={field.ref}
                >
                  {standardDus.map(opt => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </MenuItem>
                  ))}
                </Select>
                {standardDuEmpty && (
                  <FormHelperText>{REQUIRED_MSG}</FormHelperText>
                )}
              </FormControl>
            )}
          />
        </SectionCard>
      )}

      {/* Результаты — в обоих режимах */}
      {canCalc && (
        <>
          <Divider sx={{ my: 4, borderBottomWidth: 2, borderColor: '#8B0000' }} />
          <Box>
            <Typography variant="h6" gutterBottom>Результаты расчёта</Typography>

            <ResultRow
              label="Коэффициент объёма"
              value={volumeCoef !== null ? String(volumeCoef) : '—'}
              unit="л/кВт"
            />

            <ResultRow
              label="Расход"
              value={flow.toFixed(6)}
              unit="м³/ч"
              latexFormulaWithNumbers={flowFormula}
            />

            <ResultRow
              label="Скорость в первом приближении"
              value={effectiveSpeedMs !== null ? effectiveSpeedMs.toFixed(6) : '—'}
              unit="м/с"
            />

            <ResultRow
              label="Ориентировочный Ду"
              value={estimatedDu.toFixed(6)}
              unit="мм"
              latexFormulaWithNumbers={estimatedDuFormula}
            />

            {/* Авто: табличка Ду × Скорость + стандартный Ду */}
            {isAuto && (
              <>
                {autoResult === null ? (
                  <FormHelperText error sx={{ mx: 1.75, mt: 1, color: 'error.main' }}>
                    Не удалось подобрать стандартный Ду: скорость при всех стандартных Ду
                    превышает {AUTO_MAKEUP_SPEED_MS} м/с.
                  </FormHelperText>
                ) : (
                  <>
                    {/* Табличка «Ду × Скорость» с подсветкой выбранной строки */}
                    <TableContainer component={Paper} variant="outlined" sx={{ my: 3 }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                            <TableCell sx={{ fontWeight: 'bold' }} align="center">
                              Ду, мм
                            </TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }} align="center">
                              Скорость, м/с
                            </TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {MAKEUP_STANDARD_DUS.map((dn) => {
                            const speed = calcMakeupActualSpeed(flow, dn);
                            const isSelected = dn === autoResult.dn;
                            const fits = speed > 0 && speed <= AUTO_MAKEUP_SPEED_MS;
                            return (
                              <TableRow
                                key={dn}
                                sx={
                                  isSelected
                                    ? { bgcolor: '#fdecea', '& td': { fontWeight: 'bold' } }
                                    : undefined
                                }
                              >
                                <TableCell align="center">{dn}</TableCell>
                                <TableCell
                                  align="center"
                                  sx={!fits ? { color: 'text.disabled' } : undefined}
                                >
                                  {speed > 0 ? speed.toFixed(6) : '—'}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>

                    <ResultRow
                      label="Скорость воды"
                      value={autoResult.speed.toFixed(6)}
                      unit="м/с"
                      latexFormulaWithNumbers={actualSpeedFormula}
                    />
                    <ResultRow
                      label="Стандартный Ду (наименьший стандартный, при котором Скорость воды ≤ Скорость воды в первом приближении)"
                      value={String(autoResult.dn)}
                      unit="мм"
                    />
                  </>
                )}
              </>
            )}

            {/* Ручной: скорость при выбранном Ду */}
            {isManual && (
              <ResultRow
                label="Скорость воды"
                value={actualSpeed.toFixed(6)}
                unit="м/с"
                latexFormulaWithNumbers={actualSpeedFormula}
              />
            )}
          </Box>
        </>
      )}
    </Box>
  );
}