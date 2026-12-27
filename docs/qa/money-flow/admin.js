const { t, expect, has, hasNot, confirm, shot, done } = require('./lib.js');
const Q = '/organizer/admin?page=financials';
const ev = (id, cyc) => `${Q}&view=${encodeURIComponent(`/event/${id}${cyc ? '/' + cyc : ''}`)}`;
const J = 'A3 โอนเงินให้ผู้จัด';
(async () => {
  await t('A3-01', 'admin', J, 'เปิดคิวโอน เห็นรอบปัจจุบันและยอดรวม', async p => {
    await p.go(Q);
    await has(p, /Payout Queue/); await has(p, /Mon 25 Jan 2027 · next/); await has(p, /Final · to review/);
    await has(p, /To pay in this run THB 4,183,430\.00/); await has(p, /Service fees from runners THB 282,750\.00/);
    await shot(p, 'flow-1-queue');
    return 'รอบ 25 ม.ค. 2027 ยอดต้องโอน 4,183,430 บาท';
  });
  await t('A3-02', 'admin', J, 'เปิดงานหนึ่งงาน ตรวจวิธีคิดยอด', async p => {
    await p.go(ev('doi-inthanon', '2027-01-25'));
    await has(p, /Ticket sales this round 620 new paid registrations since registration opened THB 930,000\.00/); await has(p, /Payout to organizer this round THB 930,000\.00/);
    await has(p, /Service fees are not part of this payout/); await has(p, /paid MyTrails THB 60,400\.00/);
    await hasNot(p, /Gateway fee|MyTrails fee this cycle/);
    await shot(p, 'flow-2-detail', { fullPage: true });
    return 'ค่าสมัคร 930,000 โอนเต็ม ไม่หักค่าบริการ นักวิ่งจ่ายค่าบริการ 60,400';
  });
  await t('A3-03', 'admin', J, 'อนุมัติยอด ล็อกยอดรอโอน', async p => {
    await p.go(ev('doi-inthanon', '2027-01-25'));
    await p.getByRole('button', { name: /^Approve payout/ }).click(); await p.waitForTimeout(400);
    await shot(p, 'flow-3-approve');
    await confirm(p);
    await has(p, /Ready to transfer/); await has(p, /Transfer THB 930,000\.00 to KBank ···4821/);
    await shot(p, 'flow-4-ready');
    return 'สถานะเป็น Ready to transfer';
  });
  await t('A3-04', 'admin', J, 'บันทึกการโอนพร้อมเลขอ้างอิงและสลิป แล้วดูใบแจ้งยอด', async p => {
    await p.go(ev('doi-inthanon', '2027-01-25'));
    await p.getByRole('button', { name: /^Approve payout/ }).click(); await confirm(p);
    await p.getByRole('button', { name: 'Record confirmed transfer' }).click(); await confirm(p);
    await has(p, /Paid THB 930,000\.00/); await has(p, /Ref KB-0125-4821/);
    await shot(p, 'flow-5-paid');
    await p.getByRole('button', { name: /View organizer statement/ }).click(); await p.waitForTimeout(700);
    await has(p, /Ticket sales this period THB 930,000\.00/); await has(p, /Service fees paid by runners THB 60,400\.00 · not deducted/);
    await has(p, /Transferred this cycle THB 930,000\.00/); await has(p, /Bank reference KB-0125-4821/);
    await hasNot(p, /Payment gateway fee|Platform fee deducted/);
    await shot(p, 'flow-6-statement', { fullPage: true });
    return 'สถานะ Paid และใบแจ้งยอดตรงกับยอดโอน';
  });
  await t('A3-05', 'admin', J, 'ไม่กรอกเลขอ้างอิง บันทึกโอนไม่ได้', async p => {
    await p.go(ev('chiang-dao', '2027-01-25'));
    await p.locator('#ref').fill('');
    expect(await p.getByRole('button', { name: 'Record confirmed transfer' }).isDisabled(), 'button should be disabled');
    return 'ปุ่มบันทึกโอนถูกปิด';
  });
  await t('A3-06', 'admin', J, 'อนุมัติทีเดียวหลายงาน เฉพาะงานที่ไม่มีปัญหา', async p => {
    await p.go(Q);
    await p.getByRole('button', { name: 'Approve 6', exact: true }).click(); await p.waitForTimeout(300);
    await has(p, /Approve 6 payouts/); await confirm(p);
    await has(p, /6 payouts approved and locked for transfer/);
    const row = n => p.getByRole('row', { name: new RegExp(n) });
    expect(/Ready to transfer/.test(await row('Pong Yaeng Trail 2027').innerText()), 'pong yaeng not ready');
    expect(/Awaiting review/.test(await row('Doi Suthep Vertical').innerText()), 'doi suthep should stay in review');
    expect(/Re-approval needed/.test(await row('Suan Phueng Forest Run').innerText()), 'suan phueng should stay');
    expect(/Organizer owes balance/.test(await row('Kanchanaburi').innerText()), 'kanchanaburi should stay');
    return 'อนุมัติ 6 งาน งานที่บัญชีเปลี่ยน ยอดไม่ตรง และผู้จัดติดลบ ไม่ถูกรวม';
  });
  await t('A3-07', 'admin', J, 'ดาวน์โหลดไฟล์ธนาคาร แล้วบันทึกโอนทีเดียวหลายงาน', async p => {
    await p.go(Q);
    await p.getByRole('button', { name: 'Approve 6', exact: true }).click(); await confirm(p);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.getByRole('button', { name: 'Bank file' }).click()]);
    const file = dl.suggestedFilename(); expect(/mytrails-bulk-payout-2027-01-25\.csv/.test(file), 'file name ' + file);
    const csv = require('fs').readFileSync(await dl.path(), 'utf8'); const lines = csv.trim().split('\n').length;
    expect(lines === 8, 'bank file rows ' + lines);
    await p.getByRole('button', { name: 'Record transfers' }).click(); await p.waitForTimeout(300); await has(p, /Record 7 transfers/); await confirm(p);
    await has(p, /7 transfers recorded from the bank upload/);
    await p.getByRole('button', { name: 'Completed', exact: true }).click(); await p.waitForTimeout(300);
    expect((await p.getByRole('row', { name: /Paid/ }).count()) >= 7, 'paid rows');
    return 'ไฟล์ธนาคารมี 7 รายการ บันทึกโอน 7 งานเป็น Paid';
  });
  await t('A3-08', 'admin', J, 'งานที่เคยโอนรอบก่อน: รอบนี้คิดเฉพาะเงินใหม่ และค่าบริการเป็นขั้น 20 บาท', async p => {
    await p.go(ev('pong-yaeng', '2027-01-25'));
    await has(p, /Ticket sales this round 300 new paid registrations since 31 Dec 2026 THB 360,000\.00/);
    await has(p, /paid MyTrails THB 24,000\.00 at checkout \(THB 6,000\.00 system fee/);
    return 'นักวิ่งคนที่ 301–600 จ่ายค่าระบบคนละ 20 บาท รวม 6,000';
  });
  await t('A3-09', 'admin', J, 'งานเล็ก 10 คน ได้เงินตามที่เก็บ ไม่มีขั้นต่ำมาหัก', async p => {
    await p.go(ev('phu-kradueng', '2027-01-25'));
    await has(p, /Payout to organizer this round THB 4,500\.00/); await has(p, /THB 250\.00 system fee/);
    return 'โอน 4,500 บาทเต็ม ค่าระบบ 10 × 25 = 250 นักวิ่งจ่าย';
  });
  await t('A3-10', 'admin', J, 'ธนาคารตีกลับจากรอบก่อน: ยกมาแสดงในรอบนี้ แล้วโอนซ้ำได้', async p => {
    await p.go(Q);
    expect(/Pay 10 Jan 2027.*Transfer failed/s.test(await p.getByRole('row', { name: /Mae Hong Son Ridge Run/ }).innerText()), 'carried over row');
    await p.go(ev('mae-hong-son', '2027-01-10'));
    await has(p, /account name does not match/);
    await p.getByRole('button', { name: 'Retry transfer' }).click(); await confirm(p);
    await has(p, /Ready to transfer/);
    await p.getByRole('button', { name: 'Record confirmed transfer' }).click(); await confirm(p);
    await has(p, /Paid THB 832,000\.00/);
    return 'โอนซ้ำยอดเดิม 832,000 สำเร็จ';
  });
  await t('A3-11', 'admin', J, 'ผู้จัดเปลี่ยนบัญชีหลังอนุมัติ: ต้องยืนยันบัญชีก่อน แล้วอนุมัติใหม่', async p => {
    await p.go(ev('suan-phueng', '2027-01-25'));
    await has(p, /Receiving account must be verified first/);
    expect(await p.getByRole('button', { name: /^Approve payout/ }).isDisabled(), 'approve should be disabled');
    await p.getByRole('button', { name: 'Mark account verified' }).click(); await confirm(p);
    await p.getByRole('button', { name: /^Approve payout/ }).click(); await confirm(p);
    await has(p, /Ready to transfer/); await has(p, /to KBank ···5512/);
    return 'อนุมัติไม่ได้จนกว่าจะยืนยันบัญชีใหม่ จากนั้นโอนเข้าบัญชีใหม่';
  });
  await t('A3-12', 'admin', J, 'มียอดเข้าบัญชีที่จับคู่ไม่ได้: ต้องเคลียร์ใน Exceptions ก่อน', async p => {
    await p.go(ev('doi-suthep', '2027-01-25'));
    expect(await p.getByRole('button', { name: /^Approve payout/ }).isDisabled(), 'approve should be disabled');
    await p.getByRole('button', { name: 'Open exceptions' }).click(); await p.waitForTimeout(500);
    await has(p, /Unmatched bank credit/);
    await p.getByRole('button', { name: /Match to registration/ }).click(); await confirm(p);
    await p.go(ev('doi-suthep', '2027-01-25'));
    expect(await p.getByRole('button', { name: /^Approve payout/ }).isEnabled(), 'approve should be enabled');
    return 'จับคู่ยอดแล้วจึงอนุมัติได้';
  });
  await t('A3-13', 'admin', J, 'คืนเงินหลังโอนรอบก่อน แต่ยอดขายใหม่พอ: หักจากรอบนี้', async p => {
    await p.go(ev('khao-kho', '2027-01-25'));
    await has(p, /40 new paid registrations since 31 Dec 2026 THB 68,000\.00/); await has(p, /Refunds to runners −THB 3,570\.00/);
    await has(p, /Payout to organizer this round THB 64,430\.00/);
    return '68,000 − 3,570 = 64,430 บาท';
  });
  await t('A3-14', 'admin', J, 'มีคืนเงินเข้ามาหลังอนุมัติแต่ก่อนโอน: ยอดที่ล็อกถูกยกเลิก ต้องอนุมัติใหม่', async p => {
    await p.go(ev('chiang-dao', '2027-01-25'));
    await has(p, /Ready to transfer/);
    await p.getByText('Demo controls · simulate outside events').click();
    await p.getByRole('button', { name: /Refund ฿30,000/ }).click(); await confirm(p);
    await has(p, /Re-approval needed/); await has(p, /Settled financial data changed/);
    await p.getByRole('button', { name: /^Approve payout THB 690,000\.00/ }).click(); await confirm(p);
    await has(p, /Transfer THB 690,000\.00/);
    return 'ยอดเดิม 720,000 ถูกยกเลิก อนุมัติใหม่เป็น 690,000';
  });
  await t('A3-15', 'admin', J, 'โอนรอบนี้เสร็จ แล้วเปิดรอบถัดไป 10 ก.พ.', async p => {
    await p.go(ev('chiang-dao', '2027-01-25'));
    await p.getByRole('button', { name: 'Record confirmed transfer' }).click(); await confirm(p);
    await has(p, /Next payout 10 Feb 2027 · covers money settled until 31 Jan 2027/);
    await p.getByRole('button', { name: /Demo: open the 10 Feb 2027 round/ }).click(); await confirm(p);
    await has(p, /Collecting/); await has(p, /Cycle is still collecting money/);
    expect(await p.getByRole('button', { name: 'Run cutoff' }).count() === 1, 'cutoff button');
    await p.getByRole('button', { name: 'Run cutoff' }).click(); await confirm(p);
    await has(p, /The cycle cutoff has not arrived/);
    return 'รอบ 10 ก.พ. เปิดเป็น Collecting และตัดยอดก่อนถึงวันไม่ได้';
  });
  await t('A3-16', 'admin', J, 'รอบที่ยังเก็บยอดอยู่: ข้ามไปวันโอน ตัดยอด แล้วตรวจได้', async p => {
    await p.go(ev('hua-hin', '2027-02-10'));
    await has(p, /Collecting/);
    await p.getByText('Demo controls · simulate outside events').click();
    await p.getByRole('button', { name: 'Jump to payout date' }).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Run cutoff' }).click(); await confirm(p);
    await has(p, /Awaiting review/); await has(p, /Payout to organizer this round THB 630,000\.00/);
    return 'หลังตัดยอด ยอด 630,000 พร้อมให้ตรวจ';
  });
  await t('A3-17', 'admin', J, 'งานใหม่ที่ยังไม่เคยเปิดรอบ: เปิดรอบแรก', async p => {
    await p.go(ev('nan-highland'));
    await has(p, /Open the first payout round/); await has(p, /Mon 25 Jan 2027|Wed 10 Feb 2027/);
    await p.getByRole('button', { name: 'Open first round' }).click(); await confirm(p);
    await has(p, /Round opened|Open payout round — saved|Collecting|Awaiting review/);
    const t1 = await p.txt(); return /10 Feb 2027/.test(t1) ? 'รอบแรกจ่าย 10 ก.พ. 2027' : 'รอบแรกจ่าย 25 ม.ค. 2027';
  });
  await t('A3-18', 'admin', J, 'ย้อนดูรอบที่โอนไปแล้ว: ไม่มีปุ่มอนุมัติหรือโอนซ้ำ', async p => {
    await p.go(Q);
    await p.getByRole('button', { name: /10 Jan 2027/ }).click(); await p.waitForTimeout(300);
    expect(await p.getByRole('button', { name: /^Approve [1-9]/ }).count() === 0, 'no bulk approve');
    expect(await p.getByRole('button', { name: 'Bank file' }).count() === 0, 'no bank file');
    await has(p, /Already paid in this run THB 1,830,800\.00/); await has(p, /To pay in this run THB 832,000\.00/);
    return 'รอบ 10 ม.ค. โอนแล้ว 1,830,800 เหลือค้าง 832,000 จากงานที่ธนาคารตีกลับ';
  });

  const R = `${Q}&view=${encodeURIComponent('/repayments')}`, JR = 'A4 ยอดที่ผู้จัดต้องส่งคืน';
  await t('A4-01', 'admin', JR, 'เห็นงานที่ผู้จัดติดลบและงานที่หักจากรอบถัดไป', async p => {
    await p.go(R);
    await has(p, /Organizers owe MyTrails THB 60,000\.00/); await has(p, /Netted from the next round THB 3,570\.00/);
    await has(p, /Kanchanaburi River Trail \(Cancelled\)/); await has(p, /Khao Kho Mountain Trail/);
    return 'ค้าง 60,000 หนึ่งงาน และหักรอบถัดไป 3,570 หนึ่งงาน';
  });
  await t('A4-02', 'admin', JR, 'บันทึกเงินที่ส่งคืนมาบางส่วน', async p => {
    await p.go(R);
    await p.locator('#repay-kanchanaburi').fill('20000');
    await p.getByRole('button', { name: 'Record repayment' }).click(); await confirm(p);
    await has(p, /Organizers owe MyTrails THB 40,000\.00/);
    return 'เหลือค้าง 40,000';
  });
  await t('A4-03', 'admin', JR, 'ใส่ยอดเกินที่ค้าง บันทึกไม่ได้', async p => {
    await p.go(R);
    await p.locator('#repay-kanchanaburi').fill('70000');
    expect(await p.getByRole('button', { name: 'Record repayment' }).isDisabled(), 'should be disabled');
    return 'ปุ่มถูกปิด';
  });
  await t('A4-04', 'admin', JR, 'ส่งคืนครบ: หายจากรายการ และรอบปิดโดยไม่มีการโอน', async p => {
    await p.go(R);
    await p.getByRole('button', { name: 'Record repayment' }).click(); await confirm(p);
    await has(p, /No organizer owes money/);
    await has(p, /Netted from the next round THB 3,570\.00 1 event/);
    await p.go(ev('kanchanaburi', '2027-01-25'));
    await has(p, /Completed · no transfer/);
    await shot(p, 'flow-7-repaid');
    return 'ยอดค้างเป็น 0 รอบปิดแบบไม่มีการโอน';
  });
  await t('A4-05', 'admin', JR, 'งานที่ผู้จัดติดลบ อนุมัติโอนไม่ได้', async p => {
    await p.go(ev('kanchanaburi', '2027-01-25'));
    await has(p, /Organizer owes balance/);
    expect(await p.getByRole('button', { name: /^Approve payout/ }).count() === 0, 'no approve');
    await p.getByRole('button', { name: 'Open organizer repayments' }).click(); await p.waitForTimeout(400);
    await has(p, /Repayment required/);
    return 'มีแต่ปุ่มไปหน้ายอดที่ต้องส่งคืน';
  });
  await done('/tmp/claude-1001/-home-joey/ec260f53-dfd2-543d-bf9c-402098527aa1/scratchpad/cases/admin.json');
})();
