export type CommMember = {
  id: string;
  name: string;
  email: string;
  color: string;
  initials: string;
  position: string;
  bio: string;
  availability: CommAvailability;
  isAdmin: boolean;
  lastSeenAt: string | null;
};

export type CommAvailability = "available" | "busy" | "away";

export type CommParticipant = { id: string; role: "admin" | "member" };

export type CommConversation = {
  id: string;
  kind: "dm" | "group";
  title: string | null;
  description: string | null;
  createdBy: string | null;
  lastMessageAt: string;
  lastMessagePreview: string | null;
  unread: number;
  muted: boolean;
  pinned: boolean;
  myRole: "admin" | "member";
  participants: CommParticipant[];
};

export type CommAttachment = { id: string; name: string; mime: string; size: number };

export type CommPollOption = {
  id: string;
  label: string;
  votes: number;
  voters: string[];
  mine: boolean;
};

export type CommPoll = {
  id: string;
  question: string;
  multiple: boolean;
  anonymous: boolean;
  closed: boolean;
  closesAt: string | null;
  totalVoters: number;
  options: CommPollOption[];
};

export type CommReaction = { emoji: string; userIds: string[] };

export type CommReply = { id: string; senderId: string | null; body: string; deleted: boolean };

export type CommMessage = {
  id: string;
  conversationId: string;
  senderId: string | null;
  kind: "text" | "poll" | "system";
  body: string;
  replyTo: CommReply | null;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  pinnedAt: string | null;
  starred: boolean;
  attachments: CommAttachment[];
  reactions: CommReaction[];
  poll: CommPoll | null;
};

export type CommBootstrap = {
  me: CommMember;
  team: CommMember[];
  conversations: CommConversation[];
};

export type CommPollInput = {
  question: string;
  options: string[];
  multiple: boolean;
  anonymous: boolean;
  closesAt?: string | null;
};

export type CommAttachmentInput = { path: string; name: string; mime: string; size: number };

export type CommSendInput = {
  body?: string;
  replyTo?: string | null;
  attachments?: CommAttachmentInput[];
  poll?: CommPollInput;
};

export type CommSearchHit = {
  messageId: string;
  conversationId: string;
  senderId: string | null;
  body: string;
  createdAt: string;
};

export const COMM_EMOJIS = ["👍", "❤️", "😂", "🎉", "🙏", "👀", "✅", "🔥"];
export const COMM_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const COMM_MAX_BODY = 4000;
