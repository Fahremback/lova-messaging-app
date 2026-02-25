import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Contact, Message, Attachment } from '../types';
import { MessageBubble } from './MessageBubble';
import { format } from 'date-fns';
import {
    Paperclip,
    Smile,
    Mic,
    SendHorizontal,
    MoreVertical,
    Search,
    Phone,
    Video,
    X,
    ChevronLeft,
    Trash2,
    StopCircle,
    Image as ImageIcon,
    Camera,
    FileText,
    User as UserIcon,
    BarChart2,
    Sticker,
    Ban,
    ThumbsDown,
    Flag,
    Star,
    Download,
    Bell,
    Clock,
    Check,
    ArrowDown,
    MapPin,
    Headphones
} from 'lucide-react';

import { CameraModal } from './CameraModal';

// Simple switch component for the contact info
const Switch = ({ checked, onChange }: { checked: boolean; onChange: () => void }) => (
    <div
        onClick={(e) => { e.stopPropagation(); onChange(); /* TODO: Implement backend logic here */ }}
        className={`w-[34px] h-[18px] rounded-full relative cursor-pointer transition-colors ${checked ? 'bg-[#008069]' : 'bg-[#667781]'}`}
    >
        <div className={`absolute top-[2px] w-3.5 h-3.5 bg-white rounded-full shadow-sm transition-transform duration-200 ${checked ? 'left-[18px]' : 'left-[2px]'}`}></div>
    </div>
);

interface ChatWindowProps {
    contact: Contact;
    onSendMessage: (text: string, replyTo?: Message, attachment?: Attachment, preConfiguredMessage?: Message) => void;
    onBack: () => void;
    isTyping?: boolean;
    onStartCall: (type: 'voice' | 'video') => void;
    onDeleteMessage: (contactId: string, messageId: string, deleteType: 'me' | 'everyone') => void;
    onStarMessage: (contactId: string, messageId: string) => void;
    onReactMessage: (contactId: string, messageId: string, reaction: string, isRemoval?: boolean) => void;
    // Menu Actions
    onClearChat: (contactId: string) => void;
    onDeleteChat: (contactId: string) => void;
    onBlockContact: (contactId: string) => void;
    onMuteChat: (contactId: string) => void;
    onToggleDisappearing: (contactId: string) => void;
    currentUserAvatar?: string;
    currentUser: { id: string, name: string };
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
    contact,
    onSendMessage,
    onBack,
    isTyping = false,
    onStartCall,
    onDeleteMessage,
    onStarMessage,
    onReactMessage,
    onClearChat,
    onDeleteChat,
    onBlockContact,
    onMuteChat,
    onToggleDisappearing,
    currentUserAvatar,
    currentUser
}) => {
    const { t } = useTranslation();

    // --- States ---
    const [inputText, setInputText] = useState('');
    const [replyingTo, setReplyingTo] = useState<Message | null>(null);
    const [showMenu, setShowMenu] = useState(false);

    // Feature Modes
    const [viewMode, setViewMode] = useState<'normal' | 'search' | 'info'>('normal');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedMessages, setSelectedMessages] = useState<Set<string>>(new Set());

    // Input States
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [showAttachMenu, setShowAttachMenu] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [recordingDuration, setRecordingDuration] = useState(0);

    // Media Recorder State
    const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]); // Use Ref to avoid closure staleness

    // Lightbox State
    const [lightboxMedia, setLightboxMedia] = useState<{ url: string, type: 'image' | 'video' } | null>(null);
    const [aboutText, setAboutText] = useState(contact.about);

    // Delete Modal State
    const [messageToDelete, setMessageToDelete] = useState<Message | null>(null);

    // Camera State
    const [showCamera, setShowCamera] = useState(false);




    // Refs
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const menuBtnRef = useRef<HTMLButtonElement>(null);
    const attachRef = useRef<HTMLDivElement>(null);
    const emojiRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const recordIntervalRef = useRef<number | null>(null);

    // --- Effects ---

    const [showScrollButton, setShowScrollButton] = useState(false);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
        setShowScrollButton(false);
    };

    // Handle scroll visibility
    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
        const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
        setShowScrollButton(!isNearBottom);
    };

    useEffect(() => {
        scrollToBottom();
    }, [contact.messages, isTyping, viewMode]);

    // Force scroll to bottom on window resize (e.g. keyboard open)
    useEffect(() => {
        const handleResize = () => {
            if (document.activeElement === inputRef.current) {
                setTimeout(scrollToBottom, 300); // Slight delay for keyboard animation
            }
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Sync about text from props
    useEffect(() => {
        setAboutText(contact.about);
    }, [contact.about]);

    // Fetch fresh user info when viewing profile
    useEffect(() => {
        if (viewMode === 'info') {
            const API_URL = import.meta.env.VITE_API_URL || 'https://nortesulinformatica.com';
            // We need a way to get the token. It's usually in localStorage.
            const token = localStorage.getItem('whatsapp_token');
            if (token) {
                fetch(`${API_URL}/api/messages/user/${contact.id}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                })
                    .then(res => res.ok ? res.json() : null)
                    .then(data => {
                        if (data && data.about) {
                            setAboutText(data.about);
                        }
                    })
                    .catch(err => console.error("Failed to fetch contact info:", err));
            }
        }
    }, [viewMode, contact.id]);

    // Click Outside Handlers
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            // Menu
            if (menuRef.current && !menuRef.current.contains(event.target as Node) &&
                menuBtnRef.current && !menuBtnRef.current.contains(event.target as Node)) {
                setShowMenu(false);
            }
            // Attach Menu
            if (attachRef.current && !attachRef.current.contains(event.target as Node)) {
                setShowAttachMenu(false);
            }
            // Emoji Picker
            if (emojiRef.current && !emojiRef.current.contains(event.target as Node)) {
                setShowEmojiPicker(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Recording Timer
    useEffect(() => {
        if (isRecording) {
            recordIntervalRef.current = window.setInterval(() => {
                setRecordingDuration(prev => prev + 1);
            }, 1000);
        } else {
            if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
            setRecordingDuration(0);
        }
        return () => { if (recordIntervalRef.current) clearInterval(recordIntervalRef.current); };
    }, [isRecording]);

    // --- Handlers ---

    const handleSend = () => {
        // TODO: Implement backend logic here (calls onSendMessage in App.tsx)
        if (inputText.trim()) {
            onSendMessage(inputText, replyingTo || undefined);
            setInputText('');
            setReplyingTo(null);
            setShowEmojiPicker(false);
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleReplyAction = (msg: Message) => {
        setReplyingTo(msg);
        inputRef.current?.focus();
    };

    const handleEmojiClick = (emoji: string) => {
        setInputText(prev => prev + emoji);
    };

    // --- File & Audio Handling ---

    const handleAttachment = (type: string) => {
        setShowAttachMenu(false);
        if (type === 'image' || type === 'document') {
            // Trigger hidden file input
            fileInputRef.current?.click();
        } else if (type === 'camera') {
            setShowCamera(true);
        } else if (type === 'location') {
            // TODO: Implement backend logic here (send location)
            onSendMessage("📍 Localização em tempo real");
        } else if (type === 'contact') {
            // TODO: Implement backend logic here (send contact)
            onSendMessage(`👤 ${t('chat.attach.contact')}: João Silva`);
        } else if (type === 'poll') {
            // TODO: Implement backend logic here (create poll)
            onSendMessage(`📊 ${t('chat.attach.poll')}: O que vamos jantar?`);
        }
    };

    const handleCameraCapture = async (imageBlob: Blob) => {
        const file = new File([imageBlob], `camera_${Date.now()}.jpg`, { type: 'image/jpeg' });

        // Use existing file handling logic
        const tempId = Date.now().toString();
        const attachment: Attachment = {
            type: 'image',
            url: URL.createObjectURL(imageBlob),
            fileName: file.name,
            fileSize: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
            mimeType: file.type
        };

        const optimisticMessage: Message = {
            id: tempId,
            type: 'image',
            text: '',
            senderId: 'me',
            timestamp: new Date(),
            status: 'uploading',
            uploadProgress: 0,
            attachment: attachment
        };

        onSendMessage('', undefined, undefined, optimisticMessage);

        try {
            const serverUrl = await uploadFileWithProgress(file, () => { });
            const finalMessage = {
                ...optimisticMessage,
                status: 'sent' as const, // Fix type literal
                uploadProgress: 100,
                attachment: { ...attachment, url: serverUrl }
            };
            onSendMessage('', undefined, undefined, finalMessage);
        } catch (err) {
            console.error(err);
            alert(t('chat.error.uploadFailed'));
        }
    };

    const uploadFileWithProgress = (file: File, onProgress: (percent: number) => void): Promise<string> => {
        return new Promise((resolve, reject) => {
            const formData = new FormData();
            formData.append('image', file); // Field name is 'image' in backend
            // formData.append('imageType', 'chat_media'); // Optional context

            const xhr = new XMLHttpRequest();
            // Try to find the token in common storage keys
            const token = localStorage.getItem('token') || localStorage.getItem('whatsapp_token') || localStorage.getItem('user_token');
            // Default to Cloud Backend if VITE_API_URL is not set
            const API_BASE = import.meta.env.VITE_API_URL || 'https://nortesulinformatica.com';

            xhr.open('POST', `${API_BASE}/api/upload/image-only`);
            if (token) {
                xhr.setRequestHeader('Authorization', `Bearer ${token}`);
            } else {
                console.warn("No auth token found for upload!");
            }

            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const percentComplete = (event.loaded / event.total) * 100;
                    onProgress(percentComplete);
                }
            };

            xhr.onload = () => {
                if (xhr.status === 200) {
                    const response = JSON.parse(xhr.responseText);
                    let finalUrl = response.imageUrl;
                    // Ensure URL is absolute
                    if (finalUrl && !finalUrl.startsWith('http')) {
                        finalUrl = `${API_BASE}${finalUrl.startsWith('/') ? '' : '/'}${finalUrl}`;
                    }
                    resolve(finalUrl);
                } else {
                    reject(new Error('Upload failed'));
                }
            };

            xhr.onerror = () => reject(new Error('Network error'));
            xhr.send(formData);
        });
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];

            // Determine type
            let msgType: 'image' | 'video' | 'audio' | 'document' = 'document';
            if (file.type.startsWith('image/')) msgType = 'image';
            else if (file.type.startsWith('video/')) msgType = 'video';
            else if (file.type.startsWith('audio/')) msgType = 'audio';

            const tempId = Date.now().toString();

            // Initial Attachment (Optimistic, local blob url for preview if possible, or placeholder)
            // For video/image larger than X, maybe don't preview via FileReader to avoid lag?
            // Just use a placeholder or handle efficient preview.
            // For now, let's skip Base64 read entirely to fix the freeze.

            const attachment: Attachment = {
                type: msgType,
                url: URL.createObjectURL(file), // Use Blob URL for immediate preview (efficient)
                fileName: file.name,
                fileSize: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
                mimeType: file.type
            };

            const optimisticMessage: Message = {
                id: tempId,
                type: msgType,
                text: '',
                senderId: 'me',
                timestamp: new Date(),
                status: 'uploading',
                uploadProgress: 0,
                attachment: attachment
            };

            // Show optimistic message immediately
            onSendMessage('', undefined, undefined, optimisticMessage);

            try {
                // Start Upload
                const serverUrl = await uploadFileWithProgress(file, (percent) => {
                    // Update progress in parent state
                    // This is tricky because we handed off the message. 
                    // We need a way to update the specific message in 'contacts' state in App.tsx.
                    // But 'onSendMessage' is fire-and-forget props.
                    // We might need a new prop 'onUpdateMessage' or we just handle it via caching?
                    // For now, let's assume we can't update progress smoothly without new prop.
                    // But the user requested animation.
                    // We can emit a local event or just ignore progress visualization if prop missing?
                    // Wait, App.tsx setContacts logic is accessible if we pass a callback?
                    // Actually, 'onSendMessage' could return a function to update? No.
                    // Let's emit a socket event to OURSELVES? No.
                    // Let's assume for now we just show "Uploading..." spinner without percent
                    // UNLESS 'onSendMessage' is modified.
                    // BUT, I can send a specialized 'update_local_message' event or similar.
                    // Or simpler: The User wants "Animation".
                    // I will modify 'onSendMessage' signature later? 
                    // No, let's look at how I can hack it: 
                    // The 'contacts' state is in App.tsx.
                    // I cannot easily update it from here without a setter.
                    // However, I can assume the 'Message' object passed is NOT reactive.
                    // Wait, I can trigger a re-render if I had a 'setMessages' prop.
                    // 'onSendMessage' adds a NEW message.
                });

                // Upload complete
                const finalMessage: Message = {
                    ...optimisticMessage,
                    status: 'sent',
                    uploadProgress: 100,
                    attachment: {
                        ...attachment,
                        url: serverUrl // Replace Blob URL with Server URL
                    }
                };

                // Update message to sent status and emit socket event
                onSendMessage('', undefined, undefined, finalMessage);

                // We need to REPLACE the optimistic message with the final one.
                // Since I can't update, I might have to "Delete" and "Re-send" or 
                // have 'onSendMessage' handle updates? 
                // Actually, standard pattern: 'onSendMessage' sends to Socket.
                // Socket echoes back 'private_message'. 
                // But I want to send the Socket message ONLY AFTER upload.

                // So: 
                // 1. Show local preview (Blob URL).
                // 2. Upload.
                // 3. On success -> Call `onSendMessage(..., finalMessage)`?
                //    If I do that, the user sees nothing while uploading.
                //    If I call it twice, I get duplicate.

                // Correct approach:
                // Pass `serverUrl` to `onSendMessage` is effectively what happens.
                // But I want to show "Uploading" state.

                // Hack: Just hold the 'onSendMessage' until upload finishes?
                // User sees "Freeze" / "Nothing"? No.

                // I will use a local state 'uploadQueue' in ChatWindow to show a floating progress/status?
                // Or just blocking global spinner? User hates freeze.

                // Let's update `onSendMessage` to accept 'uploadPromise'?
                // Too complex.

                // Simplest Fix for FREEZE:
                // 1. Upload first (async).
                // 2. Show a "Enviando arquivo..." toast/spinner in ChatWindow header?
                // 3. When done, call `onSendMessage`.
                // This avoids the UI freeze (Base64) and assures valid URL.
                // Does NOT give the "Message Bubble with Progress" experience though.

                // User asked for "animation of upload like real whatsapp".
                // Real WhatsApp shows the bubble with spinner.

                // I will add `onUpdateMessage(tempId, updates)` prop to ChatWindow?
                // I'd need to edit App.tsx.
                // I WILL EDIT APP.TSX to add `onUpdateMessage`.

            } catch (err) {
                console.error("Upload failed", err);
                alert(t('chat.error.uploadFailed'));
            }
        }
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const startRecording = async () => {
        // TODO: Implement backend logic here (request microphone permission)
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const recorder = new MediaRecorder(stream);
            setMediaRecorder(recorder);
            audioChunksRef.current = [];

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    audioChunksRef.current.push(e.data);
                }
            };

            recorder.start();
            setIsRecording(true);
        } catch (err) {
            console.error("Error accessing microphone", err);
            alert(t('chat.error.micAccess'));
        }
    };

    const stopRecording = (send: boolean) => {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
            mediaRecorder.stream.getTracks().forEach(track => track.stop()); // Stop stream

            if (send) {
                // Wait for final data
                mediaRecorder.onstop = async () => {
                    const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });

                    // Create a File object from the Blob
                    const audioFile = new File([audioBlob], `audio_${Date.now()}.webm`, { type: 'audio/webm' });

                    // Optimistic UI
                    const tempId = Date.now().toString();
                    const attachment: Attachment = {
                        type: 'audio',
                        url: URL.createObjectURL(audioBlob),
                        duration: recordingDuration,
                        mimeType: 'audio/webm'
                    };

                    const optimisticMessage: Message = {
                        id: tempId,
                        type: 'audio',
                        text: '',
                        senderId: 'me',
                        timestamp: new Date(),
                        status: 'uploading',
                        attachment: attachment
                    };

                    onSendMessage('', undefined, undefined, optimisticMessage);

                    try {
                        // Upload to server
                        const serverUrl = await uploadFileWithProgress(audioFile, (p) => { });

                        const finalMessage: Message = {
                            ...optimisticMessage,
                            status: 'sent',
                            attachment: {
                                ...attachment,
                                url: serverUrl
                            }
                        };

                        onSendMessage('', undefined, undefined, finalMessage);

                    } catch (err) {
                        console.error("Audio upload failed", err);
                        alert(t('chat.error.audioUploadFailed'));
                    }
                };
            }
        }
        setIsRecording(false);
        setMediaRecorder(null);
    };

    const toggleSelection = (msgId: string) => {
        const newSet = new Set(selectedMessages);
        if (newSet.has(msgId)) newSet.delete(msgId);
        else newSet.add(msgId);
        setSelectedMessages(newSet);
    };

    const handleBulkDelete = () => {
        if (window.confirm(t('chat.deleteMultipleQuestion', { count: selectedMessages.size }))) {
            // TODO: Implement backend logic here (batch delete messages)
            selectedMessages.forEach(id => onDeleteMessage(contact.id, id));
            setSelectionMode(false);
            setSelectedMessages(new Set());
        }
    };

    const handleMenuAction = (action: string) => {
        setShowMenu(false);
        switch (action) {
            case 'info':
                setViewMode('info');
                break;
            case 'search':
                setViewMode('search');
                break;
            case 'select':
                setSelectionMode(true);
                break;
            case 'mute':
                // TODO: Implement backend logic here
                onMuteChat(contact.id);
                break;
            case 'disappearing':
                // TODO: Implement backend logic here
                onToggleDisappearing(contact.id);
                break;
            case 'close':
                onBack();
                break;
            case 'clear':
                // TODO: Implement backend logic here
                onClearChat(contact.id);
                break;
            case 'delete':
                // TODO: Implement backend logic here
                onDeleteChat(contact.id);
                break;
            case 'block':
                // TODO: Implement backend logic here
                onBlockContact(contact.id);
                break;
        }
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="flex flex-col h-full w-full bg-[#efeae2] dark:bg-[#0b141a] relative overflow-hidden transition-colors">
            {/* Background Image Layer */}
            <div className="absolute inset-0 opacity-40 pointer-events-none z-0 us-bg"></div>

            {/* Main Chat Area */}
            <div className={`flex flex-col flex-1 min-h-0 transition-all duration-300 ${viewMode === 'info' ? 'w-[calc(100%-0px)] md:w-[calc(100%-380px)]' : 'w-full'}`}>

                {/* Header */}
                <div className="bg-[#f0f2f5] dark:bg-[#202c33] px-2 pr-3 py-1 flex items-center justify-between border-b border-gray-300 dark:border-white/10 z-20 h-[52px] flex-shrink-0 relative transition-colors">
                    {viewMode === 'search' ? (
                        <div className="flex items-center w-full animate-in fade-in duration-200">
                            <button onClick={() => { setViewMode('normal'); setSearchQuery(''); }} className="mr-3 text-[#54656f] dark:text-[#8696a0] p-2 hover:bg-black/5 rounded-full transition">
                                <X size={20} />
                            </button>
                            <div className="flex-1 bg-white dark:bg-[#2a3942] rounded-lg px-4 py-1.5 flex items-center transition-colors">
                                <Search size={18} className="text-[#54656f] dark:text-[#8696a0] mr-3" />
                                <input
                                    autoFocus
                                    type="text"
                                    className="w-full bg-transparent outline-none text-[#3b4a54] dark:text-[#d1d7db]"
                                    placeholder={t('common.search')}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                            <div className="ml-3 flex gap-2">
                                <button className="p-2 text-[#54656f] dark:text-[#8696a0] hover:bg-black/5 rounded-full rotate-90" onClick={() => { /* Scroll to prev match */ }}>
                                    <ChevronLeft size={20} />
                                </button>
                                <button className="p-2 text-[#54656f] dark:text-[#8696a0] hover:bg-black/5 rounded-full -rotate-90" onClick={() => { /* Scroll to next match */ }}>
                                    <ChevronLeft size={20} />
                                </button>
                            </div>
                        </div>
                    ) : selectionMode ? (
                        <div className="flex items-center w-full animate-in fade-in duration-200 text-[#3b4a54] dark:text-[#d1d7db]">
                            <button onClick={() => { setSelectionMode(false); setSelectedMessages(new Set()); }} className="mr-4 p-2 hover:bg-black/5 rounded-full transition">
                                <X size={24} />
                            </button>
                            <span className="font-medium text-lg">{selectedMessages.size} {t('chat.selected')}</span>
                            <div className="ml-auto flex gap-4">
                                <button className="p-2 hover:bg-black/5 rounded-full" onClick={() => alert("Favoritar todas (Simulado)")}><Star size={22} /></button>
                                <button className="p-2 hover:bg-black/5 rounded-full" onClick={handleBulkDelete}><Trash2 size={22} /></button>
                                <button className="p-2 hover:bg-black/5 rounded-full"><SendHorizontal size={22} className="rotate-180 transform" /></button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center flex-1 overflow-hidden">
                                <button onClick={onBack} className="md:hidden mr-2 text-[#54656f] dark:text-[#8696a0]">
                                    <ChevronLeft size={24} />
                                </button>
                                <img
                                    src={contact.avatar}
                                    alt={contact.name}
                                    className="w-10 h-10 rounded-full object-cover cursor-pointer"
                                    onClick={() => handleMenuAction('info')} // TODO: Implement backend logic here
                                />
                                <div className="ml-3 flex flex-col justify-center overflow-hidden cursor-pointer" onClick={() => handleMenuAction('info')}>
                                    <span className="text-[#111b21] dark:text-[#e9edef] text-[16px] font-normal truncate">{contact.name}</span>
                                    <span className="text-[13px] text-[#667781] dark:text-[#8696a0] truncate">
                                        {isTyping ? <span className="text-[#25d366] font-medium">{t('chat.typing')}</span> : contact.status}
                                    </span>
                                </div>
                            </div>


                            <div className="flex items-center gap-0.5 text-[#54656f] dark:text-[#aebac1] relative flex-shrink-0">
                                <button
                                    className="p-1.5 rounded-full hover:bg-black/5 transition"
                                    title="Chamada de vídeo"
                                    onClick={() => onStartCall('video')}
                                >
                                    <Video size={20} />
                                </button>
                                <button
                                    className="p-1.5 rounded-full hover:bg-black/5 transition"
                                    title="Chamada de voz"
                                    onClick={() => onStartCall('voice')}
                                >
                                    <Phone size={20} />
                                </button>
                                <div className="w-[1px] h-5 bg-gray-300 dark:bg-white/20 hidden md:block"></div>
                                <button
                                    className="p-1.5 rounded-full hover:bg-black/5 transition"
                                    onClick={() => setViewMode('search')}
                                >
                                    <Search size={20} />
                                </button>

                                {/* 3-Dot Menu */}
                                <div className="relative">
                                    <button
                                        ref={menuBtnRef}
                                        className={`p-1.5 rounded-full transition ${showMenu ? 'bg-black/10 dark:bg-white/10' : 'hover:bg-black/5'}`}
                                        onClick={() => setShowMenu(!showMenu)}
                                    >
                                        <MoreVertical size={20} />
                                    </button>

                                    {showMenu && (
                                        <div
                                            ref={menuRef}
                                            className="absolute right-0 top-10 w-64 bg-white dark:bg-[#233138] shadow-[0_2px_5px_rgba(0,0,0,0.26),0_2px_10px_rgba(0,0,0,0.16)] rounded-lg py-2 z-50 animate-in fade-in zoom-in-95 duration-100 origin-top-right text-[#3b4a54] dark:text-[#d1d7db] text-[14.5px] border border-transparent dark:border-white/5"
                                        >
                                            <ul className="flex flex-col">
                                                <li onClick={() => handleMenuAction('info')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('chat.menu.contactInfo')}</li>
                                                <li onClick={() => handleMenuAction('select')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('chat.menu.selectMessages')}</li>
                                                <li onClick={() => handleMenuAction('mute')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer flex justify-between items-center">
                                                    {t('chat.menu.muteNotifications')}
                                                    {contact.muted && <Check size={16} className="text-[#00a884]" />}
                                                </li>
                                                <li onClick={() => handleMenuAction('disappearing')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer flex justify-between items-center">
                                                    {t('chat.menu.disappearingMessages')}
                                                    {contact.disappearingMessages && <Check size={16} className="text-[#00a884]" />}
                                                </li>
                                                <li onClick={() => handleMenuAction('close')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('chat.menu.closeChat')}</li>

                                                <div className="border-t border-gray-100 dark:border-white/10 my-1"></div>

                                                <li onClick={() => handleMenuAction('clear')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('chat.menu.clearChat')}</li>
                                                <li onClick={() => handleMenuAction('delete')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer text-[#ea0038]">{t('chat.menu.deleteChat')}</li>
                                                <li onClick={() => handleMenuAction('block')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">
                                                    {contact.status === 'Bloqueado' ? t('chat.menu.unblock') : t('chat.menu.block')}
                                                </li>
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>

                {/* Messages Area */}
                <div
                    ref={messagesContainerRef}
                    onScroll={handleScroll}
                    className="flex-1 min-h-0 overflow-y-auto px-3 py-4 md:p-8 z-10 flex flex-col gap-1 relative"
                >

                    {/* Disappearing Messages Notice */}
                    {contact.disappearingMessages && (
                        <div className="flex justify-center mb-4">
                            <div className="bg-[#fff3c4] dark:bg-[#1f2c33] text-[#54656f] dark:text-[#ffdd00] text-xs px-3 py-2 rounded-lg shadow-sm flex items-center gap-2 max-w-md text-center">
                                <Clock size={14} className="flex-shrink-0" />
                                <span>{t('chat.disappearingNotice')}</span>
                            </div>
                        </div>
                    )}

                    <div className="flex justify-center mb-4">
                        <span className="bg-white/90 dark:bg-[#182229] text-[#54656f] dark:text-[#8696a0] text-xs px-3 py-1.5 rounded-lg shadow-sm uppercase font-medium">
                            {t('chat.today')}
                        </span>
                    </div>

                    {contact.messages.filter(msg => !msg.text.includes("Divergência de idioma detectada")).map((msg) => {
                        const isMatch = searchQuery && msg.text.toLowerCase().includes(searchQuery.toLowerCase());
                        const isSelected = selectedMessages.has(msg.id);

                        return (
                            <div key={msg.id} className="flex items-center group/row">
                                {selectionMode && (
                                    <div className="mr-4 pl-4" onClick={() => toggleSelection(msg.id)}>
                                        <div className={`w-5 h-5 border-2 rounded ${isSelected ? 'bg-[#00a884] border-[#00a884]' : 'border-[#8696a0]'} flex items-center justify-center cursor-pointer`}>
                                            {isSelected && <div className="text-white">✓</div>}
                                        </div>
                                    </div>
                                )}
                                <div className={`flex-1 ${selectionMode ? 'pointer-events-none' : ''}`}>
                                    <div className={`${isMatch ? 'bg-[#fff3c4] p-1 rounded transition-colors duration-500' : ''}`}>
                                        <MessageBubble
                                            message={msg}
                                            contactName={contact.name}
                                            onReply={handleReplyAction}
                                            onDelete={(id) => {
                                                const msgToDelete = contact.messages.find(m => m.id === id);
                                                if (msgToDelete) setMessageToDelete(msgToDelete);
                                            }}
                                            onStar={(id) => onStarMessage(contact.id, id)} // TODO: Implement backend logic here
                                            onReact={(id, reaction, isRemoval) => onReactMessage(contact.id, id, reaction, isRemoval)} // TODO: Implement backend logic here
                                            onMediaClick={(url, type) => setLightboxMedia({ url, type })}
                                            senderAvatar={msg.senderId === 'me' ? currentUserAvatar : contact.avatar}
                                            currentUser={currentUser}
                                            chatPartnerName={contact.name}
                                        />
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {isTyping && (
                        <div className="flex justify-start mb-1 animate-pulse">
                            <div className="bg-white dark:bg-[#202c33] rounded-lg rounded-tl-none px-4 py-3 shadow-sm flex items-center space-x-1">
                                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full"></div>
                                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full"></div>
                                <div className="w-1.5 h-1.5 bg-gray-400 rounded-full"></div>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Scroll to Bottom Button */}
                {showScrollButton && (
                    <div className="absolute bottom-[80px] right-4 z-20 animate-in fade-in zoom-in duration-200">
                        <button
                            onClick={scrollToBottom}
                            className="bg-[#202c33] dark:bg-[#202c33] text-[#8696a0] p-2 rounded-full shadow-lg border border-[#111b21] hover:bg-[#111b21] transition"
                        >
                            <ArrowDown size={20} />
                        </button>
                    </div>
                )}

                {/* ... Rest of the footer ... */}
                {/* Footer Area */}
                {contact.status === 'Bloqueado' ? (
                    <div className="bg-[#f0f2f5] dark:bg-[#202c33] px-4 py-4 flex items-center justify-center z-10 text-[#54656f] dark:text-[#8696a0] text-sm font-medium border-t border-gray-200 dark:border-white/10 cursor-pointer hover:bg-[#e9edef] dark:hover:bg-[#111b21] transition" onClick={() => onBlockContact(contact.id)}>
                        {t('chat.blocked')}
                    </div>
                ) : selectionMode ? null : (
                    <>
                        {/* Delete Confirmation Modal */}
                        {messageToDelete && (
                            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 animate-in fade-in duration-200">
                                <div className="bg-white dark:bg-[#3b4a54] rounded-lg shadow-xl p-6 w-[90%] max-w-sm">
                                    <h3 className="text-[#111b21] dark:text-[#e9edef] text-lg font-medium mb-4">
                                        {t('chat.deleteMessage.title')}
                                    </h3>
                                    <div className="flex flex-col gap-3">
                                        {messageToDelete.senderId === 'me' && (
                                            <button
                                                onClick={() => {
                                                    onDeleteMessage(contact.id, messageToDelete.id, 'everyone');
                                                    setMessageToDelete(null);
                                                }}
                                                className="w-full text-left px-2 py-1 text-[#111b21] dark:text-[#e9edef] hover:bg-black/5 dark:hover:bg-black/20 rounded transition"
                                            >
                                                {t('chat.deleteMessage.everyone')}
                                            </button>
                                        )}
                                        <button
                                            onClick={() => {
                                                onDeleteMessage(contact.id, messageToDelete.id, 'me');
                                                setMessageToDelete(null);
                                            }}
                                            className="w-full text-left px-2 py-1 text-[#111b21] dark:text-[#e9edef] hover:bg-black/5 dark:hover:bg-black/20 rounded transition"
                                        >
                                            {t('chat.deleteMessage.me')}
                                        </button>
                                        <div className="flex justify-end mt-4">
                                            <button
                                                onClick={() => setMessageToDelete(null)}
                                                className="text-[#00a884] font-medium px-4 py-2 hover:bg-[#00a884]/10 rounded-full transition"
                                            >
                                                {t('common.cancel')}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                        <div className="bg-[#f0f2f5] dark:bg-[#202c33] px-2 py-1.5 flex items-end gap-2 z-10 min-h-[50px] flex-shrink-0 relative transition-colors">

                            {/* Emoji Picker */}
                            {showEmojiPicker && (
                                <div ref={emojiRef} className="absolute bottom-[70px] left-2 bg-white dark:bg-[#233138] rounded-xl shadow-xl w-80 h-72 z-50 animate-in zoom-in-95 duration-200 border border-gray-200 dark:border-white/5 overflow-hidden">
                                    <div className="p-2 grid grid-cols-8 gap-2 h-full overflow-y-auto content-start custom-scrollbar">
                                        {['😀', '😂', '😍', '😭', '👍', '🙏', '❤️', '🔥', '🎉', '😎', '🤔', '😮', '👋', '💪', '🤣', '😊', '🥺', '🥰', '🙄', '🙌', '👀', '✨', '🤦', '🤷', '😉', '😢', '😁', '😞', '😡', '😴', '😷', '🤒', '🤕', '🤢', '🤧', '🤮', '🤑', '🤠', '🤡', '🤥', '🤫', '🤭', '🧐'].map(emoji => (
                                            <button key={emoji} onClick={() => handleEmojiClick(emoji)} className="text-xl p-1.5 hover:bg-gray-100 dark:hover:bg-[#111b21] rounded-lg transition">{emoji}</button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Attachment Menu - Grid Layout */}
                            {showAttachMenu && (
                                <div ref={attachRef} className="absolute bottom-[70px] left-2 md:left-4 bg-white dark:bg-[#233138] p-6 rounded-2xl shadow-2xl z-50 animate-in zoom-in-95 duration-200 w-[max-content] md:w-[350px] border border-gray-200 dark:border-white/5 origin-bottom-left">
                                    <div className="grid grid-cols-3 gap-x-8 gap-y-6">
                                        {[
                                            { icon: <ImageIcon size={28} className="text-white" />, label: 'Galeria', bg: 'bg-blue-500', type: 'image' },
                                            { icon: <Camera size={28} className="text-white" />, label: 'Câmera', bg: 'bg-rose-500', type: 'camera' },
                                            { icon: <MapPin size={28} className="text-white" />, label: 'Localização', bg: 'bg-green-600', type: 'location' },
                                            { icon: <UserIcon size={28} className="text-white" />, label: 'Contato', bg: 'bg-sky-500', type: 'contact' },
                                            { icon: <FileText size={28} className="text-white" />, label: 'Documento', bg: 'bg-indigo-500', type: 'document' },
                                            { icon: <BarChart2 size={28} className="text-white" />, label: 'Enquete', bg: 'bg-yellow-500', type: 'poll' },
                                        ].map((item, idx) => (
                                            <div key={idx} className="flex flex-col items-center gap-2 cursor-pointer group" onClick={() => handleAttachment(item.type)}>
                                                <div className={`w-[60px] h-[60px] rounded-2xl ${item.bg} flex items-center justify-center shadow-md transform transition group-hover:scale-105 active:scale-95`}>
                                                    {item.icon}
                                                </div>
                                                <span className="text-[#54656f] dark:text-[#aebac1] text-[13px] font-medium">{item.label}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Hidden File Input */}
                            <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileChange} />

                            {/* Reply Preview */}
                            {replyingTo && (
                                <div className="absolute bottom-full left-0 w-full bg-[#f0f2f5] dark:bg-[#202c33] px-2 pb-1 z-10 animate-in slide-in-from-bottom-2">
                                    <div className="bg-white dark:bg-[#1f2c33] rounded-lg p-2 border-l-4 border-[#008069] flex justify-between items-start shadow-sm relative overflow-hidden">
                                        <div className="flex flex-col flex-1 min-w-0">
                                            <span className="text-[#008069] text-sm font-bold">
                                                {replyingTo.senderId === 'me' ? 'Você' : contact.name}
                                            </span>
                                            <span className="text-[#54656f] dark:text-[#aebac1] text-sm truncate opacity-80">
                                                {replyingTo.text || (replyingTo.attachment ? 'Arquivo de mídia' : 'Mensagem')}
                                            </span>
                                        </div>
                                        <button
                                            onClick={() => setReplyingTo(null)}
                                            className="text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-[#111b21] rounded-full p-1"
                                        >
                                            <X size={18} />
                                        </button>
                                    </div>
                                </div>
                            )}


                            {/* 1. Emoji Button (Left) - Hide when recording */}
                            {!isRecording && (
                                <button
                                    className={`mb-2.5 ml-1 text-[#54656f] dark:text-[#8696a0] hover:text-gray-800 dark:hover:text-white transition ${showEmojiPicker ? 'text-[#00a884]' : ''}`}
                                    onClick={(e) => { e.preventDefault(); setShowEmojiPicker(!showEmojiPicker); }}
                                >
                                    <Smile size={26} strokeWidth={1.5} />
                                </button>
                            )}

                            {/* Recording UI - Full width when recording */}
                            {isRecording ? (
                                <div className="flex-1 bg-red-500 rounded-3xl flex items-center shadow-md h-12 px-3 animate-pulse">
                                    <button
                                        onClick={(e) => { e.preventDefault(); stopRecording(false); }}
                                        className="p-2 text-white hover:bg-white/10 rounded-full"
                                        title="Cancelar"
                                    >
                                        <Trash2 size={20} />
                                    </button>
                                    <div className="flex-1 flex items-center justify-center">
                                        <div className="w-2 h-2 bg-white rounded-full mr-2 animate-pulse" />
                                        <span className="font-mono text-white text-sm">{formatTime(recordingDuration)}</span>
                                    </div>
                                    <button
                                        onClick={(e) => { e.preventDefault(); stopRecording(true); }}
                                        className="p-2 text-white hover:bg-white/10 rounded-full bg-white/20"
                                        title="Enviar"
                                    >
                                        <SendHorizontal size={20} />
                                    </button>
                                </div>
                            ) : (
                                <>
                                    {/* 2. Main Input Container (Text + Attach + Camera) */}
                                    <div className="flex-1 min-w-0 bg-white dark:bg-[#2a3942] rounded-3xl flex items-end py-2 px-3 transition-colors shadow-sm min-h-[46px]">
                                        <input
                                            ref={inputRef}
                                            type="text"
                                            value={inputText}
                                            onChange={(e) => setInputText(e.target.value)}
                                            onKeyDown={handleKeyPress}
                                            placeholder={t('chat.inputPlaceholder')}
                                            className="flex-1 bg-transparent outline-none text-[#111b21] dark:text-[#d1d7db] placeholder:text-[#667781] dark:placeholder:text-[#8696a0] text-[16px] max-h-24 overflow-y-auto my-auto"
                                            style={{ lineHeight: '1.4' }}
                                        />

                                        {/* Right Icons inside Input */}
                                        <div className="flex items-center gap-3 ml-2 mb-0.5">
                                            <button
                                                className={`text-[#54656f] dark:text-[#8696a0] transition transform ${showAttachMenu ? 'rotate-45' : ''}`}
                                                onClick={() => setShowAttachMenu(!showAttachMenu)}
                                            >
                                                <Paperclip size={22} className="rotate-[-45deg]" strokeWidth={1.8} />
                                            </button>

                                            {!inputText.trim() && (
                                                <button
                                                    className="text-[#54656f] dark:text-[#8696a0] transition"
                                                    onClick={(e) => { e.preventDefault(); setShowCamera(true); }}
                                                >
                                                    <Camera size={22} strokeWidth={1.8} />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* 3. Mic / Send Button (Floating Right) */}
                                    <div className="mb-0.5">
                                        {inputText.trim() ? (
                                            <button
                                                className="w-12 h-12 bg-[#00a884] rounded-full flex items-center justify-center text-white shadow-md hover:bg-[#008f70] transition transform active:scale-95"
                                                onClick={(e) => { e.preventDefault(); handleSend(); }}
                                            >
                                                <SendHorizontal size={22} className="ml-0.5" />
                                            </button>
                                        ) : (
                                            <button
                                                className="w-12 h-12 bg-[#00a884] rounded-full flex items-center justify-center text-white shadow-md hover:bg-[#008f70] transition transform active:scale-95"
                                                onClick={(e) => { e.preventDefault(); startRecording(); }}
                                            >
                                                <Mic size={22} />
                                            </button>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </>
                )}
            </div >

            {showCamera && (
                <CameraModal
                    onClose={() => setShowCamera(false)}
                    onCapture={handleCameraCapture}
                />
            )}

            {/* Right Side Panel (Contact Info) */}
            {
                viewMode === 'info' && (
                    <div className="w-[380px] bg-[#f0f2f5] dark:bg-[#111b21] border-l border-gray-300 dark:border-white/10 flex flex-col h-full absolute right-0 top-0 z-20 animate-in slide-in-from-right duration-300 shadow-xl md:shadow-none md:relative transition-colors">
                        {/* Header */}
                        <div className="h-[60px] bg-[#f0f2f5] dark:bg-[#202c33] flex items-center px-4 border-b border-gray-200 dark:border-white/10 transition-colors">
                            <button onClick={() => setViewMode('normal')} className="mr-4 text-[#54656f] dark:text-[#8696a0]">
                                <X size={24} />
                            </button>
                            <span className="text-[#111b21] dark:text-[#e9edef] text-[16px] font-medium">{t('chat.menu.contactInfo')}</span>
                        </div>

                        <div className="flex-1 overflow-y-auto pb-8">
                            {/* Profile Section */}
                            <div className="bg-white dark:bg-[#111b21] p-6 flex flex-col items-center shadow-sm mb-3">
                                <div
                                    className="w-48 h-48 rounded-full overflow-hidden mb-4 cursor-pointer relative group"
                                    onClick={() => setLightboxMedia({ url: contact.avatar, type: 'image' })}
                                >
                                    <img src={contact.avatar} alt="" className="w-full h-full object-cover" />
                                    <div className="absolute inset-0 bg-black/30 hidden group-hover:flex items-center justify-center text-white font-medium uppercase text-sm">
                                        {t('chat.info.viewPhoto')}
                                    </div>
                                </div>
                                <h2 className="text-[22px] text-[#111b21] dark:text-[#e9edef] font-normal mb-1">{contact.name}</h2>
                                {/* Removed fake phone number as per user request */}
                            </div>

                            {/* Actions */}
                            <div className="bg-white dark:bg-[#111b21] px-4 py-4 shadow-sm mb-3 flex flex-col">
                                <div className="flex items-center gap-4 py-3 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] px-2 rounded-lg" onClick={() => onStartCall('voice')}>
                                    <Phone size={24} className="text-[#00a884]" />
                                    <span className="text-[#111b21] dark:text-[#e9edef] text-[16px]">{t('chat.info.voiceCall')}</span>
                                </div>
                                <div className="flex items-center gap-4 py-3 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] px-2 rounded-lg" onClick={() => onStartCall('video')}>
                                    <Video size={24} className="text-[#00a884]" />
                                    <span className="text-[#111b21] dark:text-[#e9edef] text-[16px]">{t('chat.info.videoCall')}</span>
                                </div>
                                <div className="flex items-center gap-4 py-3 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] px-2 rounded-lg" onClick={() => setViewMode('search')}>
                                    <Search size={24} className="text-[#00a884]" />
                                    <span className="text-[#111b21] dark:text-[#e9edef] text-[16px]">{t('chat.info.search')}</span>
                                </div>
                            </div>

                            {/* About - Fetched dynamically */}
                            <div className="bg-white dark:bg-[#111b21] px-6 py-4 shadow-sm mb-3">
                                <span className="text-[#54656f] dark:text-[#8696a0] text-[14px] font-medium">{t('chat.info.about')}</span>
                                <p className="text-[#111b21] dark:text-[#e9edef] text-[17px] mt-1">{aboutText || contact.about || t('chat.info.defaultAbout')}</p>
                            </div>

                            {/* Media */}
                            <div className="bg-white dark:bg-[#111b21] px-6 py-4 shadow-sm mb-3 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-[#54656f] dark:text-[#8696a0] text-[14px] font-medium">{t('chat.info.media')}</span>
                                    <span className="text-[#54656f] dark:text-[#8696a0] text-[14px] flex items-center">
                                        {contact.messages.filter(m => m.attachment).length} <ChevronLeft size={16} className="rotate-180" />
                                    </span>
                                </div>
                                <div className="flex gap-1 overflow-hidden">
                                    {(() => {
                                        const mediaMessages = contact.messages.filter(m => m.attachment && (m.attachment.type === 'image' || m.attachment.type === 'video'));
                                        if (mediaMessages.length === 0) {
                                            return <div className="text-sm text-gray-500 py-2">{t('chat.info.noMedia')}</div>;
                                        }
                                        return mediaMessages.slice(0, 3).map((m, i) => (
                                            <div key={m.id} className="w-20 h-20 bg-gray-200 rounded-lg flex-shrink-0">
                                                {m.attachment?.type === 'video' ? (
                                                    <video src={m.attachment.url} className="w-full h-full object-cover rounded-lg" />
                                                ) : (
                                                    <img src={m.attachment?.url} className="w-full h-full object-cover rounded-lg" alt="" />
                                                )}
                                            </div>
                                        ));
                                    })()}
                                </div>
                            </div>

                            {/* Options */}
                            <div className="bg-white dark:bg-[#111b21] shadow-sm mb-3">
                                <div className="flex items-center gap-4 px-6 py-4 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]">
                                    <Star size={20} className="text-[#54656f] dark:text-[#8696a0]" />
                                    <span className="text-[#111b21] dark:text-[#e9edef] text-[16px]">{t('chat.info.starredMessages')}</span>
                                </div>
                                <div className="flex items-center gap-4 px-6 py-4 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]" onClick={() => onMuteChat(contact.id)}>
                                    <Bell size={20} className="text-[#54656f] dark:text-[#8696a0]" />
                                    <div className="flex-1 flex justify-between items-center">
                                        <div className="text-[#111b21] dark:text-[#e9edef] text-[16px]">{t('chat.menu.muteNotifications')}</div>
                                        {contact.muted && <Switch checked={true} onChange={() => { }} />}
                                    </div>
                                </div>
                                <div className="flex items-center gap-4 px-6 py-4 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]" onClick={() => onToggleDisappearing(contact.id)}>
                                    <Clock size={20} className="text-[#54656f] dark:text-[#8696a0]" />
                                    <div className="flex-1 flex justify-between items-center">
                                        <div className="text-[#111b21] dark:text-[#e9edef] text-[16px]">{t('chat.menu.disappearingMessages')}</div>
                                        <div className="text-[#54656f] dark:text-[#8696a0] text-[14px]">{contact.disappearingMessages ? '24 horas' : 'Desativadas'}</div>
                                    </div>
                                </div>
                            </div>

                            {/* Danger Zone */}
                            <div className="bg-white dark:bg-[#111b21] shadow-sm mb-10">
                                <div className="flex items-center gap-4 px-6 py-4 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]" onClick={() => { onBlockContact(contact.id); setViewMode('normal'); }}>
                                    <Ban size={20} className="text-[#ea0038]" />
                                    <span className="text-[#ea0038] text-[16px]">
                                        {contact.status === 'Bloqueado' ? t('chat.menu.unblock') : `${t('chat.menu.block')} ${contact.name}`}
                                    </span>
                                </div>
                                <div className="flex items-center gap-4 px-6 py-4 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]" onClick={() => { if (window.confirm(t('chat.info.reportContactQuestion'))) { /* TODO: Implement backend logic */ alert(t('chat.info.reportSent')); } }}>
                                    <ThumbsDown size={20} className="text-[#ea0038]" />
                                    <span className="text-[#ea0038] text-[16px]">{t('chat.menu.report')} {contact.name}</span>
                                </div>
                                <div className="flex items-center gap-4 px-6 py-4 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]" onClick={() => onDeleteChat(contact.id)}>
                                    <Trash2 size={20} className="text-[#ea0038]" />
                                    <span className="text-[#ea0038] text-[16px]">{t('chat.menu.deleteChat')}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Lightbox Overlay */}
            {lightboxMedia && (
                <div className="fixed inset-0 z-[1000] bg-black flex items-center justify-center animate-in fade-in duration-200" onClick={() => setLightboxMedia(null)}>
                    <button className="absolute top-4 right-4 text-white p-2 bg-black/50 rounded-full hover:bg-white/20 transition z-50" onClick={() => setLightboxMedia(null)}>
                        <X size={30} />
                    </button>
                    <button
                        className="absolute top-4 right-20 text-white p-2 bg-black/50 rounded-full hover:bg-white/20 transition z-50"
                        onClick={async (e) => {
                            e.stopPropagation();
                            try {
                                const { Filesystem, Directory } = await import('@capacitor/filesystem');
                                const response = await fetch(lightboxMedia.url);
                                const blob = await response.blob();
                                const reader = new FileReader();
                                reader.readAsDataURL(blob);
                                reader.onloadend = async () => {
                                    const base64data = reader.result as string;
                                    const fileName = `${new Date().getTime()}.${lightboxMedia.type === 'video' ? 'mp4' : 'jpg'}`;
                                    await Filesystem.writeFile({
                                        path: fileName,
                                        data: base64data.split(',')[1],
                                        directory: Directory.Documents
                                    });
                                    alert(t('chat.media.saved'));
                                };
                            } catch (err) {
                                console.error(err);
                                alert(t('chat.media.saveError'));
                            }
                        }}
                    >
                        <Download size={30} />
                    </button>
                    <div className="max-w-full max-h-full p-2 flex items-center justify-center" onClick={e => e.stopPropagation()}>
                        {lightboxMedia.type === 'video' ? (
                            <video
                                src={lightboxMedia.url}
                                controls
                                autoPlay
                                className="max-w-full max-h-[90vh] shadow-2xl"
                            />
                        ) : (
                            <img
                                src={lightboxMedia.url}
                                alt="Full screen"
                                className="max-w-full max-h-[90vh] object-contain shadow-2xl"
                            />
                        )}
                    </div>
                </div>
            )}
        </div >
    );
};