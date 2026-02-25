package com.lova.messenger.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.lova.messenger.domain.model.MessageType
import java.util.Date

@Entity(tableName = "contacts")
data class ContactEntity(
    @PrimaryKey val id: String,
    val name: String,
    val avatar: String,
    val status: String,
    val about: String,
    val lastMessage: String?,
    val lastMessageTime: Long?,
    val unreadCount: Int
)

@Entity(tableName = "messages")
data class MessageEntity(
    @PrimaryKey val id: String,
    val chatId: String,
    val senderId: String,
    val type: String,
    val text: String,
    val timestamp: Long,
    val status: String,
    val attachmentUrl: String? = null,
    val attachmentFileName: String? = null,
    val attachmentFileSize: String? = null,
    val attachmentMimeType: String? = null,
    val replyToId: String? = null
)
