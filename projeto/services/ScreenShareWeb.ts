import type { ScreenSharePlugin, ScreenShareResult } from './ScreenShare';

/**
 * Web fallback for ScreenShare plugin
 * On web/desktop, uses the standard getDisplayMedia API
 */
export class ScreenShareWeb implements ScreenSharePlugin {
    async requestScreenShare(): Promise<ScreenShareResult> {
        try {
            // On web, we use the standard getDisplayMedia API
            // This will show the browser's native screen share picker
            const stream = await navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: true
            });

            // Store the stream globally so it can be accessed by the call interface
            (window as any).__screenShareStream = stream;

            return {
                granted: true,
                resultCode: 0
            };
        } catch (error) {
            console.error('Screen share request failed:', error);
            return {
                granted: false,
                resultCode: -1
            };
        }
    }

    async stopScreenShare(): Promise<void> {
        const stream = (window as any).__screenShareStream as MediaStream | undefined;
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            (window as any).__screenShareStream = null;
        }
    }
}
