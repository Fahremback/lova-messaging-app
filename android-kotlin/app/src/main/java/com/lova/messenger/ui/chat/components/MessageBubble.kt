package com.lova.messenger.ui.chat.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.lova.messenger.R
import com.lova.messenger.domain.model.Message
import com.lova.messenger.domain.model.MessageStatus
import com.lova.messenger.domain.model.MessageType
import com.lova.messenger.ui.theme.LovaColors
import com.lova.messenger.ui.theme.Primary
import java.text.SimpleDateFormat
import java.util.*


@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
@Composable
fun MessageBubble(
    message: Message,
    isMe: Boolean,
    isSelected: Boolean,
    selectionMode: Boolean,
    onLongClick: () -> Unit,
    onClick: () -> Unit,
    onMediaClick: (String, MessageType) -> Unit
) {
    // Removed local showMenu state

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(if (isSelected) Color(0xFF00A884).copy(alpha = 0.3f) else Color.Transparent) // Selection highlight
            .combinedClickable(
                onClick = onClick,
                onLongClick = onLongClick
            )
            .padding(horizontal = 8.dp, vertical = 4.dp),
        contentAlignment = if (isMe) Alignment.CenterEnd else Alignment.CenterStart
    ) {
        Column(
            horizontalAlignment = if (isMe) Alignment.End else Alignment.Start,
            modifier = Modifier.widthIn(max = 300.dp) // Limits bubble width
        ) {
            // Reply Preview if needed (simplified for now, can be added back if missing)
            if (message.replyTo != null) {
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = MaterialTheme.colorScheme.surface.copy(alpha = 0.2f),
                    modifier = Modifier.padding(bottom = 4.dp).fillMaxWidth()
                ) {
                    Row(modifier = Modifier.height(IntrinsicSize.Min)) {
                         // Vertical Bar
                        Box(
                            modifier = Modifier
                                .width(4.dp)
                                .fillMaxHeight()
                                .background(Primary)
                        )
                        
                        Column(
                            modifier = Modifier
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                                .weight(1f)
                        ) {
                             // Sender Name
                             Text(
                                text = message.replyTo?.senderName ?: "Unknown",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = Primary
                            )
                            
                            // Message Content
                            Text(
                                text = message.replyTo?.text ?: "",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.8f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }

            // Bubble
            Box(
                modifier = Modifier
                    .clip(
                        RoundedCornerShape(
                            topStart = 16.dp,
                            topEnd = 16.dp,
                            bottomStart = if (isMe) 16.dp else 4.dp,
                            bottomEnd = if (isMe) 4.dp else 16.dp
                        )
                    )
                    .background(
                        if (isMe) LovaColors.bubbleOutgoing() else LovaColors.bubbleIncoming()
                    )
                    .padding(8.dp)
            ) {
                Column {
                    // Content based on type
                    when (message.type) {
                        MessageType.TEXT -> {
                            TextContent(message.text)
                        }
                        MessageType.IMAGE -> {
                            ImageContent(message, onMediaClick)
                        }
                        MessageType.VIDEO -> {
                            VideoContent(message, onMediaClick)
                        }
                        MessageType.AUDIO, MessageType.VOICE -> {
                            AudioContent(message)
                        }
                        MessageType.DOCUMENT -> {
                            DocumentContent(message)
                        }
                    }
                    
                    // Metadata (Time + Status)
                    Row(
                        modifier = Modifier
                            .align(Alignment.End)
                            .padding(top = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = formatTime(message.timestamp),
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 10.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f)
                        )
                        
                        if (isMe) {
                            Spacer(modifier = Modifier.width(4.dp))
                            MessageStatusIcon(message.status)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TextContent(text: String) {
    Text(
        text = text,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurface
    )
}

@Composable
private fun ImageContent(message: Message, onMediaClick: (String, MessageType) -> Unit) {
    val model = if (message.attachment?.url?.startsWith("/") == true) {
        java.io.File(message.attachment.url)
    } else {
        message.attachment?.url
    }

    AsyncImage(
        model = model,
        contentDescription = null,
        modifier = Modifier
            .widthIn(max = 250.dp)
            .heightIn(max = 300.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(Color.Gray.copy(alpha = 0.2f)) // Placeholder background
            .clickable {
                // If it's a local file (model is File), use absolute path?
                // The viewer expects a URL string. 
                // Ideally we pass the attachment.url (which might be updated by ChatRepository to be full URL)
                message.attachment?.url?.let { onMediaClick(it, MessageType.IMAGE) }
            },
        contentScale = ContentScale.Crop
    )
    if (message.text.isNotEmpty()) {
        Spacer(modifier = Modifier.height(4.dp))
        TextContent(message.text)
    }
}

@Composable
private fun VideoContent(message: Message, onMediaClick: (String, MessageType) -> Unit) {
    Box(
        modifier = Modifier
            .widthIn(max = 250.dp)
            .heightIn(max = 300.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(Color.Black)
            .clickable {
                message.attachment?.url?.let { onMediaClick(it, MessageType.VIDEO) }
            }
    ) {
        AsyncImage(
            model = message.attachment?.thumbnail,
            contentDescription = null,
            modifier = Modifier.fillMaxSize(),
            contentScale = ContentScale.Crop
        )

        Icon(
            Icons.Default.PlayCircle,
            contentDescription = "Reproduzir",
            modifier = Modifier
                .size(48.dp)
                .align(Alignment.Center),
            tint = Color.White.copy(alpha = 0.9f)
        )
        
        message.attachment?.duration?.let { duration ->
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(8.dp)
                    .background(
                        Color.Black.copy(alpha = 0.6f),
                        RoundedCornerShape(4.dp)
                    )
                    .padding(horizontal = 6.dp, vertical = 2.dp)
            ) {
                Text(
                    text = formatDuration(duration),
                    color = Color.White,
                    fontSize = 12.sp
                )
            }
        }
    }
}

@Composable
private fun AudioContent(message: Message) {
    Row(
        modifier = Modifier
            .width(200.dp)
            .background(
                MaterialTheme.colorScheme.surface.copy(alpha = 0.3f),
                RoundedCornerShape(8.dp)
            )
            .padding(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        IconButton(
            onClick = { /* Play audio */ },
            modifier = Modifier.size(40.dp)
        ) {
            Icon(
                Icons.Default.PlayArrow,
                contentDescription = "Reproduzir",
                tint = Primary
            )
        }
        
        // Waveform placeholder
        Box(
            modifier = Modifier
                .weight(1f)
                .height(24.dp)
                .background(
                    MaterialTheme.colorScheme.outline.copy(alpha = 0.2f),
                    RoundedCornerShape(12.dp)
                )
        )
        
        Spacer(modifier = Modifier.width(8.dp))
        
        Text(
            text = formatDuration(message.attachment?.duration ?: 0),
            fontSize = 12.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
private fun DocumentContent(message: Message) {
    Row(
        modifier = Modifier
            .width(220.dp)
            .background(
                MaterialTheme.colorScheme.surface.copy(alpha = 0.3f),
                RoundedCornerShape(8.dp)
            )
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            Icons.Default.InsertDriveFile,
            contentDescription = null,
            modifier = Modifier.size(40.dp),
            tint = Primary
        )
        
        Spacer(modifier = Modifier.width(12.dp))
        
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = message.attachment?.fileName ?: "Documento",
                style = MaterialTheme.typography.bodyMedium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = message.attachment?.fileSize ?: "",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
private fun MessageStatusIcon(status: MessageStatus) {
    val icon = when (status) {
        MessageStatus.SENDING -> Icons.Default.Schedule
        MessageStatus.SENT -> Icons.Default.Check
        MessageStatus.DELIVERED -> Icons.Default.DoneAll
        MessageStatus.READ -> Icons.Default.DoneAll
        MessageStatus.FAILED -> Icons.Default.ErrorOutline
    }
    
    val tint = when (status) {
        MessageStatus.READ -> Color(0xFF53BDEB)
        MessageStatus.FAILED -> MaterialTheme.colorScheme.error
        else -> MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f)
    }
    
    Icon(
        icon,
        contentDescription = null,
        modifier = Modifier.size(16.dp),
        tint = tint
    )
}

private fun formatTime(date: Date): String {
    return SimpleDateFormat("HH:mm", Locale.getDefault()).format(date)
}

private fun formatDuration(seconds: Int): String {
    val mins = seconds / 60
    val secs = seconds % 60
    return "%d:%02d".format(mins, secs)
}
