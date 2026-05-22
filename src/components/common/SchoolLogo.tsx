import React, { useState, useEffect } from 'react';
import { cn } from '../../lib/utils';
import { SchoolInfoModal } from './SchoolInfoModal';
import { motion } from 'motion/react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';

import { GraduationCap } from 'lucide-react';

interface SchoolLogoProps {
  className?: string;
}

export function SchoolLogo({ className }: SchoolLogoProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [config, setConfig] = useState<{
    url: string | null;
    scale: number;
    x: number;
    y: number;
  }>({ url: null, scale: 1, x: 0, y: 0 });

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'school_config'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setConfig({
          url: data.logoUrl || null,
          scale: data.logoScale ?? 1,
          x: data.logoOffsetX ?? 0,
          y: data.logoOffsetY ?? 0
        });
      }
    }, (error) => {
      // Silently ignore permission-denied errors on startup for public-ish docs
      if (error.code !== 'permission-denied') {
        process.env.NODE_ENV !== 'production' && console.warn("Optional: School config not loaded", error);
      }
    });

    return () => unsub();
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsModalOpen(true);
  };

  return (
    <>
      <motion.div 
        onClick={handleClick}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className={cn("relative flex items-center justify-center cursor-pointer group", className)}
      >
        <div className="absolute inset-0 bg-indigo-600/0 group-hover:bg-indigo-600/5 transition-colors z-10 rounded-inherit" />
        
        <div 
          className="w-full h-full flex items-center justify-center translate-gpu"
          style={{ 
            transform: `scale(${config.scale}) translate(${config.x}px, ${config.y}px)`,
          }}
        >
          {config.url ? (
            <img 
              src={config.url} 
              alt="Logo" 
              className="max-h-full object-contain" 
              style={{ 
                height: '100%',
                width: 'auto',
              }}
              draggable={false}
            />
          ) : (
            <GraduationCap className="w-[80%] h-[80%] text-indigo-600 drop-shadow-sm" strokeWidth={1.5} />
          )}
        </div>
      </motion.div>

      <SchoolInfoModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
      />
    </>
  );
}
