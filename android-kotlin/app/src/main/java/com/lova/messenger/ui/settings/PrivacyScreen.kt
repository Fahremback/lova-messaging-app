package com.lova.messenger.ui.settings

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.lova.messenger.R
import com.lova.messenger.ui.theme.Primary

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PrivacyScreen(
    onBackClick: () -> Unit
) {
    var readReceipts by remember { mutableStateOf(true) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.privacy)) },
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
    ) { paddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .verticalScroll(rememberScrollState())
        ) {
            PrivacyItem(stringResource(R.string.settings_privacy_last_seen), stringResource(R.string.settings_privacy_everyone))
            PrivacyItem(stringResource(R.string.settings_privacy_profile_photo), stringResource(R.string.settings_privacy_everyone))
            PrivacyItem(stringResource(R.string.settings_privacy_about), stringResource(R.string.settings_privacy_everyone))
            
            HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
            
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { readReceipts = !readReceipts }
                    .padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(stringResource(R.string.settings_privacy_read_receipts), style = MaterialTheme.typography.bodyLarge)
                    Text(
                        stringResource(R.string.settings_privacy_read_receipts_desc),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Switch(checked = readReceipts, onCheckedChange = { readReceipts = it })
            }
            
            HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
            
            PrivacyItem(stringResource(R.string.settings_privacy_default_message_timer), "Desativada")
            
            HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))
            
            PrivacyItem(stringResource(R.string.settings_privacy_groups), stringResource(R.string.settings_privacy_everyone))
            PrivacyItem(stringResource(R.string.settings_privacy_live_location), "Nenhuma")
            PrivacyItem(stringResource(R.string.settings_privacy_blocked), "0")
        }
    }
}

@Composable
private fun PrivacyItem(title: String, subtitle: String) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { }
            .padding(16.dp)
    ) {
        Text(text = title, style = MaterialTheme.typography.bodyLarge)
        Text(
            text = subtitle,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}
