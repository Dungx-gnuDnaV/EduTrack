import React from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';

interface PermissionGuardProps {
  children: React.ReactNode;
  hasPermission: boolean;
  onGoBack: () => void;
}

export function PermissionGuard({ children, hasPermission, onGoBack }: PermissionGuardProps) {
  if (hasPermission) return <>{children}</>;

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-white rounded-[3rem] shadow-xl border border-slate-100">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="space-y-6"
      >
        <div className="w-24 h-24 bg-rose-50 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
          <ShieldAlert className="w-12 h-12 text-rose-500" />
        </div>
        
        <div className="space-y-2">
          <h2 className="text-3xl font-black uppercase tracking-tighter text-slate-900">Truy cập bị từ chối</h2>
          <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">Bạn không có thẩm quyền truy cập tính năng này</p>
        </div>

        <p className="max-w-xs mx-auto text-sm text-slate-500 font-medium leading-relaxed">
          Vui lòng liên hệ Ban Giám Hiệu để được cấp quyền hoặc kiểm tra lại tài khoản của bạn.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-6">
          <button
            onClick={onGoBack}
            className="px-8 py-4 bg-slate-900 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest flex items-center justify-center gap-2 hover:bg-indigo-600 transition-all shadow-xl shadow-slate-900/10"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại
          </button>
          <button
            onClick={() => window.location.reload()}
            className="px-8 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-[10px] tracking-widest flex items-center justify-center gap-2 hover:bg-slate-200 transition-all"
          >
            <Home className="w-4 h-4" />
            Tải lại trang
          </button>
        </div>
      </motion.div>
    </div>
  );
}
