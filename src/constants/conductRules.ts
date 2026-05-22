import { ConductRule, ConductRank } from '../types';

export const BONUS_RULES: ConductRule[] = [
  { id: 'B1', category: 'Học tập tốt', content: 'Học sinh đạt giải/huy chương HSG/KHKT cấp quốc gia, quốc tế', points: 6, type: 'bonus' },
  { id: 'B2', category: 'Học tập tốt', content: 'Học sinh đạt giải/huy chương HSG thành phố, khu vực do SGD tổ chức', points: 4, type: 'bonus' },
  { id: 'B3', category: 'Học tập tốt', content: 'Học sinh đạt kết quả xếp loại học lực Giỏi/Tốt, thành tích tốt khác', points: 2, type: 'bonus' },
  { id: 'B4', category: 'Rèn luyện tốt', content: 'Tham gia nghiêm túc và tích cực các hoạt động ngoài trường do Nhà trường cử tham gia', points: 4, type: 'bonus' },
  { id: 'B5', category: 'Rèn luyện tốt', content: 'Tham gia đầy đủ và nghiêm túc các hoạt động trong trường', points: 4, type: 'bonus' },
  { id: 'B6', category: 'Rèn luyện tốt', content: 'Thực hiện đầy đủ các khảo sát, phản hồi với Nhà trường', points: 2, type: 'bonus' },
  { id: 'B7', category: 'Ban cán sự lớp', content: 'Thành viên ban cán sự lớp hoàn thành tốt nhiệm vụ được phân công', points: 2, type: 'bonus' },
  { id: 'B8', category: 'HĐ khác', content: 'Học sinh có hành động, việc làm tốt đẹp (tùy theo mức độ do Hội đồng khen thưởng xét)', points: 2, type: 'bonus' },
];

export const PENALTY_RULES: ConductRule[] = [
  { id: 'P1', category: 'Kỷ luật', content: 'Trễ học, trễ sinh hoạt dưới cờ, điểm danh trễ', points: 1, type: 'penalty' },
  { id: 'P2', category: 'Kỷ luật', content: 'Mặc đồng phục sai quy định; chân không mang giày hoặc dép không quai hậu', points: 1, type: 'penalty' },
  { id: 'P3', category: 'Kỷ luật', content: 'Mặc áo không dán phù hiệu hoặc dán không đúng lớp học; áo để ngoài quần (với áo sơ mi)', points: 1, type: 'penalty' },
  { id: 'P4', category: 'Kỷ luật', content: 'Gây ồn ào trong giờ học, ngoài hành lang làm ảnh hưởng đến lớp khác', points: 1, type: 'penalty' },
  { id: 'P5', category: 'Kỷ luật', content: 'Sử dụng điện thoại, nói chuyện, làm việc khác trong giờ học/sinh hoạt không được phép', points: 1, type: 'penalty' },
  { id: 'P6', category: 'Kỷ luật', content: 'Viết, vẽ lên tường, bàn ghế, làm mất vệ sinh trường, lớp', points: 1, type: 'penalty' },
  { id: 'P7', category: 'Kỷ luật', content: 'Vắng giờ sinh hoạt dưới cờ (không phép) một lần hoặc hai lần (có phép)', points: 2, type: 'penalty' },
  { id: 'P8', category: 'Kỷ luật', content: 'Không tham gia sinh hoạt, lao động do Nhà trường tổ chức', points: 2, type: 'penalty' },
  { id: 'P9', category: 'Kỷ luật', content: 'Nói tục, chửi thề, đánh bài trong trường', points: 2, type: 'penalty' },
  { id: 'P10', category: 'Kỷ luật', content: 'Ngồi không đúng sơ đồ lớp theo quy định của giáo viên chủ nhiệm', points: 2, type: 'penalty' },
  { id: 'P11', category: 'Kỷ luật', content: 'Các vi phạm khác bị giáo viên ghi tên vào sổ đầu bài', points: 2, type: 'penalty' },
  { id: 'P12', category: 'Kỷ luật', content: 'Sử dụng phương tiện giao thông không đúng quy định của pháp luật', points: 2, type: 'penalty' },
  { id: 'P13', category: 'Kỷ luật', content: 'Trốn tiết, vắng học không xin phép', points: 4, type: 'penalty' },
  { id: 'P14', category: 'Kỷ luật', content: 'Nhắc bài nhau trong giờ kiểm tra; không trung thực trong giờ kiểm tra', points: 4, type: 'penalty' },
  { id: 'P15', category: 'Kỷ luật', content: 'Gây gổ, đánh nhau, uy hiếp bạn học, người khác trong và ngoài trường', points: 4, type: 'penalty' },
  { id: 'P16', category: 'Kỷ luật', content: 'Loan tin thất thiệt trong lớp, trong và ngoài trường và trên không gian mạng', points: 4, type: 'penalty' },
  { id: 'P17', category: 'Kỷ luật', content: 'Giả mạo chữ ký của cha/mẹ trong sổ liên lạc, đơn xin phép nghỉ học', points: 4, type: 'penalty' },
];

export const ALL_RULES = [...BONUS_RULES, ...PENALTY_RULES];

export const getConductRank = (score: number): ConductRank => {
  if (score >= 14) return 'Tốt';
  if (score >= 10) return 'Khá';
  if (score >= 5) return 'Trung bình';
  return 'Yếu';
};
