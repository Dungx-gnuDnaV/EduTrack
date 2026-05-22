/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef, lazy, Suspense } from 'react';
import { cn } from './lib/utils';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, loginWithGoogle, db, handleFirestoreError, OperationType } from './lib/firebase';
import { doc, setDoc, updateDoc, serverTimestamp, getDocs, collection, onSnapshot, getDoc, writeBatch } from 'firebase/firestore';
import { ALL_RULES } from './constants/conductRules';
import { ADMIN_EMAILS, isUserAdmin } from './constants/admins';
import { AppAccount, UserPermissions, DEFAULT_PERMISSIONS } from './types';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { MobileNav } from './components/layout/MobileNav';
import { Class } from './types';
import { motion, AnimatePresence } from 'motion/react';
import { LogIn, AlertTriangle, ShieldAlert, LogOut } from 'lucide-react';
import { SchoolLogo } from './components/common/SchoolLogo';
import { Footer } from './components/layout/Footer';
import { PermissionGuard } from './components/common/PermissionGuard';

// Lazy load heavy components
const Scanner = lazy(() => import('./components/attendance/Scanner').then(m => ({ default: m.Scanner })));
const StudentPortal = lazy(() => import('./components/students/StudentPortal').then(m => ({ default: m.StudentPortal })));
const Settings = lazy(() => import('./components/settings/Settings').then(m => ({ default: m.Settings })));
const DailyReport = lazy(() => import('./components/dashboard/DailyReport').then(m => ({ default: m.DailyReport })));
const Home = lazy(() => import('./components/home/Home').then(m => ({ default: m.Home })));
const ConductPage = lazy(() => import('./components/conduct/ConductPage'));

const FULL_PERMISSIONS: UserPermissions = {
  canAccessHome: true,
  canAccessAttendance: true,
  canAccessStats: 'export',
  conduct: {
    viewRanking: true,
    reportViolation: true,
    applyLeave: true,
    approveLeave: true,
    searchRules: true,
    editRules: true,
  },
  canAccessClasses: 'detail',
  allowedClassIds: [],
  settings: {
    schedule: true,
    banner: true,
    countdown: true,
    navbar: true,
    accounts: true,
    viewSchedule: true,
  },
  canAccessFooter: true,
  canEditInfo: true,
  fullAccess: true,
};

type Page = 'home' | 'dashboard' | 'scanner' | 'students' | 'settings' | 'statistics' | 'conduct';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<AppAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePage, setActivePage] = useState<Page>('home');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | 'all'>('all');
  const [layoutConfig, setLayoutConfig] = useState({ navbarHeight: 80, sidebarWidth: 256 });
  const mainScrollRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [activePage]);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubRole: (() => void) | null = null;
    let unsubClasses: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (u) => {
      // Cleanup previous listeners if auth state changes
      if (unsubProfile) { unsubProfile(); unsubProfile = null; }
      if (unsubRole) { unsubRole(); unsubRole = null; }
      if (unsubClasses) { unsubClasses(); unsubClasses = null; }

      setUser(u);
      if (u) {
        // Fetch or create profile
        const profileRef = doc(db, 'app_accounts', u.email?.toLowerCase().trim() || u.uid);
        
        let currentRole: string | null = null;
        let latestRolePerms: any = {};
        let latestBaseData: any = null;

        const rebuildProfile = () => {
          if (!latestBaseData) return;
          const combinedPerms = {
            ...DEFAULT_PERMISSIONS,
            ...latestRolePerms,
            ...(latestBaseData.permissions || {})
          };
          const isFull = latestBaseData.role === 'board' || latestBaseData.permissions?.fullAccess === true || combinedPerms.fullAccess === true;
          setUserProfile({
            ...latestBaseData,
            permissions: isFull ? FULL_PERMISSIONS : combinedPerms
          });
          setLoading(false);
        };

        // Listen for profile changes
        unsubProfile = onSnapshot(profileRef, (snap) => {
          let role = 'guest';

          if (snap.exists()) {
            latestBaseData = snap.data() as AppAccount;
            role = latestBaseData.role;
          } else {
            latestBaseData = {
              id: u.uid,
              email: u.email || '',
              displayName: u.displayName || 'Khách truy cập',
              role: 'guest',
              status: 'active',
              createdAt: null,
            };
            role = 'guest';
          }

          if (role !== currentRole) {
            currentRole = role;
            if (unsubRole) {
              unsubRole();
              unsubRole = null;
            }

            const roleDefaultsRef = doc(db, 'role_configs', role);
            unsubRole = onSnapshot(roleDefaultsRef, (roleSnap) => {
              latestRolePerms = roleSnap.exists() ? (roleSnap.data().permissions || {}) : {};
              rebuildProfile();
            }, (err) => {
              if (err.code !== 'permission-denied') console.error("Role config sub error:", err);
              latestRolePerms = {};
              rebuildProfile();
            });
          } else {
            rebuildProfile();
          }
        }, (err) => {
          if (err.code !== 'permission-denied') console.error("Profile fetch error:", err);
          setLoading(false);
        });
        
        // Listen for classes
        unsubClasses = onSnapshot(collection(db, "classes"), (snapshot) => {
          const allDocs = snapshot.docs.map((d) => ({ ...d.data(), id: d.id })) as Class[];
          setClasses(allDocs);
        }, (error) => {
          if (error.code !== 'permission-denied') console.error("Classes snapshot error:", error);
        });
      } else {
        setUserProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubProfile) unsubProfile();
      if (unsubRole) unsubRole();
      if (unsubClasses) unsubClasses();
    };
  }, []);

  // Listen for layout config
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'home_config', 'layout'), (snap) => {
      if (snap.exists()) {
        setLayoutConfig(snap.data() as any);
      }
    });
    return unsub;
  }, []);

  // Derived accessible classes based on permissions - Memoized
  const accessibleClasses = React.useMemo(() => {
    return classes.filter(c => {
      if (!userProfile || userProfile.role === 'board') return true;
      const allowed = userProfile.permissions?.allowedClassIds;
      if (!allowed || allowed.length === 0) return true;
      return allowed.includes(c.id);
    }).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [classes, userProfile]);

  const theme = React.useMemo(() => {
    switch (activePage) {
      case 'scanner': return { color: 'emerald', bg: 'bg-emerald-500/5', glow: 'bg-emerald-500/10' };
      case 'statistics': return { color: 'cyan', bg: 'bg-cyan-500/5', glow: 'bg-cyan-500/10' };
      case 'conduct': return { color: 'amber', bg: 'bg-amber-500/5', glow: 'bg-amber-500/10' };
      case 'students': return { color: 'violet', bg: 'bg-violet-500/5', glow: 'bg-violet-500/10' };
      case 'settings': return { color: 'slate', bg: 'bg-slate-500/5', glow: 'bg-slate-500/10' };
      default: return { color: 'indigo', bg: 'bg-indigo-500/5', glow: 'bg-indigo-500/10' };
    }
  }, [activePage]);

  // Ensure selectedClassId is valid for the current user
  useEffect(() => {
    if (selectedClassId !== 'all' && accessibleClasses.length > 0) {
      const isValid = accessibleClasses.some(c => c.id === selectedClassId);
      if (!isValid) {
        setSelectedClassId('all');
      }
    }
  }, [accessibleClasses, selectedClassId]);

  const initRules = async () => {
    if (!user || !isUserAdmin(user.email)) return;

    const path = 'rules';
    try {
      const snap = await getDocs(collection(db, path));
      if (snap.empty) {
        console.log("Initializing rules in Firestore using batch write...");
        const batch = writeBatch(db);
        ALL_RULES.forEach(rule => {
          const ruleRef = doc(db, path, rule.id);
          batch.set(ruleRef, {
            category: rule.category,
            content: rule.content,
            points: rule.points,
            type: rule.type
          });
        });
        await batch.commit();
        console.log("Rules initialized successfully.");
      }
    } catch (err) {
      console.error("Management error (Init Rules):", err);
    }
  };

  const cleanupSpecialAccount = async () => {
    if (user?.email === 'nguyenvandung19112010@gmail.com') {
      const targetEmail = 'thienbaovoquang@gmail.com';
      const docRef = doc(db, 'app_accounts', targetEmail);
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
           const { deleteDoc } = await import('firebase/firestore');
           await deleteDoc(docRef);
           console.log(`Deleted account: ${targetEmail}`);
        }
      } catch (e) {
        // Might fail if not authorized yet
      }
    }
  };

  useEffect(() => {
    if (user) {
      initRules();
      cleanupSpecialAccount();
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const updatePresence = async () => {
      const path = `online_users/${user.uid}`;
      try {
        await setDoc(doc(db, 'online_users', user.uid), {
          uid: user.uid,
          name: user.displayName || 'Anonymous Specialist',
          email: user.email,
          photoURL: user.photoURL,
          lastActive: serverTimestamp()
        }, { merge: true });
      } catch (err) {
        try { handleFirestoreError(err, OperationType.WRITE, path); } catch (e) { console.error(e); }
        console.error("Presence update failed:", err);
      }
    };

    updatePresence().catch(err => console.error("Presence update catch:", err));
    const interval = setInterval(() => {
      updatePresence().catch(err => console.error("Presence update interval catch:", err));
    }, 60000); // Every 1 minute

    return () => clearInterval(interval);
  }, [user]);

  const hasPerm = React.useMemo(() => {
    if (!userProfile) return false;
    if (userProfile.role === 'board' || userProfile.permissions?.fullAccess === true) return true;
    const p = userProfile.permissions;
    if (!p) return false;

    if (p.canAccessHome) return true;
    if (p.canAccessAttendance) return true;
    if (p.canAccessFooter) return true;
    if (p.canEditInfo) return true;
    if (p.canAccessStats && p.canAccessStats !== 'none') return true;
    if (p.canAccessClasses && p.canAccessClasses !== 'none') return true;

    if (p.conduct && (
      p.conduct.viewRanking ||
      p.conduct.reportViolation ||
      p.conduct.applyLeave ||
      p.conduct.approveLeave ||
      p.conduct.searchRules ||
      p.conduct.editRules
    )) {
      return true;
    }

    if (p.settings && (
      p.settings.schedule ||
      p.settings.banner ||
      p.settings.countdown ||
      p.settings.navbar ||
      p.settings.accounts ||
      p.settings.viewSchedule
    )) {
      return true;
    }

    return false;
  }, [userProfile]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (!user || (!userProfile && !loading)) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4 relative overflow-hidden">
        {/* Background Decorative Elements */}
        <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-50 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-slate-50 rounded-full blur-[120px]" />
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-md w-full glass-card rounded-[2.5rem] p-12 relative z-10 border-2 border-white/50 shadow-2xl shadow-slate-900/10"
        >
          <div className="flex justify-center mb-10">
            <motion.div 
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200, damping: 15 }}
              className="h-24 flex items-center justify-center relative"
            >
              <SchoolLogo className="h-full" />
            </motion.div>
          </div>
          <motion.h1 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-5xl font-black text-center bg-gradient-to-b from-slate-900 to-slate-500 bg-clip-text text-transparent mb-4 tracking-tighter uppercase"
          >
            THPT Yên Thành 3
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-indigo-600 text-center mb-12 font-mono text-[10px] uppercase tracking-[0.4em] font-black"
          >
            {user && !userProfile ? 'Tài khoản chưa được kích hoạt' : 'Hệ thống Quản trị • Yên Thành 3'}
          </motion.p>
          
          {!user ? (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              onClick={() => loginWithGoogle().catch(err => console.error("Login failed:", err))}
              className="group relative w-full mb-6 overflow-hidden bg-slate-900 text-white py-5 px-8 rounded-2xl transition-all hover:bg-slate-800 active:scale-95 shadow-xl shadow-slate-200"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 to-cyan-600 opacity-0 group-hover:opacity-10 transition-opacity" />
              <div className="flex items-center justify-center gap-4 relative z-10">
                <LogIn className="w-6 h-6" />
                <span className="font-black uppercase tracking-widest text-xs">Đăng nhập Google</span>
              </div>
            </motion.button>
          ) : (
            <div className="text-center p-6 bg-rose-50 rounded-2xl border border-rose-100">
              <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto mb-4" />
              <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest leading-relaxed">
                Tài khoản của bạn ({user.email}) chưa được cấp quyền truy cập. <br/>Vui lòng liên hệ Ban Giám Hiệu.
              </p>
              <button 
                onClick={() => auth.signOut()}
                className="mt-6 text-[10px] font-black text-slate-400 hover:text-slate-900 uppercase tracking-[0.3em] transition-all"
              >
                Đăng xuất để chuyển tài khoản
              </button>
            </div>
          )}
          
          <div className="flex items-center gap-4 text-slate-300 my-8">
            <div className="h-px flex-1 bg-slate-100" />
            <span className="text-[10px] font-black uppercase tracking-widest">Bảo mật đa lớp</span>
            <div className="h-px flex-1 bg-slate-100" />
          </div>

          <p className="text-[10px] text-center text-slate-400 leading-relaxed uppercase tracking-[0.2em] font-bold">
            Face Recognition • RFID Auth • Neural Analytics
          </p>
        </motion.div>
      </div>
    );
  }

  if (user && userProfile && !hasPerm) {
    if (userProfile.role === 'teacher' || userProfile.role === 'student') {
      return <div className="min-h-screen bg-white" />;
    }

    if (userProfile.role === 'guest') {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
          {/* Background Decorative Elements */}
          <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-teal-50/50 rounded-full blur-[120px]" />
          <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-rose-50/30 rounded-full blur-[120px]" />
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-md w-full glass-card rounded-[2.5rem] p-10 relative z-10 border border-white bg-white/90 shadow-2xl shadow-slate-900/10 text-center"
          >
            <div className="flex justify-center mb-6">
              <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 15 }}
                className="w-16 h-16 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-center shadow-sm"
              >
                <ShieldAlert className="w-8 h-8 text-rose-500" />
              </motion.div>
            </div>
            
            <h1 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-2">
              Truy cập bị chặn
            </h1>
            <p className="text-[10px] text-indigo-600 font-mono uppercase tracking-[0.2em] font-black mb-6">
              Hệ thống bảo mật • Yên Thành 3
            </p>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left mb-6 space-y-3">
              <p className="text-[9px] font-black text-rose-600 uppercase tracking-wide leading-relaxed animate-pulse">
                • Trạng thái: Chưa được cấp quyền truy cập
              </p>
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wide leading-relaxed">
                Tài khoản (<span className="text-slate-800 lowercase">{user.email}</span>) thuộc nhóm <strong className="text-teal-600">Khách</strong> nhưng chưa được kích hoạt bất kỳ quyền truy cập nào trên hệ thống.
              </p>
              <div className="h-px bg-slate-100" />
              <p className="text-[8px] font-bold text-slate-400 uppercase tracking-wide leading-relaxed">
                Khách là những người lạ nên không thể tự động cấp tài khoản riêng lẻ. Ban Giám Hiệu hoặc Quản trị viên cần cài đặt kích hoạt quyền tối thiểu tại cấu hình nhóm Khách để bạn sử dụng trang web.
              </p>
            </div>

            <button 
              onClick={() => auth.signOut()}
              className="w-full flex items-center justify-center gap-2 py-4 px-6 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-slate-200"
            >
              <LogOut className="w-4 h-4" />
              Đăng xuất tài khoản
            </button>
          </motion.div>
        </div>
      );
    }
  }

  return (
    <div 
      className="min-h-screen bg-slate-50 text-slate-900 flex overflow-hidden font-sans relative neural-bg"
      style={{
        '--sidebar-width': `${layoutConfig.sidebarWidth}px`,
        '--navbar-height': `${layoutConfig.navbarHeight}px`
      } as React.CSSProperties}
    >
      {/* Dynamic Theme background */}
      <motion.div 
        animate={{ backgroundColor: theme.color === 'indigo' ? '#6366f1' : theme.color === 'emerald' ? '#10b981' : theme.color === 'cyan' ? '#06b6d4' : theme.color === 'amber' ? '#f59e0b' : theme.color === 'violet' ? '#8b5cf6' : theme.color === 'blue' ? '#3b82f6' : theme.color === 'rose' ? '#f43f5e' : '#64748b' }}
        className="fixed inset-0 opacity-[0.03] pointer-events-none transition-colors duration-1000" 
      />

      <div className="absolute inset-0 tech-grid pointer-events-none opacity-40" />
      <div className={cn("neural-scan")} />
      
      <Sidebar 
        user={user}
        userProfile={userProfile}
        activePage={activePage} 
        onNavigate={(page) => {
          setActivePage(page);
          setIsMobileMenuOpen(false);
        }} 
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />
      
      <div className="flex-1 flex flex-col relative h-screen overflow-hidden">
        <div className={cn("absolute top-0 right-0 w-[500px] h-[500px] blur-[150px] rounded-full pointer-events-none transition-all duration-1000", theme.glow)} />
        
        <Navbar 
          user={user} 
          activePage={activePage} 
          onNavigate={setActivePage}
          onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          isMobileMenuOpen={isMobileMenuOpen}
          classes={accessibleClasses}
          selectedClassId={selectedClassId}
          onSelectClass={setSelectedClassId}
        />
        
        <main ref={mainScrollRef} className="flex-1 overflow-y-auto custom-scrollbar relative">
          <div className={cn(
            "flex flex-col",
            activePage === 'home' ? "p-0" : "p-4 md:p-10"
          )} style={{ minHeight: `calc(100vh - ${layoutConfig.navbarHeight}px)` }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={cn("w-full flex-1", activePage !== 'home' && "max-w-7xl mx-auto")}
              >
                <Suspense fallback={
                  <div className="flex-1 flex items-center justify-center min-h-[400px]">
                    <div className="flex flex-col items-center gap-4">
                      <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Đang tải dữ liệu...</span>
                    </div>
                  </div>
                }>
                  {activePage === 'home' && <Home onNavigate={setActivePage} />}
                  {activePage === 'scanner' && (
                    <PermissionGuard 
                      hasPermission={userProfile?.role === 'board' || !!userProfile?.permissions?.canAccessAttendance} 
                      onGoBack={() => setActivePage('home')}
                    >
                      <Scanner />
                    </PermissionGuard>
                  )}
                  {activePage === 'students' && (
                    <PermissionGuard 
                      hasPermission={userProfile?.role === 'board' || (userProfile?.permissions?.canAccessClasses !== 'none')} 
                      onGoBack={() => setActivePage('home')}
                    >
                      <StudentPortal 
                        userProfile={userProfile} 
                        selectedClassId={selectedClassId}
                        onSelectClass={setSelectedClassId}
                        globalClasses={accessibleClasses}
                      />
                    </PermissionGuard>
                  )}
                  {activePage === 'settings' && (
                    <PermissionGuard 
                      hasPermission={userProfile?.role === 'board' || !!(userProfile?.permissions && (
                        userProfile.permissions.settings.schedule || 
                        userProfile.permissions.settings.banner || 
                        userProfile.permissions.settings.countdown || 
                        userProfile.permissions.settings.navbar || 
                        userProfile.permissions.settings.accounts || 
                        userProfile.permissions.canAccessFooter
                      ))} 
                      onGoBack={() => setActivePage('home')}
                    >
                      <Settings userProfile={userProfile} />
                    </PermissionGuard>
                  )}
                  {activePage === 'statistics' && (
                    <PermissionGuard 
                      hasPermission={userProfile?.role === 'board' || (userProfile?.permissions?.canAccessStats !== 'none')} 
                      onGoBack={() => setActivePage('home')}
                    >
                      <DailyReport 
                        userProfile={userProfile}
                        selectedClassId={selectedClassId} 
                        onSelectClass={setSelectedClassId}
                        classes={accessibleClasses}
                      />
                    </PermissionGuard>
                  )}
                  {activePage === 'conduct' && (
                    <PermissionGuard 
                      hasPermission={userProfile?.role === 'board' || !!(userProfile?.permissions && (
                        userProfile.permissions.conduct.viewRanking || 
                        userProfile.permissions.conduct.reportViolation || 
                        userProfile.permissions.conduct.applyLeave || 
                        userProfile.permissions.conduct.approveLeave || 
                        userProfile.permissions.conduct.searchRules || 
                        userProfile.permissions.conduct.editRules
                      ))} 
                      onGoBack={() => setActivePage('home')}
                    >
                      <ConductPage 
                        userProfile={userProfile}
                        selectedClassId={selectedClassId} 
                        onSelectClass={setSelectedClassId}
                        classes={accessibleClasses}
                      />
                    </PermissionGuard>
                  )}
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </div>

          <Footer onNavigate={setActivePage} userProfile={userProfile} />
        </main>
      </div>

      <MobileNav activePage={activePage} onNavigate={setActivePage} />
    </div>
  );
}
