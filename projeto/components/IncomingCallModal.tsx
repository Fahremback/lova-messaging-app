import React from 'react';
import { useTranslation } from 'react-i18next';
import { Phone, PhoneOff, Video } from 'lucide-react';

interface IncomingCallModalProps {
    callerName: string;
    callerAvatar?: string;
    callType: 'audio' | 'video';
    onAccept: () => void;
    onReject: () => void;
}

export const IncomingCallModal: React.FC<IncomingCallModalProps> = ({
    callerName,
    callerAvatar,
    callType,
    onAccept,
    onReject
}) => {
    const { t } = useTranslation();
    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[100] animate-pulse">
            <div className="bg-[#202c33] rounded-2xl p-8 max-w-sm w-full mx-4 shadow-2xl border border-[#3b4a54]">
                {/* Avatar */}
                <div className="flex justify-center mb-6">
                    <div className="w-24 h-24 rounded-full bg-[#00a884] flex items-center justify-center text-white text-4xl font-bold overflow-hidden ring-4 ring-[#00a884]/30">
                        {callerAvatar ? (
                            <img src={callerAvatar} alt="Caller" className="w-full h-full object-cover" />
                        ) : (
                            callerName.charAt(0).toUpperCase()
                        )}
                    </div>
                </div>

                {/* Caller info */}
                <div className="text-center mb-8">
                    <h2 className="text-2xl font-semibold text-white mb-2">
                        {callerName}
                    </h2>
                    <p className="text-[#8696a0] flex items-center justify-center gap-2">
                        {callType === 'video' ? (
                            <>
                                <Video size={18} />
                                {t('call.incomingVideo')}
                            </>
                        ) : (
                            <>
                                <Phone size={18} />
                                {t('call.incomingVoice')}
                            </>
                        )}
                    </p>
                </div>

                {/* Action buttons */}
                <div className="flex justify-center gap-8">
                    {/* Reject */}
                    <button
                        onClick={onReject}
                        className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 transition-all flex items-center justify-center shadow-lg hover:scale-110"
                        title={t('call.decline')}
                    >
                        <PhoneOff size={28} className="text-white" />
                    </button>

                    {/* Accept */}
                    <button
                        onClick={onAccept}
                        className="w-16 h-16 rounded-full bg-[#00a884] hover:bg-[#00c896] transition-all flex items-center justify-center shadow-lg animate-pulse hover:scale-110"
                        title={t('call.accept')}
                    >
                        <Phone size={28} className="text-white" />
                    </button>
                </div>
            </div>
        </div>
    );
};
