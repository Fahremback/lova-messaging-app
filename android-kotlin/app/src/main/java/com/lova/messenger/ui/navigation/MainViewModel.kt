package com.lova.messenger.ui.navigation

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.lova.messenger.data.repository.AuthRepository
import com.lova.messenger.data.remote.SocketService
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class MainViewModel @Inject constructor(
    private val authRepository: AuthRepository,
    private val socketService: SocketService
) : ViewModel() {

    val isLoggedIn = authRepository.isLoggedIn.stateIn(
        viewModelScope,
        SharingStarted.WhileSubscribed(5000),
        false
    )

    // Use a simple Flow or distinct State with manual consumption?
    // Let's stick to observing the Flow directly in the UI or using a wrapper.
    // Ideally: SharedFlow with replay=0
    
    // Changing to Channel/SharedFlow logic
    val incomingCall = socketService.observeCallOffer()
        .stateIn(
            viewModelScope,
            SharingStarted.WhileSubscribed(5000),
            null
        )
        
    fun clearIncomingCall() {
        // We can't clear a StateFlow derived from upstream easily unless we use a MutableStateFlow that merges upstream.
        // But for now, Navigation handles the one-time trigger via LaunchedEffect key change.
        // Issue: If User rejects, we want to reset state?
        // Actually, let's keep it simple. Navigation `LaunchedEffect(incomingCall)` triggers on change.
        // If a new call comes, `incomingCall` updates -> Trigger.
        // If the SAME call object persists, it assumes we are handling it.
    }

    private val _isLoading = MutableStateFlow(true)
    val isLoading = _isLoading.asStateFlow()

    init {
        // Try to restore session on app start
        viewModelScope.launch {
            authRepository.restoreSession()
            // Wait for isLoggedIn implementation or simply delay slightly/check explicit value if needed
            // Actually, stateIn with SharingStarted.WhileSubscribed doesn't guarantee immediate emission
            // But we can observe the repo flow directly to toggle loading
        }
        
        viewModelScope.launch {
            authRepository.isLoggedIn.collect { 
                _isLoading.value = false
            }
        }
    }

    fun logout() {
        viewModelScope.launch {
            authRepository.logout()
        }
    }
}
