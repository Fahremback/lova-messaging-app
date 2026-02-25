package com.lova.messenger.data.repository

import android.content.Context
import android.util.Log
import com.lova.messenger.data.local.PreferencesManager
import com.lova.messenger.data.remote.SocketService
import com.lova.messenger.data.remote.dto.*
import com.lova.messenger.ui.call.CallEvent
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import org.webrtc.*
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class CallRepository @Inject constructor(
    @ApplicationContext private val context: Context,
    private val socketService: SocketService,
    private val preferencesManager: PreferencesManager
) {
    private val TAG = "CallRepository"
    
    private var peerConnectionFactory: PeerConnectionFactory? = null
    private var peerConnection: PeerConnection? = null
    private var localAudioTrack: AudioTrack? = null
    private var localVideoTrack: VideoTrack? = null
    private var videoCapturer: VideoCapturer? = null
    private var eglBase: EglBase? = null
    
    private val _callEvents = MutableSharedFlow<CallEvent>()
    
    private var currentContactId: String? = null

    init {
        initializePeerConnectionFactory()
    }

    private fun initializePeerConnectionFactory() {
        val options = PeerConnectionFactory.InitializationOptions.builder(context)
            .setEnableInternalTracer(true)
            .createInitializationOptions()
        PeerConnectionFactory.initialize(options)

        eglBase = EglBase.create()
        
        peerConnectionFactory = PeerConnectionFactory.builder()
            .setVideoDecoderFactory(DefaultVideoDecoderFactory(eglBase?.eglBaseContext))
            .setVideoEncoderFactory(
                DefaultVideoEncoderFactory(
                    eglBase?.eglBaseContext,
                    true,
                    true
                )
            )
            .createPeerConnectionFactory()
    }

    fun observeCallState(): Flow<CallEvent> = _callEvents.asSharedFlow()

    suspend fun startCall(contactId: String, callType: String) {
        currentContactId = contactId
        Log.d(TAG, "Starting $callType call to $contactId")

        try {
            createPeerConnection()
            
            // Add local tracks
            if (callType == "video") {
                addVideoTrack()
            }
            addAudioTrack()

            // Create and send offer
            val offerSdp = createOffer()
            val sdpDto = SdpDto("offer", offerSdp)
            socketService.sendCallOffer(contactId, callType, sdpDto)

        } catch (e: Exception) {
            Log.e(TAG, "Error starting call", e)
            _callEvents.emit(CallEvent.Error(e.message ?: "Erro ao iniciar chamada"))
        }
    }

    suspend fun answerCall(contactId: String) {
        currentContactId = contactId
        Log.d(TAG, "Answering call from $contactId")

        try {
            createPeerConnection()
            
            // Answer will be created when we receive the offer
            // For now, just set up the connection

        } catch (e: Exception) {
            Log.e(TAG, "Error answering call", e)
            _callEvents.emit(CallEvent.Error(e.message ?: "Erro ao atender chamada"))
        }
    }

    fun endCall(contactId: String) {
        Log.d(TAG, "Ending call with $contactId")
        socketService.sendEndCall(contactId)
        cleanup()
    }

    fun setMicEnabled(enabled: Boolean) {
        localAudioTrack?.setEnabled(enabled)
        Log.d(TAG, "Mic ${if (enabled) "enabled" else "disabled"}")
    }

    fun setCameraEnabled(enabled: Boolean) {
        localVideoTrack?.setEnabled(enabled)
        Log.d(TAG, "Camera ${if (enabled) "enabled" else "disabled"}")
    }

    fun startScreenShare() {
        Log.d(TAG, "Starting screen share")
        // Requires MediaProjection - will be implemented in CallService
    }

    fun stopScreenShare() {
        Log.d(TAG, "Stopping screen share")
    }

    private fun createPeerConnection() {
        val iceServers = listOf(
            PeerConnection.IceServer.builder("stun:stun.l.google.com:19302").createIceServer(),
            PeerConnection.IceServer.builder("stun:stun1.l.google.com:19302").createIceServer(),
            PeerConnection.IceServer.builder("turn:openrelay.metered.ca:80")
                .setUsername("openrelayproject")
                .setPassword("openrelayproject")
                .createIceServer()
        )

        val config = PeerConnection.RTCConfiguration(iceServers).apply {
            sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
            continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
        }

        peerConnection = peerConnectionFactory?.createPeerConnection(
            config,
            object : PeerConnection.Observer {
                override fun onIceCandidate(candidate: IceCandidate?) {
                    candidate?.let {
                        Log.d(TAG, "ICE candidate: ${it.sdp}")
                        currentContactId?.let { contactId ->
                            val iceDto = IceCandidateDto(it.sdp, it.sdpMid, it.sdpMLineIndex)
                            socketService.sendIceCandidate(contactId, iceDto)
                        }
                    }
                }

                override fun onIceConnectionChange(state: PeerConnection.IceConnectionState?) {
                    Log.d(TAG, "ICE connection state: $state")
                    when (state) {
                        PeerConnection.IceConnectionState.CONNECTED -> {
                            kotlinx.coroutines.runBlocking {
                                _callEvents.emit(CallEvent.Connected)
                            }
                        }
                        PeerConnection.IceConnectionState.DISCONNECTED,
                        PeerConnection.IceConnectionState.FAILED -> {
                            kotlinx.coroutines.runBlocking {
                                _callEvents.emit(CallEvent.Ended)
                            }
                        }
                        else -> {}
                    }
                }

                override fun onAddStream(stream: MediaStream?) {
                    Log.d(TAG, "Remote stream added")
                }

                override fun onTrack(transceiver: RtpTransceiver?) {
                    Log.d(TAG, "Track received: ${transceiver?.receiver?.track()?.kind()}")
                }

                override fun onSignalingChange(state: PeerConnection.SignalingState?) {}
                override fun onIceConnectionReceivingChange(receiving: Boolean) {}
                override fun onIceGatheringChange(state: PeerConnection.IceGatheringState?) {}
                override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>?) {}
                override fun onRemoveStream(stream: MediaStream?) {}
                override fun onDataChannel(channel: DataChannel?) {}
                override fun onRenegotiationNeeded() {}
            }
        )
    }

    private fun addAudioTrack() {
        val audioConstraints = MediaConstraints()
        val audioSource = peerConnectionFactory?.createAudioSource(audioConstraints)
        localAudioTrack = peerConnectionFactory?.createAudioTrack("audio0", audioSource)
        
        peerConnection?.addTrack(localAudioTrack, listOf("stream0"))
        Log.d(TAG, "Audio track added")
    }

    private fun addVideoTrack() {
        videoCapturer = createCameraCapturer()
        
        val surfaceTextureHelper = SurfaceTextureHelper.create(
            "CaptureThread",
            eglBase?.eglBaseContext
        )
        
        val videoSource = peerConnectionFactory?.createVideoSource(videoCapturer?.isScreencast == true)
        videoCapturer?.initialize(surfaceTextureHelper, context, videoSource?.capturerObserver)
        videoCapturer?.startCapture(1280, 720, 30)
        
        localVideoTrack = peerConnectionFactory?.createVideoTrack("video0", videoSource)
        peerConnection?.addTrack(localVideoTrack, listOf("stream0"))
        Log.d(TAG, "Video track added")
    }

    private fun createCameraCapturer(): VideoCapturer? {
        val cameraEnumerator = Camera2Enumerator(context)
        
        // Try front camera first
        for (deviceName in cameraEnumerator.deviceNames) {
            if (cameraEnumerator.isFrontFacing(deviceName)) {
                return cameraEnumerator.createCapturer(deviceName, null)
            }
        }
        
        // Fallback to back camera
        for (deviceName in cameraEnumerator.deviceNames) {
            if (cameraEnumerator.isBackFacing(deviceName)) {
                return cameraEnumerator.createCapturer(deviceName, null)
            }
        }
        
        return null
    }

    private suspend fun createOffer(): String {
        val constraints = MediaConstraints().apply {
            mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveAudio", "true"))
            mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveVideo", "true"))
        }

        return kotlinx.coroutines.suspendCancellableCoroutine { continuation ->
            peerConnection?.createOffer(object : SdpObserver {
                override fun onCreateSuccess(sdp: SessionDescription?) {
                    sdp?.let {
                        peerConnection?.setLocalDescription(object : SdpObserver {
                            override fun onSetSuccess() {
                                continuation.resumeWith(Result.success(it.description))
                            }
                            override fun onSetFailure(error: String?) {
                                continuation.resumeWith(Result.failure(Exception(error)))
                            }
                            override fun onCreateSuccess(sdp: SessionDescription?) {}
                            override fun onCreateFailure(error: String?) {}
                        }, it)
                    }
                }
                override fun onCreateFailure(error: String?) {
                    continuation.resumeWith(Result.failure(Exception(error)))
                }
                override fun onSetSuccess() {}
                override fun onSetFailure(error: String?) {}
            }, constraints)
        }
    }

    private fun cleanup() {
        videoCapturer?.stopCapture()
        videoCapturer?.dispose()
        videoCapturer = null
        
        localAudioTrack?.dispose()
        localAudioTrack = null
        
        localVideoTrack?.dispose()
        localVideoTrack = null
        
        peerConnection?.close()
        peerConnection = null
        
        currentContactId = null
        Log.d(TAG, "Call cleaned up")
    }
}
