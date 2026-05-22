import { Home, LayoutDashboard, Scan, Users, GraduationCap, Activity, LogOut, Settings as SettingsIcon, Sparkles, Trophy, AlertTriangle, Clock } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { User } from 'firebase/auth';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { SchoolLogo } from '../common/SchoolLogo';
import { useState } from 'react';
import { AppAccount } from '../../types';

interface SidebarProps {
  user: User | null;
  userProfile: AppAccount | null;
  activePage: string;
  onNavigate: (page: any) => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({ user, userProfile, activePage, onNavigate, isMobileOpen, onCloseMobile }: SidebarProps) {
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  
  const allMenuItems = [
    { id: 'home', label: 'Trang chủ', icon: Home, color: 'text-indigo-600', bg: 'bg-indigo-600', light: 'bg-indigo-50', shadow: 'shadow-indigo-500/20' },
    { id: 'scanner', label: 'Điểm danh', icon: Scan, color: 'text-emerald-600', bg: 'bg-emerald-500', light: 'bg-emerald-50', shadow: 'shadow-emerald-500/20' },
    { id: 'statistics', label: 'Thống kê', icon: Activity, color: 'text-cyan-600', bg: 'bg-cyan-500', light: 'bg-cyan-50', shadow: 'shadow-cyan-500/20' },
    { id: 'conduct', label: 'Nội quy & Thi đua', icon: Trophy, color: 'text-amber-600', bg: 'bg-amber-500', light: 'bg-amber-50', shadow: 'shadow-amber-500/20' },
    { id: 'students', label: 'Quản lý Lớp học', icon: Users, color: 'text-violet-600', bg: 'bg-violet-500', light: 'bg-violet-50', shadow: 'shadow-violet-500/20' },
    { id: 'settings', label: 'Cài đặt', icon: SettingsIcon, color: 'text-slate-600', bg: 'bg-slate-500', light: 'bg-slate-50', shadow: 'shadow-slate-500/20' },
  ];

  const menuItems = allMenuItems.filter(item => {
    if (userProfile?.role === 'board') return true;
    const perms = userProfile?.permissions;
    if (!perms) return false;

    switch (item.id) {
      case 'home': return perms.canAccessHome;
      case 'scanner': return perms.canAccessAttendance;
      case 'statistics': return perms.canAccessStats !== 'none';
      case 'conduct': return perms.conduct.viewRanking || perms.conduct.reportViolation || perms.conduct.applyLeave || perms.conduct.approveLeave || perms.conduct.searchRules || perms.conduct.editRules;
      case 'students': return perms.canAccessClasses !== 'none';
      case 'settings': {
        const s = perms.settings;
        return s.schedule || s.banner || s.countdown || s.navbar || s.accounts || perms.canAccessFooter;
      }
      default: return true;
    }
  });

  const getRoleLabel = (role?: string) => {
    switch (role) {
      case 'board': return 'Ban Giám Hiệu';
      case 'teacher': return 'Giáo viên';
      case 'student': return 'Học sinh';
      default: return 'Khách';
    }
  };

  return (
    <>
      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] md:hidden"
          />
        )}
      </AnimatePresence>

      <aside className={cn(
        "fixed md:relative inset-y-0 left-0 w-[var(--sidebar-width)] bg-white border-r border-slate-100 flex flex-col h-screen overflow-hidden z-20 md:z-30 transition-all duration-500 md:duration-700",
        "shadow-[40px_0_100px_rgba(0,0,0,0.02)]",
        isMobileOpen ? "translate-x-0 z-[1000]" : "-translate-x-full md:translate-x-0"
      )}>
        {/* Dynamic Background Glow based on active page */}
        {menuItems.map(item => (
          activePage === item.id && (
            <motion.div 
              key={`bg-${item.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.15 }}
              className={cn("absolute inset-x-0 bottom-0 top-[60%] blur-[120px] rounded-full z-[-1]", item.bg)}
            />
          )
        ))}
        
        <div className="px-6 py-10 flex items-center gap-4 z-10 relative">
          <div className="h-12 flex items-center justify-center group transition-all hover:rotate-2 cursor-pointer relative shrink-0">
            <SchoolLogo className="h-full" />
          </div>
          <div className="md:block">
            <h1 className="text-xl font-black tracking-tighter bg-slate-900 bg-clip-text text-transparent leading-[0.8]">Yên Thành <span className="text-indigo-600">3</span></h1>
            <p className="text-[9px] text-slate-400 uppercase tracking-[0.4em] font-black mt-2 flex items-center gap-2">
               <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse" />
               QUẢN TRỊ NỀ NẾP
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-2 overflow-y-auto custom-scrollbar">
          {menuItems.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.08, duration: 0.8, ease: "circOut" }}
            >
              <motion.button
                whileHover={{ scale: 1.05, x: 5 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => onNavigate(item.id)}
                className={cn(
                  "w-full flex items-center gap-4 px-4 py-4 rounded-[2.5rem] transition-all group relative overflow-hidden",
                  activePage === item.id 
                    ? cn("text-white shadow-2xl scale-[1.03]", item.bg, item.shadow) 
                    : "text-slate-400 hover:text-slate-900 hover:bg-white hover:shadow-xl hover:shadow-slate-100/50"
                )}
              >
                <div className="relative z-10 flex items-center gap-4 w-full">
                  <div className={cn(
                    "p-2.5 rounded-2xl transition-all duration-500",
                    activePage === item.id 
                      ? "bg-white/20 text-white rotate-3 shadow-[0_10px_20px_rgba(255,255,255,0.1)]" 
                      : cn("bg-slate-50 text-slate-400 group-hover:-rotate-3 transition-colors", `group-hover:${item.light}`, `group-hover:${item.color}`)
                  )}>
                    <item.icon className="w-4 h-4" />
                  </div>
                  
                  <span className="flex-1 text-left">
                    <span className={cn(
                      "text-[10px] font-black tracking-[0.2em] uppercase block transition-all",
                      activePage === item.id ? "text-white" : "text-slate-500 group-hover:text-slate-900"
                    )}>
                      {item.label}
                    </span>
                  </span>

                  {activePage === item.id && (
                    <motion.div 
                      layoutId="nav-dot"
                      className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_15px_rgba(255,255,255,1)]"
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    />
                  )}
                </div>
                
                {/* Subtle glass effect for inactive items on hover */}
                {activePage !== item.id && (
                   <div className={cn("absolute inset-0 translate-x-[-100%] group-hover:translate-x-[0%] transition-transform duration-700 ease-out z-0 opacity-10", item.bg)} />
                )}
              </motion.button>
            </motion.div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-100 bg-white/50 backdrop-blur-md mt-auto">
          <div className="flex items-center gap-3 p-2 rounded-2xl bg-slate-50/50 border border-slate-100">
            <div className="relative shrink-0">
              <img 
                src={user?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.email}`} 
                alt="Avatar" 
                className="w-10 h-10 rounded-xl border-2 border-white shadow-sm"
              />
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white bg-emerald-500 shadow-sm" />
            </div>
            
            <div className="flex-1 min-w-0 pr-1">
              <p className="text-[10px] font-black text-slate-900 leading-none truncate uppercase tracking-tighter">
                {userProfile?.displayName || user?.displayName || 'Admin User'}
              </p>
              <p className="text-[8px] font-black text-[#800000] opacity-80 uppercase tracking-widest mt-1">
                {getRoleLabel(userProfile?.role)}
              </p>
            </div>

            <button
              onClick={() => setShowLogoutConfirm(true)}
              className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all active:scale-90 group"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </aside>

      {/* Logout Confirmation Modal */}
      <AnimatePresence>
        {showLogoutConfirm && (
          <div className="fixed inset-0 z-[2000] md:left-[var(--sidebar-width)] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLogoutConfirm(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-sm bg-white rounded-[2.5rem] p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.4)] overflow-hidden"
            >
              {/* Decorative Background */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-rose-50 rounded-full blur-3xl -mr-16 -mt-16 opacity-50" />
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-indigo-50 rounded-full blur-3xl -ml-16 -mb-16 opacity-50" />

              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="w-16 h-16 bg-rose-50 rounded-[1.5rem] flex items-center justify-center mb-6 shadow-sm border border-rose-100">
                  <div className="w-10 h-10 bg-rose-100 rounded-xl flex items-center justify-center">
                    <LogOut className="w-5 h-5 text-rose-600" />
                  </div>
                </div>

                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-2">Đăng xuất?</h3>
                <p className="text-xs text-slate-500 font-bold leading-relaxed mb-8">
                  Bạn có chắc chắn muốn kết thúc phiên làm việc hiện tại không?
                </p>

                <div className="flex flex-col w-full gap-3">
                  <button
                    onClick={() => {
                      auth.signOut().catch(err => console.error("Sign out failed:", err));
                      setShowLogoutConfirm(false);
                    }}
                    className="w-full py-4 bg-rose-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-rose-200/50 hover:bg-rose-700 transition-all active:scale-95"
                  >
                    Xác nhận đăng xuất
                  </button>
                  <button
                    onClick={() => setShowLogoutConfirm(false)}
                    className="w-full py-4 bg-slate-50 text-slate-400 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-slate-100 hover:text-slate-600 transition-all"
                  >
                    Hủy bỏ
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
