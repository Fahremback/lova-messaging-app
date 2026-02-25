package com.lova.messenger.ui.auth

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.lova.messenger.data.repository.AuthRepository
import com.lova.messenger.data.repository.AuthResult
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

data class LoginUiState(
    val email: String = "",
    val password: String = "",
    val isLoading: Boolean = false,
    val error: String? = null
)

data class RegisterUiState(
    val name: String = "",
    val email: String = "",
    val password: String = "",
    val confirmPassword: String = "",
    val isLoading: Boolean = false,
    val error: String? = null,
    val success: Boolean = false
)

sealed class AuthEvent {
    object LoginSuccess : AuthEvent()
    object RegisterSuccess : AuthEvent()
    data class ShowError(val message: String) : AuthEvent()
}

@HiltViewModel
class AuthViewModel @Inject constructor(
    private val authRepository: AuthRepository
) : ViewModel() {

    var loginState by mutableStateOf(LoginUiState())
        private set

    var registerState by mutableStateOf(RegisterUiState())
        private set

    private val _events = MutableSharedFlow<AuthEvent>(replay = 1, extraBufferCapacity = 1)
    val events = _events.asSharedFlow()

    // ===== Login =====

    fun onEmailChange(email: String) {
        loginState = loginState.copy(email = email, error = null)
    }

    fun onPasswordChange(password: String) {
        loginState = loginState.copy(password = password, error = null)
    }

    fun login() {
        if (loginState.email.isBlank() || loginState.password.isBlank()) {
            loginState = loginState.copy(error = "Preencha todos os campos")
            return
        }

        if (!android.util.Patterns.EMAIL_ADDRESS.matcher(loginState.email).matches()) {
            loginState = loginState.copy(error = "E-mail inválido")
            return
        }

        viewModelScope.launch {
            loginState = loginState.copy(isLoading = true, error = null)
            
            when (val result = authRepository.login(loginState.email, loginState.password)) {
                is AuthResult.Success -> {
                    loginState = loginState.copy(isLoading = false)
                    android.util.Log.d("AuthViewModel", "Login successful, emitting LoginSuccess event")
                    _events.emit(AuthEvent.LoginSuccess)
                }
                is AuthResult.Error -> {
                    loginState = loginState.copy(
                        isLoading = false,
                        error = result.message
                    )
                }
                is AuthResult.Loading -> {
                    // Already handled
                }
            }
        }
    }

    // ===== Register =====

    fun onRegisterNameChange(name: String) {
        registerState = registerState.copy(name = name, error = null)
    }

    fun onRegisterEmailChange(email: String) {
        registerState = registerState.copy(email = email, error = null)
    }

    fun onRegisterPasswordChange(password: String) {
        registerState = registerState.copy(password = password, error = null)
    }

    fun onRegisterConfirmPasswordChange(confirmPassword: String) {
        registerState = registerState.copy(confirmPassword = confirmPassword, error = null)
    }

    fun register() {
        if (registerState.name.isBlank() || 
            registerState.email.isBlank() || 
            registerState.password.isBlank() ||
            registerState.confirmPassword.isBlank()) {
            registerState = registerState.copy(error = "Preencha todos os campos")
            return
        }

        if (!android.util.Patterns.EMAIL_ADDRESS.matcher(registerState.email).matches()) {
            registerState = registerState.copy(error = "E-mail inválido")
            return
        }

        if (registerState.password.length < 6) {
            registerState = registerState.copy(error = "A senha deve ter no mínimo 6 caracteres")
            return
        }

        if (registerState.password != registerState.confirmPassword) {
            registerState = registerState.copy(error = "As senhas não coincidem")
            return
        }

        viewModelScope.launch {
            registerState = registerState.copy(isLoading = true, error = null)
            
            when (val result = authRepository.register(
                registerState.name,
                registerState.email,
                registerState.password
            )) {
                is AuthResult.Success -> {
                    registerState = registerState.copy(
                        isLoading = false,
                        success = true
                    )
                    _events.emit(AuthEvent.RegisterSuccess)
                }
                is AuthResult.Error -> {
                    registerState = registerState.copy(
                        isLoading = false,
                        error = result.message
                    )
                }
                is AuthResult.Loading -> {
                    // Already handled
                }
            }
        }
    }

    fun resetRegisterState() {
        registerState = RegisterUiState()
    }

    fun resetLoginState() {
        loginState = LoginUiState()
    }
}
