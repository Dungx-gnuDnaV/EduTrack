import React, { useState } from 'react';
import { RuleList } from './RuleList';
import { ViolationForm } from './ViolationForm';
import { Leaderboard } from './Leaderboard';
import { LeaveRequests } from './LeaveRequests';
import { cn } from '../../lib/utils';
import { BookOpen, AlertTriangle, Trophy, FileText, GraduationCap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ClassSelectorModal } from '../common/ClassSelectorModal';
import { Class, AppAccount } from '../../types';

type Tab = 'rules' | 'log' | 'ranking' | 'leave';

export default function ConductPage({ 
  userProfile,
  selectedClassId = 'all',
  onSelectClass,
  classes = []
}: { 
  userProfile?: AppAccount | null,
  selectedClassId?: string | 'all',
  onSelectClass?: (id: string | 'all') => void,
  classes?: Class[]
}) {
  const isBoard = userProfile?.role === 'board';
  const perms = userProfile?.permissions?.conduct;
  const selectedClassInfo = classes.find(c => c.id === selectedClassId);

  const tabs = [
    { id: 'ranking', label: 'Bảng Xếp Hạng', icon: Trophy, color: 'text-amber-500', bg: 'bg-amber-500', border: 'border-amber-200', visible: isBoard || perms?.viewRanking },
    { id: 'log', label: 'Ghi Nhận Vi Phạm', icon: AlertTriangle, color: 'text-rose-500', bg: 'bg-rose-500', border: 'border-rose-200', visible: isBoard || perms?.reportViolation },
    { id: 'leave', label: 'Đơn Xin Phép', icon: FileText, color: 'text-cyan-500', bg: 'bg-cyan-500', border: 'border-cyan-200', visible: isBoard || perms?.applyLeave || perms?.approveLeave },
    { id: 'rules', label: 'Tra Cứu Nội Quy', icon: BookOpen, color: 'text-emerald-500', bg: 'bg-emerald-500', border: 'border-emerald-200', visible: isBoard || perms?.searchRules || perms?.editRules },
  ].filter(t => t.visible);

  const [activeTab, setActiveTab] = useState<Tab>(tabs[0]?.id as Tab || 'ranking');
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);

  return (
    <div className="space-y-6 min-h-screen pb-12">
      {/* Header Section: Compact & Modern Bright Theme */}
      <div className="relative p-6 md:p-8 bg-gradient-to-br from-indigo-500 via-blue-600 to-indigo-700 rounded-[2rem] overflow-hidden shadow-xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/20 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2" />
        
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="text-center md:text-left">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 bg-white/20 backdrop-blur-md rounded-full border border-white/20 mb-3">
              <div className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
              <span className="text-[9px] font-black text-white uppercase tracking-widest">Nề nếp & Thi đua</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black text-white uppercase tracking-tighter leading-none mb-4">
              Quản trị <span className="text-yellow-300">Kỷ luật</span>
              {selectedClassId !== 'all' && <span className="block text-sm text-indigo-100 mt-2 font-black uppercase">Lớp {selectedClassInfo?.name}</span>}
            </h1>

            {/* Selection Trigger */}
            <div className="flex items-center gap-3 mt-4">
              <button 
                onClick={() => setIsSelectorOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/10 backdrop-blur-md rounded-xl border border-white/20 text-white hover:bg-white/20 transition-all hover:scale-105 active:scale-95"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span className="text-[9px] font-black uppercase tracking-widest">Thay đổi Lớp</span>
              </button>
              
              {selectedClassId !== 'all' && (
                <button 
                  onClick={() => onSelectClass?.('all')}
                  className="text-[9px] font-black text-white/60 hover:text-white uppercase tracking-widest transition-all"
                >
                  Xem Toàn trường
                </button>
              )}
            </div>

            <ClassSelectorModal 
              isOpen={isSelectorOpen}
              onClose={() => setIsSelectorOpen(false)}
              classes={classes}
              selectedId={selectedClassId}
              onSelect={(id) => onSelectClass?.(id)}
              title="Lọc nề nếp thi đua"
            />
          </div>
          
          <div className="flex flex-wrap justify-center gap-2 w-full md:w-auto">
             {tabs.map((tab) => {
               const Icon = tab.icon;
               const isActive = activeTab === tab.id;
               return (
                 <button
                   key={tab.id}
                   onClick={() => setActiveTab(tab.id as Tab)}
                   className={cn(
                    "px-4 py-3 rounded-2xl flex items-center gap-3 transition-all group relative overflow-hidden border flex-1 md:flex-none",
                    isActive 
                      ? "bg-white border-white text-indigo-700 shadow-lg scale-105" 
                      : "bg-white/10 border-white/10 text-white/90 hover:bg-white/20 hover:text-white"
                   )}
                 >
                   <Icon className={cn("w-4 h-4 transition-transform", isActive ? tab.color : "text-current")} />
                   <span className="text-[10px] font-black uppercase tracking-tight whitespace-nowrap">{tab.label}</span>
                 </button>
               );
             })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.3 }}
          className="min-h-[600px]"
        >
          {activeTab === 'rules' && <RuleList />}
          {activeTab === 'log' && <ViolationForm selectedClassId={selectedClassId} />}
          {activeTab === 'ranking' && <Leaderboard selectedClassId={selectedClassId} />}
          {activeTab === 'leave' && <LeaveRequests selectedClassId={selectedClassId} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
