// TODO(Member 2): Replace this stub with the Rules & Evaluation Lab dashboard.
import type { DatasetSample, RulesEvalLabProps } from '../types';
import datasetJson from '../data/dataset.json';
import failureCases from '../data/failureCases';

const dataset = datasetJson as DatasetSample[];

export function RulesEvalLab({
  rules,
  onToggleRule,
  onResetRules,
}: RulesEvalLabProps) {
  return (
