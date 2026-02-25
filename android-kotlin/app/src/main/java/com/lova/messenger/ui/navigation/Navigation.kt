package com.lova.messenger.ui.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.lova.messenger.ui.auth.LoginScreen
import com.lova.messenger.ui.auth.RegisterScreen
import com.lova.messenger.ui.chat.ChatListScreen
import com.lova.messenger.ui.chat.ChatScreen
import com.lova.messenger.ui.call.CallScreen
import com.lova.messenger.ui.call.IncomingCallScreen
import com.lova.messenger.ui.settings.SettingsScreen
import com.lova.messenger.ui.settings.ProfileScreen

sealed class Screen(val route: String) {
    object Login : Screen("login")
    object Register : Screen("register")
    object ChatList : Screen("chat_list")
    object Chat : Screen("chat/{contactId}") {
        fun createRoute(contactId: String) = "chat/$contactId"
    }
    object Call : Screen("call/{contactId}/{callType}") {
        fun createRoute(contactId: String, callType: String) = "call/$contactId/$callType"
    }
    object IncomingCall : Screen("incoming_call/{callerId}/{callType}") {
        fun createRoute(callerId: String, callType: String) = "incoming_call/$callerId/$callType"
    }
    object NewChat : Screen("new_chat")
    object NewGroup : Screen("new_group")
    object NewCommunity : Screen("new_community")
    object StarredMessages : Screen("starred_messages")
    object Settings : Screen("settings")
    object SettingsAccount : Screen("settings/account")
    object SettingsPrivacy : Screen("settings/privacy")
    object SettingsNotifications : Screen("settings/notifications")
    object SettingsStorage : Screen("settings/storage")
    object SettingsHelp : Screen("settings/help")
    object Profile : Screen("profile")
}

@Composable
fun LovaNavHost(
    navController: NavHostController = rememberNavController(),
    startDestination: String = Screen.Login.route,
    mainViewModel: MainViewModel = hiltViewModel()
) {
    val isLoggedIn by mainViewModel.isLoggedIn.collectAsState(initial = false)
    val incomingCall by mainViewModel.incomingCall.collectAsState()

    LaunchedEffect(incomingCall) {
        incomingCall?.let { call ->
            android.util.Log.d("Navigation", "📞 Incoming call from ${call.callerId}")
            navController.navigate(Screen.IncomingCall.createRoute(call.callerId, call.callType ?: "video"))
        }
    }

    // Log for debugging
    android.util.Log.d("Navigation", "isLoggedIn state: $isLoggedIn, startDestination: $startDestination")

    NavHost(
        navController = navController,
        startDestination = startDestination
    ) {
        // Auth
        composable(Screen.Login.route) {
            LoginScreen(
                onNavigateToRegister = {
                    navController.navigate(Screen.Register.route)
                },
                onLoginSuccess = {
                    android.util.Log.d("Navigation", "LoginScreen onLoginSuccess callback triggered!")
                    navController.navigate(Screen.ChatList.route) {
                        popUpTo(Screen.Login.route) { inclusive = true }
                    }
                }
            )
        }

        composable(Screen.Register.route) {
            RegisterScreen(
                onNavigateBack = {
                    navController.popBackStack()
                },
                onRegisterSuccess = {
                    navController.popBackStack()
                }
            )
        }

        // Chat
        composable(Screen.ChatList.route) {
            ChatListScreen(
                onChatClick = { contactId ->
                    navController.navigate(Screen.Chat.createRoute(contactId))
                },
                onCallClick = { contactId, callType ->
                    navController.navigate(Screen.Call.createRoute(contactId, callType))
                },
                onNewChatClick = {
                    navController.navigate(Screen.NewChat.route)
                },
                onNewGroupClick = {
                    navController.navigate(Screen.NewGroup.route)
                },
                onNewCommunityClick = {
                    navController.navigate(Screen.NewCommunity.route)
                },
                onStarredMessagesClick = {
                    navController.navigate(Screen.StarredMessages.route)
                },
                onSettingsClick = {
                    navController.navigate(Screen.Settings.route)
                },
                onProfileClick = {
                    navController.navigate(Screen.Profile.route)
                }
            )
        }
        
        composable(Screen.NewChat.route) {
            com.lova.messenger.ui.chat.NewChatScreen(
                onBackClick = { navController.popBackStack() },
                onUserClick = { userId ->
                    // Replace NewChat with Chat
                    navController.navigate(Screen.Chat.createRoute(userId)) {
                        popUpTo(Screen.NewChat.route) { inclusive = true }
                    }
                }
            )
        }
        
        composable(Screen.NewGroup.route) {
            com.lova.messenger.ui.chat.NewGroupScreen(
                onBackClick = { navController.popBackStack() }
            )
        }

        composable(Screen.NewCommunity.route) {
            com.lova.messenger.ui.chat.NewCommunityScreen(
                onBackClick = { navController.popBackStack() }
            )
        }

        composable(Screen.StarredMessages.route) {
            com.lova.messenger.ui.chat.StarredMessagesScreen(
                onBackClick = { navController.popBackStack() }
            )
        }

        composable(
            route = Screen.Chat.route,
            arguments = listOf(
                navArgument("contactId") { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val contactId = backStackEntry.arguments?.getString("contactId") ?: return@composable
            ChatScreen(
                contactId = contactId,
                onBackClick = { navController.popBackStack() },
                onCallClick = { callType ->
                    navController.navigate(Screen.Call.createRoute(contactId, callType))
                }
            )
        }

        // Calls
        composable(
            route = Screen.Call.route,
            arguments = listOf(
                navArgument("contactId") { type = NavType.StringType },
                navArgument("callType") { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val contactId = backStackEntry.arguments?.getString("contactId") ?: return@composable
            val callType = backStackEntry.arguments?.getString("callType") ?: "voice"
            CallScreen(
                contactId = contactId,
                callType = callType,
                isIncoming = false,
                onEndCall = { navController.popBackStack() }
            )
        }

        composable(
            route = Screen.IncomingCall.route,
            arguments = listOf(
                navArgument("callerId") { type = NavType.StringType },
                navArgument("callType") { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val callerId = backStackEntry.arguments?.getString("callerId") ?: return@composable
            val callType = backStackEntry.arguments?.getString("callType") ?: "voice"
            IncomingCallScreen(
                callerId = callerId,
                callType = callType,
                onAccept = {
                    // Replace incoming screen with active call screen
                    navController.navigate(Screen.Call.createRoute(callerId, callType)) {
                        popUpTo(Screen.IncomingCall.route) { inclusive = true }
                    }
                },
                onDecline = { navController.popBackStack() }
            )
        }

        // Settings
        composable(Screen.Settings.route) {
            SettingsScreen(
                onBackClick = { navController.popBackStack() },
                onProfileClick = { navController.navigate(Screen.Profile.route) },
                onAccountClick = { navController.navigate(Screen.SettingsAccount.route) },
                onNotificationsClick = { navController.navigate(Screen.SettingsNotifications.route) },
                onStorageClick = { navController.navigate(Screen.SettingsStorage.route) },
                onHelpClick = { navController.navigate(Screen.SettingsHelp.route) },
                onLogout = {
                    navController.navigate(Screen.Login.route) {
                        popUpTo(0) { inclusive = true }
                    }
                }
            )
        }
        
        composable(Screen.SettingsAccount.route) {
            com.lova.messenger.ui.settings.AccountScreen(
                onBackClick = { navController.popBackStack() }
            )
        }
        
        composable(Screen.SettingsPrivacy.route) {
            com.lova.messenger.ui.settings.PrivacyScreen(
                onBackClick = { navController.popBackStack() }
            )
        }

        composable(Screen.SettingsNotifications.route) {
            com.lova.messenger.ui.settings.NotificationsScreen(
                onBackClick = { navController.popBackStack() }
            )
        }

        composable(Screen.SettingsStorage.route) {
            com.lova.messenger.ui.settings.StorageScreen(
                onBackClick = { navController.popBackStack() }
            )
        }

        composable(Screen.SettingsHelp.route) {
            com.lova.messenger.ui.settings.HelpScreen(
                onBackClick = { navController.popBackStack() }
            )
        }

        composable(Screen.Profile.route) {
            ProfileScreen(
                onBackClick = { navController.popBackStack() }
            )
        }
    }
}
