import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function getAIInsights(attendanceData: any[], students: any[]) {
  const prompt = `
    Phân tích dữ liệu giáo dục chuyên sâu:
    Dữ liệu điểm danh (30 ngày qua): ${JSON.stringify(attendanceData)}
    Danh sách học sinh: ${JSON.stringify(students)}
    
    Hãy thực hiện phân tích đa chiều:
    1. **Xu hướng Chuyên cần**: Nhận diện các mô hình (ví dụ: hay đi muộn vào thứ Hai, thường xuyên vắng mặt vào tiết cuối).
    2. **Dự đoán Kết quả Học tập**: Dựa trên tỷ lệ chuyên cần và tính đúng giờ, hãy dự đoán mức độ ảnh hưởng đến kết quả học tập (Tốt, Trung bình, Cần chú ý).
    3. **Nhận diện Rủi ro**: Danh sách học sinh có nguy cơ bị hổng kiến thức do vắng mặt quá nhiều hoặc đi muộn thường xuyên.
    4. **Mô hình Hành vi**: Phân loại học sinh thành các nhóm: "Người dậy sớm", "Người sát giờ", "Nhóm không ổn định".
    5. **Khuyến nghị Cá nhân hóa**: 
       - Cho Giáo viên: Cách tiếp cận với từng nhóm học sinh.
       - Cho Học sinh: Mẹo học tập dựa trên thói quen hiện tại.

    Hãy trả về dưới dạng JSON có cấu trúc sau:
    {
      "summary": "Tóm tắt phân tích hành vi và chuyên cần tổng quát...",
      "topDiligent": ["Tên học sinh 1", "..."],
      "riskStudents": [
        { "name": "Tên học sinh", "reason": "Lý do rủi ro", "impact": "Mức độ ảnh hưởng học tập" }
      ],
      "behaviorPatterns": {
        "earlyBirds": ["Tên..."],
        "lateRisks": ["Tên..."],
        "unstable": ["Tên..."]
      },
      "academicPredictions": [
        { "name": "Tên học sinh", "prediction": "Dự đoán kết quả", "advice": "Lời khuyên cá nhân" }
      ],
      "classification": {
        "potential": ["Tên các học sinh có tiềm năng"],
        "needsImprovement": ["Tên các học sinh cần cải thiện"],
        "stable": ["Tên các học sinh ổn định"]
      },
      "teacherAdvice": ["Lời khuyên cho giáo viên 1", "..."],
      "averageTime": "07:15",
      "tips": ["Mẹo học tập 1", "..."]
    }
    Chỉ trả về JSON, không kèm văn bản giải thích.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    let cleanedText = response.text || "{}";
    cleanedText = cleanedText.replace(/```json/g, '').replace(/```/g, '').trim();
    const startIndex = cleanedText.indexOf('{');
    const endIndex = cleanedText.lastIndexOf('}');
    if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
      return JSON.parse(cleanedText.substring(startIndex, endIndex + 1));
    }
    return JSON.parse(cleanedText);
  } catch (error: any) {
    // Check if it's a quota error
    if (error?.status === 429 || error?.message?.includes("exceeded your current quota") || error?.status === "RESOURCE_EXHAUSTED") {
      return {
        summary: "Hệ thống AI đang tạm thời vượt quá giới hạn truy cập miễn phí (Quota Exceeded). Vui lòng thử lại sau hoặc nâng cấp gói API.",
        topDiligent: ["Không có dữ liệu do lỗi API"],
        riskStudents: [],
        behaviorPatterns: {
          earlyBirds: [],
          lateRisks: [],
          unstable: []
        },
        academicPredictions: [],
        teacherAdvice: ["Lỗi kết nối API AI - Vui lòng kiểm tra lại cấu hình tài khoản Google AI Studio."],
        averageTime: "--:--",
        tips: ["Sử dụng tính năng này khi hệ thống AI đã sẵn sàng."]
      };
    }
    
    console.error("Gemini AI error:", error);
    return null;
  }
}
