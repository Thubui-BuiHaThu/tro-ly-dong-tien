import { useCallback, useEffect, useState } from 'react';

import { HO_SO_LINH } from './linh';
import { lay_token, supabase } from './supabase';
import type { HoSo } from './tinh_toan';
import { ho_so_tu_db } from './tro_ly';

type DaLuu = { hoSo: HoSo; soKhoan: number };

/** Đọc các khoản người dùng đã lưu (Row Level Security chỉ trả dòng của chính họ) và ghép với dữ liệu mẫu. */
async function doc_da_luu(): Promise<DaLuu | null> {
  try {
    await lay_token();
    const [cf, db] = await Promise.all([
      supabase.from('cashflows').select('type,name,amount,start_month,end_month').order('id'),
      supabase.from('debts').select('name,monthly_payment,months_left,due_day').order('id'),
    ]);
    if (cf.error || db.error) return null;
    return {
      hoSo: ho_so_tu_db(HO_SO_LINH, cf.data ?? [], db.data ?? []),
      soKhoan: (cf.data?.length ?? 0) + (db.data?.length ?? 0),
    };
  } catch {
    // Chưa có mạng hoặc chưa tạo được phiên: vẫn dùng dữ liệu mẫu.
    return null;
  }
}

/** Dòng tiền dùng cho mọi màn: dữ liệu mẫu của Linh cộng các khoản người dùng đã xác nhận lưu. */
export function useHoSo() {
  const [daLuu, setDaLuu] = useState<DaLuu>({ hoSo: HO_SO_LINH, soKhoan: 0 });

  useEffect(() => {
    let conDung = true;
    void doc_da_luu().then((kq) => {
      if (conDung && kq) setDaLuu(kq);
    });
    return () => {
      conDung = false;
    };
  }, []);

  const taiLai = useCallback(() => {
    void doc_da_luu().then((kq) => {
      if (kq) setDaLuu(kq);
    });
  }, []);

  return { hoSo: daLuu.hoSo, soKhoanDaLuu: daLuu.soKhoan, taiLai };
}
