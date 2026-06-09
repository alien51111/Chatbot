import { Injectable } from '@nestjs/common';

type ConditionData = {
  qualifyThreshold?: number | null;
};

@Injectable()
export class ConditionEvaluatorService {
  evaluate(data: ConditionData, answers: Record<string, unknown>): 'yes' | 'no' {
    const threshold = Math.max(1, Math.floor(Number(data.qualifyThreshold ?? 1)));
    const yesCount = Object.values(answers).filter((v) => v === true).length;
    return yesCount >= threshold ? 'yes' : 'no';
  }
}
