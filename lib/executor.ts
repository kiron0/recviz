export interface ExecutionResult {
  success: boolean;
  trace: Array<{
    type: 'call' | 'return';
    functionName: string;
    arguments?: any[];
    returnValue?: any;
    isBaseCase?: boolean;
    isMemoized?: boolean;
  }>;
  result: any;
  error?: string;
  executionTime: number;
}

// Naive fibonacci(10) performs 177 recursive calls, which is the baseline limit we support by default.
export const DEFAULT_MAX_STEPS = 177;

export async function executeRecursiveFunction(
  code: string,
  functionName: string,
  args: any[],
  enableMemoization: boolean = false,
  maxSteps: number = DEFAULT_MAX_STEPS
): Promise<ExecutionResult> {
  const startTime = performance.now();
  const trace: ExecutionResult['trace'] = [];

  try {
    const wrappedCode = `
      const __trace = [];
      let __stepCount = 0;
      const memo = {};

      ${code}

      // Get the original function
      const __originalFunc = ${functionName};

      // Create instrumented version
      const __instrumentedFunc = function __instrumented(...args) {
        if (__stepCount >= ${maxSteps}) {
          throw new Error('Maximum execution steps exceeded');
        }
        __stepCount++;

        const memoKey = JSON.stringify(args);
        const isMemoized = ${enableMemoization} && memo.hasOwnProperty(memoKey);

        __trace.push({
          type: 'call',
          functionName: '${functionName}',
          arguments: args,
          isMemoized: isMemoized
        });

        let result;
        try {
          if (isMemoized) {
            result = memo[memoKey];
          } else {
            result = __originalFunc.apply(this, args);
            if (${enableMemoization}) {
              memo[memoKey] = result;
            }
          }
        } catch (e) {
          __trace.push({
            type: 'return',
            functionName: '${functionName}',
            returnValue: undefined
          });
          throw e;
        }

        __trace.push({
          type: 'return',
          functionName: '${functionName}',
          returnValue: result
        });

        return result;
      };

      // Replace original with instrumented
      ${functionName} = __instrumentedFunc;

      // Execute
      const __result = __instrumentedFunc(...__args);

      return ({ result: __result, trace: __trace, stepCount: __stepCount });
    `;

    // Create and execute function
    const func = new Function('__args', wrappedCode);
    const execResult = func(args);

    const executionTime = performance.now() - startTime;

    return {
      success: true,
      trace: execResult.trace,
      result: execResult.result,
      executionTime
    };
  } catch (error) {
    const executionTime = performance.now() - startTime;

    return {
      success: false,
      trace,
      result: undefined,
      error: error instanceof Error ? error.message : 'Unknown error',
      executionTime
    };
  }
}

export function parseArguments(rawValues: string[], types: Array<'number' | 'string' | 'array'>): any[] {
  try {
    return rawValues.map((rawValue, index) => {
      const type = types[index];
      const trimmed = rawValue.trim();

      if (type === 'number') {
        const numericValue = Number(trimmed);
        if (Number.isNaN(numericValue)) {
          throw new Error(`Argument ${index + 1} must be a number`);
        }
        return numericValue;
      }

      if (type === 'string') {
        return trimmed.replace(/^['"]|['"]$/g, '');
      }

      const parsedValue = new Function(`return (${trimmed})`)();
      if (!Array.isArray(parsedValue)) {
        throw new Error(`Argument ${index + 1} must be an array`);
      }

      return parsedValue;
    });
  } catch (e) {
    throw new Error(`Failed to parse arguments: ${e instanceof Error ? e.message : 'Unknown error'}`);
  }
}

export function extractFunctionName(code: string): string {
  const match = code.match(/function\s+(\w+)\s*\(/);
  if (match) {
    return match[1];
  }
  throw new Error('Could not extract function name from code');
}

export function validateCode(code: string): { valid: boolean; error?: string } {
  try {
    // Check for function declaration
    if (!code.includes('function')) {
      return { valid: false, error: 'Code must contain a function declaration' };
    }

    // Try to parse as a function
    new Function(code);
    return { valid: true };
  } catch (e) {
    return { valid: false, error: e instanceof Error ? e.message : 'Invalid code' };
  }
}
