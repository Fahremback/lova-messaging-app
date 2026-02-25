import React, { useRef, useState, useEffect } from 'react';
import { X, Camera, SwitchCamera, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface CameraModalProps {
    onClose: () => void;
    onCapture: (imageBlob: Blob) => void;
}

export const CameraModal: React.FC<CameraModalProps> = ({ onClose, onCapture }) => {
    const { t } = useTranslation();
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [capturedImage, setCapturedImage] = useState<string | null>(null);
    const [cameraFacingMode, setCameraFacingMode] = useState<'user' | 'environment'>('environment');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        startCamera();
        return () => stopCamera();
    }, [cameraFacingMode]);

    const startCamera = async () => {
        stopCamera();
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: cameraFacingMode }
            });
            setStream(mediaStream);
            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;
            }
        } catch (err) {
            console.error("Camera access error:", err);
            setError(t('chat.error.cameraAccess'));
        }
    };

    const stopCamera = () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
    };

    const handleCapture = () => {
        if (videoRef.current && canvasRef.current) {
            const context = canvasRef.current.getContext('2d');
            if (context) {
                const { videoWidth, videoHeight } = videoRef.current;
                canvasRef.current.width = videoWidth;
                canvasRef.current.height = videoHeight;
                context.drawImage(videoRef.current, 0, 0, videoWidth, videoHeight);
                const dataUrl = canvasRef.current.toDataURL('image/jpeg');
                setCapturedImage(dataUrl);
            }
        }
    };

    const handleConfirm = async () => {
        if (capturedImage) {
            const res = await fetch(capturedImage);
            const blob = await res.blob();
            onCapture(blob);
            onClose();
        }
    };

    const handleRetake = () => {
        setCapturedImage(null);
    };

    const toggleCamera = () => {
        setCameraFacingMode(prev => prev === 'user' ? 'environment' : 'user');
    };

    return (
        <div className="fixed inset-0 z-[1000] bg-black flex flex-col items-center justify-center animate-in fade-in duration-200">
            {/* Header */}
            <div className="absolute top-0 w-full p-4 flex justify-between items-center z-10 bg-gradient-to-b from-black/50 to-transparent">
                <button onClick={onClose} className="p-2 rounded-full bg-black/20 text-white hover:bg-black/40 backdrop-blur-sm transition">
                    <X size={24} />
                </button>
                <span className="text-white font-medium text-lg drop-shadow-md">{t('chat.attach.camera')}</span>
                <button onClick={toggleCamera} className="p-2 rounded-full bg-black/20 text-white hover:bg-black/40 backdrop-blur-sm transition">
                    <SwitchCamera size={24} />
                </button>
            </div>

            {/* Error Message */}
            {error && (
                <div className="absolute inset-0 flex items-center justify-center bg-black">
                    <div className="text-white text-center p-4">
                        <p>{error}</p>
                        <button onClick={onClose} className="mt-4 px-4 py-2 bg-[#00a884] rounded-lg">
                            {t('common.close')}
                        </button>
                    </div>
                </div>
            )}

            {/* Camera View / Preview */}
            <div className="w-full h-full flex items-center justify-center relative bg-black">
                {!capturedImage ? (
                    <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <img src={capturedImage} alt="Captured" className="w-full h-full object-contain bg-black" />
                )}
            </div>

            {/* Hidden Canvas for Capture */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Controls */}
            <div className="absolute bottom-0 w-full p-8 flex justify-center items-center bg-gradient-to-t from-black/80 to-transparent gap-10">
                {!capturedImage ? (
                    <button
                        onClick={handleCapture}
                        className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center group hover:scale-105 transition"
                    >
                        <div className="w-16 h-16 bg-white rounded-full transition-transform group-active:scale-90"></div>
                    </button>
                ) : (
                    <>
                        <button onClick={handleRetake} className="flex flex-col items-center text-white gap-2">
                            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 truncate backdrop-blur-sm">
                                <X size={24} />
                            </div>
                            <span className="text-sm shadow-black drop-shadow-md">Tirar outra</span>
                        </button>
                        <button onClick={handleConfirm} className="flex flex-col items-center text-[#25d366] gap-2">
                            <div className="w-16 h-16 rounded-full bg-[#00a884] flex items-center justify-center hover:bg-[#008f70] shadow-lg">
                                <Check size={32} className="text-white" />
                            </div>
                            <span className="text-sm text-white shadow-black drop-shadow-md">Enviar</span>
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};
