// Cross-role cases on the one event that shares a ledger: organizer event 1 ↔ admin ledger event org1-doi-inthanon.
// Each case runs in one browser context and switches role, so both sides read the same stored data.
const { t, expect, has, hasNot, confirm, shot, done } = require('./lib.js');
const O = '/organizer/events/1/orders', P = '/organizer/events/1/payouts', Q = '/organizer/admin?page=financials';
const A = v => `${Q}&view=${encodeURIComponent(v)}`, CY = A('/event/org1-doi-inthanon/2027-01-25'), RF = A('/refunds'), RP = A('/repayments');
const as = async (p, r) => { if (!p.url().startsWith('http')) await p.go('/'); await p.evaluate(r => localStorage.setItem('mt_role', r), r); };
const org = async (p, path) => { await as(p, 'organizer'); await p.go(path); };
const adm = async (p, path) => { await as(p, 'admin'); await p.go(path); };
const openOrder = async (p, id) => { await p.getByRole('row', { name: new RegExp(id) }).first().click(); await p.waitForTimeout(400); };
const approveRefund = async (p, id, full) => { await openOrder(p, id); await p.getByRole('button', { name: 'Refund', exact: true }).click(); await p.waitForTimeout(350); if (full) { await p.getByRole('dialog').getByText('100%', { exact: true }).click(); await p.waitForTimeout(150); } await p.getByRole('button', { name: /Approve and send link/ }).click(); await p.waitForTimeout(400); };
const runnerConfirms = async (p, id) => { await p.locator('li', { hasText: 'Refund · ' + id }).getByRole('button', { name: 'Demo: runner confirms' }).click(); await p.waitForTimeout(300); };
const approveBtn = p => p.getByRole('button', { name: /^Approve payout/ });
const approve = async p => { await approveBtn(p).click(); await p.waitForTimeout(300); await confirm(p); };
const transfer = async p => { await p.getByRole('button', { name: 'Record confirmed transfer' }).click(); await confirm(p); };
const row = async p => (await p.getByRole('row', { name: /Doi Inthanon Trail Challenge/ }).first().innerText()).replace(/\s+/g, ' ');
(async () => {
  let J = 'X1 คืนเงิน: ผู้จัดอนุมัติ → นักวิ่งยืนยัน → แอดมินจ่าย';
  await t('X1-01', 'ผู้จัด → แอดมิน', J, 'ผู้จัดส่งลิงก์คืนเงิน: แอดมินเห็นว่ารอนักวิ่ง และยังอนุมัติรอบโอนได้', async p => {
    await p.go(O); await approveRefund(p, 'ORD-001');
    await adm(p, RF); await has(p, /Waiting for the runner THB 1,750\.00 1 link sent/); await has(p, /No refund is waiting to be paid/);
    await p.go(CY); expect(await approveBtn(p).isEnabled(), 'approve should stay enabled');
    return 'หน้า Runner Refunds ขึ้น 1,750 รอนักวิ่ง ปุ่มอนุมัติรอบยังกดได้';
  });
  await t('X1-02', 'ผู้จัด → แอดมิน', J, 'นักวิ่งยืนยันแล้ว: เข้าคิวจ่ายของแอดมิน และรอบโอนของงานนี้ถูกกันไว้', async p => {
    await p.go(O); await approveRefund(p, 'ORD-001'); await runnerConfirms(p, 'ORD-001');
    await has(p, /Waiting for MyTrails finance/); expect(await p.getByRole('button', { name: 'Demo: finance pays the runner' }).count() === 0, 'organizer must not be able to pay the refund');
    await adm(p, RF); await has(p, /To pay now THB 1,750\.00 1 runner confirmed/); await has(p, /Somchai Jaidee ORD-001/);
    await shot(p, 'x-admin-refunds');
    await p.go(CY); expect(await approveBtn(p).isDisabled(), 'approve should be blocked'); await has(p, /1 runner refund is confirmed and not paid yet/);
    await p.go(Q); expect(await p.getByRole('button', { name: 'Approve 5', exact: true }).count() === 1, 'bulk approve should skip the blocked event');
    return 'คิวจ่าย 1,750 · อนุมัติรอบงานนี้ไม่ได้จนกว่าจะจ่าย · อนุมัติรวมข้ามงานนี้ (เหลือ 5)';
  });
  await t('X1-03', 'แอดมิน → ผู้จัด', J, 'แอดมินบันทึกว่าคืนเงินแล้ว: ออเดอร์ผู้จัดเป็น Refunded และยอดรอบถัดไปลดลง', async p => {
    await p.go(O); await approveRefund(p, 'ORD-001'); await runnerConfirms(p, 'ORD-001');
    await adm(p, RF); await p.getByRole('button', { name: 'Record refund paid' }).click(); await p.waitForTimeout(500);
    await has(p, /Refund to Somchai Jaidee recorded as paid/); await has(p, /Paid THB 1,750\.00 1 refund completed/);
    await p.go(CY); expect(await approveBtn(p).isEnabled(), 'approve should be enabled again'); await has(p, /Payout to organizer this round THB 5,500\.00/);
    await org(p, O); expect(/Refunded/.test(await p.getByRole('row', { name: /ORD-001/ }).first().innerText()), 'order should be Refunded');
    await openOrder(p, 'ORD-001'); await has(p, /อนุมัติคืนเงิน 70%/); await has(p, /นักวิ่งยืนยันขอคืนเงินผ่านลิงก์/); await has(p, /การเงิน MyTrails คืนเงินให้นักวิ่งแล้ว/); await p.keyboard.press('Escape');
    await p.go(P); await has(p, /Next payout ฿5,500 on 25 Jan 2027/); await has(p, /5 registrations · 1 refund So far ฿8,850/);
    await shot(p, 'x-org-after-refund');
    return 'รอบ 25 ม.ค. ยัง 5,500 ทั้งสองฝั่ง · รอบ 10 ก.พ. ของผู้จัดเหลือ 8,850';
  });
  await t('X1-04', 'ผู้จัด → แอดมิน', J, 'ผู้จัดยกเลิกก่อนนักวิ่งยืนยัน: รายการหายจากฝั่งแอดมิน', async p => {
    await p.go(O); await approveRefund(p, 'ORD-001');
    await p.locator('li', { hasText: 'Refund · ORD-001' }).getByRole('button', { name: 'Cancel' }).click(); await p.waitForTimeout(300);
    await adm(p, RF); await has(p, /Waiting for the runner THB 0\.00/); await hasNot(p, /Somchai Jaidee/);
    return 'หน้า Runner Refunds ว่าง';
  });

  J = 'X2 โอนเงิน: แอดมินอนุมัติและโอน → ผู้จัดเห็นผล';
  await t('X2-01', 'แอดมิน → ผู้จัด', J, 'เริ่มต้น: สองฝั่งเห็นรอบ 25 ม.ค. ยอดเดียวกัน', async p => {
    await p.go(P); await has(p, /Next payout ฿5,500 on 25 Jan 2027/); await has(p, /Transferred so far ฿4,800/); await has(p, /Pays on 25 Jan Being transferred/);
    await adm(p, Q); const r = await row(p); expect(/THB 5,500\.00 Awaiting review/.test(r), 'admin row: ' + r.slice(0, 200));
    return 'ผู้จัด 5,500 กำลังโอน · แอดมิน 5,500 รอตรวจ';
  });
  await t('X2-02', 'แอดมิน → ผู้จัด', J, 'แอดมินอนุมัติแต่ยังไม่โอน: ผู้จัดยังเห็นว่ากำลังโอน ไม่ใช่โอนแล้ว', async p => {
    await adm(p, CY); await approve(p); await has(p, /Ready to transfer/);
    await org(p, P); await has(p, /Pays on 25 Jan Being transferred/); await has(p, /Transferred so far ฿4,800/);
    return 'ยอดโอนสะสมของผู้จัดยังเป็น 4,800';
  });
  await t('X2-03', 'แอดมิน → ผู้จัด', J, 'แอดมินบันทึกโอนสำเร็จ: ผู้จัดเห็นโอนแล้ว เลขอ้างอิงธนาคาร และแจ้งเตือน', async p => {
    await adm(p, CY); await approve(p); await transfer(p); await has(p, /Paid THB 5,500\.00 Ref KB-0125/);
    await org(p, P); await has(p, /Transferred so far ฿10,300 2 payouts completed/); await has(p, /Next payout ฿10,600 on 10 Feb 2027/); await has(p, /Paid on 25 Jan Transferred/);
    await p.getByRole('button', { name: /Paid on 25 Jan/ }).click(); await p.waitForTimeout(300); await has(p, /Bank reference KB-0125/);
    await shot(p, 'x-org-transferred');
    await p.go('/organizer/dashboard'); await p.getByRole('button', { name: 'Notifications' }).click(); await p.waitForTimeout(400);
    await has(p, /Payout transferred — ฿5,500/);
    return 'โอนสะสม 10,300 · เลขอ้างอิงตรงกับที่แอดมินบันทึก · มีแจ้งเตือน';
  });
  await t('X2-04', 'แอดมิน → ผู้จัด', J, 'ธนาคารตีกลับ: ผู้จัดเห็นว่าโอนไม่สำเร็จ แล้วแอดมินโอนซ้ำจนสำเร็จ', async p => {
    await adm(p, CY); await approve(p); await p.getByRole('button', { name: 'Bank rejected the transfer' }).click(); await p.waitForTimeout(300); await confirm(p);
    await org(p, P); await has(p, /Pays on 25 Jan Transfer failed/); await has(p, /The bank returned this transfer/); await has(p, /Transferred so far ฿4,800/);
    await shot(p, 'x-org-failed');
    await p.go('/organizer/dashboard'); await p.getByRole('button', { name: 'Notifications' }).click(); await p.waitForTimeout(400); await has(p, /transfer.*(failed|returned)/i); await p.keyboard.press('Escape');
    await adm(p, CY); await p.getByRole('button', { name: 'Retry transfer' }).click(); await confirm(p); await transfer(p);
    await org(p, P); await has(p, /Transferred so far ฿10,300/); await hasNot(p, /Transfer failed/);
    return 'ผู้จัดเห็น Transfer failed พร้อมแจ้งเตือน หลังโอนซ้ำเป็นโอนแล้ว 10,300';
  });
  await t('X2-05', 'แอดมิน → ผู้จัด', J, 'โอนเสร็จแล้วแอดมินเปิดรอบ 10 ก.พ.: ผู้จัดเห็นรอบใหม่ยอดเดียวกัน', async p => {
    await adm(p, CY); await approve(p); await transfer(p);
    await p.getByRole('button', { name: /Demo: open the 10 Feb 2027 round/ }).click(); await confirm(p);
    await has(p, /5 new paid registrations since 15 Jan 2027 THB 10,600\.00/); await has(p, /Payout to organizer this round THB 10,600\.00/);
    await p.go(Q); await p.getByRole('button', { name: /10 Feb 2027/ }).click(); await p.waitForTimeout(400); const r = await row(p); expect(/Pay 10 Feb 2027/.test(r) && /10,600\.00/.test(r), 'admin row: ' + r.slice(0, 220));
    await org(p, P); await has(p, /Next payout ฿10,600 on 10 Feb 2027/); await has(p, /Transferred so far ฿10,300/);
    return 'รอบ 10 ก.พ. 10,600 ทั้งสองฝั่ง';
  });

  J = 'X3 บัญชีรับเงิน: ผู้จัดเปลี่ยน → แอดมินต้องยืนยันก่อนโอน';
  await t('X3-01', 'ผู้จัด → แอดมิน → ผู้จัด', J, 'ผู้จัดเปลี่ยนบัญชี: แอดมินอนุมัติไม่ได้จนกว่าจะยืนยันบัญชี แล้วโอนเข้าบัญชีใหม่', async p => {
    await p.go('/organizer/dashboard'); await p.getByRole('button', { name: /Trail Events|account|profile/i }).last().click().catch(() => {}); await p.waitForTimeout(300);
    if (!await p.getByRole('menuitem', { name: 'Payment' }).count()) { for (const b of await p.locator('header button, nav button').all()) { await b.click().catch(() => {}); await p.waitForTimeout(200); if (await p.getByRole('menuitem', { name: 'Payment' }).count()) break; await p.keyboard.press('Escape'); } }
    await p.getByRole('menuitem', { name: 'Payment' }).click(); await p.waitForTimeout(400);
    await p.locator('#account-number').fill('111-2-33355-12'); await p.getByRole('button', { name: 'Save Changes' }).click(); await p.waitForTimeout(500);
    await p.go(P); await has(p, /New account — payouts pause until MyTrails verifies it/); await has(p, /Receiving account KBank ···55-12/);
    await shot(p, 'x-org-account-pending');
    await adm(p, CY); expect(await approveBtn(p).isDisabled(), 'approve should be disabled'); await has(p, /verif/i);
    await p.getByRole('button', { name: 'Mark account verified' }).click(); await confirm(p);
    await approve(p); await has(p, /Ready to transfer/); await has(p, /to KBank ···55-12/); await transfer(p);
    await org(p, P); await hasNot(p, /payouts pause until MyTrails verifies/); await has(p, /Transferred so far ฿10,300/);
    return 'บัญชีใหม่ต้องผ่านการยืนยันของแอดมินก่อน จากนั้นโอน 5,500 ได้';
  });

  J = 'X4 เปลี่ยนระยะ: ส่วนต่างที่นักวิ่งจ่ายเข้าบัญชีกลาง';
  await t('X4-01', 'ผู้จัด → แอดมิน', J, 'นักวิ่งจ่ายส่วนต่าง 1,200: ยอดเข้ารอบถัดไปของทั้งสองฝั่ง', async p => {
    await p.go(O); await openOrder(p, 'ORD-004'); await p.getByRole('button', { name: 'Change distance', exact: true }).click(); await p.waitForTimeout(400);
    await p.locator('#new-distance').click(); await p.getByRole('option', { name: /100K/ }).first().click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /Create payment link/ }).click(); await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Demo: runner pays' }).click(); await p.waitForTimeout(400);
    await p.go(P); await has(p, /6 registrations So far ฿11,800/);
    await adm(p, CY); await has(p, /Payout to organizer this round THB 5,500\.00/); await has(p, /6 transactions after cutoff roll into the next cycle/);
    await approve(p); await transfer(p); await p.getByRole('button', { name: /Demo: open the 10 Feb 2027 round/ }).click(); await confirm(p);
    await has(p, /Payout to organizer this round THB 11,800\.00/);
    return 'รอบ 25 ม.ค. ไม่เปลี่ยน · รอบ 10 ก.พ. เป็น 11,800 ทั้งสองฝั่ง';
  });

  J = 'X5 คืนเงินเกินยอดที่ถืออยู่: ผู้จัดต้องส่งเงินคืน';
  const all = ['ORD-003', 'ORD-004', 'ORD-011', 'ORD-012', 'ORD-013', 'ORD-001', 'ORD-002', 'ORD-015', 'ORD-016'];
  const refundAll = async p => { await p.go(O); for (const id of all) { await approveRefund(p, id, true); await runnerConfirms(p, id); } await adm(p, RF); for (let i = 0; i < all.length; i++) { await p.getByRole('button', { name: 'Record refund paid' }).first().click(); await p.waitForTimeout(300); } };
  await t('X5-01', 'ผู้จัด → แอดมิน', J, 'คืนเต็มทั้ง 9 ออเดอร์ (20,900): ทั้งสองฝั่งเห็นยอดค้าง 4,800 เท่ากัน', async p => {
    await refundAll(p); await has(p, /Paid THB 20,900\.00 9 refunds completed/);
    await p.go(Q); const r = await row(p); expect(/−THB 4,800\.00 Organizer owes balance/.test(r), 'admin row: ' + r.slice(0, 220));
    await p.go(CY); await has(p, /Organizer owes MyTrails THB 4,800\.00/); expect(await approveBtn(p).count() === 0, 'no approve while owed');
    await p.go(RP); await has(p, /Doi Inthanon Trail Challenge Trail Events Co\. · KBank ···789-0 THB 4,800\.00 10 Jan 2027 · KB-0110-7890 THB 20,900\.00 THB 4,800\.00/);
    await shot(p, 'x-admin-repayment');
    await org(p, P); await has(p, /You need to send ฿4,800 back to MyTrails/); await has(p, /Pays on 25 Jan Repayment needed/); await has(p, /Next payout ฿0/);
    await shot(p, 'x-org-owed');
    return 'ยอดถืออยู่ 16,100 คืน 20,900 เกิน 4,800 = เงินรอบ 10 ม.ค. ที่โอนไปแล้ว';
  });
  await t('X5-02', 'แอดมิน → ผู้จัด', J, 'แอดมินบันทึกว่าผู้จัดส่งคืน 4,800: แถบแจ้งให้ส่งคืนหายไป', async p => {
    await refundAll(p); await p.go(RP);
    const r = p.getByRole('row', { name: /Doi Inthanon Trail Challenge/ }).first();
    await r.getByRole('spinbutton').fill('4800').catch(async () => { await r.locator('input').fill('4800'); });
    await r.getByRole('button', { name: 'Record repayment' }).click(); await confirm(p);
    await hasNot(p, /Doi Inthanon Trail Challenge Trail Events Co\. · KBank ···789-0 THB 4,800\.00 10 Jan 2027 · KB-0110-7890 THB 20,900\.00 THB 4,800\.00/);
    await org(p, P); await hasNot(p, /You need to send/); await has(p, /Transferred so far ฿4,800/);
    return 'ผู้จัดไม่มียอดค้างแล้ว';
  });

  J = 'X6 ข้อมูลสองฝั่งไม่หลุดจากกัน';
  await t('X6-01', 'แอดมิน → ผู้จัด', J, 'แอดมินกด Reset data: เคสคืนเงินของผู้จัดยังอยู่ และยอดยังตรงกัน', async p => {
    await p.go(O); await approveRefund(p, 'ORD-001'); await runnerConfirms(p, 'ORD-001');
    await adm(p, RF); await p.getByRole('button', { name: 'Reset data' }).click(); await p.waitForTimeout(500); await p.go(RF);
    await has(p, /To pay now THB 1,750\.00/);
    await org(p, O); expect(/Pending refund/.test(await p.getByRole('row', { name: /ORD-001/ }).first().innerText()), 'case kept');
    return 'รีเซ็ตเฉพาะบัญชีแอดมิน เคสของผู้จัดไม่หาย';
  });
  await t('X6-02', 'ผู้จัด', J, 'งานที่ไม่ได้เชื่อม (งาน 6) ไม่กระทบจากสิ่งที่แอดมินทำ', async p => {
    await adm(p, CY); await approve(p); await p.getByRole('button', { name: 'Bank rejected the transfer' }).click(); await p.waitForTimeout(300); await confirm(p);
    await org(p, '/organizer/events/6/payouts'); await has(p, /Next payout ฿10,600 on 10 Feb 2027/); await has(p, /Transferred so far ฿10,300/); await hasNot(p, /linked to the admin payout queue/);
    return 'งาน 6 ยังเดินตามปฏิทินตัวอย่าง';
  });
  await done(__dirname + '/cases/cross.json');
})();
