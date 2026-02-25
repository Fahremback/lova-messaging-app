package com.lova.messenger.data.repository

import com.lova.messenger.data.local.PreferencesManager
import com.lova.messenger.data.remote.ApiService
import com.lova.messenger.data.remote.SocketService
import com.lova.messenger.data.remote.dto.LoginRequest
import com.lova.messenger.data.remote.dto.RegisterRequest
import com.lova.messenger.domain.model.User
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import javax.inject.Inject
import javax.inject.Singleton

sealed class AuthResult<out T> {
    data class Success<T>(val data: T) : AuthResult<T>()
    data class Error(val message: String) : AuthResult<Nothing>()
    object Loading : AuthResult<Nothing>()
}

@Singleton
class AuthRepository @Inject constructor(
    private val apiService: ApiService,
    private val socketService: SocketService,
    private val preferencesManager: PreferencesManager
) {
    val isLoggedIn: Flow<Boolean> = preferencesManager.isLoggedIn
    val currentUserId: Flow<String> = preferencesManager.userId
    val currentUserName: Flow<String> = preferencesManager.userName

    suspend fun login(email: String, password: String): AuthResult<User> {
        return try {
            val response = apiService.login(LoginRequest(emailOrCpf = email, password = password))
            
            if (response.isSuccessful) {
                val loginResponse = response.body()
                if (loginResponse != null) {
                    android.util.Log.d("AuthRepository", "Login successful, token received")
                    
                    // Save token
                    preferencesManager.saveToken(loginResponse.token)
                    
                    // Save user info
                    preferencesManager.saveUserInfo(
                        id = loginResponse.user.id,
                        name = loginResponse.user.name,
                        email = loginResponse.user.email,
                        avatar = loginResponse.user.avatar ?: "",
                        about = loginResponse.user.about ?: "Disponível"
                    )
                    
                    // Connect to socket
                    socketService.connect(loginResponse.token)
                    
                    val user = User(
                        id = loginResponse.user.id,
                        name = loginResponse.user.name,
                        email = loginResponse.user.email,
                        avatar = loginResponse.user.avatar ?: "",
                        about = loginResponse.user.about ?: "Disponível",
                        language = loginResponse.user.language ?: "pt",
                        token = loginResponse.token
                    )
                    
                    AuthResult.Success(user)
                } else {
                    AuthResult.Error("Resposta vazia do servidor")
                }
            } else {
                val errorMessage = response.errorBody()?.string() ?: "Erro ao fazer login"
                AuthResult.Error(errorMessage)
            }
        } catch (e: Exception) {
            android.util.Log.e("AuthRepository", "Login error", e)
            AuthResult.Error(e.message ?: "Erro de conexão")
        }
    }

    suspend fun register(name: String, email: String, password: String): AuthResult<Unit> {
        return try {
            val response = apiService.register(RegisterRequest(name, email, password))
            
            if (response.isSuccessful && response.body()?.success == true) {
                AuthResult.Success(Unit)
            } else {
                val errorMessage = response.body()?.message 
                    ?: response.errorBody()?.string() 
                    ?: "Erro ao criar conta"
                AuthResult.Error(errorMessage)
            }
        } catch (e: Exception) {
            AuthResult.Error(e.message ?: "Erro de conexão")
        }
    }

    suspend fun logout() {
        try {
            apiService.logout()
        } catch (_: Exception) {
            // Ignore API errors on logout
        }
        
        socketService.disconnect()
        preferencesManager.clearAll()
    }

    suspend fun restoreSession(): Boolean {
        val token = preferencesManager.token.first()
        val userId = preferencesManager.userId.first()
        
        if (token.isNotEmpty() && userId.isNotEmpty()) {
            // Reconnect socket with stored token
            socketService.connect(token)
            return true
        }
        return false
    }

    suspend fun getCurrentUser(): User? {
        val isLoggedIn = preferencesManager.isLoggedIn.first()
        if (!isLoggedIn) return null
        
        return User(
            id = preferencesManager.userId.first(),
            name = preferencesManager.userName.first(),
            email = preferencesManager.userEmail.first(),
            avatar = preferencesManager.userAvatar.first(),
            about = preferencesManager.userAbout.first(),
            language = preferencesManager.language.first(),
            token = preferencesManager.token.first()
        )
    }
}
