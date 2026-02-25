package com.lova.messenger.service

import android.app.*
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import com.lova.messenger.MainActivity
import com.lova.messenger.R
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class CallService : Service() {

    companion object {
        private const val TAG = "CallService"
        private const val NOTIFICATION_ID = 1001
        const val CHANNEL_ID = "call_channel"
        
        const val ACTION_START_CALL = "com.lova.messenger.START_CALL"
        const val ACTION_END_CALL = "com.lova.messenger.END_CALL"
        const val ACTION_START_SCREEN_SHARE = "com.lova.messenger.START_SCREEN_SHARE"
        const val ACTION_STOP_SCREEN_SHARE = "com.lova.messenger.STOP_SCREEN_SHARE"
        
        const val EXTRA_CONTACT_ID = "contact_id"
        const val EXTRA_CONTACT_NAME = "contact_name"
        const val EXTRA_CALL_TYPE = "call_type"
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        
        fun startCall(context: Context, contactId: String, contactName: String, callType: String) {
            val intent = Intent(context, CallService::class.java).apply {
                action = ACTION_START_CALL
                putExtra(EXTRA_CONTACT_ID, contactId)
                putExtra(EXTRA_CONTACT_NAME, contactName)
                putExtra(EXTRA_CALL_TYPE, callType)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }
        
        fun endCall(context: Context) {
            val intent = Intent(context, CallService::class.java).apply {
                action = ACTION_END_CALL
            }
            context.startService(intent)
        }
        
        fun startScreenShare(context: Context, resultCode: Int, resultData: Intent) {
            val intent = Intent(context, CallService::class.java).apply {
                action = ACTION_START_SCREEN_SHARE
                putExtra(EXTRA_RESULT_CODE, resultCode)
                putExtra(EXTRA_RESULT_DATA, resultData)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }
    }

    private var mediaProjection: MediaProjection? = null
    private var isCallActive = false
    private var currentContactName: String = ""
    private var currentCallType: String = "voice"

    override fun onCreate() {
        super.onCreate()
        Log.d(TAG, "CallService created")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START_CALL -> {
                val contactId = intent.getStringExtra(EXTRA_CONTACT_ID) ?: ""
                val contactName = intent.getStringExtra(EXTRA_CONTACT_NAME) ?: "Unknown"
                val callType = intent.getStringExtra(EXTRA_CALL_TYPE) ?: "voice"
                
                startCallForeground(contactName, callType)
            }
            ACTION_END_CALL -> {
                endCallService()
            }
            ACTION_START_SCREEN_SHARE -> {
                val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
                val resultData = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(EXTRA_RESULT_DATA)
                }
                
                if (resultCode == Activity.RESULT_OK && resultData != null) {
                    startScreenShareInternal(resultCode, resultData)
                }
            }
            ACTION_STOP_SCREEN_SHARE -> {
                stopScreenShare()
            }
        }
        
        return START_NOT_STICKY
    }

    private fun startCallForeground(contactName: String, callType: String) {
        isCallActive = true
        currentContactName = contactName
        currentCallType = callType
        
        val notification = createCallNotification(contactName, callType)
        
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID, 
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL or 
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
        
        Log.d(TAG, "Call started with $contactName ($callType)")
    }

    private fun createCallNotification(contactName: String, callType: String): Notification {
        val callTypeText = if (callType == "video") 
            getString(R.string.video_call) 
        else 
            getString(R.string.voice_call)
        
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        
        val endCallIntent = Intent(this, CallService::class.java).apply {
            action = ACTION_END_CALL
        }
        val endCallPendingIntent = PendingIntent.getService(
            this,
            1,
            endCallIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("$callTypeText em andamento")
            .setContentText(contactName)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setOngoing(true)
            .setContentIntent(pendingIntent)
            .addAction(
                android.R.drawable.ic_menu_close_clear_cancel,
                getString(R.string.end_call),
                endCallPendingIntent
            )
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build()
    }

    private fun startScreenShareInternal(resultCode: Int, resultData: Intent) {
        val mediaProjectionManager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            // Android 14+: Create media projection with callback
            mediaProjection = mediaProjectionManager.getMediaProjection(resultCode, resultData)
            mediaProjection?.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() {
                    Log.d(TAG, "MediaProjection stopped")
                    mediaProjection = null
                }
            }, null)
        } else {
            @Suppress("DEPRECATION")
            mediaProjection = mediaProjectionManager.getMediaProjection(resultCode, resultData)
        }
        
        Log.d(TAG, "Screen share started")
    }

    private fun stopScreenShare() {
        mediaProjection?.stop()
        mediaProjection = null
        Log.d(TAG, "Screen share stopped")
    }

    private fun endCallService() {
        stopScreenShare()
        isCallActive = false
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        Log.d(TAG, "Call service ended")
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        super.onDestroy()
        stopScreenShare()
        Log.d(TAG, "CallService destroyed")
    }
}
