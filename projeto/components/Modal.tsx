import React from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  onConfirm?: () => void;
  confirmText?: string;
}

export const Modal: React.FC<ModalProps> = ({
  title,
  isOpen,
  onClose,
  children,
  onConfirm,
  confirmText
}) => {
  const { t } = useTranslation();
  const finalConfirmText = confirmText || t('common.save');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-lg w-full max-w-md shadow-xl transform transition-all scale-100">
        <div className="flex justify-between items-center p-4 lg:px-6 py-4 bg-[#008069] text-white rounded-t-lg">
          <h2 className="text-base font-medium">{title}</h2>
          <button onClick={onClose} className="text-white/80 hover:text-white transition">
            <X size={20} />
          </button>
        </div>

        <div className="p-4 lg:p-6 text-[#3b4a54]">
          {children}
        </div>

        {onConfirm && (
          <div className="flex justify-end p-4 lg:px-6 pb-5 pt-0 gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-[#008069] hover:bg-[#f0f2f5] hover:shadow-sm border border-transparent hover:border-[#e9edef] rounded text-sm font-medium transition"
            >
              {t('common.cancel')}
            </button>
            <button
              onClick={onConfirm}
              className="px-4 py-2 bg-[#008069] text-white rounded shadow-sm text-sm font-medium hover:bg-[#007a63] transition"
            >
              {finalConfirmText}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
