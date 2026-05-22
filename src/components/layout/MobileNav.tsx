import { Home, Scan, Users, Sparkles, Settings as SettingsIcon, Activity, Trophy } from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion } from 'motion/react';

interface MobileNavProps {
  activePage: string;
  onNavigate: (page: any) => void;
}

export function MobileNav({ activePage, onNavigate }: MobileNavProps) {
  const menuItems = [
    { id: 'home', label: 'Home', icon: Home, color: 'text-indigo-600', activeBg: 'bg-indigo-600', glow: 'bg-indigo-500' },
    { id: 'scanner', label: 'Điểm danh', icon: Scan, color: 'text-emerald-600', activeBg: 'bg-emerald-600', glow: 'bg-emerald-500' },
    { id: 'conduct', label: 'Thi đua', icon: Trophy, color: 'text-amber-600', activeBg: 'bg-amber-600', glow: 'bg-amber-500' },
    { id: 'statistics', label: 'Báo cáo', icon: Activity, color: 'text-cyan-600', activeBg: 'bg-cyan-600', glow: 'bg-cyan-500' },
    { id: 'settings', label: 'Cài đặt', icon: SettingsIcon, color: 'text-slate-600', activeBg: 'bg-slate-800', glow: 'bg-slate-500' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-slate-100 px-4 py-2 flex items-center justify-around z-50 md:hidden pb-safe">
      {menuItems.map((item) => (
        <button
          key={item.id}
          onClick={() => onNavigate(item.id)}
          className="flex flex-col items-center justify-center p-2 relative group"
        >
          <div className={cn(
            "p-2 rounded-2xl transition-all duration-300 relative z-10",
            activePage === item.id 
              ? cn("text-white shadow-lg scale-110", item.activeBg) 
              : cn("text-slate-400 hover:scale-105", `group-hover:${item.color}`)
          )}>
            <item.icon className="w-5 h-5" />
          </div>
          
          <span className={cn(
            "text-[8px] font-black uppercase tracking-tighter mt-1 transition-all",
            activePage === item.id ? "text-slate-900 opacity-100" : "text-slate-400 opacity-60"
          )}>
            {item.label}
          </span>

          {activePage === item.id && (
            <motion.div
              layoutId="mobile-nav-glow"
              className={cn("absolute -top-1 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full blur-[2px]", item.glow)}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            />
          )}
        </button>
      ))}
    </nav>
  );
}
