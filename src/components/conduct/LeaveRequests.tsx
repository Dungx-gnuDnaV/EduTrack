import React, { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  serverTimestamp, 
  updateDoc, 
  doc,
  deleteDoc,
  onSnapshot
} from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileText, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Plus, 
  Search,
  User,
  MoreVertical,
  Check,
  X,
  Filter,
  Trash2,
  RotateCcw
} from 'lucide-react';
import { Student, Class } from '../../types';
import { isUserAdmin } from '../../constants/admins';
import { cn, removeAccents } from '../../lib/utils';

interface LeaveRequest {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  type: 'late' | 'absence';
  status: 'pending' | 'approved' | 'rejected';
  date: string;
  reason: string;
  timestamp: any;
  approvedBy?: string;
}

export function LeaveRequests({ selectedClassId = 'all' }: { selectedClassId?: string | 'all' }) {
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  
  // Form State
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [type, setType] = useState<'late' | 'absence'>('absence');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Filter & Search State
  const [listSearch, setListSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'late' | 'absence'>('all');

  const isAdmin = isUserAdmin(auth.currentUser?.email);

  useEffect(() => {
    setLoading(true);
    let isInitial = true;

    const unsubReqs = onSnapshot(collection(db, 'leave_requests'), (snap) => {
      const fetchedRequests = snap.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      } as LeaveRequest)).sort((a, b) => b.timestamp?.toMillis() - a.timestamp?.toMillis());
      setRequests(fetchedRequests);
      if (isInitial) {
        setLoading(false);
        isInitial = false;
      }
    }, (error) => {
      console.error("Leave requests subscription error:", error);
      setLoading(false);
    });

    const unsubStudents = onSnapshot(collection(db, 'students'), (snap) => {
      setStudents(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student)));
    });

    const unsubClasses = onSnapshot(collection(db, 'classes'), (snap) => {
      setClasses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class)));
    });

    return () => {
      unsubReqs();
      unsubStudents();
      unsubClasses();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !reason) return;

    setLoading(true);
    try {
      const studentClass = classes.find(c => c.id === selectedStudent.classId);
      const requestData = {
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        classId: selectedStudent.classId,
        className: studentClass?.name || 'N/A',
        type,
        status: isAdmin ? 'approved' : 'pending',
        date,
        reason,
        timestamp: serverTimestamp(),
        updatedAt: serverTimestamp(),
        reportedBy: auth.currentUser?.email
      };

      if (editingId) {
        await updateDoc(doc(db, 'leave_requests', editingId), {
          type,
          date,
          reason,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'leave_requests'), requestData);
      }

      setIsFormOpen(false);
      setEditingId(null);
      setSelectedStudent(null);
      setReason('');
    } catch (err) {
      try { handleFirestoreError(err, OperationType.WRITE, 'leave_requests'); } catch (e) { console.error(e); }
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (request: LeaveRequest) => {
    setSelectedStudent({ id: request.studentId, name: request.studentName, classId: request.classId } as Student);
    setType(request.type);
    setDate(request.date);
    setReason(request.reason);
    setEditingId(request.id);
    setIsFormOpen(true);
  };

  const handleUpdateStatus = async (requestId: string, status: 'approved' | 'rejected' | 'pending') => {
    try {
      const request = requests.find(r => r.id === requestId);
      if (!request) return;

      await updateDoc(doc(db, 'leave_requests', requestId), {
        status,
        approvedBy: status === 'pending' ? null : auth.currentUser?.email,
        updatedAt: serverTimestamp()
      });

      // If rejected, add conduct penalty
      if (status === 'rejected') {
        const now = new Date(request.timestamp?.toDate() || new Date());
        const firstDayOfYear = new Date(now.getFullYear(), 0, 1);
        const pastDaysOfYear = (now.getTime() - firstDayOfYear.getTime()) / 86400000;
        const weekNum = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);

        const ruleId = request.type === 'late' ? 'P1' : 'P13';
        const points = request.type === 'late' ? 1 : 4;
        const description = request.type === 'late' ? 'Đi học muộn (Đơn bị từ chối)' : 'Vắng học không phép (Đơn bị từ chối)';

        const conductRecord = {
          studentId: request.studentId,
          studentName: request.studentName,
          classId: request.classId,
          className: request.className,
          ruleId,
          points,
          type: 'penalty',
          description,
          timestamp: serverTimestamp(),
          reportedBy: `Admin (${auth.currentUser?.email})`,
          periodId: `${now.getFullYear()}-W${weekNum.toString().padStart(2, '0')}`,
          monthId: `${now.getFullYear()}-M${(now.getMonth() + 1).toString().padStart(2, '0')}`,
          yearId: `${now.getFullYear()}`
        };

        await addDoc(collection(db, 'conductRecords'), conductRecord);

        // Notify
        await addDoc(collection(db, 'alerts'), {
          type: 'violation',
          studentId: request.studentId,
          studentName: request.studentName,
          message: `HỆ THỐNG: Đơn xin phép bị từ chối. Bị trừ ${points} điểm do ${request.type === 'late' ? 'đi muộn' : 'vắng học'} không phép.`,
          timestamp: serverTimestamp(),
          status: 'unread'
        });
      }
    } catch (err) {
      try { handleFirestoreError(err, OperationType.UPDATE, `leave_requests/${requestId}`); } catch (e) { console.error(e); }
    }
  };

  const handleDeleteRequest = async (requestId: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa đơn xin phép này?')) return;
    
    try {
      await deleteDoc(doc(db, 'leave_requests', requestId));
    } catch (err) {
      try { handleFirestoreError(err, OperationType.DELETE, `leave_requests/${requestId}`); } catch (e) { console.error(e); }
    }
  };

  const filteredRequests = React.useMemo(() => {
    const search = removeAccents(listSearch);
    return requests.filter(req => {
      const matchesSearch = 
        removeAccents(req.studentName).includes(search) || 
        removeAccents(req.reason).includes(search) ||
        removeAccents(req.className).includes(search);
      
      const matchesStatus = statusFilter === 'all' || req.status === statusFilter;
      const matchesType = typeFilter === 'all' || req.type === typeFilter;
      const matchesClass = selectedClassId === 'all' || req.classId === selectedClassId;

      return matchesSearch && matchesStatus && matchesType && matchesClass;
    });
  }, [requests, listSearch, statusFilter, typeFilter, selectedClassId]);

  const filteredStudents = React.useMemo(() => {
    const search = removeAccents(searchTerm);
    return students.filter(s => {
      const matchesSearch = removeAccents(s.name).includes(search) || 
                           s.studentCode?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesClass = selectedClassId === 'all' || s.classId === selectedClassId;
      return matchesSearch && matchesClass;
    }).slice(0, 10);
  }, [students, searchTerm, selectedClassId]);

  return (
    <div className="space-y-8 pb-12">
      <div className="bg-white p-8 rounded-[3rem] border-2 border-slate-100 shadow-xl shadow-slate-200/50 flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6">
        <div>
          <div className="inline-flex items-center gap-3 px-3 py-1 bg-sky-50 rounded-full mb-3 border border-sky-100 shadow-sm">
             <FileText className="w-4 h-4 text-sky-600" />
             <span className="text-[10px] font-black text-sky-700 uppercase tracking-[0.2em] font-mono">Quản lý chuyên cần</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-black text-slate-900 uppercase tracking-tightest leading-none mb-2">Đơn xin phép</h2>
          <p className="text-sky-400 font-black text-[10px] md:text-xs uppercase tracking-[0.3em] font-mono">Hệ thống quản lý chuyên cần Yên Thành 3</p>
        </div>
        
        <button 
          onClick={() => { setEditingId(null); setSelectedStudent(null); setReason(''); setDate(new Date().toISOString().split('T')[0]); setType('absence'); setIsFormOpen(true); }}
          className="px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-indigo-100 transition-all active:scale-95 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Tạo đơn xin nghỉ
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-6 rounded-[2.5rem] border-2 border-slate-100 shadow-lg shadow-slate-100/50 space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-center">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
            <input 
              placeholder="Tìm theo tên học sinh, lớp hoặc nội dung lý do..."
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-11 pr-4 py-3.5 text-xs font-bold outline-none focus:border-indigo-400 transition-all"
            />
          </div>
          <div className="flex gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-40">
              <Filter className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <select 
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-10 pr-4 py-3.5 text-[10px] font-black uppercase tracking-wider outline-none focus:border-indigo-400 appearance-none cursor-pointer"
              >
                <option value="all">Trạng thái (Tất cả)</option>
                <option value="pending">Đang chờ</option>
                <option value="approved">Đã duyệt</option>
                <option value="rejected">Bị từ chối</option>
              </select>
            </div>
            <div className="relative flex-1 md:w-40">
              <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <select 
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as any)}
                className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-10 pr-4 py-3.5 text-[10px] font-black uppercase tracking-wider outline-none focus:border-indigo-400 appearance-none cursor-pointer"
              >
                <option value="all">Loại đơn (Tất cả)</option>
                <option value="absence">Nghỉ học</option>
                <option value="late">Đi muộn</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <AnimatePresence mode="popLayout">
          {filteredRequests.map((request) => (
            <motion.div 
              key={request.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white border-2 border-slate-100 rounded-[2.5rem] p-8 shadow-lg hover:shadow-2xl hover:-translate-y-4 transition-all duration-500 group relative overflow-hidden"
            >
              <div className={cn(
                "absolute top-0 right-0 w-32 h-32 -mr-16 -mt-16 rounded-full opacity-10 transition-transform group-hover:scale-150 duration-700",
                request.status === 'approved' ? "bg-emerald-500" :
                request.status === 'rejected' ? "bg-rose-500" : "bg-amber-500"
              )} />

              <div className="relative z-10">
                <div className="flex justify-between items-start mb-6">
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg group-hover:rotate-6 transition-transform",
                    request.type === 'absence' ? "bg-rose-500 text-white" : "bg-sky-500 text-white"
                  )}>
                    {request.type === 'absence' ? <XCircle className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {(isAdmin || (auth.currentUser?.email === request.reportedBy && request.status === 'pending')) && (
                      <div className="flex items-center gap-1">
                        <button 
                          onClick={() => handleEdit(request)}
                          className="p-2 hover:bg-indigo-50 text-slate-300 hover:text-indigo-600 rounded-xl transition-all"
                          title="Chỉnh sửa"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDeleteRequest(request.id)}
                          className="p-2 hover:bg-rose-50 text-slate-300 hover:text-rose-600 rounded-xl transition-all"
                          title="Xóa đơn"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                    <span className={cn(
                      "text-[9px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest shadow-sm",
                      request.status === 'approved' ? 'bg-emerald-500 text-white' :
                      request.status === 'rejected' ? 'bg-rose-500 text-white' : 'bg-amber-500 text-white'
                    )}>
                      {request.status === 'approved' ? 'Đã duyệt' :
                       request.status === 'rejected' ? 'Bị từ chối' : 'Đang chờ'}
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Học sinh / Lớp</p>
                    <h4 className="text-xl font-black text-slate-900 group-hover:text-indigo-600 transition-colors uppercase tracking-tight">{request.studentName}</h4>
                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Lớp {request.className}</p>
                  </div>

                  <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <p className="text-[11px] font-bold text-slate-600 font-mono italic">Ngày xin: {request.date}</p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Lý do nghỉ</p>
                    <div className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 min-h-[80px]">
                      <p className="text-xs font-bold text-slate-600 italic leading-relaxed">
                        “ {request.reason} ”
                      </p>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div className={cn(
                    "mt-8 grid gap-3 transition-all duration-300",
                    request.status === 'pending' ? "grid-cols-2 translate-y-0 opacity-100" : "grid-cols-1"
                  )}>
                    {request.status === 'pending' ? (
                      <>
                        <button 
                          onClick={() => handleUpdateStatus(request.id, 'approved')}
                          className="flex items-center justify-center gap-2 py-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-100 transition-all active:scale-95"
                        >
                          <Check className="w-3 h-3" /> Duyệt
                        </button>
                        <button 
                          onClick={() => handleUpdateStatus(request.id, 'rejected')}
                          className="flex items-center justify-center gap-2 py-3 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-rose-100 transition-all active:scale-95"
                        >
                          <X className="w-3 h-3" /> Từ chối
                        </button>
                      </>
                    ) : (
                      <button 
                        onClick={() => handleUpdateStatus(request.id, 'pending')}
                        className="flex items-center justify-center gap-2 py-3 bg-white hover:bg-slate-50 text-slate-400 border-2 border-slate-100 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 group/undo"
                      >
                        <RotateCcw className="w-3 h-3 group-hover/undo:rotate-[-45deg] transition-transform" /> Hủy lựa chọn
                      </button>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Request Form Modal */}
      <AnimatePresence>
        {isFormOpen && (
          <div className="fixed inset-0 z-[1000] md:left-64 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setIsFormOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md pointer-events-auto"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-[2.5rem] shadow-2xl flex flex-col relative z-10 pointer-events-auto"
            >
              <div className="p-8 pb-4 flex justify-between items-start bg-gradient-to-br from-indigo-50/50 to-white border-b border-indigo-50 shrink-0">
                <div>
                  <h3 className="text-2xl font-black text-indigo-950 uppercase tracking-tighter">
                    {editingId ? 'Chỉnh sửa đơn' : 'Tạo đơn xin phép'}
                  </h3>
                  <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mt-1">
                    {editingId ? 'Cập nhật nội dung đơn' : 'Đơn xin nghỉ học / Đi muộn'}
                  </p>
                </div>
                <button 
                  onClick={() => {
                    setIsFormOpen(false);
                    setEditingId(null);
                    setSelectedStudent(null);
                    setReason('');
                  }}
                  className="p-2 bg-white hover:bg-rose-50 hover:text-rose-600 rounded-xl text-indigo-400 transition-all border border-indigo-50"
                >
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>
              
              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar">
                <div>
                  <label className="block text-[9px] font-black text-indigo-300 uppercase tracking-widest mb-2 px-1">Tìm học sinh</label>
                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-200" />
                    <input 
                      placeholder="Tên hoặc mã số học sinh..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-3.5 text-sm font-bold outline-none focus:border-indigo-400 transition-all"
                    />
                  </div>
                  {searchTerm && filteredStudents.length > 0 && (
                    <div className="mt-2 bg-white border border-indigo-50 rounded-2xl overflow-hidden shadow-2xl max-h-60 overflow-y-auto z-20 relative">
                      {filteredStudents.map(s => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSelectedStudent(s);
                            setSearchTerm('');
                          }}
                          className="w-full text-left p-4 hover:bg-indigo-50 flex items-center justify-between group transition-colors border-b border-indigo-50 last:border-0"
                        >
                          <div>
                            <p className="text-xs font-black uppercase text-indigo-950">{s.name}</p>
                            <p className="text-[8px] font-black text-indigo-300 uppercase tracking-widest">
                              Lớp {classes.find(c => c.id === s.classId)?.name} • {s.studentCode}
                            </p>
                          </div>
                          <CheckCircle2 className="w-5 h-5 text-indigo-50 group-hover:text-indigo-400 transition-colors" />
                        </button>
                      ))}
                    </div>
                  )}
                  {selectedStudent && (
                    <div className="mt-4 p-4 bg-indigo-600 rounded-2xl flex justify-between items-center shadow-lg transform scale-[1.02]">
                      <div className="text-white">
                        <p className="text-xs font-black uppercase tracking-tight">{selectedStudent.name}</p>
                        <p className="text-[9px] font-black opacity-70 uppercase tracking-widest">Lớp {classes.find(c => c.id === selectedStudent.classId)?.name}</p>
                      </div>
                      <button 
                        type="button" 
                        onClick={() => setSelectedStudent(null)} 
                        className="p-1.5 bg-white/20 hover:bg-white text-white hover:text-indigo-600 rounded-lg transition-all"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-6">
                  <div>
                    <label className="block text-[9px] font-black text-indigo-300 uppercase tracking-widest mb-2 px-1">Loại đơn</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setType('absence')}
                        className={`py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest border-2 transition-all ${
                          type === 'absence' 
                            ? 'bg-indigo-50 border-indigo-600 text-indigo-600' 
                            : 'bg-white border-slate-100 text-slate-400 hover:border-indigo-200'
                        }`}
                      >
                        Nghỉ học
                      </button>
                      <button
                        type="button"
                        onClick={() => setType('late')}
                        className={`py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest border-2 transition-all ${
                          type === 'late' 
                            ? 'bg-indigo-50 border-indigo-600 text-indigo-600' 
                            : 'bg-white border-slate-100 text-slate-400 hover:border-indigo-200'
                        }`}
                      >
                        Đi muộn
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[9px] font-black text-indigo-300 uppercase tracking-widest mb-2 px-1">Ngày vắng mặt / đi muộn</label>
                    <input 
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-sm font-bold outline-none focus:border-indigo-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] font-black text-indigo-300 uppercase tracking-widest mb-2 px-1">Lý do chi tiết</label>
                  <textarea 
                    rows={5}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Vui lòng ghi rõ lý do để Ban Giám Hiệu xem xét..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-4 text-sm font-bold outline-none focus:border-indigo-400 resize-none shadow-inner"
                  />
                </div>

                <div className="pt-6 border-t border-indigo-50">
                  <button 
                    type="submit"
                    disabled={loading || !selectedStudent || !reason}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black py-4.5 rounded-2xl text-xs uppercase tracking-[0.2em] transition-all shadow-[0_10px_30px_rgba(79,70,229,0.3)] active:scale-95 flex items-center justify-center gap-3"
                  >
                    {loading ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        {editingId ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                        {editingId ? 'Cập nhật đơn' : 'Gửi hồ sơ xin phép'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
