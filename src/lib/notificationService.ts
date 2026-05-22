import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { Student } from '../types';

export async function sendParentNotification(student: Student, type: 'present' | 'late') {
  const timeStr = new Date().toLocaleTimeString('vi-VN');
  const message = type === 'late' 
    ? `Thông báo: Học sinh ${student.name} đã đến trường MUỘN lúc ${timeStr}.`
    : `Thông báo: Học sinh ${student.name} đã có mặt đầy đủ lúc ${timeStr}.`;

  console.log(`[Notification Service] Attempting to send email to ${student.parentContact || 'No contact'}`);

  try {
    // 1. Log to Firestore history
    try {
      await addDoc(collection(db, 'notifications'), {
        studentId: student.id,
        studentName: student.name,
        parentContact: student.parentContact || 'N/A',
        message: message,
        type: type,
        status: 'sending',
        timestamp: serverTimestamp()
      });
    } catch (err) {
      try { handleFirestoreError(err, OperationType.WRITE, 'notifications'); } catch (e) { console.error(e); }
    }

    // 2. Call backend Email API
    if (student.parentContact && student.parentContact.includes('@')) {
      const response = await fetch('/api/send-parent-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: student.name,
          parentEmail: student.parentContact,
          type: type,
          time: timeStr
        })
      });

      // 200 is success, 202 is "Accepted but simulated/skip"
      if (!response.ok && response.status !== 202) {
        throw new Error('Backend failed to send email');
      }

      const data = await response.json();
      if (response.status === 202) {
        console.log("[Notification Service] Email simulated:", data.message);
      }
      
      return { success: true, simulated: response.status === 202 };
    } else {
      console.warn("No valid email for student:", student.name);
      return { success: false, error: 'Không có email phụ huynh hợp lệ' };
    }
  } catch (error) {
    console.error("Failed to send notification:", error);
    return { success: false, error };
  }
}
