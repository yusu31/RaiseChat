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

export type Workspace = { id: number; name: string; isOwner: boolean; icon: string; color: string }

export const listWorkspaces = async (): Promise<Workspace[]> =>
  (await (await request('GET', '/api/workspaces')).json()) as Workspace[]

export const createWorkspace = async (name: string): Promise<Workspace> =>
  (await (await request('POST', '/api/workspaces', { name })).json()) as Workspace

export const restyleWorkspace = async (workspaceId: number, icon: string, color: string): Promise<Workspace> =>
  (await (await request('PATCH', `/api/workspaces/${workspaceId}`, { icon, color })).json()) as Workspace

export type Member = {
  loginId: string
  displayName: string
  statusText: string | null
  hasAvatar: boolean
  role: 'OWNER' | 'MEMBER'
  online: boolean
}

export const listMembers = async (workspaceId: number): Promise<Member[]> =>
  (await (await request('GET', `/api/workspaces/${workspaceId}/members`)).json()) as Member[]

export const inviteMember = async (workspaceId: number, loginId: string): Promise<void> => {
  await request('POST', `/api/workspaces/${workspaceId}/members`, { loginId })
}

export const kickMember = async (workspaceId: number, loginId: string): Promise<void> => {
  await request('DELETE', `/api/workspaces/${workspaceId}/members/${loginId}`)
}

export type Channel = { id: number; name: string; kind: 'PUBLIC' | 'PRIVATE' }

/** チャンネルの種類の記号。左の一覧はアイコンで見せ、この記号は読み上げの名前に使う */
export const channelSymbol = (channel: Pick<Channel, 'kind'>) => (channel.kind === 'PRIVATE' ? '🔒' : '#')

export type Dm = { channelId: number; loginId: string; displayName: string; hasAvatar: boolean; left: boolean }

export const listDms = async (workspaceId: number): Promise<Dm[]> =>
  (await (await request('GET', `/api/workspaces/${workspaceId}/dms`)).json()) as Dm[]

export const startDm = async (workspaceId: number, loginId: string): Promise<Dm> =>
  (await (await request('POST', `/api/workspaces/${workspaceId}/dms`, { loginId })).json()) as Dm

export type PublicChannel = { id: number; name: string; memberCount: number; joined: boolean }

export type Participant = { loginId: string; displayName: string; hasAvatar: boolean }

export const listChannels = async (workspaceId: number): Promise<Channel[]> =>
  (await (await request('GET', `/api/workspaces/${workspaceId}/channels`)).json()) as Channel[]

export const listPublicChannels = async (workspaceId: number): Promise<PublicChannel[]> =>
  (await (await request('GET', `/api/workspaces/${workspaceId}/public-channels`)).json()) as PublicChannel[]

export const createChannel = async (workspaceId: number, name: string, visibility: Channel['kind']): Promise<Channel> =>
  (await (await request('POST', `/api/workspaces/${workspaceId}/channels`, { name, visibility })).json()) as Channel

export const deleteChannel = async (channelId: number): Promise<void> => {
  await request('DELETE', `/api/channels/${channelId}`)
}

export const joinChannel = async (channelId: number): Promise<void> => {
  await request('PUT', `/api/channels/${channelId}/membership`)
}

export const leaveChannel = async (channelId: number): Promise<void> => {
  await request('DELETE', `/api/channels/${channelId}/membership`)
}

export const listParticipants = async (channelId: number): Promise<Participant[]> =>
  (await (await request('GET', `/api/channels/${channelId}/members`)).json()) as Participant[]

export const inviteToChannel = async (channelId: number, loginId: string): Promise<void> => {
  await request('POST', `/api/channels/${channelId}/members`, { loginId })
}

export type Message = {
  id: number
  channelId: number
  author: { loginId: string; displayName: string; hasAvatar: boolean }
  body: string
  createdAt: string
  editedAt: string | null
  parentId: number | null
  replyCount: number
  reactions: Reaction[]
  mentions: string[]
  attachments: Attachment[]
}

export type Attachment = { id: number; name: string; contentType: string; size: number }

export type Reaction = { emoji: string; users: string[] }

/** 新しい順に 50 件。before を渡すとその前の 50 件 */
export const listMessages = async (channelId: number, before?: number): Promise<Message[]> => {
  const query = before === undefined ? '' : `?before=${before}`
  return (await (await request('GET', `/api/channels/${channelId}/messages${query}`)).json()) as Message[]
}

export const postMessage = async (channelId: number, body: string, parentId?: number): Promise<Message> =>
  (await (await request('POST', `/api/channels/${channelId}/messages`, { body, parentId })).json()) as Message

export const postFiles = async (channelId: number, body: string, files: File[]): Promise<Message> => {
  const form = new FormData()
  form.append('body', body)
  files.forEach((file) => form.append('files', file))
  return (await (await request('POST', `/api/channels/${channelId}/messages`, form)).json()) as Message
}

export type Unread = { channelId: number; unread: number; mentions: number }

export const listUnread = async (workspaceId: number): Promise<Unread[]> =>
  (await (await request('GET', `/api/workspaces/${workspaceId}/unread`)).json()) as Unread[]

export const markRead = async (channelId: number, lastMessageId: number): Promise<void> => {
  await request('PUT', `/api/channels/${channelId}/read`, { lastMessageId })
}

export type Hit = {
  messageId: number
  channelId: number
  channelKind: 'PUBLIC' | 'PRIVATE' | 'DM'
  channelName: string | null
  dmPartner: string | null
  parentId: number | null
  author: Message['author']
  body: string
  createdAt: string
}

export const searchMessages = async (workspaceId: number, q: string): Promise<Hit[]> =>
  (await (await request('GET', `/api/workspaces/${workspaceId}/search?q=${encodeURIComponent(q)}`)).json()) as Hit[]

export const listAround = async (channelId: number, around: number): Promise<Message[]> =>
  (await (await request('GET', `/api/channels/${channelId}/messages?around=${around}`)).json()) as Message[]

export const listReplies = async (messageId: number): Promise<Message[]> =>
  (await (await request('GET', `/api/messages/${messageId}/replies`)).json()) as Message[]

export const setReaction = async (messageId: number, emoji: string, on: boolean): Promise<void> => {
  await request(on ? 'PUT' : 'DELETE', `/api/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`)
}

export const editMessage = async (messageId: number, body: string): Promise<Message> =>
  (await (await request('PATCH', `/api/messages/${messageId}`, { body })).json()) as Message

export const deleteMessage = async (messageId: number): Promise<void> => {
  await request('DELETE', `/api/messages/${messageId}`)
}
