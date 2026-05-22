import { User } from 'firebase/auth';
import { Bell, Clock, Calendar, AlertCircle, CheckCircle2, MoreVertical, X, Menu, ExternalLink, ArrowLeft, ChevronDown, GraduationCap } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { collection, query, orderBy, limit, onSnapshot, doc, updateDoc, Timestamp, getDocs, where, writeBatch, deleteDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { Alert, Student, NavbarButtonConfig, Class } from '../../types';
import { motion, AnimatePresence } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { cn } from '../../lib/utils';
import { SchoolLogo } from '../common/SchoolLogo';

interface NavbarProps {
  user: User;
  activePage: string;
  onNavigate?: (page: any) => void;
  onToggleMobileMenu?: () => void;
  isMobileMenuOpen?: boolean;
  classes?: Class[];
  selectedClassId?: string | 'all';
  onSelectClass?: (id: string | 'all') => void;
}

export function Navbar({ 
  user, 
  activePage, 
  onNavigate, 
  onToggleMobileMenu, 
  isMobileMenuOpen,
  classes = [],
  selectedClassId = 'all',
  onSelectClass
}: NavbarProps) {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [students, setStudents] = useState<Record<string, string>>({});
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'unread' | 'all'>('unread');
  const [navButton, setNavButton] = useState<NavbarButtonConfig>({ label: 'LIÊN KẾT', link: '#', isVisible: false });
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // Listen for alerts
    const qAlerts = query(
      collection(db, 'alerts'), 
      orderBy('timestamp', 'desc'), 
      limit(20)
    );
    const unsubAlerts = onSnapshot(qAlerts, (snapshot) => {
      const newAlerts = snapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((a: any) => ['present', 'late'].includes(a.type)) as Alert[];
      setAlerts(newAlerts);
    }, (error) => {
      console.error("Alerts snapshot error:", error);
    });

    // Fetch students for name mapping
    const fetchStudents = async () => {
      try {
        const snap = await getDocs(collection(db, 'students'));
        const map: Record<string, string> = {};
        snap.docs.forEach(d => {
          map[d.id] = d.data().name;
        });
        setStudents(map);
      } catch (err) {
        console.error("Fetch students error:", err);
      }
    };
    fetchStudents().catch(err => console.error("Fetch students catch:", err));

    // Listen for Navbar Button Config
    const unsubNav = onSnapshot(doc(db, 'home_config', 'navbar_button'), (snap) => {
      if (snap.exists()) {
        setNavButton(snap.data() as NavbarButtonConfig);
      }
    });

    return () => {
      unsubAlerts();
      unsubNav();
    };
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsAlertsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const unreadCount = alerts.filter(a => a.status === 'unread').length;

  const markAsRead = async (alertId: string) => {
    try {
      await updateDoc(doc(db, 'alerts', alertId), { status: 'read' });
    } catch (error) {
      console.error("Error marking alert as read:", error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const unreadAlerts = alerts.filter(a => a.status === 'unread');
      if (unreadAlerts.length === 0) return;
      
      const batch = writeBatch(db);
      unreadAlerts.forEach(a => {
        batch.update(doc(db, 'alerts', a.id), { status: 'read' });
      });
      await batch.commit();
    } catch (error) {
      console.error("Error marking all alerts as read:", error);
    }
  };

  const deleteAlert = async (alertId: string) => {
    try {
      await deleteDoc(doc(db, 'alerts', alertId));
    } catch (error) {
      console.error("Error deleting alert:", error);
    }
  };

  const clearAllRead = async () => {
    try {
      const readAlerts = alerts.filter(a => a.status === 'read');
      if (readAlerts.length === 0) return;

      const batch = writeBatch(db);
      readAlerts.forEach(a => {
        batch.delete(doc(db, 'alerts', a.id));
      });
      await batch.commit();
    } catch (error) {
      console.error("Error clearing read alerts:", error);
    }
  };

  const getAlertIcon = (type: Alert['type']) => {
    switch (type) {
      case 'late': return <Clock className="w-4 h-4" />;
      case 'absent': return <X className="w-4 h-4" />;
      case 'abnormal': return <AlertCircle className="w-4 h-4" />;
      default: return <Bell className="w-4 h-4" />;
    }
  };

  const getAlertColor = (type: Alert['type'], status: string) => {
    if (status === 'read') return 'text-slate-400 bg-slate-50 border-slate-100';
    switch (type) {
      case 'late': return 'text-amber-600 bg-amber-50 border-amber-100';
      case 'absent': return 'text-rose-600 bg-rose-50 border-rose-100';
      case 'abnormal': return 'text-orange-600 bg-orange-50 border-orange-100';
      default: return 'text-indigo-600 bg-indigo-50 border-indigo-100';
    }
  };

  const themeColors: Record<string, string> = {
    dashboard: 'indigo',
    scanner: 'slate',
    students: 'emerald',
    ai: 'cyan',
    activity: 'rose',
    alerts: 'orange',
    settings: 'slate'
  };

  const activeTheme = themeColors[activePage] || 'indigo';

  const titles: Record<string, string> = {
    dashboard: 'Bảng điều khiển Trung tâm',
    scanner: 'Hệ thống Điểm danh Neural',
    students: 'Cơ sở dữ liệu Học sinh',
    ai: 'AI Insights & Analytics',
    activity: 'Nhật ký Hoạt động Real-time',
    alerts: 'Trung tâm Cảnh báo',
    settings: 'Cấu hình Hệ thống'
  };

  return (
    <header className={cn(
      "h-[var(--navbar-height)] bg-white/70 backdrop-blur-2xl text-slate-900 border-b border-slate-100 px-4 md:px-8 flex items-center justify-between sticky top-0 z-40 transition-all duration-500 shadow-sm"
    )}>
      <div className="flex items-center gap-4 h-[var(--navbar-height)]">
        <button 
          onClick={onToggleMobileMenu}
          className="md:hidden p-2 text-slate-400 hover:text-slate-900 transition-colors"
        >
          {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>

        {activePage !== 'home' && (
          <motion.button 
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            onClick={() => onNavigate && onNavigate('home')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 transition-all border border-slate-100 hover:border-indigo-100 group shadow-sm active:scale-95"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">Quay lại</span>
          </motion.button>
        )}
        
        {/* Logo and school names removed per user request */}
      </div>

      <div className="flex items-center gap-3 md:gap-8">
        <div className="text-right border-x border-slate-100 px-8 hidden lg:flex items-center gap-8">
          {navButton.isVisible && (
            <div className="relative group/btn-container">
              <motion.a
                href={navButton.link}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ 
                  opacity: 1, 
                  scale: 1,
                  boxShadow: navButton.glow ? `0 0 25px ${navButton.color || '#800000'}60` : '0 10px 15px -3px rgba(0,0,0,0.1)'
                }}
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                className={cn(
                  "px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center gap-2 relative overflow-hidden group shadow-2xl",
                  navButton.animation === 'pulse' && "animate-pulse"
                )}
                style={{ 
                  backgroundColor: navButton.color || '#800000',
                  color: '#fff'
                }}
              >
                {/* Shimmer Effect */}
                {navButton.shimmer && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <motion.div 
                      initial={{ left: '-100%' }}
                      animate={{ left: '200%' }}
                      transition={{ 
                        repeat: Infinity, 
                        duration: 3,
                        ease: "linear",
                        repeatDelay: 1
                      }}
                      className="absolute top-0 bottom-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-[35deg]"
                    />
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
                <ExternalLink className="w-4 h-4 relative z-10" />
                <span className="relative z-10">{navButton.label}</span>
              </motion.a>

              {/* Badge */}
              {navButton.showBadge && (
                <div className="absolute -top-2 -right-2 z-20">
                  <motion.div 
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="bg-amber-400 text-slate-900 text-[8px] font-black px-1.5 py-0.5 rounded-md shadow-lg border border-white uppercase tracking-tighter"
                  >
                    {navButton.badgeText || 'MỚI'}
                  </motion.div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col">
            <div className="text-lg font-mono font-black text-slate-900 leading-none tracking-tighter">
              {currentTime.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
            <div className="text-[8px] text-slate-400 uppercase tracking-[0.2em] font-black mt-1">
              Thời gian thực
            </div>
          </div>
          
          <div className="flex flex-col">
            <div className="text-sm font-black text-[#800000] leading-none uppercase tracking-tight">
              {currentTime.toLocaleDateString('vi-VN', { weekday: 'long' })}
            </div>
            <div className="text-[9px] text-slate-500 font-bold mt-1">
              Ngày {currentTime.getDate()} tháng {currentTime.getMonth() + 1}, {currentTime.getFullYear()}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative" ref={dropdownRef}>
            <button 
              onClick={() => setIsAlertsOpen(!isAlertsOpen)}
              className={cn(
                "p-3 transition-all rounded-2xl border relative shadow-sm hover:shadow-lg active:scale-90 group",
                isAlertsOpen 
                  ? "bg-slate-50 border-slate-200 text-slate-900 shadow-xl" 
                  : "bg-white border-slate-100 text-slate-400 hover:text-slate-900"
              )}
            >
              <Bell className={cn("w-5 h-5 transition-transform", isAlertsOpen ? "scale-110" : "group-hover:rotate-12")} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#800000] text-[10px] text-white font-black rounded-full flex items-center justify-center border-2 border-white animate-bounce shadow-lg">
                  {unreadCount}
                </span>
              )}
            </button>
            <AnimatePresence>
              {isAlertsOpen && (
                <motion.div 
                  initial={{ opacity: 0, y: 15, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 15, scale: 0.95 }}
                  className="absolute right-[-1rem] md:right-0 mt-4 w-[calc(100vw-2rem)] md:w-[420px] bg-white border border-slate-200 rounded-[2rem] md:rounded-[2.5rem] shadow-[0_30px_60px_-12px_rgba(0,0,0,0.3)] overflow-hidden z-50 origin-top-right text-slate-900"
                >
                  <div className="p-6 md:p-8 pb-4 bg-white">
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h3 className="text-sm font-black uppercase tracking-[0.2em] text-slate-900 flex items-center gap-2">
                          Trung tâm thông báo
                          {unreadCount > 0 && <span className="bg-rose-500 text-white text-[8px] px-1.5 py-0.5 rounded-md font-bold animate-pulse">{unreadCount}</span>}
                        </h3>
                        <p className="text-[9px] font-mono font-black text-slate-400 uppercase mt-0.5 tracking-widest leading-none">Hệ thống AI giám sát liên tục</p>
                      </div>
                      {unreadCount > 0 && (
                        <button 
                          onClick={markAllAsRead}
                          className="p-2 hover:bg-slate-50 rounded-xl transition-all group/all"
                          title="Đánh dấu tất cả là đã đọc"
                        >
                          <CheckCircle2 className="w-5 h-5 text-slate-300 group-hover/all:text-emerald-500 transition-colors" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between mb-2">
                      <div className="flex gap-1 bg-slate-50 p-1 rounded-2xl border border-slate-100 flex-1 mr-4">
                        {[
                          { id: 'unread', label: 'Chưa đọc', count: unreadCount },
                          { id: 'all', label: 'Tất cả', count: alerts.length }
                        ].map(tab => (
                          <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={cn(
                              "flex-1 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all relative overflow-hidden",
                              activeTab === tab.id ? "bg-white text-indigo-600 shadow-sm border border-slate-200" : "text-slate-400 hover:text-slate-600"
                            )}
                          >
                            {tab.label}
                            {tab.count > 0 && (
                              <span className={cn(
                                "ml-1 opacity-40 text-[8px]",
                                activeTab === tab.id ? "text-indigo-600" : "text-slate-400"
                              )}>({tab.count})</span>
                            )}
                          </button>
                        ))}
                      </div>
                      
                      {alerts.some(a => a.status === 'read') && (
                        <button 
                          onClick={clearAllRead}
                          className="text-[9px] font-black uppercase tracking-[0.1em] text-rose-500 hover:text-rose-600 transition-colors shrink-0"
                          title="Xóa tất cả thông báo đã đọc"
                        >
                          Dọn dẹp
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-[32rem] overflow-y-auto custom-scrollbar bg-white">
                    {alerts.filter(a => activeTab === 'all' || a.status === 'unread').length === 0 ? (
                      <div className="py-24 text-center">
                        <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 border border-slate-100 animate-pulse">
                          <Bell className="w-8 h-8 text-slate-200" />
                        </div>
                        <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-black">Hệ thống không có cảnh báo mới</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-50 px-4 pb-4">
                        {alerts.filter(a => activeTab === 'all' || a.status === 'unread').map((alert) => (
                          <div 
                            key={alert.id}
                            onClick={() => {
                              if (alert.status === 'unread') markAsRead(alert.id);
                            }}
                            className={cn(
                              "p-4 hover:bg-slate-50/80 rounded-[1.5rem] transition-all cursor-pointer flex gap-4 group relative mb-1 border border-transparent",
                              alert.status === 'unread' ? "bg-indigo-50/20 border-indigo-50/50" : "opacity-60 grayscale-[0.2]"
                            )}
                          >
                            <div className={cn(
                              "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border transition-all duration-500 group-hover:rotate-[10deg] group-hover:scale-110",
                              getAlertColor(alert.type, alert.status)
                            )}>
                              {getAlertIcon(alert.type)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1.5">
                                <span className={cn(
                                  "text-[11px] font-black uppercase tracking-tight",
                                  alert.status === 'unread' ? "text-slate-900" : "text-slate-400"
                                )}>
                                  {students[alert.studentId] || 'Hệ thống'}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className="text-[8px] font-mono text-slate-400 font-bold uppercase tracking-tighter">
                                    {formatDistanceToNow(alert.timestamp?.toDate ? alert.timestamp.toDate() : new Date(), { addSuffix: true, locale: vi })}
                                  </span>
                                  {alert.status === 'unread' && (
                                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse shadow-[0_0_8px_rgba(79,70,229,0.5)]" />
                                  )}
                                </div>
                              </div>
                              <p className={cn(
                                "text-[11px] leading-relaxed line-clamp-2 font-medium tracking-tight",
                                alert.status === 'unread' ? "text-slate-600" : "text-slate-400"
                              )}>
                                {alert.message}
                              </p>
                            </div>
                            
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
                              {alert.status === 'unread' && (
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    markAsRead(alert.id);
                                  }}
                                  className="p-2 bg-white rounded-lg shadow-sm border border-slate-200 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-500 transition-colors"
                                  title="Đã xem"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteAlert(alert.id);
                                }}
                                className="p-2 bg-white rounded-lg shadow-sm border border-slate-200 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-500 transition-colors"
                                  title="Xóa"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-6 bg-slate-50 border-t border-slate-100 text-center flex items-center justify-center gap-3 group/footer cursor-pointer hover:bg-slate-100 transition-colors">
                    <MoreVertical className="w-4 h-4 text-slate-300 group-hover/footer:text-indigo-500 transition-colors" />
                    <button className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 group-hover/footer:text-indigo-600 transition-colors">
                      Mở nhật ký đầy đủ
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
}
