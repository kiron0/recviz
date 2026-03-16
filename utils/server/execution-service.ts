import { spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdir, stat, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import type { Writable } from "node:stream"

import type { ExecutionLanguage } from "@/utils/languages"
import { supportsGlobalVariables } from "@/utils/languages"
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
  cpp: "recviz-runner-cpp",
  java: "recviz-runner-java",
  csharp: "recviz-runner-csharp",
  go: "recviz-runner-go",
  rust: "recviz-runner-rust",
}

const EXECUTION_TIMEOUT_MS = 3000
const COMPILE_TIMEOUT_MS = 30000
const COMPILED_CACHE_ROOT = path.join(os.tmpdir(), "recviz-compiled")

type ScalarKind = "number" | "string"

interface DockerMount {
  hostPath: string
  containerPath: string
  readOnly?: boolean
}

type StreamRunnerFiles = {
  kind: "stream"
  source: string
  command: string
}

type CompiledRunnerFiles = {
  kind: "compiled"
  source: string
  filename: string
  artifactFile: string
  compileCommand: string
  runCommand: string
  extraFiles?: Record<string, string>
}

type RunnerFiles = StreamRunnerFiles | CompiledRunnerFiles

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

function shellQuote(value: string) {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

function normalizeCliArgument(value: unknown) {
  if (typeof value === "string") {
    return value
  }

  if (
    typeof value === "number" ||
    typeof value === "bigint" ||
    typeof value === "boolean"
  ) {
    return String(value)
  }

  return JSON.stringify(value) ?? ""
}

function getCompiledArtifactKey(language: ExecutionLanguage, source: string) {
  return createHash("sha256")
    .update(language)
    .update("\0")
    .update(source)
    .digest("hex")
    .slice(0, 24)
}

async function pathExists(targetPath: string) {
  try {
    await stat(targetPath)
    return true
  } catch {
    return false
  }
}

function inferScalarKind(language: ExecutionLanguage, nativeType: string): ScalarKind {
  const normalized = nativeType.replace(/\s+/g, " ").trim().toLowerCase()

  if (language === "java" || language === "csharp") {
    if (normalized === "string") {
      return "string"
    }

    return "number"
  }

  if (language === "go") {
    return normalized === "string" ? "string" : "number"
  }

  if (language === "rust") {
    return normalized === "string" ? "string" : "number"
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
import math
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

def __recviz_json_safe(value):
    if isinstance(value, float):
        if math.isnan(value):
            return "NaN"
        if math.isinf(value):
            return "Infinity" if value > 0 else "-Infinity"
        return value
    if isinstance(value, list):
        return [__recviz_json_safe(item) for item in value]
    if isinstance(value, tuple):
        return [__recviz_json_safe(item) for item in value]
    if isinstance(value, dict):
        return {
            str(key): __recviz_json_safe(item)
            for key, item in value.items()
        }
    return value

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
        "arguments": __recviz_json_safe(list(args)),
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
        "returnValue": __recviz_json_safe(result),
    })
    return result

try:
    result = ${request.functionName}(*ARGS)
    sys.stdout.write(
        json.dumps(
            {"trace": TRACE, "result": __recviz_json_safe(result)},
            ensure_ascii=False,
        )
    )
except Exception as error:
    sys.stderr.write(str(error))
    sys.exit(1)
`
}

function renameCompiledFunction(
  code: string,
  functionName: string,
  language: ExecutionLanguage
) {
  switch (language) {
    case "cpp":
      return code.replace(
        new RegExp(
          `(^\\s*[A-Za-z_][\\w\\s:*&<>]*?\\s+)${escapeRegExp(functionName)}(\\s*\\([^)]*\\)\\s*\\{)`,
          "m"
        ),
        `$1__recviz_impl_${functionName}$2`
      )
    case "java":
    case "csharp":
      return code.replace(
        new RegExp(
          `(\\b(?:public|private|protected|internal)?\\s*static\\s+[A-Za-z_][\\w.<>\\[\\]?]*\\s+)${escapeRegExp(functionName)}(\\s*\\([^)]*\\)\\s*\\{)`,
          "m"
        ),
        `$1__recviz_impl_${functionName}$2`
      )
    case "go":
      return code.replace(
        new RegExp(
          `(^\\s*func\\s+)${escapeRegExp(functionName)}(\\s*\\([^)]*\\)\\s*(?:[A-Za-z_][\\w\\[\\]*]*|\\([^)]*\\))?\\s*\\{)`,
          "m"
        ),
        `$1__recviz_impl_${functionName}$2`
      )
    case "rust":
      return code.replace(
        new RegExp(
          `(^\\s*(?:pub\\s+)?fn\\s+)${escapeRegExp(functionName)}(\\s*\\([^)]*\\)\\s*(?:->\\s*[^\\{]+)?\\s*\\{)`,
          "m"
        ),
        `$1__recviz_impl_${functionName}$2`
      )
    default:
      return code
  }
}

function cppParseArgumentExpression(nativeType: string, index: number) {
  const normalized = nativeType.trim().toLowerCase()
  const rawValue = `argv[${index + 1}]`

  if (normalized.includes("string")) {
    return `${nativeType}(${rawValue})`
  }

  if (normalized === "float" || normalized === "double") {
    return `static_cast<${nativeType}>(std::stod(${rawValue}))`
  }

  return `static_cast<${nativeType}>(std::stoll(${rawValue}))`
}

function javaParseArgumentExpression(nativeType: string, index: number) {
  const rawValue = `args[${index}]`

  switch (nativeType.trim().toLowerCase()) {
    case "string":
      return rawValue
    case "long":
      return `Long.parseLong(${rawValue})`
    case "float":
      return `Float.parseFloat(${rawValue})`
    case "double":
      return `Double.parseDouble(${rawValue})`
    case "short":
      return `Short.parseShort(${rawValue})`
    case "byte":
      return `Byte.parseByte(${rawValue})`
    default:
      return `Integer.parseInt(${rawValue})`
  }
}

function csharpParseArgumentExpression(nativeType: string, index: number) {
  const rawValue = `args[${index}]`

  switch (nativeType.trim().toLowerCase()) {
    case "string":
      return rawValue
    case "long":
      return `long.Parse(${rawValue}, System.Globalization.CultureInfo.InvariantCulture)`
    case "float":
      return `float.Parse(${rawValue}, System.Globalization.CultureInfo.InvariantCulture)`
    case "double":
      return `double.Parse(${rawValue}, System.Globalization.CultureInfo.InvariantCulture)`
    case "decimal":
      return `decimal.Parse(${rawValue}, System.Globalization.CultureInfo.InvariantCulture)`
    case "short":
      return `short.Parse(${rawValue}, System.Globalization.CultureInfo.InvariantCulture)`
    case "byte":
      return `byte.Parse(${rawValue}, System.Globalization.CultureInfo.InvariantCulture)`
    default:
      return `int.Parse(${rawValue}, System.Globalization.CultureInfo.InvariantCulture)`
  }
}

function goParseArgumentStatements(nativeType: string, index: number) {
  const normalized = nativeType.trim().toLowerCase()
  const rawValue = `cliArgs[${index}]`
  const label = `arg${index}Value`

  if (normalized === "string") {
    return `\t${label} := ${rawValue}
\tvar arg${index} ${nativeType} = ${label}`
  }

  if (normalized === "float32" || normalized === "float64") {
    return `\t${label}, err := strconv.ParseFloat(${rawValue}, 64)
\tif err != nil {
\t\tpanic("Argument ${index + 1} must be a number")
\t}
\tvar arg${index} ${nativeType} = ${nativeType}(${label})`
  }

  return `\t${label}, err := strconv.ParseInt(${rawValue}, 10, 64)
\tif err != nil {
\t\tpanic("Argument ${index + 1} must be a number")
\t}
\tvar arg${index} ${nativeType} = ${nativeType}(${label})`
}

function rustParseArgumentExpression(nativeType: string, index: number) {
  if (nativeType.trim().toLowerCase() === "string") {
    return `cli_args[${index}].clone()`
  }

  return `cli_args[${index}].parse::<${nativeType}>().expect("Argument ${index + 1} must be a number")`
}

function buildCppProgram(request: Required<DockerExecutionRequest>) {
  const signature = assertSupportedCompiledSignature(request)
  const renamedCode = renameCompiledFunction(
    request.code,
    request.functionName,
    request.language
  )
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

int main(int argc, char** argv) {
  if (argc - 1 != ${signature.parameters.length}) {
    std::cerr << "Expected ${signature.parameters.length} arguments";
    return 1;
  }
${signature.parameters
  .map(
    (parameter, index) =>
      `  ${parameter.nativeType} arg_${index} = ${cppParseArgumentExpression(parameter.nativeType, index)};`
  )
  .join("\n")}
  std::cout << "{\\"trace\\":[";
  ${signature.returnType} result = ${request.functionName}(${signature.parameters
    .map((_, index) => `arg_${index}`)
    .join(", ")});
  std::cout << "],\\"result\\":";
  ${finalPrint}
  std::cout << "}";
  return 0;
}
`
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
    if (args.length != ${signature.parameters.length}) {
      throw new RuntimeException("Expected ${signature.parameters.length} arguments");
    }
${signature.parameters
  .map(
    (parameter, index) =>
      `    ${parameter.nativeType} arg${index} = ${javaParseArgumentExpression(parameter.nativeType, index)};`
  )
  .join("\n")}
    System.out.print("{\\"trace\\":[");
    ${signature.returnType} result = ${request.functionName}(${signature.parameters
      .map((_, index) => `arg${index}`)
      .join(", ")});
    System.out.print("],\\"result\\":");
    ${finalPrint}
    System.out.print("}");
  }
`

  return `${renamedCode.slice(0, classCloseIndex)}${insertion}\n${renamedCode.slice(classCloseIndex)}`
}

function buildCSharpProgram(request: Required<DockerExecutionRequest>) {
  const signature = assertSupportedCompiledSignature(request)
  if (!signature.className) {
    throw new Error("C# source must contain a class with one static method")
  }

  const renamedCode = renameCompiledFunction(
    request.code,
    request.functionName,
    request.language
  )
  const classCloseIndex = renamedCode.lastIndexOf("}")
  if (classCloseIndex < 0) {
    throw new Error("C# source must contain a class body")
  }

  const wrapperSignature = `public static ${signature.returnType} ${request.functionName}(${signature.parameters
    .map((parameter) => `${parameter.nativeType} ${parameter.name}`)
    .join(", ")})`
  const resultDefault =
    signature.returnKind === "string"
      ? `${signature.returnType} result = string.Empty;`
      : `${signature.returnType} result = 0;`
  const traceArgs = signature.parameters.map((parameter) => parameter.name).join(", ")
  const insertion = `
  private static readonly bool __recvizEnableMemo = ${request.enableMemoization ? "true" : "false"};
  private static readonly int __recvizMaxSteps = ${request.maxSteps};
  private static int __recvizStepCount = 0;
  private static readonly System.Collections.Generic.List<System.Collections.Generic.Dictionary<string, object?>> __recvizTrace = new();
  private static readonly System.Collections.Generic.Dictionary<string, object?> __recvizMemo = new();

  ${wrapperSignature} {
    if (__recvizStepCount >= __recvizMaxSteps) {
      throw new System.Exception("Maximum execution steps exceeded");
    }

    __recvizStepCount++;
    string key = System.Text.Json.JsonSerializer.Serialize(new object?[] { ${traceArgs} });
    bool isMemoized = __recvizEnableMemo && __recvizMemo.ContainsKey(key);
    __recvizTrace.Add(new System.Collections.Generic.Dictionary<string, object?> {
      ["type"] = "call",
      ["functionName"] = "${request.functionName}",
      ["arguments"] = new object?[] { ${traceArgs} },
      ["isMemoized"] = isMemoized,
    });

    ${resultDefault}
    if (isMemoized) {
      result = (${signature.returnType}) __recvizMemo[key]!;
    } else {
      result = __recviz_impl_${request.functionName}(${traceArgs});
      if (__recvizEnableMemo) {
        __recvizMemo[key] = result;
      }
    }

    __recvizTrace.Add(new System.Collections.Generic.Dictionary<string, object?> {
      ["type"] = "return",
      ["functionName"] = "${request.functionName}",
      ["returnValue"] = result,
    });
    return result;
  }

  public static void Main(string[] args) {
    try {
      if (args.Length != ${signature.parameters.length}) {
        throw new System.Exception("Expected ${signature.parameters.length} arguments");
      }
${signature.parameters
  .map(
    (parameter, index) =>
      `      ${parameter.nativeType} arg${index} = ${csharpParseArgumentExpression(parameter.nativeType, index)};`
  )
  .join("\n")}
      var result = ${request.functionName}(${signature.parameters
        .map((_, index) => `arg${index}`)
        .join(", ")});
      System.Console.Write(
        System.Text.Json.JsonSerializer.Serialize(
          new System.Collections.Generic.Dictionary<string, object?> {
            ["trace"] = __recvizTrace,
            ["result"] = result,
          }
        )
      );
    } catch (System.Exception error) {
      System.Console.Error.Write(error.Message);
      System.Environment.Exit(1);
    }
  }
`

  return `${renamedCode.slice(0, classCloseIndex)}${insertion}\n${renamedCode.slice(classCloseIndex)}`
}

function buildGoProgram(request: Required<DockerExecutionRequest>) {
  const signature = assertSupportedCompiledSignature(request)
  if (!signature.returnType) {
    throw new Error("Go source must declare a return type")
  }

  const renamedCode = renameCompiledFunction(
    request.code,
    request.functionName,
    request.language
  )
  const wrapperSignature = `func ${request.functionName}(${signature.parameters
    .map((parameter) => `${parameter.name} ${parameter.nativeType}`)
    .join(", ")}) ${signature.returnType}`
  const resultDefault = `var result ${signature.returnType}`
  const traceArgs = signature.parameters.map((parameter) => parameter.name).join(", ")

  return `package main

import (
\t"encoding/json"
\t"fmt"
\t"os"
\t"strconv"
\t"strings"
)

var _ = strconv.Itoa
var _ = strings.Join

type recvizTraceEvent struct {
\tType string \`json:"type"\`
\tFunctionName string \`json:"functionName"\`
\tArguments []any \`json:"arguments,omitempty"\`
\tReturnValue any \`json:"returnValue,omitempty"\`
\tIsMemoized bool \`json:"isMemoized,omitempty"\`
}

var recvizTrace = make([]recvizTraceEvent, 0)
var recvizStepCount = 0
var recvizMemo = map[string]${signature.returnType}{}

func recvizBuildKey(args []any) string {
\tkeyBytes, _ := json.Marshal(args)
\treturn string(keyBytes)
}

${renamedCode}

${wrapperSignature} {
\tif recvizStepCount >= ${request.maxSteps} {
\t\tpanic("Maximum execution steps exceeded")
\t}

\trecvizStepCount++
\tkey := recvizBuildKey([]any{${traceArgs}})
\tcachedResult, found := recvizMemo[key]
\tisMemoized := ${request.enableMemoization ? "true" : "false"} && found
\trecvizTrace = append(recvizTrace, recvizTraceEvent{
\t\tType: "call",
\t\tFunctionName: "${request.functionName}",
\t\tArguments: []any{${traceArgs}},
\t\tIsMemoized: isMemoized,
\t})

\t${resultDefault}
\tif isMemoized {
\t\tresult = cachedResult
\t} else {
\t\tresult = __recviz_impl_${request.functionName}(${traceArgs})
\t\tif ${request.enableMemoization ? "true" : "false"} {
\t\t\trecvizMemo[key] = result
\t\t}
\t}

\trecvizTrace = append(recvizTrace, recvizTraceEvent{
\t\tType: "return",
\t\tFunctionName: "${request.functionName}",
\t\tReturnValue: result,
\t})
\treturn result
}

func main() {
\tdefer func() {
\t\tif recovered := recover(); recovered != nil {
\t\t\tfmt.Fprint(os.Stderr, recovered)
\t\t\tos.Exit(1)
\t\t}
\t}()

\tcliArgs := os.Args[1:]
\tif len(cliArgs) != ${signature.parameters.length} {
\t\tpanic("Expected ${signature.parameters.length} arguments")
\t}
${signature.parameters
  .map((parameter, index) => goParseArgumentStatements(parameter.nativeType, index))
  .join("\n")}
\tresult := ${request.functionName}(${signature.parameters
    .map((_, index) => `arg${index}`)
    .join(", ")})
\tencoder := json.NewEncoder(os.Stdout)
\tencoder.SetEscapeHTML(false)
\t_ = encoder.Encode(map[string]any{
\t\t"trace": recvizTrace,
\t\t"result": result,
\t})
}
`
}

function rustJsonExpr(kind: ScalarKind, valueExpression: string) {
  return kind === "string"
    ? `recviz_json_string(&${valueExpression})`
    : `${valueExpression}.to_string()`
}

function rustKeyExpr(parameterNames: string[]) {
  if (parameterNames.length === 0) {
    return "String::new()"
  }

  return `format!("{:?}", (${parameterNames.map((name) => `${name}.clone()`).join(", ")}))`
}

function buildRustProgram(request: Required<DockerExecutionRequest>) {
  const signature = assertSupportedCompiledSignature(request)
  if (!signature.returnType) {
    throw new Error("Rust source must declare a return type")
  }

  const normalizedReturnType = signature.returnType.replace(/\s+/g, "")
  if (normalizedReturnType.includes("&")) {
    throw new Error("Rust references are not supported. Use owned String or numeric scalar types.")
  }

  const renamedCode = renameCompiledFunction(
    request.code,
    request.functionName,
    request.language
  )
  const wrapperSignature = `fn ${request.functionName}(${signature.parameters
    .map((parameter) => `${parameter.name}: ${parameter.nativeType}`)
    .join(", ")}) -> ${signature.returnType}`
  const parameterNames = signature.parameters.map((parameter) => parameter.name)
  const argsJson = signature.parameters.length
    ? `vec![${signature.parameters
        .map((parameter) => rustJsonExpr(parameter.kind, parameter.name))
        .join(", ")}].join(",")`
    : `String::new()`
  const returnJson = rustJsonExpr(signature.returnKind, "result")

  return `use std::cell::RefCell;
use std::collections::HashMap;

${renamedCode}

struct RecvizState {
    trace: Vec<String>,
    step_count: usize,
    memo: HashMap<String, ${signature.returnType}>,
}

impl RecvizState {
    fn new() -> Self {
        Self {
            trace: Vec::new(),
            step_count: 0,
            memo: HashMap::new(),
        }
    }
}

std::thread_local! {
    static RECVIZ_STATE: RefCell<RecvizState> = RefCell::new(RecvizState::new());
}

fn recviz_json_string(value: &str) -> String {
    let mut escaped = String::from("\\"");
    for ch in value.chars() {
        match ch {
            '\\\\' => escaped.push_str("\\\\\\\\"),
            '"' => escaped.push_str("\\\\\\""),
            '\\n' => escaped.push_str("\\\\n"),
            '\\r' => escaped.push_str("\\\\r"),
            '\\t' => escaped.push_str("\\\\t"),
            _ => escaped.push(ch),
        }
    }
    escaped.push('"');
    escaped
}

${wrapperSignature} {
    let key = ${rustKeyExpr(parameterNames)};
    let (is_memoized, cached_result) = RECVIZ_STATE.with(|state| {
        let mut state = state.borrow_mut();
        if state.step_count >= ${request.maxSteps} {
            panic!("Maximum execution steps exceeded");
        }

        state.step_count += 1;
        let is_memoized = ${request.enableMemoization ? "true" : "false"} && state.memo.contains_key(&key);
        let args_json = ${argsJson};
        state.trace.push(format!(
            "{{\\"type\\":\\"call\\",\\"functionName\\":\\"${request.functionName}\\",\\"arguments\\":[{}],\\"isMemoized\\":{}}}",
            args_json,
            if is_memoized { "true" } else { "false" }
        ));
        let cached = if is_memoized {
            state.memo.get(&key).cloned()
        } else {
            None
        };

        (is_memoized, cached)
    });

    let mut result: ${signature.returnType} = Default::default();
    if is_memoized {
        result = cached_result.expect("memoized value should exist");
    } else {
        result = __recviz_impl_${request.functionName}(${parameterNames.join(", ")});
        if ${request.enableMemoization ? "true" : "false"} {
            RECVIZ_STATE.with(|state| {
                state.borrow_mut().memo.insert(key.clone(), result.clone());
            });
        }
    }

    RECVIZ_STATE.with(|state| {
        state.borrow_mut().trace.push(format!(
            "{{\\"type\\":\\"return\\",\\"functionName\\":\\"${request.functionName}\\",\\"returnValue\\":{}}}",
            ${returnJson}
        ));
    });
    result
}

fn main() {
    std::panic::set_hook(Box::new(|_| {}));

    let result = std::panic::catch_unwind(|| {
        let cli_args: Vec<String> = std::env::args().skip(1).collect();
        if cli_args.len() != ${signature.parameters.length} {
            panic!("Expected ${signature.parameters.length} arguments");
        }
${signature.parameters
  .map(
    (parameter, index) =>
      `        let arg${index}: ${parameter.nativeType} = ${rustParseArgumentExpression(parameter.nativeType, index)};`
  )
  .join("\n")}
        ${request.functionName}(${signature.parameters
          .map((_, index) => `arg${index}`)
          .join(", ")})
    });

    match result {
        Ok(result) => {
            let trace = RECVIZ_STATE.with(|state| state.borrow().trace.join(","));
            print!(
                "{{\\"trace\\":[{}],\\"result\\":{}}}",
                trace,
                ${rustJsonExpr(signature.returnKind, "result")}
            );
        }
        Err(error) => {
            if let Some(message) = error.downcast_ref::<&str>() {
                eprint!("{}", message);
            } else if let Some(message) = error.downcast_ref::<String>() {
                eprint!("{}", message);
            } else {
                eprint!("Execution failed");
            }
            std::process::exit(1);
        }
    }
}
`
}

function getRunnerFiles(request: Required<DockerExecutionRequest>): RunnerFiles {
  const runtimeArgs = request.args
    .map((value) => shellQuote(normalizeCliArgument(value)))
    .join(" ")
  const runSuffix = runtimeArgs ? ` ${runtimeArgs}` : ""

  switch (request.language) {
    case "node":
      return {
        kind: "stream",
        source: toNodeRunnerSource(request),
        command: "cat >/tmp/runner.mjs && timeout -s KILL 3s node /tmp/runner.mjs",
      }
    case "python":
      return {
        kind: "stream",
        source: toPythonRunnerSource(request),
        command: "cat >/tmp/runner.py && timeout -s KILL 3s python /tmp/runner.py",
      }
    case "cpp":
      return {
        kind: "compiled",
        filename: "runner.cpp",
        source: buildCppProgram(request),
        artifactFile: "runner",
        compileCommand:
          "g++ -std=c++17 -O0 -Wall /workspace/runner.cpp -o /workspace/runner",
        runCommand: `timeout -s KILL 3s /workspace/runner${runSuffix}`,
      }
    case "java": {
      const { className = "RecursionProgram" } = assertSupportedCompiledSignature(
        request
      )
      return {
        kind: "compiled",
        filename: `${className}.java`,
        source: buildJavaProgram(request),
        artifactFile: `${className}.class`,
        compileCommand: `javac -encoding UTF-8 -d /workspace /workspace/${className}.java`,
        runCommand: `timeout -s KILL 3s java -cp /workspace ${className}${runSuffix}`,
      }
    }
    case "csharp": {
      const { className = "RecursionProgram" } = assertSupportedCompiledSignature(
        request
      )
      return {
        kind: "compiled",
        filename: `${className}.cs`,
        source: buildCSharpProgram(request),
        artifactFile: "out/runner.dll",
        extraFiles: {
          "runner.csproj":
            '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework><ImplicitUsings>enable</ImplicitUsings><Nullable>disable</Nullable></PropertyGroup></Project>',
        },
        compileCommand:
          "dotnet build /workspace/runner.csproj -nologo -clp:ErrorsOnly -o /workspace/out >/workspace/build.log 2>&1 || { cat /workspace/build.log >&2; exit 1; }",
        runCommand: `timeout -s KILL 3s dotnet /workspace/out/runner.dll${runSuffix}`,
      }
    }
    case "go":
      return {
        kind: "compiled",
        filename: "runner.go",
        source: buildGoProgram(request),
        artifactFile: "runner",
        compileCommand:
          "mkdir -p /tmp/go-build /tmp/go-tmp /tmp/.cache && go build -o /workspace/runner /workspace/runner.go",
        runCommand: `timeout -s KILL 3s /workspace/runner${runSuffix}`,
      }
    case "rust":
      return {
        kind: "compiled",
        filename: "runner.rs",
        source: buildRustProgram(request),
        artifactFile: "runner",
        compileCommand:
          "rustc --edition=2021 -O /workspace/runner.rs -o /workspace/runner",
        runCommand: `timeout -s KILL 3s /workspace/runner${runSuffix}`,
      }
  }
}

async function runDockerCommand(
  image: string,
  command: string,
  timeoutMs: number,
  options?: {
    source?: string
    mounts?: DockerMount[]
  }
) {
  const containerName = `recviz-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const dockerArgs = [
    "run",
    "--rm",
    "-i",
    "--name",
    containerName,
    "--network",
    "none",
    "--memory",
    "512m",
    "--cpus",
    "1",
    "--pids-limit",
    "128",
    "--read-only",
    "--tmpfs",
    "/tmp:exec,mode=1777,size=256m",
    "--env",
    "HOME=/tmp",
    "--env",
    "TMPDIR=/tmp",
    "--env",
    "XDG_CACHE_HOME=/tmp/.cache",
    "--env",
    "GOCACHE=/tmp/go-build",
    "--env",
    "GOTMPDIR=/tmp/go-tmp",
    "--env",
    "DOTNET_CLI_HOME=/tmp/dotnet",
    "--env",
    "NUGET_PACKAGES=/tmp/nuget",
  ]

  for (const mount of options?.mounts ?? []) {
    dockerArgs.push(
      "--mount",
      `type=bind,src=${mount.hostPath},dst=${mount.containerPath}${mount.readOnly ? ",readonly" : ""}`
    )
  }

  dockerArgs.push(image, "sh", "-c", command)

  return await new Promise<{ stdout: string; stderr: string; exitCode: number }>(
    (resolve, reject) => {
      const child = spawn("docker", dockerArgs, {
        stdio: ["pipe", "pipe", "pipe"],
      })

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
      if (stdin && options?.source) {
        stdin.write(options.source)
        stdin.end()
      } else if (stdin) {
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

    const result =
      runner.kind === "compiled"
        ? await (async () => {
            const artifactKey = getCompiledArtifactKey(
              request.language,
              `${runner.source}\n${JSON.stringify(runner.extraFiles ?? {})}`
            )
            const artifactDir = path.join(
              COMPILED_CACHE_ROOT,
              request.language,
              artifactKey
            )

            await mkdir(artifactDir, { recursive: true })
            await writeFile(path.join(artifactDir, runner.filename), runner.source, "utf8")

            for (const [relativePath, content] of Object.entries(
              runner.extraFiles ?? {}
            )) {
              const targetPath = path.join(artifactDir, relativePath)
              await mkdir(path.dirname(targetPath), { recursive: true })
              await writeFile(targetPath, content, "utf8")
            }

            const artifactPath = path.join(artifactDir, runner.artifactFile)
            const shouldCompile = !(await pathExists(artifactPath))
            const command = shouldCompile
              ? `${runner.compileCommand} && ${runner.runCommand}`
              : runner.runCommand

            return runDockerCommand(
              DOCKER_IMAGE_BY_LANGUAGE[request.language],
              command,
              shouldCompile ? COMPILE_TIMEOUT_MS : EXECUTION_TIMEOUT_MS + 2000,
              {
                mounts: [
                  {
                    hostPath: artifactDir,
                    containerPath: "/workspace",
                  },
                ],
              }
            )
          })()
        : await runDockerCommand(
            DOCKER_IMAGE_BY_LANGUAGE[request.language],
            runner.command,
            EXECUTION_TIMEOUT_MS + 2000,
            {
              source: runner.source,
            }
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
