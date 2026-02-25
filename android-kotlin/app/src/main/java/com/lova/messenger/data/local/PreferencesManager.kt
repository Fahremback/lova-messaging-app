package com.lova.messenger.data.local

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.runBlocking
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class PreferencesManager @Inject constructor(
    private val dataStore: DataStore<Preferences>
) {
    companion object {
        private val KEY_TOKEN = stringPreferencesKey("auth_token")
        private val KEY_USER_ID = stringPreferencesKey("user_id")
        private val KEY_USER_NAME = stringPreferencesKey("user_name")
        private val KEY_USER_EMAIL = stringPreferencesKey("user_email")
        private val KEY_USER_AVATAR = stringPreferencesKey("user_avatar")
        private val KEY_USER_ABOUT = stringPreferencesKey("user_about")
        private val KEY_LANGUAGE = stringPreferencesKey("language")
        private val KEY_THEME = stringPreferencesKey("theme")
        private val KEY_NOTIFICATIONS_ENABLED = booleanPreferencesKey("notifications_enabled")
        private val KEY_SOUND_ENABLED = booleanPreferencesKey("sound_enabled")
    }

    // Token
    val token: Flow<String> = dataStore.data.map { it[KEY_TOKEN] ?: "" }
    
    fun getTokenSync(): String = runBlocking {
        dataStore.data.first()[KEY_TOKEN] ?: ""
    }

    suspend fun saveToken(token: String) {
        dataStore.edit { it[KEY_TOKEN] = token }
    }

    suspend fun clearToken() {
        dataStore.edit { it.remove(KEY_TOKEN) }
    }

    // User Info
    val userId: Flow<String> = dataStore.data.map { it[KEY_USER_ID] ?: "" }
    
    fun getUserIdSync(): String = runBlocking {
        dataStore.data.first()[KEY_USER_ID] ?: ""
    }

    val userName: Flow<String> = dataStore.data.map { it[KEY_USER_NAME] ?: "" }
    val userEmail: Flow<String> = dataStore.data.map { it[KEY_USER_EMAIL] ?: "" }
    val userAvatar: Flow<String> = dataStore.data.map { it[KEY_USER_AVATAR] ?: "" }
    val userAbout: Flow<String> = dataStore.data.map { it[KEY_USER_ABOUT] ?: "Disponível" }

    suspend fun saveUserInfo(
        id: String,
        name: String,
        email: String,
        avatar: String = "",
        about: String = "Disponível"
    ) {
        dataStore.edit { prefs ->
            prefs[KEY_USER_ID] = id
            prefs[KEY_USER_NAME] = name
            prefs[KEY_USER_EMAIL] = email
            prefs[KEY_USER_AVATAR] = avatar
            prefs[KEY_USER_ABOUT] = about
        }
    }

    suspend fun updateUserName(name: String) {
        dataStore.edit { it[KEY_USER_NAME] = name }
    }

    suspend fun updateUserAvatar(avatar: String) {
        dataStore.edit { it[KEY_USER_AVATAR] = avatar }
    }

    suspend fun updateUserAbout(about: String) {
        dataStore.edit { it[KEY_USER_ABOUT] = about }
    }

    // Language
    val language: Flow<String> = dataStore.data.map { it[KEY_LANGUAGE] ?: "pt" }

    suspend fun saveLanguage(language: String) {
        dataStore.edit { it[KEY_LANGUAGE] = language }
    }

    // Theme
    val theme: Flow<String> = dataStore.data.map { it[KEY_THEME] ?: "system" }

    suspend fun saveTheme(theme: String) {
        dataStore.edit { it[KEY_THEME] = theme }
    }

    // Notifications
    val notificationsEnabled: Flow<Boolean> = dataStore.data.map { it[KEY_NOTIFICATIONS_ENABLED] ?: true }

    suspend fun saveNotificationsEnabled(enabled: Boolean) {
        dataStore.edit { it[KEY_NOTIFICATIONS_ENABLED] = enabled }
    }

    // Sound
    val soundEnabled: Flow<Boolean> = dataStore.data.map { it[KEY_SOUND_ENABLED] ?: true }

    suspend fun saveSoundEnabled(enabled: Boolean) {
        dataStore.edit { it[KEY_SOUND_ENABLED] = enabled }
    }

    // Check if logged in
    val isLoggedIn: Flow<Boolean> = dataStore.data.map { 
        !it[KEY_TOKEN].isNullOrEmpty() && !it[KEY_USER_ID].isNullOrEmpty()
    }

    // Clear all data (logout)
    suspend fun clearAll() {
        dataStore.edit { it.clear() }
    }
}
