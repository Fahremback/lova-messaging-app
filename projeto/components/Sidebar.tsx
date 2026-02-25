import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Contact, User, CallLog, SidebarView } from '../types';
import {
    MessageSquare, MoreVertical, Search, Check, CheckCheck,
    ArrowLeft, X, ArrowRight, Camera,
    Laptop, Key, Lock, MessageSquareText, Video, Bell, Keyboard, HelpCircle, LogOut,
    Pencil, ChevronRight, Monitor, Globe, Moon, Sun, Wallpaper, Download, Type,
    Mic, Speaker, Image as ImageIcon, Shield, FileText, Smartphone, AlertCircle,
    Phone, ArrowDownLeft, ArrowUpRight, PhoneMissed, PhoneIncoming, PhoneOutgoing,
    Archive, BellOff, PinOff, MessageSquareDot, Heart, Ban, Trash2, CircleDashed,
    Plus
} from 'lucide-react';
import { format } from 'date-fns';
import FloatingWindow from '../services/FloatingWindow';



interface SidebarProps {
    currentUser: User;
    contacts: Contact[];
    callLogs: CallLog[];
    activeContactId: string | null;
    onSelectContact: (id: string) => void;
    onCreateGroup: (name: string, participants: Contact[]) => void;
    onUpdateProfile: (name: string, about: string, avatar?: string) => void;
    // Context Menu Actions
    onDeleteChat: (id: string) => void;
    onBlockContact: (id: string) => void;
    onArchiveChat: (id: string) => void;
    onPinChat: (id: string) => void;
    onMarkUnread: (id: string) => void;
    // Theme
    theme: 'light' | 'dark';
    onSetTheme: (theme: 'light' | 'dark') => void;
    // Auth
    onLogout: () => void;
    authToken: string | null;
    onAddContact: (user: { id: string; name: string; avatar: string }) => void;
    view: SidebarView;
    onSetView: (view: SidebarView) => void;
    isMobile: boolean;
}

// UI Helper Components
const Switch = ({ checked, onChange }: { checked: boolean; onChange: () => void }) => (
    <div
        onClick={(e) => {
            e.stopPropagation();
            // TODO: Implement backend logic here (toggle setting status)
            onChange();
        }}
        className={`w-[34px] h-[18px] rounded-full relative cursor-pointer transition-colors flex-shrink-0 ${checked ? 'bg-[#008069]' : 'bg-[#667781] dark:bg-[#8696a0]'}`}
    >
        <div className={`absolute top-[2px] w-3.5 h-3.5 bg-white rounded-full shadow-sm transition-transform duration-200 ${checked ? 'left-[18px]' : 'left-[2px]'}`}></div>
    </div>
);

const SettingSectionHeader = ({ title, onBack }: { title: string; onBack: () => void }) => (
    <div className="bg-[#008069] dark:bg-[#202c33] h-[108px] flex items-end pb-3 px-5 text-white flex-shrink-0 transition-colors pt-[env(safe-area-inset-top)]">
        <div className="flex items-center gap-6">
            <button onClick={onBack} className="hover:bg-white/10 rounded-full p-1 transition">
                <ArrowLeft size={24} />
            </button>
            <h1 className="text-[19px] font-medium text-white dark:text-[#e9edef]">{title}</h1>
        </div>
    </div>
);

interface SettingItemProps {
    icon?: React.ReactNode;
    label: string;
    subLabel?: string;
    onClick?: () => void;
    action?: React.ReactNode;
    danger?: boolean;
}

const SettingItem: React.FC<SettingItemProps> = ({
    icon,
    label,
    subLabel,
    onClick,
    action,
    danger
}) => (
    <div
        onClick={onClick}
        className={`flex items-center px-6 py-4 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] cursor-pointer transition ${danger ? 'text-[#ea0038]' : 'text-[#111b21] dark:text-[#e9edef]'}`}
    >
        {icon && <div className="text-[#8696a0] mr-6">{icon}</div>}
        <div className={`flex flex-col justify-center flex-1 ${!icon ? 'border-b border-[#e9edef] dark:border-[#202c33] pb-4 -mb-4' : ''}`}>
            <span className="text-[17px] leading-5">{label}</span>
            {subLabel && <span className="text-[14px] text-[#54656f] dark:text-[#8696a0] mt-1 leading-5 pr-4">{subLabel}</span>}
        </div>
        {action && <div className="ml-4">{action}</div>}
    </div>
);

const SettingDropdown = ({
    label,
    value,
    onClick
}: {
    label: string,
    value: string,
    onClick?: () => void
}) => (
    <div onClick={onClick} className="px-6 py-4 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] cursor-pointer group">
        {label && <div className="text-[14px] text-[#54656f] dark:text-[#8696a0] mb-1">{label}</div>}
        <div className="flex justify-between items-center text-[17px] text-[#111b21] dark:text-[#e9edef]">
            <span>{value}</span>
            <ChevronRight size={20} className="text-[#8696a0]" />
        </div>
    </div>
);



export const Sidebar: React.FC<SidebarProps> = ({
    currentUser,
    contacts,
    callLogs,
    activeContactId,
    onSelectContact,
    onCreateGroup,
    onUpdateProfile,
    onDeleteChat,
    onBlockContact,
    onArchiveChat,
    onPinChat,
    onMarkUnread,
    theme,
    onSetTheme,
    onLogout,
    authToken,
    onAddContact,
    view,
    onSetView,
    isMobile
}) => {
    const { t, i18n } = useTranslation();
    const setView = onSetView; // Alias for minimal code change
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [searchText, setSearchText] = useState('');

    const menuButtonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    // Context Menu State
    const [contextMenu, setContextMenu] = useState<{ x: number, y: number, contactId: string } | null>(null);

    // --- Settings State ---
    const [settings, setSettings] = useState({
        // General
        startAtLogin: true,
        minimizeToTray: true,
        language: i18n.language === 'pt' ? 'Português (Brasil)' : i18n.language === 'id' ? 'Bahasa Indonesia' : 'English',
        fontSize: '100%',
        // Account
        securityNotifications: true,
        // Privacy
        readReceipts: true,
        blockUnknown: false,
        disableLinkPreviews: false,
        appLock: false,
        lastSeen: 'options.myContacts',
        profilePhoto: 'options.myContacts',
        about: 'options.myContacts',
        statusPrivacy: 'options.myContacts',
        disappearingDefault: 'options.off',
        groupsPrivacy: 'options.everyone',
        // Chats
        theme: theme === 'dark' ? 'options.dark' : 'options.light',
        wallpaper: 'options.default',
        spellCheck: true,
        replaceEmoji: true,
        enterToSend: true,
        mediaQuality: 'options.standard',
        autoDownload: 'options.wifi',
        // Video/Voice
        camera: 'options.camDefault',
        mic: 'options.micDefault',
        speaker: 'options.spkDefault',
        // Notifications
        showNotifications: true,
        showPreview: true,
        reactionNotifs: true,
        statusReactions: true,
        callNotifs: true,
        incomingCalls: true,
        incomingSounds: true,
        outgoingSounds: false,
        notificationSound: 'options.default'
    });

    // Validar se o idioma mudou externamente (ex: login)
    useEffect(() => {
        const langLabel = i18n.language === 'pt' ? 'Português (Brasil)' : i18n.language === 'id' ? 'Bahasa Indonesia' : 'English';
        setSettings(prev => ({ ...prev, language: langLabel }));
    }, [i18n.language]);


    const changeLanguage = async (langLabel: string) => {
        let code = 'en';
        let langValue = 'ingles'
        if (langLabel === 'Português (Brasil)') {
            code = 'pt';
            langValue = 'portugues';
        }
        else if (langLabel === 'Bahasa Indonesia') {
            code = 'id';
            langValue = 'indonesio';
        }

        i18n.changeLanguage(code);
        localStorage.setItem('i18nextLng', code);
        setSettings(prev => ({ ...prev, language: langLabel }));

        // Sync with backend if logged in
        if (authToken) {
            try {
                const API_URL = import.meta.env.VITE_API_URL || 'https://nortesulinformatica.com';
                await fetch(`${API_URL}/api/users/me`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${authToken}`
                    },
                    body: JSON.stringify({ language: langValue })
                });
                console.log('🌐 Language updated on server:', langValue);
            } catch (error) {
                console.error('Failed to sync language preference:', error);
            }
        }
    };

    // Sync local state with prop
    useEffect(() => {
        setSettings(prev => ({ ...prev, theme: theme === 'dark' ? 'options.dark' : 'options.light' }));
    }, [theme]);

    // New Group State
    const [selectedContactIds, setSelectedContactIds] = useState<Set<string>>(new Set());
    const [groupSubject, setGroupSubject] = useState('');

    // Profile Edit State
    const [tempProfileName, setTempProfileName] = useState(currentUser.name);
    const [tempProfileAbout, setTempProfileAbout] = useState(currentUser.about);
    const [tempAvatar, setTempAvatar] = useState<string | null>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            // Close Header Menu
            if (menuRef.current && !menuRef.current.contains(event.target as Node) &&
                menuButtonRef.current && !menuButtonRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
            // Close Context Menu
            if (contextMenu) {
                setContextMenu(null);
            }
        };
        const handleScroll = () => {
            if (contextMenu) setContextMenu(null);
        }
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('scroll', handleScroll, true);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('scroll', handleScroll, true);
        };
    }, [contextMenu]);

    const handleContextMenu = (e: React.MouseEvent, contactId: string) => {
        e.preventDefault();
        setContextMenu({
            x: e.clientX,
            y: e.clientY,
            contactId
        });
    };

    const handleMenuItemClick = (action: string) => {
        setIsMenuOpen(false);
        switch (action) {
            case 'new_group':
                setSelectedContactIds(new Set());
                setGroupSubject('');
                setView('new_group_participants');
                break;
            case 'calls':
                // TODO: Implement backend logic here (FETCH recent calls)
                setView('calls_history');
                break;
            case 'settings':
                setView('settings_main');
                break;
            case 'profile':
                setTempProfileName(currentUser.name);
                setTempProfileAbout(currentUser.about);
                setView('profile');
                break;
            case 'starred':
                setView('starred');
                break;
            case 'logout':
                if (window.confirm("Deseja realmente desconectar?")) {
                    onLogout();
                }
                break;
            case 'floating_mode':
                FloatingWindow.requestIgnoreBatteryOptimizations().then(() => {
                    return FloatingWindow.start();
                }).then(() => {
                    FloatingWindow.setAudioMode({ mode: 'media' });
                }).catch(err => {
                    console.error("Failed to start floating window", err);
                    alert("Erro ao iniciar modo flutuante. Verifique as permissões.");
                });
                break;
            default:
                alert("Funcionalidade em desenvolvimento");
        }
    };

    const toggleContactSelection = (id: string) => {
        const newSet = new Set(selectedContactIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setSelectedContactIds(newSet);
    };

    const finalizeGroupCreation = () => {
        if (groupSubject.trim()) {
            const selectedContacts = contacts.filter(c => selectedContactIds.has(c.id));
            // TODO: Implement backend logic here (POST /api/groups - Logic inside App.tsx handler)
            onCreateGroup(groupSubject, selectedContacts);
            setView('main');
        }
    };

    const handleSaveProfile = async (newAvatar?: string | null) => {
        try {
            const API_URL = import.meta.env.VITE_API_URL || 'https://nortesulinformatica.com';
            const response = await fetch(`${API_URL}/api/messages/profile`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authToken}`
                },
                body: JSON.stringify({
                    name: tempProfileName,
                    about: tempProfileAbout,
                    avatarUrl: newAvatar || undefined // Send only if changed/present
                })
            });

            if (response.ok) {
                const updatedUser = await response.json();
                onUpdateProfile(tempProfileName, tempProfileAbout, updatedUser.avatar);
                setView('settings_main');
                setTempAvatar(null); // Reset temp avatar
            } else {
                console.error("Failed to update profile");
                alert("Erro ao atualizar perfil");
            }
        } catch (error) {
            console.error("Error updating profile:", error);
            alert("Erro de conexão ao atualizar perfil");
        }
    };
    const toggleSetting = (key: keyof typeof settings) => {
        // TODO: Implement backend logic here (PATCH /api/settings - Update User Preferences)
        setSettings(prev => ({ ...prev, [key]: !prev[key as keyof typeof settings] }));
    };

    const handleSelectionAction = (key: keyof typeof settings, options: string[]) => {
        if (key === 'language') {
            const currentVal = settings.language;
            const currentIndex = options.indexOf(currentVal);
            const nextIndex = (currentIndex + 1) % options.length;
            changeLanguage(options[nextIndex]);
            return;
        }

        if (key === 'theme') {
            // Special handler for theme
            const currentVal = theme === 'dark' ? 'options.dark' : 'options.light';
            const currentIndex = options.indexOf(currentVal);
            const nextIndex = (currentIndex + 1) % options.length;
            const newVal = options[nextIndex];

            if (newVal === 'options.dark') onSetTheme('dark');
            else if (newVal === 'options.light') onSetTheme('light');
            else {
                // Automatico (Mock check logic)
                onSetTheme('light');
            }
            // TODO: Implement backend logic here (PATCH /api/settings - Save theme preference)
            return;
        }

        // TODO: Implement backend logic here (PATCH /api/settings - Save other preferences)
        setSettings(prev => {
            const currentVal = prev[key as keyof typeof settings] as string;
            const currentIndex = options.indexOf(currentVal);
            const nextIndex = (currentIndex + 1) % options.length;
            return { ...prev, [key]: options[nextIndex] };
        });
    };

    const handleGenericAction = (msg: string) => {
        // TODO: Implement backend logic here (Handle various generic clicks)
        alert(msg);
    };

    const filteredContacts = useMemo(() => {
        let result = contacts;
        if (searchText) {
            result = contacts.filter(c =>
                c.name.toLowerCase().includes(searchText.toLowerCase()) ||
                c.messages.some(m => m.text.toLowerCase().includes(searchText.toLowerCase()))
            );
        }
        return result.sort((a, b) => {
            const timeA = a.messages.length > 0 ? new Date(a.messages[a.messages.length - 1].timestamp).getTime() : 0;
            const timeB = b.messages.length > 0 ? new Date(b.messages[b.messages.length - 1].timestamp).getTime() : 0;
            return timeB - timeA;
        });
    }, [contacts, searchText]);

    // --- Views Components ---


    // --- Views Components ---

    const MainView = () => (
        <div className="flex flex-col h-full border-r border-[#e9edef] dark:border-white/10 bg-white dark:bg-[#111b21]">

            <div className="bg-[#f0f2f5] dark:bg-[#202c33] px-4 flex justify-between items-center min-h-[60px] flex-shrink-0 relative z-20 border-r border-gray-300 dark:border-white/10 transition-colors pt-[calc(10px+env(safe-area-inset-top))] pb-2.5">
                <img
                    src={currentUser.avatar}
                    alt="Profile"
                    onClick={() => handleMenuItemClick('profile')} // TODO: Backend logic via handler
                    className="w-10 h-10 rounded-full object-cover cursor-pointer hover:opacity-80 transition"
                />
                <div className="flex gap-5 text-[#54656f] dark:text-[#aebac1]">
                    <button title={t('sidebar.status')} onClick={() => setView('status')}>
                        <CircleDashed size={24} strokeWidth={2.5} className="p-[1px]" />
                    </button>
                    <button title={t('sidebar.newChat')} onClick={() => setView('new_chat')}>
                        <MessageSquare size={20} />
                    </button>
                    <div className="relative">
                        <button
                            ref={menuButtonRef}
                            title="Menu"
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                            className={`transition rounded-full p-1 ${isMenuOpen ? 'bg-black/10 dark:bg-white/10' : ''}`}
                        >
                            <MoreVertical size={20} />
                        </button>
                        {isMenuOpen && (
                            <div
                                ref={menuRef}
                                className="absolute right-0 top-10 w-52 bg-white dark:bg-[#233138] shadow-[0_4px_20px_rgba(0,0,0,0.15)] rounded-md py-2 z-50 origin-top-right animate-in fade-in zoom-in-95 duration-100 border border-transparent dark:border-white/5"
                            >
                                <ul className="text-[#3b4a54] dark:text-[#d1d7db] text-[14.5px]">
                                    <li onClick={() => handleMenuItemClick('new_group')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('sidebar.menu.newGroup')}</li>
                                    <li className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('sidebar.menu.newCommunity')}</li>
                                    <li onClick={() => handleMenuItemClick('calls')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('sidebar.calls')}</li>
                                    <li onClick={() => handleMenuItemClick('starred')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('sidebar.menu.starred')}</li>
                                    <li className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('sidebar.menu.selectChats')}</li>
                                    <li onClick={() => handleMenuItemClick('settings')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('sidebar.menu.settings')}</li>
                                    <li onClick={() => handleMenuItemClick('floating_mode')} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">Modo Segundo Plano (Discord)</li>
                                    <li onClick={() => onLogout()} className="px-6 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#111b21] cursor-pointer">{t('sidebar.menu.logout')}</li>
                                </ul>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-[#111b21] py-2 px-3 border-b border-gray-200 dark:border-white/10 transition-colors">
                <div className="bg-[#f0f2f5] dark:bg-[#202c33] rounded-lg flex items-center px-3 py-1.5 border border-transparent focus-within:bg-white dark:focus-within:bg-[#202c33] focus-within:border-[#008069] transition-colors focus-within:shadow-sm">
                    <Search size={18} className={`mr-4 transition-colors ${searchText ? 'text-[#008069]' : 'text-[#54656f] dark:text-[#8696a0]'}`} />
                    <input
                        type="text"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)} // TODO: Implement backend logic here (Search contacts API)
                        placeholder={t('sidebar.searchPlaceholder')}
                        className="bg-transparent w-full outline-none text-sm text-[#3b4a54] dark:text-[#d1d7db] placeholder:text-[#54656f] dark:placeholder:text-[#8696a0]"
                    />
                    {searchText && (
                        <button onClick={() => setSearchText('')} className="text-[#8696a0] hover:text-[#54656f]"><X size={16} /></button>
                    )}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-white dark:bg-[#111b21] relative transition-colors" onContextMenu={(e) => e.preventDefault()}>
                {filteredContacts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 text-[#54656f] dark:text-[#8696a0] text-sm">
                        <span className="mb-2">Nenhuma conversa encontrada</span>
                    </div>
                ) : (
                    filteredContacts.map((contact) => {
                        const lastMsg = contact.messages[contact.messages.length - 1];
                        const isActive = activeContactId === contact.id;
                        const isContextMenuTarget = contextMenu?.contactId === contact.id;

                        return (
                            <div
                                key={contact.id}
                                onClick={() => onSelectContact(contact.id)} // TODO: Implement backend logic here (Select Chat)
                                onContextMenu={(e) => handleContextMenu(e, contact.id)}
                                className={`flex items-center px-3 py-3 cursor-pointer hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] transition group ${isActive || isContextMenuTarget ? 'bg-[#f0f2f5] dark:bg-[#2a3942]' : ''
                                    }`}
                            >
                                <img
                                    src={contact.avatar}
                                    alt={contact.name}
                                    className="w-12 h-12 rounded-full object-cover mr-3 flex-shrink-0"
                                />
                                <div className="flex-1 min-w-0 border-b border-gray-100 dark:border-white/10 pb-3 group-hover:border-transparent h-full flex flex-col justify-center">
                                    <div className="flex justify-between items-baseline mb-1">
                                        <span className="text-[#111b21] dark:text-[#e9edef] text-[17px] font-normal truncate">
                                            {contact.name}
                                        </span>
                                        {lastMsg && (
                                            <span className="text-xs text-[#667781] dark:text-[#8696a0] flex-shrink-0 ml-2">
                                                {format(lastMsg.timestamp, 'HH:mm')}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <div className="flex items-center text-sm text-[#667781] dark:text-[#8696a0] truncate pr-2">
                                            {lastMsg && lastMsg.senderId === 'me' && (
                                                <span className={`mr-1 ${lastMsg.status === 'read' ? 'text-[#53bdeb]' : 'text-[#667781] dark:text-[#8696a0]'}`}>
                                                    {lastMsg.status === 'sent' ? <Check size={16} /> : <CheckCheck size={16} />}
                                                </span>
                                            )}
                                            <div className="flex items-center gap-1 overflow-hidden">
                                                {contact.muted && <BellOff size={14} className="text-[#8696a0] mr-0.5" />}
                                                <span className="truncate block">
                                                    {lastMsg ? lastMsg.text : 'Toque para iniciar a conversa'}
                                                </span>
                                            </div>
                                        </div>
                                        {contact.unreadCount > 0 && (
                                            <span className="bg-[#25d366] text-white dark:text-black text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center flex-shrink-0">
                                                {contact.unreadCount}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );

    const NewChatPanel = () => {
        const [searchQuery, setSearchQuery] = useState('');
        const [searchResults, setSearchResults] = useState<Array<{ id: string; name: string; email: string; avatar: string }>>([]);
        const [isSearching, setIsSearching] = useState(false);
        const [searchError, setSearchError] = useState('');

        const handleSearch = async (query: string) => {
            setSearchQuery(query);
            setSearchError('');

            if (query.length < 2) {
                setSearchResults([]);
                return;
            }

            setIsSearching(true);
            try {
                const API_URL = 'https://nortesulinformatica.com';
                const response = await fetch(`${API_URL}/api/users/search?q=${encodeURIComponent(query)}`, {
                    headers: {
                        'Authorization': `Bearer ${authToken}`,
                        'Content-Type': 'application/json'
                    }
                });

                if (!response.ok) {
                    throw new Error('Falha na busca');
                }

                const data = await response.json();
                setSearchResults(data);
            } catch (error) {
                console.error('Search failed:', error);
                setSearchError(t('common.error'));
            } finally {
                setIsSearching(false);
            }
        };

        const handleAddUser = (user: { id: string; name: string; avatar: string }) => {
            // Normalize avatar URL before adding
            const normalizedAvatar = user.avatar
                ? (user.avatar.startsWith('/') ? `https://nortesulinformatica.com${user.avatar}` : user.avatar)
                : `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=ccc&color=fff`;

            onAddContact({ ...user, avatar: normalizedAvatar });
            setView('main');
        };

        const grouped = useMemo(() => {
            const groups: Record<string, Contact[]> = {};
            contacts.forEach(c => {
                const letter = c.name[0].toUpperCase();
                const key = /[A-Z]/.test(letter) ? letter : '#';
                if (!groups[key]) groups[key] = [];
                groups[key].push(c);
            });
            return Object.entries(groups).sort((a, b) => a[0].localeCompare(b[0]));
        }, [contacts]);

        return (
            <div className="flex flex-col h-full bg-white dark:bg-[#111b21] transition-colors">
                <SettingSectionHeader title={t('sidebar.newChat')} onBack={() => setView('main')} />
                <div className="py-2 px-3 border-b border-gray-100 dark:border-white/10">
                    <div className="bg-[#f0f2f5] dark:bg-[#202c33] rounded-lg flex items-center px-3 py-1.5">
                        <Search size={18} className="text-[#54656f] dark:text-[#8696a0] mr-4" />
                        <input
                            type="text"
                            placeholder={t('common.search')}
                            className="bg-transparent w-full outline-none text-[15px] placeholder:text-[#54656f] dark:placeholder:text-[#8696a0] text-[#3b4a54] dark:text-[#d1d7db]"
                            value={searchQuery}
                            onChange={(e) => handleSearch(e.target.value)}
                            autoFocus
                        />
                        {searchQuery && (
                            <button onClick={() => { setSearchQuery(''); setSearchResults([]); }} className="text-[#8696a0] hover:text-[#54656f]">
                                <X size={16} />
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {/* Search Results */}
                    {searchQuery.length >= 2 && (
                        <div className="py-2 border-b border-gray-100 dark:border-white/10">
                            <div className="text-[#008069] px-6 py-2 text-[14px] font-medium uppercase">
                                {t('common.search')}
                            </div>
                            {isSearching ? (
                                <div className="flex items-center justify-center py-8 text-[#8696a0]">
                                    <div className="animate-spin w-5 h-5 border-2 border-[#00a884] border-t-transparent rounded-full mr-3"></div>
                                    {t('common.loading')}
                                </div>
                            ) : searchError ? (
                                <div className="px-6 py-4 text-red-500 text-sm">{searchError}</div>
                            ) : searchResults.length === 0 ? (
                                <div className="px-6 py-4 text-[#8696a0] text-sm">{t('sidebar.noChats')}</div>
                            ) : (
                                searchResults.map(user => (
                                    <div
                                        key={user.id}
                                        onClick={() => handleAddUser(user)}
                                        className="flex items-center px-4 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] cursor-pointer group"
                                    >
                                        <div className="relative mr-4">
                                            <img
                                                src={user.avatar
                                                    ? (user.avatar.startsWith('/') ? `https://nortesulinformatica.com${user.avatar}` : user.avatar)
                                                    : `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=ccc&color=fff`}
                                                className="w-12 h-12 rounded-full object-cover"
                                                alt=""
                                                onError={(e) => {
                                                    const target = e.target as HTMLImageElement;
                                                    target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=ccc&color=fff`;
                                                }}
                                            />
                                        </div>
                                        <div className="flex-1 border-b border-gray-100 dark:border-white/10 pb-3 group-hover:border-transparent">
                                            <div className="text-[17px] text-[#111b21] dark:text-[#e9edef] font-normal">{user.name}</div>
                                            <div className="text-[14px] text-[#667781] dark:text-[#8696a0] truncate">{user.email}</div>
                                        </div>
                                        <div className="text-[#00a884] text-sm font-medium">
                                            {t('common.save')}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* Quick Actions */}
                    <div className="py-4 border-b border-gray-100 dark:border-white/10">
                        <div
                            onClick={() => handleMenuItemClick('new_group')}
                            className="flex items-center px-4 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] cursor-pointer"
                        >
                            <div className="w-12 h-12 rounded-full bg-[#00a884] flex items-center justify-center mr-4 text-white">
                                <Plus size={24} />
                            </div>
                            <div className="text-[17px] text-[#111b21] dark:text-[#e9edef] font-normal">{t('sidebar.menu.newGroup')}</div>
                        </div>
                    </div>

                    {/* Existing Contacts */}
                    <div className="py-2">
                        <div className="text-[#008069] px-8 py-3 text-[16px] font-medium">{t('sidebar.chats')}</div>
                        {grouped.map(([letter, groupContacts]) => (
                            <div key={letter}>
                                <div className="text-[#008069] px-8 py-3 text-[16px] font-medium sticky top-0 bg-white/95 dark:bg-[#111b21]/95 z-10">{letter}</div>
                                {groupContacts.map(contact => (
                                    <div
                                        key={contact.id}
                                        onClick={() => { onSelectContact(contact.id); setView('main'); }}
                                        className="flex items-center px-4 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] cursor-pointer group"
                                    >
                                        <div className="relative mr-4">
                                            <img src={contact.avatar} className="w-12 h-12 rounded-full object-cover" alt="" />
                                        </div>
                                        <div className="flex-1 border-b border-gray-100 dark:border-white/10 pb-3 group-hover:border-transparent">
                                            <div className="text-[17px] text-[#111b21] dark:text-[#e9edef] font-normal">{contact.name}</div>
                                            <div className="text-[14px] text-[#667781] dark:text-[#8696a0] truncate">{contact.status}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    };
    const StatusPanel = () => (
        <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
            <div className="bg-[#008069] dark:bg-[#202c33] h-[108px] flex items-end pb-3 px-5 text-white flex-shrink-0">
                <div className="flex items-center gap-6">
                    <button onClick={() => setView('main')}>
                        <X size={24} />
                    </button>
                    <h1 className="text-[19px] font-medium">{t('sidebar.status')}</h1>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto">
                <div className="bg-white dark:bg-[#111b21] p-4 shadow-sm flex items-center gap-4 cursor-pointer mb-2 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] transition mt-4" onClick={() => handleGenericAction('Adicionar novo status')}>
                    <div className="relative">
                        <img src={currentUser.avatar} className="w-10 h-10 rounded-full object-cover" alt="" />
                        <div className="absolute -bottom-1 -right-1 bg-[#00a884] rounded-full border-2 border-white dark:border-[#111b21] p-0.5">
                            <Plus size={10} className="text-white" />
                        </div>
                    </div>
                    <div>
                        <div className="text-[17px] text-[#111b21] dark:text-[#e9edef]">{t('sidebar.status')}</div>
                        <div className="text-[14px] text-[#54656f] dark:text-[#8696a0]">{t('chat.menu.selectMessages')}</div>
                    </div>
                </div>

                <div className="text-[#008069] text-[14px] px-6 py-4 font-medium uppercase">{t('sidebar.chats')}</div>

                <div className="bg-white dark:bg-[#111b21] border-t border-b border-gray-100 dark:border-white/10">
                    {contacts.slice(0, 3).map((contact, i) => (
                        <div key={contact.id} onClick={() => handleGenericAction(`Visualizar status de ${contact.name}`)} className="flex items-center px-4 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] cursor-pointer border-b border-gray-100 dark:border-white/10 last:border-none">
                            <div className="relative mr-4 p-[2px] rounded-full border-2 border-[#00a884]">
                                <img src={contact.avatar} className="w-10 h-10 rounded-full object-cover" alt="" />
                            </div>
                            <div>
                                <div className="text-[17px] text-[#111b21] dark:text-[#e9edef] font-medium">{contact.name}</div>
                                <div className="text-[13px] text-[#54656f] dark:text-[#8696a0]">{t('chat.today')}, {10 + i}:30</div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="text-[#54656f] dark:text-[#8696a0] text-[13px] flex items-center justify-center gap-1 mt-6">
                    <Lock size={10} /> {t('login.subtitle')}
                </div>
            </div>
        </div>

    );

    const CallsHistoryPanel = () => {
        return (
            <div className="flex flex-col h-full bg-white dark:bg-[#111b21] transition-colors">
                <SettingSectionHeader title={t('settings.callsHeader')} onBack={() => setView('main')} />
                <div className="flex-1 overflow-y-auto">
                    {callLogs.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-[#8696a0] px-10 text-center">
                            <div className="bg-[#f0f2f5] dark:bg-[#202c33] p-6 rounded-full mb-4">
                                <Phone size={32} />
                            </div>
                            <p className="text-[17px] text-[#3b4a54] dark:text-[#d1d7db] mb-2">{t('calls.noCalls')}</p>
                            <p className="text-sm">{t('calls.noCallsDescription')}</p>
                        </div>
                    ) : (
                        <div className="py-2">
                            <div className="px-4 py-2 text-[#008069] text-base font-medium">{t('calls.recent')}</div>
                            {callLogs.map((log) => {
                                const contact = contacts.find(c => c.id === log.contactId);
                                if (!contact) return null;

                                const isMissed = log.result === 'missed';
                                const isOutgoing = log.direction === 'outgoing';

                                return (
                                    <div key={log.id} onClick={() => handleGenericAction('Detalhes da chamada')} className="flex items-center px-4 py-3 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] cursor-pointer group">
                                        <img src={contact.avatar} alt={contact.name} className="w-12 h-12 rounded-full object-cover mr-4" />
                                        <div className="flex-1 min-w-0 border-b border-gray-100 dark:border-white/10 pb-3 group-hover:border-transparent">
                                            <div className="text-[17px] text-[#111b21] dark:text-[#e9edef] mb-1">{contact.name}</div>
                                            <div className="flex items-center text-[14px] text-[#667781] dark:text-[#8696a0]">
                                                {isMissed ? (
                                                    <PhoneMissed size={14} className="text-[#ea0038] mr-2" />
                                                ) : isOutgoing ? (
                                                    <ArrowUpRight size={14} className="text-[#00a884] mr-2" />
                                                ) : (
                                                    <ArrowDownLeft size={14} className="text-[#00a884] mr-2" />
                                                )}

                                                <span className="capitalize">{format(log.timestamp, 'dd/MM/yyyy HH:mm')}</span>
                                            </div>
                                        </div>
                                        <div className="text-[#54656f] dark:text-[#8696a0]">
                                            {log.type === 'video' ? <Video size={20} /> : <Phone size={20} />}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </div>
        );
    };
    const SettingsMainPanel = () => (
        <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
            <SettingSectionHeader title={t('settings.title')} onBack={() => setView('main')} />

            <div className="flex-1 overflow-y-auto">
                {/* Search */}
                <div className="bg-white dark:bg-[#111b21] py-3 px-4 mb-2 shadow-sm">
                    <div className="bg-[#f0f2f5] dark:bg-[#202c33] rounded-lg flex items-center px-4 py-1.5 border border-transparent focus-within:bg-white dark:focus-within:bg-[#2a3942] focus-within:border-[#008069] transition-colors focus-within:shadow-sm">
                        <Search size={18} className="text-[#54656f] dark:text-[#8696a0] mr-4" />
                        <input type="text" placeholder={t('common.search')} className="bg-transparent w-full outline-none text-[15px] text-[#3b4a54] dark:text-[#d1d7db] placeholder:text-[#54656f] dark:placeholder:text-[#8696a0]" />
                    </div>
                </div>

                {/* Profile Card */}
                <div className="bg-white dark:bg-[#111b21] hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] px-4 py-3 flex items-center gap-4 cursor-pointer mb-2 shadow-sm transition" onClick={() => setView('profile')}>
                    <img src={currentUser.avatar} alt="Profile" className="w-[82px] h-[82px] rounded-full object-cover" />
                    <div className="flex flex-col">
                        <span className="text-[19px] text-[#111b21] dark:text-[#e9edef]">{currentUser.name}</span>
                        <span className="text-[14px] text-[#54656f] dark:text-[#8696a0]">{currentUser.about}</span>
                    </div>
                </div>

                {/* Menu List */}
                <div className="bg-white dark:bg-[#111b21] shadow-sm pb-2">
                    {[
                        { icon: <Monitor size={22} />, label: t('settings.general'), desc: t('settings.generalDesc'), target: 'settings_general' },
                        { icon: <Key size={22} />, label: t('settings.account'), desc: t('settings.accountDesc'), target: 'settings_account' },
                        { icon: <Lock size={22} />, label: t('settings.privacy'), desc: t('settings.privacyDesc'), target: 'settings_privacy' },
                        { icon: <MessageSquareText size={22} />, label: t('settings.chats'), desc: t('settings.chatsDesc'), target: 'settings_chats' },
                        { icon: <Video size={22} />, label: t('settings.video'), desc: t('settings.videoDesc'), target: 'settings_video' },
                        { icon: <Bell size={22} />, label: t('settings.notifications'), desc: t('settings.notificationsDesc'), target: 'settings_notifications' },
                        { icon: <Keyboard size={22} />, label: t('settings.shortcuts'), desc: t('settings.shortcutsDesc'), target: 'settings_shortcuts' },
                        { icon: <HelpCircle size={22} />, label: t('settings.help'), desc: t('settings.helpDesc'), target: 'settings_help' },
                    ].filter(item => !(isMobile && item.target === 'settings_video'))
                        .map((item, idx) => (
                            <SettingItem
                                key={idx}
                                icon={item.icon}
                                label={item.label}
                                subLabel={item.desc}
                                onClick={() => setView(item.target as SidebarView)}
                            />
                        ))}

                    <SettingItem
                        icon={<LogOut size={22} />}
                        label={t('sidebar.menu.logout')}
                        danger
                        onClick={() => { if (window.confirm("Deseja realmente desconectar?")) { onLogout(); } }}
                    />
                </div>
                <div className="h-10"></div>
            </div>
        </div>
    );

    const GeneralSettingsPanel = () => (
        <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
            <SettingSectionHeader title={t('settings.general')} onBack={() => setView('settings_main')} />
            <div className="flex-1 overflow-y-auto py-6 px-8 bg-white dark:bg-[#111b21]">
                <div className="text-[#008069] text-[14px] font-medium mb-4">{t('settings.generalDesc')}</div>
                <SettingItem label={t('settings.startAtLogin')} action={<Switch checked={settings.startAtLogin} onChange={() => toggleSetting('startAtLogin')} />} />
                <div className="mb-4"></div>
                <SettingItem label={t('settings.minimizeToTray')} subLabel={t('settings.minimizeToTrayDesc', { defaultValue: 'Keep LOVA running after closing the window.' })} action={<Switch checked={settings.minimizeToTray} onChange={() => toggleSetting('minimizeToTray')} />} />
                <div className="text-[#008069] text-[14px] font-medium mt-8 mb-2">{t('settings.language')}</div>
                <SettingDropdown label="" value={settings.language} onClick={() => handleSelectionAction('language', ['Português (Brasil)', 'English', 'Bahasa Indonesia'])} />
                <div className="text-[#008069] text-[14px] font-medium mt-6 mb-2">{t('settings.fontSize')}</div>
                <SettingDropdown label="" value={settings.fontSize} onClick={() => handleSelectionAction('fontSize', ['100%', '125%', '150%'])} />
                <p className="text-[#54656f] dark:text-[#8696a0] text-[14px] mt-2 px-6">{t('settings.fontSizeDescription')}</p>
            </div>
        </div>
    );
    const AccountSettingsPanel = () => (
        <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
            <SettingSectionHeader title={t('settings.account')} onBack={() => setView('settings_main')} />
            <div className="flex-1 overflow-y-auto bg-white dark:bg-[#111b21] py-2">
                <SettingItem icon={<Shield size={22} />} label={t('settings.securityNotifications')} action={<Switch checked={settings.securityNotifications} onChange={() => toggleSetting('securityNotifications')} />} />
                <SettingItem icon={<FileText size={22} />} label={t('settings.requestAccountInfo')} onClick={() => handleGenericAction('Relatório de dados da conta solicitado.')} />
                <SettingItem icon={<AlertCircle size={22} />} label={t('settings.deleteAccount')} onClick={() => handleGenericAction('Para apagar sua conta, vá para o app no celular.')} />
            </div>
        </div>
    );
    const PrivacySettingsPanel = () => (
        <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
            <SettingSectionHeader title={t('settings.privacy')} onBack={() => setView('settings_main')} />
            <div className="flex-1 overflow-y-auto bg-white dark:bg-[#111b21] pb-8">
                <div className="text-[#54656f] dark:text-[#8696a0] text-[14px] px-6 py-4">{t('settings.whoCanSeeMyPersonalData')}</div>
                <SettingDropdown label={t('settings.lastSeenOnline')} value={t(settings.lastSeen)} onClick={() => handleSelectionAction('lastSeen', ['options.everyone', 'options.myContacts', 'options.nobody'])} />
                <SettingDropdown label={t('settings.profilePhoto')} value={t(settings.profilePhoto)} onClick={() => handleSelectionAction('profilePhoto', ['options.everyone', 'options.myContacts', 'options.nobody'])} />
                <SettingDropdown label={t('settings.about')} value={t(settings.about)} onClick={() => handleSelectionAction('about', ['options.everyone', 'options.myContacts', 'options.nobody'])} />
                <SettingDropdown label={t('sidebar.status')} value={t(settings.statusPrivacy)} onClick={() => handleSelectionAction('statusPrivacy', ['options.myContacts', 'options.myContactsExcept', 'options.shareOnly'])} />
                <div className="border-t border-gray-100 dark:border-white/10 my-2"></div>
                <SettingItem label={t('settings.readReceipts')} subLabel={t('settings.readReceiptsDescription')} action={<Switch checked={settings.readReceipts} onChange={() => toggleSetting('readReceipts')} />} />
                <div className="text-[#008069] text-[14px] font-medium px-6 mt-6 mb-2">{t('settings.disappearingMessages')}</div>
                <SettingDropdown label={t('settings.defaultDuration')} value={t(settings.disappearingDefault)} onClick={() => handleSelectionAction('disappearingDefault', ['options.24h', 'options.7d', 'options.90d', 'options.off'])} />
                <div className="border-t border-gray-100 dark:border-white/10 my-4"></div>
                <SettingDropdown label={t('settings.groups')} value={t(settings.groupsPrivacy)} onClick={() => handleSelectionAction('groupsPrivacy', ['options.everyone', 'options.myContacts', 'options.myContactsExcept'])} />
                <SettingDropdown label={t('settings.blockedContacts')} value="52" onClick={() => handleGenericAction('Lista de contatos bloqueados')} />
                <SettingItem label={t('settings.appLock')} subLabel={t('settings.appLockDescription')} action={<Switch checked={settings.appLock} onChange={() => toggleSetting('appLock')} />} />
                <div className="text-[#54656f] dark:text-[#8696a0] text-[14px] font-medium px-6 mt-8 mb-4">{t('settings.advancedSettings')}</div>
                <SettingItem label={t('settings.blockUnknownMessages')} action={<Switch checked={settings.blockUnknown} onChange={() => toggleSetting('blockUnknown')} />} />
                <div className="px-6 text-[#008069] text-[14px] mb-6 cursor-pointer hover:underline" onClick={() => handleGenericAction('Abrindo saiba mais...')}>{t('common.learnMore')}</div>
                <SettingItem label={t('settings.disableLinkPreviews')} action={<Switch checked={settings.disableLinkPreviews} onChange={() => toggleSetting('disableLinkPreviews')} />} />
            </div>
        </div>
    );
    const ChatsSettingsPanel = () => (
        <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
            <SettingSectionHeader title={t('settings.chats')} onBack={() => setView('settings_main')} />
            <div className="flex-1 overflow-y-auto bg-white dark:bg-[#111b21] py-2">
                <div className="text-[#54656f] dark:text-[#8696a0] text-[14px] px-6 py-4 font-medium">{t('settings.display')}</div>
                <SettingDropdown label={t('settings.theme')} value={t(settings.theme)} onClick={() => handleSelectionAction('theme', ['options.system', 'options.light', 'options.dark'])} />
                <SettingDropdown label={t('settings.wallpaper')} value={t(settings.wallpaper)} onClick={() => handleGenericAction('Galeria de papéis de parede aberta')} />
                <div className="text-[#54656f] dark:text-[#8696a0] text-[14px] px-6 py-4 font-medium mt-2">{t('settings.chatSettings')}</div>
                <SettingDropdown label={t('settings.mediaQuality')} value={t(settings.mediaQuality)} onClick={() => handleSelectionAction('mediaQuality', ['options.standard', 'options.hd'])} />
                <SettingDropdown label={t('settings.autoDownload')} value={t(settings.autoDownload)} onClick={() => handleSelectionAction('autoDownload', ['options.wifi', 'options.wifiCellular', 'options.never'])} />
                <div className="border-t border-gray-100 dark:border-white/10 my-2"></div>
                <SettingItem label={t('settings.spellCheck')} subLabel={t('settings.spellCheckDescription')} action={<Switch checked={settings.spellCheck} onChange={() => toggleSetting('spellCheck')} />} />
                <SettingItem label={t('settings.emojiReplacement')} subLabel={t('settings.emojiReplacementDescription')} action={<Switch checked={settings.replaceEmoji} onChange={() => toggleSetting('replaceEmoji')} />} />
                <SettingItem label={t('settings.sendWithEnter')} subLabel={t('settings.sendWithEnterDescription')} action={<Switch checked={settings.enterToSend} onChange={() => toggleSetting('enterToSend')} />} />
            </div>
        </div>
    );
    const VideoVoiceSettingsPanel = () => (
        <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
            <SettingSectionHeader title={t('settings.videoVoice')} onBack={() => setView('settings_main')} />
            <div className="flex-1 overflow-y-auto bg-white dark:bg-[#111b21] px-6 py-4">
                <div className="text-[#008069] text-[14px] mb-2">{t('settings.camera')}</div>
                <div className="border border-gray-300 dark:border-white/10 rounded p-2 mb-6 flex justify-between items-center bg-white dark:bg-[#202c33] cursor-pointer" onClick={() => handleSelectionAction('camera', ['options.camDefault', 'options.camObs', 'options.camNvidia'])}>
                    <span className="text-[17px] ml-2 flex items-center gap-2 text-[#111b21] dark:text-[#e9edef]"><Camera size={18} /> {t(settings.camera)}</span>
                    <ChevronRight size={20} className="rotate-90 text-[#54656f]" />
                </div>
                <div className="text-[#008069] text-[14px] mb-2">{t('settings.mic')}</div>
                <div className="border border-gray-300 dark:border-white/10 rounded p-2 mb-6 flex justify-between items-center bg-white dark:bg-[#202c33] cursor-pointer" onClick={() => handleSelectionAction('mic', ['options.micDefault', 'options.micNvidia'])}>
                    <span className="text-[17px] ml-2 flex items-center gap-2 text-[#111b21] dark:text-[#e9edef]"><Mic size={18} /> {t(settings.mic)}</span>
                    <ChevronRight size={20} className="rotate-90 text-[#54656f]" />
                </div>
                <div className="text-[#54656f] dark:text-[#8696a0] text-[14px] mb-2">{t('settings.speaker')}</div>
                <div className="border border-gray-300 dark:border-white/10 rounded p-2 mb-6 flex justify-between items-center bg-white dark:bg-[#202c33] cursor-pointer" onClick={() => handleSelectionAction('speaker', ['options.spkDefault', 'options.spkHeadphones'])}>
                    <span className="text-[17px] ml-2 flex items-center gap-2 text-[#111b21] dark:text-[#e9edef]"><Speaker size={18} /> {t(settings.speaker)}</span>
                    <ChevronRight size={20} className="rotate-90 text-[#54656f]" />
                </div>
            </div>
        </div>
    );
    const NotificationsSettingsPanel = () => (
        <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
            <SettingSectionHeader title={t('settings.notifications')} onBack={() => setView('settings_main')} />
            <div className="flex-1 overflow-y-auto bg-white dark:bg-[#111b21] pb-8">
                <SettingDropdown label={t('settings.showNotificationsOptions')} value={t('options.always')} onClick={() => handleGenericAction('Opções de exibição de notificação')} />
                <SettingDropdown label={t('settings.showNotificationsInToolbar')} value={t('options.always')} onClick={() => handleGenericAction('Opções da barra de ferramentas')} />
                <div className="text-[#54656f] dark:text-[#8696a0] text-[14px] px-6 py-4 font-medium">{t('settings.messagesHeader')}</div>
                <SettingItem label={t('settings.notificationsDesc')} subLabel={t('settings.showNotifications')} action={<Switch checked={settings.showNotifications} onChange={() => toggleSetting('showNotifications')} />} />
                <SettingItem label={t('settings.showPreview')} action={<Switch checked={settings.showPreview} onChange={() => toggleSetting('showPreview')} />} />
                <SettingItem label={t('settings.reactionNotifs')} action={<Switch checked={settings.reactionNotifs} onChange={() => toggleSetting('reactionNotifs')} />} />
                <SettingItem label={t('settings.statusReactions')} subLabel={t('settings.statusReactionsDesc')} action={<Switch checked={settings.statusReactions} onChange={() => toggleSetting('statusReactions')} />} />
                <div className="text-[#54656f] dark:text-[#8696a0] text-[14px] px-6 py-4 font-medium mt-2">{t('settings.callsHeader')}</div>
                <SettingItem label={t('settings.callNotifs')} subLabel={t('settings.incomingCallsDesc')} action={<Switch checked={settings.callNotifs} onChange={() => toggleSetting('callNotifs')} />} />
                <SettingItem label={t('settings.incomingCalls')} subLabel={t('settings.incomingCallsDesc')} action={<Switch checked={settings.incomingCalls} onChange={() => toggleSetting('incomingCalls')} />} />
                <div className="text-[#54656f] dark:text-[#8696a0] text-[14px] px-6 py-4 font-medium mt-2">{t('settings.notificationSoundsHeader')}</div>
                <SettingItem label={t('settings.incomingSounds')} subLabel={t('settings.incomingSoundsDesc')} action={<Switch checked={settings.incomingSounds} onChange={() => toggleSetting('incomingSounds')} />} />
                <SettingItem label={t('settings.outgoingSounds')} subLabel={t('settings.outgoingSoundsDesc')} action={<Switch checked={settings.outgoingSounds} onChange={() => toggleSetting('outgoingSounds')} />} />
                <div className="text-[#54656f] dark:text-[#8696a0] text-[14px] px-6 mt-4 mb-2">{t('settings.messagesHeader')}</div>
                <div className="px-6 mb-4" onClick={() => handleSelectionAction('notificationSound', ['options.default', 'Bip', 'Gota', 'Vidro'])}>
                    <div className="border border-gray-300 dark:border-white/10 rounded p-2 flex justify-between items-center cursor-pointer">
                        <span className="flex items-center gap-2 text-[17px] text-[#111b21] dark:text-[#e9edef]"><div className="w-5" /> {t(settings.notificationSound)}</span>
                        <ChevronRight size={20} className="rotate-90 text-[#54656f]" />
                    </div>
                </div>
            </div>
        </div>
    );
    const HelpSettingsPanel = () => (
        <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
            <SettingSectionHeader title={t('settings.help')} onBack={() => setView('settings_main')} />
            <div className="flex-1 overflow-y-auto bg-white dark:bg-[#111b21] py-2">
                <SettingItem icon={<HelpCircle size={22} />} label={t('help.helpCenter')} subLabel={t('help.helpCenterDesc')} onClick={() => handleGenericAction(t('alerts.openingHelp'))} />
                <SettingItem icon={<MessageSquareText size={22} />} label={t('help.contactUs')} subLabel={t('help.contactUsDesc')} onClick={() => handleGenericAction(t('alerts.openingSupport'))} />
                <SettingItem icon={<FileText size={22} />} label={t('help.sendFeedback')} subLabel={t('help.sendFeedbackDesc')} onClick={() => handleGenericAction(t('alerts.feedbackThanks'))} />
                <SettingItem icon={<Monitor size={22} />} label={t('help.rateApp')} onClick={() => handleGenericAction(t('alerts.redirectingStore'))} />
                <SettingItem icon={<FileText size={22} />} label={t('help.termsAndPrivacy')} onClick={() => handleGenericAction(t('alerts.openingTerms'))} />
                <SettingItem icon={<AlertCircle size={22} />} label={t('help.channelReports')} onClick={() => handleGenericAction(t('alerts.openingReports'))} />
                <div className="mt-8 px-6 text-[14px] text-[#54656f] dark:text-[#8696a0] border-t border-gray-100 dark:border-white/10 pt-6">Versão 2.3000.1031466336.258709</div>
            </div>
        </div>
    );
    const ShortcutsSettingsPanel = () => {
        const shortcuts = [
            { label: t('shortcuts.markUnread'), keys: ["Ctrl", "Shift", "U"] },
            { label: t('shortcuts.mute'), keys: ["Ctrl", "Shift", "M"] },
            { label: t('shortcuts.archiveChat'), keys: ["Ctrl", "Shift", "A"] },
            { label: t('shortcuts.pinChat'), keys: ["Ctrl", "Alt", "Shift", "P"] },
            { label: t('shortcuts.search'), keys: ["Ctrl", "Alt", "/"] },
            { label: t('shortcuts.searchInChat'), keys: ["Ctrl", "Shift", "F"] },
            { label: t('shortcuts.newChat'), keys: ["Ctrl", "Alt", "N"] },
            { label: t('shortcuts.nextChat'), keys: ["Ctrl", "]"] },
            { label: t('shortcuts.prevChat'), keys: ["Ctrl", "["] },
            { label: t('shortcuts.tagChat'), keys: ["Ctrl", "Cmd", "Shift", "L"] },
            { label: t('shortcuts.closeChat'), keys: ["Escape"] },
            { label: t('shortcuts.newGroup'), keys: ["Ctrl", "Shift", "N"] },
            { label: t('shortcuts.profileAndAbout'), keys: ["Ctrl", "Alt", "P"] },
            { label: t('shortcuts.settings'), keys: ["Alt", "S"] },
            { label: t('shortcuts.emojiPanel'), keys: ["Ctrl", "Alt", "E"] },
            { label: t('shortcuts.gifPanel'), keys: ["Ctrl", "Alt", "G"] },
        ];
        return (
            <div className="flex flex-col h-full bg-[#111b21] text-white">
                <div className="p-6 text-[19px] font-medium">{t('settings.shortcuts')}</div>
                <div className="flex-1 overflow-y-auto px-6 pb-6">
                    <div className="grid grid-cols-1 gap-y-4">
                        {shortcuts.map((s, i) => (
                            <div key={i} className="flex justify-between items-center text-[14px]">
                                <span>{s.label}</span>
                                <div className="flex gap-1">
                                    {s.keys.map((k, j) => (
                                        <span key={j} className="bg-[#3b4a54] px-1.5 py-0.5 rounded border border-[#54656f] min-w-[24px] text-center text-xs">{k}</span>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-8 flex justify-center">
                        <button onClick={() => setView('settings_main')} className="bg-[#00a884] text-[#111b21] font-medium py-2 px-6 rounded-full hover:bg-[#008f70]">OK</button>
                    </div>
                </div>
            </div>
        );
    }
    const ProfileViewPanel = () => {
        const fileInputRef = useRef<HTMLInputElement>(null);

        const handleAvatarClick = () => {
            fileInputRef.current?.click();
        };

        const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (file) {
                const reader = new FileReader();
                reader.onloadend = () => {
                    // Start upload/update process immediately or just preview
                    // For now, we setting it to currentUser to preview (optimistic), 
                    // but ideally we should wait for save.
                    // We will store it in a temp state or directly update if we want 'instant' upload on selection
                    // But let's stick to the 'Save Changes' button flow for name/about, 
                    // EXCEPT for avatar which usually uploads immediately in many apps.
                    // However, to keep it simple and consistent with the "Save" button:
                    // We will store the base64 in a temp variable if we had one, but we don't.
                    // So let's add a tempAvatar state OR just update the preview.

                    // Actually, let's just use the handleSaveProfile to save everything.
                    // But we need to store this pending avatar somewhere.
                    // Let's modify the component state to include tempAvatar.
                };
                reader.readAsDataURL(file);
            }
        };

        return (
            <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
                <SettingSectionHeader title={t('settings.profile')} onBack={() => setView('settings_main')} />
                <div className="flex-1 overflow-y-auto animate-in fade-in slide-in-from-left-4 duration-200">
                    <div className="flex justify-center py-7">
                        <div className="relative group cursor-pointer w-[200px] h-[200px]" onClick={handleAvatarClick}>
                            <img src={tempAvatar || currentUser.avatar} alt="Profile" className="w-full h-full rounded-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition text-white gap-2">
                                <Camera size={24} />
                                <span className="text-xs uppercase text-center w-32">{t('profile.changePhoto')}</span>
                            </div>
                            <input
                                type="file"
                                ref={fileInputRef}
                                className="hidden"
                                accept="image/*"
                                onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                        const reader = new FileReader();
                                        reader.onloadend = () => {
                                            setTempAvatar(reader.result as string);
                                        };
                                        reader.readAsDataURL(file);
                                    }
                                }}
                            />
                        </div>
                    </div>
                    <div className="bg-white dark:bg-[#111b21] p-4 shadow-sm mb-3">
                        <label className="text-[#008069] text-[14px] mb-4 block">{t('settings.yourName')}</label>
                        <div className="flex justify-between items-center border-b-2 border-white dark:border-[#202c33] focus-within:border-[#008069] transition-colors pb-1">
                            <input className="flex-1 outline-none text-[#3b4a54] dark:text-[#e9edef] text-[17px] bg-transparent" value={tempProfileName} onChange={e => setTempProfileName(e.target.value)} />
                            <Pencil size={20} className="text-[#8696a0]" />
                        </div>
                        <p className="text-[#667781] dark:text-[#8696a0] text-[13px] mt-4">{t('profile.nameDisclaimer')}</p>
                    </div>
                    <div className="bg-white dark:bg-[#111b21] p-4 shadow-sm mb-3">
                        <label className="text-[#008069] text-[14px] mb-4 block">{t('settings.about')}</label>
                        <div className="flex justify-between items-center border-b-2 border-white dark:border-[#202c33] focus-within:border-[#008069] transition-colors pb-1">
                            <input className="flex-1 outline-none text-[#3b4a54] dark:text-[#e9edef] text-[17px] bg-transparent" value={tempProfileAbout} onChange={e => setTempProfileAbout(e.target.value)} />
                            <Pencil size={20} className="text-[#8696a0]" />
                        </div>
                    </div>
                    <div className="px-4">
                        <button onClick={() => handleSaveProfile(tempAvatar)} className="w-full bg-[#008069] text-white py-2 rounded shadow hover:bg-[#007a63] transition">{t('common.save')}</button>
                    </div>
                </div>
            </div>
        );
    };
    const NewGroupParticipantsPanel = () => {
        const grouped = useMemo(() => {
            const groups: Record<string, Contact[]> = {};
            contacts.forEach(c => {
                const letter = c.name[0].toUpperCase();
                const key = /[A-Z]/.test(letter) ? letter : '#';
                if (!groups[key]) groups[key] = [];
                groups[key].push(c);
            });
            return Object.entries(groups).sort((a, b) => a[0].localeCompare(b[0]));
        }, [contacts]);
        return (
            <div className="flex flex-col h-full bg-white dark:bg-[#111b21] transition-colors">
                <SettingSectionHeader title={t('group.participants')} onBack={() => setView('main')} />
                <div className="py-2 px-4 border-b border-gray-100 dark:border-white/10">
                    <input type="text" placeholder={t('common.search')} className="w-full py-1 outline-none text-[15px] placeholder:text-[#54656f] dark:placeholder:text-[#8696a0] bg-transparent text-[#3b4a54] dark:text-[#e9edef]" />
                </div>
                <div className="flex-1 overflow-y-auto">
                    {grouped.map(([letter, groupContacts]) => (
                        <div key={letter}>
                            <div className="text-[#008069] px-8 py-3 text-[16px] font-medium sticky top-0 bg-white/95 dark:bg-[#111b21]/95 z-10">{letter}</div>
                            {groupContacts.map(contact => (
                                <div key={contact.id} onClick={() => toggleContactSelection(contact.id)} className="flex items-center px-8 py-2.5 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] cursor-pointer group">
                                    <div className="relative mr-4">
                                        <img src={contact.avatar} className="w-12 h-12 rounded-full object-cover" alt="" />
                                        {selectedContactIds.has(contact.id) && (<div className="absolute bottom-0 right-0 bg-[#008069] border-2 border-white rounded-full p-0.5"><Check size={10} className="text-white" /></div>)}
                                    </div>
                                    <div className="flex-1 border-b border-gray-100 dark:border-white/10 pb-2.5 group-hover:border-transparent">
                                        <div className="text-[17px] text-[#111b21] dark:text-[#e9edef]">{contact.name}</div>
                                        <div className="text-[14px] text-[#667781] dark:text-[#8696a0] truncate">{contact.status}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
                {selectedContactIds.size > 0 && (
                    <div className="bg-[#f0f2f5] dark:bg-[#202c33] p-4 flex justify-center animate-in slide-in-from-bottom-4">
                        <button onClick={() => setView('new_group_info')} className="bg-[#008069] p-3 rounded-full shadow-lg hover:shadow-xl hover:bg-[#007a63] transition text-white"><ArrowRight size={24} /></button>
                    </div>
                )}
            </div>
        );
    };
    const NewGroupInfoPanel = () => (
        <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
            <div className="bg-[#008069] dark:bg-[#202c33] h-[108px] flex items-end pb-3 px-5 text-white flex-shrink-0">
                <div className="flex items-center gap-6">
                    <button onClick={() => setView('new_group_participants')}><ArrowLeft size={24} /></button>
                    <h1 className="text-[19px] font-medium">{t('shortcuts.newGroup')}</h1>
                </div>
            </div>
            <div className="flex-1 flex flex-col items-center pt-10 px-8">
                <div className="bg-[#e9edef] dark:bg-[#202c33] p-6 rounded-full mb-8 cursor-pointer hover:bg-[#d1d7db] dark:hover:bg-[#2a3942] transition text-[#8696a0]" onClick={() => handleGenericAction(t('group.selectImage'))}><Camera size={36} /></div>
                <div className="w-full border-b-2 border-[#008069] mb-4">
                    <input type="text" className="w-full bg-transparent outline-none text-[17px] pb-2 text-[#3b4a54] dark:text-[#e9edef] placeholder:text-[#8696a0]" placeholder={t('group.subject')} value={groupSubject} onChange={e => setGroupSubject(e.target.value)} autoFocus />
                </div>
                <div className="flex justify-between w-full text-xs text-[#8696a0] mb-8"><span>{groupSubject.length} / 100</span></div>
                {groupSubject.length > 0 && (
                    <button onClick={finalizeGroupCreation} className="bg-[#008069] w-12 h-12 rounded-full flex items-center justify-center text-white shadow-lg hover:bg-[#007a63] transition"><Check size={24} /></button>
                )}
            </div>
        </div>
    );
    const StarredMessagesView = () => {
        const starredMessages = useMemo(() => {
            const all: { msg: Message, contact: Contact }[] = [];
            contacts.forEach(c => {
                c.messages.filter(m => m.starred).forEach(m => {
                    all.push({ msg: m, contact: c });
                });
            });
            return all.sort((a, b) => b.msg.timestamp - a.msg.timestamp);
        }, [contacts]);

        return (
            <div className="flex flex-col h-full bg-[#f0f2f5] dark:bg-[#111b21] transition-colors">
                <SettingSectionHeader title={t('starred.title')} onBack={() => setView('main')} />
                <div className="flex-1 overflow-y-auto p-4">
                    {starredMessages.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-[#8696a0]">
                            <p>{t('starred.noStarredMessages')}</p>
                        </div>
                    ) : (
                        starredMessages.map(({ msg, contact }, i) => (
                            <div key={i} onClick={() => { onSelectContact(contact.id); setView('main'); }} className="bg-white dark:bg-[#202c33] p-3 rounded-lg shadow-sm mb-3 cursor-pointer hover:shadow-md transition">
                                <div className="flex justify-between items-start mb-1">
                                    <span className="font-bold text-[#111b21] dark:text-[#e9edef]">{contact.name}</span>
                                    <span className="text-xs text-[#8696a0]">{format(msg.timestamp, 'dd/MM/yyyy')}</span>
                                </div>
                                <div className="text-sm text-[#3b4a54] dark:text-[#d1d7db] line-clamp-3">
                                    {msg.type === 'image' ? '📸 Imagem' : msg.type === 'audio' ? '🎤 Áudio' : msg.type === 'video' ? '🎥 Vídeo' : msg.text}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        );
    };
    return (
        <div className="h-full w-full md:w-[400px] border-r border-gray-300 dark:border-white/10 bg-white dark:bg-[#111b21] relative overflow-hidden transition-colors">
            <div className={`absolute inset-0 transition-transform duration-300 ${view === 'main' ? 'translate-x-0' : '-translate-x-full'}`}>
                <MainView />
            </div>
            {/* Render Views based on state */}
            {view === 'calls_history' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><CallsHistoryPanel /></div>}
            {view === 'new_chat' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><NewChatPanel /></div>}
            {view === 'status' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><StatusPanel /></div>}
            {view === 'starred' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><StarredMessagesView /></div>}
            {view === 'settings_main' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><SettingsMainPanel /></div>}
            {view === 'profile' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><ProfileViewPanel /></div>}
            {view === 'new_group_participants' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><NewGroupParticipantsPanel /></div>}
            {view === 'new_group_info' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><NewGroupInfoPanel /></div>}
            {view === 'settings_general' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><GeneralSettingsPanel /></div>}
            {view === 'settings_account' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><AccountSettingsPanel /></div>}
            {view === 'settings_privacy' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><PrivacySettingsPanel /></div>}
            {view === 'settings_chats' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><ChatsSettingsPanel /></div>}
            {view === 'settings_video' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><VideoVoiceSettingsPanel /></div>}
            {view === 'settings_notifications' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><NotificationsSettingsPanel /></div>}
            {view === 'settings_shortcuts' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><ShortcutsSettingsPanel /></div>}
            {view === 'settings_help' && <div className="absolute inset-0 z-30 animate-in slide-in-from-left duration-200"><HelpSettingsPanel /></div>}

            {/* Context Menu */}
            {contextMenu && (
                <div
                    className="fixed z-[9999] bg-[#233138] rounded-lg shadow-xl py-2 min-w-[230px] text-[#d1d7db] animate-in fade-in zoom-in-95 duration-75 origin-top-left border border-[#233138]"
                    style={{ top: Math.min(contextMenu.y, window.innerHeight - 340), left: Math.min(contextMenu.x, window.innerWidth - 230) }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <button
                        onClick={() => { onArchiveChat(contextMenu.contactId); /* TODO: Implement backend logic */ setContextMenu(null); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#182229] flex items-center gap-3 text-[14.5px]"
                    >
                        <Archive size={18} />
                        <span>{t('shortcuts.archiveChat')}</span>
                    </button>
                    <button
                        onClick={() => { alert("Notificações silenciadas"); /* TODO: Implement backend logic */ setContextMenu(null); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#182229] flex items-center gap-3 text-[14.5px]"
                    >
                        <BellOff size={18} />
                        <span>{t('shortcuts.mute')}</span>
                    </button>
                    <button
                        onClick={() => { onPinChat(contextMenu.contactId); /* TODO: Implement backend logic */ setContextMenu(null); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#182229] flex items-center gap-3 text-[14.5px]"
                    >
                        <PinOff size={18} />
                        <span>{t('shortcuts.pinChat')}</span>
                    </button>
                    <button
                        onClick={() => { onMarkUnread(contextMenu.contactId); /* TODO: Implement backend logic */ setContextMenu(null); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#182229] flex items-center gap-3 text-[14.5px]"
                    >
                        <MessageSquareDot size={18} />
                        <span>{t('shortcuts.markUnread')}</span>
                    </button>
                    <button
                        onClick={() => { alert("Adicionado aos favoritos"); /* TODO: Implement backend logic */ setContextMenu(null); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#182229] flex items-center gap-3 text-[14.5px]"
                    >
                        <Heart size={18} />
                        <span>{t('sidebar.menu.starred')}</span>
                    </button>

                    <div className="border-t border-[#3b4a54] my-1"></div>

                    <button
                        onClick={() => { onBlockContact(contextMenu.contactId); /* TODO: Implement backend logic */ setContextMenu(null); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#182229] flex items-center gap-3 text-[14.5px]"
                    >
                        <Ban size={18} />
                        <span>{t('chat.menu.block')}</span>
                    </button>
                    <button
                        onClick={() => { onDeleteChat(contextMenu.contactId); /* TODO: Implement backend logic */ setContextMenu(null); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#182229] flex items-center gap-3 text-[14.5px]"
                    >
                        <Trash2 size={18} />
                        <span>{t('chat.menu.deleteChat')}</span>
                    </button>
                </div>
            )}
        </div>
    );
};