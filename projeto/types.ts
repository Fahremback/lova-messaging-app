
export interface Attachment {
  type: 'image' | 'video' | 'audio' | 'document';
  url: string;
  fileName?: string;
  fileSize?: string;
  mimeType?: string;
  duration?: number; // For audio/video in seconds
}

export interface Reaction {
  userId: string;
  emoji: string;
}

export interface Message {
  id: string;
  type: 'text' | 'image' | 'video' | 'audio' | 'document';
  text: string; // Can be empty if it has attachment
  senderId: string; // 'me' or contactId
  timestamp: Date;
  status: 'uploading' | 'sent' | 'delivered' | 'read';
  uploadProgress?: number; // 0 to 100
  starred?: boolean;
  replyTo?: {
    id: string;
    text: string;
    senderName: string;
  };
  reactions?: Reaction[];
  attachment?: Attachment;
}

export interface Contact {
  id: string;
  name: string;
  avatar: string;
  status: string; // e.g., "online", "last seen..."
  lastMessage?: string;
  lastMessageTime?: Date;
  unreadCount: number;
  persona: string; // The system instruction for Gemini to act as this contact
  messages: Message[];
  muted?: boolean;
  disappearingMessages?: boolean;
  about?: string;
}

export interface User {
  id: string;
  name: string;
  avatar: string;
  about: string;
  language?: string;
}

export interface CallLog {
  id: string;
  contactId: string;
  type: 'voice' | 'video';
  direction: 'incoming' | 'outgoing';
  result: 'missed' | 'connected' | 'rejected';
  timestamp: Date;
}

export type SidebarView =
  | 'main'
  | 'calls_history'
  | 'new_chat'
  | 'status'
  | 'new_group_participants'
  | 'new_group_info'
  | 'profile'
  | 'starred'
  | 'settings_main'
  | 'settings_general'
  | 'settings_account'
  | 'settings_privacy'
  | 'settings_chats'
  | 'settings_video'
  | 'settings_notifications'
  | 'settings_shortcuts'
  | 'settings_help';
