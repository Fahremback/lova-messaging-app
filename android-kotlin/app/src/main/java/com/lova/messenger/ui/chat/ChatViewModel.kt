package com.lova.messenger.ui.chat

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.SavedStateHandle
import com.lova.messenger.data.repository.ChatRepository
import com.lova.messenger.domain.model.Contact
import com.lova.messenger.domain.model.Message
import com.lova.messenger.domain.model.MessageType
import com.lova.messenger.domain.model.Attachment
import com.lova.messenger.domain.model.TypingEvent
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

// ChatListUiState is defined in ChatListViewModel.kt

data class ChatUiState(
    val contact: Contact? = null,
    val messages: List<Message> = emptyList(),
    val isLoading: Boolean = true,
    val error: String? = null,
    val inputText: String = "",
    val isTyping: Boolean = false,
    val isRecording: Boolean = false,
    val replyTo: Message? = null,
    val selectedMessageIds: Set<String> = emptySet(),
    val showDeleteDialog: Boolean = false,
    val showForwardDialog: Boolean = false
)

@HiltViewModel
class ChatViewModel @Inject constructor(
    private val chatRepository: ChatRepository,
    savedStateHandle: SavedStateHandle,
    private val preferencesManager: com.lova.messenger.data.local.PreferencesManager,
    @dagger.hilt.android.qualifiers.ApplicationContext private val context: android.content.Context
) : ViewModel() {

    private val _chatListState = MutableStateFlow(ChatListUiState())
    val chatListState = _chatListState.asStateFlow()

    private val _chatState = MutableStateFlow(ChatUiState())
    val chatState = _chatState.asStateFlow()
    
    private val audioRecorder = com.lova.messenger.util.AudioRecorder(context)


    private var currentChatId: String? = null
    val currentUserId = preferencesManager.getUserIdSync()

    init {
        loadContacts()
        observeSocketEvents()
        observeRepositoryContacts()
    }
    
    // Audio Recording
    fun startRecording() {
        // Assume permission is granted by UI
        audioRecorder.startRecording()
        _chatState.update { it.copy(isRecording = true) }
    }
    
    fun stopRecording() {
        val file = audioRecorder.stopRecording()
        _chatState.update { it.copy(isRecording = false) }
        
        if (file != null && file.exists()) {
             viewModelScope.launch {
                 sendMediaMessage(file, MessageType.AUDIO)
             }
        }
    }

    // ... (Keep existing methods until toggleSelection) ...

    fun toggleSelection(messageId: String) {
        _chatState.update { state ->
            val currentSelection = state.selectedMessageIds
            val newSelection = if (currentSelection.contains(messageId)) {
                currentSelection - messageId
            } else {
                currentSelection + messageId
            }
            state.copy(selectedMessageIds = newSelection)
        }
    }

    fun clearSelection() {
        _chatState.update { it.copy(selectedMessageIds = emptySet(), showDeleteDialog = false, showForwardDialog = false) }
    }

    // Trigger Delete Dialog
    fun deleteSelectedMessages() {
        if (_chatState.value.selectedMessageIds.isNotEmpty()) {
            _chatState.update { it.copy(showDeleteDialog = true) }
        }
    }

    // Actual Delete Action
    fun confirmDelete(forEveryone: Boolean) {
        val selected = _chatState.value.selectedMessageIds
        viewModelScope.launch {
            selected.forEach { id ->
                if (forEveryone) {
                    chatRepository.deleteMessage(id) // API + Local
                } else {
                    // For now, delete locally from Room
                    chatRepository.deleteMessage(id) 
                }
            }
            
            // Selection clears automatically via clearSelection or optimistic update
            _chatState.update { state ->
                state.copy(
                    selectedMessageIds = emptySet(),
                    showDeleteDialog = false
                )
            }
        }
    }
    
    fun dismissDeleteDialog() {
        _chatState.update { it.copy(showDeleteDialog = false) }
    }

    fun starSelectedMessages() {
        val selected = _chatState.value.selectedMessageIds
        viewModelScope.launch {
            selected.forEach { id ->
                chatRepository.starMessage(id)
            }
            clearSelection()
        }
    }

    fun copySelectedMessages(clipboardManager: androidx.compose.ui.platform.ClipboardManager) {
        val selectedIds = _chatState.value.selectedMessageIds
        val messagesToCopy = _chatState.value.messages.filter { selectedIds.contains(it.id) }
        val textToCopy = messagesToCopy.joinToString("\n") { 
            if (it.text.isNotEmpty()) it.text else "[${getMediaLabel(it.type)}]" 
        }
        if (textToCopy.isNotEmpty()) {
            clipboardManager.setText(androidx.compose.ui.text.AnnotatedString(textToCopy))
        }
        clearSelection()
    }
    
    fun pinSelectedMessages() {
        val selected = _chatState.value.selectedMessageIds
        viewModelScope.launch {
            selected.forEach { id ->
                chatRepository.pinMessage(id, true)
            }
            clearSelection()
        }
    }

    fun replyToSelected() {
        val selectedIds = _chatState.value.selectedMessageIds
        if (selectedIds.size == 1) {
            val msg = _chatState.value.messages.find { it.id == selectedIds.first() }
            if (msg != null) setReplyTo(msg)
        }
        clearSelection()
    }
    
    // Forwarding
    fun startForwarding() {
        if (_chatState.value.selectedMessageIds.isNotEmpty()) {
            _chatState.update { it.copy(showForwardDialog = true) }
        }
    }
    
    fun dismissForwardDialog() {
        _chatState.update { it.copy(showForwardDialog = false) }
    }
    
    fun forwardToContact(targetChatId: String) {
        val selectedIds = _chatState.value.selectedMessageIds
        val messagesToForward = _chatState.value.messages.filter { selectedIds.contains(it.id) }
        
        viewModelScope.launch {
            messagesToForward.forEach { msg ->
                // Construct new message content based on original
                if (msg.type == MessageType.TEXT) {
                     // We use existing sendMessage logic but target different chat
                     chatRepository.sendMessage(targetChatId, msg.text)
                } else if (msg.attachment != null) {
                    // Forwarding media means sending same attachment URL?
                    // Ideally we should start a new upload or just reference existing URL.
                    // Given 'attachment' data structure includes URL, we can reuse it.
                    chatRepository.sendAttachmentMessage(targetChatId, msg.type, msg.attachment.url, msg.attachment)
                }
            }
            clearSelection()
        }
    }

    // ... (Rest of existing methods) ...


    // ===== Contact List =====

    fun loadContacts() {
        viewModelScope.launch {
            _chatListState.update { it.copy(isLoading = true, error = null) }
            
            chatRepository.getContacts()
                .onSuccess { _ ->
                    // Success updates repo flow, which we observe
                    _chatListState.update { currentState -> currentState.copy(isLoading = false) }
                }
                .onFailure { error ->
                    _chatListState.update { 
                        it.copy(isLoading = false, error = error.message) 
                    }
                }
        }
    }
    
    private fun observeRepositoryContacts() {
        viewModelScope.launch {
            chatRepository.contacts.collect { contacts ->
                _chatListState.update { currentState ->
                    currentState.copy(
                        contacts = contacts.sortedByDescending { c -> c.lastMessageTime }
                    ) 
                }
                
                // Also update current chat contact info if open
                currentChatId?.let { chatId ->
                     val contact = contacts.find { it.id == chatId }
                     if (contact != null) {
                         _chatState.update { currentState -> currentState.copy(contact = contact) }
                     }
                }
            }
        }
    }

    fun onSearchQueryChange(query: String) {
        _chatListState.update { it.copy(searchQuery = query) }
    }

    fun getFilteredContacts(): List<Contact> {
        val query = _chatListState.value.searchQuery.lowercase()
        if (query.isBlank()) return _chatListState.value.contacts
        
        return _chatListState.value.contacts.filter {
            it.name.lowercase().contains(query) ||
            it.lastMessage?.lowercase()?.contains(query) == true
        }
    }

    private fun loadContactInfo(contactId: String) {
        viewModelScope.launch {
            chatRepository.getContact(contactId)
                .onSuccess { contact ->
                    _chatListState.update { state ->
                        state.copy(
                            contacts = state.contacts.map { 
                                if (it.id == contactId) contact.copy(
                                    lastMessage = it.lastMessage,
                                    lastMessageTime = it.lastMessageTime,
                                    unreadCount = it.unreadCount
                                ) else it
                            }
                        )
                    }
                }
        }
    }

    // ===== Chat =====

    fun loadChat(contactId: String) {
        currentChatId = contactId
        viewModelScope.launch {
            _chatState.update { it.copy(isLoading = true, error = null) }

            // Clear unread count
            chatRepository.clearUnreadCount(contactId)

            // Collect messages from Room
            viewModelScope.launch {
                chatRepository.getMessagesFlow(contactId).collect { messages ->
                    _chatState.update { it.copy(messages = messages, isLoading = false) }
                }
            }

            // Sync with API
            chatRepository.getMessages(contactId)
        }
    }

    private fun markMessagesAsRead(chatId: String, messages: List<Message>) {
        val unreadIds = messages.filter { 
            it.senderId != currentUserId && it.status != com.lova.messenger.domain.model.MessageStatus.READ 
        }.map { it.id }

        if (unreadIds.isNotEmpty()) {
            chatRepository.markAsRead(chatId, unreadIds)
            
            _chatState.update { state ->
                state.copy(messages = state.messages.map { 
                    if (unreadIds.contains(it.id)) it.copy(status = com.lova.messenger.domain.model.MessageStatus.READ) else it 
                })
            }
        }
    }

    fun onInputTextChange(text: String) {
        _chatState.update { it.copy(inputText = text) }
        
        currentChatId?.let { chatId ->
            chatRepository.sendTyping(chatId, text.isNotEmpty())
        }
    }

    fun sendMessage() {
        val text = _chatState.value.inputText.trim()
        if (text.isEmpty()) return
        
        currentChatId?.let { chatId ->
            val localId = System.currentTimeMillis().toString()
            
            // Prepare reply info if exists
            val replyToMessage = _chatState.value.replyTo
            val replyInfo = replyToMessage?.let {
                com.lova.messenger.domain.model.ReplyInfo(
                    messageId = it.id,
                    senderId = it.senderId,
                    senderName = if (it.senderId == currentUserId) "Você" else (_chatListState.value.contacts.find { c -> c.id == it.senderId }?.name ?: "Usuário"),
                    text = if (it.type == MessageType.TEXT) it.text else getMediaLabel(it.type),
                    type = it.type
                )
            }
            
            val optimisticMessage = Message(
                id = localId,
                chatId = chatId,
                senderId = currentUserId,
                type = MessageType.TEXT,
                text = text,
                timestamp = java.util.Date(),
                status = com.lova.messenger.domain.model.MessageStatus.SENDING,
                attachment = null,
                replyTo = replyInfo
            )
            
            _chatState.update { 
                it.copy(
                    inputText = "", 
                    replyTo = null,
                    messages = it.messages + optimisticMessage
                ) 
            }
            
            chatRepository.sendMessage(chatId, text, "text", localId, replyInfo)
            chatRepository.sendTyping(chatId, false)
        }
    }

    fun setReplyTo(message: Message?) {
        _chatState.update { it.copy(replyTo = message) }
    }

    fun clearReply() {
        _chatState.update { it.copy(replyTo = null) }
    }

    fun starMessage(messageId: String) {
        viewModelScope.launch {
            chatRepository.starMessage(messageId)
        }
    }

    fun deleteMessage(messageId: String) {
        viewModelScope.launch {
            chatRepository.deleteMessage(messageId)
                .onSuccess {
                    _chatState.update { state ->
                        state.copy(
                            messages = state.messages.filter { it.id != messageId }
                        )
                    }
                }
        }
    }
    
    fun clearChatHistory() {
        currentChatId?.let { chatId ->
            chatRepository.clearChatHistory(chatId)
            _chatState.update { it.copy(messages = emptyList()) }
        }
    }

    fun clearChat() {
        currentChatId = null
        _chatState.update { ChatUiState() }
    }

    fun handleMediaSelection(uris: List<android.net.Uri>, defaultType: MessageType) {
        viewModelScope.launch {
            uris.forEach { uri ->
                val mimeType = context.contentResolver.getType(uri) ?: ""
                val type = when {
                    mimeType.startsWith("image/") -> MessageType.IMAGE
                    mimeType.startsWith("video/") -> MessageType.VIDEO
                    mimeType.startsWith("audio/") -> MessageType.AUDIO
                    else -> defaultType
                }
                
                val file = uriToFile(uri)
                if (file != null) {
                    sendMediaMessage(file, type)
                } else {
                    _chatState.update { it.copy(error = "Erro ao processar arquivo") }
                }
            }
        }
    }

    private fun uriToFile(uri: android.net.Uri): java.io.File? {
        return try {
            val contentResolver = context.contentResolver
            val mimeType = contentResolver.getType(uri)
            val extension = android.webkit.MimeTypeMap.getSingleton().getExtensionFromMimeType(mimeType) ?: "tmp"
            
            val inputStream = contentResolver.openInputStream(uri) ?: return null
            val tempFile = java.io.File.createTempFile("upload_", ".$extension", context.cacheDir)
            val outputStream = java.io.FileOutputStream(tempFile)
            inputStream.use { input ->
                outputStream.use { output ->
                    input.copyTo(output)
                }
            }
            tempFile
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    private suspend fun sendMediaMessage(file: java.io.File, type: MessageType) {
        val chatId = currentChatId ?: return
        val tempId = System.currentTimeMillis().toString()

        val mimeType = when(type) {
            MessageType.IMAGE -> "image/jpeg"
            MessageType.VIDEO -> "video/mp4"
            MessageType.AUDIO -> "audio/mpeg"
            MessageType.DOCUMENT -> "application/pdf"
            else -> "*/*"
        }

        val optimisticAttachment = Attachment(
            url = file.absolutePath, 
            fileName = file.name,
            fileSize = formatFileSize(file.length()),
            mimeType = mimeType,
            thumbnail = ""
        )

        val optimisticMessage = Message(
            id = tempId,
            chatId = chatId,
            senderId = currentUserId,
            type = type,
            text = "",
            timestamp = java.util.Date(),
            status = com.lova.messenger.domain.model.MessageStatus.SENDING,
            attachment = optimisticAttachment
        )

        _chatState.update { state ->
             state.copy(messages = state.messages + optimisticMessage)
        }

        chatRepository.uploadFile(file, mimeType)
            .onSuccess { serverUrl ->
                val updatedAttachment = optimisticAttachment.copy(url = serverUrl)
                val updatedMessage = optimisticMessage.copy(
                    status = com.lova.messenger.domain.model.MessageStatus.SENT,
                    attachment = updatedAttachment
                )

                _chatState.update { state ->
                    state.copy(messages = state.messages.map { 
                        if (it.id == tempId) updatedMessage else it
                    })
                }

                chatRepository.sendAttachmentMessage(chatId, type, serverUrl, updatedAttachment)
            }
            .onFailure { error ->
                 _chatState.update { state ->
                    state.copy(messages = state.messages.map { 
                        if (it.id == tempId) it.copy(status = com.lova.messenger.domain.model.MessageStatus.FAILED) else it    
                    })
                }
                _chatState.update { it.copy(error = "Falha no envio: ${error.message}") }
            }
    }

    private fun getMediaLabel(type: MessageType): String {
        return when (type) {
            MessageType.IMAGE -> "📷 Foto"
            MessageType.VIDEO -> "🎥 Vídeo"
            MessageType.AUDIO -> "🎵 Áudio"
            MessageType.DOCUMENT -> "📄 Documento"
            else -> "📎 Anexo"
        }
    }

    private fun formatFileSize(size: Long): String {
        if (size <= 0) return "0 B"
        val units = arrayOf("B", "KB", "MB", "GB", "TB")
        val digitGroups = (Math.log10(size.toDouble()) / Math.log10(1024.0)).toInt()
        return java.text.DecimalFormat("#,##0.#").format(size / Math.pow(1024.0, digitGroups.toDouble())) + " " + units[digitGroups]
    }



    private fun observeSocketEvents() {
        viewModelScope.launch {
            chatRepository.observeMessages().collect { message ->
                if (message.chatId == currentChatId) {
                    _chatState.update { state ->
                        val existingIndex = state.messages.indexOfFirst { it.id == message.id }
                        
                        if (existingIndex != -1) {
                            val updatedList = state.messages.toMutableList()
                            updatedList[existingIndex] = message
                            state.copy(messages = updatedList)
                        } else {
                            state.copy(
                                messages = (state.messages + message).sortedBy { it.timestamp }
                            )
                        }
                    }
                    if (message.senderId != currentUserId) {
                       markMessagesAsRead(currentChatId!!, listOf(message))
                       chatRepository.clearUnreadCount(currentChatId!!)
                    }
                }
                // Rely solely on Repository for contact list updates
            }
        }

        viewModelScope.launch {
            chatRepository.observeTyping().collect { event ->
                _chatListState.update { state ->
                    state.copy(
                        typingUsers = state.typingUsers + (event.chatId to event.isTyping)
                    )
                }
                
                if (event.chatId == currentChatId) {
                    _chatState.update { it.copy(isTyping = event.isTyping) }
                }
            }
        }

        viewModelScope.launch {
            chatRepository.observeMessageStatus().collect { (messageId, status) ->
                _chatState.update { state ->
                    state.copy(
                        messages = state.messages.map { msg ->
                            if (msg.id == messageId) msg.copy(status = status) else msg
                        }
                    )
                }
            }
        }
    }
}
