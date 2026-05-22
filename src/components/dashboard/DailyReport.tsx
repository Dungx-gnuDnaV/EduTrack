import { useState, useEffect } from 'react';
import { collection, query, getDocs, where, doc, getDoc, orderBy, Timestamp, onSnapshot } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { Student, AttendanceRecord, Class, ConductRecord, ClassConductScore, AppAccount } from '../../types';
import { motion } from 'motion/react';
import { format, startOfDay, addMinutes, isAfter } from 'date-fns';
import { 
  Users, CheckCircle2, Clock, UserX, ChevronRight, 
  BarChart3, PieChart, FileSpreadsheet, Filter, Search,
  GraduationCap, Building2, Download, TrendingUp
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { PieChart as RePieChart, Pie, Cell, ResponsiveContainer, Tooltip as ReTooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, AreaChart, Area } from 'recharts';
import { exportAttendanceToExcel } from '../../lib/exportUtils';
import { getConductRank } from '../../constants/conductRules';

interface StatsRow {
  name: string;
  total: number;
  present: number;
  late: number;
  absent: number;
}

import { ClassSelectorModal } from '../common/ClassSelectorModal';

export function DailyReport({ 
  userProfile,
  selectedClassId = 'all',
  onSelectClass,
  classes: globalClasses = []
}: { 
  userProfile?: AppAccount | null,
  selectedClassId?: string | 'all',
  onSelectClass?: (id: string | 'all') => void,
  classes?: Class[]
}) {
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [conductRecords, setConductRecords] = useState<ConductRecord[]>([]);
  const [reportTime, setReportTime] = useState<Date | null>(null);
  const [isPastDeadline, setIsPastDeadline] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'all' | 'grade' | 'class'>('all');
  const [chartData, setChartData] = useState<{name: string, count: number, late: number}[]>([]);
  const [filter, setFilter] = useState<'Tuần' | 'Tháng' | 'Kỳ'>('Tuần');

  const selectedClassInfo = globalClasses.find(c => c.id === selectedClassId);

  useEffect(() => {
    let startDate = new Date();
    if (filter === 'Tuần') startDate.setDate(startDate.getDate() - 7);
    else if (filter === 'Tháng') startDate.setMonth(startDate.getMonth() - 1);
    else startDate.setMonth(startDate.getMonth() - 4);

    const qRef = query(
      collection(db, 'attendance'),
      where('timestamp', '>=', startDate),
      orderBy('timestamp', 'asc')
    );

    const unsubChart = onSnapshot(qRef, (historySnap) => {
      const allAttendance = historySnap.docs.map(d => d.data() as AttendanceRecord);
      const groups: Record<string, {count: number, late: number}> = {};
      
      allAttendance.forEach(att => {
        if (!att.timestamp) return;
        
        let date: Date;
        if (att.timestamp instanceof Timestamp) {
          date = att.timestamp.toDate();
        } else if (typeof (att.timestamp as any).toDate === 'function') {
          date = (att.timestamp as any).toDate();
        } else {
          date = new Date(att.timestamp as any);
        }
        
        if (isNaN(date.getTime())) return;
        
        let key = '';
        if (filter === 'Tuần') key = format(date, 'EEE');
        else if (filter === 'Tháng') key = `W${format(date, 'w')}`;
        else key = format(date, 'MMM');

        if (!groups[key]) groups[key] = { count: 0, late: 0 };
        groups[key].count++;
        if (att.status === 'late') groups[key].late++;
      });

      const formattedChartData = Object.entries(groups).map(([name, data]) => ({
        name,
        ...data
      })).slice(-7); 
      setChartData(formattedChartData);
    }, (err) => {
      console.error("Chart subscribe error:", err);
    });

    return () => unsubChart();
  }, [filter]);

  useEffect(() => {
    setLoading(true);

    const unsubStudents = onSnapshot(collection(db, 'students'), (snap) => {
      setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() } as Student)));
    }, (err) => console.error("Students subscribe suberror:", err));

    const unsubClasses = onSnapshot(collection(db, 'classes'), (snap) => {
      setClasses(snap.docs.map(d => ({ id: d.id, ...d.data() } as Class)));
    }, (err) => console.error("Classes subscribe suberror:", err));

    const todayStart = startOfDay(new Date());
    const unsubAttendance = onSnapshot(
      query(collection(db, 'attendance'), where('timestamp', '>=', todayStart)),
      (snap) => {
        setAttendance(snap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceRecord)));
        setLoading(false);
      }, (err) => {
        console.error("Attendance subscribe error:", err);
        setLoading(false);
      }
    );

    const unsubConduct = onSnapshot(collection(db, 'conductRecords'), (snap) => {
      setConductRecords(snap.docs.map(d => ({ id: d.id, ...d.data() } as ConductRecord)));
    }, (err) => console.error("Conduct subscribe error:", err));

    const unsubSchedule = onSnapshot(doc(db, 'settings', 'schedule'), (settingsSnap) => {
      if (settingsSnap.exists()) {
        const schedule = settingsSnap.data();
        const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
        const today = new Date();
        const daySchedule = schedule[days[today.getDay()]];
        
        if (daySchedule && daySchedule.enabled) {
            const [hours, mins] = (daySchedule.morning || '07:30').split(':').map(Number);
            const startTime = startOfDay(today);
            startTime.setHours(hours, mins, 0);
            const deadline = addMinutes(startTime, 15);
            setReportTime(deadline);
            setIsPastDeadline(isAfter(today, deadline));
        }
      }
    }, (err) => {
      console.error("Schedule settings sub error:", err);
    });

    return () => {
      unsubStudents();
      unsubClasses();
      unsubAttendance();
      unsubConduct();
      unsubSchedule();
    };
  }, []);

  const getStats = (): StatsRow[] => {
    let filteredStudentsList = students;
    if (selectedClassId !== 'all') {
      filteredStudentsList = students.filter(s => s.classId === selectedClassId);
    }

    if (viewMode === 'all' || selectedClassId !== 'all') {
      const presentIds = new Set(attendance.map(a => a.studentId));
      const present = filteredStudentsList.filter(s => presentIds.has(s.id)).length;
      const late = attendance.filter(a => a.status === 'late' && filteredStudentsList.some(s => s.id === a.studentId)).length;
      const total = filteredStudentsList.length;
      return [{
        name: selectedClassId === 'all' ? 'Toàn trường' : (globalClasses.find(c => c.id === selectedClassId)?.name || 'Lớp đã chọn'),
        total,
        present,
        late,
        absent: total - present
      }];
    }

    if (viewMode === 'grade') {
      const grades: Record<string, StatsRow> = {};
      students.forEach(s => {
        const className = classes.find(c => c.id === s.classId)?.name || 'Khác';
        const gradeMatch = className.match(/^\d+/);
        const grade = gradeMatch ? `Khối ${gradeMatch[0]}` : 'Khác';
        
        if (!grades[grade]) grades[grade] = { name: grade, total: 0, present: 0, late: 0, absent: 0 };
        grades[grade].total++;
        
        const att = attendance.find(a => a.studentId === s.id);
        if (att) {
          grades[grade].present++;
          if (att.status === 'late') grades[grade].late++;
        } else {
          grades[grade].absent++;
        }
      });
      return Object.values(grades).sort((a, b) => a.name.localeCompare(b.name));
    }

    // mode === 'class'
    const classStats: Record<string, StatsRow> = {};
    students.forEach(s => {
      const classObj = classes.find(c => c.id === s.classId);
      const className = classObj?.name || 'Chưa phân lớp';
      
      if (!classStats[className]) classStats[className] = { name: className, total: 0, present: 0, late: 0, absent: 0 };
      classStats[className].total++;
      
      const att = attendance.find(a => a.studentId === s.id);
      if (att) {
        classStats[className].present++;
        if (att.status === 'late') classStats[className].late++;
      } else {
        classStats[className].absent++;
      }
    });
    return Object.values(classStats)
      .filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name));
  };

  const calculateLeaderboard = (): ClassConductScore[] => {
    const now = new Date();
    const firstDayOfYear = new Date(now.getFullYear(), 0, 1);
    const pastDaysOfYear = (now.getTime() - firstDayOfYear.getTime()) / 86400000;
    const weekNum = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
    const currentWeekId = `${now.getFullYear()}-W${weekNum.toString().padStart(2, '0')}`;

    const weekRecords = conductRecords.filter(r => r.periodId === currentWeekId);

    return classes.map(cls => {
      const clsRecords = weekRecords.filter(r => r.classId === cls.id);
      const totalBonus = clsRecords.filter(r => r.type === 'bonus').reduce((acc, r) => acc + r.points, 0);
      const totalPenalty = clsRecords.filter(r => r.type === 'penalty').reduce((acc, r) => acc + r.points, 0);
      const finalScore = 100 + totalBonus - totalPenalty;
      
      return {
        classId: cls.id,
        className: cls.name,
        baseScore: 100,
        totalBonus,
        totalPenalty,
        finalScore,
        rank: getConductRank(finalScore - 100 + 14)
      };
    }).sort((a, b) => b.finalScore - a.finalScore);
  };

  const handleExportExcel = () => {
    setExporting(true);
    try {
      const conductScores = calculateLeaderboard();
      exportAttendanceToExcel({ students, attendance, classes, conductScores, conductRecords });
    } catch (error) {
      console.error("Export Error:", error);
    } finally {
      setExporting(false);
    }
  };

  const stats = getStats();
  const summary = stats.reduce((acc, curr) => ({
    total: acc.total + curr.total,
    present: acc.present + curr.present,
    late: acc.late + curr.late,
    absent: acc.absent + curr.absent
  }), { total: 0, present: 0, late: 0, absent: 0 });

  const pieData = [
    { name: 'Đúng giờ', value: summary.present - summary.late, color: '#10b981' },
    { name: 'Đi muộn', value: summary.late, color: '#f59e0b' },
    { name: 'Vắng mặt', value: summary.absent, color: '#ef4444' },
  ].filter(d => d.value > 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tighter">
            Báo cáo {selectedClassId === 'all' ? 'Toàn trường' : `Lớp ${selectedClassInfo?.name || ''}`}
          </h2>
          <p className="text-[10px] font-mono text-slate-400 uppercase tracking-[0.3em] font-black mt-1">Hệ thống Báo cáo Yên Thành 3 • {format(new Date(), 'dd/MM/yyyy')}</p>
          
          {/* Quick Context Switcher */}
          <div className="flex bg-slate-100 p-1 rounded-xl mt-6 w-fit border border-slate-200 shadow-inner">
            <button 
              onClick={() => onSelectClass?.('all')}
              className={cn(
                "px-6 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all",
                selectedClassId === 'all' 
                  ? "bg-white text-indigo-600 shadow-sm" 
                  : "text-slate-400 hover:text-slate-600"
              )}
            >
              Tất cả Lớp
            </button>
            <button 
              onClick={() => {
                if (selectedClassId === 'all' && globalClasses.length > 0) {
                  onSelectClass?.(globalClasses[0].id);
                }
              }}
              className={cn(
                "px-6 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all",
                selectedClassId !== 'all' 
                  ? "bg-white text-indigo-600 shadow-sm" 
                  : "text-slate-400 hover:text-slate-600"
              )}
            >
              Từng Lớp
            </button>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-4">
          {(userProfile?.role === 'board' || userProfile?.permissions?.canAccessStats === 'export') && (
            <button 
              onClick={handleExportExcel}
              disabled={exporting}
              className={cn(
                "px-8 py-3.5 bg-emerald-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl shadow-emerald-200 flex items-center justify-center gap-3 active:scale-95",
                exporting ? "opacity-50 cursor-not-allowed" : "hover:bg-emerald-700 hover:-translate-y-0.5"
              )}
            >
               {exporting ? (
                 <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
               ) : (
                 <FileSpreadsheet className="w-5 h-5 text-emerald-200" />
               )}
               {exporting ? 'Đang xuất...' : 'Xuất Báo cáo Excel'}
            </button>
          )}

          <div className={cn(
            "px-6 py-3 rounded-2xl border flex items-center gap-3 shadow-sm bg-white",
            isPastDeadline ? "border-emerald-100 text-emerald-700" : "border-indigo-100 text-indigo-700"
          )}>
            <Clock className="w-5 h-5" />
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest leading-none mb-1">
                {isPastDeadline ? 'Báo cáo đã chốt' : 'Đang điểm danh'}
              </p>
              <p className="text-xs font-black uppercase tracking-tighter text-slate-900">
                Deadline: {reportTime ? format(reportTime, 'HH:mm') : '--:--'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {[
          { label: 'Tổng số HS', value: summary.total, icon: Users, color: 'text-slate-900', bg: 'bg-slate-100' },
          { label: 'Hiện diện', value: summary.present, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-100' },
          { label: 'Đi muộn', value: summary.late, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-100' },
          { label: 'Vắng mặt', value: summary.absent, icon: UserX, color: 'text-rose-600', bg: 'bg-rose-100' },
        ].map((item, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1, duration: 0.8, ease: "circOut" }}
            className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 flex items-center gap-5 hover:scale-[1.02] transition-transform"
          >
            <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center", item.bg)}>
              <item.icon className={cn("w-7 h-7", item.color)} />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{item.label}</p>
              <h3 className={cn("text-3xl font-black tracking-tighter", item.color)}>{item.value}</h3>
            </div>
          </motion.div>
        ))}
      </div>


      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Historical Analysis Chart */}
          <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-2xl shadow-slate-200/40 p-8 md:p-10 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none group-hover:opacity-10 transition-opacity">
              <TrendingUp className="w-48 h-48 text-indigo-600" />
            </div>
            
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-6 relative z-10">
              <div>
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight flex items-center gap-4">
                  Phân tích Chuyên cần
                </h3>
                <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-black">Biểu đồ sự cố & hiện diện theo {filter.toLowerCase()}</p>
              </div>
              <div className="flex gap-1.5 bg-slate-50 p-1 rounded-xl shadow-inner shrink-0">
                {['Tuần', 'Tháng', 'Kỳ'].map((t) => (
                  <button 
                    key={t}
                    onClick={() => setFilter(t as any)}
                    className={cn(
                    "px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                    filter === t 
                      ? "bg-slate-900 text-white shadow-lg" 
                      : "text-slate-400 hover:text-slate-600"
                  )}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
            
            <div className="h-[300px] w-full relative z-10">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 'bold' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 'bold' }} />
                  <ReTooltip />
                  <Area type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={4} fill="url(#colorCount)" />
                  <Area type="monotone" dataKey="late" stroke="#f59e0b" strokeWidth={2} fill="transparent" strokeDasharray="5 5" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-2xl shadow-slate-200/40 p-6 md:p-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-center justify-center">
                <BarChart3 className="w-6 h-6 text-indigo-600" />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Chi tiết báo cáo</h3>
                <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-black">Phân tích theo {viewMode === 'all' ? 'Toàn trường' : viewMode === 'grade' ? 'Khối học' : 'Lớp học'}</p>
              </div>
            </div>
            
            <div className="flex gap-2 bg-slate-100 p-1 rounded-xl overflow-x-auto no-scrollbar">
              <button 
                onClick={() => setViewMode('all')}
                className={cn("px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap", viewMode === 'all' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600")}
              >Toàn trường</button>
              <button 
                onClick={() => setViewMode('grade')}
                className={cn("px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap", viewMode === 'grade' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600")}
              >Theo khối</button>
              <button 
                onClick={() => setViewMode('class')}
                className={cn("px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap", viewMode === 'class' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600")}
              >Theo lớp</button>
            </div>
          </div>

          {viewMode === 'class' && (
            <div className="relative mb-6">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                placeholder="Tìm kiếm lớp..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-12 pr-4 py-3 text-sm font-black uppercase tracking-widest placeholder:text-slate-300 focus:border-indigo-500 outline-none transition-all"
              />
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left font-sans">
              <thead>
                <tr className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-black border-b border-slate-100">
                  <th className="pb-4 pl-4 font-black">Đối tượng</th>
                  <th className="pb-4 font-black text-center">Tổng</th>
                  <th className="pb-4 font-black text-center text-emerald-600">Có mặt</th>
                  <th className="pb-4 font-black text-center text-amber-500">Muộn</th>
                  <th className="pb-4 font-black text-center text-rose-500">Vắng</th>
                  <th className="pb-4 font-black text-right pr-4">Tỉ lệ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {stats.map((row, i) => (
                  <motion.tr 
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.05 }}
                    className="group hover:bg-slate-50/50 transition-all"
                  >
                    <td className="py-5 pl-4">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center",
                          viewMode === 'all' ? "bg-indigo-100 text-indigo-700" : viewMode === 'grade' ? "bg-cyan-100 text-cyan-700" : "bg-slate-100 text-slate-600"
                        )}>
                          {viewMode === 'all' ? <Building2 className="w-4 h-4" /> : viewMode === 'grade' ? <GraduationCap className="w-4 h-4" /> : row.name[0]}
                        </div>
                        <span className="text-xs font-black text-slate-900 uppercase tracking-tight">{row.name}</span>
                      </div>
                    </td>
                    <td className="py-5 text-center font-black text-xs text-slate-500">{row.total}</td>
                    <td className="py-5 text-center font-black text-xs text-emerald-600">{row.present}</td>
                    <td className="py-5 text-center font-black text-xs text-amber-500">{row.late}</td>
                    <td className="py-5 text-center font-black text-xs text-rose-500">{row.absent}</td>
                    <td className="py-5 text-right pr-4">
                      <div className="inline-flex items-center gap-2">
                        <span className="text-[10px] font-black text-indigo-600">{((row.present / row.total) * 100).toFixed(0)}%</span>
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${(row.present / row.total) * 100}%` }}
                            transition={{ duration: 1, ease: "circOut" }}
                            className="h-full bg-indigo-500 rounded-full" 
                          />
                        </div>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>
      </div>

      <div className="space-y-6">
          <div className="bg-slate-900 rounded-[2.5rem] p-8 md:p-10 text-white relative overflow-hidden shadow-2xl">
            <div className="absolute inset-0 tech-grid opacity-10" />
            <div className="flex items-center gap-4 mb-8 relative z-10">
              <div className="w-12 h-12 bg-white/10 border border-white/10 rounded-2xl flex items-center justify-center">
                <PieChart className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <h3 className="text-xl font-black uppercase tracking-tight">Cơ cấu Trạng thái</h3>
                <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-black">Phân bổ chi tiết</p>
              </div>
            </div>

            <div className="h-[250px] relative z-10">
               <ResponsiveContainer width="100%" height="100%">
                 <RePieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <ReTooltip 
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          return (
                            <div className="bg-slate-800 border border-white/10 p-4 rounded-xl shadow-2xl">
                              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{payload[0].name}</p>
                              <p className="text-lg font-black text-white">{payload[0].value} HS</p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                 </RePieChart>
               </ResponsiveContainer>
               <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <p className="text-3xl font-black tracking-tighter leading-none mb-1">
                    {summary.total > 0 ? ((summary.present / summary.total) * 100).toFixed(0) : 0}%
                  </p>
                  <p className="text-[8px] font-mono text-slate-400 uppercase tracking-widest font-black">Hiện diện</p>
               </div>
            </div>

            <div className="space-y-3 mt-4 relative z-10">
              {pieData.map((item, i) => (
                <div key={i} className="flex items-center justify-between text-[11px] font-black uppercase tracking-tight">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-300">{item.name}</span>
                  </div>
                  <span>{item.value} HS</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
