package com.lova.messenger.ui.settings

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import coil.compose.AsyncImage
import com.lova.messenger.R
import com.lova.messenger.data.local.PreferencesManager
import com.lova.messenger.data.remote.ApiService
import com.lova.messenger.data.remote.dto.UpdateProfileRequest
import com.lova.messenger.ui.theme.Primary
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.firstOrNull
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody
import java.io.File
import java.io.FileOutputStream
import javax.inject.Inject

data class ProfileUiState(
    val avatar: String = "",
    val name: String = "",
    val about: String = "",
    val isLoading: Boolean = false,
    val error: String? = null,
    val isEditingName: Boolean = false,
    val isEditingAbout: Boolean = false
)

@HiltViewModel
class ProfileViewModel @Inject constructor(
    private val apiService: ApiService,
    private val preferencesManager: PreferencesManager
) : ViewModel() {

    private val _state = MutableStateFlow(ProfileUiState())
    val state = _state.asStateFlow()

    init {
        loadProfile()
    }

    private fun loadProfile() {
        viewModelScope.launch {
            val name = preferencesManager.userName.firstOrNull() ?: ""
            val avatar = preferencesManager.userAvatar.firstOrNull() ?: ""
            val about = preferencesManager.userAbout.firstOrNull() ?: ""
            
            _state.update { it.copy(name = name, avatar = avatar, about = about) }
            
            // Also fetch from API to ensure fresh
             try {
                 val response = apiService.getCurrentUser()
                 if (response.isSuccessful && response.body() != null) {
                     val user = response.body()!!.user
                     _state.update { 
                         it.copy(
                             name = user.name, 
                             avatar = user.avatar ?: "", 
                             about = user.about ?: ""
                         ) 
                     }
                     // Save locally
                     preferencesManager.saveUserInfo(user.id, user.name, user.email, user.avatar ?: "", user.about ?: "")
                 }
             } catch (e: Exception) {
                 // Ignore
             }
        }
    }

    fun onNameChange(newName: String) {
        _state.update { it.copy(name = newName) }
    }

    fun onAboutChange(newAbout: String) {
        _state.update { it.copy(about = newAbout) }
    }
    
    fun toggleEditName() {
         if (_state.value.isEditingName) {
             // Saving
             saveProfile()
         }
         _state.update { it.copy(isEditingName = !it.isEditingName) }
    }

    fun toggleEditAbout() {
        if (_state.value.isEditingAbout) {
            saveProfile()
        }
        _state.update { it.copy(isEditingAbout = !it.isEditingAbout) }
    }

    private fun saveProfile() {
        viewModelScope.launch {
            _state.update { it.copy(isLoading = true) }
            try {
                val request = UpdateProfileRequest(
                    name = _state.value.name,
                    about = _state.value.about
                )
                val response = apiService.updateProfile(request)
                if (response.isSuccessful) {
                     // Update Local
                     val currentId = preferencesManager.getUserIdSync()
                     val email = preferencesManager.userEmail.firstOrNull() ?: ""
                     
                     preferencesManager.saveUserInfo(
                        id = currentId, 
                        name = _state.value.name, 
                        email = email, 
                        avatar = _state.value.avatar, 
                        about = _state.value.about
                     )
                } else {
                    _state.update { it.copy(error = "Falha ao atualizar perfil") }
                }
            } catch (e: Exception) {
                _state.update { it.copy(error = e.message) }
            } finally {
                _state.update { it.copy(isLoading = false) }
            }
        }
    }

    fun updateAvatar(file: File) {
        viewModelScope.launch {
            _state.update { it.copy(isLoading = true) }
            try {
                val requestFile = file.asRequestBody("image/*".toMediaTypeOrNull())
                val body = MultipartBody.Part.createFormData("avatar", file.name, requestFile)
                val response = apiService.uploadAvatar(body)
                
                if (response.isSuccessful && response.body() != null) {
                    val url = response.body()!!["avatar"] ?: ""
                    // Handle relative URL
                    val fullUrl = if (url.startsWith("/")) "${com.lova.messenger.BuildConfig.SOCKET_URL}$url" else url
                    
                    _state.update { it.copy(avatar = fullUrl) }
                    
                    // Update Local
                    val currentId = preferencesManager.getUserIdSync()
                    val name = _state.value.name
                    val email = preferencesManager.userEmail.firstOrNull() ?: ""
                   
                    preferencesManager.saveUserInfo(
                        id = currentId, 
                        name = name, 
                        email = email, 
                        avatar = fullUrl, 
                        about = _state.value.about
                    )
                    
                } else {
                    _state.update { it.copy(error = "Falha no upload") }
                }
            } catch (e: Exception) {
                _state.update { it.copy(error = e.message) }
            } finally {
                _state.update { it.copy(isLoading = false) }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(
    onBackClick: () -> Unit,
    viewModel: ProfileViewModel = hiltViewModel()
) {
    val state by viewModel.state.collectAsState()
    val context = LocalContext.current
    
    val pickMedia = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) {
            val contentResolver = context.contentResolver
             try {
                val inputStream = contentResolver.openInputStream(uri)
                val tempFile = File.createTempFile("avatar", ".jpg", context.cacheDir)
                val outputStream = FileOutputStream(tempFile)
                inputStream?.copyTo(outputStream)
                inputStream?.close()
                outputStream.close()
                viewModel.updateAvatar(tempFile)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Perfil") },
                navigationIcon = {
                    IconButton(onClick = onBackClick) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Voltar")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Primary,
                    titleContentColor = Color.White,
                    navigationIconContentColor = Color.White
                )
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                contentAlignment = Alignment.BottomEnd,
                modifier = Modifier.clickable { 
                    pickMedia.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                }
            ) {
                AsyncImage(
                    model = state.avatar.ifEmpty { null },
                    contentDescription = null,
                    modifier = Modifier
                        .size(160.dp)
                        .clip(CircleShape)
                        .background(Color.LightGray),
                    contentScale = ContentScale.Crop
                )
                
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .background(Primary)
                        .padding(12.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        Icons.Default.CameraAlt,
                        contentDescription = "Alterar foto",
                        tint = Color.White
                    )
                }
            }

            Spacer(modifier = Modifier.height(32.dp))

            ProfileField(
                label = "Nome",
                value = state.name,
                isEditing = state.isEditingName,
                onEditClick = viewModel::toggleEditName,
                onValueChange = viewModel::onNameChange
            )

            Spacer(modifier = Modifier.height(24.dp))

            ProfileField(
                label = "Recado",
                value = state.about,
                isEditing = state.isEditingAbout,
                onEditClick = viewModel::toggleEditAbout,
                onValueChange = viewModel::onAboutChange
            )
            
            if (state.isLoading) {
                Spacer(modifier = Modifier.height(16.dp))
                CircularProgressIndicator()
            }
            
            if (state.error != null) {
                Spacer(modifier = Modifier.height(16.dp))
                Text(state.error!!, color = MaterialTheme.colorScheme.error)
            }
        }
    }
}

@Composable
fun ProfileField(
    label: String,
    value: String,
    isEditing: Boolean,
    onEditClick: () -> Unit,
    onValueChange: (String) -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (isEditing) {
                OutlinedTextField(
                    value = value,
                    onValueChange = onValueChange,
                    modifier = Modifier.weight(1f)
                )
            } else {
                Text(
                    text = value.ifEmpty { "Não definido" },
                    style = MaterialTheme.typography.bodyLarge,
                    modifier = Modifier.weight(1f).padding(vertical = 12.dp)
                )
            }
            
            IconButton(onClick = onEditClick) {
                Icon(
                    if (isEditing) Icons.Default.Check else Icons.Default.Edit,
                    contentDescription = if (isEditing) "Salvar" else "Editar",
                    tint = Primary
                )
            }
        }
    }
}
