export interface EarlyWarningWeights {
  absenceThresholdPct: number;
  absenceWeight: number;
  consecutiveAbsenceWeight: number;
  gradeDropThresholdPct: number;
  gradeDropWeight: number;
  behaviorIncidentWeight: number;
  missingTaskWeight: number;
}

export const DEFAULT_EARLY_WARNING_WEIGHTS: EarlyWarningWeights = {
  absenceThresholdPct: 10,
  absenceWeight: 35,
  consecutiveAbsenceWeight: 20,
  gradeDropThresholdPct: 12,
  gradeDropWeight: 25,
  behaviorIncidentWeight: 12,
  missingTaskWeight: 8,
};

