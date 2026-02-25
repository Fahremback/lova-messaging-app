package com.lova.messenger.data.remote.dto

import com.google.gson.annotations.SerializedName

// ===== Auth DTOs =====

data class LoginRequest(
    @SerializedName("emailOrCpf")
    val emailOrCpf: String,
    val password: String
)

// API returns {token: "...", user: {...}} directly
data class LoginResponse(
    val token: String,
    val user: UserDto
)

data class RegisterRequest(
    val name: String,
    val email: String,
    val password: String
)

data class RegisterResponse(
    val success: Boolean,
    val message: String? = null
)

data class UserDto(
    val id: String,
    val name: String,
    val email: String,
    val avatar: String? = null,
    val about: String? = null,
    val language: String? = null
)

// ===== Contact DTOs =====

data class ContactDto(
    val id: String,
    val name: String,
    val avatar: String? = null,
    val status: String? = null,
    val about: String? = null,
    @SerializedName("lastMessage")
    val lastMessage: String? = null,
    @SerializedName("lastMessageTime")
    val lastMessageTime: String? = null,
    @SerializedName("unreadCount")
    val unreadCount: Int? = null
)

data class ContactsResponse(
    val success: Boolean,
    val data: List<ContactDto>? = null
)

// ===== Message DTOs =====

data class MessageDto(
    val id: String,
    @SerializedName("chatId")
    val chatId: String? = null,
    @SerializedName("to")
    val to: String? = null,
    @SerializedName("senderId")
    val senderId: String,
    val type: String = "text",
    val text: String = "",
    val timestamp: String,
    val status: String = "sent",
    val attachment: AttachmentDto? = null,
    @SerializedName("replyTo")
    val replyTo: com.google.gson.JsonElement? = null,
    val reactions: List<ReactionDto>? = null,
    val starred: Boolean? = null
)

data class AttachmentDto(
    val url: String,
    @SerializedName("fileName")
    val fileName: String? = null,
    @SerializedName("fileSize")
    val fileSize: Any? = null, // Can be String ("10 KB") or Number (12345)
    @SerializedName("mimeType")
    val mimeType: String? = null,
    val duration: Int? = null,
    val thumbnail: String? = null
)

data class ReplyInfoDto(
    @SerializedName("id") // React sends "id", not "messageId"
    val messageId: String?, // Make nullable to be safe, though usually present
    @SerializedName("senderId")
    val senderId: String? = null,
    val senderName: String? = null,
    val text: String? = null,
    val type: String? = null
)

data class ReactionDto(
    @SerializedName("userId")
    val userId: String,
    val emoji: String
)

// API may return array directly or with messages wrapper
data class MessagesResponse(
    val messages: List<MessageDto>? = null
)

data class SendMessageRequest(
    @SerializedName("chatId")
    val chatId: String,
    val type: String = "text",
    val text: String = "",
    val attachment: AttachmentDto? = null,
    @SerializedName("replyTo")
    val replyTo: String? = null
)

// ===== Socket Event DTOs =====

data class SocketMessageEvent(
    val message: MessageDto
)

data class SocketTypingEvent(
    @SerializedName("chatId")
    val chatId: String,
    @SerializedName("userId")
    val userId: String,
    @SerializedName("isTyping")
    val isTyping: Boolean
)

data class SocketStatusEvent(
    @SerializedName("messageId")
    val messageId: String,
    val status: String
)

data class SocketUserStatusEvent(
    @SerializedName("userId")
    val userId: String,
    val status: String // "online" or "offline"
)

data class SocketUserUpdatedEvent(
    val id: String,
    val name: String? = null,
    val about: String? = null,
    val avatar: String? = null
)

// ===== Call DTOs =====

data class CallOfferEvent(
    @SerializedName("callerId")
    val callerId: String,
    @SerializedName("callType")
    val callType: String? = "video", // Default if missing
    val offer: SdpDto // { type: "offer", sdp: "..." }
)

data class CallAnswerEvent(
    @SerializedName("callerId")
    val callerId: String,
    val answer: SdpDto
)

data class IceCandidateEvent(
    @SerializedName("from")
    val from: String, // React sends 'from'? Or 'callerId'? Let's check. Use 'candidate' object
    val candidate: IceCandidateDto
)

data class EndCallEvent(
    val to: String? = null,
    val from: String? = null
)

data class UploadResponse(
    val imageUrl: String
)

data class SdpDto(
    val type: String,
    val sdp: String
)

data class IceCandidateDto(
    val candidate: String,
    val sdpMid: String?,
    val sdpMLineIndex: Int
)

// ===== Profile DTOs =====

data class UpdateProfileRequest(
    val name: String? = null,
    val about: String? = null,
    val avatar: String? = null,
    val language: String? = null
)

data class UpdateProfileResponse(
    val success: Boolean,
    val message: String? = null
)
