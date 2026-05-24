import { Injectable } from '@nestjs/common';

type ConditionRule = {
  variable: string;
  operator: string;
  value: string;
};

type ConditionData = {
  rules?: ConditionRule[];
  logicOperator?: 'AND' | 'OR';
  qualifyThreshold?: number | null;
};

@Injectable()
export class ConditionEvaluatorService {
  evaluate(data: ConditionData, answers: Record<string, unknown>): 'yes' | 'no' {
    const threshold = Math.max(1, Math.floor(Number(data.qualifyThreshold ?? 1)));
    const yesCount = Object.values(answers).filter((v) => v === true).length;

    let advancedPass = true;
    const rules = Array.isArray(data.rules) ? data.rules : [];

    if (rules.length > 0) {
      const results = rules.map((rule) => this.evaluateRule(rule, answers));
      advancedPass =
        data.logicOperator === 'OR'
          ? results.some(Boolean)
          : results.every(Boolean);
    }

    return yesCount >= threshold && advancedPass ? 'yes' : 'no';
  }

  private evaluateRule(
    rule: ConditionRule,
    answers: Record<string, unknown>,
  ): boolean {
    const val = answers[rule.variable];

    switch (rule.operator) {
      case 'answered_yes':
        return val === true;
      case 'answered_no':
        return val === false;
      case 'equals':
        return String(val ?? '') === rule.value;
      case 'not_equals':
        return String(val ?? '') !== rule.value;
      case 'greater_than':
        return Number(val) > Number(rule.value);
      case 'less_than':
        return Number(val) < Number(rule.value);
      default:
        return true;
    }
  }
}
