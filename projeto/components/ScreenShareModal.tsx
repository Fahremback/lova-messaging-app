import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Monitor, Maximize, Layout, Film, FileText, Music, AlertTriangle } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import ScreenShare from '../services/ScreenShare';

interface ScreenSource {
    id: string;
    name: string;
    thumbnail: string; // Data URL
    appIcon?: string | null;
}

interface ScreenShareModalProps {
    isOpen: boolean;
    onClose: () => void;
    onStartShare: (options: ScreenShareOptions) => void;
}

export interface ScreenShareOptions {
    sourceId?: string; // If Electron
    audio: boolean;
    mode: 'quality' | 'text'; // 'quality' = movies/games, 'text' = static/meetings
    useNative?: boolean; // If using native Android screen share
}

export const ScreenShareModal: React.FC<ScreenShareModalProps> = ({ isOpen, onClose, onStartShare }) => {
    const { t } = useTranslation();
    const [sources, setSources] = useState<ScreenSource[]>([]);
    const [selectedSource, setSelectedSource] = useState<string | null>(null);
    const [includeAudio, setIncludeAudio] = useState(true);
    const [mode, setMode] = useState<'quality' | 'text'>('text');
    const [isElectron, setIsElectron] = useState(false);
    const [loading, setLoading] = useState(false);

    // Detect if running on native Android
    const isNativeAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

    useEffect(() => {
        if (!isOpen) return;

        // On native Android, immediately request native screen share
        if (isNativeAndroid) {
            handleNativeScreenShare();
            return;
        }

        // Check for Electron
        const checkElectron = async () => {
            setLoading(true);
            try {
                // @ts-ignore
                if (window.require) {
                    // @ts-ignore
                    const electron = window.require('electron');
                    setIsElectron(true);

                    const src = await electron.desktopCapturer.getSources({
                        types: ['window', 'screen'],
                        thumbnailSize: { width: 320, height: 180 }
                    });

                    const formatted: ScreenSource[] = src.map((s: any) => ({
                        id: s.id,
                        name: s.name,
                        thumbnail: s.thumbnail.toDataURL(),
                        appIcon: s.appIcon?.toDataURL()
                    }));

                    setSources(formatted);
                }
            } catch (e) {
                console.log('Not in Electron or error loading sources:', e);
                setIsElectron(false);
            } finally {
                setLoading(false);
            }
        };

        checkElectron();
    }, [isOpen]);

    // Handle native Android screen share using MediaProjection
    const handleNativeScreenShare = async () => {
        try {
            // Request native screen share permission via the ScreenShare plugin
            const result = await ScreenShare.requestScreenShare();

            if (result.granted) {
                // Android screen share via MediaProjection was approved
                // The native side starts the foreground service and MediaProjection
                // For web-based WebRTC, we need to use getDisplayMedia fallback
                // since MediaProjection stream can't be directly passed to JS

                // Try to get the stream via standard API (works on some Android versions)
                try {
                    const mediaStream = await navigator.mediaDevices.getDisplayMedia({
                        video: {
                            width: { ideal: 1920, max: 1920 },
                            height: { ideal: 1080, max: 1080 },
                            frameRate: { ideal: 30 }
                        },
                        audio: includeAudio
                    });

                    // Successfully got the stream, use it
                    onStartShare({
                        audio: includeAudio,
                        mode,
                        useNative: true
                    });

                    // Store the stream globally for CallInterface to pick up
                    (window as any).__screenShareStream = mediaStream;

                } catch (displayErr) {
                    // getDisplayMedia not supported on this Android version/WebView
                    console.warn('getDisplayMedia failed on Android:', displayErr);
                    alert('O compartilhamento de tela não é suportado nesta versão do Android. Use a versão web ou desktop.');
                }
            } else {
                console.log('Screen share permission denied');
            }

            onClose();
        } catch (err) {
            console.error('Native screen share error:', err);
            alert('Erro ao iniciar compartilhamento de tela. Verifique as permissões.');
            onClose();
        }
    };

    const handleConfirm = () => {
        if (isElectron && !selectedSource) {
            alert(t('screenShare.selectError'));
            return;
        }

        onStartShare({
            sourceId: selectedSource || undefined,
            audio: includeAudio,
            mode
        });
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-[#222e35] w-full max-w-3xl rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-white/10">

                {/* Header */}
                <div className="flex justify-between items-center p-4 border-b border-white/5 bg-[#2a3942]">
                    <h2 className="text-[#e9edef] text-lg font-medium flex items-center gap-2">
                        <Monitor size={20} className="text-[#00a884]" />
                        {t('screenShare.title')}
                    </h2>
                    <button onClick={onClose} className="text-[#8696a0] hover:text-[#e9edef] transition">
                        <X size={24} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#111b21] custom-scrollbar">

                    {/* Settings Section */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">

                        {/* Audio Toggle */}
                        <div className="bg-[#1f2c34] p-4 rounded-lg border border-white/5">
                            <label className="flex items-start gap-3 cursor-pointer group">
                                <div className={`mt-1 w-5 h-5 rounded border flex items-center justify-center transition ${includeAudio ? 'bg-[#00a884] border-[#00a884]' : 'border-[#8696a0] group-hover:border-[#e9edef]'}`}>
                                    {includeAudio && <Monitor size={14} className="text-white" />}
                                </div>
                                <input type="checkbox" className="hidden" checked={includeAudio} onChange={e => setIncludeAudio(e.target.checked)} />
                                <div>
                                    <span className="text-[#e9edef] font-medium block">{t('screenShare.audio')}</span>
                                    <span className="text-[#8696a0] text-sm">
                                        {t('screenShare.audioDesc')}
                                    </span>
                                </div>
                            </label>
                        </div>

                        {/* Mode Selection */}
                        <div className="bg-[#1f2c34] p-4 rounded-lg border border-white/5">
                            <span className="text-[#e9edef] font-medium block mb-3">{t('screenShare.mode')}</span>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setMode('text')}
                                    className={`flex-1 py-2 px-3 rounded text-sm font-medium transition flex items-center justify-center gap-2 ${mode === 'text' ? 'bg-[#00a884] text-white' : 'bg-white/5 text-[#8696a0] hover:bg-white/10'}`}
                                >
                                    <FileText size={16} /> {t('screenShare.textMode')}
                                </button>
                                <button
                                    onClick={() => setMode('quality')}
                                    className={`flex-1 py-2 px-3 rounded text-sm font-medium transition flex items-center justify-center gap-2 ${mode === 'quality' ? 'bg-[#00a884] text-white' : 'bg-white/5 text-[#8696a0] hover:bg-white/10'}`}
                                >
                                    <Film size={16} /> {t('screenShare.qualityMode')}
                                </button>
                            </div>
                            <p className="text-[#8696a0] text-xs mt-2">
                                {mode === 'text'
                                    ? t('screenShare.textDesc')
                                    : t('screenShare.qualityDesc')}
                            </p>
                            {mode === 'quality' && (
                                <div className="mt-2 flex items-center gap-2 text-yellow-500 text-xs bg-yellow-500/10 p-2 rounded">
                                    <AlertTriangle size={12} />
                                    <span>{t('screenShare.warning')}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Source Picker (Electron only) */}
                    {isElectron ? (
                        <div>
                            <h3 className="text-[#e9edef] font-medium mb-4 flex items-center gap-2">
                                <Layout size={18} className="text-[#8696a0]" />
                                {t('screenShare.selectWindow')}
                            </h3>

                            {loading ? (
                                <div className="flex justify-center py-10">
                                    <div className="w-8 h-8 border-4 border-[#00a884] border-t-transparent rounded-full animate-spin"></div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                    {sources.map(source => (
                                        <div
                                            key={source.id}
                                            onClick={() => setSelectedSource(source.id)}
                                            className={`relative cursor-pointer group rounded-lg overflow-hidden border-2 transition-all ${selectedSource === source.id ? 'border-[#00a884] ring-2 ring-[#00a884]/20' : 'border-transparent hover:border-white/20'}`}
                                        >
                                            <div className="aspect-video bg-black flex items-center justify-center p-2">
                                                <img src={source.thumbnail} alt={source.name} className="max-w-full max-h-full object-contain" />
                                            </div>
                                            <div className="bg-[#1f2c34] p-3">
                                                <div className="text-[#e9edef] text-xs font-medium truncate" title={source.name}>
                                                    {source.name}
                                                </div>
                                            </div>
                                            {selectedSource === source.id && (
                                                <div className="absolute top-2 right-2 bg-[#00a884] text-white p-1 rounded-full shadow-lg">
                                                    <Monitor size={14} />
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ) : (
                        /* Standard Web Fallback */
                        <div className="text-center py-10 bg-[#1f2c34] rounded-lg border border-dashed border-white/10">
                            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Monitor size={32} className="text-[#8696a0]" />
                            </div>
                            <h3 className="text-[#e9edef] font-medium">{t('screenShare.nativeSelector')}</h3>
                            <p className="text-[#8696a0] text-sm mt-2 max-w-sm mx-auto">
                                {t('screenShare.nativeDesc')}
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-white/5 bg-[#1f2c34] flex justify-end gap-3 rounded-b-xl">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 rounded text-[#e9edef] hover:bg-white/5 transition text-sm font-medium"
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        onClick={handleConfirm}
                        disabled={isElectron && !selectedSource}
                        className="bg-[#00a884] hover:bg-[#008f70] disabled:opacity-50 disabled:cursor-not-allowed text-[#111b21] px-6 py-2 rounded font-medium transition shadow-lg flex items-center gap-2"
                    >
                        {isElectron ? t('screenShare.shareSelection') : t('screenShare.continue')}
                    </button>
                </div>

            </div>
        </div>
    );
};
