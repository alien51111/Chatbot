import { Injectable } from '@nestjs/common';
import {
  questionFreeTextAnswerKey,
  questionMcAnswerKey,
  questionYesNoAnswerKey,
} from '../domain/answer-keys';
import {
  SerializedFlowGraph,
  ValidationIssue,
  ValidationReport,
} from '../domain/flow.types';
import { edgeKey, getOutputHandles } from '../domain/node-visibility';

@Injectable()
export class FlowValidatorService {
  validate(graph: SerializedFlowGraph): ValidationReport {
    const errors: ValidationIssue[] = [];
    const warnings: ValidationIssue[] = [];
    const { nodes, edges } = graph;

    const triggers = nodes.filter((n) => n.type === 'trigger');
    if (triggers.length !== 1) {
      errors.push({
        code: 'TRIGGER_COUNT',
        message: 'A flow must have exactly one Trigger node.',
        severity: 'error',
      });
    }

    const ends = nodes.filter(
      (n) => n.type === 'end' || n.type === 'endQualified' || n.type === 'endNotQualified',
    );
    if (ends.length === 0) {
      errors.push({
        code: 'MISSING_END',
        message: 'A flow must have at least one End node.',
        severity: 'error',
      });
    }

    const nodeIds = new Set(nodes.map((n) => n.id));
    for (const edge of edges) {
      if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
        errors.push({
          code: 'DANGLING_EDGE',
          message: `Edge ${edge.id} references a missing node.`,
          severity: 'error',
        });
      }
    }

    if (triggers.length === 1) {
      const triggerId = triggers[0]!.id;
      const adj = new Map<string, string[]>();
      for (const edge of edges) {
        if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
        const list = adj.get(edge.source) ?? [];
        list.push(edge.target);
        adj.set(edge.source, list);
      }

      const seen = new Set<string>();
      const queue = [triggerId];
      while (queue.length) {
        const id = queue.pop()!;
        if (seen.has(id)) continue;
        seen.add(id);
        for (const target of adj.get(id) ?? []) queue.push(target);
      }

      if (seen.size !== nodes.length) {
        errors.push({
          code: 'DISCONNECTED_NODES',
          message:
            'Every node must be reachable from the Trigger (no disconnected nodes).',
          severity: 'error',
        });
      }
    }

    const answerKeys: string[] = [];
    for (const node of nodes) {
      const data = node.data ?? {};
      if (node.type === 'questionYesNo') {
        answerKeys.push(questionYesNoAnswerKey(data));
      } else if (node.type === 'questionFreeText') {
        answerKeys.push(questionFreeTextAnswerKey(data));
      } else if (node.type === 'questionMultipleChoice') {
        answerKeys.push(questionMcAnswerKey(data));
      }
    }

    const keyCounts = new Map<string, number>();
    for (const key of answerKeys) {
      keyCounts.set(key, (keyCounts.get(key) ?? 0) + 1);
    }
    for (const [key, count] of keyCounts) {
      if (count > 1) {
        errors.push({
          code: 'DUPLICATE_ANSWER_KEY',
          message: `Two or more questions use the same answer key '${key}'. Each question text must be unique.`,
          severity: 'error',
        });
      }
    }

    for (const node of nodes) {
      const handles = getOutputHandles(node.type, node.data ?? {});
      for (const handle of handles) {
        const key = edgeKey(node.id, handle);
        if (!edges.some((e) => edgeKey(e.source, e.sourceHandle?.trim() || 'out') === key)) {
          warnings.push({
            code: 'UNCONNECTED_OUTPUT',
            message: `Node "${node.label || node.id}" has an unconnected output (${handle}).`,
            nodeId: node.id,
            severity: 'warning',
          });
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
}
