import React, { useState } from 'react';
import { User, Lock, Mail, Loader2, AlertCircle, Globe, Check, ArrowRight } from 'lucide-react';
import { Register } from './Register';
import { useTranslation } from 'react-i18next';

interface LoginProps {
    onLogin: (token: string, user: any) => void;
}

export const Login: React.FC<LoginProps> = ({ onLogin }) => {
    const { t, i18n } = useTranslation();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [showRegister, setShowRegister] = useState(false);

    const changeLanguage = (lng: string) => {
        i18n.changeLanguage(lng);
        localStorage.setItem('i18nextLng', lng);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const API_URL = import.meta.env.VITE_API_URL || 'https://nortesulinformatica.com';
            const response = await fetch(`${API_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ emailOrCpf: email, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || t('common.loading'));
            }

            onLogin(data.token, data.user);

            // Sync current local language to server
            try {
                const currentLang = i18n.language;
                let langValue = 'ingles';
                if (currentLang === 'pt' || currentLang === 'pt-BR') langValue = 'portugues';
                else if (currentLang === 'id') langValue = 'indonesio';

                await fetch(`${API_URL}/api/users/me`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${data.token}`
                    },
                    body: JSON.stringify({ language: langValue })
                });
            } catch (e) {
                console.error("Failed to sync language on login", e);
            }

        } catch (err: any) {
            console.error("Login failed", err);
            setError(err.message || t('auth.error.genericLogin'));
        } finally {
            setLoading(false);
        }
    };

    if (showRegister) {
        return (
            <Register
                onRegisterSuccess={() => setShowRegister(false)}
                onSwitchToLogin={() => setShowRegister(false)}
            />
        );
    }

    return (
        <div className="min-h-screen w-full flex items-center justify-center p-4 relative overflow-hidden bg-[#0a1014]">
            {/* Ambient Background */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
                <div className="absolute -top-[20%] -left-[10%] w-[70%] h-[70%] bg-[#00a884] rounded-full mix-blend-screen filter blur-[120px] opacity-10 animate-pulse"></div>
                <div className="absolute -bottom-[20%] -right-[10%] w-[70%] h-[70%] bg-[#005c4b] rounded-full mix-blend-screen filter blur-[120px] opacity-10 animate-pulse" style={{ animationDelay: '2s' }}></div>
            </div>

            {/* Language Selector */}
            <div className="absolute top-6 right-6 flex gap-2 pt-[env(safe-area-inset-top)] z-50">
                {[
                    { code: 'pt', label: '🇧🇷' },
                    { code: 'en', label: '🇺🇸' },
                    { code: 'id', label: '🇮🇩' }
                ].map(lang => (
                    <button
                        key={lang.code}
                        onClick={() => changeLanguage(lang.code)}
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 backdrop-blur-md border ${i18n.language === lang.code
                            ? 'bg-[#00a884]/20 border-[#00a884] text-[#00a884] shadow-[0_0_15px_rgba(0,168,132,0.3)]'
                            : 'bg-white/5 border-white/10 text-[#8696a0] hover:bg-white/10'
                            }`}
                        title={lang.code.toUpperCase()}
                    >
                        <span className="text-lg">{lang.label}</span>
                    </button>
                ))}
            </div>

            {/* Glassmorphism Card */}
            <div className="w-full max-w-[420px] relative z-10 backdrop-blur-xl bg-[#1f2c33]/60 border border-white/5 shadow-2xl rounded-3xl p-8 sm:p-10 animation-delay-100 animate-in fade-in zoom-in-95 duration-500">

                <div className="text-center mb-10">
                    <div className="w-20 h-20 bg-gradient-to-br from-[#00a884] to-[#005c4b] rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-[#00a884]/20 rotate-3 transform transition hover:rotate-6">
                        <svg viewBox="0 0 33 33" width="40" height="40" fill="white" className="drop-shadow-md">
                            <path d="M16.6 0C7.4 0 0 7.5 0 16.7c0 2.9.8 5.7 2.2 8.2L.6 32.8l8.1-2.1c2.4 1.3 5.1 2 7.9 2 9.1 0 16.6-7.5 16.6-16.7S25.7 0 16.6 0zm0 29.8c-2.5 0-5-.7-7.2-1.9l-.5-.3-5.3 1.4 1.4-5.2-.3-.5C3.5 21.1 2.8 18.9 2.8 16.6c0-7.6 6.2-13.8 13.8-13.8 7.6 0 13.8 6.2 13.8 13.8 0 7.6-6.2 13.2-13.8 13.2z"></path>
                            <path d="M25.4 20.8c-.4-.2-2.5-1.2-2.9-1.4-.4-.2-.7-.2-1 .2-.3.5-1.2 1.5-1.4 1.8-.3.3-.5.4-1 .1-1.9-.9-3.2-1.6-4.9-4.6-.2-.4 0-.6.2-.8.2-.2.4-.5.6-.7.2-.3.3-.4.4-.7.1-.3 0-.5-.1-.7-.2-.2-1-2.4-1.3-3.3-.4-.9-.7-.8-1-.8h-.8c-.3 0-.8.1-1.2.5-.4.5-1.6 1.6-1.6 3.8s1.6 4.4 1.8 4.7c.2.3 3.2 4.9 7.7 6.9 2.7 1.2 3.8 1 5.2.9 1.5-.1 3.4-1.4 3.9-2.8.5-1.4.5-2.6.3-2.9-.3-.2-.6-.3-1.1-.5z" fill="white"></path>
                        </svg>
                    </div>
                    <h1 className="text-3xl font-bold text-white tracking-tight mb-2 ">{t('login.welcome')}</h1>
                    <p className="text-[#8696a0] font-medium">{t('login.subtitle')}</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {error && (
                        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-500 text-sm flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
                            <AlertCircle size={20} className="flex-shrink-0" />
                            <span className="font-medium">{error}</span>
                        </div>
                    )}

                    <div className="space-y-5">
                        <div className="group">
                            <label className="block text-[#8696a0] text-xs font-bold uppercase tracking-wider mb-2 ml-1 transition-colors group-focus-within:text-[#00a884]">
                                {t('login.email')}
                            </label>
                            <div className="relative transform transition-all duration-200 focus-within:-translate-y-0.5">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Mail className="text-[#8696a0] group-focus-within:text-[#00a884] transition-colors" size={20} />
                                </div>
                                <input
                                    type="text"
                                    className="w-full bg-[#111b21]/50 border border-[#2a3942] rounded-xl py-4 pl-12 pr-4 text-[#e9edef] placeholder-[#8696a0]/50 outline-none focus:border-[#00a884] focus:bg-[#111b21] transition-all duration-300 shadow-inner"
                                    placeholder={t('auth.emailPlaceholder')}
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="group">
                            <label className="block text-[#8696a0] text-xs font-bold uppercase tracking-wider mb-2 ml-1 transition-colors group-focus-within:text-[#00a884]">
                                {t('login.password')}
                            </label>
                            <div className="relative transform transition-all duration-200 focus-within:-translate-y-0.5">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Lock className="text-[#8696a0] group-focus-within:text-[#00a884] transition-colors" size={20} />
                                </div>
                                <input
                                    type="password"
                                    className="w-full bg-[#111b21]/50 border border-[#2a3942] rounded-xl py-4 pl-12 pr-4 text-[#e9edef] placeholder-[#8696a0]/50 outline-none focus:border-[#00a884] focus:bg-[#111b21] transition-all duration-300 shadow-inner"
                                    placeholder={t('auth.passwordPlaceholder')}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    <div className="pt-2">
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-[#00a884] hover:bg-[#008f70] active:scale-[0.98] text-[#111b21] font-bold py-4 px-6 rounded-xl transition-all duration-300 shadow-lg shadow-[#00a884]/20 flex items-center justify-center gap-3 disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none group"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="animate-spin" size={20} />
                                    <span>{t('common.loading')}</span>
                                </>
                            ) : (
                                <>
                                    <span>{t('login.loginButton')}</span>
                                    <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </button>
                    </div>

                    <div className="text-center pt-4 border-t border-white/5">
                        <p className="text-[#8696a0] text-sm mb-3">{t('auth.noAccount')}</p>
                        <button
                            type="button"
                            onClick={() => setShowRegister(true)}
                            className="text-[#00a884] font-semibold hover:text-[#00c298] transition-colors text-sm uppercase tracking-wide py-2 px-4 hover:bg-[#00a884]/10 rounded-lg"
                        >
                            {t('login.register')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
