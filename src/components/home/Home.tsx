import { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, orderBy, onSnapshot, doc, query, where, Timestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { 
  ArrowRight, ScanFace, 
  BarChart3, Database
} from 'lucide-react';
import { SchoolLogo } from '../common/SchoolLogo';
import { CountdownDisplay } from './CountdownDisplay';
import { StatsBar } from './StatsBar';
import { SystemStatus } from './SystemStatus';

interface HomeProps {
  onNavigate: (page: any) => void;
}

interface BannerItem {
  id: string;
  url: string;
  order: number;
  createdAt: any;
}

const DEFAULT_SCHOOL_IMAGE = "https://images.unsplash.com/photo-1541339907198-e08756ebafe3?q=80&w=2070&auto=format&fit=crop";

export function Home({ onNavigate }: HomeProps) {
  const [loading, setLoading] = useState(true);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [stats, setStats] = useState({
    totalStudents: 0,
    presentToday: 0,
    absentToday: 0,
    attendanceRate: 0
  });

  const [bannerSettings, setBannerSettings] = useState({
    interval: 5000,
    transitionDuration: 800,
    bottomFadeHeight: 120,
    brightness: 100,
    imageFit: 'cover' as 'cover' | 'contain' | 'fill',
    height: 550,
    overlayIntensity: 0.3
  });

  const [countdownConfig, setCountdownConfig] = useState({
    title: 'Kỳ thi THPT Quốc gia',
    subtitle: 'Niên khóa 2026',
    targetDate: '2026-06-25T07:30:00',
    themeColor: '#800000',
    accentColor: '#eab308',
    bgColor: 'rgba(15, 23, 42, 0.4)',
    bgOpacity: 0.4,
    backgroundImageOpacity: 0.2,
    position: 'left',
    size: 'md',
    isVisible: true,
    showStatus: true,
    statusText: 'Hệ thống đang hoạt động',
    backgroundImage: '',
    glowIntensity: 0.5,
    labels: {
      days: 'NGÀY',
      hours: 'GIỜ',
      mins: 'PHÚT',
      secs: 'GIÂY'
    }
  });

  const [direction, setDirection] = useState(1);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  const [isFinished, setIsFinished] = useState(false);

  // Countdown timer logic
  useEffect(() => {
    const target = new Date(countdownConfig.targetDate).getTime();
    if (isNaN(target)) return;

    const updateTimer = () => {
      const now = new Date().getTime();
      const diff = target - now;
      if (diff > 0) {
        setIsFinished(false);
        setTimeLeft({
          days: Math.floor(diff / (1000 * 60 * 60 * 24)),
          hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
          mins: Math.floor((diff / 1000 / 60) % 60),
          secs: Math.floor((diff / 1000) % 60)
        });
      } else {
        setIsFinished(true);
        setTimeLeft({ days: 0, hours: 0, mins: 0, secs: 0 });
      }
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [countdownConfig.targetDate]);

  // Combined Configuration Fetcher
  useEffect(() => {
    const bannersQuery = query(collection(db, 'home_banners'), orderBy('order', 'asc'));
    
    // Banners
    const bannersUnsub = onSnapshot(bannersQuery, (snap) => {
      setBanners(snap.docs.map(d => ({ id: d.id, ...d.data() } as BannerItem)));
      setLoading(false);
    }, (err) => {
      console.error("Banners error:", err);
      setLoading(false);
    });

    // Settings
    const bannerSettingsUnsub = onSnapshot(doc(db, 'home_banner_settings', 'global'), (snap) => {
      if (snap.exists()) setBannerSettings(prev => ({ ...prev, ...snap.data() }));
    });

    const countdownUnsub = onSnapshot(doc(db, 'home_countdown', 'global'), (snap) => {
      if (snap.exists()) setCountdownConfig(prev => ({ ...prev, ...snap.data() }));
    });

    return () => {
      bannersUnsub();
      bannerSettingsUnsub();
      countdownUnsub();
    };
  }, []);

  // Stats fetching logic - real-time
  useEffect(() => {
    const unsubStudents = onSnapshot(collection(db, "students"), (snapshot) => {
      setStats(prev => ({ ...prev, totalStudents: snapshot.size }));
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const attendanceQuery = query(collection(db, "attendance"), where("timestamp", ">=", Timestamp.fromDate(today)));

    const unsubAttendance = onSnapshot(attendanceQuery, (snapshot) => {
      const present = snapshot.size;
      setStats(prev => {
        const total = prev.totalStudents || snapshot.size; // Fallback to current snapshot if totalStudents not yet loaded
        const rate = total > 0 ? Math.round((present / total) * 100) : 0;
        return {
          ...prev,
          presentToday: present,
          absentToday: Math.max(0, total - present),
          attendanceRate: rate
        };
      });
    }, (err) => console.error("Stats attendance error:", err));

    return () => {
      unsubStudents();
      unsubAttendance();
    };
  }, []);

  // Optimized Slideshow Logic
  useEffect(() => {
    if (banners.length <= 1) {
      setCurrentImageIndex(0);
      return;
    }
    const timer = setInterval(() => {
      setDirection(1);
      setCurrentImageIndex((prev) => (prev + 1) % banners.length);
    }, bannerSettings.interval || 5000);
    return () => clearInterval(timer);
  }, [banners.length, bannerSettings.interval]);

  const handleNavigate = useCallback((page: string) => {
    onNavigate(page);
  }, [onNavigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-50 neural-bg">
        <div className="flex flex-col items-center gap-8">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1, repeat: Infinity, repeatType: "reverse" }}
            className="relative"
          >
            <div className="w-24 h-24 border-2 border-slate-200 border-t-indigo-500 rounded-full animate-spin"></div>
            <SchoolLogo className="w-12 h-12 absolute inset-0 m-auto text-indigo-600" />
            <div className="absolute -inset-4 bg-indigo-500/10 blur-2xl rounded-full animate-pulse" />
          </motion.div>
          <div className="text-center">
            <h2 className="text-lg font-black uppercase text-slate-900 tracking-tighter">THPT Yên Thành 3</h2>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mt-2 animate-pulse">Initializing Neural Core...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen pb-32">
      {/* Hero Section */}
      <section 
        style={{ height: `${bannerSettings.height}px` }}
        className="relative overflow-hidden group bg-slate-900"
      >
        <AnimatePresence mode="popLayout" custom={direction} initial={false}>
          <motion.img 
            key={banners[currentImageIndex]?.id || 'main'}
            src={banners[currentImageIndex]?.url || DEFAULT_SCHOOL_IMAGE} 
            alt="School Banner" 
            custom={direction}
            variants={{
              enter: (dir: number) => ({ x: dir > 0 ? '100%' : '-100%' }),
              center: { x: 0, zIndex: 1 },
              exit: (dir: number) => ({ x: dir > 0 ? '-100%' : '100%', zIndex: 0 })
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              x: { type: "tween", ease: "easeInOut", duration: (bannerSettings.transitionDuration || 500) / 1000 }
            }}
            style={{ 
              objectFit: bannerSettings.imageFit as any,
              position: 'absolute',
              filter: `brightness(${bannerSettings.brightness || 100}%)`
            }}
            className="w-full h-full inset-0"
          />
        </AnimatePresence>
        
        <div 
          className="absolute inset-x-0 bottom-0 z-10 pointer-events-none" 
          style={{ 
            height: `${bannerSettings.bottomFadeHeight}px`,
            background: `linear-gradient(to bottom, transparent, white)`
          }}
        />
        
        <div 
          className="absolute inset-0 z-10 pointer-events-none" 
          style={{ background: `linear-gradient(to right, rgba(0,0,0,${bannerSettings.overlayIntensity ?? 0.4}), transparent, transparent)` }}
        />
        
        <div className="absolute inset-x-0 bottom-0 z-30 h-10 bg-gradient-to-t from-white to-transparent pointer-events-none" />
        
        <CountdownDisplay 
          config={countdownConfig} 
          timeLeft={timeLeft} 
          isFinished={isFinished} 
        />
      </section>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-6 mt-12 relative z-40 space-y-12 pb-24">
        
        <StatsBar stats={stats} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Action Hub */}
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            <motion.button 
              whileHover={{ y: -8, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleNavigate('scanner')}
              className="group relative h-[380px] rounded-[3.5rem] bg-indigo-600 text-white overflow-hidden text-left shadow-2xl shadow-indigo-500/20 border border-indigo-400/20"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-800" />
              <div className="absolute inset-0 opacity-30 group-hover:opacity-50 transition-opacity">
                <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.1),transparent_70%)] animate-pulse" />
                <motion.div animate={{ scale: [1, 1.2, 1], rotate: [0, 90, 0], opacity: [0.1, 0.2, 0.1] }} transition={{ duration: 10, repeat: Infinity }} className="absolute -top-24 -right-24 w-96 h-96 bg-white rounded-full blur-[100px]" />
              </div>

              <motion.div animate={{ top: ['0%', '100%', '0%'] }} transition={{ duration: 4, repeat: Infinity, ease: "linear" }} className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-white/50 to-transparent z-20 shadow-[0_0_20px_rgba(255,255,255,0.8)]" />

              <div className="relative z-10 h-full p-10 flex flex-col justify-between">
                <div>
                  <div className="w-16 h-16 bg-white/20 rounded-[1.5rem] flex items-center justify-center backdrop-blur-xl border border-white/30 shadow-[0_0_30px_rgba(99,102,241,0.5)] group-hover:scale-110 group-hover:rotate-6 transition-all duration-500">
                    <ScanFace className="w-8 h-8 text-white" />
                  </div>
                  <div className="mt-8 space-y-3">
                    <h3 className="text-4xl font-black uppercase tracking-tighter leading-none drop-shadow-2xl">Quét khuôn mặt</h3>
                    <p className="text-white/80 text-sm font-semibold max-w-[280px] leading-relaxed">Công nghệ AI Vision v4.0. Nhận diện sinh trắc học thời gian thực với độ chính xác tuyệt đối.</p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-3 px-6 py-3.5 bg-white text-indigo-600 rounded-2xl text-xs font-black uppercase tracking-widest shadow-xl group-hover:shadow-indigo-400/50 w-fit">
                   Bắt đầu ngay <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
                </div>
              </div>
              <div className="absolute bottom-[-10%] right-[-5%] opacity-10 group-hover:opacity-20 transition-all duration-700 pointer-events-none">
                 <ScanFace className="w-80 h-80 rotate-[-15deg] group-hover:rotate-0 transition-transform duration-1000" />
              </div>
            </motion.button>

            <div className="grid grid-rows-2 gap-6">
              <motion.button whileHover={{ x: 8, scale: 1.02 }} onClick={() => handleNavigate('statistics')} className="group relative p-8 rounded-[3rem] bg-[#0f172a] text-white flex flex-col justify-between text-left overflow-hidden shadow-2xl transition-all border border-slate-800">
                <div className="absolute top-0 right-0 p-8 text-indigo-500/10 group-hover:text-indigo-500/20 transition-colors">
                   <BarChart3 className="w-40 h-40 translate-x-12 translate-y-8" />
                </div>
                <div className="relative z-10 flex justify-between items-start">
                  <div className="w-12 h-12 bg-indigo-500/10 rounded-2xl flex items-center justify-center border border-indigo-500/20 group-hover:bg-indigo-600 transition-colors duration-500">
                    <BarChart3 className="w-6 h-6 text-indigo-400 group-hover:text-white" />
                  </div>
                </div>
                <div className="relative z-10">
                  <h3 className="text-2xl font-black uppercase tracking-tight leading-none mb-1">Thống kê số</h3>
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">Data Analytics & Reports</p>
                </div>
              </motion.button>

              <motion.button whileHover={{ x: 8, scale: 1.02 }} onClick={() => handleNavigate('students')} className="group relative p-8 rounded-[3rem] bg-white border border-slate-100 flex flex-col justify-between text-left shadow-xl shadow-slate-200/50 transition-all overflow-hidden">
                <div className="absolute bottom-0 right-0 p-8 text-slate-50 group-hover:text-indigo-50 transition-colors">
                   <Database className="w-40 h-40 translate-x-12 translate-y-8" />
                </div>
                <div className="relative z-10 flex justify-between items-start">
                  <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-colors duration-500">
                    <Database className="w-6 h-6" />
                  </div>
                </div>
                <div className="relative z-10">
                  <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight leading-none mb-1">Kho dữ liệu</h3>
                  <p className="text-indigo-600/50 text-[10px] font-black uppercase tracking-[0.2em]">Student Records Management</p>
                </div>
              </motion.button>
            </div>
          </div>

          <SystemStatus />
        </div>
      </div>
    </div>
  );
}
