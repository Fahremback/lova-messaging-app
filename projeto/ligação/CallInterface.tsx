import React, { useState, useEffect, useRef } from 'react';
import { Contact, User } from '../types';
import {
    Mic, MicOff, Video, VideoOff, PhoneOff,
    MoreVertical, User as UserIcon, MonitorUp,
    Lock, Minus, Square, X, ChevronDown, Smile, Hand, UserPlus, MessageSquare,
    Check, Search, SendHorizontal, Paperclip, Clapperboard, Youtube, FileVideo, Music, Play, Maximize2, Link as LinkIcon, Grid,
    Pause, Volume2, VolumeX, Minimize, Wifi, WifiOff
} from 'lucide-react';
import { format } from 'date-fns';
import { mediaStreamingService, ReceivedMedia } from '../services/mediaStreaming';

interface CallInterfaceProps {
    contact: Contact;
    currentUser: User;
    callType: 'voice' | 'video';
    onEndCall: () => void;
    incomingOffer?: RTCSessionDescriptionInit; // If present, this is an incoming call
}

// Mock Device Lists
const AUDIO_DEVICES = ['Padrão - Microfone (Realtek Audio)', 'Microfone (NVIDIA Broadcast)', 'Headset (Logitech G)'];
const VIDEO_DEVICES = ['Padrão - Câmera Integrada', 'OBS Virtual Camera', 'NVIDIA Broadcast'];

// Removed MOCK_VIDEOS. Populate this from YouTube API if needed.
const MOCK_VIDEOS: any[] = [];

// Helper for SDP Munging (High-Fidelity Audio)
const setMediaBitrate = (sdp: string, bitrate: number = 256000) => {
    // Force stereo, high bitrate and Forward Error Correction (FEC)
    return sdp.replace(/a=fmtp:111 ((?:(?! stereo=1).)*)\r\n/g,
        'a=fmtp:111 $1;stereo=1;sprop-stereo=1;maxaveragebitrate=' + bitrate + ';useinbandfec=1\r\n');
};

const CustomVideoPlayer = ({ src }: { src: string }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showControls, setShowControls] = useState(true);
    const controlsTimeoutRef = useRef<number | null>(null);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const updateTime = () => {
            setCurrentTime(video.currentTime);
            setProgress((video.currentTime / video.duration) * 100);
        };

        const updateDuration = () => setDuration(video.duration);
        const onPlay = () => setIsPlaying(true);
        const onPause = () => setIsPlaying(false);

        video.addEventListener('timeupdate', updateTime);
        video.addEventListener('loadedmetadata', updateDuration);
        video.addEventListener('play', onPlay);
        video.addEventListener('pause', onPause);

        // Auto play on mount
        video.play().catch(() => { });

        return () => {
            video.removeEventListener('timeupdate', updateTime);
            video.removeEventListener('loadedmetadata', updateDuration);
            video.removeEventListener('play', onPlay);
            video.removeEventListener('pause', onPause);
        };
    }, [src]);

    const handleMouseMove = () => {
        setShowControls(true);
        if (controlsTimeoutRef.current) window.clearTimeout(controlsTimeoutRef.current);
        if (isPlaying) {
            controlsTimeoutRef.current = window.setTimeout(() => setShowControls(false), 2000);
        }
    };

    const togglePlay = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (videoRef.current) {
            if (isPlaying) videoRef.current.pause();
            else videoRef.current.play();
        }
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        e.stopPropagation();
        const val = Number(e.target.value);
        if (videoRef.current) {
            videoRef.current.currentTime = (val / 100) * videoRef.current.duration;
            setProgress(val);
        }
    };

    const toggleMute = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (videoRef.current) {
            videoRef.current.muted = !isMuted;
            setIsMuted(!isMuted);
        }
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        e.stopPropagation();
        const val = Number(e.target.value);
        if (videoRef.current) {
            videoRef.current.volume = val;
            setVolume(val);
            setIsMuted(val === 0);
        }
    };

    const toggleFullscreen = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!containerRef.current) return;

        if (!document.fullscreenElement) {
            containerRef.current.requestFullscreen();
            setIsFullscreen(true);
        } else {
            document.exitFullscreen();
            setIsFullscreen(false);
        }
    };

    const formatTime = (time: number) => {
        if (!time || isNaN(time)) return "00:00";
        const mins = Math.floor(time / 60);
        const secs = Math.floor(time % 60);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div
            ref={containerRef}
            className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden group select-none rounded-lg"
            onMouseMove={handleMouseMove}
            onClick={() => { if (showControls) togglePlay(); }}
            onDoubleClick={toggleFullscreen}
        >
            <video
                ref={videoRef}
                src={src}
                className="w-full h-full object-contain pointer-events-none"
            />

            {/* Center Play Button Animation */}
            {!isPlaying && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/20 pointer-events-none z-10 animate-in fade-in duration-300">
                    <div className="bg-white/10 backdrop-blur-md p-6 rounded-full border border-white/20 shadow-2xl transform transition-transform hover:scale-110">
                        <Play size={40} fill="white" className="text-white ml-2" />
                    </div>
                </div>
            )}

            {/* Controls Bar */}
            <div
                className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent pt-12 pb-4 px-6 transition-all duration-300 z-20 ${showControls || !isPlaying ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Progress Bar */}
                <div className="group/progress relative h-1.5 w-full bg-white/20 rounded-full cursor-pointer mb-4 flex items-center">
                    <div className="absolute h-full bg-[#00a884] rounded-full" style={{ width: `${progress}%` }}></div>
                    <div className="absolute h-3.5 w-3.5 bg-white rounded-full shadow opacity-0 group-hover/progress:opacity-100 transition-opacity transform scale-0 group-hover/progress:scale-100 duration-200" style={{ left: `${progress}%`, transform: 'translateX(-50%)' }}></div>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={progress}
                        onChange={handleSeek}
                        className="absolute w-full h-full opacity-0 cursor-pointer z-10"
                    />
                </div>

                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-5">
                        <button onClick={togglePlay} className="text-white hover:text-[#00a884] transition transform hover:scale-110">
                            {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
                        </button>

                        <div className="flex items-center gap-3 group/vol">
                            <button onClick={toggleMute} className="text-white hover:text-[#00a884] transition">
                                {isMuted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
                            </button>
                            <div className="w-0 overflow-hidden group-hover/vol:w-24 transition-all duration-300 flex items-center">
                                <input
                                    type="range"
                                    min="0"
                                    max="1"
                                    step="0.05"
                                    value={isMuted ? 0 : volume}
                                    onChange={handleVolumeChange}
                                    className="w-20 h-1 accent-[#00a884] bg-white/20 cursor-pointer rounded-full appearance-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white"
                                />
                            </div>
                        </div>

                        <div className="text-xs text-white/90 font-medium font-mono tracking-wide">
                            {formatTime(currentTime)} / {formatTime(duration)}
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button onClick={toggleFullscreen} className="text-white hover:text-[#00a884] transition transform hover:scale-110">
                            {isFullscreen ? <Minimize size={20} /> : <Maximize2 size={20} />}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export const CallInterface: React.FC<CallInterfaceProps> = ({
    contact,
    currentUser,
    callType,
    onEndCall,
    incomingOffer
}) => {
    // Call State
    // Start as 'calling'. Real app should update to 'ringing'/'connected' via Socket events.
    const [callStatus, setCallStatus] = useState<'calling' | 'ringing' | 'connected'>('calling');
    const [duration, setDuration] = useState(0);
    const [isMinimized, setIsMinimized] = useState(false);

    // Media Controls State
    const [isMicOn, setIsMicOn] = useState(true);
    const [isCameraOn, setIsCameraOn] = useState(callType === 'video');
    const [activeMic, setActiveMic] = useState(AUDIO_DEVICES[0]);
    const [activeCam, setActiveCam] = useState(VIDEO_DEVICES[0]);

    // Menus & Overlays State
    const [showMicMenu, setShowMicMenu] = useState(false);
    const [showCamMenu, setShowCamMenu] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [showChat, setShowChat] = useState(false);
    const [showAddParticipant, setShowAddParticipant] = useState(false);
    const [showMediaMenu, setShowMediaMenu] = useState(false);
    const [showYoutubeInput, setShowYoutubeInput] = useState(false);

    // Youtube Feature State
    const [youtubeTab, setYoutubeTab] = useState<'search' | 'link'>('search');
    const [youtubeSearchQuery, setYoutubeSearchQuery] = useState('');

    // Feature State
    const [isHandRaised, setIsHandRaised] = useState(false);
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
    const [floatingEmojis, setFloatingEmojis] = useState<{ id: number, char: string, left: number }[]>([]);

    // Remote Screen Share State
    const [remoteScreenStream, setRemoteScreenStream] = useState<MediaStream | null>(null);
    const [isViewingRemoteScreen, setIsViewingRemoteScreen] = useState(false);
    const [showScreenQualityMenu, setShowScreenQualityMenu] = useState(false);
    const [viewerResolution, setViewerResolution] = useState<'1080p' | '720p' | '480p' | '360p'>('720p');
    const [viewerFps, setViewerFps] = useState<60 | 30 | 15>(30);
    const remoteScreenRef = useRef<HTMLVideoElement>(null);
    const screenSenderRef = useRef<RTCRtpSender | null>(null);

    // Media Sharing State
    const [sharedMedia, setSharedMedia] = useState<{ type: 'youtube' | 'local_video' | 'local_audio', src: string, name?: string, mediaId?: string } | null>(null);
    const [youtubeUrlInput, setYoutubeUrlInput] = useState('');

    // Media Streaming State
    const [transferProgress, setTransferProgress] = useState<number>(0);
    const [downloadProgress, setDownloadProgress] = useState<number>(0);
    const [connectionQuality, setConnectionQuality] = useState<'high' | 'medium' | 'low'>('high');
    const [isMediaTransferring, setIsMediaTransferring] = useState(false);
    const [receivedMedia, setReceivedMedia] = useState<ReceivedMedia | null>(null);

    // Refs
    const screenVideoRef = useRef<HTMLVideoElement>(null);
    const chatEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // --- Effects ---

    // --- WebRTC Logic ---
    const peerConnection = useRef<RTCPeerConnection | null>(null);
    const localStream = useRef<MediaStream | null>(null);
    const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
    const remoteVideoRef = useRef<HTMLVideoElement>(null);
    const remoteAudioRef = useRef<HTMLAudioElement>(null);
    const [audioLevel, setAudioLevel] = useState(0); // For visualizer
    const cleanupTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const expectingScreenShareRef = useRef(false); // Flag to track if we are expecting a screen share track
    const didInitRef = useRef(false); // Guard to prevent double initialization in StrictMode

    useEffect(() => {
        // Guard against double initialization (React 18 StrictMode)
        if (didInitRef.current) {
            console.log('📞 Call already initialized, skipping...');
            return;
        }
        didInitRef.current = true;
        const initCall = async () => {
            const { socketService } = await import('../services/socket');

            // 1. Get Local Media - Try video+audio first, fallback to audio-only
            let stream: MediaStream | null = null;

            try {
                // First try with requested media type
                // HIGH FIDELITY AUDIO CONSTRAINTS (From 'Projeto')
                // Disabled processing for cleaner audio (assuming headset/good mic)
                const audioConstraints = {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                    googEchoCancellation: false,
                    googNoiseSuppression: false,
                    googAutoGainControl: false,
                    googHighpassFilter: false,
                    googTypingNoiseDetection: false,
                    googAudioMirroring: false,
                    sampleRate: 48000,
                    sampleSize: 16,
                    channelCount: 2,
                    latency: 0
                };

                if (callType === 'video') {
                    stream = await navigator.mediaDevices.getUserMedia({
                        video: { width: 1280, height: 720, frameRate: 30 },
                        audio: audioConstraints
                    });
                } else {
                    // Audio only call
                    stream = await navigator.mediaDevices.getUserMedia({
                        video: false,
                        audio: audioConstraints
                    });
                }
            } catch (err) {
                console.warn("Media access failed, continuing without local media:", err);
                // Fallback: Continue without local media (Receive only / Silent)
                stream = new MediaStream(); // Empty stream
                setIsMicOn(false);
                setIsCameraOn(false);
                // Optional: Alert user but don't close call
                // alert("Dispositivos não encontrados. Você poderá ouvir e ver, mas não será ouvido/visto.");
            }

            localStream.current = stream;

            // 2. Create PeerConnection
            const pc = new RTCPeerConnection({
                iceServers: [
                    // Google STUN (Reliable)
                    { urls: 'stun:stun.l.google.com:19302' },
                    { urls: 'stun:stun1.l.google.com:19302' },
                    { urls: 'stun:stun2.l.google.com:19302' },
                    { urls: 'stun:stun3.l.google.com:19302' },

                    // OpenRelay (Free TURN - Metered.ca)
                    // NOTE: These are community keys. For production, sign up at metered.ca for your own free keys.
                    {
                        urls: "turn:openrelay.metered.ca:80",
                        username: "openrelayproject",
                        credential: "openrelayproject",
                    },
                    {
                        urls: "turn:openrelay.metered.ca:443",
                        username: "openrelayproject",
                        credential: "openrelayproject",
                    },
                    {
                        urls: "turn:openrelay.metered.ca:443?transport=tcp",
                        username: "openrelayproject",
                        credential: "openrelayproject",
                    }
                ]
            });
            peerConnection.current = pc;

            // FIX: Initialize DataChannel using specific initiator flag
            // Outgoing call = Initiator = True
            // Incoming call = Receiver = False
            const isInitiator = callType === 'audio' || callType === 'video'; // Simplified check, better relies on context

            // If we are creating the offer, we are the initiator of the *connection*
            // But wait... initCall is used for both? No, initCall is mostly for setup.
            // Let's check how initCall is used. 
            // It's called in useEffect, and inside it handles "outgoing" vs "incoming" (waiting for offer).
            // Actually, initCall runs on mount. 
            // We need to know if we are the caller or callee HERE.

            // Re-evaluating based on user code context:
            // "Outgoing" logic is lines 523+ (creates offer)
            // "Incoming" logic is lines 427+ (handles incoming offer)

            // We can init with false here, and let the specific flow handle it? 
            // OR pass a param to initCall.
            // Let's pass 'true' here as default, but we need to rely on the actual role.

            // Better approach: Init with true (default) if we are starting.
            // Actually, createDataChannel needs to happen before negotiation.
            // If this component is mounted, are we always the caller?
            // No, IncomingCallModal mounts this component too? 
            // Yes, checking App.tsx or parent would confirm.

            // Assuming the `contact` prop implies we started it OR we accepted it.
            // If `isIncoming` prop (which doesn't exist here but maybe in context)...

            // Let's look at how the socket events are handled. 
            // The socket 'call_offer' listener is already active in the SERVICE.
            // When this component mounts, the call is already "accepted" or "started".

            // Correct Logic:
            // If we are making an outgoing call (we emit call_offer), we should create the channel.
            // If we received a call (we emit call_answer), we should NOT create it.

            // We can check `window.isCaller` if we set it? No.
            // Let's handle it by passing a prop or checking state.
            // For now, let's assume if we are creating the offer (line 524), we are initiator.

            // FIX: We need to move initialize() to where we know our role.
            // BUT the user said "before createOffer/createAnswer".

            // Refactoring: 
            // 1. Remove initialize from here (generic spot).
            // 2. Call initialize(pc, true) in the "Outgoing" block (line 524).
            // 3. Call initialize(pc, false) in the "Incoming" block (line 442 - handleIncomingCall).

            // Wait, the user said "Move initialization of mediaStreamingService to initCall".
            // If I put it here, I don't know yet.

            // Let's look at lines 523 (Outgoing) and 427 (Incoming).
            // We can pass `isInitiator` to `initCall`? No, `initCall` is triggered by useEffect.

            // Alternative: Check if we have an `offer` in the navigation state or props?
            // Usually "Outgoing" calls start immediately. "Incoming" wait for signal?

            // Looking at the code:
            // Line 523: `if (contact.id) { ... }` - this looks like it handles both?
            // Actually, there is logic: `if (incomingCall) ...` inside initCall?
            // No, `incomingCall` is a state or prop? 

            // Let's find where `incomingCall` is defined. 
            // It's not in the visible scope of `initCall`.

            // Let's assume we can determine it.
            // If `contact` is passed, and we are mounting...

            // Let's look at the `useEffect` again.
            // It seems `initCall` sets up `pc`.
            // Then it checks `if (isIncomingCall)`. Wait, I don't see `isIncomingCall` variable in the standard slice.

            // PROPOSAL:
            // Passed `isIncoming` prop to CallInterface? 

            // Let's look at `IncomingCallModal.tsx` (not visible but inferred).
            // It likely renders `CallInterface`.

            // Safest bet based on User Request:
            // "Caller (quem faz createOffer) cria o canal. Callee (quem responde) não cria".

            // I will remove the `mediaStreamingService.initialize(...)` from the generic spot I added it to in step 123 (approx line 373).
            // And insert it in the specific branches.

            // REMOVING from shared scope (reverting previous change partially)
            // mediaStreamingService.initialize(pc); 

            // I will modify the previous replacement to REMOVE it, and add it to the branches.

            // Add local tracks to PC (if any)
            if (stream) {
                stream.getTracks().forEach(track => {
                    pc.addTrack(track, stream!);
                });
            }

            // Handle Remote Stream
            pc.ontrack = (event) => {
                // FIX: Use streams[0] or create new stream from track. 
                // Previous code failed because event.streams is an array.
                const stream = event.streams?.[0] ?? new MediaStream([event.track]);
                const track = event.track;

                console.log('🎬 Received remote track:', track.kind, track.id);

                if (track.kind === 'audio') {
                    console.log('🔊 Remote audio track received');
                    setRemoteStream(stream);

                    // Update persistent audio ref safely
                    if (remoteAudioRef.current) {
                        // Only update if stream changed to avoid AbortError/Replay
                        if (remoteAudioRef.current.srcObject !== stream) {
                            remoteAudioRef.current.srcObject = stream;
                            remoteAudioRef.current.play().catch(e => {
                                if (e.name !== 'AbortError') console.error('Error auto-playing audio:', e);
                            });
                        }
                    }
                }

                if (track.kind === 'video') {
                    // Check if this is a screen share track
                    // Robust check: Label OR if we received the explicit signal
                    const isScreenShare = expectingScreenShareRef.current ||
                        track.label.toLowerCase().includes('screen') ||
                        track.label.toLowerCase().includes('window') ||
                        track.label.toLowerCase().includes('display');

                    if (isScreenShare) {
                        console.log('📺 Attaching screen share stream (Ref/Label matched)');
                        setRemoteScreenStream(stream);
                        setIsViewingRemoteScreen(true);
                        expectingScreenShareRef.current = false; // Reset flag

                        if (remoteScreenRef.current) {
                            remoteScreenRef.current.srcObject = stream;
                        }
                    } else {
                        // Regular video call track
                        console.log('📹 Attaching video stream');
                        setRemoteStream(stream);
                        if (remoteVideoRef.current) {
                            remoteVideoRef.current.srcObject = stream;
                        }
                        setCallStatus('connected');
                    }
                }
            };

            // Handle ICE Candidates
            pc.onicecandidate = (event) => {
                if (event.candidate) {
                    socketService.emit('ice_candidate', {
                        to: contact.id,
                        candidate: event.candidate
                    });
                }
            };

            // 3. Signaling Logic

            socketService.on('call_answer', async (data: { answer: any }) => {
                if (pc.signalingState === 'have-local-offer') {
                    await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
                    setCallStatus('connected');
                }
            });

            socketService.on('ice_candidate', async (data: { candidate: any }) => {
                if (pc.remoteDescription) {
                    await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
                }
            });

            // LISTEN FOR CALL END
            socketService.on('end_call', () => {
                console.log('📞 Call ended by remote peer');
                onEndCall();
            });

            // Handle re-negotiation offers (for screen share, adding tracks mid-call)
            socketService.on('call_offer', async (data: { offer: RTCSessionDescriptionInit, isRenegotiation?: boolean }) => {
                // If we receive an offer while active, it's renegotiation
                if (pc.signalingState === 'stable' || data.isRenegotiation) {
                    console.log('📺 Received re-negotiation offer for new tracks');

                    // FIX: Mark that next video track is screen share BEFORE setRemoteDescription
                    // This prevents race condition where track arrives before signal
                    if (data.isRenegotiation) {
                        expectingScreenShareRef.current = true;
                    }

                    try {
                        await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
                        const answer = await pc.createAnswer();

                        // SDP Munging for Answer
                        if (answer.sdp) {
                            answer.sdp = setMediaBitrate(answer.sdp);
                        }

                        await pc.setLocalDescription(answer);
                        socketService.emit('call_answer', {
                            to: contact.id,
                            answer: answer
                        });
                    } catch (err) {
                        console.error('Failed to handle re-negotiation:', err);
                    }
                }
            });

            // Screen share signaling
            socketService.on('screen_share_started', (data: { hasAudio: boolean }) => {
                console.log('📺 Remote screen share started (signaling), hasAudio:', data.hasAudio);
                // Set flag so next video track is treated as screen share
                expectingScreenShareRef.current = true;
            });

            socketService.on('screen_share_stopped', () => {
                console.log('📺 Remote screen share stopped');
                setIsViewingRemoteScreen(false);
                setRemoteScreenStream(null);
            });

            // Handle quality change request from viewer
            socketService.on('screen_quality_request', async (data: { width: number, height: number, frameRate: number }) => {
                console.log('🎚️ Quality request received:', data);
                // Apply constraints to the screen track if we're sharing
                if (screenSenderRef.current) {
                    const track = screenSenderRef.current.track;
                    if (track) {
                        try {
                            await track.applyConstraints({
                                width: { ideal: data.width },
                                height: { ideal: data.height },
                                frameRate: { ideal: data.frameRate }
                            });
                            console.log('🎚️ Applied quality constraints');
                        } catch (err) {
                            console.warn('Could not apply quality constraints:', err);
                        }
                    }
                }
            });

            // --- Media Sharing Signaling ---

            // Receive shared media from remote (YouTube or file info)
            socketService.on('share_media', (data: { type: 'youtube' | 'local_video' | 'local_audio', src?: string, name?: string, videoId?: string }) => {
                console.log('🎬 Received shared media:', data.type);

                if (data.type === 'youtube' && data.videoId) {
                    // Build YouTube embed URL
                    let origin = '';
                    if (typeof window !== 'undefined') {
                        origin = window.location.origin;
                    }
                    setSharedMedia({
                        type: 'youtube',
                        src: `https://www.youtube.com/embed/${data.videoId}?autoplay=1&enablejsapi=1&origin=${encodeURIComponent(origin)}`,
                        name: data.name || 'YouTube'
                    });
                } else if (data.src) {
                    // For local files, the actual data comes via DataChannel
                    // This is just a notification that sharing started
                    setIsMediaTransferring(true);
                }
            });

            // Receive stop media signal from remote
            socketService.on('stop_media', () => {
                console.log('⏹️ Remote stopped sharing media');
                setSharedMedia(null);
                setIsMediaTransferring(false);
                setTransferProgress(0);
                setDownloadProgress(0);
            });

            // Handle call direction
            if (incomingOffer) {
                // This is an INCOMING call - we need to answer the offer
                console.log('📞 Answering incoming call...');
                setCallStatus('ringing');

                // We are the receiver, so we don't create the channel
                mediaStreamingService.initialize(pc, false);

                (async () => {
                    try {
                        await pc.setRemoteDescription(new RTCSessionDescription(incomingOffer));
                        const answer = await pc.createAnswer();

                        // SDP Munging for Answer
                        if (answer.sdp) {
                            answer.sdp = setMediaBitrate(answer.sdp);
                            console.log('✅ Answer SDP Modified for High-Fidelity Audio');
                        }

                        await pc.setLocalDescription(answer);

                        socketService.emit('call_answer', {
                            to: contact.id,
                            answer: answer
                        });

                        setCallStatus('connected');
                    } catch (e) {
                        console.error("Error answering call", e);
                    }
                })();

            } else {
                // This is an OUTGOING call - we create the offer
                console.log('📞 Making outgoing call...');

                // We are the initiator, so we create the channel
                mediaStreamingService.initialize(pc, true);

                (async () => {
                    try {
                        const offer = await pc.createOffer({
                            offerToReceiveAudio: true,
                            offerToReceiveVideo: callType === 'video'
                        });

                        // SDP Munging for Offer
                        if (offer.sdp) {
                            offer.sdp = setMediaBitrate(offer.sdp);
                            console.log('✅ SDP Modified for High-Fidelity Audio');
                        }

                        await pc.setLocalDescription(offer);
                        socketService.emit('call_offer', {
                            to: contact.id,
                            offer: offer,
                            callerId: currentUser.id
                        });
                    } catch (e) {
                        console.error("Error creating offer", e);
                    }
                })();
            }
        };

        // Clear any pending cleanup from strict mode unmount
        if (cleanupTimeoutRef.current) {
            clearTimeout(cleanupTimeoutRef.current);
            cleanupTimeoutRef.current = null;
        }

        initCall();

        return () => {
            // Immediate cleanup to ensure no lingering listeners blocking subsequent calls

            // Cleanup Media Streams
            if (localStream.current) {
                localStream.current.getTracks().forEach(t => t.stop());
            }

            // FIX: Also stop screen share tracks on hangup
            // This was only happening in "Stop Sharing", not on call end
            // screenStream is state, so we access it directly here
            // Note: This runs in cleanup, screenStream might be stale but tracks will be stopped
            peerConnection.current?.getSenders().forEach(sender => {
                if (sender.track?.kind === 'video' && sender.track.label.toLowerCase().includes('screen')) {
                    sender.track.stop();
                }
            });

            peerConnection.current?.close();

            // Cleanup media streaming service
            mediaStreamingService.cleanup();

            // Cleanup Socket Listeners
            import('../services/socket').then(({ socketService }) => {
                socketService.off('call_answer');
                socketService.off('ice_candidate');
                socketService.off('call_offer');
                socketService.off('end_call');
                socketService.off('screen_share_started');
                socketService.off('screen_share_stopped');
                socketService.off('screen_quality_request');
                socketService.off('share_media');
                socketService.off('stop_media');

                // NOTE: Do NOT emit 'end_call' here automatically.
                // In Strict Mode (React 18), this runs immediately on mount/unmount cycle,
                // killing the call before it starts.
                // Rely on the explicit "End Call" button or 'disconnect' events.
                // socketService.emit('end_call', { to: contact.id });
            });
        };
    }, []); // Run once on mount

    // Initialize media streaming service when peer connection is ready
    useEffect(() => {
        // LISTENERS ONLY - Initialization moved to initCall

        // Listen for upload progress (sender)
        const onUploadProgress = (data: { mediaId: string, progress: number }) => {
            setTransferProgress(data.progress);
        };

        // Listen for download progress (receiver)
        const onTransferProgress = (data: { mediaId: string, progress: number }) => {
            setDownloadProgress(data.progress);
        };

        // Listen for quality changes
        const onQualityChanged = (data: { quality: 'high' | 'medium' | 'low' }) => {
            setConnectionQuality(data.quality);
        };

        // Listen for incoming media
        const onMediaStarted = (data: any) => {
            setIsMediaTransferring(true);
        };

        // Listen for media ready (fully received)
        const onMediaReady = (data: { mediaId: string, name: string, type: string, url: string }) => {
            setIsMediaTransferring(false);
            setSharedMedia({
                type: data.type === 'video' ? 'local_video' : 'local_audio',
                src: data.url,
                name: data.name,
                mediaId: data.mediaId
            });
        };

        // Listen for media stopped
        const onMediaStopped = () => {
            setSharedMedia(null);
            setTransferProgress(0);
            setDownloadProgress(0);
        };

        // Listen for errors
        const onUploadError = (error: any) => {
            console.error("Media upload error:", error);
            setIsMediaTransferring(false);
            setTransferProgress(0);
            alert("Erro ao enviar mídia. Tente novamente.");
        };

        mediaStreamingService.on('uploadProgress', onUploadProgress);
        mediaStreamingService.on('transferProgress', onTransferProgress);
        mediaStreamingService.on('qualityChanged', onQualityChanged);
        mediaStreamingService.on('mediaStarted', onMediaStarted);
        mediaStreamingService.on('mediaReady', onMediaReady);
        mediaStreamingService.on('mediaStopped', onMediaStopped);
        mediaStreamingService.on('uploadError', onUploadError); // Custom event if you implement it

        return () => {
            mediaStreamingService.off('uploadProgress', onUploadProgress);
            mediaStreamingService.off('transferProgress', onTransferProgress);
            mediaStreamingService.off('qualityChanged', onQualityChanged);
            mediaStreamingService.off('mediaStarted', onMediaStarted);
            mediaStreamingService.off('mediaReady', onMediaReady);
            mediaStreamingService.off('mediaStopped', onMediaStopped);
            mediaStreamingService.off('uploadError', onUploadError);
        };
    }, []);

    // Timer logic (kept from original)
    useEffect(() => {
        let interval: number;
        if (callStatus === 'connected') {
            interval = window.setInterval(() => setDuration(prev => prev + 1), 1000);
        }
        return () => clearInterval(interval);
    }, [callStatus]);

    // Screen Share Stream Handling (local)
    useEffect(() => {
        if (screenVideoRef.current && screenStream) {
            screenVideoRef.current.srcObject = screenStream;
        }
    }, [screenStream]);

    // FIX: Re-attach remote screen share stream when it changes or component mounts
    // This prevents black screen when video element mounts after ontrack fires
    useEffect(() => {
        if (remoteScreenRef.current && remoteScreenStream) {
            remoteScreenRef.current.srcObject = remoteScreenStream;
            remoteScreenRef.current.muted = true; // Avoid autoplay blocked
            remoteScreenRef.current.play().catch(() => { });
        }
    }, [remoteScreenStream, isViewingRemoteScreen]);

    // Re-attach remote stream when component updates or stream changes
    useEffect(() => {
        if (remoteStream) {
            if (remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = remoteStream;
                remoteVideoRef.current.play().catch(e => console.warn('Remote video autoplay failed:', e));
            }
            if (remoteAudioRef.current) {
                remoteAudioRef.current.srcObject = remoteStream;
                remoteAudioRef.current.play().catch(e => console.warn('Remote audio autoplay failed:', e));

                // Audio Visualizer Logic
                try {
                    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
                    const analyser = audioContext.createAnalyser();
                    analyser.fftSize = 256;

                    if (remoteStream && remoteStream.getAudioTracks().length > 0) {
                        try {
                            // Fix for "MediaStream has no audio track" (visualizer error)
                            // Only create source if track exists
                            const source = audioContext.createMediaStreamSource(remoteStream);
                            source.connect(analyser);

                            // NOTE: Do NOT connect to destination here if you want to avoid loopback/echo 
                            // (unless you are muting the <audio> element and doing all audio via WebAudio)
                            // source.connect(audioContext.destination); 
                        } catch (e) {
                            console.warn("Visualizer failed to connect:", e);
                        }
                    }
                    const dataArray = new Uint8Array(analyser.frequencyBinCount);

                    const updateVisualizer = () => {
                        if (!remoteAudioRef.current) return;
                        analyser.getByteFrequencyData(dataArray);
                        const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
                        setAudioLevel(average);
                        requestAnimationFrame(updateVisualizer);
                    };
                    updateVisualizer();
                } catch (e) {
                    console.error("Error initializing audio visualizer:", e);
                }
            }
        }
    }, [remoteStream, callStatus, isScreenSharing, isViewingRemoteScreen]);

    // --- Actions ---

    // Toggle microphone mute (actually disables the audio track)
    const toggleMute = () => {
        if (localStream.current) {
            const audioTracks = localStream.current.getAudioTracks();
            audioTracks.forEach(track => {
                track.enabled = !isMicOn; // If mic is ON, we're turning it OFF (enabled=false)
            });
        }
        setIsMicOn(!isMicOn);
    };

    // Toggle camera on/off (actually disables the video track)
    const toggleCamera = () => {
        if (localStream.current) {
            const videoTracks = localStream.current.getVideoTracks();
            videoTracks.forEach(track => {
                track.enabled = !isCameraOn; // If camera is ON, we're turning it OFF (enabled=false)
            });
        }
        setIsCameraOn(!isCameraOn);
    };

    const handleScreenShare = async () => {
        // Stop media share if active
        if (sharedMedia) handleStopMedia();

        if (!isScreenSharing) {
            try {
                // Capture at maximum quality sender's internet can support
                const mediaStream = await navigator.mediaDevices.getDisplayMedia({
                    video: {
                        width: { ideal: 1920, max: 3840 },
                        height: { ideal: 1080, max: 2160 },
                        frameRate: { ideal: 60, max: 60 },
                        // No constraints on bitrate - let WebRTC adapt
                    },
                    audio: true // Include system audio if available
                });

                setScreenStream(mediaStream);
                setIsScreenSharing(true);

                // Add screen track to peer connection
                if (peerConnection.current) {
                    const videoTrack = mediaStream.getVideoTracks()[0];
                    const audioTrack = mediaStream.getAudioTracks()[0];

                    // Add video track
                    const sender = peerConnection.current.addTrack(videoTrack, mediaStream);
                    screenSenderRef.current = sender;

                    // Add audio track if available
                    if (audioTrack) {
                        peerConnection.current.addTrack(audioTrack, mediaStream);
                    }

                    // Re-negotiate connection to send new tracks to remote
                    try {
                        const offer = await peerConnection.current.createOffer();
                        await peerConnection.current.setLocalDescription(offer);

                        import('../services/socket').then(({ socketService }) => {
                            // Send renegotiation offer
                            socketService.emit('call_offer', {
                                to: contact.id,
                                offer: offer,
                                callerId: currentUser.id,
                                isRenegotiation: true
                            });
                            // Also signal screen share started
                            socketService.emit('screen_share_started', {
                                to: contact.id,
                                hasAudio: !!audioTrack
                            });
                        });
                    } catch (err) {
                        console.error('Failed to renegotiate for screen share:', err);
                    }
                }

                // Handle native browser stop button
                mediaStream.getVideoTracks()[0].onended = () => {
                    stopScreenShare();
                };
            } catch (err) {
                console.log("Screen share cancelled or failed", err);
            }
        } else {
            stopScreenShare();
        }
    };

    const stopScreenShare = async () => {
        if (screenStream) {
            screenStream.getTracks().forEach(track => track.stop());
        }

        // Signal to remote peer that screen share stopped BEFORE removing track
        // This ensures the remote creates a black frame/removes element before the track dies
        import('../services/socket').then(({ socketService }) => {
            socketService.emit('screen_share_stopped', {
                to: contact.id
            });
        });

        // Remove screen track from peer connection
        if (peerConnection.current && screenSenderRef.current) {
            try {
                peerConnection.current.removeTrack(screenSenderRef.current);
            } catch (e) {
                console.warn("Error removing track", e);
            }
            screenSenderRef.current = null;
        }

        setScreenStream(null);
        setIsScreenSharing(false);
        setIsViewingRemoteScreen(false); // Ensure we don't see anything weird
        setIsViewingRemoteScreen(false); // Ensure we don't see anything weird
    };

    // DEBUG: Audio test function - fixes play error by using the proper ref
    const debugPlayAudio = () => {
        console.log('🔊 DEBUG: Testing audio playback');
        if (remoteAudioRef.current) {
            console.log('Found remote audio ref');
            const el = remoteAudioRef.current;
            console.log('Audio State:', {
                srcObject: !!el.srcObject,
                muted: el.muted,
                paused: el.paused,
                volume: el.volume,
                readyState: el.readyState
            });

            el.muted = false;
            el.volume = 1.0;
            el.play()
                .then(() => console.log('✅ Audio playback started successfully'))
                .catch(e => console.error('❌ Audio playback failed:', e));
        } else {
            console.warn('❌ No remote audio ref found');
        }
    };

    // Apply viewer quality preferences to incoming screen stream
    const applyViewerQuality = async () => {
        if (!peerConnection.current) return;

        const resolutionMap = {
            '1080p': { width: 1920, height: 1080 },
            '720p': { width: 1280, height: 720 },
            '480p': { width: 854, height: 480 },
            '360p': { width: 640, height: 360 }
        };

        const res = resolutionMap[viewerResolution];

        // Request quality change from sender via socket
        import('../services/socket').then(({ socketService }) => {
            socketService.emit('screen_quality_request', {
                to: contact.id,
                width: res.width,
                height: res.height,
                frameRate: viewerFps
            });
        });

        setShowScreenQualityMenu(false);
    };

    const triggerEmoji = (emoji: string) => {
        // TODO: Implement backend logic here (Emit socket event 'emoji_reaction')
        const id = Date.now();
        const left = Math.random() * 80 + 10; // Random position between 10% and 90%
        setFloatingEmojis(prev => [...prev, { id, char: emoji, left }]);
        setShowEmojiPicker(false);

        // Remove after animation
        setTimeout(() => {
            setFloatingEmojis(prev => prev.filter(e => e.id !== id));
        }, 2000);
    };

    // --- Media Sharing Logic ---

    const getYoutubeEmbedId = (url: string) => {
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
        const match = url.match(regExp);
        return (match && match[2].length === 11) ? match[2] : null;
    };

    const playYoutubeVideo = async (videoId: string, title?: string) => {
        // Stop screen share if active
        if (isScreenSharing) handleScreenShare();

        let origin = '';
        if (typeof window !== 'undefined') {
            origin = window.location.origin;
        }

        setSharedMedia({
            type: 'youtube',
            src: `https://www.youtube.com/embed/${videoId}?autoplay=1&enablejsapi=1&origin=${encodeURIComponent(origin)}`,
            name: title || 'YouTube'
        });
        setShowYoutubeInput(false);
        setShowMediaMenu(false);
        setYoutubeUrlInput('');
        setYoutubeSearchQuery('');

        // Emit to remote so they see the video too
        const { socketService } = await import('../services/socket');
        socketService.emit('share_media', {
            to: contact.id,
            payload: {
                type: 'youtube',
                videoId: videoId,
                name: title || 'YouTube'
            }
        });
    };

    const handleYoutubeUrlSubmit = () => {
        const videoId = getYoutubeEmbedId(youtubeUrlInput);
        if (videoId) {
            playYoutubeVideo(videoId);
        } else {
            alert("URL do YouTube inválida");
        }
    };

    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        // Check if call is connected
        if (callStatus !== 'connected') {
            alert('Aguarde a chamada conectar antes de compartilhar arquivos.');
            return;
        }

        // Stop screen share if active
        if (isScreenSharing) handleScreenShare();

        const url = URL.createObjectURL(file);
        const type = file.type.startsWith('audio/') ? 'local_audio' : 'local_video';

        // Set local preview immediately
        setSharedMedia({
            type: type,
            src: url,
            name: file.name
        });
        setShowMediaMenu(false);

        // Start streaming to peer via WebRTC data channel
        try {
            setIsMediaTransferring(true);
            const mediaId = await mediaStreamingService.shareMedia(file);
            setSharedMedia(prev => prev ? { ...prev, mediaId } : null);

            // Notify remote that we're sharing (they'll receive actual data via DataChannel)
            const { socketService } = await import('../services/socket');
            socketService.emit('share_media', {
                to: contact.id,
                payload: {
                    type: type,
                    name: file.name
                }
            });
        } catch (err) {
            console.error('Failed to share media:', err);
            setIsMediaTransferring(false);
        }
    };

    // Handle stopping shared media
    const handleStopMedia = async () => {
        if (sharedMedia) {
            if (sharedMedia.src.startsWith('blob:')) {
                URL.revokeObjectURL(sharedMedia.src);
            }
            mediaStreamingService.stopSharing();
            setSharedMedia(null);
            setTransferProgress(0);
            setIsMediaTransferring(false);

            // Notify remote to stop their playback too
            const { socketService } = await import('../services/socket');
            socketService.emit('stop_media', { to: contact.id });
        }
    };

    const formatDuration = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const getStatusText = () => {
        if (callStatus === 'calling') return 'Ligando...';
        if (callStatus === 'ringing') return 'Chamando...';
        return formatDuration(duration);
    };

    // Filter videos based on search
    const filteredVideos = MOCK_VIDEOS.filter(v =>
        v.title.toLowerCase().includes(youtubeSearchQuery.toLowerCase()) ||
        v.channel.toLowerCase().includes(youtubeSearchQuery.toLowerCase())
    );

    // --- Sub-Components (Render Helpers) ---

    const DeviceMenu = ({
        items, activeItem, onSelect, onClose
    }: { items: string[], activeItem: string, onSelect: (i: string) => void, onClose: () => void }) => (
        <>
            <div className="fixed inset-0 z-40" onClick={onClose}></div>
            <div className="absolute bottom-14 left-0 bg-[#2a3942] text-[#e9edef] rounded-lg shadow-xl py-2 min-w-[280px] z-50 border border-white/5 flex flex-col">
                {items.map(item => (
                    <button
                        key={item}
                        onClick={() => { onSelect(item); onClose(); }} // TODO: Implement backend logic here (switch device)
                        className="text-left px-4 py-2.5 hover:bg-[#111b21] flex items-center justify-between text-[14px]"
                    >
                        <span className="truncate pr-4">{item}</span>
                        {activeItem === item && <Check size={16} className="text-[#00a884] flex-shrink-0" />}
                    </button>
                ))}
            </div>
        </>
    );

    return (
        <div className="fixed inset-0 z-50 bg-[#0c1317] flex flex-col animate-in fade-in duration-300 font-['Segoe_UI'] text-[#e9edef] select-none h-safe-screen w-full overflow-hidden">

            {/* --- Title Bar --- */}
            <div className="flex justify-between items-center px-4 py-3 text-[12px] z-50 bg-[#0c1317] safe-top pt-2 sm:pt-4 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 opacity-90">
                        <svg viewBox="0 0 33 33" width="18" height="18" fill="#25d366">
                            <path d="M16.6 0C7.4 0 0 7.5 0 16.7c0 2.9.8 5.7 2.2 8.2L.6 32.8l8.1-2.1c2.4 1.3 5.1 2 7.9 2 9.1 0 16.6-7.5 16.6-16.7S25.7 0 16.6 0zm0 29.8c-2.5 0-5-.7-7.2-1.9l-.5-.3-5.3 1.4 1.4-5.2-.3-.5C3.5 21.1 2.8 18.9 2.8 16.6c0-7.6 6.2-13.8 13.8-13.8 7.6 0 13.8 6.2 13.8 13.8 0 7.6-6.2 13.2-13.8 13.2z"></path>
                            <path d="M25.4 20.8c-.4-.2-2.5-1.2-2.9-1.4-.4-.2-.7-.2-1 .2-.3.5-1.2 1.5-1.4 1.8-.3.3-.5.4-1 .1-1.9-.9-3.2-1.6-4.9-4.6-.2-.4 0-.6.2-.8.2-.2.4-.5.6-.7.2-.3.3-.4.4-.7.1-.3 0-.5-.1-.7-.2-.2-1-2.4-1.3-3.3-.4-.9-.7-.8-1-.8h-.8c-.3 0-.8.1-1.2.5-.4.5-1.6 1.6-1.6 3.8s1.6 4.4 1.8 4.7c.2.3 3.2 4.9 7.7 6.9 2.7 1.2 3.8 1 5.2.9 1.5-.1 3.4-1.4 3.9-2.8.5-1.4.5-2.6.3-2.9-.3-.2-.6-.3-1.1-.5z" fill="#fff"></path>
                        </svg>
                        <span className="font-normal text-[#e9edef] text-[13px]">US</span>
                    </div>
                </div>
                <div className="flex items-center gap-1.5 text-[#8696a0] absolute left-1/2 transform -translate-x-1/2 pt-2 sm:pt-4">
                    <Lock size={10} strokeWidth={3} />
                    <span>Protegida com a criptografia de ponta a ponta</span>
                </div>
                <div className="flex items-center gap-5 text-[#8696a0]">
                    <button
                        onClick={() => setIsMinimized(true)}
                        className="p-1 hover:bg-white/10 rounded transition"
                    >
                        <Minus size={20} strokeWidth={1.5} />
                    </button>
                    <button className="hidden sm:block p-1 hover:bg-white/10 rounded transition">
                        <Square size={16} strokeWidth={2} />
                    </button>
                    <button
                        onClick={onEndCall}
                        className="p-1 hover:bg-[#ea0038] hover:text-white rounded transition"
                    >
                        <X size={22} strokeWidth={1.5} />
                    </button>
                </div>
            </div>

            {/* --- Main Area --- */}
            <div className="flex-1 flex flex-row relative overflow-hidden bg-[#0c1317]">

                {/* Center Stage (Avatar or Media) */}
                <div className={`flex-1 flex flex-col items-center justify-center relative transition-all duration-300 ${showChat ? 'mr-[350px]' : ''}`}>

                    {/* Floating Emojis Layer */}
                    <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
                        {floatingEmojis.map(emoji => (
                            <div
                                key={emoji.id}
                                className="absolute bottom-10 text-6xl animate-[floatUp_2s_ease-out_forwards]"
                                style={{ left: `${emoji.left}%` }}
                            >
                                {emoji.char}
                            </div>
                        ))}
                    </div>

                    {/* Hidden File Input */}
                    <input
                        type="file"
                        ref={fileInputRef}
                        className="hidden"
                        accept="video/*,audio/*"
                        onChange={handleFileUpload}
                    />

                    {/* === VIEW LOGIC === */}

                    {isScreenSharing ? (
                        /* 1. Sending Screen Share View (Highest Priority) */
                        <div className="w-full h-full p-4 flex items-center justify-center bg-[#091014]">
                            <video ref={screenVideoRef} autoPlay playsInline className="max-w-full max-h-full rounded-lg shadow-2xl" />
                            <div className="absolute top-8 bg-[#2a3942] px-4 py-2 rounded-full text-sm flex items-center gap-2 shadow-lg z-40">
                                <MonitorUp size={16} className="text-[#00a884]" />
                                <span>Você está compartilhando sua tela</span>
                                <button onClick={handleScreenShare} className="ml-2 text-[#ea0038] font-medium hover:underline">Parar</button>
                            </div>
                        </div>
                    ) : isViewingRemoteScreen ? (
                        /* 1.5. Receiving Screen Share View */
                        <div className="w-full h-full p-4 flex items-center justify-center bg-[#091014] relative">
                            <video
                                ref={remoteScreenRef}
                                autoPlay
                                playsInline
                                className="max-w-full max-h-full rounded-lg shadow-2xl"
                            />
                            {/* Quality Control Banner */}
                            <div className="absolute top-8 bg-[#2a3942] px-4 py-2 rounded-full text-sm flex items-center gap-4 shadow-lg z-40">
                                <div className="flex items-center gap-2">
                                    <MonitorUp size={16} className="text-[#34b7f1]" />
                                    <span>{contact.name} está compartilhando a tela</span>
                                </div>

                                {/* Quality Settings Button */}
                                <div className="relative">
                                    <button
                                        onClick={() => setShowScreenQualityMenu(!showScreenQualityMenu)}
                                        className="flex items-center gap-1 px-3 py-1 bg-white/10 hover:bg-white/20 rounded-full transition text-xs"
                                    >
                                        <span>{viewerResolution} @ {viewerFps}fps</span>
                                        <ChevronDown size={14} />
                                    </button>

                                    {/* Quality Menu */}
                                    {showScreenQualityMenu && (
                                        <>
                                            <div className="fixed inset-0 z-40" onClick={() => setShowScreenQualityMenu(false)} />
                                            <div className="absolute top-full mt-2 right-0 bg-[#2a3942] rounded-lg shadow-xl py-3 px-4 z-50 min-w-[200px] border border-white/10">
                                                <div className="mb-3">
                                                    <label className="text-xs text-[#8696a0] mb-2 block">Resolução</label>
                                                    <div className="flex gap-1">
                                                        {(['1080p', '720p', '480p', '360p'] as const).map(res => (
                                                            <button
                                                                key={res}
                                                                onClick={() => setViewerResolution(res)}
                                                                className={`px-2 py-1 text-xs rounded ${viewerResolution === res ? 'bg-[#00a884] text-white' : 'bg-white/10 hover:bg-white/20'}`}
                                                            >
                                                                {res}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                                <div className="mb-3">
                                                    <label className="text-xs text-[#8696a0] mb-2 block">FPS</label>
                                                    <div className="flex gap-1">
                                                        {([60, 30, 15] as const).map(fps => (
                                                            <button
                                                                key={fps}
                                                                onClick={() => setViewerFps(fps)}
                                                                className={`px-3 py-1 text-xs rounded ${viewerFps === fps ? 'bg-[#00a884] text-white' : 'bg-white/10 hover:bg-white/20'}`}
                                                            >
                                                                {fps}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={applyViewerQuality}
                                                    className="w-full py-2 bg-[#00a884] hover:bg-[#00c896] rounded text-sm font-medium transition"
                                                >
                                                    Aplicar
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : sharedMedia ? (
                        /* 2. Media Sharing View (Secondary Priority) */
                        <div className="absolute inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 md:p-12">
                            <div className="w-full max-w-5xl bg-[#1f2c34] rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col border border-white/10 animate-in zoom-in-95 duration-300">

                                {/* Player Header */}
                                <div className="flex items-center justify-between px-4 py-3 bg-[#2a3942] border-b border-white/5 select-none rounded-t-xl z-10">
                                    <div className="flex items-center gap-3">
                                        {sharedMedia.type === 'youtube' && <Youtube size={20} className="text-[#ff0000]" />}
                                        {sharedMedia.type === 'local_video' && <FileVideo size={20} className="text-[#34b7f1]" />}
                                        {sharedMedia.type === 'local_audio' && <Music size={20} className="text-[#a855f7]" />}
                                        <span className="text-[#e9edef] font-medium text-sm truncate max-w-[200px]">{sharedMedia.name || 'Mídia Compartilhada'}</span>

                                        {/* Transfer Progress Indicator */}
                                        {isMediaTransferring && (
                                            <div className="flex items-center gap-2 text-xs text-[#8696a0]">
                                                <div className="w-20 h-1.5 bg-white/10 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-[#00a884] transition-all duration-300"
                                                        style={{ width: `${transferProgress}%` }}
                                                    />
                                                </div>
                                                <span>{Math.round(transferProgress)}%</span>
                                            </div>
                                        )}

                                        {/* Connection Quality */}
                                        <div className="flex items-center gap-1 text-xs" title={`Qualidade: ${connectionQuality}`}>
                                            {connectionQuality === 'high' && <Wifi size={14} className="text-[#00a884]" />}
                                            {connectionQuality === 'medium' && <Wifi size={14} className="text-yellow-400" />}
                                            {connectionQuality === 'low' && <WifiOff size={14} className="text-red-400" />}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button className="p-1.5 hover:bg-white/10 rounded-full text-[#8696a0] transition">
                                            <Maximize2 size={18} />
                                        </button>
                                        <button
                                            onClick={handleStopMedia}
                                            className="p-1.5 hover:bg-[#ea0038] hover:text-white rounded-full text-[#8696a0] transition"
                                            title="Parar Vídeo"
                                        >
                                            <X size={20} />
                                        </button>
                                    </div>
                                </div>

                                {/* Player Content */}
                                <div className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden">
                                    {sharedMedia.type === 'youtube' && (
                                        <iframe
                                            className="w-full h-full"
                                            src={sharedMedia.src}
                                            title="YouTube video player"
                                            frameBorder="0"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                            allowFullScreen
                                        ></iframe>
                                    )}

                                    {sharedMedia.type === 'local_video' && (
                                        <CustomVideoPlayer src={sharedMedia.src} />
                                    )}

                                    {sharedMedia.type === 'local_audio' && (
                                        <div className="flex flex-col items-center justify-center w-full h-full bg-[#111b21] relative overflow-hidden">
                                            {/* Audio Visualizer Background Effect */}
                                            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-purple-900 via-[#111b21] to-[#111b21]"></div>

                                            <div className="z-10 w-40 h-40 bg-white/5 rounded-full flex items-center justify-center mb-8 border border-white/10 shadow-2xl">
                                                <Music size={64} className="text-[#a855f7]" />
                                            </div>
                                            <div className="z-10 w-full px-12">
                                                <audio
                                                    src={sharedMedia.src}
                                                    controls
                                                    autoPlay
                                                    className="w-full"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* 3. Avatar View (Default) or Remote Video */
                        <div className="flex flex-col items-center z-10 w-full h-full justify-center">

                            {callStatus === 'connected' && remoteStream ? (
                                <video
                                    ref={remoteVideoRef}
                                    autoPlay
                                    playsInline
                                    className="w-full h-full object-cover max-w-[800px] max-h-[600px] rounded-lg shadow-2xl"
                                />
                            ) : (
                                <div className="flex flex-col items-center">
                                    <div className="w-32 h-32 rounded-full overflow-hidden mb-5 shadow-sm bg-[#667781] flex items-center justify-center relative">
                                        {contact.avatar && !contact.avatar.includes('ui-avatars') ? (
                                            <img src={contact.avatar} alt={contact.name} className="w-full h-full object-cover" />
                                        ) : (
                                            <UserIcon size={64} className="text-[#cfd8dc] opacity-80" fill="currentColor" />
                                        )}
                                        {callStatus !== 'connected' && (
                                            <div className="absolute inset-0 rounded-full border-4 border-[#00a884]/20 animate-ping"></div>
                                        )}
                                    </div>
                                    <h2 className="text-[28px] font-normal leading-normal text-[#e9edef]">{contact.name}</h2>
                                    <p className="text-[#8696a0] text-[18px] mt-1 font-normal">{getStatusText()}</p>

                                    {/* Hand Raised Indicator */}
                                    {isHandRaised && (
                                        <div className="mt-4 bg-[#2a3942] text-[#e9edef] px-4 py-2 rounded-full flex items-center gap-2 animate-bounce">
                                            <Hand size={18} fill="currentColor" className="text-[#f1c40f]" />
                                            <span className="text-sm">Você levantou a mão</span>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Self Video PIP (Mock) */}
                    {callType === 'video' && isCameraOn && (
                        <div className="absolute top-4 right-4 w-40 h-28 bg-[#2a3942] rounded-lg overflow-hidden border border-white/10 shadow-lg z-20">
                            <img src={currentUser.avatar} className="w-full h-full object-cover opacity-90 transform scale-x-[-1]" alt="Self" />
                            {isHandRaised && <div className="absolute top-2 right-2 bg-[#2a3942] p-1 rounded-full"><Hand size={12} className="text-[#f1c40f]" fill="currentColor" /></div>}
                        </div>
                    )}
                </div>

                {/* --- Side Panels --- */}
                {/* ... (rest of the component logic remains unchanged) */}
                {showChat && (
                    <div className="absolute top-0 right-0 bottom-0 w-[350px] bg-[#0c1317] border-l border-white/10 flex flex-col z-20 animate-in slide-in-from-right duration-300">
                        <div className="h-[60px] flex items-center px-4 border-b border-white/10">
                            <h3 className="text-[#e9edef] font-medium">Conversa</h3>
                            <button onClick={() => setShowChat(false)} className="ml-auto p-2 hover:bg-white/5 rounded-full"><X size={20} /></button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 bg-[#0b141a]">
                            {contact.messages.map(msg => (
                                <div key={msg.id} className={`flex flex-col ${msg.senderId === 'me' ? 'items-end' : 'items-start'}`}>
                                    <div className={`px-3 py-2 rounded-lg max-w-[85%] text-sm ${msg.senderId === 'me' ? 'bg-[#005c4b] text-[#e9edef]' : 'bg-[#202c33] text-[#e9edef]'}`}>
                                        {msg.text}
                                    </div>
                                    <span className="text-[10px] text-[#8696a0] mt-1">{format(msg.timestamp, 'HH:mm')}</span>
                                </div>
                            ))}
                            <div ref={chatEndRef}></div>
                        </div>
                        <div className="p-3 bg-[#1f2c34] flex items-center gap-2">
                            <button className="text-[#8696a0] hover:text-[#e9edef]"><Smile size={20} /></button>
                            <button className="text-[#8696a0] hover:text-[#e9edef]"><Paperclip size={20} /></button>
                            <div className="flex-1 bg-[#2a3942] rounded-lg px-3 py-1.5">
                                <input type="text" placeholder="Mensagem" className="bg-transparent w-full outline-none text-sm text-[#e9edef] placeholder:text-[#8696a0]" />
                            </div>
                            <button className="text-[#8696a0] hover:text-[#e9edef]"><SendHorizontal size={20} /></button>
                        </div>
                    </div>
                )}

                {/* Participants Modal */}
                {showAddParticipant && (
                    <div className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                        <div className="bg-[#222e35] w-full max-w-md rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                            <div className="p-4 border-b border-gray-700 flex justify-between items-center">
                                <h3 className="text-[#e9edef] text-lg">Adicionar participante</h3>
                                <button onClick={() => setShowAddParticipant(false)}><X size={20} className="text-[#8696a0]" /></button>
                            </div>
                            <div className="p-3">
                                <div className="bg-[#1f2c34] rounded-lg flex items-center px-3 py-1.5 mb-3">
                                    <Search size={18} className="text-[#8696a0] mr-3" />
                                    <input type="text" placeholder="Pesquisar..." className="bg-transparent w-full outline-none text-sm text-[#e9edef]" />
                                </div>
                                <div className="max-h-[300px] overflow-y-auto">
                                    <div className="text-center text-[#8696a0] py-8">
                                        Nenhum contato encontrado
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Youtube/Search Mini App Modal */}
                {showYoutubeInput && (
                    <div className="absolute inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                        <div className="bg-[#222e35] w-full max-w-2xl h-[500px] rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 border border-white/5 flex flex-col">
                            {/* Header */}
                            <div className="px-4 py-3 border-b border-gray-700 flex justify-between items-center bg-[#2a3942] flex-shrink-0">
                                <div className="flex items-center gap-2">
                                    <Youtube size={24} className="text-red-500" />
                                    <h3 className="text-[#e9edef] text-lg font-medium">YouTube</h3>
                                </div>
                                <button onClick={() => setShowYoutubeInput(false)} className="text-[#8696a0] hover:text-white transition"><X size={20} /></button>
                            </div>

                            {/* Tabs */}
                            <div className="flex border-b border-gray-700 bg-[#111b21]">
                                <button
                                    onClick={() => setYoutubeTab('search')}
                                    className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${youtubeTab === 'search' ? 'border-[#00a884] text-[#00a884]' : 'border-transparent text-[#8696a0] hover:text-[#e9edef]'} flex items-center justify-center gap-2`}
                                >
                                    <Search size={16} /> Pesquisar
                                </button>
                                <button
                                    onClick={() => setYoutubeTab('link')}
                                    className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${youtubeTab === 'link' ? 'border-[#00a884] text-[#00a884]' : 'border-transparent text-[#8696a0] hover:text-[#e9edef]'} flex items-center justify-center gap-2`}
                                >
                                    <LinkIcon size={16} /> Link Direto
                                </button>
                            </div>

                            {/* Content */}
                            <div className="flex-1 bg-[#111b21] overflow-hidden flex flex-col p-4">

                                {youtubeTab === 'search' && (
                                    <div className="flex flex-col h-full">
                                        <div className="bg-[#1f2c34] rounded-lg px-3 py-2 border border-transparent focus-within:border-[#00a884] transition-colors mb-4 flex items-center flex-shrink-0">
                                            <Search size={18} className="text-[#8696a0] mr-3" />
                                            <input
                                                type="text"
                                                placeholder="Pesquisar vídeos..."
                                                className="bg-transparent w-full outline-none text-[#e9edef] placeholder:text-[#8696a0] text-sm"
                                                value={youtubeSearchQuery}
                                                onChange={(e) => setYoutubeSearchQuery(e.target.value)}
                                                autoFocus
                                            />
                                        </div>

                                        <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4">
                                            {filteredVideos.length > 0 ? (
                                                filteredVideos.map(video => (
                                                    <div
                                                        key={video.id}
                                                        onClick={() => playYoutubeVideo(video.id, video.title)}
                                                        className="group cursor-pointer bg-[#1f2c34] rounded-lg overflow-hidden hover:bg-[#2a3942] transition border border-transparent hover:border-white/10"
                                                    >
                                                        <div className="aspect-video w-full bg-black relative">
                                                            <img src={video.thumb} alt={video.title} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition" />
                                                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                                                                <div className="bg-black/50 rounded-full p-2">
                                                                    <Play size={24} className="text-white fill-white" />
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="p-3">
                                                            <div className="text-[#e9edef] text-sm font-medium line-clamp-2 leading-tight mb-1">{video.title}</div>
                                                            <div className="text-[#8696a0] text-xs flex items-center gap-1">
                                                                {video.channel} <Check size={10} className="bg-[#8696a0] text-[#1f2c34] rounded-full p-[1px]" />
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="col-span-full flex flex-col items-center justify-center h-40 text-[#8696a0] opacity-60">
                                                    <Clapperboard size={48} className="mb-2" />
                                                    <p>Nenhum vídeo encontrado</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {youtubeTab === 'link' && (
                                    <div className="flex flex-col h-full justify-center max-w-md mx-auto w-full">
                                        <p className="text-[#8696a0] text-sm mb-3 text-center">Cole o link do vídeo que deseja assistir.</p>
                                        <div className="bg-[#1f2c34] rounded-lg px-3 py-2 border border-transparent focus-within:border-[#00a884] transition-colors mb-4 flex items-center">
                                            <input
                                                type="text"
                                                placeholder="https://www.youtube.com/watch?v=..."
                                                className="bg-transparent w-full outline-none text-[#e9edef] placeholder:text-[#8696a0] text-sm"
                                                value={youtubeUrlInput}
                                                onChange={(e) => setYoutubeUrlInput(e.target.value)}
                                                autoFocus
                                            />
                                        </div>
                                        <button
                                            onClick={handleYoutubeUrlSubmit}
                                            className="w-full bg-[#00a884] text-[#111b21] py-2.5 rounded-lg font-medium hover:bg-[#008f70] transition shadow-lg"
                                        >
                                            Iniciar Compartilhamento
                                        </button>
                                    </div>
                                )}

                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* --- Footer Controls --- */}
            <div className="px-4 py-4 sm:px-6 sm:py-6 flex flex-wrap justify-center sm:justify-between items-center w-full relative bg-[#0c1317] z-40 safe-bottom border-t border-white/5 shrink-0 gap-4">
                {/* Left: Device Controls */}
                <div className="flex gap-2 sm:gap-3">
                    {/* Camera */}
                    <div className="relative">
                        <div className="flex shadow-sm">
                            <button
                                onClick={toggleCamera}
                                className={`h-10 px-3 rounded-l-[8px] flex items-center justify-center transition-colors min-w-[40px] sm:min-w-[50px] ${isCameraOn ? 'bg-[#e9edef] text-black hover:bg-[#d1d7db]' : 'bg-[#2a3942] text-[#e9edef] hover:bg-[#3c4a52]'}`}
                                title="Ligar/Desligar câmera"
                            >
                                {isCameraOn ? <Video size={18} className="sm:w-5 sm:h-5" /> : <VideoOff size={18} className="sm:w-5 sm:h-5" />}
                            </button>
                            <button
                                onClick={() => setShowCamMenu(!showCamMenu)}
                                className={`h-10 px-1 rounded-r-[8px] flex items-center justify-center border-l transition-colors ${isCameraOn ? 'bg-[#e9edef] text-black border-black/10 hover:bg-[#d1d7db]' : 'bg-[#2a3942] text-[#e9edef] border-white/10 hover:bg-[#3c4a52]'}`}
                            >
                                <ChevronDown size={14} />
                            </button>
                        </div>
                        {showCamMenu && (
                            <DeviceMenu
                                items={VIDEO_DEVICES}
                                activeItem={activeCam}
                                onSelect={setActiveCam}
                                onClose={() => setShowCamMenu(false)}
                            />
                        )}
                    </div>

                    {/* Mic */}
                    <div className="relative">
                        <div className="flex shadow-sm">
                            <button
                                onClick={toggleMute}
                                className={`h-10 px-3 rounded-l-[8px] flex items-center justify-center transition-colors min-w-[40px] sm:min-w-[50px] ${isMicOn ? 'bg-[#2a3942] text-[#e9edef] hover:bg-[#3c4a52]' : 'bg-[#e9edef] text-black hover:bg-[#d1d7db]'}`}
                                title="Ligar/Desligar microfone"
                            >
                                {isMicOn ? <Mic size={18} className="sm:w-5 sm:h-5" /> : <MicOff size={18} className="sm:w-5 sm:h-5" />}
                            </button>
                            <button
                                onClick={() => setShowMicMenu(!showMicMenu)}
                                className={`h-10 px-1 rounded-r-[8px] flex items-center justify-center border-l transition-colors ${isMicOn ? 'bg-[#2a3942] text-[#e9edef] border-white/10 hover:bg-[#3c4a52]' : 'bg-[#e9edef] text-black border-black/10 hover:bg-[#d1d7db]'}`}
                            >
                                <ChevronDown size={14} />
                            </button>
                        </div>
                        {showMicMenu && (
                            <DeviceMenu
                                items={AUDIO_DEVICES}
                                activeItem={activeMic}
                                onSelect={setActiveMic}
                                onClose={() => setShowMicMenu(false)}
                            />
                        )}
                    </div>
                </div>

                {/* Center: Actions */}
                <div className="flex gap-2 sm:gap-4 md:gap-6 text-[#8696a0] flex-wrap justify-center">
                    {/* Emoji / Reactions */}
                    <div className="relative">
                        <button
                            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                            className={`transition p-2 rounded-lg ${showEmojiPicker ? 'bg-white/20 text-white' : 'hover:bg-white/5 hover:text-white'}`}
                            title="Reações"
                        >
                            <Smile size={20} className="sm:w-[22px] sm:h-[22px]" strokeWidth={1.5} />
                        </button>
                        {showEmojiPicker && (
                            <div className="absolute bottom-14 left-1/2 transform -translate-x-1/2 bg-[#2a3942] rounded-full p-2 flex gap-2 shadow-xl animate-in zoom-in-95 border border-white/5 z-50">
                                {['👍', '❤️', '😂', '😮', '😢', '🙏'].map(emoji => (
                                    <button key={emoji} onClick={() => triggerEmoji(emoji)} className="text-xl sm:text-2xl hover:scale-125 transition p-1">{emoji}</button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Raise Hand */}
                    <button
                        onClick={() => setIsHandRaised(!isHandRaised)}
                        className={`transition p-2 rounded-lg ${isHandRaised ? 'bg-[#f1c40f] text-[#111b21]' : 'hover:bg-white/5 hover:text-white'}`}
                        title="Levantar a mão"
                    >
                        <Hand size={20} className="sm:w-[22px] sm:h-[22px]" strokeWidth={1.5} fill={isHandRaised ? "currentColor" : "none"} />
                    </button>

                    {/* Media Share */}
                    <div className="relative">
                        <button
                            onClick={() => setShowMediaMenu(!showMediaMenu)}
                            className={`transition p-2 rounded-lg ${showMediaMenu || sharedMedia ? 'bg-[#00a884] text-white' : 'hover:bg-white/5 hover:text-white'}`}
                            title="Compartilhar Mídia"
                        >
                            <Clapperboard size={20} className="sm:w-[22px] sm:h-[22px]" strokeWidth={1.5} />
                        </button>
                        {showMediaMenu && (
                            <div className="absolute bottom-14 left-1/2 transform -translate-x-1/2 bg-[#2a3942] rounded-lg shadow-xl py-2 min-w-[200px] border border-white/5 flex flex-col z-50 animate-in zoom-in-95">
                                <button
                                    onClick={() => { setShowYoutubeInput(true); setShowMediaMenu(false); }}
                                    className="text-left px-4 py-3 hover:bg-[#111b21] flex items-center gap-3 text-[14px] text-[#e9edef]"
                                >
                                    <Youtube size={18} className="text-red-500" />
                                    <span>YouTube</span>
                                </button>
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    className="text-left px-4 py-3 hover:bg-[#111b21] flex items-center gap-3 text-[14px] text-[#e9edef]"
                                >
                                    <FileVideo size={18} className="text-blue-400" />
                                    <span>Arquivo do Computador</span>
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Screen Share */}
                    <button
                        onClick={handleScreenShare}
                        className={`transition p-2 rounded-lg ${isScreenSharing ? 'bg-[#00a884] text-white' : 'hover:bg-white/5 hover:text-white'}`}
                        title="Compartilhar tela"
                    >
                        <MonitorUp size={20} className="sm:w-[22px] sm:h-[22px]" strokeWidth={1.5} />
                    </button>

                    {/* Add Participant */}
                    <button
                        onClick={() => setShowAddParticipant(!showAddParticipant)}
                        className={`transition p-2 rounded-lg ${showAddParticipant ? 'bg-white/20 text-white' : 'hover:bg-white/5 hover:text-white'}`}
                        title="Adicionar participante"
                    >
                        <UserPlus size={20} className="sm:w-[22px] sm:h-[22px]" strokeWidth={1.5} />
                    </button>

                    {/* Chat */}
                    <button
                        onClick={() => setShowChat(!showChat)}
                        className={`transition p-2 rounded-lg ${showChat ? 'bg-white/20 text-white' : 'hover:bg-white/5 hover:text-white'}`}
                        title="Conversa"
                    >
                        <MessageSquare size={20} className="sm:w-[22px] sm:h-[22px]" strokeWidth={1.5} />
                    </button>
                </div>

                {/* Right: Hangup */}
                <div>
                    <button
                        onClick={onEndCall}
                        className="bg-[#ea0038] hover:bg-[#d90032] text-white h-10 px-6 sm:px-10 rounded-[8px] flex items-center justify-center transition shadow-lg"
                        title="Desligar"
                    >
                        <PhoneOff size={22} fill="currentColor" />
                    </button>
                </div>
            </div>

            {/* CSS Animation Keyframes for Emoji Floating */}
            <style>{`
                @keyframes floatUp {
                  0% { transform: translateY(0) scale(0.5); opacity: 0; }
                  20% { opacity: 1; transform: translateY(-50px) scale(1.2); }
                  100% { transform: translateY(-300px) scale(1); opacity: 0; }
                }
            `}</style>

            {/* Hidden Audio Element for Voice Calls - Persistent */}
            <audio ref={remoteAudioRef} autoPlay playsInline />
        </div>
    );
};