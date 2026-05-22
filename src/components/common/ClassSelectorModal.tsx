import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, GraduationCap, X, CheckCircle2, LayoutDashboard, Layers } from 'lucide-react';
import { Class } from '../../types';
import { cn } from '../../lib/utils';

interface ClassSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  classes: Class[];
  onSelect: (id: string | 'all') => void;
  selectedId: string | 'all';
  title?: string;
}

export function ClassSelectorModal({ 
  isOpen, 
  onClose, 
  classes, 
  onSelect, 
  selectedId,
  title = "Chọn Lớp học"
}: ClassSelectorModalProps) {
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!isOpen) setSearchTerm('');
  }, [isOpen]);

  const filteredClasses = classes
    .filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="p-8 pb-4 bg-white sticky top-0 z-10">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">{title}</h3>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Chọn phạm vi dữ liệu bạn muốn quan sát</p>
                </div>
                <button 
                  onClick={onClose}
                  className="p-3 bg-slate-50 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-2xl transition-all active:scale-95"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
                <input 
                  autoFocus
                  type="text"
                  placeholder="Tìm kiếm lớp học ví dụ: 10A1, 12, ..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl pl-12 pr-4 py-4 text-sm font-black text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-indigo-500 transition-all shadow-inner uppercase tracking-widest"
                />
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-8 pt-4 custom-scrollbar">
              <div className="space-y-6">
                {!searchTerm && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <button 
                      onClick={() => {
                        onSelect('all');
                        onClose();
                      }}
                      className={cn(
                        "flex items-center gap-4 p-5 rounded-3xl transition-all group relative overflow-hidden border-2",
                        selectedId === 'all' 
                          ? "bg-indigo-600 border-indigo-600 text-white shadow-xl shadow-indigo-200" 
                          : "bg-slate-50 border-slate-50 text-slate-600 hover:bg-white hover:border-indigo-100"
                      )}
                    >
                      <div className={cn(
                        "w-12 h-12 rounded-2xl flex items-center justify-center transition-all",
                        selectedId === 'all' ? "bg-white/20" : "bg-white shadow-sm"
                      )}>
                        <Layers className="w-6 h-6" />
                      </div>
                      <div className="text-left">
                        <span className="text-[12px] font-black uppercase tracking-tight block">Tất cả các Lớp</span>
                        <span className={cn("text-[9px] font-bold opacity-60 uppercase tracking-widest block mt-0.5", selectedId === 'all' ? "text-white" : "text-slate-400")}>Dữ liệu toàn trường</span>
                      </div>
                      {selectedId === 'all' && <div className="ml-auto w-2 h-2 rounded-full bg-white shadow-[0_0_10px_white]" />}
                    </button>
                  </div>
                )}

                <div className="space-y-4">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 pl-2">Danh sách Lớp học</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {filteredClasses.length > 0 ? (
                      filteredClasses.map((c) => (
                        <button 
                          key={c.id}
                          onClick={() => {
                            onSelect(c.id);
                            onClose();
                          }}
                          className={cn(
                            "flex flex-col items-center justify-center p-6 rounded-3xl transition-all border-2 group",
                            selectedId === c.id 
                              ? "bg-slate-900 border-slate-900 text-white shadow-2xl scale-105" 
                              : "bg-white border-slate-50 text-slate-600 hover:border-indigo-500 hover:text-indigo-600 shadow-sm"
                          )}
                        >
                          <GraduationCap className={cn("w-6 h-6 mb-3 transition-colors", selectedId === c.id ? "text-indigo-400" : "text-slate-200 group-hover:text-indigo-400")} />
                          <span className="text-sm font-black uppercase tracking-tighter">{c.name}</span>
                        </button>
                      ))
                    ) : (
                      <div className="col-span-full py-12 text-center">
                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest font-mono">Không tìm thấy lớp học phù hợp</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Hệ thống AI tự động đồng bộ dữ liệu theo lớp</p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
