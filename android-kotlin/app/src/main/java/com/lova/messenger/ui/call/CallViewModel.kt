package com.lova.messenger.ui.call

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.lova.messenger.data.repository.CallRepository
import com.lova.messenger.data.repository.ChatRepository
import com.lova.messenger.domain.model.Contact
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

data class CallUiState(
    val contact: Contact? = null,
    val callType: String = "voice",
    val isIncoming: Boolean = false,
    val isConnected: Boolean = false,
    val isRinging: Boolean = true,
    val duration: Int = 0,
    val isMicOn: Boolean = true,
    val isCameraOn: Boolean = false,
    val isScreenSharing: Boolean = false,
    val error: String? = null
)

@HiltViewModel
class CallViewModel @Inject constructor(
    private val callRepository: CallRepository,
    private val chatRepository: ChatRepository
) : ViewModel() {

    private val _callState = MutableStateFlow(CallUiState())
    val callState = _callState.asStateFlow()

    private var currentContactId: String? = null

    fun initCall(contactId: String, callType: String, isIncoming: Boolean) {
        currentContactId = contactId
        _callState.update { 
            it.copy(
                callType = callType,
                isIncoming = isIncoming,
                isCameraOn = callType == "video"
            )
        }

        viewModelScope.launch {
            // Load contact info
            chatRepository.getContact(contactId)
                .onSuccess { contact ->
                    _callState.update { it.copy(contact = contact) }
                }
                .onFailure { error ->
                    _callState.update { it.copy(error = error.message) }
                }

            // Start WebRTC call
            if (isIncoming) {
                // Answer the incoming call
                callRepository.answerCall(contactId)
            } else {
                // Initiate outgoing call
                callRepository.startCall(contactId, callType)
            }
        }

        // Observe call events
        observeCallEvents()
    }

    private fun observeCallEvents() {
        viewModelScope.launch {
            callRepository.observeCallState().collect { event ->
                when (event) {
                    is CallEvent.Connected -> {
                        _callState.update { 
                            it.copy(isConnected = true, isRinging = false) 
                        }
                    }
                    is CallEvent.Ended -> {
                        _callState.update { 
                            it.copy(isConnected = false) 
                        }
                    }
                    is CallEvent.Error -> {
                        _callState.update { it.copy(error = event.message) }
                    }
                }
            }
        }
    }

    fun incrementDuration() {
        _callState.update { it.copy(duration = it.duration + 1) }
    }

    fun toggleMic(isOn: Boolean) {
        _callState.update { it.copy(isMicOn = isOn) }
        callRepository.setMicEnabled(isOn)
    }

    fun toggleCamera(isOn: Boolean) {
        _callState.update { it.copy(isCameraOn = isOn) }
        callRepository.setCameraEnabled(isOn)
    }

    fun toggleScreenShare(isSharing: Boolean) {
        _callState.update { it.copy(isScreenSharing = isSharing) }
        if (isSharing) {
            callRepository.startScreenShare()
        } else {
            callRepository.stopScreenShare()
        }
    }

    fun endCall() {
        currentContactId?.let { contactId ->
            callRepository.endCall(contactId)
        }
        _callState.update { CallUiState() }
    }
}

sealed class CallEvent {
    object Connected : CallEvent()
    object Ended : CallEvent()
    data class Error(val message: String) : CallEvent()
}
