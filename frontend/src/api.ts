export type Me = {
  loginId: string
  displayName: string
  statusText: string | null
  hasAvatar: boolean
}

/** API が返した失敗。message は画面にそのまま出せる日本語 */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Problem = { detail?: string; errors?: { message: string }[] }

// サーバーが Cookie に入れた CSRF トークン（ADR-0002）
const csrfToken = () => /(?:^|; )XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1]

async function request(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = {}
  if (method !== 'GET') {
    // ログアウトの直後などはトークンが無いので、先に取り直す
    if (!csrfToken()) await fetch('/api/me')
    headers['X-XSRF-TOKEN'] = decodeURIComponent(csrfToken() ?? '')
  }
  // ファイル（FormData）の Content-Type は、区切りの文字列が要るのでブラウザに任せる
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  })
  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as Problem
    const message = problem.errors?.map((e) => e.message).join('／') ?? problem.detail
    throw new ApiError(response.status, message ?? '通信に失敗しました。時間をおいて試してください')
  }
  return response
}

export async function fetchMe(): Promise<Me | null> {
  try {
    return (await (await request('GET', '/api/me')).json()) as Me
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export const register = async (loginId: string, password: string): Promise<void> => {
  await request('POST', '/api/auth/register', { loginId, password })
}

export const login = async (loginId: string, password: string): Promise<Me> =>
  (await (await request('POST', '/api/auth/login', { loginId, password })).json()) as Me

export const logout = async (): Promise<void> => {
  await request('POST', '/api/auth/logout')
}

export const updateProfile = async (displayName: string, statusText: string): Promise<Me> =>
  (await (await request('PATCH', '/api/me/profile', { displayName, statusText })).json()) as Me

export const uploadAvatar = async (file: File): Promise<Me> => {
  const form = new FormData()
  form.append('file', file)
  return (await (await request('PUT', '/api/me/avatar', form)).json()) as Me
}

export type Workspace = { id: number; name: string; isOwner: boolean }

export const listWorkspaces = async (): Promise<Workspace[]> =>
  (await (await request('GET', '/api/workspaces')).json()) as Workspace[]

export const createWorkspace = async (name: string): Promise<Workspace> =>
  (await (await request('POST', '/api/workspaces', { name })).json()) as Workspace

export type Member = {
  loginId: string
  displayName: string
  statusText: string | null
  hasAvatar: boolean
  role: 'OWNER' | 'MEMBER'
}

export const listMembers = async (workspaceId: number): Promise<Member[]> =>
  (await (await request('GET', `/api/workspaces/${workspaceId}/members`)).json()) as Member[]

export const inviteMember = async (workspaceId: number, loginId: string): Promise<void> => {
  await request('POST', `/api/workspaces/${workspaceId}/members`, { loginId })
}

export const kickMember = async (workspaceId: number, loginId: string): Promise<void> => {
  await request('DELETE', `/api/workspaces/${workspaceId}/members/${loginId}`)
}
