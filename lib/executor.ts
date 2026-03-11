export type ExecutionEvent = {
  type: "call" | "return"
  functionName: string
  arguments?: unknown[]
  returnValue?: unknown
  isBaseCase?: boolean
  isMemoized?: boolean
}

export interface ExecutionResult {
  success: boolean
  trace: ExecutionEvent[]
  result: unknown
  error?: string
  executionTime: number
}

export interface GlobalVariableInput {
  name: string
  value: unknown
}

// Naive fibonacci(10) performs 177 recursive calls, which is the baseline limit we support by default.
export const DEFAULT_MAX_STEPS = 177

export async function executeRecursiveFunction(
  code: string,
  functionName: string,
  args: unknown[],
  globalVariables: GlobalVariableInput[] = [],
  enableMemoization: boolean = false,
  maxSteps: number = DEFAULT_MAX_STEPS
): Promise<ExecutionResult> {
  const startTime = performance.now()
  const trace: ExecutionResult["trace"] = []

  try {
    const injectedGlobals = globalVariables
      .map(({ name }, index) => `const ${name} = __globalValues[${index}];`)
      .join("\n      ")
    const wrappedCode = `
      const __trace = [];
      let __stepCount = 0;
      const __memoStore = {};
      const __globalValues = __globals.map(({ value }) => value);

      return (() => {
      ${injectedGlobals}
      ${code}

      // Get the original function
      const __recvizOriginalFunc = ${functionName};

      // Create instrumented version
      const __recvizInstrumentedFunc = function __instrumented(...args) {
        if (__stepCount >= ${maxSteps}) {
          throw new Error('Maximum execution steps exceeded');
        }
        __stepCount++;

        const memoKey = JSON.stringify(args);
        const isMemoized = ${enableMemoization} && Object.prototype.hasOwnProperty.call(__memoStore, memoKey);

        __trace.push({
          type: 'call',
          functionName: '${functionName}',
          arguments: args,
          isMemoized: isMemoized
        });

        let result;
        try {
          if (isMemoized) {
            result = __memoStore[memoKey];
          } else {
            result = __recvizOriginalFunc.apply(this, args);
            if (${enableMemoization}) {
              __memoStore[memoKey] = result;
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
      ${functionName} = __recvizInstrumentedFunc;

      // Execute
      const __recvizResult = __recvizInstrumentedFunc(...__args);

      return ({ result: __recvizResult, trace: __trace, stepCount: __stepCount });
      })();
    `

    // Create and execute function
    const func = new Function("__args", "__globals", wrappedCode)
    const execResult = func(args, globalVariables)

    const executionTime = performance.now() - startTime

    return {
      success: true,
      trace: execResult.trace,
      result: execResult.result,
      executionTime,
    }
  } catch (error) {
    const executionTime = performance.now() - startTime

    return {
      success: false,
      trace,
      result: undefined,
      error: error instanceof Error ? error.message : "Unknown error",
      executionTime,
    }
  }
}

export function parseArguments(
  rawValues: string[],
  types: Array<"number" | "string" | "array">
): unknown[] {
  try {
    return rawValues.map((rawValue, index) => {
      const type = types[index]
      const trimmed = rawValue.trim()

      if (type === "number") {
        const numericValue = Number(trimmed)
        if (Number.isNaN(numericValue)) {
          throw new Error(`Argument ${index + 1} must be a number`)
        }
        return numericValue
      }

      if (type === "string") {
        return trimmed.replace(/^['"]|['"]$/g, "")
      }

      const parsedValue = new Function(`return (${trimmed})`)()
      if (!Array.isArray(parsedValue)) {
        throw new Error(`Argument ${index + 1} must be an array`)
      }

      return parsedValue
    })
  } catch (e) {
    throw new Error(
      `Failed to parse arguments: ${e instanceof Error ? e.message : "Unknown error"}`
    )
  }
}

const IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/

export function parseGlobalVariables(
  rawValues: Array<{ name: string; value: string }>,
  functionName: string
): GlobalVariableInput[] {
  try {
    const seenNames = new Set<string>()

    return rawValues.flatMap((rawValue, index) => {
      const name = rawValue.name.trim()
      const value = rawValue.value.trim()

      if (!name && !value) {
        return []
      }

      if (!name || !value) {
        throw new Error(
          `Global variable ${index + 1} must include both a name and a value`
        )
      }

      if (!IDENTIFIER_PATTERN.test(name)) {
        throw new Error(
          `Global variable "${name}" is not a valid JavaScript identifier`
        )
      }

      if (name.startsWith("__recviz")) {
        throw new Error(`Global variable "${name}" uses a reserved prefix`)
      }

      if (name === functionName) {
        throw new Error(
          `Global variable "${name}" cannot use the function name`
        )
      }

      if (seenNames.has(name)) {
        throw new Error(`Global variable "${name}" is defined more than once`)
      }
      seenNames.add(name)

      try {
        new Function(`const ${name} = null;`)
      } catch {
        throw new Error(
          `Global variable "${name}" is not a valid JavaScript identifier`
        )
      }

      return [
        {
          name,
          value: new Function(`return (${value})`)(),
        },
      ]
    })
  } catch (e) {
    throw new Error(
      `Failed to parse global variables: ${e instanceof Error ? e.message : "Unknown error"}`
    )
  }
}

export function extractFunctionName(code: string): string {
  const match = code.match(/function\s+(\w+)\s*\(/)
  if (match) {
    return match[1]
  }
  throw new Error("Could not extract function name from code")
}

export function validateCode(code: string): { valid: boolean; error?: string } {
  try {
    // Check for function declaration
    if (!code.includes("function")) {
      return { valid: false, error: "Code must contain a function declaration" }
    }

    // Try to parse as a function
    new Function(code)
    return { valid: true }
  } catch (e) {
    return {
      valid: false,
      error: e instanceof Error ? e.message : "Invalid code",
    }
  }
}
