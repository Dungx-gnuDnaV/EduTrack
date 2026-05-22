import React, { useState, useEffect, useRef } from "react";
import { db, handleFirestoreError, OperationType } from "../../../lib/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  getDoc,
  setDoc,
  writeBatch,
  serverTimestamp,
  getDocs,
  addDoc,
} from "firebase/firestore";
import { motion, AnimatePresence } from "motion/react";
import {
  Plus,
  Search,
  ShieldAlert,
  BookOpen,
  GraduationCap,
  RefreshCw,
  FileSpreadsheet,
  Users,
  UserCog,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  ShieldCheck,
  Layers,
  LogIn,
  Home,
  Scan,
  Activity,
  Trophy,
  Clock,
  Lock,
  Unlock,
  Key,
} from "lucide-react";
import * as XLSX from "xlsx";
import { cn } from "../../../lib/utils";
import {
  AppAccount,
  UserRole,
  Class,
  DEFAULT_PERMISSIONS,
} from "../../../types";

const PERMISSIONS_LIST = [
  {
    id: "canAccessHome",
    label: "Trang chủ",
    icon: Home,
    description: "Cho phép truy cập trang chủ",
  },
  {
    id: "canAccessAttendance",
    label: "Điểm danh",
    icon: Scan,
    description: "Sử dụng Camera/RFID để quét điểm danh",
  },
  {
    id: "canAccessStats",
    label: "Thống kê",
    icon: Activity,
    description: "Truy cập biểu đồ & báo cáo",
    type: "select",
    options: [
      { id: "none", label: "Không" },
      { id: "view", label: "Xem" },
      { id: "export", label: "Xuất Excel" },
    ],
  },
  {
    id: "conduct",
    label: "Nội quy & Thi đua",
    icon: Trophy,
    description: "Quản lý thi đua",
    type: "group",
    items: [
      { id: "viewRanking", label: "Xem bảng xếp hạng" },
      { id: "reportViolation", label: "Ghi nhận vi phạm" },
      { id: "applyLeave", label: "Làm đơn xin phép" },
      { id: "approveLeave", label: "Quyền duyệt đơn" },
      { id: "searchRules", label: "Tra cứu nội quy" },
      { id: "editRules", label: "Điều chỉnh nội quy" },
    ],
  },
  {
    id: "canAccessClasses",
    label: "Lớp học",
    icon: Users,
    description: "Quản lý & xem lớp học",
    type: "select",
    options: [
      { id: "none", label: "Không" },
      { id: "overview", label: "Tổng quan" },
      { id: "detail", label: "Chi tiết" },
    ],
  },
  {
    id: "settings",
    label: "Cài đặt hệ thống",
    icon: UserCog,
    description: "Cấu hình các mục cài đặt",
    type: "group",
    items: [
      { id: "schedule", label: "Cài đặt lịch" },
      { id: "banner", label: "Cài đặt Banner" },
      { id: "countdown", label: "Cài đặt bộ đếm" },
      { id: "navbar", label: "Cài đặt Navbar" },
      { id: "accounts", label: "Quản lý tài khoản" },
      { id: "viewSchedule", label: "Xem Thời khóa biểu" },
    ],
  },
  {
    id: "canAccessFooter",
    label: "Điều chỉnh Footer",
    icon: Edit2,
    description: "Cho phép sửa thông tin chân trang",
  },
];

const AccountRow = React.memo(
  ({
    acc,
    onEdit,
    onDelete,
  }: {
    acc: AppAccount;
    onEdit: () => void;
    onDelete: () => void;
  }) => {
    return (
      <div className="flex items-center justify-between p-2.5 px-4 bg-white hover:bg-slate-50/80 rounded-2xl border border-transparent hover:border-slate-100 transition-all group">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center font-black text-slate-400 text-xs shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm">
            {acc.displayName?.[0]?.toUpperCase() || "?"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-black uppercase text-slate-900 truncate group-hover:text-indigo-600 transition-colors">
                {acc.displayName}
              </p>
              {(acc as any).class && (
                <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-[8px] font-black rounded-lg uppercase border border-indigo-100">
                  {(acc as any).class}
                </span>
              )}
            </div>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate mt-0.5">
              {acc.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 shrink-0">
          {acc.rfid && (
            <div className="hidden xl:block text-right w-24">
              <p className="text-[7px] font-black text-slate-300 uppercase tracking-widest mb-0.5">
                Mã thẻ RFID
              </p>
              <p className="text-[10px] font-mono font-black text-slate-500 group-hover:text-indigo-600 transition-colors truncate">
                {acc.rfid}
              </p>
            </div>
          )}

          <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl shadow-sm border border-slate-100 opacity-0 group-hover:opacity-100 transition-all">
            <button
              onClick={onEdit}
              className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
              title="Chỉnh sửa"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              onClick={onDelete}
              className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
              title="Xóa"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  },
);

export function AccountsTab({
  classes,
  setMessage,
  userProfile,
}: {
  classes: Class[];
  setMessage: (msg: any) => void;
  userProfile: AppAccount | null;
}) {
  const [accounts, setAccounts] = useState<AppAccount[]>([]);
  const [accountSubTab, setAccountSubTab] = useState<UserRole>("board");
  const [accountSearch, setAccountSearch] = useState("");
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isClassSelectorOpen, setIsClassSelectorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AppAccount | null>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);

  const [guestSecurity, setGuestSecurity] = useState<{ password?: string; passwordEnabled?: boolean }>({});
  const [guestInputPassword, setGuestInputPassword] = useState("");
  const [newGuestPassword, setNewGuestPassword] = useState("");
  const [newPasswordEnabled, setNewPasswordEnabled] = useState(false);

  useEffect(() => {
    if (showAddAccount && editingAccount?.id === "GROUP_ROLE_guest") {
      setGuestInputPassword("");
      getDoc(doc(db, "role_configs", "guest_security")).then((snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setGuestSecurity(data);
          setNewPasswordEnabled(!!data.passwordEnabled);
          setNewGuestPassword(data.password || "");
        } else {
          setGuestSecurity({ password: "", passwordEnabled: false });
          setNewPasswordEnabled(false);
          setNewGuestPassword("");
        }
      }).catch((err) => {
        console.error("Lỗi khi tải cấu hình bảo mật khách:", err);
      });
    }
  }, [showAddAccount, editingAccount]);

  const [newAccount, setNewAccount] = useState<Partial<AppAccount>>({
    email: "",
    displayName: "",
    role: "student",
    rfid: "",
    status: "active",
    permissions: DEFAULT_PERMISSIONS,
  });

  useEffect(() => {
    const q = query(
      collection(db, "app_accounts"),
      where("role", "==", accountSubTab),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setAccounts(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AppAccount),
        );
      },
      (error) => {
        if (error.code !== "permission-denied") {
          handleFirestoreError(
            error,
            OperationType.GET,
            `app_accounts/${accountSubTab}`,
          );
        }
      },
    );
    return () => unsub();
  }, [accountSubTab]);

  const filteredAccounts = React.useMemo(() => {
    return accounts.filter(
      (a) =>
        !accountSearch ||
        a.displayName.toLowerCase().includes(accountSearch.toLowerCase()) ||
        a.email.toLowerCase().includes(accountSearch.toLowerCase()),
    );
  }, [accounts, accountSearch]);

  const handleCreateAccount = async () => {
    if (!newAccount.email || !newAccount.displayName) {
      setMessage({ type: "error", text: "Vui lòng nhập tên và email Google!" });
      return;
    }
    setSaving(true);
    try {
      if (editingAccount?.id.startsWith("GROUP_ROLE_")) {
        const role = editingAccount.role;

        if (role === "guest") {
          const isSuperAdminUser = userProfile?.email?.toLowerCase().trim() === "nguyenvandung19112010@gmail.com";
          if (isSuperAdminUser) {
            if (newPasswordEnabled && !newGuestPassword.trim()) {
              setMessage({ type: "error", text: "Vui lòng nhập mật khẩu thiết lập cho nhóm khách!" });
              setSaving(false);
              return;
            }
            await setDoc(doc(db, "role_configs", "guest_security"), {
              password: newGuestPassword.trim(),
              passwordEnabled: newPasswordEnabled,
              updatedAt: serverTimestamp(),
            });
          } else if (guestSecurity?.passwordEnabled && guestSecurity?.password) {
            if (guestInputPassword.trim() !== guestSecurity.password.trim()) {
              setMessage({ type: "error", text: "Mật khẩu xác thực quyền nhóm khách không chính xác!" });
              setSaving(false);
              return;
            }
          }
        }

        await setDoc(doc(db, "role_configs", role), {
          permissions: newAccount.permissions,
          updatedAt: serverTimestamp(),
        });
        setMessage({
          type: "success",
          text: "Đã cập nhật thẩm quyền nhóm thành công!",
        });
        setShowAddAccount(false);
        setEditingAccount(null);
        return;
      }

      const role = newAccount.role || "student";
      const id = editingAccount?.id || newAccount.email.toLowerCase().trim();
      const rfid = newAccount.rfid;
      const studentClass = (newAccount as any).class || "";

      let classId = "";
      if (studentClass && role === "student") {
        const normalizedClassName = studentClass.trim().toUpperCase();
        const existingClass = classes.find(
          (c) => c.name.trim().toUpperCase() === normalizedClassName,
        );

        if (existingClass) {
          classId = existingClass.id;
        } else {
          const newClassRef = await addDoc(collection(db, "classes"), {
            name: studentClass.trim(),
            grade: studentClass.match(/\d+/)?.[0] || "10",
          });
          classId = newClassRef.id;
        }
      }

      const accountData = {
        ...newAccount,
        id,
        email: newAccount.email.toLowerCase().trim(),
        createdAt: editingAccount?.createdAt || serverTimestamp(),
        lastLogin: editingAccount?.lastLogin || null,
      };

      await setDoc(doc(db, "app_accounts", id), accountData, { merge: true });

      if (role === "student") {
        await setDoc(
          doc(db, "students", id),
          {
            id: id,
            name: newAccount.displayName,
            email: newAccount.email.toLowerCase().trim(),
            class: studentClass,
            classId: classId,
            rfidUid: rfid || `RFID_TEMP_${id}`,
            birthday: (newAccount as any).birthday || "",
            hometown: (newAccount as any).hometown || "",
            createdAt: editingAccount?.createdAt || serverTimestamp(),
            status: "active",
          },
          { merge: true },
        );
      }

      setMessage({
        type: "success",
        text: editingAccount
          ? "Đã cập nhật tài khoản thành công!"
          : "Đã tạo tài khoản thành công!",
      });
      setShowAddAccount(false);
      setEditingAccount(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, "app_accounts");
      setMessage({ type: "error", text: "Lỗi khi lưu tài khoản." });
    } finally {
      setSaving(false);
    }
  };

  const handleSyncAllStudents = async () => {
    if (!confirm("Bạn có muốn đồng bộ lại toàn bộ tài khoản học sinh không?"))
      return;
    setSaving(true);
    try {
      const studentAccounts = accounts.filter((a) => a.role === "student");
      const batch = writeBatch(db);

      for (const acc of studentAccounts) {
        let classId = "";
        if (acc.class) {
          const normalized = acc.class.trim().toUpperCase();
          const found = classes.find(
            (c: any) => c.name.trim().toUpperCase() === normalized,
          );
          if (found) classId = found.id;
        }

        batch.set(
          doc(db, "students", acc.id),
          {
            id: acc.id,
            name: acc.displayName,
            email: acc.email,
            class: acc.class || "",
            classId: classId,
            rfidUid: acc.rfid || `RFID_TEMP_${acc.id}`,
            birthday: (acc as any).birthday || "",
            hometown: (acc as any).hometown || "",
            createdAt: acc.createdAt || serverTimestamp(),
            status: acc.status || "active",
          },
          { merge: true },
        );
      }

      await batch.commit();
      setMessage({
        type: "success",
        text: `Đã đồng bộ ${studentAccounts.length} học sinh!`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, "batch_sync_students");
    } finally {
      setSaving(false);
    }
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaving(true);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];

        const batch = writeBatch(db);
        let count = 0;
        const classCache: Record<string, string> = {};
        const classesSnap = await getDocs(collection(db, "classes"));
        classesSnap.docs.forEach(
          (d) => (classCache[d.data().name.trim().toUpperCase()] = d.id),
        );

        for (let i = 1; i < data.length; i++) {
          const row = data[i];
          if (!row || row.length < 2) continue;

          const name = String(row[1] || "").trim();
          const studentClass = String(row[2] || "").trim();
          const birthday = String(row[3] || "").trim();
          const hometown = String(row[4] || "").trim();
          const email = String(row[5] || "").trim();
          const rfid = String(row[6] || "").trim();

          if (!email || !name) continue;

          let classId = "";
          if (studentClass) {
            const normalized = studentClass.trim().toUpperCase();
            if (classCache[normalized]) {
              classId = classCache[normalized];
            } else {
              const newClassRef = await addDoc(collection(db, "classes"), {
                name: studentClass.trim(),
                grade: studentClass.match(/\d+/)?.[0] || "10",
              });
              classId = newClassRef.id;
              classCache[normalized] = classId;
            }
          }

          const id = email.toLowerCase().trim();
          const accountData = {
            id,
            displayName: name,
            email,
            role: "student" as UserRole,
            rfid: rfid || null,
            status: "active",
            createdAt: serverTimestamp(),
            class: studentClass,
            birthday,
            hometown,
          };

          batch.set(doc(db, "app_accounts", id), accountData, { merge: true });
          batch.set(
            doc(db, "students", id),
            {
              id,
              name,
              email,
              class: studentClass,
              classId,
              birthday,
              hometown,
              rfidUid: rfid || `RFID_TEMP_${id}`,
              createdAt: serverTimestamp(),
              status: "active",
            },
            { merge: true },
          );
          count++;
        }

        if (count > 0) {
          await batch.commit();
          setMessage({ type: "success", text: `Đã nhập ${count} tài khoản!` });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, "excel_import");
      } finally {
        setSaving(false);
      }
    };
    reader.readAsBinaryString(file);
  };

  const deleteAccount = async (id: string) => {
    try {
      const batch = writeBatch(db);
      const acc = accounts.find((a) => a.id === id);
      batch.delete(doc(db, "app_accounts", id));
      if (acc?.role === "student") {
        batch.delete(doc(db, "students", id));
      }
      await batch.commit();
      setMessage({ type: "success", text: "Đã xóa tài khoản!" });
      setDeletingId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, id);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Group Permissions Section */}
      <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-lg shadow-slate-200/30">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <h3 className="text-lg font-black uppercase tracking-tighter text-slate-900">
                Thẩm quyền nhóm
              </h3>
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                Đặt quyền hạn mặc định theo chức vụ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 w-full lg:w-auto">
            {["teacher", "student", "guest"].map((r) => (
              <button
                key={r}
                onClick={async () => {
                  const snap = await getDoc(doc(db, "role_configs", r));
                  const perms = snap.exists()
                    ? { ...DEFAULT_PERMISSIONS, ...snap.data().permissions }
                    : DEFAULT_PERMISSIONS;
                  setEditingAccount({
                    id: `GROUP_ROLE_${r}`,
                    email: `group@${r}.default`,
                    displayName: `Nhóm ${r === "teacher" ? "Giáo viên" : r === "student" ? "Học sinh" : "Khách"}`,
                    role: r as any,
                    permissions: perms,
                    createdAt: null,
                    status: "active",
                  });
                  setNewAccount({
                    role: r as any,
                    permissions: perms,
                    displayName: `Nhóm ${r === "teacher" ? "Giáo viên" : r === "student" ? "Học sinh" : "Khách"}`,
                    email: `group@${r}.default`,
                    status: "active",
                  } as any);
                  setShowAddAccount(true);
                }}
                className="flex-1 lg:flex-none px-5 py-3 bg-slate-50 border border-slate-100 rounded-xl text-[9px] font-black uppercase tracking-widest hover:border-indigo-200 hover:bg-white hover:text-indigo-600 transition-all flex items-center justify-center gap-2"
              >
                {r === "teacher" ? (
                  <BookOpen className="w-3.5 h-3.5" />
                ) : r === "student" ? (
                  <GraduationCap className="w-3.5 h-3.5" />
                ) : (
                  <Users className="w-3.5 h-3.5" />
                )}
                Nhóm {r === "teacher" ? "Giáo viên" : r === "student" ? "Học sinh" : "Khách"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-6">
        <div className="w-full xl:w-72 space-y-2 shrink-0">
          <div className="bg-white p-4 rounded-[2rem] border border-slate-100 shadow-sm space-y-1">
            {[
              {
                id: "board",
                label: "Ban giám hiệu",
                icon: ShieldAlert,
                color: "text-indigo-600",
                bg: "bg-indigo-50/50",
              },
              {
                id: "teacher",
                label: "Giáo viên",
                icon: BookOpen,
                color: "text-emerald-600",
                bg: "bg-emerald-50/50",
              },
              {
                id: "student",
                label: "Học sinh",
                icon: GraduationCap,
                color: "text-amber-600",
                bg: "bg-amber-50/50",
              },
              {
                id: "guest",
                label: "Khách",
                icon: Users,
                color: "text-teal-600",
                bg: "bg-teal-50/50",
              },
            ].map((group) => (
              <button
                key={group.id}
                onClick={() => setAccountSubTab(group.id as UserRole)}
                className={cn(
                  "w-full flex items-center gap-3 p-3 rounded-xl transition-all group border-2",
                  accountSubTab === group.id
                    ? `bg-white border-${group.color.split("-")[1]}-500 ${group.color} shadow-md`
                    : "bg-transparent border-transparent text-slate-400 hover:bg-slate-50",
                )}
              >
                <div
                  className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center transition-colors",
                    accountSubTab === group.id ? group.bg : "bg-slate-100",
                  )}
                >
                  <group.icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest">
                  {group.label}
                </span>
              </button>
            ))}
          </div>

          <div className="bg-white p-4 rounded-[2rem] border border-slate-100 shadow-sm space-y-2">
            <button
              onClick={() => {
                setEditingAccount(null);
                setNewAccount({
                  email: "",
                  displayName: "",
                  role: accountSubTab,
                  rfid: "",
                  status: "active",
                  permissions: DEFAULT_PERMISSIONS,
                } as any);
                setShowAddAccount(true);
              }}
              className="w-full py-3.5 bg-slate-900 text-white rounded-xl font-black uppercase text-[9px] tracking-widest flex items-center justify-center gap-2 hover:bg-indigo-600 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm tài khoản
            </button>

            {accountSubTab === "student" && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleSyncAllStudents}
                  disabled={saving}
                  className="py-3 bg-indigo-50 text-indigo-700 rounded-xl font-black uppercase text-[8px] tracking-tight flex flex-col items-center justify-center gap-1 hover:bg-indigo-100 transition-all border border-indigo-100"
                >
                  <RefreshCw
                    className={cn("w-3 h-3", saving && "animate-spin")}
                  />
                  Đồng bộ
                </button>
                <button
                  onClick={() => excelInputRef.current?.click()}
                  disabled={saving}
                  className="py-3 bg-emerald-50 text-emerald-700 rounded-xl font-black uppercase text-[8px] tracking-tight flex flex-col items-center justify-center gap-1 hover:bg-emerald-100 transition-all border border-emerald-100"
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  Excel
                </button>
                <input
                  type="file"
                  ref={excelInputRef}
                  hidden
                  accept=".xlsx, .xls"
                  onChange={handleImportExcel}
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="bg-white border border-slate-100 rounded-[2rem] shadow-xl overflow-hidden flex flex-col h-full min-h-[600px] max-h-[800px]">
            <div className="p-6 md:p-8 border-b border-slate-50 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm md:text-base font-black uppercase tracking-tight flex items-center gap-2">
                  <Users className="w-4 h-4 text-slate-400" />
                  Danh sách{" "}
                  {accountSubTab === "board"
                    ? "BGH"
                    : accountSubTab === "teacher"
                      ? "Giáo viên"
                      : accountSubTab === "student"
                        ? "Học sinh"
                        : "Khách"}
                </h3>
                <span className="px-3 py-1 bg-slate-50 border border-slate-100 rounded-full text-[9px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">
                  {accounts.length} Tài khoản
                </span>
              </div>
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-300" />
                <input
                  type="text"
                  placeholder="Tìm kiếm..."
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-lg text-[9px] font-black uppercase tracking-widest focus:bg-white focus:border-indigo-600 transition-all outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-1 custom-scrollbar">
              {filteredAccounts.map((acc) => (
                <AccountRow
                  key={acc.id}
                  acc={acc}
                  onEdit={() => {
                    setEditingAccount(acc);
                    setNewAccount({ ...acc });
                    setShowAddAccount(true);
                  }}
                  onDelete={() => setDeletingId(acc.id)}
                />
              ))}
              {filteredAccounts.length === 0 && (
                accountSubTab === "guest" ? (
                  <div className="py-16 px-6 text-center max-w-sm mx-auto space-y-4">
                    <div className="w-12 h-12 bg-teal-50 border border-teal-100 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
                      <ShieldAlert className="w-5 h-5 text-teal-600" />
                    </div>
                    <div>
                      <h4 className="text-[10px] font-black uppercase text-slate-700 tracking-wider mb-2">Đội ngũ Vãng lai (Khách)</h4>
                      <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wide leading-relaxed">
                        Khách là những người lạ nên không thể cấp tài khoản riêng lẻ. Bất kỳ ai đăng nhập mà chưa được cấp quyền hoặc không tìm thấy tài khoản sẽ mặc định là Khách.
                      </p>
                    </div>
                    <div className="p-4 bg-teal-50/50 border border-teal-100/50 rounded-2xl text-left">
                      <p className="text-[8px] font-black text-teal-700 uppercase tracking-wide leading-relaxed">
                        • Không cấp tài khoản lẻ cho khách.<br/>
                        • Quản trị viên có thể điều chỉnh cấu hình quyền chung tại nút <strong className="text-teal-950 bg-teal-100 px-1.5 py-0.5 rounded">Nhóm Khách</strong> ở trên.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="py-20 text-center opacity-40">
                    <UserCog className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                    <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">
                      Không có dữ liệu
                    </p>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showAddAccount && (
          <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-4xl bg-white rounded-[2rem] shadow-2xl overflow-hidden flex flex-col md:flex-row max-h-[90vh]"
            >
              <div className="flex-1 p-6 md:p-10 overflow-y-auto custom-scrollbar">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-xl font-black uppercase tracking-tighter text-slate-900">
                    {editingAccount ? "Cập nhật" : "Tạo mới"}
                  </h3>
                  <button
                    onClick={() => setShowAddAccount(false)}
                    className="p-2 md:hidden"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="space-y-6">
                  {!editingAccount?.id.startsWith("GROUP_ROLE_") && (
                    <>
                      <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl flex items-start gap-4">
                        <div className="w-8 h-8 bg-blue-100 rounded-xl flex items-center justify-center shrink-0">
                          <LogIn className="w-4 h-4 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase text-blue-900 leading-tight">
                            Yêu cầu tài khoản Google
                          </p>
                          <p className="text-[9px] font-bold text-blue-600 uppercase tracking-widest mt-1">
                            Người dùng sẽ đăng nhập qua Google bằng Email đã
                            nhập
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <label className="block space-y-1">
                          <span className="text-[9px] font-black uppercase text-slate-400">
                            Tên
                          </span>
                          <input
                            type="text"
                            value={newAccount.displayName}
                            onChange={(e) =>
                              setNewAccount((p) => ({
                                ...p,
                                displayName: e.target.value,
                              }))
                            }
                            className="w-full p-3 bg-slate-50 border rounded-xl font-black text-xs"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[9px] font-black uppercase text-slate-400">
                            Email Google
                          </span>
                          <input
                            type="email"
                            value={newAccount.email}
                            onChange={(e) =>
                              setNewAccount((p) => ({
                                ...p,
                                email: e.target.value,
                              }))
                            }
                            className="w-full p-3 bg-slate-50 border rounded-xl font-black text-xs"
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <label className="block space-y-1">
                          <span className="text-[9px] font-black uppercase text-slate-400">
                            Ngày sinh
                          </span>
                          <input
                            type="text"
                            value={(newAccount as any).birthday || ""}
                            onChange={(e) =>
                              setNewAccount(
                                (p) =>
                                  ({ ...p, birthday: e.target.value }) as any,
                              )
                            }
                            className="w-full p-3 bg-slate-50 border rounded-xl font-black text-xs"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[9px] font-black uppercase text-slate-400">
                            Quê quán
                          </span>
                          <input
                            type="text"
                            value={(newAccount as any).hometown || ""}
                            onChange={(e) =>
                              setNewAccount(
                                (p) =>
                                  ({ ...p, hometown: e.target.value }) as any,
                              )
                            }
                            className="w-full p-3 bg-slate-50 border rounded-xl font-black text-xs"
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        {newAccount.role === "student" && (
                          <label className="block space-y-1">
                            <span className="text-[9px] font-black uppercase text-slate-400">
                              Lớp
                            </span>
                            <input
                              type="text"
                              value={(newAccount as any).class || ""}
                              onChange={(e) =>
                                setNewAccount((p) => ({
                                  ...p,
                                  class: e.target.value,
                                }))
                              }
                              className="w-full p-3 bg-slate-50 border rounded-xl font-black text-xs"
                            />
                          </label>
                        )}
                        <label className="block space-y-1">
                          <span className="text-[9px] font-black uppercase text-slate-400">
                            Quyền hạn
                          </span>
                          <select
                            value={newAccount.role}
                            onChange={(e) => {
                              const selectedRole = e.target.value as any;
                              setNewAccount((p) => {
                                const nextPerms = { ...(p.permissions || DEFAULT_PERMISSIONS) };
                                if (selectedRole === "board") {
                                  nextPerms.fullAccess = true;
                                }
                                return {
                                  ...p,
                                  role: selectedRole,
                                  permissions: nextPerms,
                                };
                              });
                            }}
                            className="w-full p-3 bg-slate-50 border rounded-xl font-black text-[10px] uppercase"
                          >
                            <option value="board">BGH</option>
                            <option value="teacher">G viên</option>
                            <option value="student">H sinh</option>
                          </select>
                        </label>
                      </div>
                      <label className="block space-y-1">
                        <span className="text-[9px] font-black uppercase text-slate-400">
                          RFID
                        </span>
                        <input
                          type="text"
                          value={newAccount.rfid}
                          onChange={(e) =>
                            setNewAccount((p) => ({
                              ...p,
                              rfid: e.target.value,
                            }))
                          }
                          className="w-full p-3 bg-slate-50 border rounded-xl font-black text-xs"
                        />
                      </label>
                    </>
                  )}
                  {editingAccount?.id.startsWith("GROUP_ROLE_") && (
                    <div className="space-y-4 animate-in fade-in duration-300">
                      <div className="p-4 bg-indigo-50 font-black text-[10px] uppercase text-indigo-600 rounded-2xl flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                        Cài đặt mặc định: {newAccount.role === "guest" ? "Khách" : newAccount.role === "teacher" ? "Giáo viên" : "Học sinh"}
                      </div>

                      {editingAccount?.id === "GROUP_ROLE_guest" && (
                        <div className="p-6 bg-slate-50 border border-slate-100 rounded-[2rem] space-y-4">
                          <h4 className="text-[10px] font-black uppercase text-slate-700 tracking-wider flex items-center gap-2">
                            <Lock className="w-4 h-4 text-rose-500" />
                            Bảo mật thiết lập nhóm khách
                          </h4>

                          {/* Superuser UI: nguyenvandung19112010@gmail.com */}
                          {userProfile?.email?.toLowerCase().trim() === "nguyenvandung19112010@gmail.com" ? (
                            <div className="space-y-4">
                              <div className="p-3 bg-teal-50 border border-teal-100 rounded-xl text-[9px] font-bold text-teal-700 uppercase tracking-wide leading-relaxed">
                                Bạn đang đăng nhập với tư cách Nhà sáng lập. Bạn có quyền thiết lập mật khẩu bảo vệ hoặc Hủy yêu cầu mật khẩu mà không cần xác thực mật khẩu cũ.
                              </div>

                              <div 
                                onClick={() => setNewPasswordEnabled(!newPasswordEnabled)}
                                className={cn(
                                  "p-3 rounded-xl border flex items-center gap-3 transition-all cursor-pointer",
                                  newPasswordEnabled 
                                    ? "bg-rose-50 border-rose-200 text-rose-700 shadow-sm" 
                                    : "bg-white border-slate-200 text-slate-500"
                                )}
                              >
                                {newPasswordEnabled ? (
                                  <Lock className="w-4 h-4 text-rose-500 animate-pulse" />
                                ) : (
                                  <Unlock className="w-4 h-4 text-slate-400" />
                                )}
                                <span className="text-[9px] font-black uppercase">
                                  {newPasswordEnabled ? "Bắt buộc nhập mật khẩu khi lưu" : "Không yêu cầu mật khẩu (Đã hủy)"}
                                </span>
                                <div className={cn("ml-auto w-1.5 h-1.5 rounded-full", newPasswordEnabled ? "bg-rose-600" : "bg-slate-300")} />
                              </div>

                              {newPasswordEnabled && (
                                <label className="block space-y-1 animate-in slide-in-from-top duration-200">
                                  <span className="text-[9px] font-black uppercase text-slate-400">
                                    Thiết lập mật khẩu cho nhóm khách
                                  </span>
                                  <input
                                    type="text"
                                    value={newGuestPassword}
                                    onChange={(e) => setNewGuestPassword(e.target.value)}
                                    placeholder="Nhập mật khẩu mong muốn"
                                    className="w-full p-3 bg-white border rounded-xl font-black text-xs text-rose-600"
                                  />
                                </label>
                              )}
                            </div>
                          ) : (
                            /* Non-owner user UI */
                            <div className="space-y-4 animate-in fade-in duration-200">
                              {guestSecurity?.passwordEnabled && guestSecurity?.password ? (
                                <div className="space-y-3">
                                  <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-[9px] font-bold text-rose-700 uppercase tracking-wide leading-relaxed">
                                    Hệ thống yêu cầu xác thực bằng mật khẩu để thay đổi phân quyền của nhóm Khách. Vui lòng liên hệ với Nhà sáng lập hệ thống để nhận mật khẩu xác nhận.
                                  </div>
                                  <label className="block space-y-1">
                                    <span className="text-[9px] font-black uppercase text-slate-500 flex items-center gap-1.5">
                                      <Key className="w-3.5 h-3.5 text-rose-500" />
                                      Mật khẩu xác thực hành động
                                    </span>
                                    <input
                                      type="password"
                                      value={guestInputPassword}
                                      onChange={(e) => setGuestInputPassword(e.target.value)}
                                      placeholder="Nhập mật khẩu xác nhận"
                                      className="w-full p-3 bg-white border rounded-xl font-mono text-xs font-black tracking-wider text-rose-600"
                                    />
                                  </label>
                                </div>
                              ) : (
                                <div className="p-3 bg-slate-100 border border-slate-200 rounded-xl text-[9px] font-bold text-slate-500 uppercase tracking-wide leading-relaxed">
                                  Hiện tại không có yêu cầu mật khẩu bảo vệ để thay đổi phân quyền cho nhóm Khách. Bạn có thể tự do lưu lại phân quyền.
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex gap-3 mt-10">
                  <button
                    onClick={() => setShowAddAccount(false)}
                    className="px-6 py-3 bg-slate-100 rounded-xl font-black uppercase text-[10px]"
                  >
                    Hủy
                  </button>
                  <button
                    onClick={handleCreateAccount}
                    disabled={saving}
                    className="flex-1 py-3 bg-slate-900 text-white rounded-xl font-black uppercase text-[10px]"
                  >
                    {saving ? "..." : "Lưu"}
                  </button>
                </div>
              </div>

              <div className="w-full md:w-80 bg-slate-50 p-6 overflow-y-auto custom-scrollbar">
                <h4 className="text-[10px] font-black uppercase mb-4">
                  Phân quyền
                </h4>
                <div className="space-y-4">
                  {/* Unified Superuser Toggle accessible for all roles */}
                  <div 
                    onClick={() => {
                      const isFull = !(newAccount.permissions || DEFAULT_PERMISSIONS).fullAccess;
                      setNewAccount(p => ({
                        ...p,
                        permissions: {
                          ...(p.permissions || DEFAULT_PERMISSIONS),
                          fullAccess: isFull
                        }
                      } as any));
                    }}
                    className={cn(
                      "w-full p-3 rounded-xl border flex items-center gap-3 transition-all cursor-pointer shadow-sm",
                      (newAccount.permissions || DEFAULT_PERMISSIONS).fullAccess 
                        ? "bg-indigo-600 border-indigo-600 text-white" 
                        : "bg-white border-slate-200"
                    )}
                  >
                    <ShieldCheck className={cn("w-4 h-4", (newAccount.permissions || DEFAULT_PERMISSIONS).fullAccess ? "text-white" : "text-indigo-600")} />
                    <span className={cn("text-[9px] font-black uppercase", (newAccount.permissions || DEFAULT_PERMISSIONS).fullAccess ? "text-white" : "text-slate-600")}>Toàn quyền</span>
                    <div className={cn("ml-auto w-2 h-2 rounded-full", (newAccount.permissions || DEFAULT_PERMISSIONS).fullAccess ? "bg-white animate-pulse" : "bg-slate-300")} />
                  </div>

                  {!(newAccount.permissions || DEFAULT_PERMISSIONS).fullAccess ? (
                    <div className="space-y-4 animate-in fade-in duration-300">
                      {PERMISSIONS_LIST.map((perm) => (
                        <div key={perm.id} className="space-y-2">
                          <div
                            onClick={() => {
                              if (!perm.type) {
                                setNewAccount(
                                  (p) =>
                                    ({
                                      ...p,
                                      permissions: {
                                        ...(p.permissions as any),
                                        [perm.id]: !(p.permissions as any)[
                                          perm.id
                                        ],
                                      },
                                    }) as any,
                                );
                              }
                            }}
                            className={cn(
                              "w-full p-3 rounded-xl border flex items-center gap-3 transition-colors",
                              perm.type
                                ? "bg-white border-slate-200"
                                : (newAccount.permissions as any)?.[perm.id]
                                  ? "bg-white border-indigo-600 cursor-pointer"
                                  : "bg-white border-slate-100 cursor-pointer",
                            )}
                          >
                            <perm.icon
                              className={cn(
                                "w-4 h-4",
                                !perm.type &&
                                  (newAccount.permissions as any)?.[perm.id]
                                  ? "text-indigo-600"
                                  : "text-slate-300",
                              )}
                            />
                            <span className="text-[9px] font-black uppercase text-slate-600">
                              {perm.label}
                            </span>

                            {perm.type === "select" && (
                              <select
                                value={(newAccount.permissions as any)?.[perm.id]}
                                onChange={(e) =>
                                  setNewAccount(
                                    (p) =>
                                      ({
                                        ...p,
                                        permissions: {
                                          ...(p.permissions as any),
                                          [perm.id]: e.target.value,
                                        },
                                      }) as any,
                                  )
                                }
                                className="ml-auto bg-slate-50 border-none text-[8px] font-black uppercase p-1 rounded cursor-pointer"
                              >
                                {(perm as any).options.map((opt: any) => (
                                  <option key={opt.id} value={opt.id}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            )}

                            {perm.id === "canAccessClasses" &&
                              (newAccount.permissions as any)?.[perm.id] !==
                                "none" && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setIsClassSelectorOpen(true);
                                  }}
                                  className="ml-auto text-[7px] underline hover:text-indigo-600 cursor-pointer p-1"
                                >
                                  Sửa lớp
                                </button>
                              )}
                          </div>

                          {perm.type === "group" && (
                            <div className="grid grid-cols-2 gap-1 px-2 border-l-2 border-slate-100 ml-4 py-1">
                              {(perm as any).items.map((sub: any) => (
                                <button
                                  type="button"
                                  key={sub.id}
                                  onClick={() =>
                                    setNewAccount((p) => {
                                      const curPerms =
                                        (p.permissions as any)[perm.id] || {};
                                      return {
                                        ...p,
                                        permissions: {
                                          ...(p.permissions as any),
                                          [perm.id]: {
                                            ...curPerms,
                                            [sub.id]: !curPerms[sub.id],
                                          },
                                        },
                                      } as any;
                                    })
                                  }
                                  className={cn(
                                    "p-2 rounded-lg text-[8px] font-black uppercase flex items-center gap-2 transition-all",
                                    (newAccount.permissions as any)?.[perm.id]?.[
                                      sub.id
                                    ]
                                      ? "bg-indigo-50 text-indigo-600"
                                      : "bg-slate-50 text-slate-400",
                                  )}
                                >
                                  <div
                                    className={cn(
                                      "w-1.5 h-1.5 rounded-full",
                                      (newAccount.permissions as any)?.[
                                        perm.id
                                      ]?.[sub.id]
                                        ? "bg-indigo-600"
                                        : "bg-slate-300",
                                    )}
                                  />
                                  {sub.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl text-[9px] font-bold text-indigo-700 uppercase tracking-wide leading-relaxed">
                      Tài khoản này được cấp quyền tối cao của hệ thống (Toàn quyền). Không cần cấu hình chi tiếp.
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {isClassSelectorOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
          <motion.div className="w-full max-w-xl bg-white rounded-[2.5rem] p-8 flex flex-col max-h-[80vh]">
            <h3 className="text-xl font-black uppercase mb-4 text-center">
              Chọn Lớp truy cập
            </h3>
            <div className="flex-1 overflow-y-auto grid grid-cols-3 gap-2 custom-scrollbar p-2">
              <button
                onClick={() =>
                  setNewAccount(
                    (p) =>
                      ({
                        ...p,
                        permissions: {
                          ...(p.permissions as any),
                          allowedClassIds: [],
                        },
                      }) as any,
                  )
                }
                className={cn(
                  "p-4 rounded-xl border-2 font-black text-[10px] uppercase",
                  !(newAccount.permissions as any)?.allowedClassIds?.length
                    ? "bg-slate-900 border-slate-900 text-white"
                    : "border-slate-100",
                )}
              >
                Tất cả
              </button>
              {classes.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    const ids =
                      (newAccount.permissions as any)?.allowedClassIds || [];
                    const next = ids.includes(c.id)
                      ? ids.filter((i: string) => i !== c.id)
                      : [...ids, c.id];
                    setNewAccount(
                      (p) =>
                        ({
                          ...p,
                          permissions: {
                            ...(p.permissions as any),
                            allowedClassIds: next,
                          },
                        }) as any,
                    );
                  }}
                  className={cn(
                    "p-4 rounded-xl border-2 font-black text-[10px] uppercase",
                    (newAccount.permissions as any)?.allowedClassIds?.includes(
                      c.id,
                    )
                      ? "bg-indigo-600 border-indigo-600 text-white"
                      : "border-slate-100",
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <button
              onClick={() => setIsClassSelectorOpen(false)}
              className="mt-6 p-3 bg-slate-900 text-white rounded-xl font-black text-[10px] uppercase"
            >
              Xong
            </button>
          </motion.div>
        </div>
      )}

      {deletingId && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-md">
          <motion.div className="w-full max-w-sm bg-white rounded-[2rem] p-8 text-center">
            <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-4" />
            <h3 className="text-lg font-black uppercase mb-4">Xác nhận xóa?</h3>
            <div className="flex gap-4">
              <button
                onClick={() => setDeletingId(null)}
                className="flex-1 p-3 bg-slate-100 rounded-xl font-black uppercase text-[10px]"
              >
                Hủy
              </button>
              <button
                onClick={() => deleteAccount(deletingId)}
                className="flex-1 p-3 bg-rose-600 text-white rounded-xl font-black uppercase text-[10px]"
              >
                Xóa
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
