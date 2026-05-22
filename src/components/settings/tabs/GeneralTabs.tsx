import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../../../lib/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { Save, Activity, Zap, CheckCircle2, LayoutDashboard, Edit2 } from 'lucide-react';
import { cn } from '../../../lib/utils';

export function CountdownTab({ setMessage }: { setMessage: (msg: any) => void }) {
  const [config, setConfig] = useState<any>({
    title: '',
    subtitle: '',
    targetDate: new Date().toISOString(),
    isVisible: false,
    themeColor: '#4f46e5',
    accentColor: '#4338ca',
    bgColor: '#ffffff',
    bgOpacity: 0.4,
    bgImageOpacity: 1,
    position: 'right',
    size: 'md',
    showStatus: true,
    statusText: '',
    glowIntensity: 0.5,
    labels: { days: 'NGÀY', hours: 'GIỜ', mins: 'PHÚT', secs: 'GIÂY' }
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return onSnapshot(doc(db, 'home_countdown', 'global'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setConfig((prev: any) => ({ ...prev, ...data }));
      }
    });
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, 'home_countdown', 'global'), { ...config, updatedAt: serverTimestamp() });
      setMessage({ type: 'success', text: 'Đã lưu cấu hình bộ đếm!' });
    } catch (err) { handleFirestoreError(err, OperationType.WRITE, 'countdown'); }
    finally { setSaving(false); }
  };

  const targetValue = (config.targetDate || '').substring(0, 16);

  return (
    <div className="bg-white border rounded-[2.5rem] p-10 shadow-xl max-w-2xl space-y-8 animate-in fade-in duration-500 max-h-[80vh] overflow-y-auto overflow-x-hidden">
      <div className="flex items-center justify-between sticky top-0 bg-white/80 backdrop-blur-md z-20 pb-4 border-b -mx-4 px-4">
         <h3 className="text-xl font-black uppercase flex items-center gap-3"><Activity className="w-6 h-6 text-indigo-600"/> Cấu hình Bộ đếm ngược</h3>
         <button onClick={save} disabled={saving} className="px-6 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase hover:bg-indigo-600 transition-colors flex items-center gap-2">
           <Save className="w-4 h-4"/>
           {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
         </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
        <label className="block space-y-2">
          <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Tiêu đề trên</span>
          <input type="text" value={config.subtitle || ''} onChange={e => setConfig((p: any) => ({ ...p, subtitle: e.target.value }))} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600 transition-all" />
        </label>
        <label className="block space-y-2">
          <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Tiêu đề chính</span>
          <input type="text" value={config.title || ''} onChange={e => setConfig((p: any) => ({ ...p, title: e.target.value }))} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600 transition-all" />
        </label>
        <label className="block space-y-2">
          <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Ngày kết thúc</span>
          <input type="datetime-local" value={targetValue} onChange={e => setConfig((p: any) => ({ ...p, targetDate: e.target.value }))} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600 transition-all" />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-2">
            <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Màu chủ đạo</span>
            <input type="color" value={config.themeColor || '#4f46e5'} onChange={e => setConfig((p: any) => ({ ...p, themeColor: e.target.value }))} className="w-full h-12 p-1 bg-slate-50 border border-slate-100 rounded-2xl cursor-pointer" />
          </label>
          <label className="block space-y-2">
            <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Màu nhấn (Highlight)</span>
            <input type="color" value={config.accentColor || '#4338ca'} onChange={e => setConfig((p: any) => ({ ...p, accentColor: e.target.value }))} className="w-full h-12 p-1 bg-slate-50 border border-slate-100 rounded-2xl cursor-pointer" />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <label className="block space-y-2">
          <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Kích thước</span>
          <select value={config.size || 'md'} onChange={e => setConfig((p: any) => ({ ...p, size: e.target.value }))} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600">
            <option value="sm">Nhỏ</option>
            <option value="md">Trung bình</option>
            <option value="lg">Lớn</option>
          </select>
        </label>
        <label className="block space-y-2">
          <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Vị trí hiển thị</span>
          <select value={config.position || 'right'} onChange={e => setConfig((p: any) => ({ ...p, position: e.target.value }))} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600">
            <option value="left">Bên trái</option>
            <option value="right">Bên phải</option>
            <option value="center">Giữa</option>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="flex justify-between items-center px-1">
            <span className="text-[10px] font-black text-slate-400 uppercase">Độ rõ ảnh nền</span>
            <span className="text-[10px] font-black text-indigo-600">{Math.round((config.bgImageOpacity ?? 1) * 100)}%</span>
          </div>
          <input type="range" min="0" max="1" step="0.1" value={config.bgImageOpacity ?? 1} onChange={e => setConfig((p: any) => ({ ...p, bgImageOpacity: parseFloat(e.target.value) }))} className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
        </div>
        <div className="space-y-4">
          <div className="flex justify-between items-center px-1">
            <span className="text-[10px] font-black text-slate-400 uppercase">Độ mờ nền hộp</span>
            <span className="text-[10px] font-black text-indigo-600">{Math.round((config.bgOpacity ?? 0.4) * 100)}%</span>
          </div>
          <input type="range" min="0" max="1" step="0.1" value={config.bgOpacity ?? 0.4} onChange={e => setConfig((p: any) => ({ ...p, bgOpacity: parseFloat(e.target.value) }))} className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {['days', 'hours', 'mins', 'secs'].map((key) => (
          <label key={key} className="block space-y-2">
            <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Nhãn: {key === 'days' ? 'Ngày' : key === 'hours' ? 'Giờ' : key === 'mins' ? 'Phút' : 'Giây'}</span>
            <input type="text" value={config.labels?.[key] || ''} onChange={e => setConfig((p: any) => ({ ...p, labels: { ...p.labels, [key]: e.target.value.toUpperCase() } }))} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600" />
          </label>
        ))}
      </div>

      <div className="space-y-2">
        <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Thông báo trạng thái</span>
        <input type="text" value={config.statusText || ''} onChange={e => setConfig((p: any) => ({ ...p, statusText: e.target.value }))} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
         <div className="flex items-center justify-between p-5 bg-slate-50 rounded-[1.5rem] border border-slate-100">
            <div>
              <p className="text-[10px] font-black uppercase text-slate-900">Hiển thị trạng thái</p>
            </div>
            <button onClick={() => setConfig((p: any) => ({ ...p, showStatus: !p.showStatus }))} className={cn("w-12 h-7 rounded-full relative transition-all", config.showStatus ? "bg-emerald-500" : "bg-slate-300")}>
               <div className={cn("absolute top-1 left-1 w-5 h-5 bg-white rounded-full transition-all", config.showStatus ? "translate-x-5" : "translate-x-0")} />
            </button>
         </div>
         <div className="flex items-center justify-between p-5 bg-slate-50 rounded-[1.5rem] border border-slate-100">
            <div>
              <p className="text-[10px] font-black uppercase text-slate-900">Hiển thị bộ đếm</p>
            </div>
            <button onClick={() => setConfig((p: any) => ({ ...p, isVisible: !p.isVisible }))} className={cn("w-12 h-7 rounded-full relative transition-all", config.isVisible ? "bg-indigo-600" : "bg-slate-300")}>
               <div className={cn("absolute top-1 left-1 w-5 h-5 bg-white rounded-full transition-all", config.isVisible ? "translate-x-5" : "translate-x-0")} />
            </button>
         </div>
      </div>

      <div className="space-y-4 pb-6">
        <div className="flex justify-between items-center px-1">
          <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Cường độ Glow</span>
          <span className="text-[10px] font-black text-indigo-600">{Math.round((config.glowIntensity ?? 0.5) * 100)}%</span>
        </div>
        <input type="range" min="0" max="1" step="0.1" value={config.glowIntensity ?? 0.5} onChange={e => setConfig((p: any) => ({ ...p, glowIntensity: parseFloat(e.target.value) }))} className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
      </div>
    </div>
  );
}

export function NavbarTab({ setMessage }: { setMessage: (msg: any) => void }) {
  const [config, setConfig] = useState<any>({
    label: 'LIÊN HỆ',
    link: '',
    isVisible: false
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return onSnapshot(doc(db, 'home_config', 'navbar_button'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setConfig((prev: any) => ({ ...prev, ...data }));
      }
    });
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, 'home_config', 'navbar_button'), { ...config, updatedAt: serverTimestamp() });
      setMessage({ type: 'success', text: 'Đã lưu cấu hình Nút Navbar!' });
    } catch (err) { handleFirestoreError(err, OperationType.WRITE, 'navbar'); }
    finally { setSaving(false); }
  };

  return (
    <div className="bg-white border rounded-[2.5rem] p-10 shadow-xl max-w-2xl space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
         <h3 className="text-xl font-black uppercase flex items-center gap-3"><Zap className="w-6 h-6 text-indigo-600"/> Cấu hình Nút Navbar</h3>
         <button onClick={save} disabled={saving} className="px-6 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase hover:bg-indigo-600 transition-colors flex items-center gap-2">
           <Save className="w-4 h-4"/>
           {saving ? '...' : 'Lưu cài đặt'}
         </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
        <label className="block space-y-2">
          <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Nhãn nút (Label)</span>
          <input type="text" value={config.label || ''} onChange={e => setConfig((p: any) => ({ ...p, label: e.target.value.toUpperCase() }))} placeholder="VD: LIÊN HỆ" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600" />
        </label>
        <label className="block space-y-2">
          <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Đường dẫn (URL)</span>
          <input type="text" value={config.link || ''} onChange={e => setConfig((p: any) => ({ ...p, link: e.target.value }))} placeholder="https://facebook.com/..." className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600" />
        </label>
      </div>

      <div className="flex items-center justify-between p-5 bg-slate-50 rounded-[1.5rem] border border-slate-100">
        <div>
          <p className="text-[10px] font-black uppercase text-slate-900">Trạng thái hiển thị</p>
          <p className="text-[9px] font-bold text-slate-400 uppercase">Hiển thị hoặc ẩn nút trên Navbar</p>
        </div>
        <button onClick={() => setConfig((p: any) => ({ ...p, isVisible: !p.isVisible }))} className={cn("w-12 h-7 rounded-full relative transition-all", config.isVisible ? "bg-indigo-600" : "bg-slate-300")}>
           <div className={cn("absolute top-1 left-1 w-5 h-5 bg-white rounded-full transition-all", config.isVisible ? "translate-x-5" : "translate-x-0")} />
        </button>
      </div>

      <div className="p-6 bg-indigo-50/50 border border-indigo-100 rounded-3xl">
        <p className="text-[9px] font-black text-indigo-400 uppercase mb-4 text-center">Xem trước kết quả</p>
        <div className="flex justify-center">
          {config.isVisible ? (
            <button className="px-6 py-2.5 bg-slate-900 text-white rounded-full text-[10px] font-black tracking-widest uppercase hover:scale-105 transition-transform shadow-lg shadow-slate-200">
              {config.label || 'CHƯA ĐẶT TÊN'}
            </button>
          ) : (
            <div className="text-slate-400 text-[10px] font-black uppercase italic">Nút đang bị ẩn</div>
          )}
        </div>
      </div>
    </div>
  );
}

export function LayoutTab({ setMessage }: { setMessage: (msg: any) => void }) {
  const [config, setConfig] = useState<any>({
    navbarHeight: 80,
    sidebarWidth: 256
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return onSnapshot(doc(db, 'home_config', 'layout'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setConfig((prev: any) => ({ ...prev, ...data }));
      }
    });
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, 'home_config', 'layout'), { ...config, updatedAt: serverTimestamp() });
      setMessage({ type: 'success', text: 'Đã cập nhật kích thước giao diện!' });
    } catch (err) { handleFirestoreError(err, OperationType.WRITE, 'layout'); }
    finally { setSaving(false); }
  };

  return (
    <div className="bg-white border rounded-[2.5rem] p-10 shadow-xl max-w-2xl space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
         <h3 className="text-xl font-black uppercase flex items-center gap-3">
           <LayoutDashboard className="w-6 h-6 text-indigo-600"/> 
           Chỉnh sửa kích thước
         </h3>
         <button onClick={save} disabled={saving} className="px-6 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase hover:bg-indigo-600 transition-colors flex items-center gap-2">
           <Save className="w-4 h-4"/>
           {saving ? '...' : 'Lưu cài đặt'}
         </button>
      </div>

      <div className="space-y-10 pt-4">
        <div className="space-y-4">
          <div className="flex justify-between items-center px-1">
            <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Chiều cao Thanh điều hướng (Top Bar)</span>
            <span className="text-[10px] font-black text-indigo-600">{config.navbarHeight}px</span>
          </div>
          <input 
            type="range" 
            min="50" 
            max="120" 
            step="1" 
            value={config.navbarHeight || 80} 
            onChange={e => setConfig((p: any) => ({ ...p, navbarHeight: parseInt(e.target.value) }))} 
            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" 
          />
          <div className="flex justify-between text-[8px] font-bold text-slate-300 uppercase tracking-widest px-1">
            <span>Siêu mỏng (50px)</span>
            <span>Mặc định (80px)</span>
            <span>Dày (120px)</span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex justify-between items-center px-1">
            <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Chiều rộng Thanh bên (Sidebar)</span>
            <span className="text-[10px] font-black text-indigo-600">{config.sidebarWidth}px</span>
          </div>
          <input 
            type="range" 
            min="200" 
            max="320" 
            step="1" 
            value={config.sidebarWidth || 256} 
            onChange={e => setConfig((p: any) => ({ ...p, sidebarWidth: parseInt(e.target.value) }))} 
            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" 
          />
          <div className="flex justify-between text-[8px] font-bold text-slate-300 uppercase tracking-widest px-1">
            <span>Gọn (200px)</span>
            <span>Mặc định (256px)</span>
            <span>Rộng (320px)</span>
          </div>
        </div>
      </div>

      <div className="p-6 bg-slate-50 border border-slate-100 rounded-3xl">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full" />
          <p className="text-[10px] font-bold text-slate-500 leading-relaxed uppercase tracking-tight">
            Mẹo: Giảm kích thước giúp tăng không gian hiển thị cho nội dung chính. Hãy nhấn "Lưu cài đặt" để áp dụng thay đổi toàn hệ thống.
          </p>
        </div>
      </div>
    </div>
  );
}

export function FooterTab({ setMessage }: { setMessage: (msg: any) => void }) {
  return (
    <div className="bg-white border rounded-[2.5rem] p-10 shadow-xl max-w-2xl space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-4">
         <div className="w-12 h-12 bg-[#800000] rounded-2xl flex items-center justify-center shadow-xl shadow-[#800000]/20">
            <LayoutDashboard className="w-6 h-6 text-white" />
         </div>
         <div>
            <h3 className="text-xl font-black uppercase text-slate-900 leading-none mb-1">Cấu hình Footer</h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Hệ thống đồng bộ thông tin chân trang</p>
         </div>
      </div>
      
      <div className="p-8 bg-slate-50 rounded-[2rem] border border-slate-100 text-center space-y-6">
        <div className="w-20 h-20 bg-white rounded-[1.5rem] flex items-center justify-center mx-auto shadow-sm border border-slate-100">
           <div className="p-3 bg-indigo-50 rounded-xl">
             <Edit2 className="w-8 h-8 text-indigo-600" />
           </div>
        </div>
        <div className="space-y-4">
          <p className="text-xs font-black text-slate-900 uppercase tracking-tight">Trình chỉnh sửa trực quan (Visual Editor)</p>
          <p className="text-[11px] font-medium text-slate-500 leading-relaxed max-w-sm mx-auto">
            Để tùy chỉnh chân trang (Footer), thông tin liên hệ và các liên kết xã hội một cách thuận tiện nhất, 
            hãy nhấn nút bên dưới để đi tới trình chỉnh sửa tích hợp tại chân trang.
          </p>
        </div>
        <button 
          onClick={() => {
            const mainElem = document.querySelector('main');
            if (mainElem) {
              mainElem.scrollTo({ top: mainElem.scrollHeight, behavior: 'smooth' });
            } else {
              window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
            }
          }}
          className="px-8 py-4 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 transition-all active:scale-95 shadow-xl shadow-slate-200 w-full"
        >
          Cuộn tới chân trang ngay
        </button>
      </div>
    </div>
  );
}
