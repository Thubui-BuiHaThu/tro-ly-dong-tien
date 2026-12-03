import { useCallback, useEffect, useRef, useState } from 'react';

import { type KetQuaTinh, ho_so_tinh } from './chi_ngay';
import { co_phien, doc_ho_so, luu_thay_doi } from './du_lieu';
import { type ThayDoi, ap_dung } from './thay_doi';
import type { HoSo } from './tinh_toan';
import { HO_SO_TRONG } from './tro_ly';

export type TrangThai = 'dang_tai' | 'chua_vao' | 'san_sang' | 'loi';

type KetQua = { trangThai: TrangThai; hoSo?: HoSo; soKhoan?: number; coBangChiNgay?: boolean; loi?: string };

async function tai(): Promise<KetQua> {
  try {
    if (!(await co_phien())) return { trangThai: 'chua_vao' };
    // Không tự nạp dữ liệu mẫu: tài khoản trống là người dùng chọn bắt đầu trống hoặc đã xóa dữ liệu mẫu.
    const kq = await doc_ho_so();
    return { trangThai: 'san_sang', ...kq };
  } catch (e) {
    return { trangThai: 'loi', loi: (e as Error).message };
  }
}

/** Dòng tiền của người dùng, đọc từ Supabase (mỗi người chỉ thấy dữ liệu của mình). */
export function useHoSo() {
  const [kq, setKq] = useState<KetQua>({ trangThai: 'dang_tai' });

  useEffect(() => {
    let conDung = true;
    void tai().then((k) => {
      if (conDung) setKq(k);
    });
    return () => {
      conDung = false;
    };
  }, []);

  const taiLai = useCallback(() => {
    void tai().then(setKq);
  }, []);

  // Bản mới nhất của kq để thayDoi đọc mà không phải tạo lại hàm.
  const kqRef = useRef(kq);
  useEffect(() => {
    kqRef.current = kq;
  }, [kq]);

  /**
   * Thêm / sửa / xóa khoản hoặc đổi số dư: áp dụng ngay vào hồ sơ đang hiện (dự báo và sức khỏe tài chính tính lại liền),
   * lưu lên Supabase, rồi đọc lại để lấy id mới. Lưu lỗi thì trả lại hồ sơ cũ và ném lỗi để màn hình báo.
   */
  const thayDoi = useCallback(async (td: ThayDoi) => {
    const cu = kqRef.current;
    if (!cu.hoSo) throw new Error('Chưa tải xong dữ liệu.');
    const moi = ap_dung(cu.hoSo, td);
    kqRef.current = { ...cu, hoSo: moi };
    setKq(kqRef.current);
    try {
      await luu_thay_doi(td);
    } catch (e) {
      kqRef.current = cu;
      setKq(cu);
      throw e;
    }
    void tai().then(setKq);
  }, []);

  const goc = kq.hoSo ?? HO_SO_TRONG;
  // Hồ sơ để dự báo: chi sinh hoạt dựng từ chi tiêu theo ngày (số thật) + mức ước tính. Tính lại mỗi lần vẽ,
  // nên mỗi lần nhập / sửa chi tiêu, dự báo và sức khỏe tài chính đổi ngay.
  const tinh: KetQuaTinh = ho_so_tinh(goc, new Date());

  return {
    trangThai: kq.trangThai,
    /** Hồ sơ gốc (khoản có id, chi tiêu theo ngày): để hiện và sửa. */
    hoSoGoc: goc,
    /** Hồ sơ để tính dự báo, sức khỏe tài chính, mô phỏng mua. */
    hoSo: tinh.hoSo,
    tinh,
    coBangChiNgay: kq.coBangChiNgay ?? true,
    soKhoan: kq.soKhoan ?? 0,
    loi: kq.loi ?? null,
    taiLai,
    thayDoi,
  };
}
