import * as XLSX from 'xlsx';
import { format } from 'date-fns';
import { Student, AttendanceRecord, Class, ClassConductScore, ConductRecord } from '../types';

interface ExportData {
  students: Student[];
  attendance: AttendanceRecord[];
  classes: Class[];
  conductScores?: ClassConductScore[];
  conductRecords?: ConductRecord[];
}

const safeDate = (timestamp: any) => {
  if (!timestamp) return new Date(0);
  try {
    return typeof timestamp.toDate === 'function' ? timestamp.toDate() : new Date(timestamp);
  } catch (e) {
    return new Date(0);
  }
};

export const exportAttendanceToExcel = ({ students, attendance, classes, conductScores, conductRecords }: ExportData) => {
  const dateStr = format(new Date(), 'dd-MM-yyyy');
  
  // 1. Summary Sheet - Basic aggregation
  const presentIds = new Set(attendance.map(a => a.studentId));
  const summaryData = [{
    'Đối tượng': 'Toàn trường',
    'Tổng số': students.length,
    'Hiện diện': presentIds.size,
    'Đi muộn': attendance.filter(a => a.status === 'late').length,
    'Vắng mặt': students.length - presentIds.size,
    'Tỉ lệ (%)': ((presentIds.size / (students.length || 1)) * 100).toFixed(1)
  }];

  // 2. Detailed Attendance Sheet
  const detailedData = attendance.map(a => {
    const student = students.find(s => s.id === a.studentId);
    const classObj = classes.find(c => c.id === student?.classId);
    return {
      'Mã HS': student?.studentCode || 'N/A',
      'Họ và Tên': student?.name || 'N/A',
      'Lớp': classObj?.name || 'N/A',
      'Trạng thái': a.status === 'late' ? 'Đi muộn' : 'Đúng giờ',
      'Thời gian': format(safeDate(a.timestamp), 'HH:mm:ss'),
      'Phương thức': a.method.toUpperCase(),
      'Xác minh': a.verified ? 'Đã xác minh' : 'Chưa xác minh'
    };
  });

  // 3. Absent List
  const absentData = students
    .filter(s => !presentIds.has(s.id))
    .map(s => {
      const classObj = classes.find(c => c.id === s.classId);
      return {
        'Mã HS': s.studentCode || 'N/A',
        'Họ và Tên': s.name || 'N/A',
        'Lớp': classObj?.name || 'N/A',
        'Liên hệ': s.parentContact || 'N/A'
      };
    });

  const wb = XLSX.utils.book_new();
  
  const wsSummary = XLSX.utils.json_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(wb, wsSummary, "Tổng quan");
  
  const wsDetailed = XLSX.utils.json_to_sheet(detailedData);
  XLSX.utils.book_append_sheet(wb, wsDetailed, "Danh sách Hiện diện");
  
  const wsAbsent = XLSX.utils.json_to_sheet(absentData);
  XLSX.utils.book_append_sheet(wb, wsAbsent, "Danh sách Vắng mặt");

  // 4. Conduct Ranking Sheet
  if (conductScores && conductScores.length > 0) {
    const rankingData = conductScores.map((s, idx) => ({
      'Hạng': idx + 1,
      'Lớp': s.className,
      'Điểm gốc': s.baseScore,
      'Điểm cộng': s.totalBonus,
      'Điểm trừ': s.totalPenalty,
      'Tổng điểm': s.finalScore,
      'Xếp loại': s.rank
    }));
    const wsRanking = XLSX.utils.json_to_sheet(rankingData);
    XLSX.utils.book_append_sheet(wb, wsRanking, "Xếp hạng thi đua");
  }

  // 5. Detailed Conduct Records Sheet
  if (conductRecords && conductRecords.length > 0) {
    const conductHistory = conductRecords
      .sort((a, b) => safeDate(b.timestamp).getTime() - safeDate(a.timestamp).getTime())
      .map(r => {
        const student = students.find(s => s.id === r.studentId);
        const classObj = classes.find(c => c.id === r.classId);
        const date = safeDate(r.timestamp);
        return {
          'Thời gian': r.timestamp ? format(date, 'dd/MM/yyyy HH:mm') : 'N/A',
          'Tên HS': student?.name || 'Cả lớp',
          'Lớp': classObj?.name || 'N/A',
          'Loại': r.type === 'bonus' ? 'Khen thưởng' : 'Vi phạm',
          'Nội dung': r.description,
          'Số điểm': r.points,
          'Người ghi nhận': r.reportedBy
        };
      });
    const wsConductDetails = XLSX.utils.json_to_sheet(conductHistory);
    XLSX.utils.book_append_sheet(wb, wsConductDetails, "Chi tiết Thi đua");
  }

  XLSX.writeFile(wb, `Bao_cao_tong_hop_${dateStr}.xlsx`);
};

interface ConductExportData {
  scores: ClassConductScore[];
  period: string;
}

export const exportConductToExcel = ({ scores, period }: ConductExportData) => {
  const dateStr = format(new Date(), 'dd-MM-yyyy');
  
  const detailedData = scores.map((s, idx) => ({
    'Hạng': idx + 1,
    'Tên Lớp': s.className,
    'Điểm Gốc': s.baseScore,
    'Tổng Điểm Cộng': s.totalBonus,
    'Tổng Điểm Trừ': s.totalPenalty,
    'Điểm Tổng Kết': s.finalScore,
    'Xếp Loại': s.rank,
    'Giai Đoạn': period === 'week' ? 'Tuần' : period === 'month' ? 'Tháng' : period === 'semester' ? 'Học kỳ' : 'Năm học'
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(detailedData);
  
  // Set column widths
  ws['!cols'] = [
    { wch: 5 },  // Hạng
    { wch: 15 }, // Tên Lớp
    { wch: 10 }, // Điểm Gốc
    { wch: 15 }, // Tổng Điểm Cộng
    { wch: 15 }, // Tổng Điểm Trừ
    { wch: 15 }, // Điểm Tổng Kết
    { wch: 15 }, // Xếp Loại
    { wch: 15 }  // Giai Đoạn
  ];

  XLSX.utils.book_append_sheet(wb, ws, "Xếp hạng thi đua");
  XLSX.writeFile(wb, `Xep_hang_thi_dua_${period}_${dateStr}.xlsx`);
};
