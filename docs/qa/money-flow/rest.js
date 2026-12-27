const { t, expect, has, hasNot, confirm, shot, done } = require('./lib.js');
const SET = '/organizer/admin?page=settings';
const toReview = async p => { for (let i = 0; i < 6; i++) { const n = p.getByRole('button', { name: /^(Next|Continue)/ }); if (await n.count() && await n.first().isEnabled().catch(() => false)) { await n.first().click(); await p.waitForTimeout(300); } } };
const asOrganizer = async p => { await p.evaluate(() => localStorage.setItem('mt_role', 'organizer')); };
const asAdmin = async p => { await p.evaluate(() => localStorage.setItem('mt_role', 'admin')); };
// Event 6 follows the calendar (not linked to the admin ledger); event 1 is the linked one, tested in cross.js.
const ORD = '/organizer/events/6/orders', PAY = '/organizer/events/6/payouts';
const openOrder = async (p, id) => { await p.getByRole('row', { name: new RegExp(id) }).first().click(); await p.waitForTimeout(400); };
const refund = async (p, id, pick) => { await openOrder(p, id); await p.getByRole('button', { name: 'Refund', exact: true }).click(); await p.waitForTimeout(400); if (pick) await pick(p); };
const dialog = p => p.getByRole('dialog');
(async () => {
  let J = 'A1 ตั้งค่าราคาและรอบโอน';
  await t('A1-01', 'admin', J, 'ค่าตั้งต้น: 25 และ 20 บาท, 5%, นักวิ่งจ่าย, วันที่ 10 และ 25', async p => {
    await p.go(SET);
    await has(p, /Runners 1–300/); await has(p, /Runners 301\+/); await has(p, /300 runners ฿7,500 301 runners ฿7,520 600 runners ฿13,500/);
    await has(p, /A ฿600 ticket costs the first runner ฿655 at checkout; the organizer is paid ฿600/);
    expect(await p.locator('#payoutDayA').inputValue() === '10' && await p.locator('#payoutDayB').inputValue() === '25', 'payout days');
    return '300 คน 7,500 · 301 คน 7,520 · 600 คน 13,500';
  });
  await t('A1-02', 'admin', J, 'แก้ราคาขั้นที่สองเป็น 15 บาท แล้วหน้าผู้จัดเปลี่ยนตาม', async p => {
    await p.go(SET);
    await p.getByLabel('Tier 2 fee per runner').fill('15'); await p.waitForTimeout(300);
    await has(p, /600 runners ฿12,000/);
    await asOrganizer(p); await p.go('/organizer/events/1/edit'); await toReview(p);
    await has(p, /System fee · runners 301\+ ฿15 \/ runner/);
    return 'ตัวอย่าง 600 คนเป็น 12,000 และการ์ดผู้จัดแสดง 15 บาท';
  });
  await t('A1-03', 'admin', J, 'เพิ่มขั้นที่สาม ลบได้ และลบขั้นสุดท้ายไม่ได้', async p => {
    await p.go(SET);
    await p.locator('#newTierFrom').fill('1001'); await p.locator('#newTierPerHead').fill('10');
    await p.getByRole('button', { name: 'Add Tier' }).click(); await p.waitForTimeout(300);
    await has(p, /Runners 1,001\+/); await has(p, /2,500 runners ฿36,500/);
    const del = p.getByRole('button', { name: /Delete tier/ }); 
    for (let i = 0; i < 2; i++) { await p.locator('tbody tr').first().locator('button').click(); await p.waitForTimeout(250); }
    expect(await p.locator('tbody tr').count() === 1, 'one tier left');
    expect(await p.locator('tbody tr').first().locator('button').isDisabled(), 'last tier delete disabled');
    return 'ขั้นที่ 3 คิดต่อจากคนที่ 1,001 และเหลืออย่างน้อย 1 ขั้นเสมอ';
  });
  await t('A1-04', 'admin', J, 'แก้ค่ารับชำระเป็น 4% แล้วหน้าอนุมัติงานเปลี่ยนตาม', async p => {
    await p.go(SET);
    await p.locator('#processingRate').fill('4'); await p.getByRole('button', { name: 'Save' }).first().click(); await p.waitForTimeout(300);
    await p.go('/organizer/admin/review/2');
    await has(p, /Payment processing · 4%/);
    return 'หน้าอนุมัติงานแสดง 4%';
  });
  await t('A1-05', 'admin', J, 'สลับให้ผู้จัดเป็นคนจ่าย แล้วการ์ดผู้จัดเปลี่ยนเป็นหักจากยอดโอน', async p => {
    await p.go(SET);
    await p.locator('#feePayer').click(); await p.getByRole('option', { name: /Organizer/ }).click(); await p.waitForTimeout(300);
    await has(p, /the organizer is paid ฿545 for the first runner/);
    await asOrganizer(p); await p.go('/organizer/events/1/edit'); await toReview(p);
    await has(p, /Deducted from your payout/); await has(p, /Fees deducted \(estimate\)/);
    await hasNot(p, /฿1,385,000/);
    return 'การ์ดผู้จัดเปลี่ยนเป็น Deducted from your payout และยอดที่ได้ลดลง';
  });
  await t('A1-06', 'admin', J, 'ตั้งวันโอนสองวันซ้ำกัน ระบบไม่บันทึก', async p => {
    await p.go(SET);
    await p.locator('#payoutDayB').fill('10'); await p.getByRole('button', { name: 'Save' }).nth(1).click(); await p.waitForTimeout(300);
    await has(p, /paid on the 25th of the same month/);
    return 'รอบโอนยังเป็น 10 และ 25';
  });
  await t('A1-07', 'admin', J, 'ตั้งวันโอนเป็น 5 และ 20 แล้วข้อความทุกที่เปลี่ยนตาม', async p => {
    await p.go(SET);
    await p.locator('#payoutDayA').fill('5'); await p.locator('#payoutDayB').fill('20'); await p.getByRole('button', { name: 'Save' }).nth(1).click(); await p.waitForTimeout(300);
    await has(p, /paid on the 20th of the same month/);
    await asOrganizer(p); await p.go(PAY);
    await has(p, /transferred on the 5th and 20th of every month/);
    return 'หน้า Payouts ของผู้จัดแสดงวันที่ 5 และ 20';
  });

  J = 'A2 อนุมัติงานตามสูตรใหม่';
  await t('A2-01', 'admin', J, 'ยอดประเมินของงานที่รออนุมัติ', async p => {
    await p.go('/organizer/admin/review/2');
    await has(p, /Service fees \(estimate\)/); await has(p, /Paid by the runner/); await has(p, /MyTrails collects/); await has(p, /Organizer receives/);
    await hasNot(p, /Event commission|Override service fee/);
    return 'แสดงค่าต่อหัว ค่ารับชำระ ยอดที่ MyTrails เก็บ และยอดที่ผู้จัดได้';
  });
  await t('A2-02', 'admin', J, 'ปรับค่าต่อหัวเฉพาะงานนี้ แล้วล้างกลับ', async p => {
    await p.go('/organizer/admin/review/2');
    const before = (await p.txt()).match(/MyTrails collects (฿[\d,]+)/)[1];
    await p.getByLabel('Fee per runner, first tier').fill('40'); await p.getByRole('button', { name: 'Set', exact: true }).click(); await p.waitForTimeout(400);
    await has(p, /฿40 each \(override\)/);
    const after = (await p.txt()).match(/MyTrails collects (฿[\d,]+)/)[1]; expect(after !== before, 'total should change');
    await p.getByRole('button', { name: /Clear override/ }).click(); await p.waitForTimeout(400);
    await hasNot(p, /\(override\)/);
    const back = (await p.txt()).match(/MyTrails collects (฿[\d,]+)/)[1]; expect(back === before, 'total should return');
    return `ยอดที่เก็บเปลี่ยนจาก ${before} เป็น ${after} แล้วกลับเป็น ${before}`;
  });

  J = 'O1 การ์ดค่าบริการ';
  await t('O1-01', 'organizer', J, 'หน้าส่งงานแสดงค่าต่อหัวและยอดที่จะได้รับ', async p => {
    await p.go('/organizer/events/1/edit'); await toReview(p);
    await has(p, /Service fees/); await has(p, /Paid by the runner/); await has(p, /runners 1–300 ฿25 \/ runner/); await has(p, /runners 301\+ ฿20 \/ runner/);
    await has(p, /You receive if all 600 spots sell ฿1,385,000/); await has(p, /10th and 25th of every month/);
    await hasNot(p, /Event commission/);
    return 'งาน 600 ที่ ได้รับ 1,385,000 บาท';
  });

  J = 'O2 หน้ารอบโอน';
  await t('O2-01', 'organizer', J, 'เห็นรอบถัดไป รอบที่โอนแล้ว และรอบที่ยังเก็บยอด', async p => {
    await p.go(PAY);
    await has(p, /Next payout ฿10,600 on 10 Feb 2027/); await has(p, /Transferred so far ฿10,300/);
    await has(p, /Pays on 10 Feb Collecting Next payout/); await has(p, /Paid on 25 Jan Transferred/); await has(p, /Paid on 10 Jan Transferred/);
    return 'รอบ 10 ก.พ. 10,600 กำลังเก็บยอด · โอนแล้ว 2 รอบ รวม 10,300';
  });
  await t('O2-02', 'organizer', J, 'กดเปิดรอบที่โอนแล้ว เห็นยอดขายและเลขอ้างอิง', async p => {
    await p.go(PAY);
    await p.getByRole('button', { name: /Paid on 25 Jan/ }).click(); await p.waitForTimeout(300);
    await has(p, /Transferred to your account ฿5,500/); await has(p, /Bank reference MT-20270125/);
    return 'รอบ 25 ม.ค. โอน 5,500 บาท';
  });
  await t('O2-03', 'organizer', J, 'คืนเงินจนเกินยอดที่รอโอน: ขึ้นแถบให้ส่งเงินคืน', async p => {
    await p.go(ORD);
    for (const id of ['ORD-001', 'ORD-002', 'ORD-003', 'ORD-004', 'ORD-011', 'ORD-012', 'ORD-013', 'ORD-015', 'ORD-016']) {
      const row = p.getByRole('row', { name: new RegExp(id) }).first(); if (!(await row.count())) continue;
      await row.click(); await p.waitForTimeout(250);
      const b = p.getByRole('button', { name: 'Refund', exact: true });
      if (await b.isEnabled()) { await b.click(); await p.waitForTimeout(250); await p.locator('#refund-100').click(); await okRefund(p); await p.waitForTimeout(350); }
      else await p.keyboard.press('Escape');
    }
    await p.go(PAY);
    const txt = await p.txt(); const m = txt.match(/You need to send (฿[\d,]+) back to MyTrails/);
    expect(m, 'owed banner missing: next=' + (txt.match(/Next payout (฿[\d,]+)/) || [])[1]);
    expect(m[1] === '฿10,300', 'owed should be 10,300, got ' + m[1]);
    return 'คืนเงินครบ 9 ออเดอร์ รวม 20,900 เกินยอดรอโอน 10,600 ขึ้นแถบให้ส่งคืน 10,300';
  });

  J = 'O4 คืนเงิน';
  await t('O4-01', 'organizer', J, 'คืนตามนโยบาย: งาน 30 ส.ค. แจ้งเดือน ม.ค. ได้ 100% หักค่าดำเนินการ 250', async p => {
    await p.go(ORD); await refund(p, 'ORD-001');
    await has(p, /Processing fee −฿250 Refund 100% ฿2,250/); await has(p, /Runner gets back ฿2,250/); await has(p, /Service fees the runner paid \(฿150\) Not refunded/);
    return 'ตั๋ว 2,500 คืน 2,250 ค่าบริการ 150 ไม่คืน';
  });
  await t('O4-02', 'organizer', J, 'เลือกเหตุผลกรณีพิเศษ ระบบตั้งเป็น 100%', async p => {
    await p.go(ORD); await refund(p, 'ORD-001');
    await p.locator('#refund-reason').click(); await p.getByRole('option', { name: /Special case/ }).click(); await p.waitForTimeout(300);
    await has(p, /Refund 100% ฿2,500/);
    return 'คืน 2,500 เต็ม';
  });
  await t('O4-03', 'organizer', J, 'กำหนดเปอร์เซ็นต์เอง 50% และ 0% ส่งไม่ได้', async p => {
    await p.go(ORD); await refund(p, 'ORD-001');
    await p.locator('#refund-custom').click(); await p.waitForTimeout(200);
    await has(p, /Refund 50% ฿1,250/);
    await p.getByLabel('Custom refund percentage').fill('0'); await p.waitForTimeout(200);
    expect(await p.getByRole('button', { name: 'Approve refund' }).isDisabled(), 'should be disabled at 0%');
    return '50% = 1,250 และ 0% ปุ่มถูกปิด';
  });
  await t('O4-04', 'organizer', J, 'เงินของออเดอร์โอนไปแล้ว: บอกว่าจะหักจากรอบไหน', async p => {
    await p.go(ORD); await refund(p, 'ORD-001');
    await has(p, /already been transferred to you/); await has(p, /went out in the 25 Jan payout/); await has(p, /deducted from your 10 Feb payout/);
    return 'ออเดอร์ 15 ม.ค. โอนไปแล้วรอบ 25 ม.ค. หักจากรอบ 10 ก.พ.';
  });
  await t('O4-05', 'organizer', J, 'เงินของออเดอร์ยังอยู่กับ MyTrails: หักก่อนโอน', async p => {
    await p.go(ORD); await refund(p, 'ORD-004');
    await has(p, /still held by MyTrails/); await has(p, /comes out of your 10 Feb payout before it is transferred/);
    return 'ออเดอร์ 17 ม.ค. ยังไม่โอน หักจากรอบ 10 ก.พ. ก่อนโอน';
  });
  await t('O4-06', 'organizer', J, 'ต้องกรอกบัญชีรับเงินคืนของนักวิ่งก่อนอนุมัติ', async p => {
    await p.go(ORD); await refund(p, 'ORD-001'); const ok = p.getByRole('button', { name: 'Approve refund' });
    await ok.click(); await has(p, /Choose the runner's bank/); await fillPayTo(p); await p.locator('#refund-account').fill('12'); await ok.click(); await has(p, /10 to 15 digits/);
    await p.locator('#refund-account').fill('222-3-44455-6'); await p.locator('#refund-name').fill(''); await ok.click(); await has(p, /Enter the account name/); expect(await dialog(p).count() === 1, 'dialog closed');
    return 'ไม่เลือกธนาคาร เลขบัญชีผิด และไม่มีชื่อบัญชี อนุมัติไม่ได้ทั้ง 3 แบบ';
  });
  await t('O4-07', 'organizer', J, 'อนุมัติคืนเงิน → การเงินจ่าย ครบทุกสถานะ ไม่มีลิงก์ให้นักวิ่ง', async p => {
    await p.go(ORD); await refund(p, 'ORD-001'); await okRefund(p); await p.waitForTimeout(500);
    await has(p, /Approved · waiting for MyTrails to pay/); await has(p, /Pay to .*SCB.* 222-3-44455-6 · Somchai Jaidee/); await hasNot(p, /mytrails\.run|Demo: runner/);
    expect(/Pending refund/.test(await p.getByRole('row', { name: /ORD-001/ }).first().innerText()), 'order status pending refund');
    await p.getByRole('button', { name: 'Demo: finance pays the runner' }).click(); await p.waitForTimeout(300);
    expect(/Refunded/.test(await p.getByRole('row', { name: /ORD-001/ }).first().innerText()), 'order status refunded');
    await openOrder(p, 'ORD-001'); await has(p, /อนุมัติคืนเงิน 100%/); await has(p, /การเงินคืนเงินให้นักวิ่งแล้ว/);
    return 'Pending refund → Refunded พร้อมประวัติและบัญชีที่จ่าย';
  });
  await t('O4-08', 'organizer', J, 'ยอดรอบโอนลดตามเงินคืน', async p => {
    await p.go(ORD); await refund(p, 'ORD-001'); await okRefund(p); await p.waitForTimeout(500);
    await p.go(PAY);
    await has(p, /Next payout ฿8,350/); await has(p, /Refund · order ORD-001 −฿2,250/); await has(p, /1 refund is in progress/);
    return '10,600 − 2,250 = 8,350';
  });
  await t('O4-09', 'organizer', J, 'ยกเลิกคำขอ: สถานะออเดอร์และยอดรอบโอนกลับเหมือนเดิม', async p => {
    await p.go(ORD); const before = await p.getByRole('row', { name: /ORD-001/ }).first().innerText();
    await refund(p, 'ORD-001'); await okRefund(p); await p.waitForTimeout(500);
    await p.locator('li', { hasText: 'Refund · ORD-001' }).getByRole('button', { name: 'Cancel' }).click(); await p.waitForTimeout(300);
    const after = await p.getByRole('row', { name: /ORD-001/ }).first().innerText();
    expect(/TRC issued/.test(after) && !/Pending refund/.test(after), 'status not restored: ' + after.slice(0, 120));
    await p.go(PAY); await has(p, /Next payout ฿10,600/);
    return 'กลับเป็นสถานะเดิม ยอดรอบโอนกลับเป็น 10,600';
  });
  await t('O4-10', 'organizer', J, 'ขอคืนซ้ำไม่ได้ และออเดอร์ที่ยังไม่จ่ายขอคืนไม่ได้', async p => {
    await p.go(ORD); await refund(p, 'ORD-001'); await okRefund(p); await p.waitForTimeout(500);
    await openOrder(p, 'ORD-001'); expect(await p.getByRole('button', { name: 'Refund', exact: true }).isDisabled(), 'second refund should be disabled'); await p.keyboard.press('Escape');
    await openOrder(p, 'ORD-009'); expect(await p.getByRole('button', { name: 'Refund', exact: true }).isDisabled(), 'unpaid refund should be disabled');
    return 'ปุ่ม Refund ถูกปิดทั้งสองกรณี';
  });
  await t('O4-12', 'organizer', J, 'ออเดอร์ที่จ่ายนอกระบบ (VIP เงินสด สปอนเซอร์) คืนผ่านระบบไม่ได้ และไม่อยู่ในรอบโอน', async p => {
    await p.go(ORD); await openOrder(p, 'ORD-006');
    await has(p, /Paid outside MyTrails \(VIP\)/);
    expect(await p.getByRole('button', { name: 'Refund', exact: true }).isDisabled(), 'VIP refund should be disabled');
    await p.go(PAY); await p.getByRole('button', { name: /Pays on 10 Feb/ }).click(); await p.waitForTimeout(200);
    await has(p, /Sales 16 Jan – 31 Jan · 5 registrations/);
    return 'รอบ 10 ก.พ. นับ 5 ออเดอร์ที่จ่ายผ่านระบบ ไม่นับ VIP 3,000';
  });
  await t('O4-13', 'organizer', J, 'เปอร์เซ็นต์เปลี่ยนตามวันที่นักวิ่งติดต่อมา ไม่ใช่วันที่กดอนุมัติ', async p => {
    await p.go('/organizer/events/1/orders'); await refund(p, 'ORD-001');
    await has(p, /Policy refund is 70% until 13 Feb 2027/); await has(p, /Refund 70% ฿1,750/);
    await p.locator('#contacted-on').fill('2026-10-26'); await p.waitForTimeout(200); await has(p, /100% until 26 Oct 2026/); await has(p, /Runner gets back ฿2,250/);
    await p.locator('#contacted-on').fill('2026-10-27'); await p.waitForTimeout(200); await has(p, /Runner gets back ฿1,750/);
    return 'งาน 1 พ.ค. 2027: แจ้ง 26 ต.ค. ได้ 2,250 · แจ้ง 27 ต.ค. ได้ 1,750';
  });
  await t('O4-14', 'organizer', J, 'วันที่ติดต่อเป็นวันในอนาคต หรือเว้นว่าง อนุมัติไม่ได้', async p => {
    await p.go(ORD); await refund(p, 'ORD-001'); await fillPayTo(p); const ok = p.getByRole('button', { name: 'Approve refund' });
    for (const v of ['2027-06-30', '']) { await p.locator('#contacted-on').fill(v); await ok.click(); await p.waitForTimeout(200); await has(p, /It cannot be in the future/); expect(await dialog(p).count() === 1, 'closed'); }
    return 'ขึ้นข้อความให้กรอกวันที่ และหน้าต่างไม่ปิด';
  });
  await t('O4-11', 'organizer', J, 'ปิดหน้าแล้วเปิดใหม่ คำขอยังอยู่', async p => {
    await p.go(ORD); await refund(p, 'ORD-001'); await okRefund(p); await p.waitForTimeout(500);
    await p.reload(); await p.waitForTimeout(900);
    await has(p, /Refund · ORD-001 · Somchai Jaidee/); await has(p, /Approved · waiting for MyTrails to pay/);
    return 'คำขอและสถานะยังอยู่หลังรีโหลด';
  });

  J = 'O5 เปลี่ยนระยะ';
  const distance = async (p, id, to) => { await openOrder(p, id); await p.getByRole('button', { name: 'Change distance', exact: true }).click(); await p.waitForTimeout(400); if (to) { await p.locator('#new-distance').click(); await p.getByRole('option', { name: to }).first().click(); await p.waitForTimeout(300); } };
  await t('O5-01', 'organizer', J, 'เปลี่ยนไประยะที่แพงกว่า: เห็นอีเมลที่จะส่ง ระยะยังไม่เปลี่ยนจนกว่าจะบันทึกรับเงิน', async p => {
    await p.go(ORD); await distance(p, 'ORD-004', /100K/); await has(p, /No administrative fee until 24 Feb 2027/); await has(p, /Runner pays ฿1,200/);
    const mail = await p.getByTestId('distance-email').innerText(); expect(/To prasert@email\.com/.test(mail) && /Pay ฿1,200 to move to 100K Ultra/.test(mail) && /reply to this email with the slip/.test(mail), mail);
    await p.getByRole('button', { name: /Send payment email/ }).click(); await p.waitForTimeout(500);
    await has(p, /Email sent · waiting for payment/); await has(p, /runner stays on 50K Trail until paid/); await hasNot(p, /mytrails\.run/);
    expect(/50K Trail/.test(await p.getByRole('row', { name: /ORD-004/ }).first().innerText()), 'category must stay 50K');
    return 'ส่วนต่าง 1,200 ส่งอีเมลถึงนักวิ่ง ออเดอร์ยังเป็น 50K Trail';
  });
  await t('O5-02', 'organizer', J, 'นักวิ่งจ่ายส่วนต่าง: ระยะและยอดในออเดอร์เปลี่ยน และเงินเข้ารอบโอน', async p => {
    await p.go(ORD); await distance(p, 'ORD-004', /100K/); await p.getByRole('button', { name: /Send payment email/ }).click(); await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Record payment received' }).click(); await p.waitForTimeout(400);
    const row = await p.getByRole('row', { name: /ORD-004/ }).first().innerText();
    expect(/100K Ultra/.test(row) && /3,000/.test(row), 'order should be 100K ฿3,000: ' + row.slice(0, 140));
    await has(p, /Distance changed/); await has(p, /Reassign the BIB number/);
    await p.go(PAY);
    await has(p, /Sales 16 Jan – 31 Jan · 6 registrations/); await has(p, /Next payout ฿11,800/);
    return 'ออเดอร์เป็น 100K Ultra 3,000 บาท และส่วนต่าง 1,200 เข้ารอบ 10 ก.พ. เป็น 11,800';
  });
  await t('O5-03', 'organizer', J, 'ยกเลิกคำขอเปลี่ยนระยะ: ระยะไม่เปลี่ยน และขอใหม่ได้', async p => {
    await p.go(ORD); await distance(p, 'ORD-004', /100K/); await p.getByRole('button', { name: /Send payment email/ }).click(); await p.waitForTimeout(500);
    await p.locator('li', { hasText: 'Distance · ORD-004' }).getByRole('button', { name: 'Cancel' }).click(); await p.waitForTimeout(300);
    await has(p, /Cancelled/);
    expect(/50K Trail/.test(await p.getByRole('row', { name: /ORD-004/ }).first().innerText()), 'category must stay');
    await openOrder(p, 'ORD-004'); expect(await p.getByRole('button', { name: 'Change distance', exact: true }).isEnabled(), 'can retry');
    return 'ยังเป็น 50K Trail และกด Change distance ใหม่ได้';
  });
  await t('O5-04', 'organizer', J, 'เปลี่ยนไประยะที่ถูกกว่า: เปลี่ยนทันที คืนส่วนต่างผ่านคิวการเงิน และหักจากรอบโอน', async p => {
    await p.go(PAY); const before = +(await p.txt()).match(/Next payout ฿([\d,]+)/)[1].replace(',', '');
    await p.go(ORD); await distance(p, 'ORD-002', /50K/); await has(p, /Price difference −฿1,200/); await has(p, /Runner gets back ฿1,200/);
    const go = p.getByRole('dialog').getByRole('button', { name: 'Change distance', exact: true });
    await go.click(); await has(p, /Choose the runner's bank/); await fillPayTo(p); await go.click(); await p.waitForTimeout(500);
    expect(/50K Trail/.test(await p.getByRole('row', { name: /ORD-002/ }).first().innerText()), 'category should be 50K');
    await has(p, /Distance changed · waiting for MyTrails to pay/); await has(p, /runner gets back ฿1,200/);
    await openOrder(p, 'ORD-002'); expect(await p.getByRole('button', { name: 'Change distance', exact: true }).isDisabled(), 'no second change while finance has not paid'); await p.keyboard.press('Escape');
    await p.go(PAY); await has(p, /Distance change refund · order ORD-002 −฿1,200/); const after = +(await p.txt()).match(/Next payout ฿([\d,]+)/)[1].replace(',', ''); expect(before - after === 1200, before + ' → ' + after);
    await p.go(ORD); await p.getByRole('button', { name: 'Demo: finance pays the runner' }).click(); await p.waitForTimeout(300); expect(!/waiting for MyTrails to pay/.test(await p.txt()), 'still waiting');
    return `คืน 1,200 รอบโอน ${before} → ${after}`;
  });
  await t('O5-08', 'organizer', J, 'ค่าธรรมเนียมตามวันที่ติดต่อ: งาน 1 พ.ค. แจ้ง ต.ค. ฟรี แจ้ง ม.ค. คิด 250 และอีเมลแจ้งยอดรวม', async p => {
    await p.go('/organizer/events/1/orders'); await distance(p, 'ORD-004', /100K/);
    await has(p, /Administrative fee ฿250 until 13 Feb 2027/); await has(p, /Runner pays ฿1,450/); const mail = await p.getByTestId('distance-email').innerText(); expect(/Pay ฿1,450/.test(mail) && /฿1,200 price difference \+ ฿250 administrative fee/.test(mail), mail);
    await p.locator('#contacted-on').fill('2026-10-26'); await p.waitForTimeout(200); await has(p, /Runner pays ฿1,200/);
    await p.locator('#contacted-on').fill('2027-12-01'); await p.getByRole('button', { name: /Send payment email/ }).click().catch(() => {}); await p.waitForTimeout(200); expect(await dialog(p).count() === 1, 'future date accepted');
    return 'ย้าย 50K → 100K: 1,450 (รวมค่าธรรมเนียม 250) หรือ 1,200 ถ้าแจ้งในช่วงแรก';
  });
  await t('O5-09', 'organizer', J, 'ย้ายไปถูกกว่าแล้วย้ายกลับ: ยอดรอบโอนยังถูก และยกเลิกครั้งที่สองแล้วระยะไม่ย้อน', async p => {
    const next = async () => +(await p.txt()).match(/Next payout ฿([\d,]+)/)[1].replace(',', '');
    await p.go(PAY); const before = await next();
    await p.go(ORD); await distance(p, 'ORD-002', /50K/); await fillPayTo(p); await p.getByRole('dialog').getByRole('button', { name: 'Change distance', exact: true }).click(); await p.waitForTimeout(400); await p.getByRole('button', { name: 'Demo: finance pays the runner' }).click(); await p.waitForTimeout(300);
    await distance(p, 'ORD-002', /100K/); await p.getByRole('button', { name: /Send payment email/ }).click(); await p.waitForTimeout(400); await p.locator('li', { hasText: 'Distance · ORD-002' }).getByRole('button', { name: 'Cancel' }).click(); await p.waitForTimeout(300);
    await p.go(ORD); expect(/50K Trail/.test(await p.getByRole('row', { name: /ORD-002/ }).first().innerText()), 'must stay 50K after a reload'); await p.go(PAY); const down = await next();
    await p.go(ORD); await distance(p, 'ORD-002', /100K/); const pay = +(await p.txt()).match(/Runner pays ฿([\d,]+)/)[1].replace(',', ''); await p.getByRole('button', { name: /Send payment email/ }).click(); await p.waitForTimeout(400); await p.getByRole('button', { name: 'Record payment received' }).click(); await p.waitForTimeout(300);
    await p.go(PAY); const back = await next(); expect(before - down === 1200 && back - down === pay, [before, down, back, pay].join(' '));
    return [before, down, back].join(' → ');
  });
  await t('O5-05', 'organizer', J, 'ระหว่างรอจ่ายส่วนต่าง ขอเปลี่ยนซ้ำไม่ได้', async p => {
    await p.go(ORD); await distance(p, 'ORD-004', /100K/); await p.getByRole('button', { name: /Send payment email/ }).click(); await p.waitForTimeout(500);
    await openOrder(p, 'ORD-004'); expect(await p.getByRole('button', { name: 'Change distance', exact: true }).isDisabled(), 'should be disabled while awaiting');
    return 'ปุ่ม Change distance ถูกปิด';
  });
  await t('O5-06', 'organizer', J, 'หน้าแก้ข้อมูลนักวิ่งเปลี่ยนระยะไม่ได้ และมีลิงก์พาไปที่ออเดอร์', async p => {
    await p.go('/organizer/events/1/participants');
    await p.locator('tbody tr').first().locator('button').last().click(); await p.waitForTimeout(500);
    await has(p, /Changing distance affects payment/);
    expect(await dialog(p).getByRole('combobox').count() <= 3, 'distance select should be gone');
    await dialog(p).getByRole('button', { name: 'Change distance' }).click(); await p.waitForTimeout(700);
    const txt = await p.txt();
    expect(/Change distance · ORD-|No order found for this runner/.test(txt), 'neither dialog nor toast');
    return /Change distance · ORD-/.test(txt) ? 'เปิดหน้าต่างเปลี่ยนระยะของออเดอร์นักวิ่งคนนั้น' : 'นักวิ่งตัวอย่างคนนี้ไม่มีออเดอร์จับคู่ ระบบแจ้งให้ไปเปิดจากหน้า Orders';
  });

  J = 'O3 บัญชีรับเงินและแจ้งเตือน';
  await t('O3-01', 'organizer', J, 'แจ้งเตือนบอกรอบที่โอนแล้วและรอบถัดไป กดแล้วไปหน้า Payouts', async p => {
    await p.go('/organizer/dashboard');
    await p.getByRole('button', { name: 'Notifications' }).click(); await p.waitForTimeout(400);
    await has(p, /Next payout 25 Jan — ฿5,500/); await has(p, /Payout transferred — ฿4,800/);
    await p.getByRole('menuitem', { name: /Next payout 25 Jan/ }).first().click(); await p.waitForTimeout(700);
    expect(/\/organizer\/events\/\d+\/payouts/.test(p.url()), 'should land on payouts: ' + p.url());
    return 'กดแล้วไปหน้า Payouts ของงานนั้น';
  });
  await t('O3-02', 'organizer', J, 'อนุมัติคืนเงินแล้ว มีแจ้งเตือนเรื่องคืนเงิน', async p => {
    await p.go(ORD); await refund(p, 'ORD-001'); await okRefund(p); await p.waitForTimeout(500);
    await p.go('/organizer/dashboard'); await p.getByRole('button', { name: 'Notifications' }).click(); await p.waitForTimeout(400);
    await has(p, /Refund approved — MyTrails is paying the runner/);
    return 'มีแจ้งเตือน Refund approved';
  });
  await t('O3-03', 'organizer', J, 'หน้าบัญชีรับเงินบอกรอบโอน', async p => {
    await p.go('/organizer/dashboard');
    await p.locator('button:has(svg.lucide-chevron-down)').first().click(); await p.waitForTimeout(300);
    await p.getByRole('menuitem', { name: /Payment/ }).click(); await p.waitForTimeout(500);
    await has(p, /Paid on the 10th and 25th of every month/);
    return 'แสดง Paid on the 10th and 25th of every month';
  });
  await done('/tmp/claude-1001/-home-joey/ec260f53-dfd2-543d-bf9c-402098527aa1/scratchpad/cases/rest.json');
})();
