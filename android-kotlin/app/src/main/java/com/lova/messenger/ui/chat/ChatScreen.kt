package com.lova.messenger.ui.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import coil.compose.AsyncImage
import com.lova.messenger.R
import com.lova.messenger.ui.chat.components.MessageBubble
import com.lova.messenger.ui.chat.components.MediaViewer
import com.lova.messenger.ui.theme.LovaColors
import com.lova.messenger.ui.theme.Primary
import kotlinx.coroutines.launch
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.result.PickVisualMediaRequest
import com.lova.messenger.domain.model.MessageType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.foundation.gestures.detectTapGestures
import android.Manifest
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.animation.core.animateFloatAsState

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatScreen(
    contactId: String,
    onBackClick: () -> Unit,
    onCallClick: (String) -> Unit,
    viewModel: ChatViewModel = hiltViewModel()
) {
    val state by viewModel.chatState.collectAsState()
    val listState = rememberLazyListState()
    val coroutineScope = rememberCoroutineScope()
    var showAttachMenu by remember { mutableStateOf(false) }
    var showMenu by remember { mutableStateOf(false) }
    var selectedMedia by remember { mutableStateOf<Pair<String, MessageType>?>(null) }
    
    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (isGranted) {
             // Permission granted, user can try holding again
        }
    }

    // Load chat on mount
    LaunchedEffect(contactId) {
        viewModel.loadChat(contactId)
    }

    // Scroll to bottom on new message
    LaunchedEffect(state.messages.size) {
        if (state.messages.isNotEmpty()) {
            coroutineScope.launch {
                listState.animateScrollToItem(state.messages.size - 1)
            }
        }
    }

    // Cleanup on exit
    DisposableEffect(Unit) {
        onDispose { viewModel.clearChat() }
    }

    Scaffold(
        modifier = Modifier.imePadding(), // Push entire Scaffold (including bottomBar) up
        topBar = {
            if (state.selectedMessageIds.isNotEmpty()) {
                // Contextual Selection Bar
                TopAppBar(
                    title = {
                        Text(
                            text = state.selectedMessageIds.size.toString(),
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp
                        )
                    },
                    navigationIcon = {
                        IconButton(onClick = { viewModel.clearSelection() }) {
                            Icon(
                                Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Fechar seleção",
                                tint = Color.White
                            )
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = Color(0xFF008069), // App Primary/Darker Green
                        actionIconContentColor = Color.White
                    ),
                    actions = {
                        val clipboardManager = androidx.compose.ui.platform.LocalClipboardManager.current
                        
                        // Reply (Only if 1 item)
                        if (state.selectedMessageIds.size == 1) {
                            IconButton(onClick = { viewModel.replyToSelected() }) {
                                Icon(Icons.Default.Reply, contentDescription = "Responder")
                            }
                        }
                        
                        // Star
                        IconButton(onClick = { viewModel.starSelectedMessages() }) {
                            Icon(Icons.Default.Star, contentDescription = "Favoritar")
                        }
                        
                        // Delete
                        IconButton(onClick = { viewModel.deleteSelectedMessages() }) {
                            Icon(Icons.Default.Delete, contentDescription = "Apagar")
                        }
                        
                        // Copy
                        IconButton(onClick = { viewModel.copySelectedMessages(clipboardManager) }) {
                            Icon(Icons.Default.ContentCopy, contentDescription = "Copiar")
                        }
                        
                        // Forward
                        IconButton(onClick = { viewModel.startForwarding() }) {
                            Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = "Encaminhar")
                        }
                        
                        // Pin (Replacing 3-dots)
                        IconButton(onClick = { viewModel.pinSelectedMessages() }) {
                            Icon(Icons.Default.PushPin, contentDescription = "Fixar")
                        }
                    }
                )
            } else {
                // Standard Profile App Bar
                TopAppBar(
                    title = {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            AsyncImage(
                                model = state.contact?.avatar?.ifEmpty { null },
                                contentDescription = state.contact?.name,
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(CircleShape)
                                    .background(MaterialTheme.colorScheme.surfaceVariant)
                                    .clickable { 
                                        state.contact?.avatar?.let { url ->
                                            if (url.isNotEmpty()) selectedMedia = url to MessageType.IMAGE
                                        }
                                    },
                                contentScale = ContentScale.Crop
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                Text(
                                    text = state.contact?.name ?: "",
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = when {
                                        state.isTyping -> stringResource(R.string.typing)
                                        state.contact?.status == "online" -> stringResource(R.string.online)
                                        else -> state.contact?.status ?: ""
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = if (state.isTyping || state.contact?.status == "online")
                                        LovaColors.online
                                    else
                                        Color.White.copy(alpha = 0.7f)
                                )
                            }
                        }
                    },
                    navigationIcon = {
                        IconButton(onClick = onBackClick) {
                            Icon(
                                Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Voltar"
                            )
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = Primary,
                        titleContentColor = Color.White,
                        navigationIconContentColor = Color.White,
                        actionIconContentColor = Color.White
                    ),
                    windowInsets = WindowInsets.statusBars, 
                    actions = {
                        IconButton(onClick = { onCallClick("video") }) {
                            Icon(Icons.Default.Videocam, contentDescription = "Vídeo chamada")
                        }
                        IconButton(onClick = { onCallClick("voice") }) {
                            Icon(Icons.Default.Call, contentDescription = "Chamada de voz")
                        }
                        Box {
                            IconButton(onClick = { showMenu = true }) {
                                Icon(Icons.Default.MoreVert, contentDescription = "Mais")
                            }
                            DropdownMenu(
                                expanded = showMenu,
                                onDismissRequest = { showMenu = false }
                            ) {
                                DropdownMenuItem(
                                    text = { Text(stringResource(R.string.contact_info)) },
                                    onClick = { showMenu = false }
                                )
                                DropdownMenuItem(
                                    text = { Text(stringResource(R.string.select_messages)) },
                                    onClick = { showMenu = false }
                                )
                                DropdownMenuItem(
                                    text = { Text(stringResource(R.string.search_in_chat)) },
                                    onClick = { showMenu = false }
                                )
                                DropdownMenuItem(
                                    text = { Text(stringResource(R.string.disappearing_messages)) },
                                    onClick = { showMenu = false }
                                )
                                DropdownMenuItem(
                                    text = { Text(stringResource(R.string.clear_chat)) },
                                    onClick = { showMenu = false; viewModel.clearChatHistory() }
                                )
                                DropdownMenuItem(
                                    text = { Text(stringResource(R.string.block)) },
                                    onClick = { showMenu = false }
                                )
                                DropdownMenuItem(
                                    text = { Text(stringResource(R.string.report)) },
                                    onClick = { showMenu = false }
                                )
                            }
                        }
                    }
                )
            }
        },
        bottomBar = {
            ChatInputBar(
                text = state.inputText,
                isRecording = state.isRecording,
                onTextChange = viewModel::onInputTextChange,
                onSendClick = viewModel::sendMessage,
                onAttachClick = { showAttachMenu = true },
                onStartRecording = {
                    permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                    viewModel.startRecording() 
                },
                onStopRecording = viewModel::stopRecording,
                replyTo = state.replyTo,
                onClearReply = viewModel::clearReply
            )
        }
    ) { paddingValues ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .consumeWindowInsets(paddingValues)
                // .imePadding() REMOVED: Handled by Scaffold
                .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.3f))
        ) {
            when {
                state.isLoading -> {
                    CircularProgressIndicator(
                        modifier = Modifier.align(Alignment.Center),
                        color = Primary
                    )
                }
                state.error != null -> {
                    Text(
                        text = state.error ?: "",
                        color = MaterialTheme.colorScheme.error,
                        modifier = Modifier.align(Alignment.Center)
                    )
                }
                state.messages.isEmpty() -> {
                    Column(
                        modifier = Modifier.align(Alignment.Center),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(
                            Icons.Default.Lock,
                            contentDescription = null,
                            modifier = Modifier.size(48.dp),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.5f)
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = stringResource(R.string.encrypted),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f)
                        )
                    }
                }
                else -> {
                    LazyColumn(
                        state = listState,
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(horizontal = 8.dp),
                        contentPadding = PaddingValues(vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        items(state.messages, key = { it.id }) { message ->
                                MessageBubble(
                                message = message,
                                isMe = message.senderId == viewModel.currentUserId || message.senderId == "me",
                                isSelected = state.selectedMessageIds.contains(message.id),
                                selectionMode = state.selectedMessageIds.isNotEmpty(),
                                onLongClick = { viewModel.toggleSelection(message.id) },
                                onClick = { 
                                    if (state.selectedMessageIds.isNotEmpty()) {
                                        viewModel.toggleSelection(message.id)
                                    } else {
                                        // Handle normal clicks? 
                                        // For now, MessageBubble internal media handler handles media.
                                        // If we want media to NOT open during selection, we pass selectionMode logic down.
                                    }
                                },
                                onMediaClick = { url, type ->
                                    // Only open media if NOT in selection mode
                                    if (state.selectedMessageIds.isEmpty()) {
                                        selectedMedia = url to type
                                    } else {
                                        viewModel.toggleSelection(message.id)
                                    }
                                }
                            )
                        }
                    }
                }
            }
            
            // Media Viewer Overlay
            selectedMedia?.let { (url, type) ->
                MediaViewer(
                    url = url,
                    type = type,
                    onDismiss = { selectedMedia = null }
                )
            }
            
            // Delete Dialog
            if (state.showDeleteDialog) {
                AlertDialog(
                    onDismissRequest = { viewModel.dismissDeleteDialog() },
                    title = { Text("Apagar mensagem?") },
                    text = { Text("Você deseja apagar a(s) mensagem(ns) selecionada(s)?") },
                    confirmButton = {
                        TextButton(onClick = { viewModel.confirmDelete(forEveryone = true) }) {
                            Text("Apagar para todos")
                        }
                    },
                    dismissButton = {
                        TextButton(onClick = { viewModel.confirmDelete(forEveryone = false) }) {
                            Text("Apagar para mim")
                        }
                        TextButton(onClick = { viewModel.dismissDeleteDialog() }) {
                            Text("Cancelar")
                        }
                    }
                )
            }
            
            // Forward Dialog
            if (state.showForwardDialog) {
                val chatListState by viewModel.chatListState.collectAsState()
                
                AlertDialog(
                    onDismissRequest = { viewModel.dismissForwardDialog() },
                    title = { Text("Encaminhar para...") },
                    text = {
                        LazyColumn(modifier = Modifier.height(300.dp)) {
                            items(chatListState.contacts) { contact ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { viewModel.forwardToContact(contact.id); viewModel.dismissForwardDialog() }
                                        .padding(8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    AsyncImage(
                                        model = contact.avatar.ifEmpty { null },
                                        contentDescription = null,
                                        modifier = Modifier.size(40.dp).clip(CircleShape).background(Color.Gray)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(contact.name)
                                }
                            }
                        }
                    },
                    confirmButton = {
                        TextButton(onClick = { viewModel.dismissForwardDialog() }) {
                            Text("Cancelar")
                        }
                    }
                )
            }
        }
    }
    
    val context = androidx.compose.ui.platform.LocalContext.current
    var cameraUri by remember { mutableStateOf<android.net.Uri?>(null) }

    val takePictureLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.TakePicture()
    ) { success ->
        if (success && cameraUri != null) {
            viewModel.handleMediaSelection(listOf(cameraUri!!), MessageType.IMAGE)
        }
    }

    // Media Pickers
    val pickMedia = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) {
            viewModel.handleMediaSelection(listOf(uri), MessageType.IMAGE)
        }
    }
    
    val pickDocument = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            viewModel.handleMediaSelection(listOf(uri), MessageType.DOCUMENT)
        }
    }

    // Attachment Menu
    if (showAttachMenu) {
        AttachmentMenu(
            onDismiss = { showAttachMenu = false },
            onCameraClick = { 
                showAttachMenu = false
                val file = java.io.File(context.cacheDir, "camera_${System.currentTimeMillis()}.jpg")
                cameraUri = androidx.core.content.FileProvider.getUriForFile(
                    context,
                    "com.lova.messenger.fileprovider",
                    file
                )
                takePictureLauncher.launch(cameraUri!!)
            },
            onGalleryClick = { 
                showAttachMenu = false
                pickMedia.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo))
            },
            onDocumentClick = { 
                showAttachMenu = false
                pickDocument.launch("*/*")
            },
            onAudioClick = { 
                showAttachMenu = false
                pickDocument.launch("audio/*")
            }
        )
    }
}

@Composable
private fun ChatInputBar(
    text: String,
    isRecording: Boolean,
    onTextChange: (String) -> Unit,
    onSendClick: () -> Unit,
    onAttachClick: () -> Unit,
    onStartRecording: () -> Unit,
    onStopRecording: () -> Unit,
    replyTo: com.lova.messenger.domain.model.Message?,
    onClearReply: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surface)
            .windowInsetsPadding(WindowInsets.navigationBars)
    ) {
        // Reply preview ... (same)
        if (replyTo != null) {
             Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surfaceVariant)
                    .padding(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .width(4.dp)
                        .height(40.dp)
                        .background(Primary, RoundedCornerShape(2.dp))
                )
                Spacer(modifier = Modifier.width(8.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(R.string.reply),
                        style = MaterialTheme.typography.labelSmall,
                        color = Primary,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = replyTo.text,
                        style = MaterialTheme.typography.bodySmall,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                IconButton(onClick = onClearReply) {
                    Icon(
                        Icons.Default.Close,
                        contentDescription = "Cancelar resposta",
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(8.dp),
            verticalAlignment = Alignment.Bottom
        ) {
            // Input field (Hide when recording if desired, but WhatsApp keeps it, just overlays "Slide to cancel" which is complex.
            // For now, keep it simple: Just Text Field + Button)
            
            if (isRecording) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                        .padding(end = 8.dp),
                    contentAlignment = Alignment.CenterStart
                ) {
                    Text(
                        "Gravando... (Solte para enviar)",
                        color = MaterialTheme.colorScheme.error,
                        fontWeight = FontWeight.Bold
                    )
                }
            } else {
                OutlinedTextField(
                    value = text,
                    onValueChange = onTextChange,
                    placeholder = {
                        Text(stringResource(R.string.message_placeholder))
                    },
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp, max = 120.dp),
                    shape = RoundedCornerShape(24.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Primary,
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline.copy(alpha = 0.3f)
                    ),
                    leadingIcon = {
                        IconButton(onClick = { /* Emoji picker */ }) {
                            Icon(
                                Icons.Default.EmojiEmotions,
                                contentDescription = "Emojis",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    },
                    trailingIcon = {
                        IconButton(onClick = onAttachClick) {
                            Icon(
                                Icons.Default.AttachFile,
                                contentDescription = "Anexar",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                )
            }

            Spacer(modifier = Modifier.width(8.dp))

            // Send/Record button
            val scale by androidx.compose.animation.core.animateFloatAsState(if (isRecording) 1.5f else 1f)
            
            FloatingActionButton(
                onClick = {
                    if (text.isNotBlank()) onSendClick()
                },
                modifier = Modifier
                    .size(48.dp)
                    .graphicsLayer(scaleX = scale, scaleY = scale)
                    .pointerInput(Unit) {
                        if (text.isBlank()) {
                            detectTapGestures(
                                onPress = {
                                    onStartRecording()
                                    tryAwaitRelease()
                                    onStopRecording()
                                }
                            )
                        }
                    },
                containerColor = if (isRecording) MaterialTheme.colorScheme.error else Primary,
                contentColor = Color.White
            ) {
                Icon(
                    if (text.isNotBlank()) Icons.AutoMirrored.Filled.Send else Icons.Default.Mic,
                    contentDescription = if (text.isNotBlank()) "Enviar" else "Gravar"
                )
            }
        }
    }
}

@Composable
private fun AttachmentMenu(
    onDismiss: () -> Unit,
    onCameraClick: () -> Unit,
    onGalleryClick: () -> Unit,
    onDocumentClick: () -> Unit,
    onAudioClick: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Anexar") },
        text = {
            Column {
                AttachmentOption(
                    icon = Icons.Default.InsertDriveFile,
                    text = stringResource(R.string.attach_document),
                    onClick = onDocumentClick
                )
                AttachmentOption(
                    icon = Icons.Default.CameraAlt,
                    text = stringResource(R.string.attach_camera),
                    onClick = onCameraClick
                )
                AttachmentOption(
                    icon = Icons.Default.Photo,
                    text = stringResource(R.string.attach_gallery),
                    onClick = onGalleryClick
                )
                AttachmentOption(
                    icon = Icons.Default.Headphones,
                    text = stringResource(R.string.attach_audio),
                    onClick = onAudioClick
                )
                AttachmentOption(
                    icon = Icons.Default.LocationOn,
                    text = stringResource(R.string.attach_location),
                    onClick = { /* TODO */ }
                )
                AttachmentOption(
                    icon = Icons.Default.Person,
                    text = stringResource(R.string.attach_contact),
                    onClick = { /* TODO */ }
                )
                AttachmentOption(
                    icon = Icons.Default.Menu,
                    text = stringResource(R.string.attach_poll),
                    onClick = { /* TODO */ }
                )
                // Sticker placeholder
                AttachmentOption(
                    icon = Icons.Default.Face, // Using Face for sticker
                    text = stringResource(R.string.attach_sticker),
                    onClick = { /* TODO */ }
                )
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text(stringResource(R.string.cancel))
            }
        }
    )
}

@Composable
private fun AttachmentOption(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    text: String,
    onClick: () -> Unit
) {
    TextButton(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth()
    ) {
        Icon(icon, contentDescription = null, tint = Primary)
        Spacer(modifier = Modifier.width(16.dp))
        Text(text, modifier = Modifier.weight(1f))
    }
}