import { spawn } from "node:child_process"
import type { Writable } from "node:stream"

import type { ExecutionLanguage } from "@/utils/languages"
import { isCompiledLanguage, supportsGlobalVariables } from "@/utils/languages"
import { extractFunctionSignature } from "@/utils/source-inspection"
import {
  createExecutionDiagnostic,
  DEFAULT_MAX_STEPS,
  type ExecutionResult,
  type GlobalVariableInput,
} from "@/utils/executor"

export interface DockerExecutionRequest {
  language: ExecutionLanguage
  code: string
  functionName: string
  args: unknown[]
  globalVariables?: GlobalVariableInput[]
  enableMemoization?: boolean
  maxSteps?: number
}

const DOCKER_IMAGE_BY_LANGUAGE: Record<ExecutionLanguage, string> = {
  node: "recviz-runner-node",
  python: "recviz-runner-python",
  c: "recviz-runner-c",
  cpp: "recviz-runner-cpp",
  java: "recviz-runner-java",
}

const EXECUTION_TIMEOUT_MS = 3000
const COMPILE_TIMEOUT_MS = 10000

type ScalarKind = "number" | "string"

interface NormalizedCompiledSignature {
  className?: string
  returnType: string
  returnKind: ScalarKind
  parameters: Array<{
    name: string
    nativeType: string
    kind: ScalarKind
  }>
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function escapeCString(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t")
}

function escapeJavaString(value: string) {
  return escapeCString(value)
}

function inferScalarKind(language: ExecutionLanguage, nativeType: string): ScalarKind {
  const normalized = nativeType.replace(/\s+/g, " ").trim().toLowerCase()

  if (language === "java") {
    if (normalized === "string") {
      return "string"
    }

    return "number"
  }

  if (
    normalized.includes("char*") ||
    normalized.includes("char *") ||
    normalized.includes("std::string") ||
    normalized === "string"
  ) {
    return "string"
  }

  return "number"
}

function assertSupportedCompiledSignature(
  request: DockerExecutionRequest
): NormalizedCompiledSignature {
  const signature = extractFunctionSignature(request.code, request.language)
  const returnType = signature.returnType?.trim()

  if (!returnType) {
    throw new Error("Could not determine the function return type")
  }

  if (
    request.functionName.trim() &&
    signature.functionName.trim() !== request.functionName.trim()
  ) {
    throw new Error("Submitted function name does not match the detected source")
  }

  const parameters = signature.parameters.map((parameter) => {
    const nativeType = parameter.nativeType?.trim()

    if (!nativeType) {
      throw new Error(`Missing native type for parameter "${parameter.name}"`)
    }

    return {
      name: parameter.name,
      nativeType,
      kind: inferScalarKind(request.language, nativeType),
    }
  })

  if (parameters.length !== request.args.length) {
    throw new Error("Submitted arguments do not match the detected signature")
  }

  return {
    className: signature.className,
    returnType,
    returnKind: inferScalarKind(request.language, returnType),
    parameters,
  }
}

function toNodeRunnerSource(request: Required<DockerExecutionRequest>) {
  return `
const payload = ${JSON.stringify(request)};

function runInstrumentedExecution(payload) {
  const injectedGlobals = payload.globalVariables
    .map(({ name }, index) => \`const \${name} = __globalValues[\${index}];\`)
    .join("\\n")

  const wrappedCode = \`
    "use strict";
    const __trace = [];
    let __stepCount = 0;
    const __memoStore = Object.create(null);
    const __globalValues = __globals.map(({ value }) => value);

    return (() => {
      const window = undefined;
      const document = undefined;
      const globalThis = undefined;
      const self = undefined;
      const fetch = undefined;
      const XMLHttpRequest = undefined;
      const WebSocket = undefined;
      const EventSource = undefined;
      const Worker = undefined;
      const SharedWorker = undefined;
      const BroadcastChannel = undefined;
      const importScripts = undefined;
      const localStorage = undefined;
      const sessionStorage = undefined;
      const indexedDB = undefined;
      const caches = undefined;
      const navigator = undefined;
      const location = undefined;
      const history = undefined;
      const postMessage = undefined;
      const Function = undefined;
      const setTimeout = undefined;
      const setInterval = undefined;

      \${injectedGlobals}
      \${payload.code}

      const __recvizOriginalFunc = \${payload.functionName};

      const __recvizInstrumentedFunc = function __instrumented(...args) {
        if (__stepCount >= \${payload.maxSteps}) {
          throw new Error("Maximum execution steps exceeded");
        }

        __stepCount++;

        const memoKey = JSON.stringify(args);
        const isMemoized = \${payload.enableMemoization} &&
          Object.prototype.hasOwnProperty.call(__memoStore, memoKey);

        __trace.push({
          type: "call",
          functionName: "\${payload.functionName}",
          arguments: args,
          isMemoized,
        });

        let result;
        if (isMemoized) {
          result = __memoStore[memoKey];
        } else {
          result = __recvizOriginalFunc.apply(this, args);
          if (\${payload.enableMemoization}) {
            __memoStore[memoKey] = result;
          }
        }

        __trace.push({
          type: "return",
          functionName: "\${payload.functionName}",
          returnValue: result,
        });

        return result;
      };

      \${payload.functionName} = __recvizInstrumentedFunc;

      return {
        result: __recvizInstrumentedFunc(...__args),
        trace: __trace,
      };
    })();
  \`

  const func = new Function("__args", "__globals", wrappedCode)
  return func(payload.args, payload.globalVariables)
}

try {
  const result = runInstrumentedExecution(payload)
  process.stdout.write(JSON.stringify(result))
} catch (error) {
  const message = error instanceof Error ? error.message : "Execution failed"
  process.stderr.write(message)
  process.exit(1)
}
`
}

function toPythonRunnerSource(request: Required<DockerExecutionRequest>) {
  const renamedCode = request.code.replace(
    new RegExp(`(^\\s*def\\s+)${escapeRegExp(request.functionName)}(\\s*\\()`, "m"),
    `$1__recviz_impl_${request.functionName}$2`
  )
  const argsLiteral = JSON.stringify(request.args)
  const globalsLiteral = JSON.stringify(
    Object.fromEntries(
      request.globalVariables.map((variable) => [variable.name, variable.value])
    )
  )

  return `
import json
import sys

TRACE = []
STEP_COUNT = 0
MAX_STEPS = ${request.maxSteps}
ENABLE_MEMO = ${request.enableMemoization ? "True" : "False"}
MEMO = {}
ARGS = json.loads(r'''${argsLiteral.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}''')
GLOBALS = json.loads(r'''${globalsLiteral.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}''')

for _name, _value in GLOBALS.items():
    globals()[_name] = _value

def __recviz_key(args):
    return json.dumps(args, ensure_ascii=False, sort_keys=True)

${renamedCode}

def ${request.functionName}(*args):
    global STEP_COUNT
    if STEP_COUNT >= MAX_STEPS:
        raise Exception("Maximum execution steps exceeded")

    STEP_COUNT += 1
    key = __recviz_key(list(args))
    is_memoized = ENABLE_MEMO and key in MEMO
    TRACE.append({
        "type": "call",
        "functionName": "${request.functionName}",
        "arguments": list(args),
        "isMemoized": is_memoized,
    })

    if is_memoized:
        result = MEMO[key]
    else:
        result = __recviz_impl_${request.functionName}(*args)
        if ENABLE_MEMO:
            MEMO[key] = result

    TRACE.append({
        "type": "return",
        "functionName": "${request.functionName}",
        "returnValue": result,
    })
    return result

try:
    result = ${request.functionName}(*ARGS)
    sys.stdout.write(json.dumps({"trace": TRACE, "result": result}, ensure_ascii=False))
except Exception as error:
    sys.stderr.write(str(error))
    sys.exit(1)
`
}

function replaceCompiledFunctionName(
  code: string,
  functionName: string
) {
  return code.replace(
    new RegExp(
      `(^\\s*[A-Za-z_][\\w\\s:*&<>]*?\\s+)${escapeRegExp(functionName)}(\\s*\\([^)]*\\)\\s*\\{)`,
      "m"
    ),
    `$1__recviz_impl_${functionName}$2`
  )
}

function cValueConstructor(kind: ScalarKind, variableName: string) {
  return kind === "string"
    ? `recviz_value_string(${variableName})`
    : `recviz_value_number((double)(${variableName}))`
}

function cValueLiteral(kind: ScalarKind, value: unknown) {
  if (kind === "string") {
    return `"${escapeCString(String(value ?? ""))}"`
  }

  return `${Number(value)}`
}

function cFromMemo(kind: ScalarKind, nativeType: string, sourceName: string) {
  if (kind === "string") {
    return `(${nativeType})${sourceName}.string_value`
  }

  return `(${nativeType})${sourceName}.number_value`
}

function cToKeyFragment(kind: ScalarKind, valueExpression: string) {
  return kind === "string"
    ? `snprintf(fragment, sizeof(fragment), "S:%s", ${valueExpression} ? ${valueExpression} : "");`
    : `snprintf(fragment, sizeof(fragment), "N:%.15g", (double)(${valueExpression}));`
}

function buildCProgram(request: Required<DockerExecutionRequest>) {
  const signature = assertSupportedCompiledSignature(request)
  const renamedCode = replaceCompiledFunctionName(request.code, request.functionName)
  const signatureText = `${signature.returnType} ${request.functionName}(${signature.parameters
    .map((parameter) => `${parameter.nativeType} ${parameter.name}`)
    .join(", ")})`
  const implSignatureText = `${signature.returnType} __recviz_impl_${request.functionName}(${signature.parameters
    .map((parameter) => `${parameter.nativeType} ${parameter.name}`)
    .join(", ")})`
  const argValueArray = signature.parameters
    .map((parameter) => cValueConstructor(parameter.kind, parameter.name))
    .join(", ")
  const argKeyFragments = signature.parameters
    .map(
      (parameter) => `
  ${cToKeyFragment(parameter.kind, parameter.name)}
  strncat(key, fragment, sizeof(key) - strlen(key) - 1);
  strncat(key, "|", sizeof(key) - strlen(key) - 1);`
    )
    .join("\n")
  const callArgs = signature.parameters.map((parameter) => parameter.name).join(", ")
  const resultDeclaration =
    signature.returnKind === "string"
      ? `${signature.returnType} result = NULL;`
      : `${signature.returnType} result = 0;`
  const memoAssignment =
    signature.returnKind === "string"
      ? `result = ${cFromMemo(signature.returnKind, signature.returnType, "cached_value")};`
      : `result = ${cFromMemo(signature.returnKind, signature.returnType, "cached_value")};`
  const mainArgs = signature.parameters
    .map(
      (parameter, index) =>
        `  ${parameter.nativeType} arg_${index} = ${cValueLiteral(parameter.kind, request.args[index])};`
    )
    .join("\n")
  const invokeArgs = signature.parameters
    .map((_, index) => `arg_${index}`)
    .join(", ")

  return `#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef enum { RECVIZ_NUMBER, RECVIZ_STRING } recviz_kind;

typedef struct {
  recviz_kind kind;
  double number_value;
  const char* string_value;
} recviz_value;

typedef struct {
  int used;
  char key[1024];
  recviz_value value;
} recviz_memo_entry;

static const int RECVIZ_ENABLE_MEMO = ${request.enableMemoization ? 1 : 0};
static const int RECVIZ_MAX_STEPS = ${request.maxSteps};
static int recviz_step_count = 0;
static int recviz_trace_needs_comma = 0;
static recviz_memo_entry recviz_memo[1024];

static recviz_value recviz_value_number(double value) {
  recviz_value boxed;
  boxed.kind = RECVIZ_NUMBER;
  boxed.number_value = value;
  boxed.string_value = NULL;
  return boxed;
}

static recviz_value recviz_value_string(const char* value) {
  recviz_value boxed;
  boxed.kind = RECVIZ_STRING;
  boxed.number_value = 0;
  boxed.string_value = value;
  return boxed;
}

static void recviz_json_string(const char* value) {
  putchar('"');
  if (value != NULL) {
    for (const char* cursor = value; *cursor; cursor++) {
      if (*cursor == '\\\\' || *cursor == '"') {
        putchar('\\\\');
        putchar(*cursor);
      } else if (*cursor == '\\n') {
        fputs("\\\\n", stdout);
      } else if (*cursor == '\\r') {
        fputs("\\\\r", stdout);
      } else if (*cursor == '\\t') {
        fputs("\\\\t", stdout);
      } else {
        putchar(*cursor);
      }
    }
  }
  putchar('"');
}

static void recviz_print_value(recviz_value value) {
  if (value.kind == RECVIZ_STRING) {
    recviz_json_string(value.string_value);
    return;
  }

  fprintf(stdout, "%.15g", value.number_value);
}

static int recviz_lookup_memo(const char* key, recviz_value* out) {
  for (int index = 0; index < 1024; index++) {
    if (recviz_memo[index].used && strcmp(recviz_memo[index].key, key) == 0) {
      *out = recviz_memo[index].value;
      return 1;
    }
  }

  return 0;
}

static void recviz_store_memo(const char* key, recviz_value value) {
  for (int index = 0; index < 1024; index++) {
    if (!recviz_memo[index].used) {
      recviz_memo[index].used = 1;
      strncpy(recviz_memo[index].key, key, sizeof(recviz_memo[index].key) - 1);
      recviz_memo[index].value = value;
      return;
    }
  }
}

static void recviz_emit_call(const char* function_name, int argc, recviz_value* args, int is_memoized) {
  if (recviz_trace_needs_comma) {
    putchar(',');
  } else {
    recviz_trace_needs_comma = 1;
  }

  fputs("{\\"type\\":\\"call\\",\\"functionName\\":", stdout);
  recviz_json_string(function_name);
  fputs(",\\"arguments\\":[", stdout);
  for (int index = 0; index < argc; index++) {
    if (index > 0) {
      putchar(',');
    }
    recviz_print_value(args[index]);
  }
  fprintf(stdout, "],\\"isMemoized\\":%s}", is_memoized ? "true" : "false");
}

static void recviz_emit_return(const char* function_name, recviz_value value) {
  if (recviz_trace_needs_comma) {
    putchar(',');
  } else {
    recviz_trace_needs_comma = 1;
  }

  fputs("{\\"type\\":\\"return\\",\\"functionName\\":", stdout);
  recviz_json_string(function_name);
  fputs(",\\"returnValue\\":", stdout);
  recviz_print_value(value);
  putchar('}');
}

${signatureText};
${implSignatureText};

${renamedCode}

${signatureText} {
  if (recviz_step_count >= RECVIZ_MAX_STEPS) {
    fprintf(stderr, "Maximum execution steps exceeded");
    exit(1);
  }

  recviz_step_count++;
  recviz_value args_values[] = {${argValueArray}};
  char key[1024] = "";
  char fragment[256];
${argKeyFragments}

  int is_memoized = 0;
  recviz_value cached_value;
  ${resultDeclaration}

  if (RECVIZ_ENABLE_MEMO && recviz_lookup_memo(key, &cached_value)) {
    is_memoized = 1;
  }

  recviz_emit_call("${request.functionName}", ${signature.parameters.length}, args_values, is_memoized);

  if (is_memoized) {
    ${memoAssignment}
  } else {
    result = __recviz_impl_${request.functionName}(${callArgs});
    if (RECVIZ_ENABLE_MEMO) {
      recviz_store_memo(key, ${cValueConstructor(signature.returnKind, "result")});
    }
  }

  recviz_emit_return("${request.functionName}", ${cValueConstructor(signature.returnKind, "result")});
  return result;
}

int main(void) {
${mainArgs}
  fputs("{\\"trace\\":[", stdout);
  ${signature.returnType} result = ${request.functionName}(${invokeArgs});
  fputs("],\\"result\\":", stdout);
  recviz_print_value(${cValueConstructor(signature.returnKind, "result")});
  putchar('}');
  return 0;
}
`
}

function cppValueLiteral(kind: ScalarKind, value: unknown) {
  return kind === "string"
    ? `std::string("${escapeCString(String(value ?? ""))}")`
    : `${Number(value)}`
}

function buildCppProgram(request: Required<DockerExecutionRequest>) {
  const signature = assertSupportedCompiledSignature(request)
  const renamedCode = replaceCompiledFunctionName(request.code, request.functionName)
  const signatureText = `${signature.returnType} ${request.functionName}(${signature.parameters
    .map((parameter) => `${parameter.nativeType} ${parameter.name}`)
    .join(", ")})`
  const implSignatureText = `${signature.returnType} __recviz_impl_${request.functionName}(${signature.parameters
    .map((parameter) => `${parameter.nativeType} ${parameter.name}`)
    .join(", ")})`
  const argValueArray = signature.parameters
    .map((parameter) =>
      parameter.kind === "string"
        ? `recviz_value::from_string(${parameter.name})`
        : `recviz_value::from_number(static_cast<double>(${parameter.name}))`
    )
    .join(", ")
  const mainArgs = signature.parameters
    .map(
      (parameter, index) =>
        `  ${parameter.nativeType} arg_${index} = ${cppValueLiteral(parameter.kind, request.args[index])};`
    )
    .join("\n")
  const invokeArgs = signature.parameters.map((_, index) => `arg_${index}`).join(", ")
  const resultTypeDefault =
    signature.returnKind === "string" ? `${signature.returnType} result{};` : `${signature.returnType} result = 0;`
  const memoRead =
    signature.returnKind === "string"
      ? `result = cached_value.string_value;`
      : `result = static_cast<${signature.returnType}>(cached_value.number_value);`
  const memoWrite =
    signature.returnKind === "string"
      ? `recviz_memo[key] = recviz_value::from_string(result);`
      : `recviz_memo[key] = recviz_value::from_number(static_cast<double>(result));`
  const returnEmit =
    signature.returnKind === "string"
      ? `recviz_emit_return("${request.functionName}", recviz_value::from_string(result));`
      : `recviz_emit_return("${request.functionName}", recviz_value::from_number(static_cast<double>(result)));`
  const finalPrint =
    signature.returnKind === "string"
      ? `recviz_print_value(recviz_value::from_string(result));`
      : `recviz_print_value(recviz_value::from_number(static_cast<double>(result)));`

  return `#include <iostream>
#include <iomanip>
#include <sstream>
#include <string>
#include <unordered_map>
#include <vector>

struct recviz_value {
  bool is_string;
  double number_value;
  std::string string_value;

  static recviz_value from_number(double value) {
    return recviz_value{false, value, ""};
  }

  static recviz_value from_string(const std::string& value) {
    return recviz_value{true, 0, value};
  }
};

static const bool RECVIZ_ENABLE_MEMO = ${request.enableMemoization ? "true" : "false"};
static const int RECVIZ_MAX_STEPS = ${request.maxSteps};
static int recviz_step_count = 0;
static bool recviz_trace_needs_comma = false;
static std::unordered_map<std::string, recviz_value> recviz_memo;

static void recviz_json_string(const std::string& value) {
  std::cout << '"';
  for (char ch : value) {
    if (ch == '\\\\' || ch == '"') {
      std::cout << '\\\\' << ch;
    } else if (ch == '\\n') {
      std::cout << "\\\\n";
    } else if (ch == '\\r') {
      std::cout << "\\\\r";
    } else if (ch == '\\t') {
      std::cout << "\\\\t";
    } else {
      std::cout << ch;
    }
  }
  std::cout << '"';
}

static void recviz_print_value(const recviz_value& value) {
  if (value.is_string) {
    recviz_json_string(value.string_value);
    return;
  }

  std::ostringstream stream;
  stream << std::setprecision(15) << value.number_value;
  std::cout << stream.str();
}

static std::string recviz_build_key(const std::vector<recviz_value>& args) {
  std::ostringstream stream;
  for (const recviz_value& arg : args) {
    if (arg.is_string) {
      stream << "S:" << arg.string_value;
    } else {
      stream << "N:" << std::setprecision(15) << arg.number_value;
    }
    stream << "|";
  }
  return stream.str();
}

static void recviz_emit_call(const std::string& function_name, const std::vector<recviz_value>& args, bool is_memoized) {
  if (recviz_trace_needs_comma) {
    std::cout << ",";
  } else {
    recviz_trace_needs_comma = true;
  }

  std::cout << "{\\"type\\":\\"call\\",\\"functionName\\":";
  recviz_json_string(function_name);
  std::cout << ",\\"arguments\\":[";
  for (std::size_t index = 0; index < args.size(); index++) {
    if (index > 0) {
      std::cout << ",";
    }
    recviz_print_value(args[index]);
  }
  std::cout << "],\\"isMemoized\\":" << (is_memoized ? "true" : "false") << "}";
}

static void recviz_emit_return(const std::string& function_name, const recviz_value& value) {
  if (recviz_trace_needs_comma) {
    std::cout << ",";
  } else {
    recviz_trace_needs_comma = true;
  }

  std::cout << "{\\"type\\":\\"return\\",\\"functionName\\":";
  recviz_json_string(function_name);
  std::cout << ",\\"returnValue\\":";
  recviz_print_value(value);
  std::cout << "}";
}

${signatureText};
${implSignatureText};

${renamedCode}

${signatureText} {
  if (recviz_step_count >= RECVIZ_MAX_STEPS) {
    std::cerr << "Maximum execution steps exceeded";
    std::exit(1);
  }

  recviz_step_count++;
  std::vector<recviz_value> args = {${argValueArray}};
  std::string key = recviz_build_key(args);
  bool is_memoized =
    RECVIZ_ENABLE_MEMO && recviz_memo.find(key) != recviz_memo.end();
  ${resultTypeDefault}

  recviz_emit_call("${request.functionName}", args, is_memoized);

  if (is_memoized) {
    const recviz_value& cached_value = recviz_memo[key];
    ${memoRead}
  } else {
    result = __recviz_impl_${request.functionName}(${signature.parameters
      .map((parameter) => parameter.name)
      .join(", ")});
    if (RECVIZ_ENABLE_MEMO) {
      ${memoWrite}
    }
  }

  ${returnEmit}
  return result;
}

int main() {
${mainArgs}
  std::cout << "{\\"trace\\":[";
  ${signature.returnType} result = ${request.functionName}(${invokeArgs});
  std::cout << "],\\"result\\":";
  ${finalPrint}
  std::cout << "}";
  return 0;
}
`
}

function javaValueLiteral(kind: ScalarKind, nativeType: string, value: unknown) {
  if (kind === "string") {
    return `"${escapeJavaString(String(value ?? ""))}"`
  }

  const numeric = Number(value)
  const normalized = nativeType.trim().toLowerCase()
  if (normalized === "long") return `${Math.trunc(numeric)}L`
  if (normalized === "float") return `${numeric}f`
  if (normalized === "double") return `${numeric}d`
  return `${Math.trunc(numeric)}`
}

function javaNumberRead(nativeType: string, source: string) {
  switch (nativeType.trim().toLowerCase()) {
    case "long":
      return `((Number) ${source}).longValue()`
    case "float":
      return `((Number) ${source}).floatValue()`
    case "double":
      return `((Number) ${source}).doubleValue()`
    case "short":
      return `((Number) ${source}).shortValue()`
    case "byte":
      return `((Number) ${source}).byteValue()`
    default:
      return `((Number) ${source}).intValue()`
  }
}

function buildJavaProgram(request: Required<DockerExecutionRequest>) {
  const signature = assertSupportedCompiledSignature(request)
  if (!signature.className) {
    throw new Error("Java source must contain a class with one static method")
  }

  const renamedCode = request.code.replace(
    new RegExp(
      `(\\b(?:public|private|protected)?\\s*static\\s+[A-Za-z_][\\w.<>\\[\\]]*\\s+)${escapeRegExp(request.functionName)}(\\s*\\([^)]*\\)\\s*\\{)`,
      "m"
    ),
    `$1__recviz_impl_${request.functionName}$2`
  )
  const classCloseIndex = renamedCode.lastIndexOf("}")
  if (classCloseIndex < 0) {
    throw new Error("Java source must contain a class body")
  }

  const wrapperSignature = `public static ${signature.returnType} ${request.functionName}(${signature.parameters
    .map((parameter) => `${parameter.nativeType} ${parameter.name}`)
    .join(", ")})`
  const resultDefault =
    signature.returnKind === "string"
      ? `${signature.returnType} result = null;`
      : `${signature.returnType} result = 0;`
  const memoRead =
    signature.returnKind === "string"
      ? `result = (${signature.returnType}) __recvizMemo.get(key);`
      : `result = ${javaNumberRead(signature.returnType, "__recvizMemo.get(key)")};`
  const memoWrite = `__recvizMemo.put(key, result);`
  const argDeclarations = signature.parameters
    .map(
      (parameter, index) =>
        `    ${parameter.nativeType} arg${index} = ${javaValueLiteral(
          parameter.kind,
          parameter.nativeType,
          request.args[index]
        )};`
    )
    .join("\n")
  const invokeArgs = signature.parameters
    .map((_, index) => `arg${index}`)
    .join(", ")
  const emitArgs = signature.parameters
    .map((parameter) =>
      parameter.kind === "string"
        ? `__recvizStringValue(${parameter.name})`
        : `__recvizNumberValue((double) ${parameter.name})`
    )
    .join(", ")
  const returnEmit =
    signature.returnKind === "string"
      ? `__recvizEmitReturn("${request.functionName}", __recvizStringValue(result));`
      : `__recvizEmitReturn("${request.functionName}", __recvizNumberValue((double) result));`
  const finalPrint =
    signature.returnKind === "string"
      ? `__recvizPrintValue(__recvizStringValue(result));`
      : `__recvizPrintValue(__recvizNumberValue((double) result));`

  const insertion = `
  private static final boolean __recvizEnableMemo = ${request.enableMemoization ? "true" : "false"};
  private static final int __recvizMaxSteps = ${request.maxSteps};
  private static int __recvizStepCount = 0;
  private static boolean __recvizTraceNeedsComma = false;
  private static final java.util.Map<String, Object> __recvizMemo = new java.util.HashMap<>();

  private static final class __RecvizValue {
    private final boolean stringValue;
    private final double numberValue;
    private final String textValue;

    private __RecvizValue(boolean stringValue, double numberValue, String textValue) {
      this.stringValue = stringValue;
      this.numberValue = numberValue;
      this.textValue = textValue;
    }
  }

  private static __RecvizValue __recvizNumberValue(double value) {
    return new __RecvizValue(false, value, null);
  }

  private static __RecvizValue __recvizStringValue(String value) {
    return new __RecvizValue(true, 0, value);
  }

  private static void __recvizJsonString(String value) {
    System.out.print('"');
    if (value != null) {
      for (int index = 0; index < value.length(); index++) {
        char ch = value.charAt(index);
        if (ch == '\\\\' || ch == '"') {
          System.out.print('\\\\');
          System.out.print(ch);
        } else if (ch == '\\n') {
          System.out.print("\\\\n");
        } else if (ch == '\\r') {
          System.out.print("\\\\r");
        } else if (ch == '\\t') {
          System.out.print("\\\\t");
        } else {
          System.out.print(ch);
        }
      }
    }
    System.out.print('"');
  }

  private static void __recvizPrintValue(__RecvizValue value) {
    if (value.stringValue) {
      __recvizJsonString(value.textValue);
      return;
    }

    System.out.print(java.math.BigDecimal.valueOf(value.numberValue).stripTrailingZeros().toPlainString());
  }

  private static void __recvizEmitCall(String functionName, __RecvizValue[] args, boolean isMemoized) {
    if (__recvizTraceNeedsComma) {
      System.out.print(",");
    } else {
      __recvizTraceNeedsComma = true;
    }

    System.out.print("{\\"type\\":\\"call\\",\\"functionName\\":");
    __recvizJsonString(functionName);
    System.out.print(",\\"arguments\\":[");
    for (int index = 0; index < args.length; index++) {
      if (index > 0) {
        System.out.print(",");
      }
      __recvizPrintValue(args[index]);
    }
    System.out.print("],\\"isMemoized\\":" + (isMemoized ? "true" : "false") + "}");
  }

  private static void __recvizEmitReturn(String functionName, __RecvizValue value) {
    if (__recvizTraceNeedsComma) {
      System.out.print(",");
    } else {
      __recvizTraceNeedsComma = true;
    }

    System.out.print("{\\"type\\":\\"return\\",\\"functionName\\":");
    __recvizJsonString(functionName);
    System.out.print(",\\"returnValue\\":");
    __recvizPrintValue(value);
    System.out.print("}");
  }

  ${wrapperSignature} {
    if (__recvizStepCount >= __recvizMaxSteps) {
      throw new RuntimeException("Maximum execution steps exceeded");
    }

    __recvizStepCount++;
    String key = java.util.Arrays.deepToString(new Object[] { ${signature.parameters
      .map((parameter) => parameter.name)
      .join(", ")} });
    boolean isMemoized = __recvizEnableMemo && __recvizMemo.containsKey(key);
    ${resultDefault}

    __recvizEmitCall("${request.functionName}", new __RecvizValue[] { ${emitArgs} }, isMemoized);

    if (isMemoized) {
      ${memoRead}
    } else {
      result = __recviz_impl_${request.functionName}(${signature.parameters
        .map((parameter) => parameter.name)
        .join(", ")});
      if (__recvizEnableMemo) {
        ${memoWrite}
      }
    }

    ${returnEmit}
    return result;
  }

  public static void main(String[] args) {
${argDeclarations}
    System.out.print("{\\"trace\\":[");
    ${signature.returnType} result = ${request.functionName}(${invokeArgs});
    System.out.print("],\\"result\\":");
    ${finalPrint}
    System.out.print("}");
  }
`

  return `${renamedCode.slice(0, classCloseIndex)}${insertion}\n${renamedCode.slice(classCloseIndex)}`
}

function getRunnerFiles(request: Required<DockerExecutionRequest>) {
  switch (request.language) {
    case "node":
      return {
        filename: "runner.mjs",
        source: toNodeRunnerSource(request),
        command: "cat >/tmp/runner.mjs && timeout -s KILL 3s node /tmp/runner.mjs",
      }
    case "python":
      return {
        filename: "runner.py",
        source: toPythonRunnerSource(request),
        command: "cat >/tmp/runner.py && timeout -s KILL 3s python /tmp/runner.py",
      }
    case "c":
      return {
        filename: "runner.c",
        source: buildCProgram(request),
        command:
          "cat >/tmp/runner.c && gcc -std=c11 -O0 -Wall /tmp/runner.c -o /tmp/runner && timeout -s KILL 3s /tmp/runner",
      }
    case "cpp":
      return {
        filename: "runner.cpp",
        source: buildCppProgram(request),
        command:
          "cat >/tmp/runner.cpp && g++ -std=c++17 -O0 -Wall /tmp/runner.cpp -o /tmp/runner && timeout -s KILL 3s /tmp/runner",
      }
    case "java": {
      const { className = "RecursionProgram" } = assertSupportedCompiledSignature(request)
      return {
        filename: `${className}.java`,
        source: buildJavaProgram(request),
        command: `cat >/tmp/${className}.java && javac -encoding UTF-8 -d /tmp /tmp/${className}.java && timeout -s KILL 3s java -cp /tmp ${className}`,
      }
    }
  }
}

async function runDockerCommand(
  image: string,
  source: string,
  command: string,
  timeoutMs: number
) {
  const containerName = `recviz-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  return await new Promise<{ stdout: string; stderr: string; exitCode: number }>(
    (resolve, reject) => {
      const child = spawn(
        "docker",
        [
          "run",
          "--rm",
          "-i",
          "--name",
          containerName,
          "--network",
          "none",
          "--memory",
          "256m",
          "--cpus",
          "1",
          "--pids-limit",
          "128",
          "--read-only",
          "--tmpfs",
          "/tmp:exec,mode=1777,size=64m",
          image,
          "sh",
          "-lc",
          command,
        ],
        {
          stdio: ["pipe", "pipe", "pipe"],
        }
      )

      let stdout = ""
      let stderr = ""
      let settled = false

      const finish = (value: { stdout: string; stderr: string; exitCode: number }) => {
        if (settled) {
          return
        }

        settled = true
        resolve(value)
      }

      const timer = setTimeout(() => {
        void spawn("docker", ["kill", containerName], { stdio: "ignore" })
        child.kill("SIGKILL")
        if (!settled) {
          settled = true
          reject(new Error(`Execution timed out after ${timeoutMs}ms`))
        }
      }, timeoutMs)

      child.stdout.on("data", (chunk) => {
        stdout += String(chunk)
      })

      child.stderr.on("data", (chunk) => {
        stderr += String(chunk)
      })

      child.on("error", (error) => {
        clearTimeout(timer)
        if (!settled) {
          settled = true
          reject(error)
        }
      })

      child.on("close", (code) => {
        clearTimeout(timer)
        finish({ stdout, stderr, exitCode: code ?? 1 })
      })

      const stdin = child.stdin as Writable | null
      if (stdin) {
        stdin.write(source)
        stdin.end()
      }
    }
  )
}

function normalizeRequest(
  request: DockerExecutionRequest
): Required<DockerExecutionRequest> {
  return {
    ...request,
    globalVariables: request.globalVariables ?? [],
    enableMemoization: request.enableMemoization ?? false,
    maxSteps: request.maxSteps ?? DEFAULT_MAX_STEPS,
  }
}

export async function executeRecursiveFunctionInDocker(
  rawRequest: DockerExecutionRequest
): Promise<ExecutionResult> {
  const startTime = performance.now()
  const request = normalizeRequest(rawRequest)

  try {
    if (
      !supportsGlobalVariables(request.language) &&
      request.globalVariables.length > 0
    ) {
      throw new Error(
        "Global variables are only supported for Node.js and Python in this version"
      )
    }

    const signature = extractFunctionSignature(request.code, request.language)
    if (signature.functionName !== request.functionName) {
      throw new Error("Submitted function name does not match the detected source")
    }

    const runner = getRunnerFiles(request)

    const result = await runDockerCommand(
      DOCKER_IMAGE_BY_LANGUAGE[request.language],
      runner.source,
      runner.command,
      isCompiledLanguage(request.language)
        ? COMPILE_TIMEOUT_MS
        : EXECUTION_TIMEOUT_MS + 2000
    )

    const stdout = result.stdout.trim()
    const stderr = result.stderr.trim()

    if (result.exitCode !== 0) {
      throw new Error(stderr || "Execution failed")
    }

    if (!stdout) {
      throw new Error(
        stderr || "Runner finished without returning any JSON output"
      )
    }

    let parsed: {
      trace: ExecutionResult["trace"]
      result: unknown
    }

    try {
      parsed = JSON.parse(stdout) as {
        trace: ExecutionResult["trace"]
        result: unknown
      }
    } catch (error) {
      const parseMessage =
        error instanceof Error ? error.message : "Unknown JSON parse error"
      const stdoutPreview =
        stdout.length > 300 ? `${stdout.slice(0, 300)}...` : stdout
      throw new Error(
        `Runner returned invalid JSON: ${parseMessage}. Output: ${stdoutPreview}`
      )
    }

    if (!Array.isArray(parsed.trace)) {
      throw new Error("Execution did not produce a valid trace")
    }

    return {
      success: true,
      trace: parsed.trace,
      result: parsed.result,
      executionTime: performance.now() - startTime,
    }
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Unknown execution error"

    return {
      success: false,
      trace: [],
      result: undefined,
      error: message,
      executionTime: performance.now() - startTime,
      diagnostic: createExecutionDiagnostic(message),
    }
  }
}
