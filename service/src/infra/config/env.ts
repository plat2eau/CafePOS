import { z } from 'zod'

const envSchema = z.object({
  DATABASE_SSL: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  DATABASE_URL: z.string().url(),
  ERROR_MONITORING_WEBHOOK_URL: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().url().optional()
  ),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:3000'),
  SERVICE_HOST: z.string().min(1).default('0.0.0.0'),
  SUPABASE_MEDIA_BUCKET: z.string().min(1).default('cafepos-media'),
  SUPABASE_SECRET_KEY: z.string().min(1).optional(),
  SUPABASE_URL: z.string().url().optional(),
  SUPPORT_CONSOLE_KEY: z.string().min(16).optional(),
  PORT: z.coerce.number().int().positive().default(4000)
})

export type ServiceConfig = z.infer<typeof envSchema>

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServiceConfig {
  const parsed = envSchema.safeParse(env)

  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')

    throw new Error(`Invalid service configuration: ${message}`)
  }

  return parsed.data
}
