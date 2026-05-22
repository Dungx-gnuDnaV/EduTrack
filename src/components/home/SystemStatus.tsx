import { motion } from 'motion/react';
import { cn } from '../../lib/utils';
import { Target, Zap, Cpu, ShieldCheck, Info } from 'lucide-react';

export function SystemStatus() {
  const metrics = [
    { label: 'Độ trễ xử lý', value: '0.24s', icon: Zap, percentage: 24, color: 'indigo' },
    { label: 'Tải hệ thống', value: '12%', icon: Cpu, percentage: 12, color: 'violet' },
    { label: 'Bảo mật luồng', value: 'AES-256', icon: ShieldCheck, percentage: 98, color: 'emerald' }
  ];

  return (
    <div className="lg:col-span-4 p-10 rounded-[3.5rem] bg-slate-50 border border-slate-200/50 relative overflow-hidden flex flex-col justify-between shadow-2xl shadow-slate-200/20 group">
      {/* Background Accents */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 blur-[80px] rounded-full -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500/5 blur-[60px] rounded-full translate-y-1/2 -translate-x-1/2" />

      <div className="relative z-10 space-y-10">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter">Trạng thái AI</h3>
            <div className="flex items-center gap-2">
              <motion.div 
                animate={{ scale: [1, 1.4, 1], opacity: [1, 0.6, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="w-2 h-2 bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.8)]" 
              />
              <span className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em]">Core Engine Active</span>
            </div>
          </div>
          <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-lg border border-slate-100 group-hover:border-indigo-200 transition-all">
             <Target className="w-6 h-6 text-indigo-600 animate-pulse" />
          </div>
        </div>
        
        <div className="space-y-6">
          {metrics.map((item, i) => (
            <div key={i} className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={cn("p-1.5 rounded-lg", 
                    item.color === 'indigo' ? "bg-indigo-50 text-indigo-600" :
                    item.color === 'violet' ? "bg-violet-50 text-violet-600" : "bg-emerald-50 text-emerald-600"
                  )}>
                    <item.icon className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">{item.label}</span>
                </div>
                <span className="text-xs font-black text-slate-900 font-mono tracking-tighter">{item.value}</span>
              </div>
              {/* Minimal Progress Bar */}
              <div className="h-1.5 w-full bg-slate-200/50 rounded-full overflow-hidden">
                 <motion.div 
                   initial={{ width: 0 }}
                   animate={{ width: `${item.percentage}%` }}
                   transition={{ duration: 1.5, delay: 0.5 + i * 0.1 }}
                   className={cn("h-full rounded-full shadow-[0_0_8px_rgba(0,0,0,0.1)]",
                     item.color === 'indigo' ? "bg-indigo-500" :
                     item.color === 'violet' ? "bg-violet-500" : "bg-emerald-500"
                   )}
                 />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="relative z-10 mt-12 bg-white/40 backdrop-blur-md p-6 rounded-[2rem] border border-white/50 shadow-inner group-hover:bg-white/60 transition-all duration-500">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center shrink-0 border border-indigo-100">
            <Info className="w-5 h-5 text-indigo-600" />
          </div>
          <p className="text-[10px] font-medium text-slate-600 leading-relaxed uppercase tracking-tight">
            <span className="font-black text-indigo-600">Note:</span> Hệ thống nhận diện khuôn mặt tự động đồng bộ dữ liệu đám mây sau mỗi lượt quét hoàn tất.
          </p>
        </div>
      </div>
    </div>
  );
}
