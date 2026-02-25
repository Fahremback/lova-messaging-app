/**
 * Media Streaming Service for Call Video Sharing
 * 
 * Features:
 * - Adaptive quality based on recipient's connection
 * - Pre-buffering (transfers in background even when paused)
 * - Auto-cleanup when call ends
 */

export interface StreamingSession {
    file: File;
    chunks: ArrayBuffer[];
    totalChunks: number;
    chunkSize: number;
    transferredChunks: number;
    quality: 'high' | 'medium' | 'low';
    isTransferring: boolean;
    objectUrl: string | null;
}

export interface ReceivedMedia {
    id: string;
    name: string;
    type: 'video' | 'audio';
    chunks: Map<number, ArrayBuffer>;
    totalChunks: number;
    receivedChunks: number;
    objectUrl: string | null;
    isComplete: boolean;
    quality: 'high' | 'medium' | 'low';
    mimeType: string;
}

// Quality presets for video compression
const QUALITY_PRESETS = {
    high: { maxWidth: 1920, maxHeight: 1080, bitrate: 5000000 },
    medium: { maxWidth: 1280, maxHeight: 720, bitrate: 2500000 },
    low: { maxWidth: 854, maxHeight: 480, bitrate: 1000000 }
};

// Chunk size in bytes (64KB for efficient transfer)
const CHUNK_SIZE = 64 * 1024;

type MessageHandler = (data: any) => void;

class MediaStreamingService {
    private dataChannel: RTCDataChannel | null = null;
    private peerConnection: RTCPeerConnection | null = null;
    private sendingSession: StreamingSession | null = null;
    private receivedMedia: Map<string, ReceivedMedia> = new Map();
    private messageHandlers: Map<string, MessageHandler[]> = new Map();
    private connectionQuality: 'high' | 'medium' | 'low' = 'high';
    private lastBandwidthCheck: number = 0;
    private transferQueue: ArrayBuffer[] = [];
    private isProcessingQueue: boolean = false;
    private cleanupCallbacks: (() => void)[] = [];
    private qualityMonitorInterval: ReturnType<typeof setInterval> | null = null;

    /**
     * Initialize with existing peer connection
     * @param pc The RTCPeerConnection instance
     * @param isInitiator Whether this peer is the initiator of the call (creates the DataChannel)
     */
    initialize(pc: RTCPeerConnection, isInitiator: boolean): void {
        this.peerConnection = pc;

        if (isInitiator) {
            // Only the initiator creates the channel to avoid conflict (0% bug)
            console.log('👷 Creating DataChannel (Initiator)');
            this.dataChannel = pc.createDataChannel('mediaStream', {
                ordered: true,
                maxRetransmits: 3
            });
            this.setupDataChannel(this.dataChannel);
        } else {
            console.log('👂 Waiting for DataChannel (Receiver)');
        }

        // Handle incoming data channel (Receiver side)
        pc.ondatachannel = (event) => {
            console.log('📨 Received DataChannel from remote');
            this.setupDataChannel(event.channel);
        };

        // Monitor connection quality
        this.startQualityMonitoring();
    }

    private setupDataChannel(channel: RTCDataChannel): void {
        channel.binaryType = 'arraybuffer';

        channel.onopen = () => {
            console.log('📡 Media data channel opened');
            this.emit('channelReady', {});
        };

        channel.onclose = () => {
            console.log('📡 Media data channel closed');
        };

        channel.onerror = (error) => {
            console.error('📡 Data channel error:', error);
        };

        channel.onmessage = (event) => {
            this.handleMessage(event.data);
        };

        this.dataChannel = channel;
    }

    private handleMessage(data: ArrayBuffer | string): void {
        try {
            if (typeof data === 'string') {
                const message = JSON.parse(data);
                this.processControlMessage(message);
            } else {
                // Binary data - this is a chunk
                this.processChunk(data);
            }
        } catch (err) {
            console.error('Error handling message:', err);
        }
    }

    private processControlMessage(message: any): void {
        switch (message.type) {
            case 'media_start':
                // New media being shared
                console.log('📥 Received media_start via DataChannel:', message.mediaId, message.name);
                this.initializeReceivedMedia(message);
                this.emit('mediaStarted', message);
                break;

            case 'media_chunk_info':
                // Metadata about incoming chunk
                this.currentChunkInfo = message;
                break;

            case 'media_complete':
                // All chunks sent
                console.log('✅ Received media_complete signal');
                this.finalizeReceivedMedia(message.mediaId);
                break;

            case 'media_stop':
                // Media sharing stopped
                this.removeReceivedMedia(message.mediaId);
                this.emit('mediaStopped', { mediaId: message.mediaId });
                break;

            case 'quality_request':
                // Receiver is requesting quality change
                this.adjustQuality(message.quality);
                break;

            case 'bandwidth_report':
                // Receiver reporting their bandwidth
                this.handleBandwidthReport(message.bandwidth);
                break;
        }
    }

    private currentChunkInfo: any = null;

    private processChunk(data: ArrayBuffer): void {
        if (!this.currentChunkInfo) {
            console.warn('Received chunk without info');
            return;
        }

        const { mediaId, chunkIndex, totalChunks } = this.currentChunkInfo;
        const media = this.receivedMedia.get(mediaId);

        if (!media) {
            console.warn('Unknown media ID:', mediaId);
            return;
        }

        media.chunks.set(chunkIndex, data);
        media.receivedChunks++;

        // Calculate and emit progress
        const progress = (media.receivedChunks / totalChunks) * 100;
        this.emit('transferProgress', {
            mediaId,
            progress,
            received: media.receivedChunks,
            total: totalChunks
        });

        // Check if complete
        if (media.receivedChunks === totalChunks) {
            this.finalizeReceivedMedia(mediaId);
        }

        if (this.currentChunkInfo) this.currentChunkInfo = null;

        // Emit individual chunk for progressive playback (MSE)
        this.emit('chunkReceived', {
            mediaId,
            chunk: data,
            chunkIndex,
            totalChunks,
            mimeType: media.mimeType
        });
    }

    private initializeReceivedMedia(message: any): void {
        const { mediaId, name, mediaType, totalChunks, quality, mimeType } = message;

        const media: ReceivedMedia = {
            id: mediaId,
            name,
            type: mediaType || 'video',
            chunks: new Map(),
            totalChunks,
            receivedChunks: 0,
            objectUrl: null,
            isComplete: false,
            quality,
            mimeType: mimeType || (mediaType === 'video' ? 'video/mp4' : 'audio/mp3')
        };

        this.receivedMedia.set(mediaId, media);
    }

    private removeReceivedMedia(mediaId: string): void {
        const media = this.receivedMedia.get(mediaId);
        if (media) {
            if (media.objectUrl) {
                URL.revokeObjectURL(media.objectUrl);
            }
            media.chunks.clear();
            this.receivedMedia.delete(mediaId);
        }
    }

    private finalizeReceivedMedia(mediaId: string): void {
        const media = this.receivedMedia.get(mediaId);
        if (!media) return;

        // Reassemble file from chunks
        const sortedChunks: ArrayBuffer[] = [];
        for (let i = 0; i < media.totalChunks; i++) {
            const chunk = media.chunks.get(i);
            if (chunk) sortedChunks.push(chunk);
        }

        const blob = new Blob(sortedChunks, {
            type: media.mimeType
        });

        media.objectUrl = URL.createObjectURL(blob);
        media.isComplete = true;

        // Clear chunks to free memory
        media.chunks.clear();

        this.emit('mediaReady', {
            mediaId,
            name: media.name,
            type: media.type,
            url: media.objectUrl
        });
        console.log('🎉 Media ready emitted:', media.name, media.objectUrl);
    }

    /**
     * Share a local file with adaptive streaming
     */
    async shareMedia(file: File): Promise<string> {
        const mediaId = `media_${Date.now()}`;

        // Read file into chunks
        const arrayBuffer = await file.arrayBuffer();
        const chunks: ArrayBuffer[] = [];

        for (let offset = 0; offset < arrayBuffer.byteLength; offset += CHUNK_SIZE) {
            const chunk = arrayBuffer.slice(offset, offset + CHUNK_SIZE);
            chunks.push(chunk);
        }

        this.sendingSession = {
            file,
            chunks,
            totalChunks: chunks.length,
            chunkSize: CHUNK_SIZE,
            transferredChunks: 0,
            quality: this.connectionQuality,
            isTransferring: true,
            objectUrl: URL.createObjectURL(file)
        };

        // NOTE: media_start is now sent inside startBackgroundTransfer AFTER DataChannel is confirmed open
        // This fixes the issue where media_start was dropped before channel was ready

        // Start background transfer
        this.startBackgroundTransfer(mediaId);

        return mediaId;
    }

    private async startBackgroundTransfer(mediaId: string): Promise<void> {
        // FIX: Freeze session reference to avoid race condition with cleanup/stopSharing
        const session = this.sendingSession;
        const channel = this.dataChannel;

        if (!session || !channel) return;

        // Wait for channel to open if it's connecting
        if (channel.readyState === 'connecting') {
            console.log('⏳ DataChannel connecting, waiting...');
            let attempts = 0;
            // Use this.dataChannel to reread current state (avoids TypeScript literal type inference)
            while (this.dataChannel?.readyState !== 'open' && attempts < 50) { // Wait up to 5s
                await this.sleep(100);
                attempts++;
                // Check if session was cancelled while waiting
                if (this.sendingSession !== session) {
                    console.log('🛑 Session cancelled while waiting for channel');
                    return;
                }
            }
            if (this.dataChannel?.readyState !== 'open') {
                console.error('❌ DataChannel failed to open');
                this.emit('uploadError', { mediaId, error: 'Connection failed' });
                return;
            }
        }

        // FIX: Send media_start ONLY AFTER DataChannel is confirmed open
        // This ensures the receiver creates the media record before chunks arrive
        console.log('📤 Sending media_start after channel confirmed open');
        this.sendControlMessage({
            type: 'media_start',
            mediaId,
            name: session.file.name,
            mediaType: session.file.type.startsWith('video/') ? 'video' : 'audio',
            mimeType: session.file.type,
            totalChunks: session.totalChunks,
            fileSize: session.file.size,
            quality: this.connectionQuality
        });

        // Small delay to ensure media_start arrives before first chunk
        await this.sleep(50);

        const { chunks, totalChunks } = session;

        for (let i = 0; i < totalChunks; i++) {
            // FIX: Check if session is still the same AND still transferring
            if (this.sendingSession !== session || !session.isTransferring) {
                console.log('🛑 Session changed or stopped, aborting transfer');
                break;
            }

            // Wait for channel to be ready (use channel reference for bufferedAmount)
            while (channel.bufferedAmount > CHUNK_SIZE * 10) {
                await this.sleep(50);
                // Recheck session validity during wait
                if (this.sendingSession !== session || !session.isTransferring) return;
            }

            // Send chunk info first
            this.sendControlMessage({
                type: 'media_chunk_info',
                mediaId,
                chunkIndex: i,
                totalChunks
            });

            // Small delay to ensure order
            await this.sleep(5);

            // Send chunk data
            try {
                // Check if data channel is open before sending (use this.dataChannel for current state)
                if (this.dataChannel?.readyState !== 'open') {
                    console.warn('DataChannel not open, stopping transfer');
                    this.emit('uploadError', { mediaId, error: 'DataChannel not open' });
                    return;
                }

                // Final check before sending
                if (this.sendingSession !== session) return;

                channel.send(chunks[i]);
                session.transferredChunks++;

                // Emit progress
                const progress = ((i + 1) / totalChunks) * 100;
                this.emit('uploadProgress', { mediaId, progress });

            } catch (err) {
                console.error('Error sending chunk:', err);
                // Stop transfer on error instead of continuing
                this.emit('uploadError', { mediaId, error: String(err) });
                return;
            }

            // Adaptive delay based on quality
            const delay = this.connectionQuality === 'low' ? 20 :
                this.connectionQuality === 'medium' ? 10 : 5;
            await this.sleep(delay);
        }

        // Only send completion if session is still valid
        if (this.sendingSession === session) {
            this.sendControlMessage({
                type: 'media_complete',
                mediaId
            });
            this.emit('uploadComplete', { mediaId });
        }
    }

    /**
     * Stop sharing current media
     */
    stopSharing(): void {
        if (this.sendingSession) {
            this.sendingSession.isTransferring = false;

            // Revoke object URL
            if (this.sendingSession.objectUrl) {
                URL.revokeObjectURL(this.sendingSession.objectUrl);
            }

            this.sendControlMessage({
                type: 'media_stop',
                mediaId: 'current'
            });

            this.sendingSession = null;
        }
    }

    /**
     * Monitor connection quality and adjust accordingly
     */
    private startQualityMonitoring(): void {
        // Clear any existing interval first
        if (this.qualityMonitorInterval) {
            clearInterval(this.qualityMonitorInterval);
        }

        this.qualityMonitorInterval = setInterval(async () => {
            if (!this.peerConnection) return;

            try {
                const stats = await this.peerConnection.getStats();
                let totalBytesReceived = 0;
                let packetsLost = 0;

                stats.forEach((report) => {
                    if (report.type === 'inbound-rtp') {
                        totalBytesReceived += report.bytesReceived || 0;
                        packetsLost += report.packetsLost || 0;
                    }
                });

                // Calculate quality based on packet loss
                const lossRate = packetsLost / (packetsLost + totalBytesReceived / 1000);

                let newQuality: 'high' | 'medium' | 'low';
                if (lossRate < 0.01) {
                    newQuality = 'high';
                } else if (lossRate < 0.05) {
                    newQuality = 'medium';
                } else {
                    newQuality = 'low';
                }

                if (newQuality !== this.connectionQuality) {
                    this.connectionQuality = newQuality;
                    this.emit('qualityChanged', { quality: newQuality });

                    // Notify peer
                    this.sendControlMessage({
                        type: 'bandwidth_report',
                        bandwidth: newQuality
                    });
                }
            } catch (err) {
                // Stats not available yet
            }
        }, 3000);
    }

    private adjustQuality(quality: 'high' | 'medium' | 'low'): void {
        this.connectionQuality = quality;
        this.emit('qualityChanged', { quality });
    }

    private handleBandwidthReport(bandwidth: 'high' | 'medium' | 'low'): void {
        // Adjust our sending quality based on receiver's bandwidth
        if (this.sendingSession) {
            this.sendingSession.quality = bandwidth;
        }
    }

    private sendControlMessage(message: any): void {
        if (this.dataChannel?.readyState === 'open') {
            this.dataChannel.send(JSON.stringify(message));
        }
    }

    /**
     * Cleanup all resources - called when call ends
     */
    cleanup(): void {
        // Stop any active transfer
        if (this.sendingSession) {
            this.sendingSession.isTransferring = false;
            if (this.sendingSession.objectUrl) {
                URL.revokeObjectURL(this.sendingSession.objectUrl);
            }
        }

        // Cleanup received media
        this.receivedMedia.forEach((media) => {
            if (media.objectUrl) {
                URL.revokeObjectURL(media.objectUrl);
            }
            media.chunks.clear();
        });
        this.receivedMedia.clear();

        // Close data channel
        if (this.dataChannel) {
            this.dataChannel.close();
            this.dataChannel = null;
        }

        // Clear quality monitoring interval
        if (this.qualityMonitorInterval) {
            clearInterval(this.qualityMonitorInterval);
            this.qualityMonitorInterval = null;
        }

        this.sendingSession = null;
        this.peerConnection = null;
        this.messageHandlers.clear();

        // Run cleanup callbacks
        this.cleanupCallbacks.forEach(cb => cb());
        this.cleanupCallbacks = [];

        console.log('🧹 Media streaming service cleaned up');
    }

    /**
     * Get received media by ID
     */
    getReceivedMedia(mediaId: string): ReceivedMedia | undefined {
        return this.receivedMedia.get(mediaId);
    }

    /**
     * Get current transfer progress
     */
    getProgress(mediaId: string): number {
        const media = this.receivedMedia.get(mediaId);
        if (!media) return 0;
        return (media.receivedChunks / media.totalChunks) * 100;
    }

    /**
     * Check if media is ready to play
     */
    isMediaReady(mediaId: string): boolean {
        const media = this.receivedMedia.get(mediaId);
        return media?.isComplete ?? false;
    }

    /**
     * Event handling
     */
    on(event: string, handler: MessageHandler): void {
        const handlers = this.messageHandlers.get(event) || [];
        handlers.push(handler);
        this.messageHandlers.set(event, handlers);
    }

    off(event: string, handler: MessageHandler): void {
        const handlers = this.messageHandlers.get(event) || [];
        const index = handlers.indexOf(handler);
        if (index >= 0) handlers.splice(index, 1);
    }

    private emit(event: string, data: any): void {
        const handlers = this.messageHandlers.get(event) || [];
        handlers.forEach(h => h(data));
    }

    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Register cleanup callback
     */
    onCleanup(callback: () => void): void {
        this.cleanupCallbacks.push(callback);
    }

    /**
     * Get connection quality
     */
    getConnectionQuality(): 'high' | 'medium' | 'low' {
        return this.connectionQuality;
    }
}

// Export singleton instance
export const mediaStreamingService = new MediaStreamingService();
