import React, { useState, useEffect, useRef } from 'react';
import { db, handleFirestoreError, OperationType } from '../../../lib/firebase';
import { 
  collection, query, orderBy, onSnapshot, doc, 
  setDoc, writeBatch, deleteDoc, serverTimestamp 
} from 'firebase/firestore';
import { motion } from 'motion/react';
import { 
  Upload, Trash2, ChevronUp, ChevronDown, Save 
} from 'lucide-react';
import { compressImage, isWithinFirestoreLimit } from '../../../lib/imageUtils';
import { cn } from '../../../lib/utils';

interface BannerItem {
  id: string;
  url: string;
  order: number;
  createdAt: any;
}

export function BannerTab({ setMessage }: { setMessage: (msg: any) => void }) {
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [bannerSettings, setBannerSettings] = useState({
    interval: 5000,
    transitionDuration: 800,
    bottomFadeHeight: 120,
    brightness: 100,
    imageFit: 'cover' as 'cover' | 'contain' | 'fill',
    height: 550,
    overlayIntensity: 0.3
  });
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubBanners = onSnapshot(query(collection(db, 'home_banners'), orderBy('order', 'asc')), (snap) => {
      setBanners(snap.docs.map(d => ({ id: d.id, ...d.data() } as BannerItem)));
    });
    const unsubSettings = onSnapshot(doc(db, 'home_banner_settings', 'global'), (snap) => {
      if (snap.exists()) setBannerSettings(p => ({ ...p, ...snap.data() }));
    });
    return () => { unsubBanners(); unsubSettings(); };
  }, []);

  const saveSettings = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, 'home_banner_settings', 'global'), bannerSettings);
      setMessage({ type: 'success', text: 'Đã lưu cấu hình ảnh bìa!' });
    } catch (err) { handleFirestoreError(err, OperationType.WRITE, 'banner_settings'); }
    finally { setSaving(false); }
  };

  const processFiles = async (files: FileList) => {
    setSaving(true);
    try {
      const dataUrls = await Promise.all(Array.from(files).map(async (file) => {
        return new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = async () => {
            let res = reader.result as string;
            if (file.size > 800 * 1024) res = await compressImage(res, 1600, 0.6);
            if (!isWithinFirestoreLimit(res)) res = await compressImage(res, 1200, 0.4);
            resolve(res);
          };
          reader.readAsDataURL(file);
        });
      }));

      const batch = writeBatch(db);
      dataUrls.forEach((url, i) => {
        batch.set(doc(collection(db, 'home_banners')), {
          url,
          order: banners.length + i,
          createdAt: serverTimestamp()
        });
      });
      await batch.commit();
      setMessage({ type: 'success', text: 'Đã tải ảnh lên!' });
    } catch (err) { setMessage({ type: 'error', text: 'Lỗi tải ảnh.' }); }
    finally { setSaving(false); }
  };

  const moveBanner = async (index: number, direction: 'up' | 'down') => {
    const newBanners = [...banners];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= banners.length) return;
    const [removed] = newBanners.splice(index, 1);
    newBanners.splice(targetIdx, 0, removed);
    const batch = writeBatch(db);
    newBanners.forEach((b, i) => batch.update(doc(db, 'home_banners', b.id), { order: i }));
    await batch.commit();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-in fade-in duration-500 max-h-[80vh] overflow-y-auto p-1">
      <div className="bg-white border rounded-[2.5rem] p-10 shadow-xl space-y-8 flex flex-col">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-black uppercase flex items-center gap-3">
            <Upload className="w-6 h-6 text-indigo-600"/> Quản lý hình ảnh
          </h3>
          <span className="text-[10px] font-black bg-slate-100 px-3 py-1 rounded-full uppercase text-slate-500">
            {banners.length} ảnh
          </span>
        </div>

        <div 
          onClick={() => fileInputRef.current?.click()} 
          className="w-full h-40 border-2 border-dashed border-slate-200 rounded-[2rem] flex flex-col items-center justify-center cursor-pointer hover:bg-indigo-50 hover:border-indigo-200 transition-all group"
        >
          <div className="w-12 h-12 bg-slate-50 group-hover:bg-white rounded-2xl flex items-center justify-center mb-3 transition-colors shadow-sm">
            <Upload className="w-6 h-6 text-slate-400 group-hover:text-indigo-600" />
          </div>
          <span className="text-xs font-black text-slate-500 uppercase tracking-wider group-hover:text-indigo-600">Thêm ảnh mới</span>
          <p className="text-[9px] font-bold text-slate-400 uppercase mt-1">Dung lượng tối đa 1MB/ảnh</p>
        </div>
        <input type="file" ref={fileInputRef} hidden multiple accept="image/*" onChange={(e) => e.target.files && processFiles(e.target.files)} />

        <div className="space-y-3 flex-1 overflow-y-auto pr-2 custom-scrollbar min-h-[300px]">
          {banners.length === 0 ? (
            <div className="text-center py-20 bg-slate-50/50 rounded-3xl border border-dashed text-slate-400">
              <p className="text-[10px] font-black uppercase">Chưa có ảnh bìa nào</p>
            </div>
          ) : banners.map((b, i) => (
            <div key={b.id} className="flex items-center gap-4 p-4 bg-white border border-slate-100 rounded-2xl hover:shadow-md transition-shadow group">
              <div className="relative w-20 h-12 rounded-xl overflow-hidden shadow-inner flex-shrink-0">
                <img src={b.url} className="w-full h-full object-cover" alt="" />
                <div className="absolute inset-0 bg-black/10" />
              </div>
              <div className="flex-1">
                <p className="text-[10px] font-black uppercase text-slate-900 leading-none mb-1">Ảnh Slideshow #{i + 1}</p>
                <p className="text-[9px] font-bold text-slate-400 uppercase">Tải lên: {b.createdAt ? new Date(b.createdAt.seconds * 1000).toLocaleDateString() : 'Vừa xong'}</p>
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                <button onClick={() => moveBanner(i, 'up')} disabled={i === 0} className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-indigo-600 disabled:opacity-20 transition-colors">
                  <ChevronUp className="w-4 h-4"/>
                </button>
                <button onClick={() => moveBanner(i, 'down')} disabled={i === banners.length - 1} className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-indigo-600 disabled:opacity-20 transition-colors">
                  <ChevronDown className="w-4 h-4"/>
                </button>
                <div className="w-px h-4 bg-slate-100 mx-1" />
                <button onClick={() => deleteDoc(doc(db, 'home_banners', b.id))} className="p-2 hover:bg-rose-50 rounded-lg text-rose-300 hover:text-rose-500 transition-colors">
                  <Trash2 className="w-4 h-4"/>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border rounded-[2.5rem] p-10 shadow-xl space-y-10">
        <div className="flex items-center justify-between">
           <h3 className="text-xl font-black uppercase flex items-center gap-3">
             <Save className="w-6 h-6 text-indigo-600"/> Tùy chỉnh hiển thị
           </h3>
           <button onClick={saveSettings} disabled={saving} className="px-6 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase hover:bg-indigo-600 transition-colors flex items-center gap-2">
             <Save className="w-4 h-4"/>
             {saving ? '...' : 'Lưu cài đặt'}
           </button>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <label className="block space-y-2">
            <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Chiều cao vùng ảnh (px)</span>
            <div className="relative">
              <input 
                type="number" 
                value={bannerSettings.height} 
                onChange={e => setBannerSettings(p => ({ ...p, height: +e.target.value }))} 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600 pl-10" 
              />
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-[10px] font-bold">H</div>
            </div>
          </label>
          <label className="block space-y-2">
            <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Thời gian giữ ảnh (giây)</span>
            <div className="relative">
              <input 
                type="number" 
                step="0.5"
                min="1"
                value={bannerSettings.interval / 1000} 
                onChange={e => setBannerSettings(p => ({ ...p, interval: Math.max(1000, +e.target.value * 1000) }))} 
                className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl font-black text-xs outline-none focus:ring-2 focus:ring-indigo-600 pl-10" 
              />
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-[10px] font-bold">T</div>
            </div>
          </label>
        </div>

        <div className="space-y-8">
          <div className="space-y-4">
            <div className="flex justify-between items-center px-1">
              <div className="space-y-0.5">
                <span className="text-[10px] font-black text-slate-400 uppercase">Độ sáng hình ảnh</span>
                <p className="text-[8px] font-bold text-slate-300 uppercase">Điều chỉnh để chữ nổi bật hơn</p>
              </div>
              <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">{bannerSettings.brightness}%</span>
            </div>
            <input type="range" min="20" max="100" value={bannerSettings.brightness} onChange={e => setBannerSettings(p => ({ ...p, brightness: +e.target.value }))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-slate-900" />
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center px-1">
              <div className="space-y-0.5">
                <span className="text-[10px] font-black text-slate-400 uppercase">Độ tối lớp phủ (Overlay)</span>
                <p className="text-[8px] font-bold text-slate-300 uppercase">Hiệu ứng chuyển màu đen bên trái</p>
              </div>
              <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">{Math.round(bannerSettings.overlayIntensity * 100)}%</span>
            </div>
            <input type="range" min="0" max="0.8" step="0.05" value={bannerSettings.overlayIntensity} onChange={e => setBannerSettings(p => ({ ...p, overlayIntensity: +e.target.value }))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-slate-900" />
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center px-1">
              <div className="space-y-0.5">
                <span className="text-[10px] font-black text-slate-400 uppercase">Độ xóa mờ chân ảnh</span>
                <p className="text-[8px] font-bold text-slate-300 uppercase">Vùng mờ nối với nội dung dưới</p>
              </div>
              <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">{bannerSettings.bottomFadeHeight}px</span>
            </div>
            <input type="range" min="0" max="400" step="10" value={bannerSettings.bottomFadeHeight} onChange={e => setBannerSettings(p => ({ ...p, bottomFadeHeight: +e.target.value }))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-slate-900" />
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center px-1">
              <div className="space-y-0.5">
                <span className="text-[10px] font-black text-slate-400 uppercase">Tốc độ chuyển hiệu ứng</span>
                <p className="text-[8px] font-bold text-slate-300 uppercase">Thời gian trượt ảnh mượt mà</p>
              </div>
              <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">{bannerSettings.transitionDuration}ms</span>
            </div>
            <input type="range" min="200" max="2000" step="100" value={bannerSettings.transitionDuration} onChange={e => setBannerSettings(p => ({ ...p, transitionDuration: +e.target.value }))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-slate-900" />
          </div>
        </div>

        <label className="block space-y-3">
          <span className="text-[10px] font-black text-slate-400 uppercase ml-1">Chế độ khớp ảnh (Image Fit)</span>
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: 'cover', label: 'Bao phủ', desc: 'Lấp đầy khung' },
              { id: 'contain', label: 'Vừa vặn', desc: 'Giữ nguyên tỉ lệ' },
              { id: 'fill', label: 'Kéo giãn', desc: 'Lấp toàn bộ' }
            ].map(opt => (
              <button 
                key={opt.id}
                onClick={() => setBannerSettings(p => ({ ...p, imageFit: opt.id as any }))}
                className={cn(
                  "flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all text-center",
                  bannerSettings.imageFit === opt.id ? "bg-slate-900 border-slate-900 text-white shadow-lg" : "bg-white border-slate-50 text-slate-900 hover:bg-slate-50"
                )}
              >
                <span className="text-[10px] font-black uppercase mb-1">{opt.label}</span>
                <span className={cn("text-[8px] font-bold uppercase", bannerSettings.imageFit === opt.id ? "text-slate-400" : "text-slate-300")}>{opt.desc}</span>
              </button>
            ))}
          </div>
        </label>
      </div>
    </div>
  );
}
