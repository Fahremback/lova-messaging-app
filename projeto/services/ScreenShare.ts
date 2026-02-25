import { registerPlugin } from '@capacitor/core';

export interface ScreenShareResult {
    granted: boolean;
    resultCode: number;
}

export interface ScreenSharePlugin {
    /**
     * Request native screen share permission from Android
     * Shows the system dialog like Discord/WhatsApp
     */
    requestScreenShare(): Promise<ScreenShareResult>;

    /**
     * Stop screen sharing
     */
    stopScreenShare(): Promise<void>;
}

const ScreenShare = registerPlugin<ScreenSharePlugin>('ScreenShare', {
    web: () => import('./ScreenShareWeb').then(m => new m.ScreenShareWeb()),
});

export default ScreenShare;
