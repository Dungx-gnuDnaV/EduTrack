import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, orderBy, updateDoc, doc, setDoc, getDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Alert, SystemSettings, Student } from '../../types';
import { motion } from 'motion/react';
import { Bell, Settings, AlertTriangle, CheckCircle2, Clock, X, Save, Zap, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../../lib/utils';

const defaultSettings: SystemSettings = {
  lateThresholdMinutes: 15,
  notifyParentsOnLate: true,
  notifyParentsOnAbsent: true,
  adminEmail: 'admin@school.edu'
};

export function AlertsManager() {
  const [activeTab, setActiveTab] = useState<'alerts' | 'settings' | 'reminders'>('alerts');
  const [alerts, setAlerts] = useState<(Alert & { studentName?: string })[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [studentsNeedReminders, setStudentsNeedReminders] = useState<{ student: Student, issue: string, count: number }[]>([]);
  const [sendingReminderId, setSendingReminderId] = useState<string | null>(null);

  // Function to simulate real-time attendance alerts
  const simulateAttendance = async (status: 'on-time' | 'late') => {
    try {
      const studentsSnap = await getDocs(query(collection(db, 'students')));
      if (studentsSnap.empty) return;
      const randomStudent = studentsSnap.docs[Math.floor(Math.random() * studentsSnap.size)];
      
      const now = new Date();
      const type = status === 'late' ? 'late' : 'present';
      const message = status === 'late' 
        ? `đến trường muộn lúc ${now.toLocaleTimeString()}`
        : `đã có mặt lúc ${now.toLocaleTimeString()}`;

      await addDoc(collection(db, 'alerts'), {
        type,
        studentId: randomStudent.id,
        message,
        timestamp: serverTimestamp(),
        status: 'unread'
      });
      fetchData(); // reload
    } catch(e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch settings
      const settingsSnap = await getDoc(doc(db, 'system', 'settings'));
      if (settingsSnap.exists()) {
        setSettings(settingsSnap.data() as SystemSettings);
      }

      // Fetch alerts (only 'late' and 'present' based on user request)
      const alertsQ = query(collection(db, 'alerts'), orderBy('timestamp', 'desc'));
      const alertsSnap = await getDocs(alertsQ);
      const alertsData = alertsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Alert));

      // Fetch students for names
      const studentsSnap = await getDocs(collection(db, 'students'));
      const studentMap = studentsSnap.docs.reduce((acc, d) => {
        acc[d.id] = d.data().name;
        return acc;
      }, {} as Record<string, string>);

      setAlerts(alertsData
        .filter(a => ['late', 'present', 'bonus', 'violation'].includes(a.type))
        .map(a => ({ ...a, studentName: studentMap[a.studentId] || a.studentId === 'all' ? (a as any).studentName : 'Unknown' }))
      );

      // Calculate students who need reminders
      const reminderStudents: { student: Student, issue: string, count: number }[] = [];
      const studentsList = studentsSnap.docs.map(d => ({ ...d.data(), id: d.id } as Student));
      
      studentsList.forEach(s => {
        const studentAlerts = alertsData.filter(a => a.studentId === s.id && a.type === 'late');
        if (studentAlerts.length >= 3) {
           reminderStudents.push({
             student: s,
             issue: 'Đi muộn nhiều lần',
             count: studentAlerts.length
           });
        }
      });
      setStudentsNeedReminders(reminderStudents);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'system', 'settings'), settings);
      alert('Settings saved successfully. Configuration updated.');
    } catch (e) {
      console.error(e);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'alerts', id), { status: 'read' });
      setAlerts(alerts.map(a => a.id === id ? { ...a, status: 'read' } : a));
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tighter bg-gradient-to-r from-rose-500 to-orange-600 bg-clip-text text-transparent">Cảnh báo hệ thống</h2>
          <p className="text-[10px] font-mono text-slate-400 uppercase tracking-[0.2em] mt-1 font-bold">Hệ thống thông báo tự động</p>
        </div>
        <div className="flex flex-wrap gap-3">
           <button onClick={() => simulateAttendance('on-time')} className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-emerald-600 text-[10px] font-bold uppercase tracking-widest hover:border-emerald-300 transition-all shadow-sm active:scale-95">Giả lập Đúng giờ</button>
           <button onClick={() => simulateAttendance('late')} className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-rose-600 text-[10px] font-bold uppercase tracking-widest hover:border-rose-300 transition-all shadow-sm active:scale-95">Giả lập Đi muộn</button>
        </div>
      </div>

      <div className="flex gap-4 border-b border-slate-200 pb-px">
        <button 
          onClick={() => setActiveTab('alerts')}
          className={`pb-4 px-4 text-sm font-bold uppercase tracking-widest transition-colors relative ${activeTab === 'alerts' ? 'text-rose-600' : 'text-slate-400 hover:text-slate-600'}`}
        >
          Danh sách cảnh báo
          {activeTab === 'alerts' && <motion.div layoutId="alertTab" className="absolute bottom-[-1px] left-0 right-0 h-0.5 bg-rose-600 shadow-[0_4px_6px_rgba(244,63,94,0.3)]" />}
        </button>
        <button 
          onClick={() => setActiveTab('settings')}
          className={`pb-4 px-4 text-sm font-bold uppercase tracking-widest transition-colors relative ${activeTab === 'settings' ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
        >
          Cấu hình thông báo
          {activeTab === 'settings' && <motion.div layoutId="alertTab" className="absolute bottom-[-1px] left-0 right-0 h-0.5 bg-indigo-600 shadow-[0_4px_6px_rgba(79,70,229,0.3)]" />}
        </button>
        <button 
          onClick={() => setActiveTab('reminders')}
          className={`pb-4 px-4 text-sm font-bold uppercase tracking-widest transition-colors relative ${activeTab === 'reminders' ? 'text-amber-600' : 'text-slate-400 hover:text-slate-600'}`}
        >
          Nhắc nhở
          {activeTab === 'reminders' && <motion.div layoutId="alertTab" className="absolute bottom-[-1px] left-0 right-0 h-0.5 bg-amber-600 shadow-[0_4px_6px_rgba(245,158,11,0.3)]" />}
        </button>
      </div>

      {activeTab === 'reminders' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          <div className="bg-amber-50 border border-amber-100 p-6 rounded-2xl flex items-center gap-4">
             <AlertTriangle className="w-8 h-8 text-amber-600" />
             <div>
                <h4 className="font-black text-amber-900 uppercase tracking-tight">Hệ thống nhắc nhở thông minh</h4>
                <p className="text-sm text-amber-700">Tự động gợi ý gửi thông báo cho phụ huynh khi học sinh có dấu hiệu chuyên cần thấp (ví dụ: đi muộn {`>3`} lần/tháng).</p>
             </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             {loading ? (
                <div className="col-span-full py-10 text-center text-slate-300 font-mono text-xs uppercase animate-pulse">Đang rà soát dữ liệu chuyên cần...</div>
             ) : studentsNeedReminders.length === 0 ? (
                <div className="col-span-full py-20 text-center border-2 border-dashed border-slate-100 rounded-3xl">
                   <Zap className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                   <p className="text-slate-400 font-mono text-[10px] uppercase font-black tracking-widest">Hiện tại tất cả học sinh đều đạt chỉ số chuyên cần tối ưu</p>
                </div>
             ) : studentsNeedReminders.map(({ student, issue, count }) => (
                <motion.div key={student.id} className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                   <div className="flex items-center gap-4 mb-4">
                      <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-900 font-black">
                        {student.name[0]}
                      </div>
                      <div>
                         <h5 className="font-black text-slate-900 uppercase tracking-tight">{student.name}</h5>
                         <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold">Lớp: {student.classId}</p>
                      </div>
                   </div>
                   <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl mb-4">
                      <p className="text-xs text-slate-600">
                         <span className="font-black text-amber-600 uppercase">Cảnh báo:</span> {issue} (<span className="font-bold">{count} lần</span>)
                      </p>
                   </div>
                   <button 
                      onClick={async () => {
                        setSendingReminderId(student.id);
                        // Simulate sending notification
                        await new Promise(r => setTimeout(r, 1500));
                        alert(`Đã gửi nhắc nhở tới phụ huynh của ${student.name} via ${student.parentContact || 'Email/SMS'}`);
                        setSendingReminderId(null);
                        setStudentsNeedReminders(prev => prev.filter(s => s.student.id !== student.id));
                      }}
                      disabled={sendingReminderId === student.id}
                      className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-amber-200 transition-all flex items-center justify-center gap-2 group disabled:opacity-50"
                   >
                      {sendingReminderId === student.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 group-hover:scale-110" />}
                      Gửi nhắc nhở ngay
                   </button>
                </motion.div>
             ))}
          </div>
        </motion.div>
      )}

      {activeTab === 'alerts' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          {loading ? (
             <div className="py-20 text-center text-slate-300 font-mono text-xs uppercase tracking-[0.5em] animate-pulse">Đang nạp dữ liệu...</div>
          ) : alerts.length === 0 ? (
             <div className="py-20 text-center text-emerald-600 font-mono text-xs uppercase tracking-[0.5em] font-bold">Không có cảnh báo. Mọi thứ ổn định.</div>
          ) : alerts.map(alert => (
            <motion.div key={alert.id} className={`p-6 rounded-2xl border ${alert.status === 'unread' ? 
              (alert.type === 'late' || alert.type === 'violation' ? 'bg-rose-50 border-rose-100' : 
               alert.type === 'bonus' ? 'bg-amber-50 border-amber-100' : 'bg-emerald-50 border-emerald-100') 
              : 'bg-white border-slate-100'} flex items-start gap-4 transition-all shadow-sm hover:shadow-md`}>
              <div className={`mt-1 ${alert.status === 'unread' ? 
                (alert.type === 'late' || alert.type === 'violation' ? 'text-rose-600' : 
                 alert.type === 'bonus' ? 'text-amber-500' : 'text-emerald-600') 
                : 'text-slate-400'}`}>
                {alert.type === 'late' || alert.type === 'violation' ? <AlertTriangle className="w-5 h-5" /> : 
                 alert.type === 'bonus' ? <Zap className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h4 className={`font-black uppercase tracking-tight ${alert.status === 'unread' ? 'text-slate-900' : 'text-slate-500'}`}>
                    {alert.type === 'late' && 'Đi Muộn'}
                    {alert.type === 'present' && 'Có Mặt Đúng Giờ'}
                    {alert.type === 'bonus' && 'Khen Thưởng'}
                    {alert.type === 'violation' && 'Vi Phạm'}
                  </h4>
                  <span className="text-[10px] font-mono text-slate-400 font-bold">
                    {alert.timestamp?.toDate ? format(alert.timestamp.toDate(), 'HH:mm - MMM dd, yyyy') : 'Unknown'}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-1">
                  <span className="font-black text-slate-900 uppercase">{(alert as any).studentName || 'Học sinh'}</span> {alert.message}
                </p>
                {alert.status === 'unread' && (
                  <div className="mt-4 flex gap-3">
                    <button onClick={() => markAsRead(alert.id)} className={cn(
                      "px-4 py-2 text-white text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all shadow-sm",
                      alert.type === 'present' || alert.type === 'bonus' ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                    )}>Xác nhận</button>
                    {(alert.type === 'late' || alert.type === 'violation') && settings.notifyParentsOnLate && (
                       <button className="px-4 py-2 bg-slate-100 text-slate-400 text-[10px] font-bold uppercase tracking-widest rounded-lg border border-slate-200 opacity-50 cursor-not-allowed">Đã gửi tin nhắn Phụ Huynh</button>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}

      {activeTab === 'settings' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl">
          <form onSubmit={saveSettings} className="glass-card p-8 rounded-3xl border-t-indigo-600 border-t-2 space-y-8 shadow-sm">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center">
                <Settings className="w-6 h-6 text-indigo-600" />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter">Cấu hình thông báo</h3>
                <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold">Thiết lập ngưỡng và tin nhắn tự động</p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-3">
                <label className="text-[10px] font-mono uppercase font-bold text-slate-400 block tracking-widest pl-1">Điểm danh trễ sau (phút)</label>
                <div className="flex items-center gap-4">
                  <input 
                    type="number" 
                    className="w-32 bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-900 text-xl font-black font-mono focus:border-indigo-500 outline-none text-center shadow-sm" 
                    value={settings.lateThresholdMinutes} 
                    onChange={e => setSettings({...settings, lateThresholdMinutes: Number(e.target.value)})}
                  />
                  <span className="text-sm font-bold text-slate-400 uppercase">phút kể từ lúc vào học</span>
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-mono uppercase font-bold text-slate-400 block tracking-widest pl-1">Email quản lý trung tâm</label>
                <input 
                  type="email" 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-900 focus:border-indigo-500 outline-none shadow-sm" 
                  value={settings.adminEmail} 
                  onChange={e => setSettings({...settings, adminEmail: e.target.value})}
                />
              </div>

              <div className="pt-4 space-y-4">
                <label className="flex items-center gap-4 p-4 bg-slate-50 border border-slate-100 rounded-xl cursor-pointer hover:bg-white hover:border-indigo-200 transition-all shadow-sm group">
                  <input 
                    type="checkbox" 
                    className="w-5 h-5 accent-indigo-600" 
                    checked={settings.notifyParentsOnLate}
                    onChange={e => setSettings({...settings, notifyParentsOnLate: e.target.checked})}
                  />
                  <div>
                    <p className="text-sm font-black text-slate-900 uppercase tracking-tight group-hover:text-indigo-600 transition-colors">Tự động nhắn tin khi học sinh đi muộn</p>
                    <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mt-1 font-bold">Gửi SMS hoặc Zalo cho phụ huynh</p>
                  </div>
                </label>

                <label className="flex items-center gap-4 p-4 bg-slate-50 border border-slate-100 rounded-xl cursor-pointer hover:bg-white hover:border-indigo-200 transition-all shadow-sm group">
                  <input 
                    type="checkbox" 
                    className="w-5 h-5 accent-indigo-600" 
                    checked={settings.notifyParentsOnAbsent}
                    onChange={e => setSettings({...settings, notifyParentsOnAbsent: e.target.checked})}
                  />
                  <div>
                    <p className="text-sm font-black text-slate-900 uppercase tracking-tight group-hover:text-indigo-600 transition-colors">Tự động nhắn tin khi học sinh nghỉ không phép</p>
                    <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mt-1 font-bold">Gửi thông báo lúc 10h sáng hàng ngày</p>
                  </div>
                </label>

                <label className="flex items-center gap-4 p-4 bg-slate-50 border border-slate-100 rounded-xl cursor-pointer hover:bg-white hover:border-indigo-200 transition-all shadow-sm group">
                  <input 
                    type="checkbox" 
                    className="w-5 h-5 accent-indigo-600" 
                    defaultChecked={true}
                  />
                  <div>
                    <p className="text-sm font-black text-slate-900 uppercase tracking-tight group-hover:text-indigo-600 transition-colors">Nhắc nhở trước giờ học cho học sinh</p>
                    <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mt-1 font-bold">Gửi tin nhắn 15 phút trước khi bắt đầu tiết học</p>
                  </div>
                </label>

                <label className="flex items-center gap-4 p-4 bg-slate-50 border border-slate-100 rounded-xl cursor-pointer hover:bg-white hover:border-indigo-200 transition-all shadow-sm group">
                  <input 
                    type="checkbox" 
                    className="w-5 h-5 accent-indigo-600" 
                    defaultChecked={true}
                  />
                  <div>
                    <p className="text-sm font-black text-slate-900 uppercase tracking-tight group-hover:text-indigo-600 transition-colors">Báo cáo chuyên cần định kỳ</p>
                    <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mt-1 font-bold">Gửi báo cáo tổng hợp hàng tuần cho Giáo viên/Phụ huynh</p>
                  </div>
                </label>
              </div>
            </div>

            <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-xl font-black uppercase text-[10px] tracking-widest shadow-lg hover:bg-indigo-700 transition-all flex items-center justify-center gap-2">
              <Save className="w-4 h-4" /> Lưu cấu hình
            </button>
          </form>
        </motion.div>
      )}
    </div>
  );
}
