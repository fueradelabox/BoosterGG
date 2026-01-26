import React, { useEffect, useState } from 'react';
import { useToast } from '../contexts/ToastContext';
import { ToastMessage, ToastType } from '../types';
import { CheckCircleIcon, WarningCircleIcon, InformationCircleIcon, ClosePhosphorIcon } from './icons';

const Toast: React.FC<{ toast: ToastMessage }> = ({ toast }) => {
    const { removeToast } = useToast();
    const [isExiting, setIsExiting] = useState(false);

    useEffect(() => {
        const exitTimer = setTimeout(() => {
            setIsExiting(true);
            const removeTimer = setTimeout(() => removeToast(toast.id), 300);
            return () => clearTimeout(removeTimer);
        }, 4700);

        return () => clearTimeout(exitTimer);
    }, [toast.id, removeToast]);

    const iconMap: { [key in ToastType]: React.ReactNode } = {
        success: <CheckCircleIcon className="h-6 w-6 text-green-300" />,
        error: <WarningCircleIcon className="h-6 w-6 text-red-300" />,
        info: <InformationCircleIcon className="h-6 w-6 text-blue-300" />,
    };

    const baseClasses = 'flex items-center w-full max-w-sm p-4 text-white bg-[#2c3035] border border-[#40474f] rounded-lg shadow-lg transition-all duration-300';
    const animationClasses = isExiting ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0';

    return (
        <div className={`${baseClasses} ${animationClasses}`}>
            <div className="flex-shrink-0">{iconMap[toast.type]}</div>
            <div className="ml-3 text-sm font-normal">{toast.message}</div>
            <button
                onClick={() => {
                    setIsExiting(true);
                    setTimeout(() => removeToast(toast.id), 300);
                }}
                className="ml-auto -mx-1.5 -my-1.5 bg-transparent text-gray-400 hover:text-white rounded-lg p-1.5 inline-flex h-8 w-8"
                aria-label="Cerrar"
            >
                <ClosePhosphorIcon className="w-5 h-5" />
            </button>
        </div>
    );
};

const ToastContainer: React.FC = () => {
    const { toasts } = useToast();

    return (
        <div className="fixed top-5 right-5 z-[100] space-y-2">
            {toasts.map(toast => (
                <Toast key={toast.id} toast={toast} />
            ))}
        </div>
    );
};

export default ToastContainer;