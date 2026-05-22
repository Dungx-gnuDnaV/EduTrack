import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { Scan, CreditCard, ShieldCheck, Smartphone, Camera, CheckCircle2, XCircle, Loader2, Clock, Plus, Users, AlertCircle, TrendingUp, History } from 'lucide-react';
import { addDoc, collection, serverTimestamp, query, where, getDocs, doc, getDoc, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { cn } from '../../lib/utils';
import { isUserAdmin } from '../../constants/admins';
import { sendParentNotification } from '../../lib/notificationService';

export function Scanner() {
  const [activeMode, setActiveMode] = useState<"card" | "face" | null>(null);

  // Auto-mode logic based on schedule (run once on mount)
  useEffect(() => {
    const determineInitialMode = async () => {
      try {
        const settingsSnap = await getDoc(doc(db, 'settings', 'schedule'));
        if (!settingsSnap.exists()) {
          setActiveMode("face"); // Fallback
          return;
        }
        
        const schedule = settingsSnap.data();
        const now = new Date();
        const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
        const currentDay = days[now.getDay()];
        const daySchedule = schedule[currentDay];
        
        if (daySchedule && daySchedule.enabled !== false) {
          const hour = now.getHours();
          const minute = now.getMinutes();
          const currentTimeInMinutes = hour * 60 + minute;
          
          let limitStr = daySchedule.morning;
          if (currentTimeInMinutes >= 11 * 60 + 30) {
            limitStr = daySchedule.afternoon;
          }
          
          const [limitHour, limitMinute] = limitStr.split(':').map(Number);
          const limitTimeInMinutes = limitHour * 60 + limitMinute;
          
          // Before start time + 15 mins: Card Mode, After: Face Mode
          if (currentTimeInMinutes <= limitTimeInMinutes + 15) {
            setActiveMode("card");
          } else {
            setActiveMode("face");
          }
        } else {
          setActiveMode("face");
        }
      } catch (err) {
        console.error("Error determining auto-mode:", err);
        setActiveMode("face");
      }
    };
    determineInitialMode();
  }, []);

  const [step, setStep] = useState<"idle" | "rfid" | "face" | "confirm" | "success" | "error" | "manual">("idle");
  const [scannedId, setScannedId] = useState("");
  const [student, setStudent] = useState<any>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationProgress, setVerificationProgress] = useState(0);
  const [capturedFrame, setCapturedFrame] = useState("");
  const [failedScan, setFailedScan] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [manualSearchTerm, setManualSearchTerm] = useState("");
  const [manualFilteredStudents, setManualFilteredStudents] = useState<any[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [referencePhotoBase64, setReferencePhotoBase64] = useState<string | null>(null);
  const [attendanceRecord, setAttendanceRecord] = useState<any>(null);
  const [verifyError, setVerifyError] = useState("");
  const [notificationStatus, setNotificationStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [resetCountdown, setResetCountdown] = useState(3);

  // Dashboard integration states
  const [todayStats, setTodayStats] = useState({ present: 0, total: 0, late: 0 });
  const [liveActivity, setLiveActivity] = useState<any[]>([]);

  const rfidInputRef = useRef<HTMLInputElement>(null);

  // Real-time summary and activity feed
  useEffect(() => {
    if (!auth.currentUser) return;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Students Listener (Central source for counts and names)
    const unsubStudents = onSnapshot(collection(db, 'students'), (snapshot) => {
      const studentsList = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
      setAllStudents(studentsList);
      setTodayStats(prev => ({ ...prev, total: studentsList.length }));
    }, (error) => {
      if (error.code !== 'permission-denied') console.error("Students snapshot error:", error);
    });

    // Activity Feed (Depends on allStudents for names, but we'll use a functional state update or just ID lookup in render)
    const qActivity = query(
      collection(db, 'attendance'),
      where('timestamp', '>=', today),
      orderBy('timestamp', 'desc'),
      limit(8)
    );

    const unsubActivity = onSnapshot(qActivity, (snapshot) => {
      const activities = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setLiveActivity(activities);
    }, (error) => {
      if (error.code !== 'permission-denied') console.error("Activity snapshot error:", error);
    });

    // Stats Calculation
    const qStats = query(
      collection(db, 'attendance'),
      where('timestamp', '>=', today)
    );

    const unsubStats = onSnapshot(qStats, (snapshot) => {
      const presentIds = new Set(snapshot.docs.map(d => d.data().studentId));
      const lates = snapshot.docs.filter(d => d.data().status === 'late').length;
      setTodayStats(prev => ({
        ...prev,
        present: presentIds.size,
        late: lates
      }));
    }, (error) => {
      if (error.code !== 'permission-denied') console.error("Stats snapshot error:", error);
    });

    return () => {
      unsubActivity();
      unsubStats();
      unsubStudents();
    };
  }, [auth.currentUser?.uid]);

  // Helper function to remove accents for search
  const removeAccents = (str: string) => {
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  };

  // Memoized manual search
  useEffect(() => {
    if (!manualSearchTerm.trim()) {
      setManualFilteredStudents([]);
      return;
    }
    const search = removeAccents(manualSearchTerm.toLowerCase());
    const filtered = allStudents.filter(s => 
      removeAccents(s.name.toLowerCase()).includes(search) || 
      s.studentCode?.toLowerCase().includes(search) ||
      (s.className && removeAccents(s.className.toLowerCase()).includes(search))
    ).slice(0, 8);
    setManualFilteredStudents(filtered);
  }, [manualSearchTerm, allStudents]);

  const [cardInputValue, setCardInputValue] = useState("");

  const handleManualCardScan = () => {
    if (cardInputValue.trim().length >= 4) {
      handleSimulateRFID(cardInputValue.trim()).catch(err => console.error("Manual scan error:", err));
    }
  };

  // Pre-fetch students for faster lookup and real-time synchronization
  useEffect(() => {
    const unsubStudents = onSnapshot(collection(db, 'students'), (snap) => {
      setAllStudents(snap.docs.map(d => ({ ...d.data(), id: d.id })));
    }, (err) => {
      console.error("Error subscribing to students:", err);
    });
    return () => unsubStudents();
  }, []);

  const handleSelectManualStudent = (s: any) => {
    setManualCode(s.studentCode || "");
    setManualSearchTerm(s.name);
    setManualFilteredStudents([]);
  };

  // Auto-focus input when in idle step or mode changes
  useEffect(() => {
    const focusTimer = setTimeout(() => {
      if (step === 'idle' && rfidInputRef.current) {
        rfidInputRef.current.focus();
      }
    }, 150);
    return () => clearTimeout(focusTimer);
  }, [step, activeMode]);

  const reset = () => {
    stopCamera();
    setStep("idle");
    setScannedId("");
    setStudent(null);
    setCapturedFrame("");
    setReferencePhotoBase64(null);
    setAttendanceRecord(null);
    setFailedScan("");
    setManualCode("");
    setManualSearchTerm("");
    setManualFilteredStudents([]);
    setIsVerifying(false);
    setVerifyError("");
    setNotificationStatus("idle");
    setResetCountdown(3);
    setCardInputValue("");
  };

  const startManualEntry = () => {
    setStep('manual');
    setManualCode("");
    setManualSearchTerm("");
    setManualFilteredStudents([]);
  };

  const startCamera = async () => {
    // Stop any existing stream first
    stopCamera();
    setVerifyError("");
    
    try {
      // Optimal mobile-friendly constraints for maximum quality
      const constraints = {
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          facingMode: 'user'
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      streamRef.current = stream;
      
      // Retry logic for video element availability
      let attempts = 0;
      let videoEl = videoRef.current;
      
      while (!videoEl && attempts < 30) { // Increased attempts to 3 seconds total
        await new Promise(r => setTimeout(r, 100));
        videoEl = videoRef.current;
        attempts++;
      }

      if (videoEl) {
        videoEl.srcObject = stream;
        videoEl.setAttribute('playsinline', 'true');
        videoEl.setAttribute('muted', 'true');
        
        // Handle play promise
        try {
          await videoEl.play();
          setCameraActive(true);
        } catch (playErr: any) {
          if (playErr.name !== 'AbortError') {
            console.error("Video play error:", playErr);
            // If auto-play was blocked, we might need a user click
            setVerifyError("Vui lòng chạm vào màn hình để kích hoạt camera");
          }
        }
      } else {
        throw new Error("Target video element not found");
      }
    } catch (err: any) {
      console.error("Camera error:", err);
      let msg = "Không thể truy cập camera";
      if (err.name === 'NotAllowedError') msg = "Chưa cấp quyền camera";
      else if (err.name === 'NotFoundError') msg = "Không tìm thấy thiết bị camera";
      setVerifyError(msg);
      setStep('error');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        track.stop();
        console.log("Stopped camera track:", track.label);
      });
      streamRef.current = null;
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  useEffect(() => {
    if (step === 'face') {
      startCamera().catch(err => console.error("Effect start camera failed:", err));
    } else {
      stopCamera();
    }
  }, [step]);

  // Auto-verification effect
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (step === 'face' && cameraActive && student && !isVerifying) {
      // Optimized for speed: 600ms instead of 800ms
      timer = setTimeout(() => {
        handleFaceVerify().catch(err => console.error("Effect handle face verify failed:", err));
      }, 600);
    }
    return () => clearTimeout(timer);
  }, [step, cameraActive, student, isVerifying]);

  // Auto-reset effect for successful scan with countdown
  useEffect(() => {
    let interval: NodeJS.Timeout;
    let timer: NodeJS.Timeout;

    if (step === 'success') {
      // User requested 2 seconds for card mode resets, keeping it uniform or specific
      const delay = 2; // 2 seconds as requested
      setResetCountdown(delay);
      interval = setInterval(() => {
        setResetCountdown(prev => Math.max(prev - 1, 0));
      }, 1000);

      timer = setTimeout(() => {
        reset();
      }, delay * 1000 + 100);
    }
    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [step]);

  const handleSimulateRFID = async (id: string) => {
    if (step !== 'idle' && step !== 'rfid') return;
    setScannedId(id);
    setStep('rfid');
    setVerifyError("");
    
    try {
      // 1. Try local cache first for maximum speed
      let foundStudent = allStudents.find(s => s.rfidUid === id || s.studentCode === id);
      
      // 2. Fallback to Firestore if not found in cache
      if (!foundStudent) {
        // Try rfidUid first
        let q = query(collection(db, 'students'), where('rfidUid', '==', id));
        let snap = await getDocs(q);
        
        if (snap.empty) {
          // Then try studentCode
          q = query(collection(db, 'students'), where('studentCode', '==', id));
          snap = await getDocs(q);
        }

        if (!snap.empty) {
          const studentDoc = snap.docs[0];
          foundStudent = { ...studentDoc.data(), id: studentDoc.id };
        }
      }

      if (foundStudent) {
        setStudent(foundStudent);
        
        if (activeMode === 'card') {
          // Immediate commit for card mode
          await commitAttendance(foundStudent);
        } else {
          // Face mode: proceed to camera setup
          if (foundStudent.photoUrl) {
            fetchImageAsBase64(foundStudent.photoUrl).then(base64 => {
              setReferencePhotoBase64(base64);
            }).catch(err => console.error("Refernce photo fetch failed:", err));
          }
          setStep('face');
        }
      } else {
        setScannedId("");
        setCardInputValue("");
        setVerifyError('KHÔNG TÌM THẤY THÔNG TIN (ID: ' + id + ')');
        setStep('error');
      }
    } catch (err) {
      console.error("RFID Scan error:", err);
      setScannedId("");
      setCardInputValue("");
      setVerifyError("LỖI KẾT NỐI HỆ THỐNG");
      setStep('error');
    }
  };

  const captureFrame = (): string => {
    if (!videoRef.current) return '';
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(videoRef.current, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]; // Lower quality for faster network transmission
  };

  const fetchImageAsBase64 = async (url: string): Promise<string | null> => {
    try {
      const resp = await fetch(url);
      const blob = await resp.blob();
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch (e) {
      console.error("Error fetching student photo:", e);
      return null;
    }
  };

  const handleFaceVerify = async () => {
    setIsVerifying(true);
    setVerificationProgress(0);
    setVerifyError('');
 
    // Simulate progress while AI is thinking
    const progressInterval = setInterval(() => {
      setVerificationProgress(prev => Math.min(prev + (Math.random() * 25), 95));
    }, 150);
 
    try {
      const currentFrameBase64 = captureFrame();
      if (!currentFrameBase64) {
        clearInterval(progressInterval);
        throw new Error("Không thể chụp ảnh từ camera");
      }
 
      // Use cached reference photo if available
      let refPhoto = referencePhotoBase64;
      if (!refPhoto && student?.photoUrl) {
        refPhoto = await fetchImageAsBase64(student.photoUrl);
        setReferencePhotoBase64(refPhoto);
      }
 
      if (refPhoto || student?.photoUrl) {
        // Secure Server-side biometric validation API call
        const apiResponse = await fetch("/api/attendance/verify-face", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            currentFrame: currentFrameBase64,
            referencePhoto: refPhoto || undefined,
            photoUrl: student?.photoUrl || undefined
          })
        });

        clearInterval(progressInterval);
        setVerificationProgress(100);

        if (!apiResponse.ok) {
          const errData = await apiResponse.json().catch(() => ({}));
          throw new Error(errData.error || "Không thể thực hiện so khớp sinh trắc vào lúc này.");
        }

        const result = await apiResponse.json();
        
        if (result.status === 'retry') {
          setVerifyError(result.reason || "Vui lòng giữ camera ổn định và nhìn thẳng");
          setIsVerifying(false);
          setTimeout(handleFaceVerify, 600);
          return;
        }
 
        if (result.status !== 'match' || result.confidence < 0.9 || !result.liveness_verified) {
          setFailedScan(currentFrameBase64);
          setVerifyError(result.reason || "Xác thực không thành công hoặc phát hiện ảnh giả mạo");
          setStep('error');
          setIsVerifying(false);
          return;
        }
      } else {
        // Fallback if no reference photo (uncommon)
        clearInterval(progressInterval);
        setVerificationProgress(100);
        setVerifyError("Không tìm thấy dữ liệu khuôn mặt mẫu để so sánh.");
        setStep('error');
        setIsVerifying(false);
        return;
      }
 
      setCapturedFrame(currentFrameBase64);
      await commitAttendance();
    } catch (err: any) {
      clearInterval(progressInterval);
      if (err?.status === 429 || err?.message?.includes("quota")) {
        setVerifyError("Hệ thống AI đạt giới hạn truy cập. Vui lòng thử lại sau.");
      } else {
        setVerifyError(err.message || "Lỗi xử lý sinh trắc");
      }
      setStep("error");
      setIsVerifying(false);
    }
  };

  const commitAttendance = async (passedStudent?: any) => {
    const currentStudent = passedStudent || student;
    if (!currentStudent) return;
    
    setIsVerifying(true);
    try {
      const now = new Date();
      let status: 'on-time' | 'late' = 'on-time';
      
      // Fetch all necessary settings and rules in parallel for performance
      const [settingsSnap, ruleP1Snap] = await Promise.all([
        getDoc(doc(db, 'settings', 'schedule')),
        getDoc(doc(db, 'rules', 'P1'))
      ]);
      
      const schedule = settingsSnap.exists() ? settingsSnap.data() : null;
      const ruleP1 = ruleP1Snap.exists() ? ruleP1Snap.data() : { points: 1 };

      if (schedule) {
        const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
        const currentDay = days[now.getDay()];
        const daySchedule = schedule[currentDay];
        
        if (daySchedule) {
          if (daySchedule.enabled === false) {
            status = 'on-time';
          } else {
            const hour = now.getHours();
            const minute = now.getMinutes();
            const currentTimeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
            
            let limitStr = daySchedule.morning;
            if (hour >= 11 && minute >= 30 || hour > 11) {
              limitStr = daySchedule.afternoon;
            }
            
            if (currentTimeStr > limitStr) {
              status = 'late';
            }
          }
        }
      } else {
        const limit = new Date();
        limit.setHours(7, 30, 0); 
        status = now > limit ? 'late' : 'on-time';
      }
      
      const record = {
        studentId: currentStudent.id,
        timestamp: serverTimestamp(),
        type: 'check-in',
        status: status,
        method: activeMode === 'card' ? 'card' : 'face-id',
        verified: true
      };
      
      // Save attendance
      await addDoc(collection(db, 'attendance'), record);

      // Auto-Conduct Penalty for Late Arrival
      if (status === 'late') {
        const todayStr = now.toISOString().split('T')[0];
        const leaveQuery = query(
          collection(db, 'leave_requests'),
          where('studentId', '==', currentStudent.id),
          where('date', '==', todayStr),
          where('type', '==', 'late')
        );
        
        const leaveSnap = await getDocs(leaveQuery);
        const activeLeave = leaveSnap.docs.find(d => d.data().status === 'approved' || d.data().status === 'pending');

        if (!activeLeave) {
          const firstDayOfYear = new Date(now.getFullYear(), 0, 1);
          const pastDaysOfYear = (now.getTime() - firstDayOfYear.getTime()) / 86400000;
          const weekNum = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);

          // Get class name from student object or students collection cache
          let className = currentStudent.className || 'N/A';
          if (!currentStudent.className && currentStudent.classId) {
             // Try searching allStudents cache first
             const foundClassStudent = allStudents.find(as => as.classId === currentStudent.classId && as.className);
             if (foundClassStudent) {
                className = foundClassStudent.className;
             } else {
                const classSnap = await getDoc(doc(db, 'classes', currentStudent.classId));
                if (classSnap.exists()) className = classSnap.data().name;
             }
          }

          const conductRecord = {
            studentId: currentStudent.id,
            studentName: currentStudent.name,
            classId: currentStudent.classId,
            className: className,
            ruleId: 'P1',
            points: Number(ruleP1.points || 1),
            type: 'penalty',
            description: 'Đi học muộn (Hệ thống tự động ghi nhận)',
            timestamp: serverTimestamp(),
            reportedBy: 'Hệ thống Điểm danh',
            periodId: `${now.getFullYear()}-W${weekNum.toString().padStart(2, '0')}`,
            monthId: `${now.getFullYear()}-M${(now.getMonth() + 1).toString().padStart(2, '0')}`,
            yearId: `${now.getFullYear()}`
          };
          
          await addDoc(collection(db, 'conductRecords'), conductRecord);

          // Add notification (Alert) for penalty
          await addDoc(collection(db, 'alerts'), {
            type: 'violation',
            studentId: currentStudent.id,
            studentName: currentStudent.name,
            message: `HỆ THỐNG: Bị trừ ${conductRecord.points} điểm do đi học muộn (Không phép).`,
            timestamp: serverTimestamp(),
            status: 'unread'
          });
        } else if (activeLeave.data().status === 'pending') {
          // If there's a pending leave request, add a special alert indicating it's waiting for approval
          await addDoc(collection(db, 'alerts'), {
            type: 'late',
            studentId: currentStudent.id,
            studentName: currentStudent.name,
            message: `HỆ THỐNG: Đi học muộn nhưng có đơn xin phép ĐANG CHỜ DUYỆT.`,
            timestamp: serverTimestamp(),
            status: 'unread'
          });
        }
      }
      
      setAttendanceRecord(record);

      // Add alert for both cases as requested (to notify who is on time/late)
      try {
        await addDoc(collection(db, 'alerts'), {
          type: status === 'late' ? 'late' : 'present',
          studentId: currentStudent.id,
          message: status === 'late' 
            ? `đến trường muộn lúc ${now.toLocaleTimeString()}`
            : `đã có mặt lúc ${now.toLocaleTimeString()}`,
          timestamp: serverTimestamp(),
          status: 'unread'
        });
      } catch (err) {
        try { handleFirestoreError(err, OperationType.WRITE, 'alerts'); } catch (e) { console.error(e); }
      }
      
      // Trigger Parent Notification
      setNotificationStatus('sending');
      sendParentNotification(currentStudent, status === 'late' ? 'late' : 'present')
        .then(res => {
          setNotificationStatus(res.success ? 'sent' : 'failed');
        })
        .catch(err => {
          console.error("Parent notification failed:", err);
          setNotificationStatus('failed');
        });
      
      setStep('success');
    } catch (err: any) {
      console.error("Attendance commit failed:", err);
      setVerifyError(err.message || 'Lỗi lưu dữ liệu điểm danh');
      setStep('error');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: "circOut" }}
      className="max-w-5xl mx-auto min-h-[calc(100vh-180px)] py-8 md:py-12 flex flex-col items-center justify-center space-y-8 md:space-y-12 relative px-4 w-full"
    >
      {/* Decorative corners for the whole view */}
      <div className="absolute top-0 left-0 w-32 h-32 border-t-2 border-l-2 border-slate-200/50 rounded-tl-[3rem] pointer-events-none" />
      <div className="absolute top-0 right-0 w-32 h-32 border-t-2 border-r-2 border-slate-200/50 rounded-tr-[3rem] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-32 h-32 border-b-2 border-l-2 border-slate-200/50 rounded-bl-[3rem] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-32 h-32 border-b-2 border-r-2 border-slate-200/50 rounded-br-[3rem] pointer-events-none" />

      {/* Dynamic Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.6 }}
        className="text-center relative z-10"
      >
        <div className="inline-flex items-center gap-3 px-4 py-1.5 bg-indigo-50 border border-indigo-200 rounded-full mb-6 shadow-sm shadow-indigo-100">
           <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
           <span className="text-[10px] font-black text-indigo-700 uppercase tracking-[0.2em] font-mono">Trạm điểm danh đang hoạt động • Neural v4.2</span>
        </div>
        <h2 className={cn(
          "text-3xl md:text-5xl font-black uppercase tracking-tighter mb-4 leading-none transition-colors",
          step === 'idle' ? "text-slate-900" :
          step === 'success' ? "text-emerald-600" :
          step === 'error' ? "text-rose-600" :
          "text-indigo-600"
        )}>
          {step === 'idle' && (activeMode === 'face' ? 'Khuôn mặt' : 'Quét thẻ')}
          {step === 'rfid' && 'Đang đọc thẻ...'}
          {step === 'face' && 'Xác thực khuôn mặt'}
          {step === 'confirm' && 'Xác nhận danh tính'}
          {step === 'success' && 'Điểm danh thành công'}
          {step === 'error' && 'Cảnh báo hệ thống'}
          {step === 'manual' && 'Điểm danh thủ công'}
        </h2>
        <p className="font-mono text-[10px] text-slate-400 uppercase tracking-[0.4em] font-black">Mô phỏng hạ tầng Neural AI • Asia-S1</p>

      </motion.div>

      {/* Mode Selector */}
      {step === 'idle' && activeMode && (
        <div className="flex bg-slate-100 p-1 rounded-2xl md:rounded-[2rem] relative z-10 shadow-inner">
          <button 
            onClick={() => { reset(); setActiveMode("card"); }}
            className={cn(
              "px-6 md:px-10 py-3 md:py-4 rounded-xl md:rounded-[1.8rem] text-[10px] font-black uppercase tracking-widest transition-all",
              activeMode === "card" ? "bg-white text-slate-900 shadow-xl" : "text-slate-400 hover:text-slate-600"
            )}
          >
            Quét thẻ
          </button>
          <button 
            onClick={() => { reset(); setActiveMode("face"); }}
            className={cn(
              "px-6 md:px-10 py-3 md:py-4 rounded-xl md:rounded-[1.8rem] text-[10px] font-black uppercase tracking-widest transition-all",
              activeMode === "face" ? "bg-white text-slate-900 shadow-xl" : "text-slate-400 hover:text-slate-600"
            )}
          >
            Khuôn mặt
          </button>
        </div>
      )}

      {/* Scanner Visualizer */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.3, type: "spring", stiffness: 200, damping: 20 }}
        className="relative w-full aspect-square max-w-[90vw] sm:max-w-[400px] md:max-w-[500px] h-auto max-h-[50vh] sm:max-h-[60vh] md:max-h-[70vh] bg-slate-900 border-4 md:border-8 border-slate-900 rounded-[2rem] md:rounded-[3.5rem] shadow-2xl overflow-hidden group shrink-0 mx-auto transition-all"
      >
        {/* Dynamic Background Splashes */}
        <div className={cn(
          "absolute top-[-10%] right-[-10%] w-64 h-64 blur-[100px] opacity-20 transition-all duration-1000 z-0",
          step === 'idle' ? "bg-indigo-500" :
          step === 'success' ? "bg-emerald-500" :
          step === 'error' ? "bg-rose-500" :
          "bg-indigo-500"
        )} />
        <div className={cn(
          "absolute bottom-[-10%] left-[-10%] w-64 h-64 blur-[100px] opacity-20 transition-all duration-1000 z-0",
          step === 'idle' ? "bg-cyan-500" :
          step === 'success' ? "bg-teal-500" :
          step === 'error' ? "bg-orange-500" :
          "bg-indigo-500"
        )} />

        {/* Internal grid line overlay */}
        <div className="absolute inset-0 tech-grid opacity-10 pointer-events-none z-10" />
        
        <AnimatePresence mode="wait">
          {!activeMode && step === 'idle' && (
            <motion.div
              key="loading-mode"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col items-center justify-center p-8 bg-white z-50 text-center"
            >
              <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mb-4" />
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Đang thiết lập chế độ...</p>
            </motion.div>
          )}

          {activeMode === 'card' && step === 'idle' && (
            <motion.div
              key="card-idle"
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.05 }}
              className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-white z-20"
            >
              <div className="relative mb-8">
                <div className="absolute inset-0 bg-emerald-500/10 blur-[60px] rounded-full animate-pulse" />
                <div className="relative p-8 bg-emerald-50 rounded-[3rem] border-2 border-emerald-100 shadow-inner">
                  <CreditCard className="w-16 h-16 text-emerald-400" />
                  <motion.div 
                    animate={{ 
                      scale: [1, 1.2, 1],
                      opacity: [0.3, 0.6, 0.3]
                    }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="absolute -inset-4 border-2 border-emerald-200 rounded-[3.5rem] pointer-events-none"
                  />
                </div>
              </div>

              <div className="space-y-6 w-full max-w-xs">
                <div className="space-y-2">
                  <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tighter">Đặt thẻ lên máy</h3>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Hành trình Neural-Link sẵn sàng</p>
                </div>

                <div className="relative space-y-4">
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleManualCardScan();
                    }}
                    className="relative"
                  >
                    <input 
                      name="rfidInputCard" 
                      ref={rfidInputRef}
                      autoFocus
                      value={cardInputValue}
                      placeholder="CHỜ MÃ THẺ..." 
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white outline-none placeholder:text-slate-300 font-mono shadow-inner transition-all uppercase tracking-widest font-black" 
                      onChange={(e) => setCardInputValue(e.target.value)}
                    />
                    <button 
                      type="submit"
                      disabled={cardInputValue.length < 4}
                      className={cn(
                        "absolute right-2 top-2 bottom-2 px-6 md:px-8 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-xl",
                        cardInputValue.length >= 4 
                          ? "bg-slate-900 text-white hover:bg-emerald-600" 
                          : "bg-slate-200 text-slate-400 cursor-not-allowed"
                      )}
                    >
                      QUÉT
                    </button>
                  </form>

                  {isUserAdmin(auth.currentUser?.email) && (
                    <motion.button 
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => startManualEntry()} 
                      className="w-full py-3.5 bg-emerald-50 text-emerald-600 border-2 border-emerald-100 font-black text-[10px] uppercase tracking-widest hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-all rounded-2xl shadow-sm active:scale-95"
                    >
                      Điểm danh thủ công
                    </motion.button>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeMode === 'face' && step === 'idle' && (
            <motion.div 
              key="idle"
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
              className="absolute inset-0 flex flex-col items-center justify-center p-4 sm:p-6 text-center bg-white overflow-y-auto custom-scrollbar z-20"
            >
              <div className="flex flex-col items-center justify-center min-h-full py-4 space-y-8 w-full">
                <div className="relative shrink-0">
                  <div className="absolute inset-0 bg-indigo-500/20 blur-[60px] rounded-full animate-pulse" />
                  <div className="relative p-6 sm:p-8 bg-indigo-50 rounded-[3rem] border-2 border-indigo-100 shadow-inner group-hover:bg-indigo-100 transition-colors transform group-hover:scale-105 duration-700">
                    <CreditCard className="w-12 h-12 md:w-16 md:h-16 text-indigo-300 group-hover:text-indigo-400 transition-colors" />
                    <motion.div 
                      animate={{ y: [0, -10, 0], opacity: [0.5, 1, 0.5], scale: [0.95, 1.05, 0.95] }}
                      transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      <Scan className="w-16 h-16 md:w-20 md:h-20 text-indigo-600 drop-shadow-[0_0_15px_rgba(79,70,229,0.4)]" />
                    </motion.div>
                  </div>
                </div>

                <div className="w-full max-w-sm relative z-10 space-y-5">
                  <div className="space-y-4">
                    <p className="text-slate-400 font-mono text-[9px] md:text-[10px] uppercase tracking-[0.3em] font-black leading-none">Vui lòng quét thẻ hoặc nhập mã học sinh</p>
                    <form 
                      onSubmit={(e) => { 
                        e.preventDefault(); 
                        const formData = new FormData(e.currentTarget);
                        const rfid = formData.get('rfidInput') as string;
                        if (rfid) handleSimulateRFID(rfid);
                      }} 
                      className="flex flex-col gap-3"
                    >
                      <div className="relative">
                         <input 
                          name="rfidInput" 
                          ref={rfidInputRef}
                          autoFocus
                          value={cardInputValue}
                          placeholder="NHẬP MÃ SỐ..." 
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white outline-none placeholder:text-slate-300 font-mono shadow-inner transition-all uppercase tracking-widest font-black" 
                          onChange={(e) => setCardInputValue(e.target.value)}
                        />
                        <button type="submit" className="absolute right-2 top-2 bottom-2 bg-slate-900 text-white px-6 md:px-8 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 transition-all active:scale-95 shadow-xl">QUÉT</button>
                      </div>
                    </form>
                  </div>

                  <div className="flex gap-3">
                    {isUserAdmin(auth.currentUser?.email) && (
                      <button onClick={() => startManualEntry()} className="flex-1 py-4 bg-indigo-50 text-indigo-600 border-2 border-indigo-100 font-black text-[10px] uppercase tracking-widest hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all rounded-2xl shadow-sm active:scale-95">Điểm danh thủ công</button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step !== 'idle' && (
            <button 
              onClick={reset}
              className="absolute top-4 right-4 md:top-8 md:right-8 z-[60] w-10 h-10 md:w-12 md:h-12 bg-white/90 backdrop-blur border border-slate-200 rounded-xl md:rounded-2xl text-slate-400 hover:text-rose-600 hover:border-rose-200 transition-all shadow-xl active:scale-95 flex items-center justify-center group"
            >
              <XCircle className="w-5 h-5 md:w-6 md:h-6 group-hover:rotate-90 transition-transform" />
            </button>
          )}

          {step === 'rfid' && (
            <motion.div 
              key="rfid"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-indigo-900"
            >
              <div className="absolute inset-0 tech-grid opacity-20" />
              <div className="relative mb-6 md:mb-10">
                <div className="w-24 h-24 md:w-32 md:h-32 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin shadow-[0_0_30px_rgba(99,102,241,0.3)]" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <CreditCard className="w-8 h-8 md:w-10 md:h-10 text-indigo-400 animate-pulse" />
                </div>
              </div>
              <h3 className="text-white font-black text-[10px] md:text-xs uppercase tracking-[0.4em] md:tracking-[0.5em] mb-2 font-mono">Đang đọc Chip</h3>
              <p className="text-indigo-400/60 font-mono text-[8px] md:text-[10px] uppercase tracking-widest animate-pulse font-bold">Encrypted Link Hash: {scannedId || 'INITIALIZING...'}</p>
            </motion.div>
          )}

          {step === 'face' && (
            <motion.div 
              key="face"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900"
            >
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted
                className="w-full h-full object-cover scale-x-[-1]" 
                onClick={() => !cameraActive && startCamera().catch(err => console.error("Video click start camera failed:", err))}
              />
              
              {!cameraActive && !isVerifying && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm z-30">
                  <button 
                    onClick={() => startCamera().catch(err => console.error("Button click start camera failed:", err))}
                    className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-2xl flex items-center gap-3 animate-bounce"
                  >
                    <Camera className="w-5 h-5" /> Bắt đầu Camera
                  </button>
                </div>
              )}

              {/* Neural Pulse Background Effect */}
              <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
                <AnimatePresence>
                  {isVerifying && (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 flex items-center justify-center font-mono"
                    >
                       <div className="absolute inset-0 bg-indigo-500/5 animate-pulse" />
                       <svg className="w-full h-full opacity-20">
                          <pattern id="neural-grid" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
                             <circle cx="1" cy="1" r="1" fill="#6366f1" />
                          </pattern>
                          <rect width="100%" height="100%" fill="url(#neural-grid)" />
                          <motion.circle 
                            animate={{ 
                              r: [100, 300, 100],
                              opacity: [0.1, 0.3, 0.1]
                            }}
                            transition={{ repeat: Infinity, duration: 4 }}
                            cx="50%" cy="50%" fill="none" stroke="#6366f1" strokeWidth="1" 
                          />
                       </svg>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              
              {/* Scan Overlay UI - Entirely Redesigned for Continuous Operation */}
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                 {/* Darkened edges, clear center */}
                 <div className="absolute inset-0 border-[40px] md:border-[60px] border-slate-900/60 backdrop-blur-[2px]" />
                 
                 <div className="w-[60%] sm:w-[50%] md:w-72 aspect-[3/4] border-2 border-indigo-500/30 rounded-[30px] md:rounded-[50px] relative mt-[-10%] md:mt-0">
                    <div className="absolute -inset-1 border border-indigo-500/20 rounded-[34px] md:rounded-[54px] animate-pulse" />
                    
                    {/* Corner Sights */}
                    <div className="absolute top-4 md:top-10 left-4 md:left-10 w-6 md:w-10 h-6 md:h-10 border-t-4 border-l-4 border-emerald-400 rounded-tl-xl" />
                    <div className="absolute top-4 md:top-10 right-4 md:right-10 w-6 md:w-10 h-6 md:h-10 border-t-4 border-r-4 border-emerald-400 rounded-tr-xl" />
                    <div className="absolute bottom-4 md:bottom-10 left-4 md:left-10 w-6 md:w-10 h-6 md:h-10 border-b-4 border-l-4 border-emerald-400 rounded-bl-xl" />
                    <div className="absolute bottom-4 md:bottom-10 right-4 md:right-10 w-6 md:w-10 h-6 md:h-10 border-b-4 border-r-4 border-emerald-400 rounded-br-xl" />
                    
                    {/* Scanning Beam */}
                    <motion.div 
                      animate={{ top: ['5%', '95%', '5%'] }}
                      transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                      className="absolute left-0 right-0 h-1 bg-emerald-400/80 shadow-[0_0_20px_#10b981]" 
                    />
                    
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
                       <div className="bg-emerald-500 text-white text-[8px] md:text-[9px] px-3 md:px-4 py-1 md:py-1.5 rounded-full uppercase font-black tracking-widest shadow-lg shadow-emerald-500/20 whitespace-nowrap">
                         ĐANG_NHẬN_DIỆN_SỐNG
                       </div>
                    </div>
                 </div>
              </div>

              <div className="absolute top-6 left-6 md:top-10 md:left-10 text-[8px] md:text-[9px] font-mono text-emerald-500 font-black uppercase tracking-widest space-y-1 md:space-y-2 pointer-events-none z-10 drop-shadow-md">
                 <div className="flex gap-2"><span>CHẾ_ĐỘ</span><span className="text-white">DÒ_TỰ_ĐỘNG</span></div>
                 <div className="flex gap-2"><span>ĐỘ_PHÂN_GIẢI</span><span className="text-white">1080P_FULL_HD</span></div>
              </div>


              {/* Status Display Overlay */}
              <div className="absolute bottom-6 md:bottom-12 left-0 right-0 px-6 md:px-12 flex flex-col items-center pointer-events-none z-20 w-full">
                {isVerifying ? (
                   <div className="bg-slate-900/95 backdrop-blur-2xl px-6 md:px-8 py-5 border border-indigo-500/30 rounded-2xl md:rounded-[2.5rem] shadow-[0_0_50px_rgba(79,70,229,0.3)] flex flex-col items-center gap-4 animate-in fade-in zoom-in w-full max-w-sm">
                      <div className="relative w-16 h-16 md:w-20 md:h-20 flex items-center justify-center">
                        <svg className="w-full h-full transform -rotate-90">
                           <circle cx="50%" cy="50%" r="45%" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-slate-800" />
                           <motion.circle 
                              cx="50%" cy="50%" r="45%" stroke="currentColor" strokeWidth="4" fill="transparent" 
                              className="text-indigo-500"
                              strokeDasharray="100 100"
                              animate={{ strokeDashoffset: 100 - verificationProgress }}
                              transition={{ duration: 0.3 }}
                           />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                           <ShieldCheck className="w-6 h-6 md:w-8 md:h-8 text-indigo-400 animate-pulse" />
                        </div>
                      </div>
                      <div className="text-center">
                        <p className="text-[9px] md:text-[10px] font-mono text-indigo-400 uppercase tracking-[0.3em] mb-1 font-black">AI Neural Analysis</p>
                        <p className="text-sm md:text-lg font-black text-white uppercase tracking-tighter">Bản đồ sinh trắc: {Math.round(verificationProgress)}%</p>
                        <div className="mt-2 flex gap-1 justify-center">
                           {[1,2,3,4,5].map(i => (
                             <motion.div 
                                key={i}
                                animate={{ opacity: [0.2, 1, 0.2] }}
                                transition={{ repeat: Infinity, duration: 1, delay: i * 0.1 }}
                                className="w-1.5 h-1.5 bg-indigo-500 rounded-full"
                             />
                           ))}
                        </div>
                      </div>
                   </div>
                ) : (
                   <div className="bg-slate-900/80 backdrop-blur-2xl px-6 md:px-8 py-4 border border-white/10 rounded-2xl md:rounded-[2rem] shadow-2xl flex justify-between items-center w-full max-w-sm gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl md:rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center text-white text-lg md:text-xl font-black shrink-0">
                          {student?.name?.[0]}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[8px] md:text-[10px] font-mono text-indigo-400 uppercase tracking-widest mb-0.5 font-black truncate">Target Identity</p>
                          <p className="text-base md:text-xl font-black text-white uppercase tracking-tight leading-none truncate">{student?.name}</p>
                        </div>
                      </div>
                   </div>
                )}
              </div>
            </motion.div>
          )}

          {step === 'confirm' && (
            <motion.div 
              key="confirm"
              initial={{ scale: 0.95, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              className="absolute inset-0 flex flex-col items-center justify-center p-6 md:p-12 text-center bg-white z-30 overflow-y-auto custom-scrollbar"
            >
              <div className="absolute inset-0 tech-grid opacity-[0.03] pointer-events-none" />
              
              <div className="w-32 h-32 md:w-40 md:h-40 rounded-full border-4 border-indigo-100 overflow-hidden mb-6 relative shadow-2xl shrink-0">
                <img src={`data:image/jpeg;base64,${capturedFrame}`} alt="Captured Photo" className="w-full h-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 py-1 bg-indigo-900/80 backdrop-blur-sm">
                  <span className="text-[10px] font-mono text-white tracking-widest uppercase font-black">Ảnh chụp</span>
                </div>
              </div>
              
              <h3 className="text-2xl md:text-3xl font-black text-slate-900 uppercase mb-2 tracking-tighter shrink-0">Xác nhận danh tính</h3>
              <p className="text-[10px] md:text-xs font-mono font-black text-slate-500 uppercase tracking-widest mb-8 shrink-0">
                Hệ thống xác thực bạn là: 
                <span className="text-indigo-600 block text-lg font-sans mt-2">{student?.name}</span>
              </p>
              
              <div className="flex flex-col sm:flex-row w-full gap-4 max-w-sm relative z-10 shrink-0">
                <button 
                  onClick={() => setStep('face')} 
                  className="w-full sm:flex-1 py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-black text-[10px] uppercase tracking-widest rounded-xl transition-all shadow-sm"
                >
                  Quét lại
                </button>
                <button 
                  onClick={() => commitAttendance().catch(err => console.error("Commit attendance failed:", err))} 
                  disabled={isVerifying}
                  className="w-full sm:flex-[1.5] py-4 bg-emerald-500 hover:bg-emerald-600 text-white font-black text-[10px] uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2"
                >
                  {isVerifying ? <Loader2 className="w-4 h-4 animate-spin" /> : "Xác nhận & Lưu"}
                </button>
              </div>
            </motion.div>
          )}

          {step === 'success' && (
            <motion.div 
              key="success"
              initial={{ scale: 0.9, opacity: 0, y: 10 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              transition={{ type: "spring", stiffness: 200, damping: 20 }}
              className="absolute inset-0 flex flex-col items-center justify-center p-6 md:p-12 text-center bg-white overflow-y-auto custom-scrollbar"
            >
              <div className="flex flex-col items-center justify-center min-h-full py-4 w-full">
                <div className="absolute inset-0 dot-pattern opacity-10" />
                
                {/* Profile Card View */}
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="relative mb-8 w-full max-w-[280px]"
                >
                  <div className="absolute inset-0 bg-emerald-500/10 blur-3xl rounded-[3rem] -z-10" />
                  <div className="bg-slate-50 border-2 border-white rounded-[2.5rem] p-6 shadow-2xl relative overflow-hidden backdrop-blur-sm">
                     <div className="absolute top-0 right-0 p-4">
                        <div className={cn(
                          "w-2.5 h-2.5 rounded-full",
                          attendanceRecord?.status === 'late' ? "bg-rose-500 shadow-[0_0_8px_#f43f5e]" : "bg-emerald-500 shadow-[0_0_8px_#10b981]"
                        )} />
                     </div>

                     <div className="w-32 h-32 md:w-36 md:h-36 mx-auto rounded-[2rem] border-4 border-white shadow-xl overflow-hidden mb-4 bg-slate-200">
                       {student?.photoUrl ? (
                          <img src={student.photoUrl} className="w-full h-full object-cover" alt="Học sinh" />
                       ) : (
                          <div className="w-full h-full flex items-center justify-center bg-indigo-50">
                            <Plus className="w-10 h-10 text-indigo-200" />
                          </div>
                       )}
                     </div>

                     <div className="space-y-1">
                        <h3 className="text-xl md:text-2xl font-black text-slate-900 uppercase tracking-tight">{student?.name}</h3>
                        <div className="flex flex-col items-center gap-1">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{student?.studentCode || 'MÃ CHƯA CẬP NHẬT'}</span>
                          <div className="px-4 py-1.5 bg-indigo-600 text-white rounded-full text-[9px] font-black uppercase tracking-widest mt-2 shadow-lg shadow-indigo-600/20 antialiased">
                            Lớp: {student?.className || student?.classId || 'CHƯA PHÂN LỚP'}
                          </div>
                        </div>
                     </div>
                  </div>
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }}
                  className={cn(
                  "inline-flex items-center gap-3 px-8 py-3.5 rounded-2xl mb-8 font-black uppercase tracking-[0.2em] text-[10px] border-2 shadow-xl transition-all",
                  attendanceRecord?.status === 'late' 
                    ? "bg-rose-50 border-rose-200 text-rose-600 shadow-rose-200/50" 
                    : "bg-emerald-50 border-emerald-200 text-emerald-600 shadow-emerald-200/50"
                )}>
                  {attendanceRecord?.status === 'late' ? <Clock className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                  {attendanceRecord?.status === 'late' ? 'Ghi nhận muộn' : 'Đúng giờ'}
                </motion.div>

                <div className="flex flex-col items-center gap-4 w-full max-w-[200px]">
                  <div className="flex items-center gap-2">
                     {notificationStatus === 'sending' ? (
                          <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                     ) : notificationStatus === 'sent' ? (
                          <ShieldCheck className="w-4 h-4 text-emerald-500" />
                     ) : (
                          <XCircle className="w-4 h-4 text-rose-500" />
                     )}
                     <span className="text-[8px] font-mono text-slate-400 uppercase tracking-widest font-black">
                        {notificationStatus === 'sending' ? 'Sending Parent Notification' : notificationStatus === 'sent' ? 'Notification Delivered' : 'Notification Failed'}
                     </span>
                  </div>

                  <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: "100%" }}
                      animate={{ width: "0%" }}
                      transition={{ duration: 2, ease: "linear" }}
                      className="h-full bg-emerald-500"
                    />
                  </div>
                  <p className="text-[9px] font-mono text-slate-300 uppercase tracking-[0.2em] font-black">RESETTING IN {resetCountdown}S</p>
                </div>
              </div>
            </motion.div>
          )}

          {step === 'error' && (
            <motion.div 
              key="error"
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              transition={{ type: "spring", stiffness: 200, damping: 20 }}
              className="absolute inset-0 flex flex-col items-center justify-center p-6 md:p-12 text-center bg-slate-950 z-10 overflow-y-auto custom-scrollbar"
            >
              <div className="flex flex-col items-center justify-center min-h-full py-12 w-full max-w-4xl mx-auto">
              <div className="absolute inset-0 tech-grid opacity-20 pointer-events-none" />
              
              <div className="relative mb-12 shrink-0">
                <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity, duration: 1.5 }}>
                  <XCircle className="w-20 h-20 md:w-32 md:h-32 text-rose-500 drop-shadow-[0_0_20px_rgba(244,63,94,0.4)]" />
                </motion.div>
                <div className="absolute -top-4 -right-4 px-4 py-2 bg-rose-500 text-white text-[10px] font-black uppercase tracking-widest rounded-full shadow-lg">
                  Access Denied
                </div>
              </div>

              <motion.h2 
                initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                className="text-3xl md:text-5xl font-black text-white uppercase mb-4 tracking-tighter leading-none shrink-0"
              >
                Xác thực thất bại
              </motion.h2>
              <motion.p 
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
                className="text-rose-500/80 font-mono text-[10px] uppercase tracking-[0.3em] mb-12 leading-relaxed max-w-md font-black drop-shadow-sm shrink-0"
              >
                AI_SYSTEM: {verifyError || "IDENTITY_MISMATCH_DETECTED"}
              </motion.p>

              {failedScan && student && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full mb-12 relative z-20">
                  <motion.div 
                    initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
                    className="space-y-4"
                  >
                    <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest text-left">Ảnh Hồ sơ (Chính chủ)</p>
                    <div className="aspect-[4/5] bg-slate-900 rounded-[2rem] overflow-hidden border-2 border-slate-800 shadow-2xl relative group">
                      {student.photoUrl ? (
                         <img src={student.photoUrl} className="w-full h-full object-cover grayscale opacity-50 transition-all duration-700" alt="Hồ sơ" />
                      ) : (
                         <div className="w-full h-full flex items-center justify-center bg-slate-900">
                           <Smartphone className="w-12 h-12 text-slate-800" />
                         </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-60" />
                      <div className="absolute bottom-6 left-6 right-6">
                        <p className="text-[11px] font-black text-white uppercase tracking-tight truncate">{student.name}</p>
                        <p className="text-[8px] font-mono text-slate-400 uppercase tracking-[0.2em] mt-1 font-black leading-none">Identity Holder</p>
                      </div>
                      <div className="absolute top-6 right-6">
                         <div className="px-3 py-1 bg-white/10 backdrop-blur-md rounded-lg text-[8px] font-black text-white uppercase tracking-widest border border-white/10">Reference</div>
                      </div>
                    </div>
                  </motion.div>

                  <motion.div 
                    initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
                    className="space-y-4"
                  >
                    <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest text-left">Ảnh Thực tế (Đang quét)</p>
                    <div className="aspect-[4/5] bg-rose-950/20 rounded-[2rem] overflow-hidden border-2 border-rose-500 shadow-[0_0_50px_rgba(244,63,94,0.2)] relative">
                      <img src={`data:image/jpeg;base64,${failedScan}`} className="w-full h-full object-cover" alt="Scan" />
                      <div className="absolute inset-0 bg-gradient-to-t from-rose-950 via-transparent to-transparent opacity-60" />
                      <div className="absolute inset-0 flex items-center justify-center">
                         <div className="w-full h-px bg-rose-500/50 shadow-[0_0_10px_rgba(244,63,94,0.8)] absolute top-1/2 animate-pulse" />
                      </div>
                      <div className="absolute bottom-6 left-6 right-6">
                        <p className="text-[11px] font-black text-rose-400 uppercase tracking-tight leading-none">Mismatched Identity</p>
                        <p className="text-[8px] font-mono text-rose-300/60 uppercase tracking-[0.2em] mt-2 font-black leading-none">System Discrepancy Found</p>
                      </div>
                      <div className="absolute top-6 right-6">
                         <div className="px-3 py-1 bg-rose-500 rounded-lg text-[8px] font-black text-white uppercase tracking-widest animate-pulse">Unknown</div>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}

              <div className="flex flex-col md:flex-row gap-4 w-full max-w-md px-4 shrink-0 relative z-20">
                <button 
                  onClick={reset}
                  className={cn(
                    "w-full md:flex-1 py-5 bg-white text-slate-900 text-[10px] font-black uppercase tracking-widest rounded-2xl transition-all shadow-xl active:scale-95",
                    "hover:bg-slate-50"
                  )}
                >
                  Thử lại ngay
                </button>
                <button 
                  onClick={startManualEntry}
                  className={cn(
                    "w-full md:flex-1 py-5 bg-rose-600 text-white text-[10px] font-black uppercase tracking-widest rounded-2xl transition-all shadow-xl active:scale-95 border border-rose-500",
                    "hover:bg-rose-500"
                  )}
                >
                  Nhập mã thủ công
                </button>
              </div>
              
              <div className="mt-8 flex items-center gap-2 text-rose-500/40 font-mono text-[8px] uppercase tracking-[0.4em] font-black">
                <ShieldCheck className="w-3 h-3" />
                Anti-Spoofing Protocols Engaged
              </div>
              </div>
            </motion.div>
          )}

          {step === 'manual' && (
            <motion.div 
              key="manual"
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
              className="absolute inset-0 flex flex-col p-6 md:p-12 bg-white items-center justify-center z-20 overflow-y-auto custom-scrollbar"
            >
              <div className="flex flex-col items-center justify-center min-h-full py-4 w-full">
              <div className="absolute inset-0 dot-pattern opacity-10" />
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-20 bg-slate-200" />
              
              <h2 className="text-3xl md:text-4xl font-black text-slate-900 uppercase tracking-tighter mb-8 md:mb-12 relative z-10 text-center shrink-0">Điểm danh thủ công</h2>
              
              <div className="w-full max-w-sm space-y-6 relative z-10 shrink-0">
                <div className="space-y-4 bg-slate-50 p-6 md:p-10 rounded-[2rem] md:rounded-[2.5rem] border border-slate-100 shadow-inner">
                  <label className="text-[8px] md:text-[10px] font-mono uppercase tracking-[0.4em] text-slate-400 font-black block text-center mb-4 md:mb-6">CƠ SỞ DỮ LIỆU DANH TÁNH</label>
                  
                  <div className="relative">
                    <input 
                      type="text"
                      placeholder="TÌM TÊN HOẶC MÃ..."
                      value={manualSearchTerm}
                      onChange={(e) => setManualSearchTerm(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl md:rounded-2xl px-6 py-5 text-sm font-black text-slate-900 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all uppercase tracking-widest placeholder:text-slate-300"
                    />
                    
                    <AnimatePresence>
                      {manualFilteredStudents.length > 0 && (
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          className="absolute z-50 w-full mt-2 bg-white border-2 border-slate-100 rounded-2xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto"
                        >
                          {manualFilteredStudents.map((s) => (
                            <button
                              key={s.id}
                              onClick={() => handleSelectManualStudent(s)}
                              className="w-full px-6 py-4 text-left hover:bg-indigo-50 flex justify-between items-center group transition-colors border-b border-slate-50 last:border-0"
                            >
                              <div>
                                <p className="text-[10px] font-black uppercase text-slate-900">{s.name}</p>
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">{s.studentCode || 'NO_CODE'} • {s.className || 'NO_CLASS'}</p>
                              </div>
                              <Plus className="w-4 h-4 text-slate-300 group-hover:text-indigo-600" />
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {manualCode && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="mt-4 p-4 bg-indigo-600 text-white rounded-xl flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <ShieldCheck className="w-5 h-5" />
                        <div>
                          <p className="text-[8px] font-black uppercase opacity-60 leading-none">Đã chọn</p>
                          <p className="text-[10px] font-black uppercase tracking-tight leading-none mt-1">{manualSearchTerm}</p>
                        </div>
                      </div>
                      <button onClick={() => { setManualCode(""); setManualSearchTerm(""); }} className="p-1 hover:bg-white/20 rounded-full transition-colors">
                        <XCircle className="w-4 h-4" />
                      </button>
                    </motion.div>
                  )}
                </div>

                <div className="flex flex-col md:flex-row gap-4 w-full">
                  <button type="button" onClick={() => setStep('idle')} className="w-full md:flex-1 py-4 md:py-5 bg-white border border-slate-200 text-slate-400 font-black text-[10px] uppercase tracking-[0.3em] rounded-2xl hover:text-slate-900 transition-all shadow-sm">Hủy bỏ</button>
                  <button 
                    onClick={async () => {
                      const found = allStudents.find(s => s.studentCode === manualCode || s.name === manualSearchTerm);
                      if (!found) return;
                      
                      setIsVerifying(true);
                      try {
                        const now = new Date();
                        let status: 'on-time' | 'late' = 'on-time';

                        const settingsSnap = await getDoc(doc(db, 'settings', 'schedule'));
                        const schedule = settingsSnap.exists() ? settingsSnap.data() : null;

                        if (schedule) {
                          const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
                          const currentDay = days[now.getDay()];
                          const daySchedule = schedule[currentDay];

                          if (daySchedule && daySchedule.enabled !== false) {
                            const hour = now.getHours();
                            const minute = now.getMinutes();
                            const currentTimeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
                            let limitStr = daySchedule.morning;
                            if (hour >= 11 && minute >= 30 || hour > 11) limitStr = daySchedule.afternoon;
                            if (currentTimeStr > limitStr) status = 'late';
                          }
                        }

                        const record = {
                          studentId: found.id,
                          timestamp: serverTimestamp(),
                          type: 'check-in',
                          status: status,
                          method: 'manual',
                          verified: true
                        };

                        await addDoc(collection(db, 'attendance'), record);
                        setStudent(found);
                        setAttendanceRecord(record);
                        
                        await addDoc(collection(db, 'alerts'), {
                          type: status === 'late' ? 'late' : 'present',
                          studentId: found.id,
                          message: status === 'late' 
                            ? `đến trường muộn lúc ${now.toLocaleTimeString()}`
                            : `đã có mặt lúc ${now.toLocaleTimeString()}`,
                          timestamp: serverTimestamp(),
                          status: 'unread'
                        });
                        
                        setNotificationStatus('sending');
                        sendParentNotification(found, status === 'late' ? 'late' : 'present').then(res => {
                          setNotificationStatus(res.success ? 'sent' : 'failed');
                        });

                        setStep('success');
                      } catch (err) {
                        setStep('error');
                      } finally {
                        setIsVerifying(false);
                      }
                    }}
                    disabled={isVerifying || !manualCode} 
                    className="w-full md:flex-[1.5] py-4 md:py-5 flex items-center justify-center gap-3 bg-indigo-600 text-white font-black text-[10px] uppercase tracking-[0.3em] rounded-2xl hover:bg-slate-900 transition-all shadow-2xl disabled:opacity-50 group"
                  >
                    {isVerifying ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                      <>
                        XÁC NHẬN ĐIỂM DANH
                        <div className="w-2 h-2 rounded-full bg-indigo-400 group-hover:bg-emerald-400 transition-colors" />
                      </>
                    )}
                  </button>
                </div>
              </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Progress Footer */}
      <div className="hidden md:flex items-center gap-8 px-10 py-4 bg-white border border-slate-200/50 rounded-full shadow-sm relative z-10">
        {[
          { label: 'RFID_LINK', active: step !== 'idle' },
          { label: 'FACE_SCAN', active: step === 'face' || step === 'confirm' || step === 'success' },
          { label: 'DB_COMMIT', active: step === 'success' }
        ].map((p, i) => (
          <div key={i} className="flex items-center gap-4">
            <div className={cn(
              "w-2.5 h-2.5 rounded-full transition-all duration-700", 
              p.active ? "bg-emerald-500 shadow-[0_0_12px_#10b981]" : "bg-slate-200"
            )} />
            <span className={cn(
              "text-[9px] font-mono tracking-[0.25em] font-black uppercase", 
              p.active ? "text-slate-900" : "text-slate-300"
            )}>{p.label}</span>
            {i < 2 && <div className="w-16 h-px bg-slate-100" />}
          </div>
        ))}
      </div>

      {/* Integrated Dashboard Features */}
      {step === 'idle' && (
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 1 }}
          className="w-full max-w-5xl mt-12 grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {/* Quick Stats */}
          <div className="md:col-span-1 space-y-4">
            <div className="bg-white rounded-[2rem] p-6 border border-slate-100 shadow-xl shadow-slate-200/50">
              <div className="flex items-center gap-3 mb-6">
                 <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-indigo-600" />
                 </div>
                 <h3 className="text-sm font-black uppercase tracking-tight text-slate-900">Báo cáo nhanh</h3>
              </div>
              
              <div className="space-y-4">
                 <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                       <Users className="w-4 h-4 text-slate-400" />
                       <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Hiện diện</span>
                    </div>
                    <span className="text-sm font-black text-emerald-600">{todayStats.present}/{todayStats.total}</span>
                 </div>
                 <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                       <Clock className="w-4 h-4 text-slate-400" />
                       <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Đi muộn</span>
                    </div>
                    <span className="text-sm font-black text-amber-500">{todayStats.late}</span>
                 </div>
                 <div className="pt-4 border-t border-slate-50">
                    <div className="flex justify-between items-end mb-2">
                       <span className="text-[10px] font-black uppercase text-slate-400">Hiệu suất</span>
                       <span className="text-xs font-black text-indigo-600">{(todayStats.total > 0 ? (todayStats.present / todayStats.total) * 100 : 0).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                       <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${(todayStats.total > 0 ? (todayStats.present / todayStats.total) * 100 : 0)}%` }}
                        className="h-full bg-indigo-500 rounded-full" 
                       />
                    </div>
                 </div>
              </div>
            </div>

            <div className="bg-slate-900 rounded-[2rem] p-6 text-white overflow-hidden relative group">
               <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none group-hover:scale-110 transition-transform">
                  <ShieldCheck className="w-16 h-16" />
               </div>
               <p className="text-[9px] font-mono uppercase tracking-[0.3em] text-indigo-400 font-black mb-1">Trạng thái Hub</p>
               <h4 className="text-xs font-bold leading-tight">Hệ thống đang hoạt động ổn định. Đã đồng bộ hóa 100% dữ liệu Cloud.</h4>
            </div>
          </div>

          {/* Activity Feed */}
          <div className="md:col-span-2 bg-white rounded-[2rem] p-6 border border-slate-100 shadow-xl shadow-slate-200/50">
             <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                   <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center">
                      <History className="w-5 h-5 text-slate-900" />
                   </div>
                   <h3 className="text-sm font-black uppercase tracking-tight text-slate-900">Hoạt động mới nhất</h3>
                </div>
                <div className="flex items-center gap-1">
                   <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                   <span className="text-[9px] font-black uppercase tracking-widest text-emerald-600">Trực tiếp</span>
                </div>
             </div>

             <div className="space-y-4">
                {liveActivity.length === 0 ? (
                  <div className="py-12 text-center text-slate-300 font-mono text-[10px] uppercase tracking-[0.3em] font-black">
                    Chưa có hoạt động mới trong ngày
                  </div>
                ) : (
                  liveActivity.map((activity, i) => {
                    const studentInfo = allStudents.find(s => s.id === activity.studentId);
                    const studentName = studentInfo?.name || 'HS Ẩn danh';
                    const className = studentInfo?.className || studentInfo?.class || 'N/A';
                    
                    return (
                      <motion.div 
                        key={activity.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className="flex items-center justify-between p-3 rounded-2xl hover:bg-slate-50 transition-colors group"
                      >
                        <div className="flex items-center gap-4">
                           <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center font-black text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                              {studentName[0]}
                           </div>
                           <div>
                              <p className="text-xs font-black text-slate-900 uppercase tracking-tight">{studentName}</p>
                              <p className="text-[9px] font-mono text-slate-400 uppercase font-black tracking-widest">
                                 {className ? `Lớp ${className}` : 'Unknown'} • {activity.status === 'late' ? 'Đi muộn' : 'Có mặt'}
                              </p>
                           </div>
                        </div>
                        <div className="text-right">
                           <p className="text-xs font-black text-slate-900 tracking-tighter">
                              {format(activity.timestamp instanceof Date ? activity.timestamp : activity.timestamp.toDate(), 'HH:mm:ss')}
                           </p>
                           <p className="text-[8px] font-mono text-slate-400 uppercase tracking-widest font-black">
                              {activity.method === 'face-id' ? 'Face-ID' : 'RFID Card'}
                           </p>
                        </div>
                      </motion.div>
                    );
                  })
                )}
             </div>
          </div>
        </motion.div>
      )}
    </motion.div>

  );
}
