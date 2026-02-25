package com.lova.messenger.ui.chat

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.lova.messenger.data.local.PreferencesManager
import com.lova.messenger.data.repository.ChatRepository
import com.lova.messenger.domain.model.Contact
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class ChatListUiState(
    val contacts: List<Contact> = emptyList(),
    val isLoading: Boolean = false,
    val error: String? = null,
    val typingUsers: Map<String, Boolean> = emptyMap(),
    val searchQuery: String = "",
    val selectedChatIds: Set<String> = emptySet()
)

@HiltViewModel
class ChatListViewModel @Inject constructor(
    private val chatRepository: ChatRepository,
    private val preferencesManager: PreferencesManager
) : ViewModel() {

    private val _state = MutableStateFlow(ChatListUiState())
    val state = _state.asStateFlow()

    init {
        loadContacts()
        observeContacts()
        observeMessages() // Observe incoming messages on the main list too
    }

    private fun observeMessages() {
        viewModelScope.launch {
            chatRepository.observeMessages().collect { message ->
                android.util.Log.d("ChatListViewModel", "Received message: ${message.text} from ${message.senderId}")
                // The message is already processed in ChatRepository.observeMessages()
                // which calls updateContactWithMessage() to update the contacts list
                // The contacts flow will automatically emit the updated list
            }
        }
    }

    fun loadContacts() {
        viewModelScope.launch {
            _state.update { it.copy(isLoading = true, error = null) }
            try {
                // Fetch from API and update cache
                chatRepository.getContacts().onFailure { error ->
                    _state.update { it.copy(error = error.message) }
                }
                // Cache updates are observed via observeContacts
            } catch (e: Exception) {
                _state.update { it.copy(error = e.message) }
            } finally {
                _state.update { it.copy(isLoading = false) }
            }
        }
    }

    private fun observeContacts() {
        viewModelScope.launch {
            chatRepository.contacts.collect { contacts ->
                _state.update { it.copy(contacts = contacts) }
            }
        }
    }

    // Helper for filtered list
    fun getFilteredContacts(): List<Contact> {
        val query = _state.value.searchQuery
        return if (query.isEmpty()) {
            _state.value.contacts
        } else {
            _state.value.contacts.filter { 
                it.name.contains(query, ignoreCase = true) 
            }
        }
    }

    fun onSearchQueryChange(query: String) {
        _state.update { it.copy(searchQuery = query) }
    }
    
    // Selection Mode
    fun toggleSelection(chatId: String) {
        _state.update { currentState ->
            val newSelection = if (currentState.selectedChatIds.contains(chatId)) {
                currentState.selectedChatIds - chatId
            } else {
                currentState.selectedChatIds + chatId
            }
            currentState.copy(selectedChatIds = newSelection)
        }
    }
    
    fun clearSelection() {
        _state.update { it.copy(selectedChatIds = emptySet()) }
    }
    
    fun pinSelectedChats() {
        // TODO: Implement Repo Pin
        clearSelection()
    }
    
    fun muteSelectedChats() {
         // TODO: Implement Repo Mute
         clearSelection()
    }
    
    fun archiveSelectedChats() {
         // TODO: Implement Repo Archive
         clearSelection()
    }

    fun markAllAsRead() {
        viewModelScope.launch {
            val updatedContacts = _state.value.contacts.map { contact ->
                if (contact.unreadCount > 0) {
                    chatRepository.clearUnreadCount(contact.id)
                    contact.copy(unreadCount = 0)
                } else {
                    contact
                }
            }
            _state.update { it.copy(contacts = updatedContacts) }
        }
    }

    fun logout() {
        viewModelScope.launch {
            chatRepository.logout()
        }
    }
}
