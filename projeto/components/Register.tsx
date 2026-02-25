import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { User, Lock, Mail, Loader2, AlertCircle, CheckCircle } from 'lucide-react';

interface RegisterProps {
    onRegisterSuccess: () => void;
    onSwitchToLogin: () => void;
}

export const Register: React.FC<RegisterProps> = ({ onRegisterSuccess, onSwitchToLogin }) => {
    const { t } = useTranslation();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        if (password !== confirmPassword) {
            setError(t('auth.error.passwordMismatch'));
            setLoading(false);
            return;
        }

        if (password.length < 6) {
            setError(t('auth.error.passwordLength'));
            setLoading(false);
            return;
        }

        try {
            const API_URL = import.meta.env.VITE_API_URL || 'https://nortesulinformatica.com';
            const response = await fetch(`${API_URL}/api/auth/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ name, email, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || t('auth.error.genericRegister'));
            }

            setSuccess(true);
            setTimeout(() => {
                onRegisterSuccess();
            }, 2000);

        } catch (err: any) {
            console.error("Registration failed", err);
            setError(err.message || t('auth.error.genericRegister'));
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <div className="min-h-screen bg-[#111b21] flex items-center justify-center p-4">
                <div className="bg-[#202c33] w-full max-w-md rounded-xl shadow-2xl overflow-hidden border border-white/5 p-8 text-center">
                    <div className="w-16 h-16 bg-[#00a884] rounded-full flex items-center justify-center mx-auto mb-4">
                        <CheckCircle className="text-white" size={32} />
                    </div>
                    <h2 className="text-white text-xl font-semibold mb-2">{t('auth.successTitle')}</h2>
                    <p className="text-[#8696a0] text-sm">{t('auth.redirecting')}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#111b21] flex items-center justify-center p-4">
            <div className="bg-[#202c33] w-full max-w-md rounded-xl shadow-2xl overflow-hidden border border-white/5">
                {/* Header */}
                <div className="bg-[#00a884] p-8 text-center">
                    <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                        <svg viewBox="0 0 33 33" width="35" height="35" fill="#00a884">
                            <path d="M16.6 0C7.4 0 0 7.5 0 16.7c0 2.9.8 5.7 2.2 8.2L.6 32.8l8.1-2.1c2.4 1.3 5.1 2 7.9 2 9.1 0 16.6-7.5 16.6-16.7S25.7 0 16.6 0zm0 29.8c-2.5 0-5-.7-7.2-1.9l-.5-.3-5.3 1.4 1.4-5.2-.3-.5C3.5 21.1 2.8 18.9 2.8 16.6c0-7.6 6.2-13.8 13.8-13.8 7.6 0 13.8 6.2 13.8 13.8 0 7.6-6.2 13.2-13.8 13.2z"></path>
                            <path d="M25.4 20.8c-.4-.2-2.5-1.2-2.9-1.4-.4-.2-.7-.2-1 .2-.3.5-1.2 1.5-1.4 1.8-.3.3-.5.4-1 .1-1.9-.9-3.2-1.6-4.9-4.6-.2-.4 0-.6.2-.8.2-.2.4-.5.6-.7.2-.3.3-.4.4-.7.1-.3 0-.5-.1-.7-.2-.2-1-2.4-1.3-3.3-.4-.9-.7-.8-1-.8h-.8c-.3 0-.8.1-1.2.5-.4.5-1.6 1.6-1.6 3.8s1.6 4.4 1.8 4.7c.2.3 3.2 4.9 7.7 6.9 2.7 1.2 3.8 1 5.2.9 1.5-.1 3.4-1.4 3.9-2.8.5-1.4.5-2.6.3-2.9-.3-.2-.6-.3-1.1-.5z" fill="#fff"></path>
                        </svg>
                    </div>
                    <h1 className="text-white text-2xl font-semibold">{t('auth.createAccountTitle')}</h1>
                    <p className="text-white/80 text-sm mt-2">{t('auth.fillData')}</p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-8 space-y-5">
                    {error && (
                        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-500 text-sm flex items-center gap-2">
                            <AlertCircle size={18} />
                            {error}
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="text-[#8696a0] text-sm font-medium ml-1">{t('auth.name')}</label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <User className="text-[#8696a0]" size={20} />
                            </div>
                            <input
                                type="text"
                                className="w-full bg-[#111b21] border border-[#2a3942] rounded-lg py-3 pl-10 pr-4 text-[#e9edef] placeholder-[#8696a0] focus:outline-none focus:border-[#00a884] focus:ring-1 focus:ring-[#00a884] transition-colors"
                                placeholder={t('auth.namePlaceholder')}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[#8696a0] text-sm font-medium ml-1">{t('auth.email')}</label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Mail className="text-[#8696a0]" size={20} />
                            </div>
                            <input
                                type="email"
                                className="w-full bg-[#111b21] border border-[#2a3942] rounded-lg py-3 pl-10 pr-4 text-[#e9edef] placeholder-[#8696a0] focus:outline-none focus:border-[#00a884] focus:ring-1 focus:ring-[#00a884] transition-colors"
                                placeholder={t('auth.emailPlaceholder')}
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[#8696a0] text-sm font-medium ml-1">{t('auth.password')}</label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Lock className="text-[#8696a0]" size={20} />
                            </div>
                            <input
                                type="password"
                                className="w-full bg-[#111b21] border border-[#2a3942] rounded-lg py-3 pl-10 pr-4 text-[#e9edef] placeholder-[#8696a0] focus:outline-none focus:border-[#00a884] focus:ring-1 focus:ring-[#00a884] transition-colors"
                                placeholder={t('auth.minPassword')}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[#8696a0] text-sm font-medium ml-1">{t('auth.confirmPassword')}</label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Lock className="text-[#8696a0]" size={20} />
                            </div>
                            <input
                                type="password"
                                className="w-full bg-[#111b21] border border-[#2a3942] rounded-lg py-3 pl-10 pr-4 text-[#e9edef] placeholder-[#8696a0] focus:outline-none focus:border-[#00a884] focus:ring-1 focus:ring-[#00a884] transition-colors"
                                placeholder={t('auth.confirmPasswordPlaceholder')}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-[#00a884] hover:bg-[#008f70] text-[#111b21] font-bold py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="animate-spin" size={20} />
                                {t('auth.registering')}
                            </>
                        ) : (
                            t('auth.registerButton')
                        )}
                    </button>

                    <div className="text-center mt-4">
                        <button
                            type="button"
                            onClick={onSwitchToLogin}
                            className="text-[#00a884] text-sm hover:underline"
                        >
                            {t('auth.hasAccount')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
