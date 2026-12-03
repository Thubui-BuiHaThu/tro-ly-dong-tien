// Đổi số thứ tự tháng của dự báo (1 = tháng này) sang tháng thật, ví dụ 1 → "12/2026", 2 → "1/2027".
// Cùng cách tính tháng với ngay_cua_thang (soi_uu_dai.ts): theo giờ của máy đang chạy.

export const SO_THANG = 12;
export const GHI_CHU_DU_BAO_XA = 'Dự báo càng xa càng kém chính xác.';

/** Tháng thật của tháng thứ `thang` trong dự báo, dạng "12/2026". */
export function thang_that(thang: number, homNay: Date = new Date()): string {
  const d = new Date(homNay.getFullYear(), homNay.getMonth() + thang - 1, 1);
  return `${d.getMonth() + 1}/${d.getFullYear()}`;
}

/** Các nhãn tháng thật của cả dự báo. */
export const cac_thang_that = (soThang: number, homNay: Date = new Date()) =>
  Array.from({ length: soThang }, (_, i) => thang_that(i + 1, homNay));

/** Khoảng tháng "12/2026–3/2027" (một tháng thì chỉ một nhãn). */
export function khoang_thang(tu: number, den: number, homNay: Date = new Date()): string {
  return tu === den ? thang_that(tu, homNay) : `${thang_that(tu, homNay)}–${thang_that(den, homNay)}`;
}

/** Tháng trong dự báo thì nhãn tháng thật; xa hơn thì "sau 12 tháng" (không đoán tháng ngoài dự báo). */
export const ten_thang = (thang: number, homNay: Date = new Date()) =>
  thang <= SO_THANG ? thang_that(thang, homNay) : `sau ${SO_THANG} tháng`;

/**
 * Câu AI còn viết "T3" thì đổi sang tháng thật. "T13" trở lên (ngoài dự báo) giữ nguyên để bộ lọc loại câu đó.
 * Chỉ đổi khi "T" đứng riêng (không phải chữ cái trong một từ).
 */
export function doi_T_sang_thang(chu: string, homNay: Date = new Date()): string {
  return chu.replace(/(^|[^\p{L}\p{N}])T(\d{1,2})(?![\p{L}\p{N}])/gu, (m, truoc: string, so: string) => {
    const n = Number(so);
    return n >= 1 && n <= SO_THANG ? `${truoc}${thang_that(n, homNay)}` : m;
  });
}

/** Tháng thật "m/yyyy" trong câu có nằm ngoài dự báo không (trước tháng này hoặc sau tháng thứ 12). */
export function thang_ngoai_du_bao(chu: string, homNay: Date = new Date()): string | null {
  const dau = homNay.getFullYear() * 12 + homNay.getMonth();
  for (const m of chu.matchAll(/(?<![\d/])(\d{1,2})\/(\d{4})(?![\d/])/g)) {
    const thang = Number(m[1]);
    if (thang < 1 || thang > 12) continue;
    const vt = Number(m[2]) * 12 + thang - 1 - dau;
    if (vt < 0 || vt >= SO_THANG) return m[0];
  }
  return null;
}
