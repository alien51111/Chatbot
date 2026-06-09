import { FlowNodeType, NodeVisibility } from './flow.types';

const VISIBILITY: Record<FlowNodeType, NodeVisibility> = {
  trigger: 'silent',
  sendMessage: 'render',
  questionYesNo: 'render',
  questionFreeText: 'render',
  questionMultipleChoice: 'render',
  condition: 'silent',
  end: 'terminal',
  endQualified: 'terminal',
  endNotQualified: 'terminal',
};

export function getNodeVisibility(type: FlowNodeType): NodeVisibility {
  return VISIBILITY[type];
}

export function isRenderableNode(type: FlowNodeType): boolean {
  return VISIBILITY[type] === 'render';
}

export function isSilentNode(type: FlowNodeType): boolean {
  return VISIBILITY[type] === 'silent';
}

export function isTerminalNode(type: FlowNodeType): boolean {
  return VISIBILITY[type] === 'terminal';
}

export function getOutputHandles(type: FlowNodeType, data: Record<string, unknown>): string[] {
  switch (type) {
    case 'trigger':
    case 'sendMessage':
    case 'questionFreeText':
      return ['out'];
    case 'questionYesNo':
      return ['yes', 'continue', 'no'];
    case 'condition':
      return ['yes', 'no'];
    case 'questionMultipleChoice': {
      const choices = Array.isArray(data.choices) ? data.choices : [{ label: '' }];
      return Array.from({ length: Math.max(1, choices.length) }, (_, i) => `choice-${i}`);
    }
    case 'end':
    case 'endQualified':
    case 'endNotQualified':
      return [];
    default:
      return ['out'];
  }
}

export function edgeKey(sourceId: string, handle: string): string {
  return `${sourceId}::${handle || 'out'}`;
}
