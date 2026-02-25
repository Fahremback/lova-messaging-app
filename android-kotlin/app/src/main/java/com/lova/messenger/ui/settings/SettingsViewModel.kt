package com.lova.messenger.ui.settings

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.lova.messenger.data.local.PreferencesManager
import com.lova.messenger.data.remote.SocketService
import com.lova.messenger.data.repository.AuthRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

data class SettingsUiState(
    val userName: String = "",
    val userEmail: String = "",
    val userAvatar: String = "",
    val userAbout: String = "Disponível",
    val theme: String = "system",
    val language: String = "pt",
    val notificationsEnabled: Boolean = true,
    val soundEnabled: Boolean = true
)

@HiltViewModel
class SettingsViewModel @Inject constructor(
    private val preferencesManager: PreferencesManager,
    private val authRepository: AuthRepository,
    private val socketService: SocketService
) : ViewModel() {

    private val _state = MutableStateFlow(SettingsUiState())
    val state = _state.asStateFlow()

    init {
        loadSettings()
    }

    private fun loadSettings() {
        viewModelScope.launch {
            combine(
                preferencesManager.userName,
                preferencesManager.userEmail,
                preferencesManager.userAvatar,
                preferencesManager.userAbout,
                preferencesManager.theme,
                preferencesManager.language,
                preferencesManager.notificationsEnabled,
                preferencesManager.soundEnabled
            ) { values ->
                SettingsUiState(
                    userName = values[0] as String,
                    userEmail = values[1] as String,
                    userAvatar = values[2] as String,
                    userAbout = values[3] as String,
                    theme = values[4] as String,
                    language = values[5] as String,
                    notificationsEnabled = values[6] as Boolean,
                    soundEnabled = values[7] as Boolean
                )
            }.collect { settings ->
                _state.value = settings
            }
        }
    }

    fun setTheme(theme: String) {
        viewModelScope.launch {
            preferencesManager.saveTheme(theme)
        }
    }

    fun setLanguage(language: String) {
        viewModelScope.launch {
            preferencesManager.saveLanguage(language)
            socketService.updateLanguage(language)
        }
    }

    fun setNotificationsEnabled(enabled: Boolean) {
        viewModelScope.launch {
            preferencesManager.saveNotificationsEnabled(enabled)
        }
    }

    fun setSoundEnabled(enabled: Boolean) {
        viewModelScope.launch {
            preferencesManager.saveSoundEnabled(enabled)
        }
    }

    fun logout() {
        viewModelScope.launch {
            authRepository.logout()
        }
    }
}
