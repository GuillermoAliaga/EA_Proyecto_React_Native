import type { PaginatedResponse, User, UserInput, UserRole } from '../models';
import { apiClient } from './apiClient';
import { normalizePage } from './pagination';
import type { UserPreferences } from '../models/user.model';
import type { ChatUser, ChatMessage } from './chat.service';

export interface AddFriendResponse { status: 'requested' | 'accepted' | 'already_friends'; friend?: ChatUser; }
export async function getChatUsers(search?: string, signal?: AbortSignal): Promise<ChatUser[]> {
  const response = await apiClient<{ users: ChatUser[] }>('/users/chat-users', { signal, params: { search: search?.trim() || undefined } });
  return response?.users ?? [];
}
export async function getFriends(signal?: AbortSignal): Promise<ChatUser[]> {
  const response = await apiClient<{ friends: ChatUser[] }>('/users/friends', { signal });
  return response?.friends ?? [];
}
export async function getFriendRequests(signal?: AbortSignal): Promise<ChatUser[]> {
  const response = await apiClient<{ requests: ChatUser[] }>('/users/friends/requests', { signal });
  return response?.requests ?? [];
}
export async function addFriend(friendId: string): Promise<AddFriendResponse> {
  const response = await apiClient<AddFriendResponse>(`/users/friends/${encodeURIComponent(friendId)}`, { method: 'POST' });
  if (!response) throw new Error('El servidor no devolvió el estado de la solicitud.');
  return response;
}
export async function acceptFriendRequest(friendId: string): Promise<{ friend: ChatUser }> {
  const response = await apiClient<{ friend: ChatUser }>(`/users/friends/requests/${encodeURIComponent(friendId)}/accept`, { method: 'POST' });
  if (!response) throw new Error('El servidor no devolvió el amigo aceptado.');
  return response;
}
export async function rejectFriendRequest(friendId: string): Promise<void> {
  await apiClient(`/users/friends/requests/${encodeURIComponent(friendId)}/reject`, { method: 'POST' });
}
export async function removeFriend(friendId: string): Promise<void> {
  await apiClient(`/users/friends/${encodeURIComponent(friendId)}`, { method: 'DELETE' });
}
export async function getInbox(signal?: AbortSignal): Promise<ChatMessage[]> {
  const response = await apiClient<{ messages: ChatMessage[] }>('/users/inbox', { signal });
  return response?.messages ?? [];
}

export async function getMyPreferences(signal?: AbortSignal): Promise<UserPreferences> {
  const response = await apiClient<{ preferences: UserPreferences }>('/users/me/preferences', { signal });
  if (!response?.preferences) throw new Error('El servidor no devolvió las preferencias.');
  return response.preferences;
}

export async function updateMyPreferences(input: UserPreferences): Promise<UserPreferences> {
  const response = await apiClient<{ preferences: UserPreferences }>('/users/me/preferences', { method: 'PUT', body: input });
  if (!response?.preferences) throw new Error('El servidor no devolvió las preferencias guardadas.');
  return response.preferences;
}

export interface UserListParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  role?: UserRole;
  isBanned?: boolean;
  showDeleted?: boolean;
}

function unwrapUser(payload: unknown): User {
  if (typeof payload === 'object' && payload !== null && 'user' in payload) {
    return (payload as { user: User }).user;
  }
  return payload as User;
}

export async function getUsers(
  params: UserListParams = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<User>> {
  const response = await apiClient<unknown>('/users', {
    params: {
      page: params.page,
      limit: params.limit,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
      search: params.search,
      role: params.role,
      isBanned: params.isBanned,
      showDeleted: params.showDeleted ? 'true' : undefined,
    },
    signal,
  });
  return normalizePage<User>(response, ['users', 'items', 'results'], params.page, params.limit);
}

export async function getUser(id: string, signal?: AbortSignal): Promise<User> {
  return unwrapUser(await apiClient<unknown>(`/users/${encodeURIComponent(id)}`, { signal }));
}

export async function createUser(input: UserInput & { password: string }): Promise<User> {
  return unwrapUser(await apiClient<unknown>('/users', { method: 'POST', body: input }));
}

export async function updateUser(id: string, input: UserInput): Promise<User> {
  return unwrapUser(
    await apiClient<unknown>(`/users/${encodeURIComponent(id)}`, { method: 'PUT', body: input }),
  );
}

export async function softDeleteUser(id: string): Promise<void> {
  await apiClient(`/users/${encodeURIComponent(id)}/soft-delete`, { method: 'PATCH' });
}

export async function restoreUser(id: string): Promise<User | null> {
  const response = await apiClient<unknown>(
    `/users/${encodeURIComponent(id)}/restore`,
    { method: 'PATCH' },
  );
  return response ? unwrapUser(response) : null;
}

export async function deleteUser(id: string): Promise<void> {
  await apiClient(`/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function bulkSoftDeleteUsers(ids: string[]): Promise<void> {
  await apiClient('/users/bulk-soft-delete', { method: 'PATCH', body: { ids } });
}

export async function bulkDeleteUsers(ids: string[]): Promise<void> {
  await apiClient('/users/bulk', { method: 'DELETE', body: { ids } });
}

export type { UserRole };
