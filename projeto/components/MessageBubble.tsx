import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { Message, Reaction } from '../types';
import { format } from 'date-fns';
import { Check, CheckCheck, ChevronDown, Star, Trash2, Copy, CornerUpLeft, Play, Pause, FileText, Download, Mic, Smile, X } from 'lucide-react';

interface User {
    id: string;
    name: string;
}

interface MessageBubbleProps {
    message: Message;
    contactName: string; // needed for reply context if not 'me'
    currentUser: { id: string; name: string };
    onReply: (msg: Message) => void;
    onDelete: (id: string) => void;
    onStar: (id: string) => void;
    onReact: (id: string, reaction: string, isRemoval?: boolean) => void;
    onMediaClick?: (url: string, type: 'image' | 'video') => void;
    senderAvatar?: string;
    chatPartnerName: string; // Passed from ChatWindow
}

// --- Helper Components ---

const AudioPlayer = ({ src, duration, avatarUrl }: { src: string, duration?: number, avatarUrl?: string }) => {
    const audioRef = useRef<HTMLAudioElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);

    // Audio debugging
    useEffect(() => {
        if (src) console.log('AudioPlayer mounted with src:', src);
        else console.warn('AudioPlayer mounted without src');
    }, [src]);

    const togglePlay = async () => {
        if (audioRef.current) {
            try {
                if (isPlaying) {
                    audioRef.current.pause();
                } else {
                    if (!audioRef.current.src) {
                        console.warn("Audio source not loaded yet.");
                        return;
                    }
                    console.log("Attempting to play audio:", audioRef.current.src);
                    await audioRef.current.play();
                }
            } catch (err) {
                console.error("Audio playback error:", err);
                setIsPlaying(false);
            }
        }
    };
    // ... (rest of AudioPlayer hooks)

    // ...



    useLayoutEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        // Reset state when src changes
        setIsPlaying(false);
        setProgress(0);
        setCurrentTime(0);

        const onTimeUpdate = () => {
            if (audio.duration && !isNaN(audio.duration)) {
                setCurrentTime(audio.currentTime);
                setProgress((audio.currentTime / audio.duration) * 100);
            }
        };
        const onEnded = () => {
            setIsPlaying(false);
            setProgress(0);
            setCurrentTime(0);
        };
        const onPlay = () => setIsPlaying(true);
        const onPause = () => setIsPlaying(false);

        audio.addEventListener('timeupdate', onTimeUpdate);
        audio.addEventListener('ended', onEnded);
        audio.addEventListener('play', onPlay);
        audio.addEventListener('pause', onPause);

        return () => {
            audio.removeEventListener('timeupdate', onTimeUpdate);
            audio.removeEventListener('ended', onEnded);
            audio.removeEventListener('play', onPlay);
            audio.removeEventListener('pause', onPause);
        };
    }, [src]);

    const formatTime = (time: number) => {
        if (!time || isNaN(time)) return "0:00";
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    return (
        <div className="flex items-center gap-3 min-w-[280px] pr-2">
            <audio ref={audioRef} src={src} preload="metadata" />
            <div className="relative z-10">
                <img
                    src={avatarUrl || "https://ui-avatars.com/api/?name=User&background=random"}
                    className="w-12 h-12 rounded-full object-cover"
                    alt="Avatar"
                />
                <div className="absolute bottom-0 right-0 bg-[#25D366] rounded-full w-5 h-5 flex items-center justify-center border-[1.5px] border-[#fff] dark:border-[#0b141a]">
                    <Mic size={11} fill="white" className="text-white" />
                </div>
            </div>

            <button onClick={togglePlay} className="text-[#54656f] dark:text-[#8696a0] hover:text-[#00a884] transition">
                {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
            </button>

            <div className="flex flex-col flex-1 gap-1">
                <div className="w-full h-8 flex items-center gap-[2px] opacity-60">
                    {/* Fake Waveform - Visual only */}
                    {Array.from({ length: 30 }).map((_, i) => (
                        <div
                            key={i}
                            className={`w-1 rounded-full transition-colors ${i / 30 * 100 < progress ? 'bg-[#00a884]' : 'bg-[#8696a0]'}`}
                            style={{ height: `${Math.max(20, Math.random() * 100)}%` }}
                        />
                    ))}
                </div>
                <div className="flex justify-between text-[11px] text-[#667781] dark:text-[#8696a0] font-medium">
                    <span>{formatTime(currentTime)}</span>
                    <span>{formatTime(duration || 0)}</span>
                </div>
            </div>
        </div>
    );
};

const DocumentBubble = ({ fileName, fileSize }: { fileName: string, fileSize: string }) => {
    const { t } = useTranslation();
    return (
        <div className="flex items-center gap-3 bg-black/5 dark:bg-black/20 p-3 rounded-lg max-w-[300px]">
            <div className="bg-[#f0f2f5] dark:bg-[#2a3942] p-2 rounded-lg">
                <FileText size={24} className="text-[#54656f] dark:text-[#aebac1]" />
            </div>
            <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate text-[#111b21] dark:text-[#e9edef]">{fileName}</div>
                <div className="text-xs text-[#54656f] dark:text-[#8696a0]">{fileSize} • PDF</div>
            </div>
            <button className="p-2 text-[#54656f] dark:text-[#8696a0] border border-gray-300 dark:border-white/10 rounded-full">
                <Download size={20} />
            </button>
        </div>
    );
};

// --- Portal Components ---

const MessageMenu = ({
    position,
    onClose,
    onAction,
    message
}: {
    position: { top?: number; bottom?: number; left: number; right?: number; align: 'left' | 'right' | 'center' };
    onClose: () => void;
    onAction: (action: string, param?: any) => void;
    message: Message;
}) => {
    const { t } = useTranslation();
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [onClose]);

    // Adjust position styles for center alignment
    const style: React.CSSProperties = {
        position: 'fixed',
        zIndex: 9999,
        top: position.top,
        bottom: position.bottom,
    };

    if (position.align === 'center') {
        style.left = '50%';
        style.transform = 'translateX(-50%)';
        style.width = '90%';
        style.maxWidth = '300px';
    } else if (position.align === 'right') {
        style.right = (position.right || 0) + 10; // add some padding
    } else {
        style.left = position.left;
    }

    return createPortal(
        <>
            <div className="fixed inset-0 z-[9998] bg-black/20" onClick={onClose} />
            <div
                ref={menuRef}
                style={style}
                className="bg-white dark:bg-[#233138] shadow-2xl rounded-xl py-2 animate-in fade-in zoom-in-95 duration-100 text-[#3b4a54] dark:text-[#d1d7db] text-sm border border-gray-100 dark:border-white/5 min-w-[200px]"
            >
                {/* ... menu content logic ... */}
                <ul className="flex flex-col">
                    <li onClick={() => onAction('reply')} className="px-5 py-3.5 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer flex items-center gap-4 text-[15px]">
                        <CornerUpLeft size={20} /> {t('message.menu.reply')}
                    </li>
                    <li onClick={() => onAction('copy')} className="px-5 py-3.5 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer flex items-center gap-4 text-[15px]">
                        <Copy size={20} /> {t('message.menu.copy')}
                    </li>
                    <li onClick={() => onAction('star')} className="px-5 py-3.5 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer flex items-center gap-4 text-[15px]">
                        <Star size={20} /> {message.starred ? t('message.menu.unstar') : t('message.menu.star')}
                    </li>
                    <li onClick={() => onAction('delete')} className="px-5 py-3.5 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer flex items-center gap-4 text-[#ea0038] text-[15px]">
                        <Trash2 size={20} /> {t('message.menu.delete')}
                    </li>
                    <li className="border-t border-gray-100 dark:border-white/10 my-2"></li>
                    <div className="px-3 py-1 flex justify-between gap-1">
                        {['👍', '❤️', '😂', '😮', '😭', '🙏'].map(emoji => (
                            <button key={emoji} onClick={() => onAction('react', emoji)} className="text-2xl hover:bg-black/5 rounded-full p-2.5 transition active:scale-90">
                                {emoji}
                            </button>
                        ))}
                    </div>
                </ul>
            </div>
        </>,
        document.body
    );
};

// ... Reaction details modal ...

// --- Main Component ---

export const MessageBubble = ({
    message,
    contactName,
    currentUser,
    onReply,
    onDelete,
    onStar,
    onReact,
    onMediaClick,
    senderAvatar,
    chatPartnerName
}: MessageBubbleProps) => {
    const { t } = useTranslation();
    const isMe = message.senderId === 'me' || message.senderId === currentUser.id;
    const isUploading = message.status === 'uploading';

    const [showMenu, setShowMenu] = useState(false);
    const [menuPosition, setMenuPosition] = useState<{ top?: number; bottom?: number; left: number; right?: number; align: 'left' | 'right' | 'center' } | null>(null);
    const bubbleRef = useRef<HTMLDivElement>(null);

    // Reactions Modal
    const [showReactionDetails, setShowReactionDetails] = useState(false);

    // Long press logic
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    const handleStartPress = (e: React.TouchEvent | React.MouseEvent) => {
        timerRef.current = setTimeout(() => {
            handleMenuOpen(e);
        }, 500); // 500ms long press
    };

    const handleEndPress = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    };

    const handleMenuOpen = (e: React.TouchEvent | React.MouseEvent | Event) => {
        // e.preventDefault(); // Prevent default browser menu if needed
        if (bubbleRef.current) {
            const rect = bubbleRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const MENU_HEIGHT = 300;

            const isMobile = window.innerWidth < 768;

            let isUp = spaceBelow < MENU_HEIGHT;

            // Correction for tall messages or tight spaces
            if (isUp && rect.top < MENU_HEIGHT) {
                // If not enough space above, check if there is more space below
                if (spaceBelow > rect.top) {
                    isUp = false;
                }
            }

            // If both sides are tight, center vertically (approximate)
            const forceCenter = spaceBelow < MENU_HEIGHT && rect.top < MENU_HEIGHT;

            setMenuPosition({
                top: forceCenter ? (window.innerHeight / 2) - (MENU_HEIGHT / 2) : (isUp ? undefined : rect.bottom + 5),
                bottom: forceCenter ? undefined : (isUp ? window.innerHeight - rect.top + 5 : undefined),
                left: rect.left,
                right: window.innerWidth - rect.right,
                align: isMobile ? 'center' : (isMe ? 'right' : 'left')
            });
            setShowMenu(true);
        }
    };

    const handleMenuAction = (action: string, param?: any) => {
        setShowMenu(false);
        switch (action) {
            case 'reply': onReply(message); break;
            case 'copy': navigator.clipboard.writeText(message.text); break;
            case 'delete': onDelete(message.id); break;
            case 'star': onStar(message.id); break;
            case 'react': onReact(message.id, param); break;
        }
    };

    const bubbleClasses = isMe
        ? 'bg-[#d9fdd3] dark:bg-[#005c4b] rounded-tr-none'
        : 'bg-white dark:bg-[#202c33] rounded-tl-none';

    // Group reactions with backward compatibility for string[]
    const groupedReactions = (message.reactions || []).reduce((acc, r: any) => {
        const emoji = typeof r === 'string' ? r : (r.emoji || '❓');
        if (emoji && emoji !== 'undefined') {
            acc[emoji] = (acc[emoji] || 0) + 1;
        }
        return acc;
    }, {} as Record<string, number>);

    return (
        <>
            {showMenu && menuPosition && (
                <MessageMenu
                    position={menuPosition}
                    onClose={() => setShowMenu(false)}
                    onAction={handleMenuAction}
                    message={message}
                />
            )}

            {showReactionDetails && (
                <ReactionDetailsModal
                    reactions={message.reactions || []}
                    currentUser={currentUser}
                    chatPartnerName={chatPartnerName}
                    onClose={() => setShowReactionDetails(false)}
                    onRemove={(emoji) => onReact(message.id, emoji, true)}
                />
            )}

            <div className={`flex mb-1 ${isMe ? 'justify-end' : 'justify-start'} group relative select-none`}>
                <div
                    ref={bubbleRef}
                    className={`relative max-w-[85%] md:max-w-[65%] rounded-lg shadow-sm leading-[19px] ${bubbleClasses} ${message.attachment ? 'p-1' : 'px-2 py-1.5'} min-w-[100px] transition-colors`}
                    onTouchStart={handleStartPress}
                    onTouchEnd={handleEndPress}
                    onTouchMove={handleEndPress} // Cancel if user scrolls
                    onMouseDown={handleStartPress}
                    onMouseUp={handleEndPress}
                    onMouseLeave={handleEndPress}
                    onContextMenu={(e) => { e.preventDefault(); handleMenuOpen(e); }}
                >

                    {/* Menu Button (Chevron) - HIDDEN ON MOBILE (via CSS logic or simply remove since we have long press) */}
                    {/* User requested to remove or hide it as it's hard to click. We can keep it for desktop hover if needed, or remove. Let's hide it on mobile. */}
                    <button
                        className={`hidden md:block absolute top-0 right-0 z-20 p-1 opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-l ${isMe ? 'from-[#d9fdd3] dark:from-[#005c4b]' : 'from-white dark:from-[#202c33]'} to-transparent rounded-tr-lg pl-6`}
                        onClick={(e) => { e.stopPropagation(); handleMenuOpen(e); }}
                    >
                        <ChevronDown size={18} className="text-[#8696a0]" />
                    </button>

                    {/* Reply Context */}
                    {message.replyTo && (
                        <div className={`mx-1 mt-1 mb-1 rounded-[4px] border-l-[4px] px-2 py-1 text-xs cursor-pointer bg-black/5 dark:bg-black/20 border-l-[#008069]`}>
                            <span className="font-medium text-[#008069] dark:text-[#00a884] mb-0.5 block">{message.replyTo.senderName}</span>
                            <span className="text-[#54656f] dark:text-[#aebac1] line-clamp-1">{message.replyTo.text}</span>
                        </div>
                    )}

                    {/* --- Attachment Rendering --- */}
                    {message.attachment && (
                        <div className="mb-1">
                            {isUploading && (
                                <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 rounded-lg">
                                    <div className="relative w-12 h-12">
                                        <svg className="w-full h-full" viewBox="0 0 100 100">
                                            <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="8" />
                                            <circle
                                                cx="50" cy="50" r="45" fill="none" stroke="#00a884" strokeWidth="8"
                                                strokeDasharray="283"
                                                strokeDashoffset={283 - (283 * (message.uploadProgress || 0)) / 100}
                                                strokeLinecap="round"
                                                className="transition-all duration-300 ease-linear origin-center -rotate-90"
                                            />
                                        </svg>
                                    </div>
                                </div>
                            )}

                            {message.attachment.type === 'image' && (
                                <div
                                    className="rounded-lg overflow-hidden cursor-pointer relative w-[260px] h-[260px] sm:w-[320px] sm:h-[320px] aspect-square bg-[#cfd8dc] dark:bg-[#374248]"
                                    onClick={() => !isUploading && onMediaClick?.(message.attachment!.url, 'image')}
                                >
                                    <img
                                        src={message.attachment.url}
                                        alt={t('message.image')}
                                        onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement!.innerText = `❌ ${t('message.error.imageLoad')}`; }}
                                        className={`w-full h-full object-cover rounded-lg transition-opacity duration-300 ${isUploading ? 'opacity-50 blur-sm' : 'opacity-100'}`}
                                    />
                                </div>
                            )}

                            {message.attachment.type === 'video' && (
                                <div
                                    className="rounded-lg overflow-hidden cursor-pointer relative w-[260px] h-[260px] sm:w-[320px] sm:h-[320px] aspect-square bg-black"
                                    onClick={() => !isUploading && onMediaClick?.(message.attachment!.url, 'video')}
                                >
                                    <video
                                        src={`${message.attachment.url}#t=0.1`}
                                        className={`w-full h-full object-cover ${isUploading ? 'opacity-50 blur-sm' : 'opacity-80 group-hover:opacity-60 transition-opacity'}`}
                                        muted
                                        preload="metadata"
                                    />
                                    {!isUploading && (
                                        <>
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <div className="bg-black/50 p-4 rounded-full backdrop-blur-[2px] shadow-lg ring-1 ring-white/20">
                                                    <Play size={32} className="text-white fill-white ml-1" />
                                                </div>
                                            </div>
                                            <div className="absolute bottom-2 left-2 flex items-center gap-1.5 bg-black/60 px-3 py-1.5 rounded-lg backdrop-blur-md border border-white/10">
                                                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                                <span className="text-xs text-white font-medium drop-shadow-md">{t('message.video')}</span>
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}

                            {message.attachment.type === 'document' && (
                                <div className="p-1">
                                    <DocumentBubble
                                        fileName={message.attachment.fileName || t('message.document')}
                                        fileSize={message.attachment.fileSize || '0 KB'}
                                    />
                                </div>
                            )}

                            {message.attachment.type === 'audio' && (
                                <div className="py-2 pl-2">
                                    <AudioPlayer src={message.attachment.url} duration={message.attachment.duration} avatarUrl={senderAvatar} />
                                </div>
                            )}
                        </div>
                    )}

                    {/* Text Message */}
                    {message.text && (
                        <span className={`break-words whitespace-pre-wrap text-[#111b21] dark:text-[#e9edef] block pb-2 ${message.attachment ? 'px-2 pt-1' : 'pr-16'}`}>
                            {message.text}
                        </span>
                    )}

                    {/* Metadata: Time, Star, Checkmarks */}
                    <div className={`absolute bottom-1 right-2 flex items-center space-x-1 ${message.attachment?.type === 'image' || message.attachment?.type === 'video' ? 'text-white drop-shadow-md' : 'text-[#667781] dark:text-[#8696a0]'}`}>
                        {message.starred && <Star size={10} className="fill-current" />}
                        <span className="text-[11px]">
                            {format(new Date(message.timestamp), 'HH:mm')}
                        </span>
                        {isMe && !isUploading && (
                            <span className={`${message.status === 'read' ? 'text-[#53bdeb]' : 'text-current'}`}>
                                {message.status === 'sent' ? <Check size={14} /> : <CheckCheck size={14} />}
                            </span>
                        )}
                        {isMe && isUploading && (
                            <div className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                        )}
                    </div>

                    {/* Reactions Display */}
                    {message.reactions && message.reactions.length > 0 && (
                        <div
                            className="absolute -bottom-2 right-0 bg-white dark:bg-[#1f2c33] border border-gray-100 dark:border-white/5 rounded-full px-1.5 py-0.5 shadow-sm text-xs flex items-center gap-1 cursor-pointer z-10"
                            onClick={(e) => { e.stopPropagation(); setShowReactionDetails(true); }}
                        >
                            {Object.entries(groupedReactions).slice(0, 3).map(([emoji, count]) => (
                                <span key={emoji}>{emoji}</span>
                            ))}
                            {message.reactions.length > 1 && (
                                <span className="text-[#54656f] dark:text-[#aebac1] ml-0.5 font-medium">
                                    {message.reactions.length}
                                </span>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};