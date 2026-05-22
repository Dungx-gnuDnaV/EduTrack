import express from "express";
import path from "path";
import { Resend } from "resend";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

let resendClient: Resend | null = null;
let aiClient: GoogleGenAI | null = null;

function getGenAI() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required but not defined");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

async function fetchImageAsBase64(url: string): Promise<string | null> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) {
      console.error(`Failed to fetch image: ${url}, status: ${resp.status}`);
      return null;
    }
    const arrayBuffer = await resp.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    return buffer.toString('base64');
  } catch (e) {
    console.error("Error fetching student photo from URL:", url, e);
    return null;
  }
}

function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey === "MY_RESEND_API_KEY" || apiKey.trim() === "" || apiKey === "undefined") {
    return null;
  }
  
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Email API Route
  app.post("/api/send-parent-email", async (req, res) => {
    try {
      const { studentName, parentEmail, type, time } = req.body;

      if (!parentEmail || !parentEmail.includes('@')) {
        return res.status(400).json({ error: "Email phụ huynh không hợp lệ" });
      }

      const resend = getResendClient();
      
      if (!resend) {
        console.warn("[Notification System] Skipping email send: RESEND_API_KEY is not configured.");
        // We return success: false with a clear reason so the UI can decide how to show it
        return res.status(202).json({ 
          success: false, 
          status: 'simulated',
          message: "Hệ thống email chưa được cấu hình. Thông báo đã được ghi nhận vào hệ thống nội bộ." 
        });
      }

      const subject = type === 'late' 
        ? `[Thông báo] Học sinh ${studentName} đến trường MUỘN` 
        : `[Thông báo] Học sinh ${studentName} đã đến trường`;

      const html = `
        <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px; max-width: 600px;">
          <h2 style="color: ${type === 'late' ? '#e11d48' : '#10b981'};">Thông báo điểm danh</h2>
          <p>Kính gửi phụ huynh em <strong>${studentName}</strong>,</p>
          <p>Nhà trường xin thông báo em đã thực hiện điểm danh tại cổng trường:</p>
          <ul>
            <li><strong>Thời gian:</strong> ${time}</li>
            <li><strong>Trạng thái:</strong> <span style="color: ${type === 'late' ? '#e11d48' : '#10b981'}; font-weight: bold;">${type === 'late' ? 'Vào Muộn' : 'Đúng Giờ'}</span></li>
          </ul>
          <p>Trân trọng,<br/>Hệ thống Quản lý Học đường AI</p>
        </div>
      `;

      const result = await resend!.emails.send({
        from: "School Portal <onboarding@resend.dev>",
        to: parentEmail,
        subject: subject,
        html: html,
      });

      if (result.error) {
        // If it's an API key error, we treat it as "unconfigured" rather than a 500 error
        if (result.error.message.toLowerCase().includes('api key') || result.error.name === 'invalid_api_key') {
           console.warn("[Notification System] Resend rejected API key. Switching to simulation mode.");
           return res.status(202).json({ 
             success: false, 
             status: 'simulated',
             message: "API key không hợp lệ hoặc chưa được cấu hình. Thông báo đã được mô phỏng thành công." 
           });
        }
        throw new Error(result.error.message);
      }

      res.json({ success: true, id: result.data?.id });
    } catch (error: any) {
      console.error("Email error:", error);
      
      // Check for common API key errors in the exception itself
      if (error?.message?.toLowerCase().includes('api key')) {
        return res.status(202).json({ 
          success: false, 
          status: 'simulated',
          message: "API key không hợp lệ. Đang chạy ở chế độ mô phỏng." 
        });
      }

      res.status(500).json({ error: error.message || "Failed to send email" });
    }
  });

  // SECURE FACE VERIFICATION & LIVENESS API
  app.post("/api/attendance/verify-face", async (req, res) => {
    try {
      const { currentFrame, referencePhoto, photoUrl } = req.body;

      if (!currentFrame) {
        return res.status(400).json({ error: "Thiếu dữ liệu camera từ thiết bị." });
      }

      // Resolve reference photo: either passed base64 directly, or fetched via photoUrl
      let refPhotoBase64 = referencePhoto;
      if (!refPhotoBase64 && photoUrl) {
        refPhotoBase64 = await fetchImageAsBase64(photoUrl);
      }

      if (!refPhotoBase64) {
        return res.status(400).json({ error: "Không tìm thấy hoặc không tải được ảnh gốc mẫu để so khớp." });
      }

      const ai = getGenAI();
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash", // Correct, modern, supported model alias for text/vision task
        contents: {
          parts: [
            {
              text: `HỆ THỐNG AN NINH SINH TRẮC HỌC QUỐC TẾ CHỐNG GIẢ MẠO (BIOMETRIC SECURITY v6.2)
Nhiệm vụ: Phân tích ảnh Camera người quét so với ảnh gốc của học sinh để phát hiện lừa đảo và so khớp danh tính.

CÁC TIÊU CHUẨN KIỂM TRA BẮT BUỘC:
1. KHẢ NĂNG CHỐNG GIẢ MẠO (LIVENESS DETECTION):
   - Nhận diện các chi tiết phản chiếu ánh sáng lóa ảo của màn hình điện thoại/máy tính bảng đang hiển thị khuôn mặt để vượt ải điểm danh.
   - Phát hiện các hiệu ứng răng cưa moiré (các dải vân sóng ngang dọc phát sinh do máy ảnh chụp lại một màn hình kỹ thuật số khác).
   - Kiểm tra xem viền ảnh chụp có góc nghiêng, góc uốn hoặc viền của một tờ giấy in khuôn mặt không.
   - Phân tích độ phơi sáng sâu và bóng đổ sinh học thực tế 3D (ví dụ: quanh hốc mắt, dải bóng sống mũi) so với dẹt phẳng của tranh ảnh tĩnh để phân biệt thật giả.
   - Nếu phát hiện bất kỳ dấu hiệu giả mạo màn hình, giấy in hay video giả lập, bạn PHẢI từ chối ngay lập tức bằng việc trả về status: "mismatch" hoặc "retry" và liveness_verified: false kèm lý do rõ ràng.

2. SO KHỚP ĐẶC ĐIỂM HỌC VIÊN:
   - Đo lường cấu trúc hình học khoảng cách nhân học (khoảng cách 2 mắt, khóe miệng, đỉnh mũi, dáng tai, chân tóc, tỷ lệ khuôn mặt).
   - Bỏ qua các đặc điểm động như người dùng thay đổi biểu cảm, hé môi cười, nháy mắt hoặc đeo kính cận mỏng không làm thay đổi nhận dạng cốt lõi.

XUẤT DỮ LIỆU ĐỊNH DẠNG JSON TUÂN THỦ SCHEMA RÀNG BUỘC:
{ 
  "status": "match" | "mismatch" | "retry", 
  "confidence": <float từ 0.0 đến 1.0>, 
  "liveness_verified": <boolean>,
  "identity_score": <float từ 0.0 đến 1.0>, 
  "reason": "Giải thích chi tiết trực quan ngắn bằng tiếng Việt"
}`
            },
            { inlineData: { mimeType: "image/jpeg", data: refPhotoBase64 } },
            { inlineData: { mimeType: "image/jpeg", data: currentFrame } }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              status: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              liveness_verified: { type: Type.BOOLEAN },
              identity_score: { type: Type.NUMBER },
              reason: { type: Type.STRING }
            },
            required: ["status", "confidence", "liveness_verified", "identity_score", "reason"]
          }
        }
      });

      const responseText = response.text || "{}";
      const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      const result = JSON.parse(cleaned);

      return res.json(result);
    } catch (err: any) {
      console.error("Biometric security verification error:", err);
      if (err?.status === 429 || err?.message?.includes("quota") || err?.status === "RESOURCE_EXHAUSTED") {
        return res.status(429).json({ error: "Hệ thống AI đạt giới hạn tần suất truy cập. Vui lòng đợi trong giây lát và thử lại." });
      }
      return res.status(500).json({ error: err.message || "Lỗi xử lý sinh trắc học trên máy chủ." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
