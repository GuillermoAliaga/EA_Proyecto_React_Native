import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import type { User } from '../models/user.model';
import type { Activity } from '../models/activity.model';
import { environment } from '../config/environment';
import { apiClient } from './apiClient';

export interface ChatUser {
  _id: string;
  name: string;
  email?: string;
  avatarUrl?: string;
  isFriend?: boolean;
  requestStatus?: 'sent' | 'received' | 'friends' | null;
}

export interface ChatMessage {
  _id?: string;
  room: string;
  user: Pick<User, '_id' | 'name'>;
  text: string;
  timestamp: string;
  type?: 'activity_invite' | 'friend_joined_activity' | string;
  activity?: ChatMessageActivity;
}

export interface ChatMessageActivity extends Partial<Activity> {
  _id: string;
  title?: string;
  category?: string;
  addressName?: string;
  date?: string;
  schedule?: Activity['schedule'];
  location?: Activity['location'];
}

export interface FriendRequest {
  _id: string;
  user: ChatUser;
}

function extractUserArray(payload: unknown, keys: string[]): ChatUser[] {
  let candidates: unknown = payload;
  if (typeof candidates === 'object' && candidates !== null) {
    const record = candidates as Record<string, unknown>;
    for (const key of keys) if (Array.isArray(record[key])) { candidates = record[key]; break; }
    if (!Array.isArray(candidates) && typeof record.data === 'object' && record.data !== null) {
      const data = record.data as Record<string, unknown>;
      for (const key of keys) if (Array.isArray(data[key])) { candidates = data[key]; break; }
    }
  }
  if (!Array.isArray(candidates)) return [];
  return candidates.flatMap((value) => {
    if (typeof value !== 'object' || value === null) return [];
    const candidate = value as Record<string, unknown>;
    const nested = (candidate.user ?? candidate.friend ?? candidate.sender ?? candidate.from) as Record<string, unknown> | undefined;
    const item = typeof nested === 'object' && nested !== null ? nested : candidate;
    if (typeof item._id !== 'string' || typeof item.name !== 'string') return [];
    return [{ _id: item._id, name: item.name, ...(typeof item.email === 'string' ? { email: item.email } : {}), ...(typeof item.avatarUrl === 'string' ? { avatarUrl: item.avatarUrl } : {}) }];
  });
}

export async function getFriends(signal?: AbortSignal): Promise<ChatUser[]> {
  return extractUserArray(await apiClient<unknown>('/users/friends', { signal }), ['friends', 'users', 'data', 'items']);
}

export async function getFriendRequests(signal?: AbortSignal): Promise<FriendRequest[]> {
  const response = await apiClient<unknown>('/users/friends/requests', { signal });
  let candidates: unknown = response;
  if (typeof response === 'object' && response !== null) {
    const record = response as Record<string, unknown>;
    candidates = record.requests ?? record.data ?? record.items ?? response;
  }
  if (!Array.isArray(candidates)) return [];
  return candidates.flatMap((value) => {
    if (typeof value !== 'object' || value === null) return [];
    const record = value as Record<string, unknown>;
    const rawUser = (record.user ?? record.sender ?? record.from) as Record<string, unknown> | undefined;
    if (typeof record._id !== 'string' || !rawUser || typeof rawUser._id !== 'string' || typeof rawUser.name !== 'string') return [];
    return [{ _id: record._id, user: { _id: rawUser._id, name: rawUser.name, ...(typeof rawUser.email === 'string' ? { email: rawUser.email } : {}) } }];
  });
}

function extractChatUsers(payload: unknown): ChatUser[] {
  let candidates: unknown = payload;
  if (typeof candidates === 'object' && candidates !== null) {
    const response = candidates as Record<string, unknown>;
    if (Array.isArray(response.users)) {
      candidates = response.users;
    } else if (Array.isArray(response.data)) {
      candidates = response.data;
    } else if (
      typeof response.data === 'object' &&
      response.data !== null &&
      Array.isArray((response.data as Record<string, unknown>).users)
    ) {
      candidates = (response.data as { users: unknown[] }).users;
    }
  }

  if (!Array.isArray(candidates)) {
    throw new Error('El servidor devolvió una lista de usuarios no válida.');
  }

  return candidates.map((value, index) => {
    if (typeof value !== 'object' || value === null) {
      throw new Error(`El usuario ${index + 1} recibido del servidor no es válido.`);
    }
    const candidate = value as Partial<ChatUser>;
    if (typeof candidate._id !== 'string' || typeof candidate.name !== 'string') {
      throw new Error(`El usuario ${index + 1} recibido del servidor no tiene un identificador o nombre válido.`);
    }
    return {
      _id: candidate._id,
      name: candidate.name,
      ...(typeof candidate.email === 'string' ? { email: candidate.email } : {}),
      ...(typeof candidate.avatarUrl === 'string' ? { avatarUrl: candidate.avatarUrl } : {}),
    };
  });
}

export async function getChatUsers(signal?: AbortSignal, search?: string): Promise<ChatUser[]> {
  const response = await apiClient<unknown>('/users/chat-users', { signal, params: { search } });
  if (response === null) throw new Error('El servidor no devolvió los usuarios del chat.');
  return extractChatUsers(response);
}

export async function sendFriendRequest(friendId: string): Promise<void> {
  await apiClient(`/users/friends/${encodeURIComponent(friendId)}`, { method: 'POST' });
}
export async function respondFriendRequest(id: string, action: 'accept' | 'reject'): Promise<void> {
  await apiClient(`/users/friends/requests/${encodeURIComponent(id)}/${action}`, { method: 'POST' });
}
export async function removeFriend(id: string): Promise<void> {
  await apiClient(`/users/friends/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createChatSocket(accessToken: string): Socket {
  return io(environment.apiUrl, {
    autoConnect: false,
    auth: { token: accessToken },
    reconnection: true,
  });
}

export function getDirectRoom(firstUserId: string, secondUserId: string): string {
  const [first, second] =
    firstUserId.toLowerCase() < secondUserId.toLowerCase()
      ? [firstUserId.toLowerCase(), secondUserId.toLowerCase()]
      : [secondUserId.toLowerCase(), firstUserId.toLowerCase()];
  return `direct:${first}:${second}`;
}

export function getActivityRoom(activityId: string): string {
  return `activity:${activityId}`;
}
