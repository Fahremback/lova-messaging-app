package com.lova.messenger.ui.call

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.lova.messenger.data.repository.ChatRepository
import com.lova.messenger.domain.model.Contact
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class IncomingCallState(
    val contact: Contact? = null,
    val isLoading: Boolean = false
)

@HiltViewModel
class IncomingCallViewModel @Inject constructor(
    private val chatRepository: ChatRepository
) : ViewModel() {

    private val _state = MutableStateFlow(IncomingCallState())
    val state = _state.asStateFlow()

    fun loadCallerInfo(callerId: String) {
        viewModelScope.launch {
            _state.update { it.copy(isLoading = true) }
            chatRepository.getContact(callerId)
                .onSuccess { contact ->
                    _state.update { it.copy(contact = contact, isLoading = false) }
                }
                .onFailure {
                    // Start search if not found in cache/api? 
                    // Or just try searchUsers? 
                    // For now, failure means we keep ID.
                    _state.update { it.copy(isLoading = false) }
                }
        }
    }
}
