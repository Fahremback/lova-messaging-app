package com.lova.messenger.data.remote

import android.util.Log
import com.google.gson.Gson
import com.lova.messenger.BuildConfig
import com.lova.messenger.data.remote.dto.*
import io.socket.client.IO
import io.socket.client.Socket
import io.socket.emitter.Emitter
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import org.json.JSONObject
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class SocketService @Inject constructor(
    private val gson: Gson
) {
    private var socket: Socket? = null
    private val TAG = "SocketService"

    val isConnected: Boolean
        get() = socket?.connected() == true

    fun connect(token: String) {
        if (socket != null) {
            Log.d(TAG, "Socket already exists, disconnecting first...")
            disconnect()
        }

        try {
            val options = IO.Options().apply {
                auth = mapOf("token" to token)
                transports = arrayOf("websocket", "polling")
                reconnection = true
                reconnectionAttempts = 10
                reconnectionDelay = 1000
                reconnectionDelayMax = 5000
                timeout = 20000
            }

            socket = IO.socket(BuildConfig.SOCKET_URL, options)
            
            socket?.on(Socket.EVENT_CONNECT) {
                Log.d(TAG, "✅ Connected to Socket.IO Server: ${socket?.id()}")
            }

            socket?.on(Socket.EVENT_DISCONNECT) {
                Log.d(TAG, "❌ Disconnected from Socket.IO Server")
            }

            socket?.on(Socket.EVENT_CONNECT_ERROR) { args ->
                val error = args.firstOrNull()
                Log.e(TAG, "⚠️ Socket Connection Error: $error")
            }

            socket?.connect()
            Log.d(TAG, "🔌 Attempting to connect to ${BuildConfig.SOCKET_URL}")
            
        } catch (e: Exception) {
            Log.e(TAG, "Failed to initialize socket", e)
        }
    }

    fun disconnect() {
        socket?.disconnect()
        socket?.off()
        socket = null
        Log.d(TAG, "🔌 Socket disconnected and cleaned up")
    }

    fun emit(event: String, data: Any) {
        if (socket?.connected() == true) {
            val json = when (data) {
                is JSONObject -> data
                is String -> JSONObject(data)
                else -> JSONObject(gson.toJson(data))
            }
            socket?.emit(event, json)
            Log.d(TAG, "📤 Emitted $event: ${json.toString().take(100)}...")
        } else {
            Log.w(TAG, "Socket not connected. Cannot emit: $event")
        }
    }

    fun emitRaw(event: String, vararg args: Any) {
        if (socket?.connected() == true) {
            socket?.emit(event, *args)
        }
    }

    // ===== Message Events =====
    
    fun observeMessages(): Flow<MessageDto> = callbackFlow {
        val listener = Emitter.Listener { args ->
            try {
                val data = args[0] as JSONObject
                // The event payload IS the message itself, not wrapped in "message"
                val message = gson.fromJson(data.toString(), MessageDto::class.java)
                trySend(message)
            } catch (e: Exception) {
                Log.e(TAG, "Error parsing message", e)
            }
        }
        
        socket?.on("private_message", listener)
        
        awaitClose {
            socket?.off("private_message", listener)
        }
    }

    fun observeTyping(): Flow<SocketTypingEvent> = callbackFlow {
        val listener = Emitter.Listener { args ->
            try {
                val data = args[0] as JSONObject
                val event = gson.fromJson(data.toString(), SocketTypingEvent::class.java)
                trySend(event)
            } catch (e: Exception) {
                Log.e(TAG, "Error parsing typing event", e)
            }
        }
        
        socket?.on("typing", listener)
        
        awaitClose {
            socket?.off("typing", listener)
        }
    }

    fun observeMessageDelivered(): Flow<SocketStatusEvent> = callbackFlow {
        val listener = Emitter.Listener { args ->
            try {
                val data = args[0] as JSONObject
                // React: { messageId: string, to: string }
                // We map this to SocketStatusEvent(messageId, status="delivered")
                val messageId = data.optString("messageId")
                trySend(SocketStatusEvent(messageId, "delivered"))
            } catch (e: Exception) {
                Log.e(TAG, "Error parsing message_delivered", e)
            }
        }
        socket?.on("message_delivered", listener)
        awaitClose { socket?.off("message_delivered", listener) }
    }

    fun observeMessageRead(): Flow<SocketStatusEvent> = callbackFlow {
        val listener = Emitter.Listener { args ->
            try {
                val data = args[0] as JSONObject
                // React: { messageIds: string[], readBy: string }
                // We need to handle list of IDs. For simplicity, we emit one event per ID or change SocketStatusEvent.
                // Let's emit multiple events for now.
                val jsonArray = data.optJSONArray("messageIds")
                if (jsonArray != null) {
                    for (i in 0 until jsonArray.length()) {
                        val msgId = jsonArray.getString(i)
                        trySend(SocketStatusEvent(msgId, "read"))
                    }
                }
            } catch (e: Exception) {
                Log.e(TAG, "Error parsing message_read", e)
            }
        }
        socket?.on("message_read", listener)
        awaitClose { socket?.off("message_read", listener) }
    }

    fun observeUserStatus(): Flow<SocketUserStatusEvent> = callbackFlow {
        val listener = Emitter.Listener { args ->
            try {
                val data = args[0] as JSONObject
                val event = gson.fromJson(data.toString(), SocketUserStatusEvent::class.java)
                trySend(event)
            } catch (e: Exception) {
                Log.e(TAG, "Error parsing user_status", e)
            }
        }
        socket?.on("user_status", listener)
        awaitClose { socket?.off("user_status", listener) }
    }

    fun observeUserUpdated(): Flow<SocketUserUpdatedEvent> = callbackFlow {
        val listener = Emitter.Listener { args ->
            try {
                val data = args[0] as JSONObject
                val event = gson.fromJson(data.toString(), SocketUserUpdatedEvent::class.java)
                trySend(event)
            } catch (e: Exception) {
                Log.e(TAG, "Error parsing user_updated", e)
            }
        }
        socket?.on("user_updated", listener)
        awaitClose { socket?.off("user_updated", listener) }
    }

    // ===== Call Events =====

    fun observeCallOffer(): Flow<CallOfferEvent> = callbackFlow {
        val listener = Emitter.Listener { args ->
            try {
                val data = args[0] as JSONObject
                val event = gson.fromJson(data.toString(), CallOfferEvent::class.java)
                trySend(event)
            } catch (e: Exception) {
                Log.e(TAG, "Error parsing call offer", e)
            }
        }
        
        socket?.on("call_offer", listener)
        
        awaitClose {
            socket?.off("call_offer", listener)
        }
    }

    fun observeCallAnswer(): Flow<CallAnswerEvent> = callbackFlow {
        val listener = Emitter.Listener { args ->
            try {
                val data = args[0] as JSONObject
                val event = gson.fromJson(data.toString(), CallAnswerEvent::class.java)
                trySend(event)
            } catch (e: Exception) {
                Log.e(TAG, "Error parsing call answer", e)
            }
        }
        
        socket?.on("call_answer", listener)
        
        awaitClose {
            socket?.off("call_answer", listener)
        }
    }

    fun observeIceCandidate(): Flow<IceCandidateEvent> = callbackFlow {
        val listener = Emitter.Listener { args ->
            try {
                val data = args[0] as JSONObject
                val event = gson.fromJson(data.toString(), IceCandidateEvent::class.java)
                trySend(event)
            } catch (e: Exception) {
                Log.e(TAG, "Error parsing ICE candidate", e)
            }
        }
        
        socket?.on("ice_candidate", listener)
        
        awaitClose {
            socket?.off("ice_candidate", listener)
        }
    }

    fun observeEndCall(): Flow<EndCallEvent> = callbackFlow {
        val listener = Emitter.Listener { args ->
            try {
                val data = args[0] as JSONObject
                val event = gson.fromJson(data.toString(), EndCallEvent::class.java)
                trySend(event)
            } catch (e: Exception) {
                Log.e(TAG, "Error parsing end call", e)
            }
        }
        
        socket?.on("end_call", listener)
        
        awaitClose {
            socket?.off("end_call", listener)
        }
    }

    // ===== Emitters =====

    fun sendPrivateMessage(to: String, message: Map<String, Any?>) {
        emit("private_message", mapOf(
            "to" to to,
            "message" to message
        ))
    }

    fun sendTyping(chatId: String, isTyping: Boolean) {
        emit("typing", mapOf(
            "chatId" to chatId,
            "isTyping" to isTyping
        ))
    }

    fun sendCallOffer(to: String, callType: String, offer: SdpDto) {
        emit("call_offer", mapOf(
            "to" to to,
            "callType" to callType,
            "offer" to offer // will be serialized as object
        ))
    }

    fun sendCallAnswer(to: String, answer: SdpDto) {
        emit("call_answer", mapOf(
            "to" to to,
            "answer" to answer
        ))
    }

    fun sendIceCandidate(to: String, candidate: IceCandidateDto) {
        emit("ice_candidate", mapOf(
            "to" to to,
            "candidate" to candidate
        ))
    }

    fun sendEndCall(to: String) {
        emit("end_call", mapOf("to" to to))
    }

    fun sendReadStatus(chatId: String, messageIds: List<String>) {
        emit("message_read", mapOf(
            "from" to chatId, // The backend expects 'from' to be the contact ID whose messages we read
            "messageIds" to messageIds
        ))
    }

    fun updateLanguage(language: String) {
        emit("update_language", mapOf("language" to language))
    }
}
