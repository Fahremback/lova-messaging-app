package com.lova.messenger

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.navigation.compose.rememberNavController
import com.lova.messenger.ui.navigation.LovaNavHost
import com.lova.messenger.ui.navigation.MainViewModel
import com.lova.messenger.ui.navigation.Screen
import com.lova.messenger.ui.theme.LovaTheme
import dagger.hilt.android.AndroidEntryPoint

import android.app.PictureInPictureParams
import android.util.Rational
import android.os.Build

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        val splashScreen = installSplashScreen()
        super.onCreate(savedInstanceState)
        
        enableEdgeToEdge()
        
        setContent {
            val mainViewModel: MainViewModel = hiltViewModel()
            val isLoggedIn by mainViewModel.isLoggedIn.collectAsState()
            val isLoading by mainViewModel.isLoading.collectAsState()
            
            // Keep splash screen until we finish checking auth state
            splashScreen.setKeepOnScreenCondition { isLoading }
            
            // Determine theme based on preferences
            // TODO: Implement theme preference flow
            val darkTheme = isSystemInDarkTheme()
            
            LovaTheme(darkTheme = darkTheme) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    if (!isLoading) {
                        val navController = rememberNavController()
                        val startDestination = if (isLoggedIn) Screen.ChatList.route else Screen.Login.route
                        
                        LovaNavHost(
                            navController = navController,
                            startDestination = startDestination,
                            mainViewModel = mainViewModel
                        )
                    }
                }
            }
        }
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val params = PictureInPictureParams.Builder()
                .setAspectRatio(Rational(16, 9))
                .build()
            enterPictureInPictureMode(params)
        }
    }
}
