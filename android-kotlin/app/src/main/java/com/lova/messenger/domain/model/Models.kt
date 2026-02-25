package com.lova.messenger.domain.model

import java.util.Date

data class User(
    val id: String,
    val name: String,
    val email: String,
    val avatar: String = "",
    val about: String = "Disponível",
    val language: String = "pt",
    val token: String = ""
)

data class Contact(
    val id: String,
    val name: String,
    val avatar: String = "",
    val status: String = "offline",
    val about: String = "Disponível",
    val lastMessage: String? = null,
    val lastMessageTime: Date? = null,
    val unreadCount: Int = 0,
    val muted: Boolean = false,
    val blocked: Boolean = false,
    val isTyping: Boolean = false,
    val messages: List<Message>? = emptyList() // Nullable for backward compatibility
)

data class Message(
    val id: String,
    val chatId: String,
    val senderId: String,
    val type: MessageType = MessageType.TEXT,
    val text: String = "",
    val timestamp: Date = Date(),
    val status: MessageStatus = MessageStatus.SENDING,
    val attachment: Attachment? = null,
    val replyTo: ReplyInfo? = null,
    val reactions: List<Reaction> = emptyList(),
    val starred: Boolean = false,
    val isDeleted: Boolean = false,
    val isPinned: Boolean = false
)

enum class MessageType {
    TEXT, IMAGE, VIDEO, AUDIO, DOCUMENT, VOICE
}

enum class MessageStatus {
    SENDING, SENT, DELIVERED, READ, FAILED
}

data class Attachment(
    val url: String,
    val fileName: String = "",
    val fileSize: String = "", // Changed to String to match React/iOS standard ("1.5 MB")
    val mimeType: String = "",
    val duration: Int = 0, // For audio/video in seconds
    val thumbnail: String = "",
    val localPath: String? = null // For upload progress
)

data class ReplyInfo(
    val messageId: String,
    val senderId: String,
    val senderName: String,
    val text: String,
    val type: MessageType = MessageType.TEXT
)

data class Reaction(
    val userId: String,
    val emoji: String
)

data class CallLog(
    val id: String,
    val contactId: String,
    val contactName: String,
    val contactAvatar: String,
    val type: CallType,
    val direction: CallDirection,
    val result: CallResult,
    val timestamp: Date,
    val duration: Int = 0 // in seconds
)

enum class CallType {
    VOICE, VIDEO
}

enum class CallDirection {
    INCOMING, OUTGOING
}

enum class CallResult {
    CONNECTED, MISSED, REJECTED, NO_ANSWER
}

data class TypingEvent(
    val chatId: String,
    val userId: String,
    val isTyping: Boolean
)
