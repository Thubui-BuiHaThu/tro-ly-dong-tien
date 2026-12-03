// CHỈ dùng ở server: đọc mã QR trong ảnh bằng code (không tốn Gemini; AI không giải được QR).
// Nội dung QR được viết thành một câu và nối vào chữ nguồn, để các bước kiểm tra sẵn có (link.ts, gia_danh.ts)
// soi luôn: QR mở link giả, hoặc QR chuyển tiền (VietQR) trong nội dung nhân danh ngân hàng.
import jpeg from 'jpeg-js';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

type AnhRGBA = { width: number; height: number; data: Uint8ClampedArray };

/** Giải mã PNG / JPEG thành điểm ảnh RGBA. WEBP / HEIC chưa hỗ trợ: trả null. */
function giai_ma_anh(base64: string, mime: string): AnhRGBA | null {
  const buf = Buffer.from(base64, 'base64');
  try {
    if (mime === 'image/png') {
      const p = PNG.sync.read(buf);
      return { width: p.width, height: p.height, data: new Uint8ClampedArray(p.data.buffer, p.data.byteOffset, p.data.length) };
    }
    if (mime === 'image/jpeg' || mime === 'image/jpg') {
      const j = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 512 });
      return { width: j.width, height: j.height, data: new Uint8ClampedArray(j.data.buffer, j.data.byteOffset, j.data.length) };
    }
  } catch {
    return null;
  }
  return null;
}

/** Thu nhỏ (lấy điểm gần nhất) để cạnh dài không quá `max`: ảnh điện thoại 12MP đọc QR chậm. */
function thu_nho(a: AnhRGBA, max: number): AnhRGBA {
  const tiLe = Math.max(a.width, a.height) / max;
  if (tiLe <= 1) return a;
  const w = Math.round(a.width / tiLe);
  const h = Math.round(a.height / tiLe);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(a.height - 1, Math.floor(y * tiLe));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(a.width - 1, Math.floor(x * tiLe));
      const i = (sy * a.width + sx) * 4;
      data.set(a.data.subarray(i, i + 4), (y * w + x) * 4);
    }
  }
  return { width: w, height: h, data };
}

/** Nội dung mã QR trong ảnh, null nếu không có hoặc không đọc được. */
export function doc_qr(base64: string, mime: string): string | null {
  const anh = giai_ma_anh(base64, mime);
  if (!anh) return null;
  for (const max of [1600, 2600]) {
    const a = thu_nho(anh, max);
    const kq = jsQR(a.data, a.width, a.height, { inversionAttempts: 'attemptBoth' });
    if (kq?.data) return kq.data.slice(0, 1000);
    if (a === anh) break;
  }
  return null;
}

// ---------- Hiểu nội dung QR (code thuần, có test) ----------

/** Đọc chuỗi TLV kiểu EMVCo (VietQR): 2 số mã + 2 số độ dài + giá trị. */
function tlv(s: string): Record<string, string> {
  const ra: Record<string, string> = {};
  let i = 0;
  while (i + 4 <= s.length) {
    const ma = s.slice(i, i + 2);
    const dai = Number(s.slice(i + 2, i + 4));
    if (!/^\d{2}$/.test(ma) || !Number.isInteger(dai)) break;
    ra[ma] = s.slice(i + 4, i + 4 + dai);
    i += 4 + dai;
  }
  return ra;
}

export type QrDaDoc =
  | { loai: 'link'; link: string; cau: string }
  | { loai: 'chuyen_tien'; taiKhoan: string | null; soTien: number | null; nguoiNhan: string | null; cau: string }
  | { loai: 'khac'; cau: string };

const vnd = (n: number) => `${n.toLocaleString('vi-VN').replace(/,/g, '.')}đ`;

/** Hiểu nội dung QR: link, mã chuyển tiền (VietQR / EMVCo) hay chữ khác. `cau` được nối vào chữ nguồn để soi tiếp. */
export function hieu_qr(noiDung: string): QrDaDoc {
  const s = noiDung.trim();
  if (/^000201/.test(s)) {
    const g = tlv(s);
    // Thông tin tài khoản nằm ở mã 38 (VietQR: 00 = A000000727, 01 = { 00 mã ngân hàng, 01 số tài khoản }).
    const tk38 = g['38'] ? tlv(g['38']) : {};
    const tk = tk38['01'] ? tlv(tk38['01'])['01'] ?? null : null;
    const soTien = g['54'] && Number.isFinite(Number(g['54'])) ? Math.round(Number(g['54'])) : null;
    const nguoiNhan = g['59']?.trim() || null;
    const phan = [
      tk ? `chuyển khoản vào số tài khoản ${tk}` : 'chuyển khoản vào một tài khoản',
      soTien ? `số tiền ${vnd(soTien)}` : null,
      nguoiNhan ? `người nhận ${nguoiNhan}` : null,
    ].filter(Boolean);
    return { loai: 'chuyen_tien', taiKhoan: tk, soTien, nguoiNhan, cau: `Mã QR trong ảnh: ${phan.join(', ')}.` };
  }
  if (/^(https?:\/\/|www\.)\S+$/i.test(s) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(s)) {
    return { loai: 'link', link: s, cau: `Mã QR trong ảnh mở link ${s} .` };
  }
  return { loai: 'khac', cau: `Mã QR trong ảnh chứa chữ: ${s.slice(0, 200)}` };
}

export const LOI_NHAC_QR = 'Đừng quét mã QR trong quảng cáo hay tin nhắn để chuyển tiền, nhận tiền hoặc đăng nhập.';

/** Câu nhắc về mã QR hiện cho người dùng (null nếu ảnh không có QR). */
export function nhac_qr(qr: QrDaDoc | null, coQrTheoAI: boolean): string | null {
  if (qr?.loai === 'chuyen_tien') return `Mã QR trong ảnh là lệnh chuyển tiền${qr.taiKhoan ? ` vào tài khoản ${qr.taiKhoan}` : ''}. ${LOI_NHAC_QR}`;
  if (qr?.loai === 'link') return `Mã QR trong ảnh mở link ${qr.link}. ${LOI_NHAC_QR}`;
  if (qr) return `Ảnh có mã QR. ${LOI_NHAC_QR}`;
  return coQrTheoAI ? `Ảnh có mã QR nhưng app không đọc được nội dung. ${LOI_NHAC_QR}` : null;
}
