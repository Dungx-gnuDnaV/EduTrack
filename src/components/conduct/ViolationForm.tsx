import React, { useState, useEffect } from 'react';
import { auth, db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { isUserAdmin } from '../../constants/admins';
import { cn, removeAccents } from '../../lib/utils';
import { collection, query, getDocs, addDoc, serverTimestamp, where, onSnapshot } from 'firebase/firestore';
import { Student, Class, ConductRule, ConductRecord } from '../../types';
import { ALL_RULES } from '../../constants/conductRules';
import { Search, User, Filter, AlertCircle, CheckCircle2, Loader2, Calendar, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';

export function ViolationForm({ selectedClassId = 'all' }: { selectedClassId?: string | 'all' }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [selectedRule, setSelectedRule] = useState<ConductRule | null>(null);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [ruleSearchTerm, setRuleSearchTerm] = useState('');
  const [customPoints, setCustomPoints] = useState<string>('');
  const [rules, setRules] = useState<ConductRule[]>([]);

  useEffect(() => {
    const unsubRules = onSnapshot(collection(db, 'rules'), (snap) => {
      if (!snap.empty) {
        setRules(snap.docs.map(doc => ({ ...doc.data(), id: doc.id } as ConductRule)));
      } else {
        setRules(ALL_RULES);
      }
    }, (err) => {
      console.error("Rules subscribe error:", err);
      setRules(ALL_RULES);
    });

    return () => unsubRules();
  }, []);

  const isAdmin = isUserAdmin(auth.currentUser?.email);

  useEffect(() => {
    if (selectedRule) {
      setCustomPoints(selectedRule.points.toString());
    }
  }, [selectedRule]);

  useEffect(() => {
    if (selectedClassId !== 'all') {
      const cls = classes.find(c => c.id === selectedClassId);
      if (cls) {
        setSelectedClass(cls);
        setSelectedStudent(null);
      }
    } else {
      setSelectedClass(null);
    }
  }, [selectedClassId, classes]);

  useEffect(() => {
    const unsubStudents = onSnapshot(collection(db, 'students'), (snap) => {
      setStudents(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)));
    }, (err) => {
      console.error("Students subscribe error:", err);
    });

    const unsubClasses = onSnapshot(collection(db, 'classes'), (snap) => {
      setClasses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
    }, (err) => {
      console.error("Classes subscribe error:", err);
    });

    return () => {
      unsubStudents();
      unsubClasses();
    };
  }, []);

  const filteredStudents = React.useMemo(() => {
    if (!searchTerm) return [];
    const search = removeAccents(searchTerm);
    return students.filter(s => {
      return removeAccents(s.name).includes(search) || 
             s.studentCode?.toLowerCase().includes(searchTerm.toLowerCase());
    }).slice(0, 12);
  }, [students, searchTerm]);

  const filteredRules = React.useMemo(() => {
    const search = removeAccents(ruleSearchTerm);
    return rules.filter(r => {
      return removeAccents(r.content).includes(search) || 
             r.id.toLowerCase().includes(ruleSearchTerm.toLowerCase());
    });
  }, [rules, ruleSearchTerm]);

  const handleLog = async () => {
    if (!selectedRule || (!selectedStudent && !selectedClass)) return;
    
    setLoading(true);
    setStatus(null);

    const now = new Date();
    // Get week number
    const firstDayOfYear = new Date(now.getFullYear(), 0, 1);
    const pastDaysOfYear = (now.getTime() - firstDayOfYear.getTime()) / 86400000;
    const weekNum = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
    
    const record = {
      studentId: selectedStudent?.id || null,
      studentName: selectedStudent?.name || null,
      classId: selectedStudent?.classId || selectedClass?.id,
      className: classes.find(c => c.id === (selectedStudent?.classId || selectedClass?.id))?.name || "N/A",
      ruleId: selectedRule.id,
      points: Number(selectedRule.points),
      type: selectedRule.type,
      description: description || selectedRule.content,
      timestamp: serverTimestamp(),
      reportedBy: auth.currentUser?.displayName || auth.currentUser?.email || 'Quản trị viên',
      periodId: `${now.getFullYear()}-W${weekNum.toString().padStart(2, '0')}`,
      monthId: `${now.getFullYear()}-M${(now.getMonth() + 1).toString().padStart(2, '0')}`,
      yearId: `${now.getFullYear()}`
    };

    try {
      await addDoc(collection(db, 'conductRecords'), record);
      
      // Add notification (Alert)
      await addDoc(collection(db, 'alerts'), {
        type: record.type === 'bonus' ? 'bonus' : 'violation',
        studentId: record.studentId || 'all',
        studentName: record.studentName || `Lớp ${record.className}`,
        message: `${record.type === 'bonus' ? 'Được cộng' : 'Bị trừ'} ${record.points} điểm: ${record.description}`,
        timestamp: serverTimestamp(),
        status: 'unread'
      });

      setStatus({ type: 'success', message: 'Đã lưu ghi nhận vi phạm/khen thưởng thành công!' });
      setSelectedStudent(null);
      setSelectedRule(null);
      setDescription('');
      setSearchTerm('');
    } catch (err) {
      try { handleFirestoreError(err, OperationType.WRITE, 'conductRecords'); } catch(e) { console.error(e); }
      setStatus({ type: 'error', message: 'Lỗi khi lưu dữ liệu. Vui lòng thử lại.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="bg-gradient-to-br from-emerald-500 via-teal-600 to-emerald-700 rounded-[2rem] p-8 text-white shadow-xl relative overflow-hidden group">
         <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 blur-[80px] -translate-y-1/2 translate-x-1/2" />
         
         <div className="relative z-10">
           <div className="inline-flex items-center gap-2 px-2.5 py-0.5 bg-white/20 backdrop-blur-md rounded-full mb-4 border border-white/20">
              <div className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
              <span className="text-[9px] font-black uppercase tracking-widest text-white">Ghi nhận vi phạm & Khen thưởng</span>
           </div>
           <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tighter leading-none mb-2">Trạm <span className="text-yellow-300">Ghi nhận</span></h1>
           <p className="text-white/80 font-bold text-[10px] md:text-xs uppercase tracking-[0.2em]">Xử lý nề nếp thời gian thực</p>
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Student/Class Selection */}
          <div className="bg-white border-2 border-slate-100 rounded-[2rem] p-8 shadow-xl shadow-slate-100">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-6 flex items-center gap-3">
               <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center">
                  <User className="w-4 h-4 text-indigo-600" />
               </div>
               Đối tượng ghi nhận
            </h3>
            
            <div className="space-y-6">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm kiếm học sinh theo tên hoặc mã số..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl pl-12 pr-4 py-4 text-sm font-bold focus:border-indigo-500 focus:bg-white outline-none transition-all shadow-inner"
                />
              </div>

              {searchTerm && filteredStudents.length > 0 && (
                <div className="bg-white p-1 rounded-2xl border-2 border-slate-100 shadow-xl space-y-0.5 max-h-[300px] overflow-y-auto">
                  {filteredStudents.map(s => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setSelectedStudent(s);
                        setSelectedClass(null);
                        setSearchTerm('');
                      }}
                      className="w-full text-left p-3 hover:bg-indigo-50 rounded-xl transition-colors flex justify-between items-center group/btn"
                    >
                      <div>
                        <p className="text-sm font-black text-slate-900 group-hover/btn:text-indigo-600 transition-colors uppercase tracking-tight">{s.name}</p>
                        <p className="text-[9px] text-slate-400 font-black uppercase tracking-widest">{s.studentCode} • Lớp {classes.find(c => c.id === s.classId)?.name}</p>
                      </div>
                      <Filter className="w-4 h-4 text-slate-200 group-hover/btn:text-indigo-400 transition-colors" />
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {selectedStudent && (
                  <div className="col-span-full p-4 bg-indigo-600 rounded-2xl flex justify-between items-center shadow-lg animate-in zoom-in-95">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center font-black text-white text-base">
                        {selectedStudent.name.charAt(0)}
                      </div>
                      <div>
                        <h4 className="text-base font-black text-white uppercase tracking-tighter leading-none">{selectedStudent.name}</h4>
                        <p className="text-[8px] text-indigo-100 font-black uppercase tracking-widest mt-1 opacity-70">Học sinh được chọn</p>
                      </div>
                    </div>
                    <button onClick={() => setSelectedStudent(null)} className="px-3 py-1.5 bg-white rounded-lg text-indigo-600 font-black text-[9px] uppercase tracking-widest hover:bg-indigo-50 transition-colors">
                      Gỡ bỏ
                    </button>
                  </div>
                )}
              </div>

              {!selectedStudent && (
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-1">Hoặc chọn theo đơn vị lớp</p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {classes.map((c, i) => (
              <motion.button
                key={c.id}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => { setSelectedClass(c); setSelectedStudent(null); }}
                className={cn(
                  "py-3 rounded-xl border-2 text-[11px] font-black uppercase tracking-widest transition-all",
                  selectedClass?.id === c.id
                    ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100"
                    : "bg-white border-slate-100 text-slate-500 hover:border-indigo-300 shadow-sm"
                )}
              >
                {c.name}
              </motion.button>
            ))}
          </div>

                </div>
              )}
            </div>
          </div>

          {/* Rule Selection */}
          <div className="bg-white border-2 border-slate-100 rounded-[2rem] p-8 shadow-xl shadow-slate-100">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-6 flex items-center gap-3">
               <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center">
                  <Filter className="w-4 h-4 text-amber-600" />
               </div>
               Lựa chọn nội quy
            </h3>

            <div className="space-y-6">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tra cứu tên hoặc mã nội quy (P1, B1...)"
                  value={ruleSearchTerm}
                  onChange={(e) => setRuleSearchTerm(e.target.value)}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl pl-12 pr-4 py-4 text-sm font-bold focus:border-indigo-500 focus:bg-white outline-none transition-all shadow-inner"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {filteredRules.map((rule, i) => (
                  <motion.button
                    key={rule.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    onClick={() => setSelectedRule(rule)}
                    className={cn(
                      "p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-4 group",
                      selectedRule?.id === rule.id
                        ? "bg-indigo-50 border-indigo-500 shadow-sm"
                        : "bg-white border-slate-100 hover:border-indigo-100 hover:shadow-md"
                    )}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center text-[11px] font-black shrink-0 shadow-sm",
                        rule.type === 'bonus' ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"
                      )}>
                        {rule.id}
                      </div>
                      <div className="min-w-0">
                        <p className={cn(
                          "text-[12px] font-bold tracking-tight mb-0.5 truncate",
                          selectedRule?.id === rule.id ? "text-indigo-900" : "text-slate-700"
                        )}>{rule.content}</p>
                        <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{rule.category || 'Nội quy chung'}</p>
                      </div>
                    </div>
                    <div className={cn(
                      "text-sm font-black italic",
                      rule.type === 'bonus' ? "text-emerald-500" : "text-rose-500"
                    )}>
                      {rule.type === 'bonus' ? '+' : '-'}{rule.points}
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div className="bg-white rounded-[2.5rem] p-8 text-slate-900 shadow-xl lg:sticky lg:top-32 border border-slate-100 overflow-hidden">
             <div className="absolute top-[-10%] right-[-10%] w-32 h-32 bg-indigo-500/5 blur-[50px] rounded-full" />
             <h3 className="text-[11px] font-black uppercase tracking-[0.3em] text-slate-400 mb-8 font-mono border-b border-slate-100 pb-4">Xác nhận thông tin cuối</h3>
             
             <div className="space-y-8 relative z-10">
               <div className="space-y-2">
                 <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Đối tượng mục tiêu</p>
                 <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100">
                   <p className="text-xl font-black uppercase tracking-tight text-slate-900 leading-tight">
                     {selectedStudent ? selectedStudent.name : selectedClass ? `Lớp ${selectedClass.name}` : 'CHƯA CHỌN'}
                   </p>
                   {selectedStudent && (
                     <p className="text-[10px] text-indigo-600 font-black mt-2 uppercase tracking-widest">Mã số: {selectedStudent.studentCode}</p>
                   )}
                 </div>
               </div>

               <div className="space-y-2">
                 <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">Nội dung ghi nhận</p>
                 <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100">
                   <p className="text-xs font-bold text-slate-600 leading-relaxed mb-4">
                     {selectedRule ? `${selectedRule.id}: ${selectedRule.content}` : 'CHƯA CHỌN NỘI QUY'}
                   </p>
                   {selectedRule && (
                     <div className={cn(
                       "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-lg font-black italic shadow-inner",
                       selectedRule.type === 'bonus' ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"
                     )}>
                       {selectedRule.type === 'bonus' ? '+' : '-'}{selectedRule.points} ĐIỂM
                     </div>
                   )}
                 </div>
               </div>

               <div className="space-y-2">
                 <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Mô tả bổ sung (nếu có)</p>
                 <textarea
                   placeholder="Nhập chi tiết trường hợp..."
                   value={description}
                   onChange={(e) => setDescription(e.target.value)}
                   className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs font-bold text-slate-900 placeholder:text-slate-300 focus:border-indigo-400 outline-none transition-all h-24 resize-none"
                 />
               </div>

               {status && (
                 <div className={cn(
                   "p-4 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2",
                   status.type === 'success' ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-rose-50 text-rose-600 border border-rose-100"
                 )}>
                   {status.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
                   <p className="text-[11px] font-bold leading-tight">{status.message}</p>
                 </div>
               )}

               <button
                 onClick={handleLog}
                 disabled={loading || !selectedRule || (!selectedStudent && !selectedClass)}
                 className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs tracking-[0.2em] shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95 disabled:opacity-50 disabled:grayscale flex items-center justify-center gap-3"
               >
                 {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
                 Ghi nhận dữ liệu
               </button>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
