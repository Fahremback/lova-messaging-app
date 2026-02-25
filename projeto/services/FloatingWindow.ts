import { registerPlugin } from '@capacitor/core';

export interface FloatingWindowPlugin {
    start(): Promise<void>;
    stop(): Promise<void>;
    setAudioMode(options: { mode: 'media' | 'communication' }): Promise<void>;
    requestIgnoreBatteryOptimizations(): Promise<void>;
    checkOverlayPermission(): Promise<{ granted: boolean }>;
    requestOverlayPermission(): Promise<{ requested: boolean }>;
}

const FloatingWindow = registerPlugin<FloatingWindowPlugin>('FloatingWindow');

export default FloatingWindow;
