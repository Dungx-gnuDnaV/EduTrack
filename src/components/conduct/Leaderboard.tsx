import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { cn } from '../../lib/utils';
import { collection, query, getDocs, onSnapshot, orderBy, where } from 'firebase/firestore';
import { Class, ConductRecord, ClassConductScore, Student, AttendanceRecord } from '../../types';
import { getConductRank } from '../../constants/conductRules';
import { Trophy, TrendingUp, TrendingDown, Medal, Users, Calendar, Filter, Plus, Minus, Download, UserX, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { exportConductToExcel } from '../../lib/exportUtils';
import { format, startOfDay } from 'date-fns';

export function Leaderboard({ selectedClassId: globalSelectedClassId = 'all' }: { selectedClassId?: string | 'all' }) {
  const [classes, setClasses] = useState<Class[]>([]);
  const [records, setRecords] = useState<ConductRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [period, setPeriod] = useState<'week' | 'month' | 'semester' | 'year'>('week');
  const [loading, setLoading] = useState(true);
  const [localSelectedClassId, setLocalSelectedClassId] = useState<string | null>(null);

  const selectedClassId = globalSelectedClassId === 'all' ? localSelectedClassId : globalSelectedClassId;

  useEffect(() => {
    const unsubClasses = onSnapshot(collection(db, 'classes'), (snap) => {
      setClasses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
    }, (error) => {
      console.error("Classes snapshot error:", error);
    });

    const unsubRecords = onSnapshot(collection(db, 'conductRecords'), (snap) => {
      setRecords(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as ConductRecord)));
    }, (error) => {
      console.error("Conduct records snapshot error:", error);
    });

    const unsubStudents = onSnapshot(collection(db, 'students'), (snap) => {
      setStudents(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)));
    }, (error) => {
      console.error("Students snapshot error:", error);
    });

    const today = startOfDay(new Date());
    const unsubAttendance = onSnapshot(
      query(collection(db, 'attendance'), where('timestamp', '>=', today)),
      (snap) => {
        setAttendance(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceRecord)));
        setLoading(false);
      },
      (error) => {
        console.error("Attendance snapshot error:", error);
        setLoading(false);
      }
    );

    return () => {
      unsubClasses();
      unsubRecords();
      unsubStudents();
      unsubAttendance();
    };
  }, []);

  const absentList = React.useMemo(() => {
    if (loading || students.length === 0) return [];
    const presentIds = new Set(attendance.map(a => a.studentId));
    return students.filter(s => !presentIds.has(s.id));
  }, [students, attendance, loading]);

  const scores = React.useMemo(() => {
    if (loading || classes.length === 0) return [];
    
    const now = new Date();
    const firstDayOfYear = new Date(now.getFullYear(), 0, 1);
    const pastDaysOfYear = (now.getTime() - firstDayOfYear.getTime()) / 86400000;
    const weekNum = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
    
    const currentWeekId = `${now.getFullYear()}-W${weekNum.toString().padStart(2, '0')}`;
    const currentMonthId = `${now.getFullYear()}-M${(now.getMonth() + 1).toString().padStart(2, '0')}`;
    const currentYearId = `${now.getFullYear()}`;

    const periodRecords = records.filter(r => {
      if (period === 'week') return r.periodId === currentWeekId;
      if (period === 'month') return r.monthId === currentMonthId;
      if (period === 'year') return r.yearId === currentYearId;
      if (period === 'semester') {
        const semester = now.getMonth() < 6 ? 'S1' : 'S2';
        const rDate = r.timestamp?.toDate() || new Date();
        const rSemester = rDate.getMonth() < 6 ? 'S1' : 'S2';
        return rSemester === semester && rDate.getFullYear() === now.getFullYear();
      }
      return true;
    });

    return classes.map(cls => {
      const clsRecords = periodRecords.filter(r => r.classId === cls.id);
      const totalBonus = clsRecords.filter(r => r.type === 'bonus').reduce((acc, r) => acc + Number(r.points || 0), 0);
      const totalPenalty = clsRecords.filter(r => r.type === 'penalty').reduce((acc, r) => acc + Number(r.points || 0), 0);
      const finalScore = 100 + totalBonus - totalPenalty;
      
      return {
        classId: cls.id,
        className: cls.name || "N/A",
        baseScore: 100,
        totalBonus,
        totalPenalty,
        finalScore,
        rank: getConductRank(finalScore - 100 + 14)
      };
    }).sort((a, b) => b.finalScore - a.finalScore || a.className.localeCompare(b.className));
  }, [classes, records, period, loading]);

  const topClasses = React.useMemo(() => scores.slice(0, 3), [scores]);
  
  const selectedClassInfo = React.useMemo(() => 
    selectedClassId ? scores.find(s => s.classId === selectedClassId) : null,
  [selectedClassId, scores]);

  const selectedClassRecords = React.useMemo(() => 
    selectedClassId ? records
      .filter(r => r.classId === selectedClassId)
      .sort((a, b) => (b.timestamp?.toDate().getTime() || 0) - (a.timestamp?.toDate().getTime() || 0)) : [],
  [selectedClassId, records]);

  return (
    <div className="space-y-12 pb-20">
      <AnimatePresence>
        {localSelectedClassId && selectedClassInfo && globalSelectedClassId === 'all' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[1000] md:left-64 flex items-center justify-center p-4 sm:p-8"
          >
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md pointer-events-auto" onClick={() => setLocalSelectedClassId(null)} />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white border-2 border-white w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-[3rem] flex flex-col shadow-2xl relative pointer-events-auto"
              onClick={e => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="p-6 md:p-10 pb-4 flex justify-between items-start bg-gradient-to-br from-indigo-50/50 to-white border-b border-indigo-50 shrink-0">
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/10 rounded-full border border-indigo-500/10 mb-3">
                    <Trophy className="w-4 h-4 text-indigo-600" />
                    <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">Chi tiết thi đua</span>
                  </div>
                  <h3 className="text-3xl font-black text-indigo-950 uppercase tracking-tighter leading-none">Lớp {selectedClassInfo.className}</h3>
                </div>
                <button 
                  onClick={() => setLocalSelectedClassId(null)}
                  className="p-2 bg-white hover:bg-rose-50 hover:text-rose-600 rounded-xl text-indigo-400 transition-all border border-indigo-50"
                >
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar space-y-8">
                <div className="grid grid-cols-1 gap-4">
                   <div className="bg-indigo-600 p-6 rounded-3xl shadow-lg relative overflow-hidden group">
                      <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform">
                        <Trophy className="w-24 h-24 text-white" />
                      </div>
                      <p className="text-[10px] font-black text-indigo-100 uppercase tracking-widest mb-2 opacity-70">Tổng điểm hiện tại</p>
                      <p className="text-5xl font-black text-white italic tracking-tighter">{selectedClassInfo.finalScore}</p>
                   </div>
                   
                   <div className="grid grid-cols-2 gap-4">
                      <div className="bg-emerald-50 border border-emerald-100 p-5 rounded-3xl">
                        <div className="flex items-center gap-2 mb-2">
                          <Plus className="w-4 h-4 text-emerald-600" />
                          <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest">Khen thưởng</p>
                        </div>
                        <p className="text-2xl font-black text-emerald-700">+{selectedClassInfo.totalBonus}</p>
                      </div>
                      <div className="bg-rose-50 border border-rose-100 p-5 rounded-3xl">
                        <div className="flex items-center gap-2 mb-2">
                          <Minus className="w-4 h-4 text-rose-600" />
                          <p className="text-[9px] font-black text-rose-600 uppercase tracking-widest">Vi phạm</p>
                        </div>
                        <p className="text-2xl font-black text-rose-700">-{selectedClassInfo.totalPenalty}</p>
                      </div>
                   </div>
                </div>

                <div className="space-y-6">
                  <div className="flex items-center gap-4">
                     <h4 className="text-[10px] font-black text-indigo-300 uppercase tracking-[0.2em] flex items-center gap-2">
                       <Calendar className="w-4 h-4" />
                       Lịch sử ghi nhận
                     </h4>
                     <div className="h-px flex-1 bg-indigo-50" />
                  </div>
                  
                  {selectedClassRecords.length > 0 ? (
                    <div className="space-y-3">
                      {selectedClassRecords.map((record) => (
                        <div key={record.id} className="p-4 bg-white border border-indigo-50 rounded-2xl flex items-center justify-between group transition-all hover:border-indigo-200">
                          <div className="flex items-center gap-4 overflow-hidden">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              record.type === 'bonus' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                            }`}>
                              {record.type === 'bonus' ? <Plus className="w-5 h-5" /> : <Minus className="w-5 h-5" />}
                            </div>
                            <div className="min-w-0">
                               <p className="text-[9px] font-black text-indigo-400 uppercase tracking-tight mb-1 truncate">
                                 {record.timestamp?.toDate().toLocaleDateString('vi-VN')} • {record.reportedBy?.split('@')[0]}
                               </p>
                               <p className="text-indigo-950 text-sm font-bold truncate leading-tight group-hover:text-indigo-600 transition-colors">{record.description}</p>
                            </div>
                          </div>
                          <div className={`text-base font-black italic shrink-0 ml-3 ${
                            record.type === 'bonus' ? 'text-emerald-500' : 'text-rose-500'
                          }`}>
                            {record.type === 'bonus' ? '+' : '-'}{record.points}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-12 text-center bg-slate-50 rounded-3xl border-2 border-dashed border-slate-100">
                      <p className="text-slate-300 font-bold text-xs italic">Chưa có dữ liệu lịch sử.</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {globalSelectedClassId !== 'all' && selectedClassInfo ? (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-white p-8 rounded-[3rem] border border-indigo-100 shadow-xl relative overflow-hidden">
             <div className="absolute top-0 right-0 p-12 opacity-[0.03] rotate-12">
                <Trophy className="w-64 h-64" />
             </div>
             
             <div className="relative z-10">
                <div className="inline-flex items-center gap-3 px-4 py-2 bg-indigo-500/10 rounded-full border border-indigo-500/10 mb-6">
                   <Trophy className="w-5 h-5 text-indigo-600" />
                   <span className="text-[11px] font-black text-indigo-600 uppercase tracking-[0.2em]">Báo cáo chi tiết thi đua</span>
                </div>
                
                <h3 className="text-4xl font-black text-indigo-950 uppercase tracking-tighter mb-8">Lớp {selectedClassInfo.className}</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-indigo-600 p-8 rounded-[2.5rem] shadow-xl text-white relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-6 opacity-20 transform translate-x-4 -translate-y-4 group-hover:translate-x-2 group-hover:-translate-y-2 transition-transform">
                       <Medal className="w-32 h-32" />
                    </div>
                    <div className="relative z-10">
                      <p className="text-[10px] font-black text-indigo-100 uppercase tracking-widest mb-2">Tổng điểm</p>
                      <p className="text-6xl font-black italic tracking-tighter">{selectedClassInfo.finalScore}</p>
                      <div className="mt-6 inline-flex items-center gap-2 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-[9px] font-black uppercase tracking-widest">
                        Xếp hạng: {scores.findIndex(s => s.classId === selectedClassInfo.classId) + 1} / {scores.length}
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-emerald-50 border border-emerald-100 p-8 rounded-[2.5rem] flex flex-col justify-center">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-200">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                      <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Khen thưởng</p>
                    </div>
                    <p className="text-4xl font-black text-emerald-700 tracking-tighter">+{selectedClassInfo.totalBonus}</p>
                    <p className="text-[10px] text-emerald-500 font-bold mt-2 uppercase tracking-wide">Điểm cộng tích lũy</p>
                  </div>

                  <div className="bg-rose-50 border border-rose-100 p-8 rounded-[2.5rem] flex flex-col justify-center">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-200">
                        <TrendingDown className="w-5 h-5" />
                      </div>
                      <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest">Vi phạm</p>
                    </div>
                    <p className="text-4xl font-black text-rose-700 tracking-tighter">-{selectedClassInfo.totalPenalty}</p>
                    <p className="text-[10px] text-rose-500 font-bold mt-2 uppercase tracking-wide">Điểm trừ kỷ luật</p>
                  </div>
                </div>
             </div>
          </div>

          <div className="bg-white rounded-[3rem] border border-slate-100 shadow-xl overflow-hidden">
            <div className="p-8 border-b border-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400">
                  <Calendar className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] leading-none mb-1">Lịch sử chi tiết</h4>
                  <p className="text-xl font-black text-slate-900 uppercase tracking-tight italic">Tất cả ghi nhận</p>
                </div>
              </div>
              <div className="flex bg-slate-100 p-1 rounded-xl">
                 {(['week', 'month', 'semester', 'year'] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPeriod(p)}
                      className={cn(
                        "px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap",
                        period === p 
                          ? 'bg-white text-slate-900 shadow-sm' 
                          : 'text-slate-400 hover:text-slate-600'
                      )}
                    >
                      {p === 'week' ? 'Tuần' : p === 'month' ? 'Tháng' : p === 'semester' ? 'Kỳ' : 'Năm'}
                    </button>
                  ))}
              </div>
            </div>
            
            <div className="p-8">
              {selectedClassRecords.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selectedClassRecords.map((record) => (
                    <div key={record.id} className="p-6 bg-slate-50/50 border border-slate-100 rounded-3xl flex items-center justify-between group transition-all hover:bg-white hover:border-indigo-200 hover:shadow-lg">
                      <div className="flex items-center gap-4 overflow-hidden">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
                          record.type === 'bonus' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                        }`}>
                          {record.type === 'bonus' ? <Plus className="w-6 h-6" /> : <Minus className="w-6 h-6" />}
                        </div>
                        <div className="min-w-0">
                           <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 truncate">
                             {record.timestamp?.toDate().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })} • {record.reportedBy?.split('@')[0]}
                           </p>
                           <p className="text-slate-900 text-sm font-bold truncate leading-tight group-hover:text-indigo-600 transition-colors">{record.description}</p>
                        </div>
                      </div>
                      <div className={`text-xl font-black italic shrink-0 ml-4 ${
                        record.type === 'bonus' ? 'text-emerald-500' : 'text-rose-500'
                      }`}>
                        {record.type === 'bonus' ? '+' : '-'}{record.points}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-24 text-center bg-slate-50/30 rounded-[3rem] border-2 border-dashed border-slate-100 italic font-medium text-slate-300">
                  Chưa có dữ liệu lịch sử trong khoảng thời gian này.
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Header & Filter */}
          <div className="flex flex-col lg:flex-row justify-between items-center gap-6 bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm relative overflow-hidden group">
            <div className="relative z-10 flex items-center gap-4">
              <div className="bg-amber-500 p-3 rounded-2xl text-white shadow-lg shadow-amber-200">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">Hạng Thi Đua</h2>
                <p className="text-[10px] text-amber-600 font-bold uppercase tracking-widest">Bảng vàng danh dự tập thể</p>
              </div>
            </div>
            
            <div className="flex bg-slate-100 p-1 rounded-xl relative z-10">
              {(['week', 'month', 'semester', 'year'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap",
                    period === p 
                      ? 'bg-white text-slate-900 shadow-sm scale-105' 
                      : 'text-slate-400 hover:text-slate-600'
                  )}
                >
                  {p === 'week' ? 'Tuần' : p === 'month' ? 'Tháng' : p === 'semester' ? 'Kỳ' : 'Năm'}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="py-20 flex justify-center">
              <div className="animate-spin w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full" />
            </div>
          ) : (
            <div className="space-y-8">
              {/* Podium: Compact Style */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-3xl mx-auto py-4">
                {/* Rank 2 */}
                {topClasses[1] && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    onClick={() => setLocalSelectedClassId(topClasses[1].classId)}
                    className="order-2 md:order-1 flex flex-col items-center cursor-pointer group"
                  >
                    <div className="p-6 bg-white border border-slate-200 rounded-[2rem] w-full text-center relative shadow-sm group-hover:-translate-y-2 transition-all duration-300">
                      <Medal className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                      <h4 className="text-lg font-black text-slate-800 uppercase tracking-tight">{topClasses[1].className}</h4>
                      <p className="text-3xl font-black text-slate-500 italic">{topClasses[1].finalScore}</p>
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mt-2">Hạng nhì</p>
                    </div>
                  </motion.div>
                )}
                
                {/* Rank 1 */}
                {topClasses[0] && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    onClick={() => setLocalSelectedClassId(topClasses[0].classId)}
                    className="order-1 md:order-2 flex flex-col items-center cursor-pointer group z-10"
                  >
                    <div className="p-8 bg-gradient-to-br from-amber-400 via-orange-500 to-amber-600 rounded-[2.5rem] w-full text-center relative shadow-2xl shadow-amber-200 group-hover:scale-105 transition-all duration-300 border border-white/20">
                      <div className="absolute top-0 left-0 w-full h-1.5 bg-white/30" />
                      <Trophy className="w-10 h-10 text-white mx-auto mb-3 drop-shadow-md" />
                      <h4 className="text-2xl font-black text-white uppercase tracking-tighter mb-1 drop-shadow-md">{topClasses[0].className}</h4>
                      <p className="text-6xl font-black text-white italic leading-none drop-shadow-lg">{topClasses[0].finalScore}</p>
                      <p className="text-[9px] font-black text-white/80 uppercase tracking-widest mt-4 bg-white/20 px-4 py-1 rounded-full inline-block backdrop-blur-sm">Tập thể xuất sắc</p>
                    </div>
                  </motion.div>
                )}

                {/* Rank 3 */}
                {topClasses[2] && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    onClick={() => setLocalSelectedClassId(topClasses[2].classId)}
                    className="order-3 flex flex-col items-center cursor-pointer group"
                  >
                    <div className="p-6 bg-white border border-slate-200 rounded-[2rem] w-full text-center relative shadow-sm group-hover:-translate-y-2 transition-all duration-300">
                      <Medal className="w-6 h-6 text-amber-600/60 mx-auto mb-2" />
                      <h4 className="text-lg font-black text-slate-800 uppercase tracking-tight">{topClasses[2].className}</h4>
                      <p className="text-3xl font-black text-amber-600/80 italic">{topClasses[2].finalScore}</p>
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mt-2">Hạng ba</p>
                    </div>
                  </motion.div>
                )}
              </div>

              <div className="bg-white border-2 border-indigo-50 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                <div className="px-6 py-4 bg-indigo-50/30 border-b border-indigo-50 flex items-center justify-between">
                  <h4 className="text-base font-black text-indigo-950 uppercase tracking-tighter flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-600" />
                    Xếp hạng chi tiết
                  </h4>
                  <p className="text-[8px] font-black text-indigo-400 uppercase tracking-widest bg-white px-3 py-1 rounded-lg border border-indigo-50">{scores.length} TẬP THỂ</p>
                </div>
                <div className="divide-y divide-indigo-50">
                  {scores.map((score, idx) => (
                    <motion.div 
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      key={score.classId} 
                      onClick={() => setLocalSelectedClassId(score.classId)}
                      className="p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-slate-50 transition-all group cursor-pointer border-l-4 border-transparent hover:border-indigo-500"
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm transition-all duration-300 group-hover:scale-110 ${
                          idx === 0 ? 'bg-yellow-100 text-yellow-600' :
                          idx === 1 ? 'bg-slate-100 text-slate-500' :
                          idx === 2 ? 'bg-amber-100 text-amber-700' : 'bg-indigo-50 text-indigo-300'
                        }`}>
                          {idx + 1}
                        </div>
                        <div>
                          <h5 className="text-sm font-black text-indigo-950 group-hover:text-indigo-600 transition-colors uppercase tracking-tight">{score.className}</h5>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className={`text-[7px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest ${
                              score.rank === 'Tốt' ? 'bg-emerald-500 text-white' :
                              score.rank === 'Khá' ? 'bg-blue-500 text-white' :
                              score.rank === 'Trung bình' ? 'bg-orange-500 text-white' : 'bg-rose-500 text-white'
                            }`}>
                              {score.rank}
                            </span>
                            <p className="text-[7px] font-bold text-indigo-200 uppercase tracking-widest">Tiêu chuẩn</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-6 mt-3 sm:mt-0">
                        <div className="flex gap-4 text-right">
                           <div className="hidden xs:block">
                              <p className="text-[7px] font-black text-indigo-200 uppercase tracking-widest mb-0.5">Điểm +/-</p>
                              <p className="text-[10px] font-black">
                                <span className="text-emerald-500">+{score.totalBonus}</span>
                                <span className="text-slate-300 mx-1">/</span>
                                <span className="text-rose-500">-{score.totalPenalty}</span>
                              </p>
                           </div>
                        </div>
                        <div className="w-16 h-10 flex items-center justify-center bg-indigo-50 group-hover:bg-indigo-600 rounded-xl transition-all duration-500">
                           <p className="text-lg font-black text-indigo-600 group-hover:text-white italic tracking-tighter leading-none">{score.finalScore}</p>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Integrated Absence Section */}
              <div className="mt-12 bg-white rounded-[2.5rem] border border-slate-200 overflow-hidden shadow-sm">
                 <div className="px-8 py-6 bg-rose-50/50 border-b border-rose-100 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                       <div className="w-10 h-10 rounded-xl bg-white border border-rose-100 flex items-center justify-center text-rose-500 shadow-sm">
                          <UserX className="w-5 h-5" />
                       </div>
                       <div>
                          <h3 className="text-base font-black text-slate-900 uppercase tracking-tighter">Học sinh vắng mặt cần lưu ý</h3>
                          <p className="text-[10px] font-bold text-rose-500 uppercase tracking-widest">Danh sách vắng mặt hôm nay chưa xác minh</p>
                       </div>
                    </div>
                    <div className="px-4 py-1 bg-white border border-rose-100 rounded-full text-[10px] font-black text-rose-600 uppercase tracking-widest shadow-sm">
                       {absentList.length} HS vắng
                    </div>
                 </div>
                 
                 <div className="p-8">
                    {absentList.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {absentList.map((st) => (
                          <div key={st.id} className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center gap-4 group hover:bg-rose-50 hover:border-rose-100 transition-all cursor-default">
                             <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-slate-400 group-hover:text-rose-500 font-black text-xs shadow-sm transition-colors uppercase">
                                {st.name[0]}
                             </div>
                             <div className="flex-1 min-w-0">
                                <p className="text-xs font-black text-slate-900 uppercase tracking-tight truncate">{st.name}</p>
                                <p className="text-[9px] font-mono text-slate-400 font-bold uppercase tracking-widest truncate">Lớp {classes.find(c => c.id === st.classId)?.name || 'N/A'}</p>
                             </div>
                             <AlertCircle className="w-4 h-4 text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-20 text-center text-slate-300 font-mono text-xs uppercase tracking-[0.5em] font-black">
                         Không có học sinh vắng mặt
                      </div>
                    )}
                 </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
