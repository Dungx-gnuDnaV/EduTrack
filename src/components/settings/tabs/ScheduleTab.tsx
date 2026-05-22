import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../../../lib/firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { Clock, Sun, SunDim, Save } from 'lucide-react';
import { cn } from '../../../lib/utils';

const DAYS = [
  { id: 'mon', label: 'Thứ Hai' },
  { id: 'tue', label: 'Thứ Ba' },
  { id: 'wed', label: 'Thứ Tư' },
  { id: 'thu', label: 'Thứ Năm' },
  { id: 'fri', label: 'Thứ Sáu' },
  { id: 'sat', label: 'Thứ Bảy' },
  { id: 'sun', label: 'Chủ Nhật' },
];

const DEFAULT_SCHEDULE = {
  mon: { morning: '07:30', afternoon: '13:30', enabled: true },
  tue: { morning: '07:30', afternoon: '13:30', enabled: true },
  wed: { morning: '07:30', afternoon: '13:30', enabled: true },
  thu: { morning: '07:30', afternoon: '13:30', enabled: true },
  fri: { morning: '07:30', afternoon: '13:30', enabled: true },
  sat: { morning: '07:30', afternoon: '13:30', enabled: true },
  sun: { morning: '07:30', afternoon: '13:30', enabled: false },
};

export function ScheduleTab({ setMessage, readonly = false }: { setMessage: (msg: any) => void, readonly?: boolean }) {
  const [schedule, setSchedule] = useState<any>(DEFAULT_SCHEDULE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'schedule'), (snap) => {
      if (snap.exists()) setSchedule(snap.data());
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const saveSettings = async () => {
    if (readonly) return;
    setSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'schedule'), schedule);
      setMessage({ type: 'success', text: 'Đã lưu thời khóa biểu!' });
    } catch (err) { handleFirestoreError(err, OperationType.WRITE, 'settings/schedule'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="flex justify-center p-20 animate-pulse text-slate-300 uppercase font-black text-[10px] tracking-widest">Đang tải...</div>;

  return (
    <div className="bg-white border rounded-[2.5rem] p-8 shadow-xl space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-lg font-black uppercase flex items-center gap-2"><Clock className="w-5 h-5"/> Giờ học chính thức</h3>
        {!readonly && (
          <button onClick={saveSettings} disabled={saving} className="flex items-center gap-2 px-6 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 transition-colors">
            <Save className="w-3 h-3"/> {saving ? '...' : 'Lưu'}
          </button>
        )}
      </div>
      {DAYS.map((day) => (
        <div key={day.id} className={cn("flex flex-col md:grid md:grid-cols-[1fr_100px_150px_150px] gap-4 items-center p-4 bg-slate-50/50 rounded-2xl transition-all", !schedule[day.id]?.enabled && "opacity-40 grayscale")}>
          <span className="text-xs font-black text-slate-700 uppercase">{day.label}</span>
          <button 
            disabled={readonly}
            onClick={() => !readonly && setSchedule((p: any) => ({ ...p, [day.id]: { ...p[day.id], enabled: !p[day.id].enabled } }))} 
            className={cn("w-12 h-7 rounded-full relative transition-all", schedule[day.id]?.enabled ? "bg-emerald-500" : "bg-slate-300", readonly && "cursor-default")}
          >
            <div className={cn("absolute top-1 left-1 w-5 h-5 bg-white rounded-full transition-all", schedule[day.id]?.enabled ? "translate-x-5" : "translate-x-0")} />
          </button>
          <div className="relative w-full">
            <Sun className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-amber-500 z-10" />
            <input 
              type="time" 
              disabled={readonly || !schedule[day.id]?.enabled} 
              value={schedule[day.id]?.morning} 
              onChange={(e) => !readonly && setSchedule((p: any) => ({ ...p, [day.id]: { ...p[day.id], morning: e.target.value } }))} 
              className="w-full bg-white border rounded-xl pl-10 pr-4 py-2.5 text-xs font-black disabled:bg-slate-50" 
            />
          </div>
          <div className="relative w-full">
            <SunDim className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-indigo-400 z-10" />
            <input 
              type="time" 
              disabled={readonly || !schedule[day.id]?.enabled} 
              value={schedule[day.id]?.afternoon} 
              onChange={(e) => !readonly && setSchedule((p: any) => ({ ...p, [day.id]: { ...p[day.id], afternoon: e.target.value } }))} 
              className="w-full bg-white border rounded-xl pl-10 pr-4 py-2.5 text-xs font-black disabled:bg-slate-50" 
            />
          </div>
        </div>
      ))}
    </div>
  );
}
