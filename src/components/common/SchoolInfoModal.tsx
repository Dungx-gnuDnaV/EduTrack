import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, GraduationCap, MapPin, Phone, Mail, Globe, Calendar, Info, Camera, Upload, Link as LinkIcon, Save, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface SchoolInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SchoolInfoModal({ isOpen, onClose }: SchoolInfoModalProps) {
  const [logoType, setLogoType] = useState<'default' | 'url'>('default');
  const [customLogoUrl, setCustomLogoUrl] = useState('');
  const [logoScale, setLogoScale] = useState(1);
  const [logoOffsetX, setLogoOffsetX] = useState(0);
  const [logoOffsetY, setLogoOffsetY] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // School Info State
  const [schoolInfo, setSchoolInfo] = useState({
    name: 'THPT Yên Thành 3',
    address: 'Xã Công Thành, Yên Thành, Nghệ An',
    phone: '0238 3863 323',
    email: 'c3yenthanh3@nghean.edu.vn',
    website: 'thptyenthanh3.edu.vn',
    established: 'Năm 2000',
    description: 'Trường THPT Yên Thành 3 là ngôi trường có bề dày truyền thống, tọa lạc tại huyện Yên Thành, tỉnh Nghệ An. Trường luôn đi đầu trong việc ứng dụng công nghệ thông tin vào quản lý giáo dục. Hệ thống điểm danh AI này là minh chứng cho sự không ngừng đổi mới và nâng cao chất lượng quản lý của nhà trường.'
  });

  useEffect(() => {
    if (isOpen) {
      const fetchConfig = async () => {
        setIsLoading(true);
        try {
          const configDoc = await getDoc(doc(db, 'settings', 'school_config'));
          if (configDoc.exists()) {
            const data = configDoc.data();
            if (data.logoUrl) {
              setCustomLogoUrl(data.logoUrl);
              setLogoType('url');
            } else {
              setLogoType('default');
            }
            setLogoScale(data.logoScale ?? 1);
            setLogoOffsetX(data.logoOffsetX ?? 0);
            setLogoOffsetY(data.logoOffsetY ?? 0);
            setSchoolInfo({
              name: data.name ?? 'THPT Yên Thành 3',
              address: data.address ?? '',
              phone: data.phone ?? '',
              email: data.email ?? '',
              website: data.website ?? '',
              established: data.established ?? '',
              description: data.description ?? ''
            });
          }
        } catch (error) {
          console.error("Error fetching school config:", error);
        } finally {
          setIsLoading(false);
        }
      };

      fetchConfig();
    }
  }, [isOpen]);

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      const configData = {
        logoUrl: logoType === 'url' ? customLogoUrl : null,
        logoScale,
        logoOffsetX,
        logoOffsetY,
        ...schoolInfo,
        updatedAt: serverTimestamp()
      };

      await setDoc(doc(db, 'settings', 'school_config'), configData);
      
      // We don't trigger reload anymore as SchoolLogo should be listening or we can just close
      setIsSaving(false);
      onClose();
    } catch (error) {
      console.error("Error saving school settings:", error);
      setIsSaving(false);
      alert("Lỗi khi lưu thiết lập. Vui lòng thử lại.");
    }
  };

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] md:left-64 flex items-center justify-center p-4 sm:p-6 isolate">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-3xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative h-40 bg-gradient-to-br from-indigo-600 via-blue-600 to-indigo-700 p-8 flex items-end">
              <button 
                onClick={onClose}
                className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"
                type="button"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-6">
                <div className="h-24 flex items-center justify-center relative cursor-move group">
                  <div className="absolute inset-0 z-10 border-2 border-white/20 group-hover:border-white/50 rounded-[1.5rem] pointer-events-none transition-colors" />
                  <motion.div
                    drag
                    dragConstraints={{ left: -200, right: 200, top: -200, bottom: 200 }}
                    onDragEnd={(_, info) => {
                      setLogoOffsetX(prev => prev + info.offset.x / 2);
                      setLogoOffsetY(prev => prev + info.offset.y / 2);
                    }}
                    style={{ 
                      x: logoOffsetX, 
                      y: logoOffsetY,
                      scale: logoScale
                    }}
                    className="h-full flex items-center justify-center"
                  >
                    {logoType === 'url' && customLogoUrl ? (
                      <img 
                        src={customLogoUrl} 
                        alt="Logo Preview" 
                        className="h-full w-auto object-contain pointer-events-none" 
                      />
                    ) : (
                      <GraduationCap className="w-10 h-10 text-indigo-600 pointer-events-none" />
                    )}
                  </motion.div>
                </div>
                <div className="text-white">
                  <h2 className="text-2xl font-black tracking-tighter uppercase leading-none">{schoolInfo.name}</h2>
                  <p className="text-indigo-100 font-mono text-[10px] uppercase tracking-[0.3em] mt-2 font-bold opacity-80 underline underline-offset-4">Thiết lập hiển thị & Thông tin</p>
                </div>
              </div>
            </div>

            <div className="p-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
              {isLoading ? (
                <div className="h-64 flex flex-col items-center justify-center gap-4">
                  <div className="w-12 h-12 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Đang tải thiết lập...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  {/* Form Section */}
                  <div className="space-y-6">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                      <Info className="w-4 h-4 text-indigo-500" />
                      Chỉnh sửa thông tin
                    </h3>
                    
                    <div className="space-y-4">
                      {[
                        { key: 'name', label: 'Tên trường', icon: GraduationCap },
                        { key: 'address', label: 'Địa chỉ', icon: MapPin },
                        { key: 'phone', label: 'Số điện thoại', icon: Phone },
                        { key: 'email', label: 'Email', icon: Mail },
                        { key: 'website', label: 'Website', icon: Globe },
                      ].map((field) => (
                        <div key={field.key} className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1 flex items-center gap-2">
                            <field.icon className="w-3 h-3" />
                            {field.label}
                          </label>
                          <input
                            type="text"
                            value={(schoolInfo as any)[field.key]}
                            onChange={(e) => setSchoolInfo(prev => ({ ...prev, [field.key]: e.target.value }))}
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border-2 border-transparent focus:border-indigo-500 focus:bg-white outline-none transition-all text-sm font-bold text-slate-700"
                          />
                        </div>
                      ))}

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Giới thiệu ngắn</label>
                        <textarea
                          value={schoolInfo.description}
                          onChange={(e) => setSchoolInfo(prev => ({ ...prev, description: e.target.value }))}
                          rows={3}
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border-2 border-transparent focus:border-indigo-500 focus:bg-white outline-none transition-all text-sm font-medium text-slate-600 resize-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Settings Section */}
                  <div className="space-y-8">
                    <div className="space-y-6">
                      <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                        <Camera className="w-4 h-4 text-indigo-500" />
                        Tùy chỉnh Logo
                      </h3>

                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => setLogoType('default')}
                            className={cn(
                              "p-4 rounded-3xl border-2 transition-all flex flex-col items-center gap-2",
                              logoType === 'default' ? "border-indigo-600 bg-indigo-50 text-indigo-600" : "border-slate-100 text-slate-400 hover:border-slate-200"
                            )}
                            type="button"
                          >
                            <GraduationCap className="w-6 h-6" />
                            <span className="text-[10px] font-black uppercase tracking-wider">Mặc định</span>
                          </button>
                          <button
                            onClick={() => setLogoType('url')}
                            className={cn(
                              "p-4 rounded-3xl border-2 transition-all flex flex-col items-center gap-2",
                              logoType === 'url' ? "border-indigo-600 bg-indigo-50 text-indigo-600" : "border-slate-100 text-slate-400 hover:border-slate-200"
                            )}
                            type="button"
                          >
                            <LinkIcon className="w-6 h-6" />
                            <span className="text-[10px] font-black uppercase tracking-wider">Link ảnh</span>
                          </button>
                        </div>

                        {logoType === 'url' && (
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Dán URL Logo</label>
                            <input
                              type="text"
                              value={customLogoUrl}
                              onChange={(e) => setCustomLogoUrl(e.target.value)}
                              placeholder="https://example.com/logo.png"
                              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border-2 border-transparent focus:border-indigo-500 focus:bg-white outline-none transition-all text-sm font-medium"
                            />
                          </div>
                        )}

                        {/* Scale Slider */}
                        <div className="space-y-3 pt-4 border-t border-slate-100">
                          <div className="flex justify-between items-center px-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Kích thước logo</label>
                            <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">{Math.round(logoScale * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min="0.5"
                            max="2"
                            step="0.01"
                            value={logoScale}
                            onChange={(e) => setLogoScale(parseFloat(e.target.value))}
                            className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                          />
                          <div className="flex justify-between px-1">
                            <span className="text-[8px] font-bold text-slate-300">NHỎ</span>
                            <span className="text-[8px] font-bold text-slate-300">LỚN</span>
                          </div>
                        </div>

                        {/* Position Sliders */}
                        <div className="space-y-4 pt-4 border-t border-slate-100">
                           <div className="space-y-2">
                             <div className="flex justify-between items-center px-1">
                               <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Vị trí ngang (X)</label>
                               <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">{Math.round(logoOffsetX)}px</span>
                             </div>
                             <input
                               type="range"
                               min="-50"
                               max="50"
                               step="1"
                               value={logoOffsetX}
                               onChange={(e) => setLogoOffsetX(parseFloat(e.target.value))}
                               className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                             />
                           </div>

                           <div className="space-y-2">
                             <div className="flex justify-between items-center px-1">
                               <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Vị trí dọc (Y)</label>
                               <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">{Math.round(logoOffsetY)}px</span>
                             </div>
                             <input
                               type="range"
                               min="-50"
                               max="50"
                               step="1"
                               value={logoOffsetY}
                               onChange={(e) => setLogoOffsetY(parseFloat(e.target.value))}
                               className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                             />
                           </div>

                           <div className="flex justify-center">
                             <button 
                               onClick={() => { setLogoOffsetX(0); setLogoOffsetY(0); setLogoScale(1); }}
                               className="text-[9px] font-black text-slate-400 hover:text-indigo-600 uppercase tracking-widest transition-colors flex items-center gap-2"
                               type="button"
                             >
                               <RefreshCw className="w-3 h-3" />
                               Đặt lại vị trí & Kích thước
                             </button>
                           </div>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={handleSaveSettings}
                      disabled={isSaving}
                      className="w-full py-4 bg-slate-900 text-white rounded-3xl font-black text-xs uppercase tracking-widest hover:bg-indigo-600 transition-all flex items-center justify-center gap-3 shadow-xl shadow-slate-200 active:scale-95 disabled:opacity-50"
                    >
                      {isSaving ? (
                        <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <Save className="w-5 h-5" />
                          Lưu thiết lập đồng bộ
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
}

