import { io, Socket } from 'socket.io-client';

// Define the URL of your backend
const SOCKET_URL = import.meta.env.VITE_API_URL || 'https://nortesulinformatica.com';
// Use localhost if running locally and backend is local, but typically points to your API.
// Allowing override via env var.

class SocketService {
    public socket: Socket | null = null;

    connect(userId: string, token: string) {
        if (this.socket) return;

        this.socket = io(SOCKET_URL, {
            auth: { token }, // Add auth token here
            transports: ['websocket', 'polling'],
        });

        this.socket.on('connect', () => {
            console.log('✅ Connected to Socket.IO Server:', this.socket?.id);
            // 'join' is now handled by backend middleware automatically via token userId
        });

        this.socket.on('disconnect', () => {
            console.log('❌ Disconnected from Socket.IO Server');
        });

        this.socket.on('connect_error', (err) => {
            console.error('⚠️ Socket Connection Error:', err.message);
        });
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
    }

    emit(event: string, data: any) {
        if (this.socket) {
            this.socket.emit(event, data);
        } else {
            console.warn('Socket not initialized. Cannot emit:', event);
        }
    }

    on(event: string, callback: (...args: any[]) => void) {
        if (this.socket) {
            this.socket.on(event, callback);
        }
    }

    off(event: string) {
        if (this.socket) {
            this.socket.off(event);
        }
    }
}

export const socketService = new SocketService();
