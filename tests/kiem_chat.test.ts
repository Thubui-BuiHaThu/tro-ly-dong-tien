// Hậu kiểm câu trả lời chat bằng code: không nói "đã lưu", không thẻ trùng, câu hỏi có lãi/phí cần 2 công cụ, mở đầu bằng nhãn.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CAU_XAC_NHAN,
  can_ca_hai_cong_cu,
  dong_trung,
  loc_khoan_moi,
  mo_dau_nhan,
  noi_da_luu,
  sua_cau_da_luu,
} from '../src/kiem_chat';
import type { KhoanCho } from '../src/tro_ly';

const no = (ten: string, so_tien = 1_000_000, so_thang = 3): KhoanCho => ({
  loai: 'debt', ten, so_tien, so_thang, thang_bat_dau: 1, ngay_den_han: null,
});

describe('(a) Không nói "đã lưu" trước khi người dùng bấm Xác nhận', () => {
  it('Nhận ra các cách nói đã lưu', () => {
    for (const c of ['mình đã ghi nhận khoản học phí 5 triệu', 'Đã lưu khoản lương', 'mình vừa thêm khoản này', 'lưu rồi nhé', 'ghi nhận xong']) {
      assert.ok(noi_da_luu(c), c);
    }
    for (const c of ['chưa lưu gì cả', 'bạn bấm Xác nhận để lưu nhé', 'khoản này sẽ được lưu khi bạn xác nhận']) {
      assert.ok(!noi_da_luu(c), c);
    }
  });
  it('Câu NK05 lần 2: bỏ vế "đã ghi nhận", thêm "bấm Xác nhận để lưu"', () => {
    const r = sua_cau_da_luu(
      'bạn kiểm tra thẻ bên dưới và bấm xác nhận nhé, mình đã ghi nhận khoản học phí 5 triệu vào tháng sau cho bạn rồi',
      true,
    );
    assert.ok(!noi_da_luu(r), r);
    assert.match(r, /bấm Xác nhận để lưu/i);
    assert.ok(r.startsWith('bạn kiểm tra thẻ bên dưới'));
  });
  it('Đã có "bấm Xác nhận để lưu" thì giữ nguyên', () => {
    const c = 'Bạn kiểm tra thẻ bên dưới, bấm Xác nhận để lưu nhé.';
    assert.equal(sua_cau_da_luu(c, true), c);
  });
  it('Không có thẻ thì không thêm câu xác nhận', () => {
    assert.equal(sua_cau_da_luu('Tai nghe 500k là Căng.', false), 'Tai nghe 500k là Căng.');
  });
  it('Cả câu đều là "đã lưu" thì thay bằng câu xác nhận', () => {
    assert.equal(sua_cau_da_luu('Mình đã lưu khoản lương 20tr rồi.', true), CAU_XAC_NHAN);
  });
});

describe('(b) Chống thẻ trùng', () => {
  it('Gọi luu_khoan hai lần cho cùng khoản (tên khác) chỉ còn một thẻ', () => {
    const lan1 = loc_khoan_moi([], [no('Khóa tiếng Anh')]);
    const lan2 = loc_khoan_moi(lan1.them, [no('khóa học tiếng Anh')]);
    assert.equal(lan1.them.length, 1);
    assert.equal(lan2.them.length, 0);
    assert.equal(lan2.trung, 1);
  });
  it('Trùng trong cùng một lần gọi cũng bỏ; khoản khác số thì giữ', () => {
    const r = loc_khoan_moi([], [no('A'), no('A'), no('B', 2_000_000)]);
    assert.deepEqual(r.them.map((k) => k.ten), ['A', 'B']);
  });
  it('Server: dòng giống hệt dòng đã có thì là trùng', () => {
    const cot = ['type', 'name', 'amount', 'start_month', 'end_month'];
    const a = { type: 'income', name: 'Lương', amount: 9_500_000, start_month: 1, end_month: null };
    assert.ok(dong_trung(a, { ...a }, cot));
    assert.ok(dong_trung(a, { ...a, amount: '9500000' }, cot));
    assert.ok(!dong_trung(a, { ...a, amount: 9_000_000 }, cot));
    assert.ok(!dong_trung(a, { ...a, end_month: 6 }, cot));
  });
});

describe('(c) Câu hỏi mua có lãi, phí hoặc 0% cần cả soi_uu_dai và mo_phong_mua', () => {
  it('Nhận đúng', () => {
    assert.ok(can_ca_hai_cong_cu('máy ảnh 3tr trả góp 6 tháng lãi 0% thì có nên không'));
    assert.ok(can_ca_hai_cong_cu('laptop 6tr góp 6 tháng phí 80k/tháng mua được không'));
    assert.ok(can_ca_hai_cong_cu('điện thoại 10tr trả góp 0 % được không'));
  });
  it('Không nhận nhầm', () => {
    assert.ok(!can_ca_hai_cong_cu('tai nghe 500k mua luôn tháng này bằng tiền mặt được không'));
    assert.ok(!can_ca_hai_cong_cu('mua điện thoại trả góp 1tr2 mỗi tháng, còn 10 kỳ'));
    assert.ok(!can_ca_hai_cong_cu('lãi suất là gì'));
  });
});

describe('(d) Mở đầu bằng nhãn kết luận', () => {
  it('Thêm nhãn khi chưa có', () => {
    assert.equal(mo_dau_nhan('mua ngay tháng này thì T1 còn 0đ.', 'Căng'), 'Căng. Mua ngay tháng này thì T1 còn 0đ.');
  });
  it('Đã đúng nhãn thì giữ', () => {
    assert.equal(mo_dau_nhan('Vượt sức: T1 thiếu 5.500.000đ.', 'Vượt sức'), 'Vượt sức: T1 thiếu 5.500.000đ.');
    assert.equal(mo_dau_nhan('vượt sức, T1 thiếu tiền.', 'Vượt sức'), 'Vượt sức, T1 thiếu tiền.');
  });
  it('Sai nhãn thì thay bằng nhãn của công cụ', () => {
    assert.equal(mo_dau_nhan('Vừa sức: mua được.', 'Căng'), 'Căng. Mua được.');
  });
});

describe('Nói có thẻ mà không có thẻ', () => {
  it('Nhận ra và bỏ vế nói về thẻ', async () => {
    const { bo_cau_the_ao, noi_co_the } = await import('../src/kiem_chat');
    const c = 'bạn kiểm tra thẻ sinh hoạt 4tr bên dưới nhé, bấm xác nhận để lưu lại nha';
    assert.ok(noi_co_the(c));
    const r = bo_cau_the_ao(c);
    assert.ok(!noi_co_the(r), r);
    assert.ok(r.length > 0);
    assert.equal(bo_cau_the_ao('Tai nghe 500k là Căng. Bấm xác nhận để lưu nhé.'), 'Tai nghe 500k là Căng.');
  });
});
