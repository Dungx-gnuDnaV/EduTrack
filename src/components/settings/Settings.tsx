import React, { useState, useEffect } from 'react';
import { db } from '../../lib/firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Clock, CheckCircle2, 
  AlertCircle, ImageIcon, 
  Zap, Activity,
  UserCog, LayoutDashboard, Maximize
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { AppAccount, Class } from '../../types';

// Import new modular components
import { ScheduleTab } from './tabs/ScheduleTab';
import { BannerTab } from './tabs/BannerTab';
import { AccountsTab } from './tabs/AccountsTab';
import { CountdownTab, NavbarTab, FooterTab, LayoutTab } from './tabs/GeneralTabs';

type SettingsTabType = 'schedule' | 'banner' | 'countdown' | 'navbar' | 'layout' | 'footer' | 'accounts';

export function Settings({ userProfile }: { userProfile: AppAccount | null }) {
  const isBoard = userProfile?.role === 'board';
  const perms = userProfile?.permissions;

  const settingsTabs = [
    { id: 'schedule', label: 'Giờ học', icon: Clock, visible: isBoard || perms?.settings.schedule || perms?.settings.viewSchedule },
    { id: 'banner', label: 'Ảnh bìa', icon: ImageIcon, visible: isBoard || perms?.settings.banner },
    { id: 'countdown', label: 'Bộ đếm', icon: Activity, visible: isBoard || perms?.settings.countdown },
    { id: 'navbar', label: 'Nút Navbar', icon: Zap, visible: isBoard || perms?.settings.navbar },
    { id: 'layout', label: 'Kích thước', icon: Maximize, visible: isBoard || perms?.settings.navbar },
    { id: 'footer', label: 'Footer', icon: LayoutDashboard, visible: isBoard || perms?.canAccessFooter },
    { id: 'accounts', label: 'Tài khoản', icon: UserCog, visible: isBoard || perms?.settings.accounts },
  ].filter(tab => tab.visible);

  const [activeTab, setActiveTab] = useState<SettingsTabType>(settingsTabs[0]?.id as SettingsTabType || 'schedule');
  const [classes, setClasses] = useState<Class[]>([]);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  useEffect(() => {
    // Shared classes state that might be needed by multiple tabs
    const unsub = onSnapshot(collection(db, 'classes'), (snap) => {
      setClasses(snap.docs.map(d => ({ id: d.id, ...d.data() } as Class)));
    });
    return () => unsub();
  }, []);

  // Clear message after 3 seconds
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  return (
    <div className="space-y-8 pb-32 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-100 pb-8">
        <div>
          <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tighter">Cấu hình hệ thống</h2>
          <div className="flex items-center gap-6 mt-6 overflow-x-auto pb-2 no-scrollbar">
            {settingsTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  "flex items-center gap-2 pb-2 px-1 text-[10px] font-black uppercase tracking-widest transition-all relative shrink-0",
                  activeTab === tab.id ? "text-[#800000]" : "text-slate-400 hover:text-slate-600"
                )}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
                {activeTab === tab.id && <motion.div layoutId="tab-underline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#800000]" />}
              </button>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {message && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: -20 }}
            className={cn(
              "fixed top-24 right-8 z-[1000] p-4 rounded-2xl border shadow-2xl flex items-center gap-3 backdrop-blur-md", 
              message.type === 'success' ? "bg-emerald-50/90 border-emerald-100 text-emerald-700" : "bg-rose-50/90 border-rose-100 text-rose-700"
            )}
          >
            {message.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span className="text-[11px] font-black uppercase tracking-widest">{message.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="min-h-[600px]">
        {activeTab === 'schedule' && <ScheduleTab setMessage={setMessage} readonly={!isBoard && !perms?.settings.schedule} />}
        {activeTab === 'banner' && <BannerTab setMessage={setMessage} />}
        {activeTab === 'countdown' && <CountdownTab setMessage={setMessage} />}
        {activeTab === 'navbar' && <NavbarTab setMessage={setMessage} />}
        {activeTab === 'layout' && <LayoutTab setMessage={setMessage} />}
        {activeTab === 'footer' && <FooterTab setMessage={setMessage} />}
        {activeTab === 'accounts' && <AccountsTab classes={classes} setMessage={setMessage} userProfile={userProfile} />}
      </div>
    </div>
  );
}
