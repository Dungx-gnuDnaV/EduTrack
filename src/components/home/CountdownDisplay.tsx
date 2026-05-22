import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

interface TimeLeft {
  days: number;
  hours: number;
  mins: number;
  secs: number;
}

interface CountdownDisplayProps {
  config: any;
  timeLeft: TimeLeft;
  isFinished: boolean;
}

export function CountdownDisplay({ config, timeLeft, isFinished }: CountdownDisplayProps) {
  if (!config.isVisible) return null;

  return (
    <div className={cn(
      "absolute bottom-10 z-30 hidden lg:block",
      config.position === 'left' ? "left-10" : 
      config.position === 'center' ? "left-1/2 -translate-x-1/2" : "right-10"
    )}>
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        style={{ 
          backgroundColor: `rgba(15, 23, 42, ${config.bgOpacity})`,
          borderColor: 'rgba(255,255,255,0.1)',
          backdropBlur: '12px'
        }}
        className={cn(
          "flex flex-col items-center rounded-[2.5rem] border shadow-2xl overflow-hidden relative backdrop-blur-xl",
          config.size === 'sm' ? "p-5 gap-4" : 
          config.size === 'lg' ? "p-10 gap-8" : "p-8 gap-6"
        )}
      >
        {config.backgroundImage && (
          <div className="absolute inset-0 z-0">
            <img 
              src={config.backgroundImage} 
              className="w-full h-full object-cover" 
              style={{ opacity: config.backgroundImageOpacity ?? 0.2 }}
              alt="" 
            />
            <div className="absolute inset-0 bg-black/40" />
          </div>
        )}

        <div className="text-center space-y-1 relative z-10 w-full">
          <span 
             style={{ backgroundColor: config.themeColor }}
             className="inline-block text-[10px] font-black uppercase tracking-[0.2em] text-white px-3 py-1 rounded-lg mb-2"
          >
            {config.subtitle}
          </span>
          <span className={cn(
            "block font-black uppercase tracking-tighter text-white",
            config.size === 'sm' ? "text-sm" : 
            config.size === 'lg' ? "text-4xl" : "text-2xl"
          )}>
            {config.title}
          </span>
        </div>

        <div className="flex gap-4 relative z-10">
          {isFinished ? (
            <div className="flex flex-col items-center justify-center p-6 bg-white/10 rounded-3xl border border-white/20 backdrop-blur-md">
               <span className="text-xl font-black text-white uppercase tracking-wider text-center">
                 {config.finishMessage || 'ĐÃ ĐẾN THỜI ĐIỂM!'}
               </span>
            </div>
          ) : (
            [
              { val: timeLeft.days, label: config.labels?.days || 'NGÀY' },
              { val: timeLeft.hours, label: config.labels?.hours || 'GIỜ' },
              { val: timeLeft.mins, label: config.labels?.mins || 'PHÚT' },
              { val: timeLeft.secs, label: config.labels?.secs || 'GIÂY' }
            ].map((t, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                 <span className="text-[9px] font-black text-white/50 uppercase tracking-widest">{t.label}</span>
                 <div 
                  style={{ 
                    backgroundColor: config.accentColor || '#4f46e5',
                    borderColor: 'rgba(255,255,255,0.2)',
                    boxShadow: `0 0 ${40 * (config.glowIntensity || 0.5)}px ${(config.accentColor || '#4f46e5')}44`
                  }}
                  className={cn(
                    "border-2 rounded-2xl flex items-center justify-center transition-all duration-700",
                    config.size === 'sm' ? "w-12 h-12" : 
                    config.size === 'lg' ? "w-28 h-28" : "w-18 h-18"
                  )}
                >
                  <span className={cn(
                    "font-black text-white lining-nums",
                    config.size === 'sm' ? "text-xl" : 
                    config.size === 'lg' ? "text-6xl" : "text-4xl"
                  )}>
                    {t.val.toString().padStart(2, '0')}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
        
        {config.showStatus && (
          <div className="flex items-center gap-2 px-6 py-2 bg-white/5 border border-white/10 rounded-full relative z-10">
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_10px_#10b981]" />
            <span className="text-[9px] font-black text-white/80 uppercase tracking-widest">{config.statusText}</span>
          </div>
        )}
      </motion.div>
    </div>
  );
}
