package com.lova.messenger.ui.chat

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Message
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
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
import com.lova.messenger.domain.model.Contact
import com.lova.messenger.ui.theme.LovaColors
import com.lova.messenger.ui.theme.Primary
import java.text.SimpleDateFormat
import java.util.*
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun ChatListScreen(
    onChatClick: (String) -> Unit,
    onCallClick: (String, String) -> Unit,
    onNewChatClick: () -> Unit,
    onNewGroupClick: () -> Unit,
    onNewCommunityClick: () -> Unit,
    onStarredMessagesClick: () -> Unit,
    onSettingsClick: () -> Unit,
    onProfileClick: () -> Unit,
    viewModel: ChatListViewModel = hiltViewModel()
) {
    val state by viewModel.state.collectAsState()
    var expanded by remember { mutableStateOf(false) }
    var viewingProfileUrl by remember { mutableStateOf<String?>(null) }
    var isSearching by remember { mutableStateOf(false) }

    // Tabs
    val pagerState = androidx.compose.foundation.pager.rememberPagerState(pageCount = { 4 }, initialPage = 1)
    val coroutineScope = rememberCoroutineScope()
    val titles = listOf(
        "", // Communities (Icon)
        stringResource(R.string.chats),
        stringResource(R.string.status),
        stringResource(R.string.calls)
    )

    // Force reload contacts on enter/resume to ensure names are updated
    LaunchedEffect(Unit) {
        viewModel.loadContacts()
    }

    Scaffold(
        topBar = {
            Column {
                if (state.selectedChatIds.isNotEmpty()) {
                     TopAppBar(
                        title = { 
                            Text(
                                state.selectedChatIds.size.toString(), 
                                color = Color.White, 
                                fontWeight = FontWeight.Bold 
                            ) 
                        },
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = Color(0xFF008069),
                            titleContentColor = Color.White,
                            actionIconContentColor = Color.White,
                            navigationIconContentColor = Color.White
                        ),
                        navigationIcon = {
                            IconButton(onClick = { viewModel.clearSelection() }) {
                                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Cancelar")
                            }
                        },
                        actions = {
                            IconButton(onClick = { viewModel.pinSelectedChats() }) {
                                Icon(Icons.Default.PushPin, contentDescription = "Fixar")
                            }
                            IconButton(onClick = { viewModel.archiveSelectedChats() }) { // Archive/Delete
                                Icon(Icons.Default.Delete, contentDescription = "Apagar")
                            }
                            IconButton(onClick = { viewModel.muteSelectedChats() }) {
                                Icon(Icons.Default.VolumeOff, contentDescription = "Silenciar")
                            }
                             Box {
                                IconButton(onClick = { expanded = true }) {
                                    Icon(Icons.Default.MoreVert, contentDescription = "Mais")
                                }
                                DropdownMenu(
                                    expanded = expanded,
                                    onDismissRequest = { expanded = false }
                                ) {
                                    DropdownMenuItem(
                                        text = { Text("Marcar como lida") },
                                        onClick = { expanded = false }
                                    )
                                    DropdownMenuItem(
                                        text = { Text("Selecionar tudo") },
                                        onClick = { expanded = false }
                                    )
                                }
                            }
                        }
                    )
                } else if (isSearching) {
                    SearchBar(
                        query = state.searchQuery,
                        onQueryChange = { viewModel.onSearchQueryChange(it) },
                        onClose = {
                            isSearching = false
                            viewModel.onSearchQueryChange("")
                        }
                    )
                } else {
                    TopAppBar(
                        title = { Text("LOVA", color = Color.White, fontWeight = FontWeight.Bold) },
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = Primary,
                            titleContentColor = Color.White,
                            actionIconContentColor = Color.White
                        ),
                        actions = {
                            IconButton(onClick = { isSearching = true }) {
                                Icon(Icons.Default.Search, contentDescription = "Pesquisar")
                            }
                            Box {
                                IconButton(onClick = { expanded = true }) {
                                    Icon(Icons.Default.MoreVert, contentDescription = "Mais")
                                }
                                DropdownMenu(
                                    expanded = expanded,
                                    onDismissRequest = { expanded = false }
                                ) {
                                    DropdownMenuItem(
                                        text = { Text(stringResource(R.string.new_group)) },
                                        onClick = { expanded = false; onNewGroupClick() }
                                    )
                                    DropdownMenuItem(
                                        text = { Text(stringResource(R.string.new_community)) },
                                        onClick = { expanded = false; onNewCommunityClick() }
                                    )
                                    DropdownMenuItem(
                                        text = { Text(stringResource(R.string.mark_all_read)) },
                                        onClick = { 
                                            expanded = false
                                            viewModel.markAllAsRead()
                                        }
                                    )
                                    DropdownMenuItem(
                                        text = { Text(stringResource(R.string.starred_messages)) },
                                        onClick = { expanded = false; onStarredMessagesClick() }
                                    )
                                    DropdownMenuItem(
                                        text = { Text(stringResource(R.string.select_chats)) },
                                        onClick = { expanded = false }
                                    )
                                    DropdownMenuItem(
                                        text = { Text(stringResource(R.string.settings)) },
                                        onClick = { expanded = false; onSettingsClick() }
                                    )
                                    DropdownMenuItem(
                                        text = { Text(stringResource(R.string.logout)) },
                                        onClick = { 
                                            expanded = false
                                            viewModel.logout()
                                        }
                                    )
                                }
                            }
                        }
                    )
                }
                
                // Tabs (Only show if not searching AND no selection)
                if (!isSearching && state.selectedChatIds.isEmpty()) {
                    TabRow(
                        selectedTabIndex = pagerState.currentPage,
                        containerColor = Primary,
                        contentColor = Color.White,
                        indicator = { tabPositions ->
                            if (pagerState.currentPage < tabPositions.size) {
                                TabRowDefaults.Indicator(
                                    Modifier.tabIndicatorOffset(tabPositions[pagerState.currentPage]),
                                    color = Color.White
                                )
                            }
                        }
                    ) {
                        titles.forEachIndexed { index, title ->
                            Tab(
                                selected = pagerState.currentPage == index,
                                onClick = {
                                    coroutineScope.launch {
                                        pagerState.animateScrollToPage(index)
                                    }
                                },
                                text = if (index > 0) { { Text(title) } } else null,
                                icon = if (index == 0) { { Icon(Icons.Default.Groups, contentDescription = "Comunidades") } } else null,
                                unselectedContentColor = Color.White.copy(alpha = 0.7f),
                                selectedContentColor = Color.White
                            )
                        }
                    }
                }
            }
        },
        floatingActionButton = {
            if (!isSearching && state.selectedChatIds.isEmpty()) {
                when (pagerState.currentPage) {
                    0 -> { /* Communities FAB? */ }
                    1 -> {
                        FloatingActionButton(
                            onClick = onNewChatClick,
                            containerColor = Primary,
                            contentColor = Color.White
                        ) {
                            Icon(Icons.AutoMirrored.Filled.Message, contentDescription = "Nova conversa")
                        }
                    }
                    2 -> {
                        Column(horizontalAlignment = Alignment.End) {
                            SmallFloatingActionButton(
                                onClick = { /* Text Status */ },
                                containerColor = MaterialTheme.colorScheme.surfaceVariant,
                                contentColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(bottom = 16.dp)
                            ) {
                                Icon(Icons.Default.Edit, contentDescription = "Status texto")
                            }
                            FloatingActionButton(
                                onClick = { /* Camera Status */ },
                                containerColor = Primary,
                                contentColor = Color.White
                            ) {
                                Icon(Icons.Default.PhotoCamera, contentDescription = "Status câmera")
                            }
                        }
                    }
                    3 -> {
                        FloatingActionButton(
                            onClick = { /* New Call */ },
                            containerColor = Primary,
                            contentColor = Color.White
                        ) {
                            Icon(Icons.Default.Call, contentDescription = "Nova chamada")
                        }
                    }
                }
            }
        }
    ) { paddingValues ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .consumeWindowInsets(paddingValues)
                .systemBarsPadding()
        ) {
            androidx.compose.foundation.pager.HorizontalPager(
                state = pagerState,
                modifier = Modifier.fillMaxSize()
            ) { page ->
                when (page) {
                    0 -> Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text("Comunidades (Em breve)") }
                    1 -> ChatListContent(
                        state, 
                        onChatClick = { id -> 
                            if (state.selectedChatIds.isNotEmpty()) {
                                viewModel.toggleSelection(id)
                            } else {
                                onChatClick(id)
                            }
                        },
                        onLongClick = { id -> viewModel.toggleSelection(id) },
                        onAvatarClick = { if(it.isNotEmpty()) viewingProfileUrl = it }
                    )
                    2 -> Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text("Status (Em breve)") }
                    3 -> Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text("Chamadas (Em breve)") }
                }
            }

            // Profile Viewer
            viewingProfileUrl?.let { url ->
                com.lova.messenger.ui.chat.components.MediaViewer(
                    url = url,
                    type = com.lova.messenger.domain.model.MessageType.IMAGE,
                    onDismiss = { viewingProfileUrl = null }
                )
            }
        }
    }
}

@Composable
private fun ChatListContent(
    state: ChatListUiState,
    onChatClick: (String) -> Unit,
    onLongClick: (String) -> Unit,
    onAvatarClick: (String) -> Unit
) {
    if (state.isLoading) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(color = Primary)
        }
    } else if (state.error != null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text(text = state.error ?: "Erro", color = MaterialTheme.colorScheme.error)
        }
    } else {
        val contacts = if (state.searchQuery.isEmpty()) state.contacts else state.contacts.filter { it.name.contains(state.searchQuery, ignoreCase = true) }
        
        if (contacts.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text(stringResource(R.string.no_chats))
            }
        } else {
            LazyColumn(modifier = Modifier.fillMaxSize()) {
                items(contacts, key = { it.id }) { contact ->
                    ContactItem(
                        contact = contact,
                        isTyping = state.typingUsers[contact.id] == true,
                        isSelected = state.selectedChatIds.contains(contact.id),
                        onClick = { onChatClick(contact.id) },
                        onLongClick = { onLongClick(contact.id) },
                        onAvatarClick = { onAvatarClick(contact.avatar) }
                    )
                    HorizontalDivider(
                        modifier = Modifier.padding(start = 76.dp),
                        color = MaterialTheme.colorScheme.outline.copy(alpha = 0.2f)
                    )
                }
            }
        }
    }
}

@Composable
private fun SearchBar(
    query: String,
    onQueryChange: (String) -> Unit,
    onClose: () -> Unit
) {
    Surface(
        color = Primary,
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .windowInsetsPadding(WindowInsets.statusBars) // Push content below status bar
                .padding(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onClose) {
                Icon(
                    Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "Voltar",
                    tint = Color.White
                )
            }
            
            OutlinedTextField(
                value = query,
                onValueChange = onQueryChange,
                placeholder = {
                    Text(
                        stringResource(R.string.search_placeholder),
                        color = Color.White.copy(alpha = 0.7f)
                    )
                },
                singleLine = true,
                modifier = Modifier
                    .weight(1f)
                    .padding(end = 8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White,
                    unfocusedTextColor = Color.White,
                    cursorColor = Color.White,
                    focusedBorderColor = Color.White.copy(alpha = 0.5f),
                    unfocusedBorderColor = Color.Transparent
                ),
                shape = RoundedCornerShape(24.dp)
            )
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun ContactItem(
    contact: Contact,
    isTyping: Boolean,
    isSelected: Boolean,
    onClick: () -> Unit,
    onLongClick: () -> Unit,
    onAvatarClick: (String) -> Unit
) {
    
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(if (isSelected) MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.3f) else Color.Transparent)
            .combinedClickable(
                onClick = onClick,
                onLongClick = onLongClick
            )
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        // Avatar
        Box {
            if (isSelected) {
                 Box(
                    modifier = Modifier
                        .size(52.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.secondaryContainer),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        Icons.Default.Check, 
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSecondaryContainer
                    )
                }
            } else {
                AsyncImage(
                    model = contact.avatar.ifEmpty { null },
                    contentDescription = contact.name,
                    modifier = Modifier
                        .size(52.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                        .clickable { onAvatarClick(contact.avatar) }, 
                    contentScale = ContentScale.Crop
                )
                
                // Online indicator
                if (contact.status == "online") {
                    Box(
                        modifier = Modifier
                            .size(14.dp)
                            .clip(CircleShape)
                            .background(LovaColors.online)
                            .align(Alignment.BottomEnd)
                    )
                }
            }
        }

        Spacer(modifier = Modifier.width(12.dp))

        // Content
        Column(
            modifier = Modifier.weight(1f)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = contact.name,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                
                contact.lastMessageTime?.let { time ->
                    Text(
                        text = formatTime(time),
                        style = MaterialTheme.typography.bodySmall,
                        color = if (contact.unreadCount > 0) 
                            Primary 
                        else 
                            MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            Spacer(modifier = Modifier.height(2.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = if (isTyping) 
                        stringResource(R.string.typing) 
                    else 
                        contact.lastMessage ?: "",
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (isTyping) 
                        Primary 
                    else 
                        MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )

                if (contact.unreadCount > 0) {
                    Spacer(modifier = Modifier.width(8.dp))
                    Box(
                        modifier = Modifier
                            .size(22.dp)
                            .clip(CircleShape)
                            .background(Primary),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = if (contact.unreadCount > 99) "99+" else contact.unreadCount.toString(),
                            color = Color.White,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}

private fun formatTime(date: Date): String {
    val now = Calendar.getInstance()
    val messageDate = Calendar.getInstance().apply { time = date }
    
    return when {
        // Same day
        now.get(Calendar.DATE) == messageDate.get(Calendar.DATE) &&
        now.get(Calendar.MONTH) == messageDate.get(Calendar.MONTH) &&
        now.get(Calendar.YEAR) == messageDate.get(Calendar.YEAR) -> {
            SimpleDateFormat("HH:mm", Locale.getDefault()).format(date)
        }
        // Yesterday
        now.get(Calendar.DATE) - messageDate.get(Calendar.DATE) == 1 &&
        now.get(Calendar.MONTH) == messageDate.get(Calendar.MONTH) &&
        now.get(Calendar.YEAR) == messageDate.get(Calendar.YEAR) -> {
            "Ontem"
        }
        // Same week
        now.get(Calendar.WEEK_OF_YEAR) == messageDate.get(Calendar.WEEK_OF_YEAR) &&
        now.get(Calendar.YEAR) == messageDate.get(Calendar.YEAR) -> {
            SimpleDateFormat("EEE", Locale.getDefault()).format(date)
        }
        // Different week/year
        else -> {
            SimpleDateFormat("dd/MM/yy", Locale.getDefault()).format(date)
        }
    }
}