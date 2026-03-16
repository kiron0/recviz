import { NextResponse } from "next/server"
import { z } from "zod"

import { EXECUTION_LANGUAGES } from "@/utils/languages"
import { executeRecursiveFunctionInDocker } from "@/utils/server/execution-service"

export const runtime = "nodejs"

const requestSchema = z.object({
  language: z.enum(EXECUTION_LANGUAGES),
  code: z.string().min(1),
  functionName: z.string().min(1),
  args: z.array(z.unknown()),
  globalVariables: z
    .array(
      z.object({
        name: z.string().min(1),
        value: z.unknown(),
      })
    )
    .optional(),
  enableMemoization: z.boolean().optional(),
  maxSteps: z.number().int().positive().optional(),
})

export async function POST(request: Request) {
  try {
    const payload = requestSchema.parse(await request.json())
    const result = await executeRecursiveFunctionInDocker(payload)
    return NextResponse.json(result, {
      status: result.success ? 200 : 400,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Invalid execution request"

    return NextResponse.json(
      {
        success: false,
        trace: [],
        result: undefined,
        error: message,
      },
      { status: 400 }
    )
  }
}
