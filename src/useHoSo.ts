import { useCallback, useEffect, useState } from 'react';

import { co_phien, doc_ho_so } from './du_lieu';
import type { HoSo } from './tinh_toan';
import { HO_SO_TRONG } from './tro_ly';

export type TrangThai = 'dang_tai' | 'chua_vao' | 'san_sang' | 'loi';

type KetQua = { trangThai: TrangThai; hoSo?: HoSo; soKhoan?: number; loi?: string };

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

  return {
    trangThai: kq.trangThai,
    hoSo: kq.hoSo ?? HO_SO_TRONG,
    soKhoan: kq.soKhoan ?? 0,
    loi: kq.loi ?? null,
    taiLai,
  };
}
