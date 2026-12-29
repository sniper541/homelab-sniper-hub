import Keycloak from 'keycloak-js'

export const auth = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL || 'https://auth.sniper541.com',
  realm: import.meta.env.VITE_KEYCLOAK_REALM || 'sniper-hub',
  clientId: 'sniper-hub'
})

export type Kind = 'bookmark' | 'command' | 'script' | 'note' | 'server'

export interface Item {
  id: number
  kind: Kind
  title: string
  content: string
  category: string
  tags: string[]
  details: Record<string, unknown>
  favorite: boolean
}

export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown
): Promise<T> {
  if (auth.authenticated) await auth.updateToken(30)

  const response = await fetch('/api' + path, {
    method,
    headers: {
      ...(auth.authenticated ? { Authorization: `Bearer ${auth.token}` } : {}),
      'Content-Type': 'application/json'
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  })

  if (response.status === 401) location.replace('/')
  if (!response.ok) {
    throw new Error(`Ошибка API: ${response.status}`)
  }

  return response.status === 204
    ? undefined as T
    : await response.json()
}
