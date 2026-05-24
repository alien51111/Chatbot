import { Injectable } from '@nestjs/common';
import {
  edgeKey,
  getNodeVisibility,
  getOutputHandles,
} from '../domain/node-visibility';
import {
  ExecutionGraph,
  SerializedFlowGraph,
} from '../domain/flow.types';

@Injectable()
export class FlowGraphBuilder {
  build(graph: SerializedFlowGraph): ExecutionGraph {
    const nodes: ExecutionGraph['nodes'] = {};
    let triggerNodeId = '';

    for (const node of graph.nodes) {
      if (node.type === 'trigger') {
        triggerNodeId = node.id;
      }

      nodes[node.id] = {
        id: node.id,
        type: node.type,
        visibility: getNodeVisibility(node.type),
        label: node.label,
        data: node.data ?? {},
        platformPayload: node.platformPayload,
        outputHandles: getOutputHandles(node.type, node.data ?? {}),
      };
    }

    const edges: ExecutionGraph['edges'] = {};
    for (const edge of graph.edges) {
      const handle = edge.sourceHandle?.trim() || 'out';
      edges[edgeKey(edge.source, handle)] = edge.target;
    }

    if (!triggerNodeId) {
      throw new Error('Flow graph is missing a trigger node');
    }

    return {
      flowId: graph.flowId,
      flowName: graph.flowName,
      greeting: graph.greeting ?? { enabled: false, text: '' },
      nodes,
      edges,
      triggerNodeId,
    };
  }
}
