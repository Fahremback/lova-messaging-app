package com.lova.messenger.data.repository

import com.lova.messenger.data.local.PreferencesManager
import com.lova.messenger.data.remote.ApiService
import com.lova.messenger.data.remote.SocketService
import com.lova.messenger.data.remote.dto.*
import com.lova.messenger.domain.model.*
import com.lova.messenger.data.local.MediaDownloader
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.merge
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.text.SimpleDateFormat
import java.util.*
import android.content.Context
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import dagger.hilt.android.qualifiers.ApplicationContext
import java.io.File
import javax.inject.Inject
import javax.inject.Singleton
import okhttp3.MultipartBody
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import com.lova.messenger.data.local.dao.ChatDao
import com.lova.messenger.data.local.entity.ContactEntity
import com.lova.messenger.data.local.entity.MessageEntity

@Singleton
class ChatRepository @Inject constructor(
    private val apiService: ApiService,
    private val socketService: SocketService,
    private val preferencesManager: PreferencesManager,
    @ApplicationContext private val context: Context,
    private val gson: Gson,
    private val mediaDownloader: MediaDownloader,
    private val chatDao: ChatDao
) {
    private val dateFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("UTC")
    }

    val contacts = chatDao.getContacts().map { entities ->
        entities.map { it.toContact() }
    }
    
    init {
        startSocketListeners()
    }
    
    private fun startSocketListeners() {
        CoroutineScope(Dispatchers.IO).launch {
            socketService.observeUserStatus().collect { event ->
                // Basic status update logic could go here
            }
        }
        
        CoroutineScope(Dispatchers.IO).launch {
            socketService.observeUserUpdated().collect { event ->
                // Basic user update logic could go here
            }
        }
    }
    
    // ===== Socket Events =====

    fun observeMessages(): Flow<Message> = socketService.observeMessages().map { dto ->
        val message = dto.toMessage()
        
        // Auto-download logic
        val myId = preferencesManager.getUserIdSync()
        if (message.senderId != myId && message.attachment != null) {
            if (message.type == MessageType.IMAGE || message.type == MessageType.VIDEO) {
                CoroutineScope(Dispatchers.IO).launch {
                    val attachment = message.attachment
                    if (attachment.url.startsWith("http")) { 
                         mediaDownloader.downloadMedia(
                             attachment.url,
                             attachment.fileName.ifEmpty { "LOVA_${System.currentTimeMillis()}.${if(message.type == MessageType.VIDEO) "mp4" else "jpg"}" },
                             attachment.mimeType
                         )
                    }
                }
            }
        }

        // Persistence Logic: Save to Room
        chatDao.insertMessage(message.toEntity())
        
        // Update contact last message
        chatDao.updateLastMessage(message.chatId, if(message.type == MessageType.TEXT) message.text else "Mídia", message.timestamp.time)
        
        message
    }
    
    // ===== Contacts =====

    suspend fun getContacts(): Result<List<Contact>> {
        return try {
            val response = apiService.getContacts()
            if (response.isSuccessful && response.body() != null) {
                val apiContacts = response.body()!!.data ?: emptyList()
                val entities = apiContacts.map { it.toContactEntity() }
                chatDao.insertContacts(entities)
                Result.success(entities.map { it.toContact() })
            } else {
                // If API fails, check if we have local data
                val localContacts = chatDao.getContacts().first()
                if (localContacts.isNotEmpty()) {
                    Result.success(localContacts.map { it.toContact() }) // Suppress error
                } else {
                    Result.failure(Exception("Failed to fetch contacts"))
                }
            }
        } catch (e: Exception) {
            // Network error? Check local data
            try {
                val localContacts = chatDao.getContacts().first()
                if (localContacts.isNotEmpty()) {
                    Result.success(localContacts.map { it.toContact() }) // Suppress error
                } else {
                    Result.failure(e)
                }
            } catch (ioe: Exception) {
                 Result.failure(e)
            }
        }
    }
    
    fun clearUnreadCount(chatId: String) {
        // TODO: Implement unread count clearing in DAO if needed
    }

    suspend fun logout() {
        socketService.disconnect()
        preferencesManager.clearAll()
        try {
            apiService.logout()
        } catch (e: Exception) {
            android.util.Log.e("ChatRepository", "Error logging out", e)
        }
    }

    suspend fun getContact(contactId: String): Result<Contact> {
        return try {
            val response = apiService.getContact(contactId)
            if (response.isSuccessful && response.body() != null) {
                val dto = response.body()!!
                val entity = dto.toContactEntity()
                chatDao.insertContacts(listOf(entity))
                Result.success(entity.toContact())
            } else {
                Result.failure(Exception("Contact not found"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun searchUsers(query: String): Result<List<Contact>> {
        return try {
            val response = apiService.searchUsers(query)
            if (response.isSuccessful && response.body() != null) {
                val contacts = response.body()!! 
                Result.success(contacts.map { it.toContact() })
            } else {
                Result.failure(Exception("Search failed"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // ===== Messages =====

    fun getMessagesFlow(chatId: String): Flow<List<Message>> = chatDao.getMessages(chatId).map { entities ->
        entities.map { it.toMessage() }
    }

    suspend fun getMessages(chatId: String, limit: Int = 50, before: String? = null): Result<List<Message>> {
        return try {
            val response = apiService.getMessages(chatId, limit, before)
            if (response.isSuccessful && response.body() != null) {
                val messages = response.body()!!.messages?.map { it.toMessage() } ?: emptyList()
                messages.forEach { chatDao.insertMessage(it.toEntity()) }
                Result.success(messages)
            } else {
                 val localMessages = chatDao.getMessages(chatId).first()
                 if (localMessages.isNotEmpty()) {
                     Result.success(localMessages.map { it.toMessage() })
                 } else {
                     Result.failure(Exception("Failed to load messages"))
                 }
            }
        } catch (e: Exception) {
             try {
                 val localMessages = chatDao.getMessages(chatId).first()
                 if (localMessages.isNotEmpty()) {
                     Result.success(localMessages.map { it.toMessage() })
                 } else {
                     Result.failure(e)
                 }
            } catch (ioe: Exception) {
                 Result.failure(e)
            }
        }
    }

    fun sendMessage(chatId: String, text: String, type: String = "text", localId: String? = null, replyTo: ReplyInfo? = null) {
        val myId = preferencesManager.getUserIdSync()
        val id = localId ?: System.currentTimeMillis().toString()
        val timestamp = Date()
        val messageMap = mutableMapOf<String, Any>(
            "id" to id,
            "chatId" to chatId,
            "senderId" to myId,
            "text" to text,
            "type" to type,
            "timestamp" to dateFormat.format(timestamp),
            "status" to "sent"
        )
        replyTo?.let { messageMap["replyTo"] = mapOf("id" to it.messageId, "text" to it.text, "senderName" to it.senderName, "senderId" to it.senderId) }
        
        socketService.sendPrivateMessage(chatId, messageMap)
        
        val message = Message(id = id, chatId = chatId, senderId = myId, type = if (type == "text") MessageType.TEXT else MessageType.TEXT, text = text, timestamp = timestamp, status = MessageStatus.SENT, attachment = null, replyTo = replyTo, starred = false, reactions = emptyList())
        CoroutineScope(Dispatchers.IO).launch {
            chatDao.insertMessage(message.toEntity())
            chatDao.updateLastMessage(chatId, text, timestamp.time)
        }
    }

    fun sendAttachmentMessage(chatId: String, type: MessageType, url: String, attachment: Attachment) {
        val myId = preferencesManager.getUserIdSync()
        val timestamp = Date()
        val id = System.currentTimeMillis().toString()
        val typeString = type.name.lowercase()
        
        val attachmentMap = mapOf("url" to url, "fileName" to attachment.fileName, "fileSize" to attachment.fileSize, "mimeType" to attachment.mimeType)
        val messageMap = mapOf("id" to id, "chatId" to chatId, "senderId" to myId, "text" to "", "type" to typeString, "timestamp" to dateFormat.format(timestamp), "status" to "sent", "attachment" to attachmentMap)

        socketService.sendPrivateMessage(chatId, messageMap)
        
        val message = Message(id = id, chatId = chatId, senderId = myId, type = type, text = "", timestamp = timestamp, status = MessageStatus.SENT, attachment = attachment, replyTo = null, starred = false, reactions = emptyList())
        CoroutineScope(Dispatchers.IO).launch {
            chatDao.insertMessage(message.toEntity())
            chatDao.updateLastMessage(chatId, "Mídia", timestamp.time)
        }
    }

    fun sendTyping(chatId: String, isTyping: Boolean) {
        socketService.sendTyping(chatId, isTyping)
    }

    suspend fun starMessage(messageId: String): Result<Unit> {
        return try {
            val response = apiService.starMessage(messageId)
            if (response.isSuccessful) Result.success(Unit) else Result.failure(Exception("Error"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun addReaction(messageId: String, emoji: String): Result<Unit> {
        return try {
            val response = apiService.addReaction(messageId, mapOf("emoji" to emoji))
            if (response.isSuccessful) Result.success(Unit) else Result.failure(Exception("Error"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
    
    fun clearChatHistory(chatId: String) {
        CoroutineScope(Dispatchers.IO).launch {
            chatDao.deleteMessages(chatId)
        }
    }

    suspend fun deleteMessage(messageId: String): Result<Unit> {
        return try {
            val response = apiService.deleteMessage(messageId)
            if (response.isSuccessful) {
                chatDao.deleteMessage(messageId)
                Result.success(Unit) 
            } else Result.failure(Exception("Error"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
    
    fun pinMessage(messageId: String, isPinned: Boolean) {
        // TODO: Implement Pin in DAO
    }

    fun markAsRead(chatId: String, messageIds: List<String>) {
        if (messageIds.isNotEmpty()) {
            socketService.sendReadStatus(chatId, messageIds)
        }
    }

    suspend fun uploadFile(file: File, mimeType: String = "*/*"): Result<String> {
        return try {
            val mediaType = mimeType.toMediaTypeOrNull()
            val requestFile = okhttp3.RequestBody.create(mediaType, file)
            val body = MultipartBody.Part.createFormData("image", file.name, requestFile)
            val response = apiService.uploadFile(body)
            if (response.isSuccessful && response.body() != null) {
                var url = response.body()!!.imageUrl
                if (url.startsWith("/")) url = "${com.lova.messenger.BuildConfig.SOCKET_URL}$url"
                Result.success(url)
            } else Result.failure(Exception("Upload failed"))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun observeTyping(): Flow<TypingEvent> = socketService.observeTyping().map {
        TypingEvent(chatId = it.chatId, userId = it.userId, isTyping = it.isTyping)
    }

    fun observeMessageStatus(): Flow<Pair<String, MessageStatus>> {
        val deliveredFlow = socketService.observeMessageDelivered().map { it.messageId to MessageStatus.DELIVERED }
        val readFlow = socketService.observeMessageRead().map { it.messageId to MessageStatus.READ }
        return merge(deliveredFlow, readFlow)
    }

    // ===== Mappers =====

    private fun ContactEntity.toContact() = Contact(id = id, name = name, avatar = avatar, status = status, about = about, lastMessage = lastMessage, lastMessageTime = lastMessageTime?.let { Date(it) }, unreadCount = unreadCount)

    private fun ContactDto.toContact() = Contact(id = id, name = name, avatar = avatar?.let { if(it.startsWith("/")) "${com.lova.messenger.BuildConfig.SOCKET_URL}$it" else it } ?: "", status = status ?: "offline", about = about ?: "Disponível", lastMessage = lastMessage, lastMessageTime = lastMessageTime?.let { parseDate(it) }, unreadCount = unreadCount ?: 0)

    private fun ContactDto.toContactEntity() = ContactEntity(id = id, name = name, avatar = avatar?.let { if(it.startsWith("/")) "${com.lova.messenger.BuildConfig.SOCKET_URL}$it" else it } ?: "", status = status ?: "offline", about = about ?: "Disponível", lastMessage = lastMessage, lastMessageTime = lastMessageTime?.let { parseDate(it)?.time }, unreadCount = unreadCount ?: 0)

    private fun Message.toEntity() = MessageEntity(id = id, chatId = chatId, senderId = senderId, type = type.name, text = text, timestamp = timestamp.time, status = status.name, attachmentUrl = attachment?.url, attachmentFileName = attachment?.fileName, attachmentFileSize = attachment?.fileSize, attachmentMimeType = attachment?.mimeType, replyToId = replyTo?.messageId)

    private fun MessageEntity.toMessage() = Message(id = id, chatId = chatId, senderId = senderId, type = MessageType.valueOf(type), text = text, timestamp = Date(timestamp), status = MessageStatus.valueOf(status), attachment = if(attachmentUrl != null) Attachment(url = attachmentUrl, fileName = attachmentFileName ?: "", fileSize = attachmentFileSize ?: "", mimeType = attachmentMimeType ?: "") else null, replyTo = null, starred = false, reactions = emptyList())

    private fun MessageDto.toMessage(): Message {
        val myId = preferencesManager.getUserIdSync()
        val computedChatId = chatId ?: if (senderId == myId) (to ?: senderId) else senderId
        return Message(id = id, chatId = computedChatId, senderId = senderId, type = when(type) { "image" -> MessageType.IMAGE; "video" -> MessageType.VIDEO; "audio" -> MessageType.AUDIO; "document" -> MessageType.DOCUMENT; else -> MessageType.TEXT }, text = text, timestamp = parseDate(timestamp) ?: Date(), status = when(status) { "read" -> MessageStatus.READ; "delivered" -> MessageStatus.DELIVERED; "sending" -> MessageStatus.SENDING; else -> MessageStatus.SENT }, attachment = attachment?.toAttachment(), replyTo = null, reactions = emptyList(), starred = starred ?: false)
    }

    private fun AttachmentDto.toAttachment() = Attachment(url = if(url.startsWith("/")) "${com.lova.messenger.BuildConfig.SOCKET_URL}$url" else url, fileName = fileName ?: "", fileSize = if(fileSize is Number) "$fileSize B" else fileSize.toString(), mimeType = mimeType ?: "")

    private fun parseDate(dateString: String): Date? = try { dateFormat.parse(dateString) } catch (e: Exception) { null }
}