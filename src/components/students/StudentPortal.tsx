import React, { useState, useEffect, useRef } from "react";
import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  serverTimestamp,
  query,
  orderBy,
  updateDoc,
  where,
  writeBatch,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { db, storage, handleFirestoreError, OperationType, auth } from "../../lib/firebase";
import { Student, Class, AttendanceRecord, AppAccount } from "../../types";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../../lib/utils";
import {
  Plus,
  Search,
  Trash2,
  UserPlus,
  Filter,
  ChevronRight,
  Hash,
  X,
  Edit2,
  Calendar,
  Phone,
  History,
  ShieldAlert,
  CheckCircle2,
  User,
  BookOpen,
  Upload,
  Loader2,
  MapPin,
  Camera,
  GraduationCap,
} from "lucide-react";
import { format } from "date-fns";

import { ClassSelectorModal } from '../common/ClassSelectorModal';

export function StudentPortal({ 
  userProfile, 
  selectedClassId = 'all', 
  onSelectClass,
  globalClasses = []
}: { 
  userProfile?: AppAccount | null, 
  selectedClassId?: string | 'all',
  onSelectClass?: (id: string | 'all') => void,
  globalClasses?: Class[]
}) {
  const [students, setStudents] = useState<Student[]>([]);
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [classes, setClasses] = useState<Class[]>(globalClasses);

  useEffect(() => {
    setClasses(globalClasses);
  }, [globalClasses]);

  const canEdit = userProfile?.role === 'board' || !!userProfile?.permissions?.canEditInfo;
  const canManage = userProfile?.role === 'board' || userProfile?.permissions?.canAccessClasses === 'detail';
  const canViewDetail = canManage;
  const canViewOverview = canViewDetail || userProfile?.permissions?.canAccessClasses === 'overview';

  // Modals
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [isAddingClass, setIsAddingClass] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [viewingClass, setViewingClass] = useState<Class | null>(null);

  // Forms
  const [studentForm, setStudentForm] = useState({
    name: "",
    studentCode: "",
    classId: "",
    rfidUid: "",
    dob: "",
    parentContact: "",
    photoUrl: "",
  });
  const [classForm, setClassForm] = useState({ name: "", grade: "" });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Bulk Add
  const [isBulkAdding, setIsBulkAdding] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  // Confirm Delete
  const [confirmDelete, setConfirmDelete] = useState<{
    show: boolean;
    type: "student" | "class";
    id: string;
    name: string;
  } | null>(null);

  // Seeding
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedProgress, setSeedProgress] = useState(0);
  const [filterGrade, setFilterGrade] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<'classes' | 'students'>('classes');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper to remove accents for search
  const removeAccents = (str: string) => {
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  };

  // Memoized filtered students
  const filteredStudents = React.useMemo(() => {
    if (!searchTerm.trim()) return students;
    const search = removeAccents(searchTerm);
    return students.filter(s => 
      removeAccents(s.name).includes(search) || 
      removeAccents(s.studentCode || "").includes(search)
    );
  }, [students, searchTerm]);

  // Data
  const [studentHistory, setStudentHistory] = useState<AttendanceRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Safe helper for date formatting to prevent crashes with invalid timestamps
  const safeFormat = (timestamp: any, formatStr: string) => {
    if (!timestamp) return "N/A";
    try {
      const date = typeof timestamp.toDate === 'function' ? timestamp.toDate() : new Date(timestamp);
      if (isNaN(date.getTime())) return "Invalid Date";
      return format(date, formatStr);
    } catch (e) {
      return "Format Err";
    }
  };

  const fetchStudents = async () => {
    try {
      const q = query(collection(db, "students"), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      setStudents(
        snapshot.docs.map((d) => ({ ...d.data(), id: d.id })) as Student[],
      );
    } catch (error) {
      console.error("Error fetching students:", error);
    }
  };

  const fetchClasses = async () => {
    try {
      const snapshot = await getDocs(collection(db, "classes"));
      setClasses(
        snapshot.docs.map((d) => ({ ...d.data(), id: d.id })) as Class[],
      );
    } catch (error) {
      console.error("Error fetching classes:", error);
    }
  };

  useEffect(() => {
    // Only set up listeners if we have a user and they are fully authenticated
    const user = auth.currentUser;
    if (!user) {
      setStudents([]);
      return;
    }

    // Set up a real-time listener for students to make the UI ultra-responsive
    const unsubStudents = onSnapshot(collection(db, "students"), (snapshot) => {
      setStudents(snapshot.docs.map((d) => ({ ...d.data(), id: d.id })) as Student[]);
    }, (error) => {
      // Quietly ignore initial permission errors
      if (error.code !== 'permission-denied') {
        console.error("Students snapshot error:", error);
      }
    });

    return () => {
      unsubStudents();
    };
  }, [auth.currentUser?.uid]);

  // Sync viewingClass with global selectedClassId
  useEffect(() => {
    if (selectedClassId !== 'all') {
      const cls = classes.find(c => c.id === selectedClassId);
      if (cls) {
        setViewingClass(cls);
      }
    } else {
      setViewingClass(null);
    }
  }, [selectedClassId, classes]);

  // Sync viewingStudent with the main students list to reflect edits immediately
  useEffect(() => {
    if (viewingStudent) {
      const updated = students.find((s) => s.id === viewingStudent.id);
      if (updated && JSON.stringify(updated) !== JSON.stringify(viewingStudent)) {
        setViewingStudent(updated);
      }
    }
  }, [students, viewingStudent?.id]);

  useEffect(() => {
    if (viewingStudent) {
      const fetchHistory = async () => {
        setLoadingHistory(true);
        try {
          const q = query(
            collection(db, "attendance"),
            where("studentId", "==", viewingStudent.id),
            orderBy("timestamp", "desc"),
          );
          const snap = await getDocs(q);
          setStudentHistory(
            snap.docs.map(
              (d) => ({ ...d.data(), id: d.id }) as AttendanceRecord,
            ),
          );
        } catch (e) {
          console.error(e);
        } finally {
          setLoadingHistory(false);
        }
      };
      fetchHistory();
    }
  }, [viewingStudent?.id]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      // Basic validation
      if (file.size > 5 * 1024 * 1024) {
        alert("Kích thước ảnh quá lớn. Vui lòng chọn ảnh dưới 5MB.");
        return;
      }
      
      if (!file.type.startsWith('image/')) {
        alert("Vui lòng chỉ chọn tệp hình ảnh.");
        return;
      }
      
      setSelectedFile(file);
    }
  };

  const uploadFile = async (file: File): Promise<string> => {
    setIsUploading(true);
    setUploadProgress(0);
    try {
      // Create a more structured path
      const extension = file.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${extension}`;
      const fileRef = ref(storage, `avatars/${fileName}`);
      
      const uploadTask = uploadBytesResumable(fileRef, file);

      return new Promise((resolve, reject) => {
        uploadTask.on(
          "state_changed",
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            setUploadProgress(progress);
          },
          (error) => {
            console.error("Storage upload error:", error);
            setIsUploading(false);
            
            let message = "Lỗi khi tải ảnh lên.";
            if (error.code === 'storage/unauthorized') {
              message = "Không có quyền tải ảnh lên. Vui lòng kiểm tra cấu hình Firebase Storage Rules.";
            } else if (error.code === 'storage/canceled') {
              message = "Tải ảnh bị hủy.";
            } else if (error.code === 'storage/unknown') {
              message = "Lỗi không xác định từ Storage.";
            }
            
            reject(new Error(message));
          },
          async () => {
            try {
              const url = await getDownloadURL(uploadTask.snapshot.ref);
              setIsUploading(false);
              resolve(url);
            } catch (err) {
              console.error("Error getting download URL:", err);
              reject(err);
            }
          }
        );
      });
    } catch (err) {
      console.error("Upload logic error:", err);
      setIsUploading(false);
      throw err;
    }
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let photoUrl = studentForm.photoUrl;

      if (selectedFile) {
        try {
          setUploadError(null);
          photoUrl = await uploadFile(selectedFile);
        } catch (uploadErr: any) {
          const msg = uploadErr.message || "Tải ảnh lên thất bại.";
          setUploadError(msg);
          alert(msg + " Bạn vẫn có thể tiếp tục lưu mà không có ảnh.");
          if (!confirm("Tải ảnh thất bại. Bạn có muốn lưu hồ sơ mà không có ảnh không?")) {
            return;
          }
          photoUrl = ""; 
        }
      }

      const finalForm = { ...studentForm, photoUrl };

      if (editingStudent) {
        const studentRef = doc(db, "students", editingStudent.id);
        await updateDoc(studentRef, finalForm);
        
        // Sync to app_accounts
        const batch = writeBatch(db);
        // Try direct ID match first (the new scheme)
        batch.set(doc(db, "app_accounts", editingStudent.id), {
          displayName: finalForm.name,
          email: finalForm.parentContact || editingStudent.email || "",
          role: 'student',
          rfid: finalForm.rfidUid,
          class: classes.find(c => c.id === finalForm.classId)?.name || "",
          status: 'active',
          updatedAt: serverTimestamp()
        }, { merge: true });
        
        await batch.commit();
      } else {
        const studentRef = doc(collection(db, "students"));
        const studentId = studentRef.id;
        
        await setDoc(studentRef, {
          ...finalForm,
          id: studentId,
          createdAt: serverTimestamp(),
        });

        // Create app_account automatically for the student
        await setDoc(doc(db, "app_accounts", studentId), {
          id: studentId,
          displayName: finalForm.name,
          email: finalForm.parentContact || "",
          role: 'student',
          rfid: finalForm.rfidUid,
          status: 'active',
          class: classes.find(c => c.id === finalForm.classId)?.name || "",
          createdAt: serverTimestamp()
        });
      }
      setIsAddingStudent(false);
      setEditingStudent(null);
      setSelectedFile(null);
      setStudentForm({
        name: "",
        studentCode: "",
        classId: "",
        rfidUid: "",
        dob: "",
        parentContact: "",
        photoUrl: "",
      });
      fetchStudents();
    } catch (err) {
      console.error(err);
      alert(
        "Đã có lỗi xảy ra. Có thể là do quyền truy cập Storage chưa được thiết lập.",
      );
    }
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingClass) {
        await updateDoc(doc(db, "classes", editingClass.id), classForm);
      } else {
        await addDoc(collection(db, "classes"), classForm);
      }
      setIsAddingClass(false);
      setEditingClass(null);
      setClassForm({ name: "", grade: "" });
      fetchClasses();
    } catch (err) {
      console.error(err);
    }
  };

  const generateSeedData = async () => {
    if (!confirm("Bạn có chắc muốn tạo 30 lớp và 1200 học sinh mẫu?")) return;
    setIsSeeding(true);
    setSeedProgress(0);
    try {
      const grades = [10, 11, 12];
      let done = 0;

      for (const grade of grades) {
        for (let i = 1; i <= 10; i++) {
          const className = `${grade}A${i}`;
          const classRef = await addDoc(collection(db, "classes"), {
            name: className,
            grade: grade.toString(),
          });
          const classId = classRef.id;

          let batch = writeBatch(db);

          // 20 males
          for (let j = 1; j <= 20; j++) {
            const mRef = doc(collection(db, "students"));
            batch.set(mRef, {
              name: `Nguyễn Văn ${j} - ${className}`,
              studentCode: `HS${grade}${i.toString().padStart(2, "0")}${j.toString().padStart(2, "0")}`,
              parentContact: "",
              classId: classId,
              rfidUid: `RFID-M${grade}${i}${j}`,
              dob: "",
              photoUrl: "",
            });
          }

          // 20 females
          for (let j = 1; j <= 20; j++) {
            const k = j + 20;
            const fRef = doc(collection(db, "students"));
            batch.set(fRef, {
              name: `Nguyễn Thị ${j} - ${className}`,
              studentCode: `HS${grade}${i.toString().padStart(2, "0")}${k.toString().padStart(2, "0")}`,
              parentContact: "",
              classId: classId,
              rfidUid: `RFID-F${grade}${i}${j}`,
              dob: "",
              photoUrl: "",
            });
          }

          await batch.commit();
          done++;
          setSeedProgress(Math.floor((done / 30) * 100));
        }
      }
      fetchClasses();
      fetchStudents();
      alert("Đã tạo xong 30 lớp và 1200 học sinh.");
    } catch (err) {
      console.error(err);
      alert("Lỗi khi tạo dữ liệu!");
    } finally {
      setIsSeeding(false);
    }
  };

  const handleBulkSubmit = async () => {
    if (!bulkText.trim() || !viewingClass) return;
    setIsBulkProcessing(true);
    try {
      const lines = bulkText.split("\n").filter((l) => l.trim().length > 0);
      const batch = writeBatch(db);
      
      for (const line of lines) {
        // format: Name | StudentCode | ParentEmail
        const parts = line.split(/[|\t,]+/).map((s) => s.trim());
        const name = parts[0] || "Chưa có tên";
        const studentCode =
          parts[1] ||
          `HS${Math.floor(Math.random() * 10000)
            .toString()
            .padStart(4, "0")}`;
        const parentContact = parts[2] || "";
        const id = doc(collection(db, "temp")).id;
        const rfidUid = `RFID-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

        const studentData = {
          id,
          name,
          studentCode,
          parentContact,
          classId: viewingClass.id,
          rfidUid,
          dob: "",
          photoUrl: "",
          createdAt: serverTimestamp(),
        };

        batch.set(doc(db, "students", id), studentData);

        // Also create app account
        batch.set(doc(db, "app_accounts", id), {
          id,
          displayName: name,
          email: parentContact || "",
          role: 'student',
          rfid: rfidUid,
          status: 'active',
          class: viewingClass.name,
          createdAt: serverTimestamp()
        });
      }
      
      await batch.commit();
      setIsBulkAdding(false);
      setBulkText("");
      fetchStudents();
    } catch (e) {
      console.error(e);
      handleFirestoreError(e, OperationType.WRITE, "bulk_student_import");
      alert("Lỗi khi thêm hàng loạt. Kiểm tra định dạng dữ liệu.");
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleDeleteStudent = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const student = students.find((s) => s.id === id);
    if (student) {
      setConfirmDelete({
        show: true,
        type: "student",
        id: id,
        name: student.name,
      });
    }
  };

  const handleDeleteClass = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const cls = classes.find((c) => c.id === id);
    if (cls) {
      setConfirmDelete({
        show: true,
        type: "class",
        id: id,
        name: cls.name,
      });
    }
  };

  const performDelete = async () => {
    if (!confirmDelete) return;
    const { type, id } = confirmDelete;
    try {
      if (type === "student") {
        const student = students.find(s => s.id === id);
        const batch = writeBatch(db);
        
        // Delete student record
        batch.delete(doc(db, "students", id));
        
        // Delete associated app account
        // 1. By ID (New consistent ID scheme)
        batch.delete(doc(db, "app_accounts", id));
        
        // 2. By RFID (Old scheme where RFID was the ID)
        if (student?.rfidUid) {
          batch.delete(doc(db, "app_accounts", student.rfidUid));
        }
        
        // 3. Search and delete by RFID field in accounts
        if (student?.rfidUid) {
          const q = query(collection(db, "app_accounts"), where("rfid", "==", student.rfidUid));
          const snap = await getDocs(q);
          snap.docs.forEach(d => batch.delete(d.ref));
        }

        await batch.commit();

        if (viewingStudent?.id === id) setViewingStudent(null);
        fetchStudents();
      } else {
        await deleteDoc(doc(db, "classes", id));
        fetchClasses();
      }
    } catch (error) {
      console.error("Delete error:", error);
      handleFirestoreError(error, OperationType.DELETE, `portal_delete_${type}_${id}`);
    } finally {
      setConfirmDelete(null);
    }
  };

  const openStudentEdit = (s: Student, e: React.MouseEvent) => {
    e.stopPropagation();
    setStudentForm({
      name: s.name,
      studentCode: s.studentCode || "",
      classId: s.classId,
      rfidUid: s.rfidUid,
      dob: s.dob || "",
      parentContact: s.parentContact || "",
      photoUrl: s.photoUrl || "",
    });
    setEditingStudent(s);
    setIsAddingStudent(true);
  };

  const openClassEdit = (c: Class, e: React.MouseEvent) => {
    e.stopPropagation();
    setClassForm({ name: c.name, grade: c.grade || "" });
    setEditingClass(c);
    setIsAddingClass(true);
  };

  return (
    <div className="space-y-10 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-1.5 h-6 bg-indigo-600 rounded-full" />
            <h2 className="text-2xl md:text-3xl font-black text-slate-900 uppercase tracking-tighter">
              Quản lý Lớp học
            </h2>
          </div>
          <p className="text-[10px] font-mono text-slate-400 uppercase tracking-[0.4em] font-black">
            Cơ cấu tổ chức & Hồ sơ nhân sự lớp
          </p>

          {/* Quick Context Switcher */}
          <div className="flex items-center gap-3 mt-6">
            <button 
              onClick={() => setIsSelectorOpen(true)}
              className="px-5 py-2.5 bg-slate-100 text-slate-900 rounded-xl border border-slate-200 hover:bg-white hover:shadow-lg transition-all active:scale-95 group shadow-sm flex items-center gap-2"
            >
              <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center group-hover:rotate-12 transition-transform shadow-lg shadow-indigo-200">
                <GraduationCap className="w-3.5 h-3.5" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest">Thay đổi Lớp xem</span>
            </button>

            {selectedClassId !== 'all' && (
              <button 
                onClick={() => {
                  onSelectClass?.('all');
                  setViewingClass(null);
                  setViewingStudent(null);
                }}
                className="px-5 py-2.5 text-slate-400 hover:text-rose-600 font-black text-[10px] uppercase tracking-widest transition-all"
              >
                Xem toàn trường
              </button>
            )}
          </div>

          <ClassSelectorModal 
            isOpen={isSelectorOpen}
            onClose={() => setIsSelectorOpen(false)}
            classes={globalClasses}
            selectedId={selectedClassId}
            onSelect={(id) => onSelectClass?.(id)}
            title="Quản lý hồ sơ theo lớp"
          />
        </div>
      </div>

      {!viewingClass && !viewingStudent &&
        (() => {
          const sortedClasses = [...classes].sort((a, b) => {
            return a.name.localeCompare(b.name, undefined, {
              numeric: true,
              sensitivity: "base",
            });
          });
          const filteredClasses =
            filterGrade === "all"
              ? sortedClasses
              : sortedClasses.filter((c) => c.grade === filterGrade);

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-8"
            >
              {/* Overview Toggle & Filters */}
              <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm">
                <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200/50">
                  <button 
                    onClick={() => setViewMode('classes')}
                    className={cn(
                      "px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all min-w-[140px]",
                      viewMode === 'classes' ? "bg-white text-indigo-600 shadow-lg border border-slate-100" : "text-slate-400 hover:text-slate-600"
                    )}
                  >
                    Danh sách Lớp
                  </button>
                  <button 
                    onClick={() => setViewMode('students')}
                    className={cn(
                      "px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all min-w-[140px]",
                      viewMode === 'students' ? "bg-white text-indigo-600 shadow-lg border border-slate-100" : "text-slate-400 hover:text-slate-600"
                    )}
                  >
                    Tất cả Học sinh
                  </button>
                </div>

                <div className="flex flex-col md:flex-row items-center gap-4 w-full xl:w-auto">
                  {viewMode === 'classes' ? (
                    <div className="flex gap-2 p-1.5 bg-slate-50 rounded-xl border border-slate-100 overflow-x-auto max-w-full no-scrollbar">
                      {["all", "10", "11", "12"].map((g) => (
                        <button
                          key={g}
                          onClick={() => setFilterGrade(g)}
                          className={cn(
                            "px-6 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all relative z-10 whitespace-nowrap",
                            filterGrade === g ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-600",
                          )}
                        >
                          {g === "all" ? "Toàn trường" : `Khối ${g}`}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="relative flex-1 md:w-80 w-full">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-300" />
                      <input
                        type="text"
                        placeholder="Tìm kiếm mọi học sinh..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200/60 rounded-2xl pl-11 pr-4 py-3 text-xs font-bold focus:border-indigo-500 focus:bg-white outline-none transition-all shadow-inner"
                      />
                    </div>
                  )}

                  {canManage && (
                    <button
                      onClick={() => {
                        if (viewMode === 'classes') {
                          setEditingClass(null);
                          setClassForm({ name: "", grade: "" });
                          setIsAddingClass(true);
                        } else {
                          setEditingStudent(null);
                          setStudentForm({
                            name: "", studentCode: "", classId: "", rfidUid: "", dob: "", parentContact: "", photoUrl: ""
                          });
                          setIsAddingStudent(true);
                        }
                      }}
                      className="bg-slate-900 text-white px-8 py-3 rounded-2xl font-black uppercase text-[9px] tracking-[0.2em] flex items-center gap-3 shadow-xl hover:bg-indigo-600 transition-all group shrink-0 w-full md:w-auto justify-center"
                    >
                      <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
                      {viewMode === 'classes' ? 'Thêm Lớp mới' : 'Thêm Học sinh'}
                    </button>
                  )}
                </div>
              </div>

              {viewMode === 'classes' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
                  {filteredClasses.length === 0 && (
                    <div className="col-span-full py-40 text-center text-slate-200 font-mono text-xs uppercase tracking-[0.8em] animate-pulse">
                      KHÔNG_TÌM_THẤY_LỚP
                    </div>
                  )}
                  {filteredClasses.map((c, i) => {
                  const studentCount = students.filter(
                    (s) => s.classId === c.id,
                  ).length;
                  const themeColor = c.grade === "10" ? "indigo" : c.grade === "11" ? "emerald" : c.grade === "12" ? "rose" : "slate";
                  
                  return (
                    <motion.div
                      key={c.id}
                      onClick={() => {
                        setViewingClass(c);
                        onSelectClass?.(c.id);
                      }}
                      initial={{ opacity: 0, y: 30 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className={cn(
                        "group bg-white border-2 border-slate-100 rounded-[3.5rem] p-10 overflow-hidden transition-all hover:-translate-y-2 relative cursor-pointer",
                        themeColor === "indigo" ? "hover:border-indigo-200 hover:shadow-indigo-100" :
                        themeColor === "emerald" ? "hover:border-emerald-200 hover:shadow-emerald-100" :
                        "hover:border-rose-200 hover:shadow-rose-100"
                      )}
                    >
                      {/* Colorful background splashes */}
                      <div className={cn(
                        "absolute top-[-10%] right-[-10%] w-48 h-48 rounded-full blur-[60px] opacity-10 transition-all group-hover:opacity-20",
                        themeColor === "indigo" ? "bg-indigo-500" :
                        themeColor === "emerald" ? "bg-emerald-500" :
                        "bg-rose-500"
                      )} />

                      <div className="flex justify-between items-start mb-10 relative z-10">
                        <div>
                          <div className={cn(
                            "inline-block px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-[0.3em] mb-4 border",
                            themeColor === "indigo" ? "bg-indigo-50 text-indigo-600 border-indigo-100" :
                            themeColor === "emerald" ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                            "bg-rose-50 text-rose-600 border-rose-100"
                          )}>
                            KHỐI LỚP: {c.grade || "NA"}
                          </div>
                          <h3 className="text-3xl md:text-5xl font-black text-slate-900 uppercase tracking-tighter group-hover:text-indigo-600 transition-colors leading-none">
                            {c.name}
                          </h3>
                        </div>
                        <div className={cn(
                          "w-16 h-16 rounded-[2rem] border-2 border-white flex items-center justify-center shrink-0 shadow-lg transition-all transform group-hover:scale-110 group-hover:rotate-6",
                          themeColor === "indigo" ? "bg-indigo-600 text-white" :
                          themeColor === "emerald" ? "bg-emerald-600 text-white" :
                          "bg-rose-600 text-white"
                        )}>
                          <BookOpen className="w-8 h-8" />
                        </div>
                      </div>

                      <div className="flex justify-between items-end relative z-10">
                        <div className="flex items-center gap-4">
                          <div className="flex -space-x-4">
                            {[1, 2, 3].map((item) => (
                              <div
                                key={item}
                                className="w-10 h-10 rounded-full border-2 border-white bg-slate-100 shrink-0 flex items-center justify-center text-[10px] font-black text-slate-400"
                              >
                                {item}
                              </div>
                            ))}
                            {studentCount > 3 && (
                              <div className="w-10 h-10 rounded-full border-2 border-white bg-indigo-50 shrink-0 flex items-center justify-center text-[10px] font-black text-indigo-600">
                                +{studentCount - 3}
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-black leading-none mb-1">
                              Quy mô nhân sự
                            </p>
                            <p className="text-xl font-black text-slate-900 uppercase tracking-tighter">
                              {studentCount} Thành viên
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-2 items-center">
                          {canEdit && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingStudent(null);
                                setStudentForm({
                                  name: "",
                                  studentCode: "",
                                  classId: c.id,
                                  rfidUid: "",
                                  dob: "",
                                  parentContact: "",
                                  photoUrl: "",
                                });
                                setIsAddingStudent(true);
                              }}
                              className="p-3 text-emerald-500 hover:bg-emerald-50 rounded-2xl transition-all active:scale-90 flex items-center gap-2 group/btn"
                            >
                              <UserPlus className="w-5 h-5" />
                              <span className="text-[9px] font-black uppercase tracking-widest opacity-0 group-hover/btn:opacity-100 transition-opacity">
                                Thêm nhanh
                              </span>
                            </button>
                          )}
                          {canManage && (
                            <>
                              <button
                                onClick={(e) => openClassEdit(c, e)}
                                className="p-3 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-2xl transition-all active:scale-90"
                              >
                                <Edit2 className="w-5 h-5" />
                              </button>
                              <button
                                onClick={(e) => handleDeleteClass(c.id, e)}
                                className="p-3 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-2xl transition-all active:scale-90"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              /* All Students Grid View */
              <div className="bg-white rounded-[3rem] border border-slate-100 shadow-xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="p-8 pb-4 border-b border-slate-50 flex flex-col md:flex-row justify-between items-center gap-6">
                  <div>
                    <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight italic">Hồ sơ toàn trường</h3>
                    <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mt-1">{students.length} tài khoản định danh</p>
                  </div>
                  <div className="flex items-center gap-4 bg-indigo-50/50 px-4 py-2 rounded-xl border border-indigo-100">
                    <Filter className="w-4 h-4 text-indigo-400" />
                    <span className="text-[10px] font-black text-indigo-900 uppercase tracking-widest">{filteredStudents.length} Kết quả</span>
                  </div>
                </div>
                
                <div className="p-8">
                  {filteredStudents.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {filteredStudents.map((s, idx) => (
                        <motion.div
                          key={s.id}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: idx * 0.01 }}
                          onClick={() => setViewingStudent(s)}
                          className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl hover:border-indigo-100 transition-all group flex items-center gap-4 cursor-pointer relative overflow-hidden"
                        >
                           <div className="absolute top-0 right-0 p-4 opacity-[0.03] group-hover:opacity-10 transition-opacity">
                              <ShieldAlert className="w-12 h-12" />
                           </div>
                           <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-300 group-hover:bg-indigo-600 group-hover:border-indigo-600 group-hover:text-white transition-all flex-shrink-0 font-black text-lg overflow-hidden">
                             {s.photoUrl ? (
                               <img src={s.photoUrl} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-110" referrerPolicy="no-referrer" />
                             ) : s.name.charAt(0)}
                           </div>
                           <div className="flex-1 min-w-0">
                              <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors uppercase tracking-tight truncate">{s.name}</h4>
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest truncate">Lớp {classes.find(c => c.id === s.classId)?.name || 'N/A'}</p>
                              <p className="text-[8px] font-mono font-bold text-indigo-400 uppercase tracking-tighter mt-1">{s.studentCode}</p>
                           </div>
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-24 text-center">
                      <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 border border-slate-100 shadow-inner">
                        <Search className="w-8 h-8 text-slate-200" />
                      </div>
                      <h4 className="text-sm font-black text-slate-900 uppercase tracking-tight mb-2">Không tìm thấy học sinh</h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Thử tìm kiếm với tên hoặc mã số khác</p>
                    </div>
                  )}
                </div>
              </div>
              )}
            </motion.div>
          );
        })()}

      {/* Viewing Class Profile */}
      <AnimatePresence>
        {viewingClass && !viewingStudent && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col gap-10"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-8">
              <button
                onClick={() => {
                  setViewingClass(null);
                  onSelectClass?.('all');
                }}
                className="text-slate-400 hover:text-slate-900 flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.3em] transition-all group"
              >
                <div className="w-10 h-10 rounded-2xl bg-white border border-slate-200 flex items-center justify-center group-hover:border-slate-900 group-hover:bg-slate-900 group-hover:text-white transition-all">
                  <ChevronRight className="w-5 h-5 rotate-180" />
                </div>
                Trở lại danh sách lớp
              </button>
              <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
                {canEdit && (
                  <>
                    <button
                      onClick={() => setIsBulkAdding(true)}
                      className="px-6 md:px-8 py-3 md:py-4 bg-indigo-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-900 transition-all shadow-sm flex gap-2 items-center justify-center w-full sm:w-auto"
                    >
                      <UserPlus className="w-4 h-4" /> THÊM HÀNG LOẠT
                    </button>
                    <button
                      onClick={(e) => {
                        setEditingStudent(null);
                        setStudentForm({
                          name: "",
                          studentCode: "",
                          classId: viewingClass.id,
                          rfidUid: "",
                          dob: "",
                          parentContact: "",
                          photoUrl: "",
                        });
                        setIsAddingStudent(true);
                      }}
                      className="px-6 md:px-8 py-3 md:py-4 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-sm flex gap-2 items-center justify-center w-full sm:w-auto"
                    >
                      <Plus className="w-4 h-4" /> THÊM 1 HỌC SINH
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="bg-white border-2 border-slate-100 rounded-[3rem] p-8 md:p-12 shadow-2xl shadow-slate-100 min-h-[500px]">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 border-b border-slate-100 pb-8 gap-6">
                <div>
                  <h3 className="text-3xl md:text-5xl font-black text-slate-900 uppercase tracking-tighter leading-none mb-2">
                    {viewingClass.name}
                  </h3>
                  <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-black">
                    KHỐI LỚP {viewingClass.grade || "NA"} •{" "}
                    {
                      students.filter((s) => s.classId === viewingClass.id)
                        .length
                    }{" "}
                    HỌC SINH
                  </p>
                </div>
                
                {/* Search in Class */}
                <div className="relative w-full md:w-96">
                  <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none">
                    <Search className={cn("w-4 h-4 transition-colors", searchTerm ? "text-indigo-600" : "text-slate-400")} />
                  </div>
                  <input
                    type="text"
                    placeholder="TÌM TÊN / MÃ HỌC SINH..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-14 pr-12 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl text-[10px] font-black uppercase tracking-widest focus:bg-white focus:border-indigo-600 focus:ring-0 transition-all outline-none"
                  />
                  {searchTerm && (
                    <button 
                      onClick={() => setSearchTerm("")}
                      className="absolute inset-y-0 right-4 flex items-center text-slate-300 hover:text-rose-500 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex -space-x-4 ml-auto">
                  {students
                    .filter((s) => s.classId === viewingClass.id)
                    .slice(0, 5)
                    .map((s) => (
                      <div
                        key={s.id}
                        className="w-12 h-12 rounded-full border-2 border-white bg-slate-100 shrink-0 overflow-hidden shadow-sm"
                      >
                        {s.photoUrl ? (
                          <img
                            src={s.photoUrl}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] font-black text-slate-400">
                            {s.name[0]}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredStudents
                  .filter((s) => s.classId === viewingClass.id)
                  .map((student, i) => (
                    <motion.div
                      key={student.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      onClick={() => {
                        setViewingStudent(student);
                      }}
                      className="flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-[2rem] hover:bg-white hover:border-indigo-100 hover:shadow-xl transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-4 overflow-hidden">
                        {student.photoUrl ? (
                          <img
                            src={student.photoUrl}
                            alt={student.name}
                            className="w-14 h-14 rounded-2xl object-cover border-2 border-white shadow-md shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 bg-white border-2 border-slate-100 rounded-2xl flex items-center justify-center text-slate-800 font-black text-lg shadow-md shrink-0 group-hover:text-indigo-600 transition-colors">
                            {student.name[0]}
                          </div>
                        )}
                        <div className="flex-1 overflow-hidden min-w-0 pr-4">
                          <h4 className="text-[13px] font-black text-slate-900 tracking-tighter uppercase truncate block w-full">
                            {student.name}
                          </h4>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-[9px] font-mono text-slate-400 uppercase tracking-widest truncate">
                              {student.studentCode || "N/A"}
                            </p>
                            {student.class && !student.classId && (
                              <>
                                <span className="w-0.5 h-0.5 rounded-full bg-slate-300" />
                                <p className="text-[9px] font-black text-indigo-500 uppercase tracking-widest">{student.class}</p>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-slate-300 shrink-0 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-all opacity-0 group-hover:opacity-100">
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </motion.div>
                  ))}
                {students.filter((s) => s.classId === viewingClass.id)
                  .length === 0 && (
                  <div className="col-span-full py-20 text-center text-slate-300 font-mono text-[10px] uppercase tracking-[0.5em] animate-pulse">
                    LỚP CHƯA CÓ HỌC SINH NÀO
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Viewing Student Full Profile */}
      <AnimatePresence>
        {viewingStudent && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col gap-10"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-8">
              <button
                onClick={() => setViewingStudent(null)}
                className="text-slate-400 hover:text-slate-900 flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.3em] transition-all group"
              >
                <div className="w-10 h-10 rounded-2xl bg-white border border-slate-200 flex items-center justify-center group-hover:border-slate-900 group-hover:bg-slate-900 group-hover:text-white transition-all">
                  <ChevronRight className="w-5 h-5 rotate-180" />
                </div>
                Trở lại danh sách lớp
              </button>
              <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
                {canEdit && (
                  <button
                    onClick={(e) => openStudentEdit(viewingStudent, e)}
                    className="px-6 md:px-8 py-3 md:py-4 bg-indigo-50 text-indigo-600 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 hover:text-white transition-all shadow-sm w-full sm:w-auto"
                  >
                    Điều chỉnh hồ sơ
                  </button>
                )}
                {canManage && (
                  <button
                    onClick={(e) => handleDeleteStudent(viewingStudent.id, e)}
                    className="px-6 md:px-8 py-3 md:py-4 bg-rose-50 text-rose-600 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-rose-600 hover:text-white transition-all shadow-sm w-full sm:w-auto"
                  >
                    Xóa vĩnh viễn
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-4 gap-10">
              {/* Profile Card */}
              <div className="bg-white border-2 border-slate-100 rounded-[3rem] p-10 xl:col-span-1 shadow-2xl shadow-slate-100 relative overflow-hidden">
                <div className="absolute inset-0 tech-grid opacity-[0.03] pointer-events-none" />
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full blur-[60px] translate-x-12 -translate-y-12" />

                <div className="flex flex-col items-center text-center mb-10 relative">
                  <div className="relative mb-8">
                    <div className="absolute -inset-4 bg-indigo-500/10 rounded-full blur-3xl animate-pulse" />
                    {viewingStudent.photoUrl ? (
                      <img
                        src={viewingStudent.photoUrl}
                        alt={viewingStudent.name}
                        className="w-40 h-40 rounded-[3rem] border-8 border-white object-cover shadow-2xl relative z-10"
                      />
                    ) : (
                      <div className="w-40 h-40 bg-slate-50 border-8 border-white rounded-[3rem] flex items-center justify-center text-slate-800 font-black text-6xl shadow-2xl relative z-10">
                      {(viewingStudent.name || "?")[0]}
                      </div>
                    )}
                  </div>
                  <h3 className="text-2xl md:text-3xl font-black text-slate-900 uppercase tracking-tighter leading-none mb-4">
                    {viewingStudent.name}
                  </h3>
                  <div className="inline-flex items-center gap-3 px-6 py-2 bg-slate-900 text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-full shadow-lg">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {classes.find((c) => c.id === viewingStudent.classId)
                      ?.name || viewingStudent.class || "UNASSIGNED"}
                  </div>
                </div>

                <div className="space-y-4 relative">
                  {[
                    {
                      icon: Hash,
                      label: "Identify Code",
                      value: viewingStudent.studentCode || "SYSTEM_GEN",
                    },
                    {
                      icon: Calendar,
                      label: "Date of Birth",
                      value: viewingStudent.birthday || viewingStudent.dob || "01/01/2000",
                    },
                    {
                      icon: MapPin,
                      label: "Hometown",
                      value: viewingStudent.hometown || "N/A",
                    },
                    {
                      icon: Phone,
                      label: "Guardian Link",
                      value: viewingStudent.parentContact || "SECURED",
                    },
                    {
                      icon: ShieldAlert,
                      label: "Biometric UID",
                      value: viewingStudent.rfidUid || viewingStudent.id,
                      variant: "indigo",
                    },
                  ].map((info, idx) => (
                    <div
                      key={idx}
                      className="p-5 bg-slate-50/50 border border-slate-100 rounded-[2rem] hover:bg-white hover:border-indigo-100 transition-all group"
                    >
                      <div className="flex items-center gap-4 mb-1">
                        <info.icon className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 transition-colors" />
                        <span className="text-[10px] uppercase tracking-[0.15em] font-mono text-slate-400 font-black">
                          {info.label}
                        </span>
                      </div>
                      <p
                        className={cn(
                          "text-xs font-black truncate font-mono uppercase",
                          info.variant === "indigo"
                            ? "text-indigo-600"
                            : "text-slate-800",
                        )}
                      >
                        {info.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Attendance History */}
              <div className="bg-white border-2 border-slate-100 rounded-[3rem] p-10 xl:col-span-3 shadow-2xl shadow-slate-100 relative">
                <div className="absolute inset-0 tech-grid opacity-[0.02] pointer-events-none" />
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-12 relative z-10">
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 bg-slate-900 rounded-[2rem] flex items-center justify-center shadow-xl shadow-slate-200">
                      <History className="w-8 h-8 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl md:text-2xl font-black text-slate-900 uppercase tracking-tighter leading-none">
                        Phân tích hành vi
                      </h3>
                      <p className="text-[10px] font-mono text-slate-400 uppercase tracking-[0.4em] font-black mt-2">
                        Dữ liệu di chuyển & Thời gian biểu
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-8 px-8 py-4 bg-slate-50 border border-slate-100 rounded-[2rem]">
                    <div className="text-center">
                      <span className="text-[9px] font-black text-slate-400 uppercase font-mono block mb-1">
                        On-Time
                      </span>
                      <span className="text-xl font-black text-emerald-500 font-mono">
                        {
                          studentHistory.filter((r) => r.status !== "late")
                            .length
                        }
                      </span>
                    </div>
                    <div className="w-px h-10 bg-slate-200" />
                    <div className="text-center">
                      <span className="text-[9px] font-black text-slate-400 uppercase font-mono block mb-1">
                        Delayed
                      </span>
                      <span className="text-xl font-black text-rose-500 font-mono">
                        {
                          studentHistory.filter((r) => r.status === "late")
                            .length
                        }
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 max-h-[600px] overflow-y-auto custom-scrollbar pr-4 pb-12 relative z-10">
                  {loadingHistory && (
                    <div className="py-40 text-center text-slate-200 font-mono text-[10px] uppercase tracking-[0.5em] animate-pulse">
                      EXECUTING_QUERY...
                    </div>
                  )}
                  {!loadingHistory && studentHistory.length === 0 && (
                    <div className="py-40 text-center text-slate-300 font-mono text-[10px] uppercase tracking-[0.5em] font-black">
                      NO_INTERACTION_HISTORY_FOUND
                    </div>
                  )}
                  {!loadingHistory &&
                    studentHistory.map((record, i) => (
                      <motion.div
                        key={record.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="group flex flex-col md:flex-row md:items-center justify-between p-6 bg-slate-50 border border-slate-100 rounded-[2.5rem] transition-all hover:bg-white hover:border-indigo-100 hover:shadow-xl relative overflow-hidden"
                      >
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />

                        <div className="flex items-center gap-8 relative z-10">
                          <div className="flex flex-col items-center">
                            <div className="text-[10px] font-mono font-black text-slate-400 uppercase tracking-widest mb-1">
                              {safeFormat(record.timestamp, "EEE")}
                            </div>
                            <div className="text-2xl font-black text-slate-900 font-mono leading-none">
                              {safeFormat(record.timestamp, "dd")}
                            </div>
                          </div>
                          <div className="w-px h-12 bg-slate-200" />
                          <div>
                            <div className="flex items-center gap-3 mb-2">
                              <div
                                className={cn(
                                  "w-2.5 h-2.5 rounded-full",
                                  record.status === "late"
                                    ? "bg-rose-500 shadow-[0_0_12px_#f43f5e]"
                                    : "bg-emerald-500 shadow-[0_0_12px_#10b981]",
                                )}
                              />
                              <span
                                className={cn(
                                  "text-[10px] font-black uppercase tracking-[0.2em]",
                                  record.status === "late"
                                    ? "text-rose-600"
                                    : "text-emerald-600",
                                )}
                              >
                                {record.status === "late"
                                  ? "DELAYED_ENTRY"
                                  : "AUTHORIZED_ACCESS"}
                              </span>
                            </div>
                            <p className="text-[9px] font-mono text-slate-400 uppercase tracking-widest font-black">
                              Gateway:{" "}
                              <span className="text-indigo-600">
                                {record.method?.toUpperCase() || "EXTERNAL"}
                              </span>{" "}
                              • Rel:{" "}
                              {safeFormat(record.timestamp, "MMMM yyyy").toUpperCase()}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 md:mt-0 text-left md:text-right relative z-10">
                          <p className="text-2xl md:text-4xl font-black text-slate-900 tracking-tighter leading-none group-hover:text-indigo-600 transition-colors">
                            {safeFormat(record.timestamp, "HH:mm")}
                            <span className="text-base font-normal text-slate-400 ml-1">
                              :{safeFormat(record.timestamp, "ss")}
                            </span>
                          </p>
                        </div>
                      </motion.div>
                    ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Class Modal */}
      <AnimatePresence>
        {isAddingClass && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[500] md:left-64 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-slate-200 p-8 max-w-sm w-full rounded-3xl shadow-2xl relative"
            >
              <h3 className="text-lg font-black text-slate-900 uppercase mb-6 tracking-tight">
                {editingClass ? "Sửa thông tin Lớp" : "Thêm Lớp học Mới"}
              </h3>
              <form onSubmit={handleSaveClass} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-widest">
                    Tên Lớp
                  </label>
                  <input
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-900 focus:border-cyan-500 outline-none shadow-sm"
                    placeholder="VD: 12A1"
                    value={classForm.name}
                    onChange={(e) =>
                      setClassForm({ ...classForm, name: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-widest">
                    Khối (Cấp độ)
                  </label>
                  <input
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-900 focus:border-cyan-500 outline-none shadow-sm"
                    placeholder="VD: 12"
                    value={classForm.grade}
                    onChange={(e) =>
                      setClassForm({ ...classForm, grade: e.target.value })
                    }
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsAddingClass(false)}
                    className="flex-1 border border-slate-200 text-slate-500 py-3 rounded-xl font-bold uppercase text-[10px] tracking-widest hover:bg-slate-50 transition-all"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-cyan-600 text-white py-3 rounded-xl font-bold uppercase text-[10px] tracking-widest shadow-lg"
                  >
                    Lưu
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Student Modal */}
      <AnimatePresence>
        {isAddingStudent && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[500] md:left-64 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-slate-200 p-6 md:p-8 max-w-lg w-full rounded-3xl shadow-2xl max-h-[95vh] overflow-y-auto custom-scrollbar relative"
            >
              <h3 className="text-xl font-black text-slate-900 uppercase mb-8 tracking-tight">
                {editingStudent ? "Cập nhật Học sinh" : "Thêm Học sinh Mới"}
              </h3>
              <form onSubmit={handleSaveStudent} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-widest pl-1">
                      Họ và Tên
                    </label>
                    <input
                      required
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-900 focus:border-indigo-500 outline-none placeholder:text-slate-300 shadow-sm"
                      placeholder="Tên học sinh"
                      value={studentForm.name}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, name: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-widest pl-1">
                      Mã HS
                    </label>
                    <input
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-900 focus:border-indigo-500 outline-none font-mono shadow-sm"
                      placeholder="HS_0000"
                      value={studentForm.studentCode}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          studentCode: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-widest pl-1">
                      Lớp
                    </label>
                    <select
                      required
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-900 focus:border-indigo-500 outline-none shadow-sm"
                      value={studentForm.classId}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          classId: e.target.value,
                        })
                      }
                    >
                      <option value="">Chọn Lớp...</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-widest pl-1">
                      Ngày Sinh
                    </label>
                    <input
                      type="date"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-900 focus:border-indigo-500 outline-none shadow-sm"
                      value={studentForm.dob}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, dob: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-widest pl-1">
                      Mã Thẻ RFID
                    </label>
                    <div className="flex gap-2">
                      <input
                        required
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-mono text-indigo-600 focus:border-indigo-500 outline-none shadow-sm"
                        value={studentForm.rfidUid}
                        onChange={(e) =>
                          setStudentForm({
                            ...studentForm,
                            rfidUid: e.target.value,
                          })
                        }
                        placeholder="Quét hoặc tạo..."
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setStudentForm({
                            ...studentForm,
                            rfidUid:
                              "RFID_" +
                              Math.random()
                                .toString(36)
                                .substr(2, 6)
                                .toUpperCase(),
                          })
                        }
                        className="bg-slate-50 border border-slate-200 p-3 rounded-xl hover:text-indigo-600 hover:border-indigo-200 transition-colors hidden md:block shadow-sm"
                      >
                        <Hash className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-4 md:col-span-2">
                    <label className="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-widest pl-1">
                      Ảnh Đại Diện
                    </label>

                    <div className="flex flex-col items-center gap-4 p-6 bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl transition-all hover:border-indigo-400 group">
                      <div className="relative">
                        {selectedFile || studentForm.photoUrl ? (
                          <div className="relative">
                            <img
                              src={
                                selectedFile
                                  ? URL.createObjectURL(selectedFile)
                                  : studentForm.photoUrl
                              }
                              alt="Biometric Preview"
                              className="w-32 h-32 rounded-[2.5rem] object-cover border-4 border-white shadow-xl"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedFile(null);
                                setStudentForm({
                                  ...studentForm,
                                  photoUrl: "",
                                });
                              }}
                              className="absolute -top-2 -right-2 w-8 h-8 bg-rose-500 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-rose-600 transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div
                            onClick={() => fileInputRef.current?.click()}
                            className="w-32 h-32 rounded-[2.5rem] bg-white border-2 border-slate-100 flex flex-col items-center justify-center text-slate-400 cursor-pointer hover:bg-indigo-50 hover:text-indigo-600 transition-all border-dashed"
                          >
                            <Camera className="w-8 h-8 mb-2" />
                            <span className="text-[10px] font-black uppercase tracking-tighter">
                              Capture
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="text-center">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-6 py-2 bg-white border border-slate-200 rounded-full text-[10px] font-black uppercase tracking-widest text-slate-600 hover:border-indigo-500 hover:text-indigo-600 transition-all shadow-sm"
                        >
                          Chọn tệp ảnh
                        </button>
                        <p className="text-[8px] font-mono text-slate-300 uppercase tracking-widest mt-2">
                          Định dạng JPG, PNG (Max 5MB)
                        </p>
                      </div>

                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        className="hidden"
                        accept="image/*"
                      />
                    </div>

                    {isUploading && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <div className="flex items-center gap-2">
                            <Loader2 className="w-3 h-3 text-indigo-600 animate-spin" />
                            <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">
                                Đang tải lên...
                            </span>
                          </div>
                          <span className="text-[10px] font-mono font-black text-indigo-600">
                            {Math.round(uploadProgress)}%
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${uploadProgress}%` }}
                            className="h-full bg-indigo-600 shadow-[0_0_10px_rgba(79,70,229,0.3)]"
                          />
                        </div>
                      </div>
                    )}

                    {uploadError && (
                      <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl">
                        <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest flex items-center gap-2">
                          <X className="w-3 h-3" />
                          {uploadError}
                        </p>
                        {uploadError.includes("quyền") && (
                          <p className="text-[8px] font-medium text-rose-400 mt-1 uppercase tracking-tight">
                            Vui lòng đảm bảo Firebase Storage đã được kích hoạt và Rules đã được triển khai.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 md:col-span-2 mt-2">
                    <label className="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-widest pl-1">
                      Email Phụ huynh (Để gửi thông báo)
                    </label>
                    <input
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-900 focus:border-indigo-500 outline-none shadow-sm"
                      placeholder="VD: phuhuynh@email.com"
                      value={studentForm.parentContact}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          parentContact: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="flex gap-4 pt-6">
                  <button
                    type="button"
                    onClick={() => setIsAddingStudent(false)}
                    className="flex-1 border border-slate-200 text-slate-500 py-4 rounded-xl font-bold uppercase text-[10px] tracking-widest hover:bg-slate-50 transition-all shadow-sm"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-indigo-600 text-white py-4 rounded-xl font-bold uppercase text-[10px] tracking-widest shadow-lg"
                  >
                    Lưu
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bulk Add Modal */}
      <AnimatePresence>
        {isBulkAdding && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[500] md:left-64 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-slate-200 p-6 md:p-8 max-w-2xl w-full rounded-3xl shadow-2xl relative"
            >
              <h3 className="text-xl font-black text-slate-900 uppercase mb-2 tracking-tight">
                Thêm Học sinh Hàng loạt
              </h3>
              <p className="text-[10px] uppercase font-mono tracking-widest text-slate-500 mb-6">
                Mỗi dòng là một học sinh. Mẫu (có thể dùng tab/phẩy/gạch dứt):
                <br />
                HỌ VÀ TÊN | MÃ HỌC SINH | EMAIL PHỤ HUYNH
              </p>

              <div className="space-y-6">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                  <textarea
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    className="w-full h-64 p-4 text-sm font-mono text-slate-800 focus:outline-none bg-transparent resize-none leading-relaxed"
                    placeholder={`Nguyễn Văn A | HS001 | adam@email.com\nTrần Thị B | HS002 | bob@email.com\nLê Văn C | HS003 | charlie@email.com`}
                  />
                </div>

                <div className="flex gap-4 pt-2">
                  <button
                    onClick={() => setIsBulkAdding(false)}
                    className="flex-1 border border-slate-200 text-slate-500 py-4 rounded-xl font-bold uppercase text-[10px] tracking-widest hover:bg-slate-50 transition-all shadow-sm"
                  >
                    Hủy
                  </button>
                  <button
                    onClick={handleBulkSubmit}
                    disabled={isBulkProcessing || !bulkText.trim()}
                    className="flex-1 bg-indigo-600 text-white py-4 rounded-xl font-bold uppercase text-[10px] tracking-widest hover:bg-indigo-700 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isBulkProcessing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    {isBulkProcessing ? "Đang nhập..." : "Bắt đầu Import"}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Confirm Delete Modal */}
      <AnimatePresence>
        {confirmDelete && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[600] md:left-64 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-slate-200 p-8 max-w-sm w-full rounded-[2.5rem] shadow-2xl text-center relative"
            >
              <div className="w-20 h-20 bg-rose-50 rounded-[2rem] flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-10 h-10 text-rose-500" />
              </div>
              <h3 className="text-xl font-black text-slate-900 uppercase mb-2 tracking-tight">
                Xác nhận xóa
              </h3>
              <p className="text-sm text-slate-500 mb-8 px-4 leading-relaxed">
                Bạn có chắc chắn muốn xóa{" "}
                {confirmDelete.type === "student" ? "học sinh" : "lớp học"}{" "}
                <span className="font-black text-slate-900">
                  {confirmDelete.name}
                </span>
                ? Hành động này không thể hoàn tác.
              </p>

              <div className="flex gap-4">
                <button
                  onClick={() => setConfirmDelete(null)}
                  className="flex-1 border border-slate-200 text-slate-500 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-50 transition-all transition-all"
                >
                  Hủy bỏ
                </button>
                <button
                  onClick={performDelete}
                  className="flex-1 bg-rose-500 text-white py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-rose-100 hover:bg-rose-600 transition-all"
                >
                  Đồng ý xóa
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
