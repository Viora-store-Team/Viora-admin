import type { ApiResponse, Pagination } from "@/lib/api";
import { adminFetch, query } from "./client";

export type ChatSide = "STORE" | "CUSTOMER";

export interface ChatParty {
  id: number;
  name: string;
  email?: string;
}

export interface AdminChatConversation {
  id: number;
  store: ChatParty;
  customer: ChatParty;
  lastMessage: { preview: string | null; side: ChatSide; at: string } | null;
  lastSeq: number;
  contactAttemptCount: number;
  lastContactAttemptAt: string | null;
  createdAt: string;
}

export interface AdminChatMessage {
  id: number;
  seq: number;
  side: ChatSide;
  type: string;
  text: string | null;
  reactions: { customer: string | null; store: string | null };
  replyTo: {
    seq: number;
    side: ChatSide;
    type: string;
    text: string | null;
    imageUrl: string | null;
    productName: string | null;
  } | null;
  image: { url: string; width: number | null; height: number | null } | null;
  product: {
    id: number;
    name: string;
    imageUrl: string | null;
    price: number | null;
    isAvailable: boolean;
    color: { name: string | null; hex: string } | null;
    size: { name: string } | null;
  } | null;
  createdAt: string;
}

export interface AdminChatAttempt {
  id: number;
  conversationId: number;
  senderSide: ChatSide;
  text: string;
  kinds: string[];
  createdAt: string;
  store: ChatParty;
  customer: ChatParty;
}

export interface AdminChatAttemptStore {
  store: ChatParty;
  attempts: number;
  lastAttemptAt: string;
}

type PageParams = { page?: number; limit?: number };
type Paged<K extends string, T> = ApiResponse & { [P in K]?: T[] } & {
  pagination?: Pagination;
};

const chat = "/admin/chat";
const read = { cache: "no-store" } as const;

export function fetchChatConversations({
  q,
  storeId,
  customerId,
  hasAttempts,
  page = 1,
  limit = 20,
}: PageParams & {
  q?: string;
  storeId?: number;
  customerId?: number;
  hasAttempts?: boolean;
}): Promise<Paged<"conversations", AdminChatConversation>> {
  return adminFetch(`${chat}/conversations${query({
    q: q?.trim(), storeId, customerId, hasAttempts: hasAttempts ? "true" : undefined, page, limit,
  })}`, read);
}

export function fetchChatConversation(id: number): Promise<ApiResponse & {
  conversation?: AdminChatConversation;
}> {
  return adminFetch(`${chat}/conversations/${id}`, read);
}

export function fetchChatMessages(
  id: number,
  { beforeSeq, afterSeq, limit = 30 }: { beforeSeq?: number; afterSeq?: number; limit?: number },
): Promise<ApiResponse & { messages?: AdminChatMessage[]; hasMore?: boolean }> {
  return adminFetch(`${chat}/conversations/${id}/messages${query({ beforeSeq, afterSeq, limit })}`, read);
}

export function fetchChatAttempts({
  storeId, conversationId, page = 1, limit = 20,
}: PageParams & {
  storeId?: number;
  conversationId?: number;
}): Promise<Paged<"attempts", AdminChatAttempt>> {
  return adminFetch(`${chat}/contact-attempts${query({ storeId, conversationId, page, limit })}`, read);
}

export function fetchChatAttemptStores({
  page = 1, limit = 10,
}: PageParams): Promise<Paged<"stores", AdminChatAttemptStore>> {
  return adminFetch(`${chat}/contact-attempts/stores${query({ page, limit })}`, read);
}
