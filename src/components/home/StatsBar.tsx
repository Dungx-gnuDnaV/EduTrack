import { motion } from 'motion/react';
import { cn } from '../../lib/utils';
import { Users, UserCheck, UserX, Activity } from 'lucide-react';

interface StatsBarProps {
  stats: {
    totalStudents: number;
    presentToday: number;
    absentToday: number;
    attendanceRate: number;
  };
}

export function StatsBar({ stats }: StatsBarProps) {
  const items = [
    { label: 'Tổng sĩ số', value: stats.totalStudents, icon: Users, color: 'text-indigo-600', bg: 'bg-indigo-500/20' },
    { label: 'Đã hiện diện', value: stats.presentToday, icon: UserCheck, color: 'text-emerald-600', bg: 'bg-emerald-500/20' },
    { label: 'Vắng mặt', value: stats.absentToday, icon: UserX, color: 'text-rose-600', bg: 'bg-rose-500/20' },
    { label: 'Tỷ lệ chuyên cần', value: `${stats.attendanceRate}%`, icon: Activity, color: 'text-amber-600', bg: 'bg-amber-500/20' }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      {items.map((item, i) => (
        <motion.div 
          key={i}
          initial={{ opacity: 0, y: 10 }}
          animate={{ 
            opacity: 1, 
            y: [0, -4, 0],
          }}
          transition={{ 
            delay: i * 0.05,
            y: {
              duration: 4,
              repeat: Infinity,
              ease: "easeInOut",
              delay: i * 0.5
            }
          }}
          className="bg-white/40 backdrop-blur-2xl p-5 rounded-[2rem] border border-white/50 shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] flex items-center gap-5 group hover:bg-white/80 transition-all duration-300"
        >
          <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all group-hover:scale-110 group-hover:rotate-6 shadow-lg", item.bg, item.color)}>
            <item.icon className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{item.label}</p>
            <p className="text-lg font-black text-slate-900 leading-none mt-0.5">{item.value}</p>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
