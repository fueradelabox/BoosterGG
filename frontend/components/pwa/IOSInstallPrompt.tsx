import React, { useState, useEffect } from 'react';

export const IOSInstallPrompt = () => {
    const [showPrompt, setShowPrompt] = useState(false);

    useEffect(() => {
        // Detect iOS
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
        // Detect if already installed (standalone mode)
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone;

        // Show only on iOS browsers (not installed PWA)
        if (isIOS && !isStandalone) {
            // Check if user dismissed it previously in this session
            const dismissed = sessionStorage.getItem('ios-install-prompt-dismissed');
            if (!dismissed) {
                setShowPrompt(true);
            }
        }
    }, []);

    const handleDismiss = () => {
        setShowPrompt(false);
        sessionStorage.setItem('ios-install-prompt-dismissed', 'true');
    };

    if (!showPrompt) return null;

    return (
        <div className="fixed bottom-0 left-0 right-0 z-50 p-4 pb-8 bg-[#121416]/95 backdrop-blur-md border-t border-gray-800 shadow-2xl animate-slide-up">
            <div className="max-w-md mx-auto flex items-start justify-between gap-4">
                <div className="flex-1">
                    <h3 className="text-white font-semibold mb-1">Instalar Booster App</h3>
                    <p className="text-gray-400 text-sm mb-3">
                        Instala esta aplicación en tu iPhone para una mejor experiencia.
                    </p>
                    <div className="flex items-center gap-3 text-sm text-gray-300">
                        <span>1. Toca</span>
                        {/* ShareIcon Inline SVG */}
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-blue-400">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                            {/* Actual Share Icon for iOS usually looks like a square with arrow up, let's use a generic share or the standard one */}
                            <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" />
                        </svg>
                        {/* Better iOS Share Icon */}
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-blue-400">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                        </svg>
                        <span>en la barra inferior</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-gray-300 mt-2">
                        <span>2. Desliza y selecciona</span>
                        <span className="font-medium text-white bg-gray-700 px-2 py-1 rounded">Agregar a Inicio</span>
                    </div>
                </div>
                <button
                    onClick={handleDismiss}
                    className="p-1 hover:bg-white/10 rounded-full transition-colors"
                >
                    {/* XMarkIcon Inline SVG */}
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-gray-400">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>
        </div>
    );
};
