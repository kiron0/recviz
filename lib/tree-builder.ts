export interface RecursionNode {
  id: string;
  functionName: string;
  arguments: any[];
  returnValue: any;
  isMemoized: boolean;
  isBaseCase: boolean;
  children: RecursionNode[];
  depth: number;
  executionOrder: number;
  status: 'pending' | 'executing' | 'completed';
  timestamp: number;
}

export interface ExecutionTrace {
  nodes: RecursionNode[];
  totalSteps: number;
  maxDepth: number;
  executionSequence: string[];
  memoHits: number;
  totalCalls: number;
}

let nodeCounter = 0;
let executionOrder = 0;

export function resetCounters() {
  nodeCounter = 0;
  executionOrder = 0;
}

export function createRecursionNode(
  functionName: string,
  args: any[],
  depth: number,
  memoized: boolean = false,
  isBaseCase: boolean = false
): RecursionNode {
  return {
    id: `node-${nodeCounter++}`,
    functionName,
    arguments: args,
    returnValue: null,
    isMemoized: memoized,
    isBaseCase,
    children: [],
    depth,
    executionOrder: executionOrder++,
    status: 'pending',
    timestamp: Date.now()
  };
}

export function buildExecutionTree(
  trace: Array<{
    type: 'call' | 'return';
    functionName: string;
    arguments?: any[];
    returnValue?: any;
    isBaseCase?: boolean;
    isMemoized?: boolean;
  }>
): ExecutionTrace {
  resetCounters();
  const stack: RecursionNode[] = [];
  const allNodes: RecursionNode[] = [];
  const executionSequence: string[] = [];
  let memoHits = 0;

  for (const event of trace) {
    if (event.type === 'call') {
      const depth = stack.length;
      const node = createRecursionNode(
        event.functionName,
        event.arguments || [],
        depth,
        event.isMemoized || false,
        event.isBaseCase || false
      );

      if (stack.length > 0) {
        stack[stack.length - 1].children.push(node);
      }

      stack.push(node);
      allNodes.push(node);
      executionSequence.push(`call-${node.id}`);

      if (event.isMemoized) {
        memoHits++;
      }
    } else if (event.type === 'return') {
      const node = stack.pop();
      if (node) {
        node.returnValue = event.returnValue;
        node.status = 'completed';
        executionSequence.push(`return-${node.id}`);
      }
    }
  }

  allNodes.forEach((node) => {
    if (!node.isMemoized && node.children.length === 0) {
      node.isBaseCase = true;
    }
  });

  return {
    nodes: allNodes,
    totalSteps: executionSequence.length,
    maxDepth: Math.max(0, ...allNodes.map((n) => n.depth)),
    executionSequence,
    memoHits,
    totalCalls: allNodes.length
  };
}

export function flattenTree(node: RecursionNode): RecursionNode[] {
  const result: RecursionNode[] = [node];
  for (const child of node.children) {
    result.push(...flattenTree(child));
  }
  return result;
}

export function getNodeAtStep(nodes: RecursionNode[], step: number): RecursionNode | null {
  if (step < 0 || step >= nodes.length) return null;
  return nodes.sort((a, b) => a.executionOrder - b.executionOrder)[step] || null;
}

export function getTreeRoot(nodes: RecursionNode[]): RecursionNode | null {
  return nodes.find((n) => n.depth === 0) || null;
}
