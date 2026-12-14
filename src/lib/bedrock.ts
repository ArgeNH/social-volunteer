import 'server-only'

import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'

const clients = new Map<string, BedrockRuntimeClient>()

/**
 * One Converse call; returns the model's text. Throws on any failure: callers fall back.
 * Credentials come from the default chain (the Amplify runtime role when deployed).
 */
export async function askModel(opts: {
  modelId: string
  region: string | undefined
  system: string
  text: string
  maxTokens: number
  timeoutMs?: number
}): Promise<string> {
  const key = opts.region ?? ''
  let client = clients.get(key)
  if (!client) {
    client = new BedrockRuntimeClient(opts.region ? { region: opts.region } : {})
    clients.set(key, client)
  }
  const res = await client.send(
    new ConverseCommand({
      modelId: opts.modelId,
      system: [{ text: opts.system }],
      messages: [{ role: 'user', content: [{ text: opts.text }] }],
      inferenceConfig: { maxTokens: opts.maxTokens, temperature: 0 },
    }),
    { abortSignal: AbortSignal.timeout(opts.timeoutMs ?? 8_000) },
  )
  const text = res.output?.message?.content?.map((c) => c.text ?? '').join('')
  if (!text) throw new Error('empty model answer')
  return text
}
