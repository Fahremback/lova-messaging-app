package com.lova.messenger.ui.call

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import coil.compose.AsyncImage
import com.lova.messenger.R
import com.lova.messenger.ui.theme.Primary
import kotlinx.coroutines.delay

@Composable
fun CallScreen(
    contactId: String,
    callType: String,
    isIncoming: Boolean,
    onEndCall: () -> Unit,
    viewModel: CallViewModel = hiltViewModel()
) {
    val state by viewModel.callState.collectAsState()
    var isMicOn by remember { mutableStateOf(true) }
    var isCameraOn by remember { mutableStateOf(callType == "video") }
    var isSpeakerOn by remember { mutableStateOf(callType == "video") }
    var isScreenSharing by remember { mutableStateOf(false) }

    // Initialize call
    LaunchedEffect(contactId, callType) {
        viewModel.initCall(contactId, callType, isIncoming)
    }

    // Duration timer
    LaunchedEffect(state.isConnected) {
        if (state.isConnected) {
            while (true) {
                delay(1000)
                viewModel.incrementDuration()
            }
        }
    }

    // Cleanup
    DisposableEffect(Unit) {
        onDispose {
            viewModel.endCall()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF1F2C34))
    ) {
        // Remote Video (full screen)
        if (callType == "video" && state.isConnected) {
            Box(
                modifier = Modifier.fillMaxSize(),
                contentAlignment = Alignment.Center
            ) {
                // Remote video surface would go here
                // For now, show avatar
                AsyncImage(
                    model = state.contact?.avatar,
                    contentDescription = null,
                    modifier = Modifier.fillMaxSize(),
                    contentScale = ContentScale.Crop
                )
            }
        }

        // Call Info Overlay
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(modifier = Modifier.height(48.dp))

            // Contact Avatar (for voice call or before connection)
            if (callType == "voice" || !state.isConnected) {
                AsyncImage(
                    model = state.contact?.avatar?.ifEmpty { null },
                    contentDescription = state.contact?.name,
                    modifier = Modifier
                        .size(120.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.surfaceVariant),
                    contentScale = ContentScale.Crop
                )
            }

            Spacer(modifier = Modifier.height(24.dp))

            // Contact Name
            Text(
                text = state.contact?.name ?: "",
                fontSize = 28.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White
            )

            Spacer(modifier = Modifier.height(8.dp))

            // Call Status/Duration
            Text(
                text = when {
                    state.isConnected -> formatDuration(state.duration)
                    state.isRinging -> stringResource(R.string.ringing)
                    else -> stringResource(R.string.outgoing_call)
                },
                fontSize = 16.sp,
                color = Color.White.copy(alpha = 0.7f)
            )

            if (state.isConnected && callType == "video") {
                Spacer(modifier = Modifier.height(16.dp))
                
                // Quality indicator
                Row(
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        Icons.Default.SignalCellularAlt,
                        contentDescription = null,
                        tint = Primary,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "HD",
                        fontSize = 12.sp,
                        color = Color.White.copy(alpha = 0.6f)
                    )
                }
            }

            Spacer(modifier = Modifier.weight(1f))

            // Local video preview (PIP)
            if (callType == "video" && isCameraOn) {
                Box(
                    modifier = Modifier
                        .align(Alignment.End)
                        .size(120.dp, 160.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color.Black)
                ) {
                    // Local video surface would go here
                    Icon(
                        Icons.Default.Videocam,
                        contentDescription = null,
                        tint = Color.White.copy(alpha = 0.5f),
                        modifier = Modifier
                            .size(48.dp)
                            .align(Alignment.Center)
                    )
                }
                
                Spacer(modifier = Modifier.height(24.dp))
            }

            // Control Buttons
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Mute
                CallButton(
                    icon = if (isMicOn) Icons.Default.Mic else Icons.Default.MicOff,
                    label = stringResource(R.string.microphone),
                    isActive = isMicOn,
                    onClick = { 
                        isMicOn = !isMicOn
                        viewModel.toggleMic(isMicOn)
                    }
                )

                // Video (only for video calls)
                if (callType == "video") {
                    CallButton(
                        icon = if (isCameraOn) Icons.Default.Videocam else Icons.Default.VideocamOff,
                        label = stringResource(R.string.camera),
                        isActive = isCameraOn,
                        onClick = {
                            isCameraOn = !isCameraOn
                            viewModel.toggleCamera(isCameraOn)
                        }
                    )
                }

                // Speaker
                CallButton(
                    icon = if (isSpeakerOn) Icons.Default.VolumeUp else Icons.Default.VolumeOff,
                    label = stringResource(R.string.speaker),
                    isActive = isSpeakerOn,
                    onClick = { isSpeakerOn = !isSpeakerOn }
                )

                // Screen Share (only for video calls)
                if (callType == "video") {
                    CallButton(
                        icon = if (isScreenSharing) Icons.Default.StopScreenShare else Icons.Default.ScreenShare,
                        label = stringResource(R.string.screen_share),
                        isActive = isScreenSharing,
                        onClick = {
                            isScreenSharing = !isScreenSharing
                            viewModel.toggleScreenShare(isScreenSharing)
                        }
                    )
                }
                
                // Raise Hand
                CallButton(
                    icon = Icons.Default.PanTool,
                    label = "Mão",
                    isActive = false,
                    onClick = { /* TODO */ }
                )
                
                // Reactions
                CallButton(
                    icon = Icons.Default.Mood,
                    label = "Reagir",
                    isActive = false,
                    onClick = { /* TODO */ }
                )
                
                // Co-watch
                if (callType == "video") {
                    CallButton(
                        icon = Icons.Default.Movie,
                        label = "Assistir",
                        isActive = false,
                        onClick = { /* TODO */ }
                    )
                }
            }

            Spacer(modifier = Modifier.height(32.dp))

            // End Call Button
            FloatingActionButton(
                onClick = {
                    viewModel.endCall()
                    onEndCall()
                },
                modifier = Modifier.size(72.dp),
                containerColor = Color.Red,
                contentColor = Color.White
            ) {
                Icon(
                    Icons.Default.CallEnd,
                    contentDescription = stringResource(R.string.end_call),
                    modifier = Modifier.size(32.dp)
                )
            }

            Spacer(modifier = Modifier.height(48.dp))
        }
    }
}

@Composable
private fun CallButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    isActive: Boolean,
    onClick: () -> Unit
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        FloatingActionButton(
            onClick = onClick,
            modifier = Modifier.size(56.dp),
            containerColor = if (isActive) 
                Color.White.copy(alpha = 0.2f) 
            else 
                Color.White.copy(alpha = 0.1f),
            contentColor = if (isActive) Color.White else Color.White.copy(alpha = 0.5f)
        ) {
            Icon(icon, contentDescription = label)
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = label,
            fontSize = 11.sp,
            color = Color.White.copy(alpha = 0.7f)
        )
    }
}

private fun formatDuration(seconds: Int): String {
    val hours = seconds / 3600
    val mins = (seconds % 3600) / 60
    val secs = seconds % 60
    
    return if (hours > 0) {
        "%d:%02d:%02d".format(hours, mins, secs)
    } else {
        "%02d:%02d".format(mins, secs)
    }
}
