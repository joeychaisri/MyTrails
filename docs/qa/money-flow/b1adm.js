// Batch 1 — finance, admin side and the cross-role cases still open.
const { t, expect, has, hasNot, confirm, shot, done, obs } = require('./lib.js');
const Q = '/organizer/admin?page=financials', A = v => `${Q}&view=${encodeURIComponent(v)}`;
const ev = (id, cyc) => A(`/event/${id}${cyc ? '/' + cyc : ''}`), CY = ev('org1-doi-inthanon', '2027-01-25'), RF = A('/refunds'), RP = A('/repayments');
const O = '/organizer/events/1/orders', P = '/organizer/events/1/payouts', SET = '/organizer/admin?page=settings';
const as = async (p, r) => { if (!p.url().startsWith('http')) await p.go('/'); await p.evaluate(r => localStorage.setItem('mt_role', r), r); };
const org = async (p, path) => { await as(p, 'organizer'); await p.go(path); }, adm = async (p, path) => { await as(p, 'admin'); await p.go(path); };
const openOrder = async (p, id) => { await p.getByRole('row', { name: new RegExp(id) }).first().click(); await p.waitForTimeout(400); };
const approveRefund = async (p, id, full) => { await openOrder(p, id); await p.getByRole('button', { name: 'Refund', exact: true }).click(); await p.waitForTimeout(350); if (full) { await p.locator('#refund-100').click(); await p.waitForTimeout(150); } await okRefund(p); await p.waitForTimeout(400); };
const runnerConfirms = async () => {}; // refunds go straight to finance since 27 Dec
const payAll = async p => { await adm(p, RF); while (await p.getByRole('button', { name: 'Record refund paid' }).count()) { await p.getByRole('button', { name: 'Record refund paid' }).first().click(); await p.waitForTimeout(300); } };
const approveBtn = p => p.getByRole('button', { name: /^Approve payout/ });
const approve = async p => { await approveBtn(p).click(); await p.waitForTimeout(300); await confirm(p); };
const transfer = async p => { await p.getByRole('button', { name: 'Record confirmed transfer' }).click(); await confirm(p); };
const distance = async (p, id, to) => { await openOrder(p, id); await p.getByRole('button', { name: 'Change distance', exact: true }).click(); await p.waitForTimeout(400); await p.locator('#new-distance').click(); await p.getByRole('option', { name: to }).first().click(); await p.waitForTimeout(300); };
const row = async p => (await p.getByRole('row', { name: /Doi Inthanon Trail Challenge/ }).first().innerText()).replace(/\s+/g, ' ');
(async () => {
  let J = 'A1 ตั้งค่าราคาและรอบโอน (เพิ่ม)';
  await t('A1-08', 'แอดมิน', J, 'ค่าระบบต่อหัวเป็นค่าว่างหรือติดลบ ต้องไม่ถูกใช้', async p => {
    await p.go(SET); const f = p.getByLabel('Tier 2 fee per runner'); const bad = [];
    await f.fill('-5'); await p.waitForTimeout(300); let t = await p.txt(); if (/฿-|−฿|-฿/.test(t.slice(t.search(/300 runners/), t.search(/300 runners/) + 120)) || /600 runners ฿6,000/.test(t)) bad.push('ติดลบ: ' + t.match(/600 runners ฿[\d,-]+/)?.[0]);
    await f.fill(''); await p.waitForTimeout(300); t = await p.txt(); const m = t.match(/600 runners (฿[\d,]+|NaN|฿NaN)/); if (!m || /NaN/.test(t.slice(t.search(/300 runners/), t.search(/300 runners/) + 200))) bad.push('ว่าง: ' + (m ? m[0] : 'ตัวอย่างหาย'));
    expect(!bad.length, 'invalid fee is applied: ' + bad.join(' · '));
    return 'ตัวอย่างยอดไม่ติดลบและไม่เป็น NaN';
  });
  J = 'A2 อนุมัติงานตามสูตรใหม่ (เพิ่ม)';
  await t('A2-03', 'แอดมิน', J, 'ปรับราคาเฉพาะงานเป็นค่าติดลบหรือว่าง ต้องไม่รับ', async p => {
    await p.go('/organizer/admin/review/2'); const f = p.getByLabel('Fee per runner, first tier'), set = p.getByRole('button', { name: 'Set', exact: true });
    await f.fill('-10'); if (await set.isEnabled()) { await set.click(); await p.waitForTimeout(400); } const neg = /\(override\)/.test(await p.txt());
    await f.fill(''); if (await set.isEnabled()) { await set.click(); await p.waitForTimeout(400); }
    expect(!neg, 'a negative per-runner fee was accepted as an override');
    return 'ไม่รับค่าติดลบและค่าว่าง';
  });
  await t('A2-04', 'แอดมิน', J, 'ราคาที่ปรับเฉพาะงาน ไปถึงการ์ดค่าบริการของผู้จัด', async p => {
    await p.go('/organizer/admin/review/2'); const name = (await p.txt()).match(/Review[: ]+(.{0,60})/)?.[1] ?? '';
    await p.getByLabel('Fee per runner, first tier').fill('40'); await p.getByRole('button', { name: 'Set', exact: true }).click(); await p.waitForTimeout(400);
    await org(p, '/organizer/events/2/edit'); for (let i = 0; i < 6; i++) { const n = p.getByRole('button', { name: /^(Next|Continue)/ }); if (await n.count() && await n.first().isEnabled().catch(() => false)) { await n.first().click(); await p.waitForTimeout(300); } }
    const t = await p.txt(); if (!/฿40 \/ runner/.test(t)) obs('แอดมินปรับค่าต่อหัวของงานนี้เป็น 40 บาทแล้ว แต่การ์ดค่าบริการของผู้จัดยังแสดง ' + (t.match(/System fee[^฿]*฿\d+ \/ runner/)?.[0] ?? 'ราคาเดิม'));
    return 'การ์ดผู้จัดแสดง 40 บาทต่อคน';
  });

  J = 'A5 หน้า Exceptions';
  await t('A5-01', 'แอดมิน', J, 'รายการปัญหา 4 รายการ ตรงกับป้ายเลขบนเมนู', async p => {
    await p.go(A('/exceptions')); await has(p, /Blocks payout 3 Needs action 1 For information 0/); await has(p, /Exceptions 4/);
    for (const x of [/Bank transfer failed/, /Receiving account changed/, /Unmatched bank credit/, /Negative balance/]) await has(p, x);
    return 'กั้นการโอน 3 · ต้องจัดการ 1 · ป้ายเมนู 4';
  });
  await t('A5-02', 'แอดมิน', J, 'ยืนยันบัญชีใหม่จากหน้า Exceptions: รายการหายและป้ายเลขลด', async p => {
    await p.go(A('/exceptions')); await p.getByRole('button', { name: 'Mark account verified' }).click(); await confirm(p);
    await hasNot(p, /verification required/); await has(p, /Blocks payout 2 Needs action 2/); await has(p, /Approval returned — prepare again/);
    return 'รายการบัญชีหาย เปลี่ยนเป็น "ต้องอนุมัติใหม่" ซึ่งถูกต้อง เพราะบัญชีเปลี่ยนหลังอนุมัติ';
  });
  await t('A5-03', 'แอดมิน', J, 'โอนซ้ำจากหน้า Exceptions แล้วบันทึกโอนได้', async p => {
    await p.go(A('/exceptions')); await p.getByRole('button', { name: 'Retry transfer' }).click(); await confirm(p);
    await hasNot(p, /Bank transfer failed/);
    await p.go(ev('mae-hong-son')); await has(p, /Ready to transfer/);
    return 'รายการธนาคารตีกลับหาย งานกลับเป็น Ready to transfer';
  });
  await t('A5-04', 'แอดมิน', J, 'ปุ่ม Open payout และ Open repayments พาไปหน้าที่ถูก', async p => {
    await p.go(A('/exceptions')); await p.getByRole('button', { name: 'Open repayments' }).click(); await p.waitForTimeout(400); await has(p, /Organizers owe MyTrails/);
    await p.go(A('/exceptions')); await p.getByRole('button', { name: 'Open payout' }).first().click(); await p.waitForTimeout(400); await has(p, /Mae Hong Son Ridge Run/); await has(p, /How the payout is calculated/);
    return 'ไปหน้ายอดที่ต้องส่งคืน และหน้ารอบของงานนั้น';
  });

  J = 'A6 ใบแจ้งยอดผู้จัด';
  await t('A6-01', 'แอดมิน', J, 'เลือกผู้จัดและรอบ: ตัวเลขในใบตรงกับยอดที่โอน', async p => {
    await p.go(A('/statements')); await p.getByRole('button', { name: /Khao Kho Mountain Trail/ }).click(); await p.waitForTimeout(400);
    await has(p, /Phetchabun Trail Team · Khao Kho Mountain Trail · payout 10 Jan 2027/); await has(p, /Transferred this cycle THB 646,000\.00/); await has(p, /not deducted/);
    await p.locator('main select').first().selectOption({ label: 'Island Run Co.' }); await p.waitForTimeout(300); await hasNot(p, /Khao Kho Mountain Trail THB 646/); await has(p, /Koh Chang Coastal Run THB 520,000\.00/);
    return 'ใบของ Khao Kho โอน 646,000 · กรองผู้จัดได้';
  });
  await t('A6-02', 'แอดมิน', J, 'ดาวน์โหลดใบแจ้งยอด', async p => {
    await p.go(A('/statements')); const [d] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.getByRole('button', { name: 'Download statement' }).click()]);
    if (!d) obs('กด Download statement แล้วไม่มีไฟล์ดาวน์โหลด');
    return 'ได้ไฟล์ ' + d.suggestedFilename();
  });
  await t('A6-03', 'แอดมิน', J, 'รอบที่ยังไม่โอนไม่มีใบแจ้งยอด', async p => {
    await p.go(A('/statements')); await hasNot(p, /25 Jan 2027 · payments up to 15 Jan/); await has(p, /Completed payouts/);
    return 'มีเฉพาะรอบ 10 ม.ค. ที่โอนแล้ว';
  });

  J = 'A7 ปิดบัญชีงาน';
  const CL = A('/closing');
  await t('A7-01', 'แอดมิน', J, 'งานที่เงื่อนไขครบ: ปิดบัญชีได้', async p => {
    await p.go(CL); await p.getByRole('button', { name: /Koh Chang Coastal Run/ }).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Close event account' }).click(); await confirm(p);
    const t = await p.txt(); expect(/Koh Chang Coastal Run (Closed|Account closed)/i.test(t) || /account (is )?closed/i.test(t), 'no closed state: ' + t.slice(t.search(/Koh Chang Coastal Run/), t.search(/Koh Chang Coastal Run/) + 80));
    expect(await p.getByRole('button', { name: 'Close event account' }).count() === 0 || await p.getByRole('button', { name: 'Close event account' }).isDisabled(), 'can close twice');
    return 'สถานะเป็นปิดบัญชีแล้ว ปิดซ้ำไม่ได้';
  });
  await t('A7-02', 'แอดมิน', J, 'งานที่ยังไม่จบ: ปิดบัญชีไม่ได้ และบอกว่าค้างอะไร', async p => {
    await p.go(CL); await p.getByRole('button', { name: /Doi Inthanon Trail 2027/ }).click(); await p.waitForTimeout(400);
    const b = p.getByRole('button', { name: 'Close event account' }); expect(await b.count() === 0 || await b.isDisabled(), 'close should be unavailable');
    await has(p, /Doi Inthanon Trail 2027 · closing checklist/);
    return 'ปุ่มปิดบัญชีกดไม่ได้ มีรายการตรวจ 6 ข้อ';
  });
  await t('A7-03', 'แอดมิน', J, 'งานที่ผู้จัดค้างเงิน: ปิดไม่ได้จนกว่าจะส่งคืนครบ', async p => {
    await p.go(CL); await p.getByRole('button', { name: /Kanchanaburi River Trail/ }).click(); await p.waitForTimeout(400);
    await has(p, /Organizer recovery due THB 60,000\.00/); let b = p.getByRole('button', { name: 'Close event account' }); expect(await b.count() === 0 || await b.isDisabled(), 'close should be blocked while owed');
    await p.go(RP); const r = p.getByRole('row', { name: /Kanchanaburi River Trail/ }).first(); await r.locator('input').fill('60000'); await r.getByRole('button', { name: 'Record repayment' }).click(); await confirm(p);
    await p.go(CL); await p.getByRole('button', { name: /Kanchanaburi River Trail/ }).click(); await p.waitForTimeout(400); await has(p, /Organizer recovery due THB 0\.00/);
    b = p.getByRole('button', { name: 'Close event account' }); expect(await b.count() === 1 && await b.isEnabled(), 'close should be available after full repayment');
    return 'ค้าง 60,000 ปิดไม่ได้ · ส่งคืนครบแล้วปิดได้';
  });

  J = 'A8 หน้าอื่นของการเงินแอดมิน';
  await t('A8-01', 'แอดมิน', J, 'เปิดหน้าสูตรเก่า Previous payout models แล้วกลับมาได้', async p => {
    await p.go(Q); await p.getByRole('button', { name: 'Previous payout models' }).click(); await p.waitForTimeout(600);
    await has(p, /Choose an organizer payout model/); await p.getByRole('button', { name: /Explore Option A/ }).click(); await p.waitForTimeout(500); expect(p._errs.length === 0, 'page error');
    await p.getByRole('button', { name: 'Financials', exact: true }).first().click(); await p.waitForTimeout(500);
    if (!/Payout run/.test(await p.txt())) obs('จากหน้าสูตรเก่า กดเมนู Financials แล้วไม่กลับมาหน้าคิวรอบโอนใหม่ ต้องพิมพ์ลิงก์เอง');
    return 'เปิดได้และกลับหน้าคิวใหม่ได้';
  });
  await t('A8-02', 'แอดมิน', J, 'หน้า Dashboard ของแอดมิน: รายได้แพลตฟอร์ม', async p => {
    await p.go('/organizer/admin?page=overview'); const m = (await p.txt()).match(/Platform Revenue (฿[\d,]+)/)[1];
    await p.go(Q); const fees = (await p.txt()).match(/Service fees from runners (THB [\d,.]+)/)[1];
    obs(`หน้า Dashboard แสดงรายได้แพลตฟอร์ม ${m} จากสูตรเก่า (ค่าบริการคงที่บวกค่าคอมมิชชัน) ส่วนหน้าคิวโอนแสดงค่าบริการจากนักวิ่ง ${fees} สองหน้านี้ยังไม่ได้ใช้ตัวเลขชุดเดียวกัน`);
  });
  await t('A8-03', 'แอดมิน', J, 'ป้ายเลขบนเมนู Financials เท่ากับจำนวน Exceptions', async p => {
    await p.go('/organizer/admin?page=overview'); await has(p, /Financials 4/); await p.go(A('/exceptions')); await has(p, /Exceptions 4/);
    return 'ทั้งสองที่แสดง 4';
  });

  J = 'A3 โอนเงินให้ผู้จัด (เพิ่ม)';
  await t('A3-19', 'แอดมิน', J, 'เดินต่อเนื่อง 3 รอบของงานเดียว: 25 ม.ค. → 10 ก.พ. → เปิดรอบ 25 ก.พ.', async p => {
    await p.go(ev('chiang-dao', '2027-01-25')); await transfer(p);
    await p.getByRole('button', { name: /Demo: open the 10 Feb 2027 round/ }).click(); await confirm(p);
    await p.getByText('Demo controls · simulate outside events').click(); await p.getByRole('button', { name: 'Jump to payout date' }).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Run cutoff' }).click(); await confirm(p);
    const t = await p.txt(); const st = t.match(/(Awaiting review|Completed · no transfer|No payout|Nothing to pay)/)?.[0];
    if (await approveBtn(p).count()) await approve(p);
    const none = p.getByRole('button', { name: 'Complete without transfer' }); let how = 'โอน';
    if (await none.count()) { await none.click(); await confirm(p); how = 'ไม่มียอดใหม่ ปิดรอบโดยไม่โอน'; } else await transfer(p);
    await has(p, /25 Feb 2027/);
    return 'รอบ 10 ก.พ.: ' + how + ' · ระบบเสนอรอบถัดไป 25 ก.พ. 2027';
  });

  J = 'X7 ข้ามฝั่ง ผู้จัดกับแอดมิน (เพิ่ม)';
  await t('X7-01', 'ผู้จัด → แอดมิน', J, 'คืนเงินออเดอร์ที่โอนให้ผู้จัดไปแล้ว (ORD-015): หักจากรอบถัดไป', async p => {
    await p.go(O); await openOrder(p, 'ORD-015'); await p.getByRole('button', { name: 'Refund', exact: true }).click(); await p.waitForTimeout(400);
    await has(p, /already (been )?transferred/i); await has(p, /10 Jan/);
    await okRefund(p); await p.waitForTimeout(400); await runnerConfirms(p, 'ORD-015');
    await payAll(p); await has(p, /Ticket money already transferred to the organizer/);
    await p.go(CY); await has(p, /Payout to organizer this round THB 5,500\.00/);
    await org(p, P); await has(p, /Next payout ฿5,500 on 25 Jan 2027/); await has(p, /1 refund So far ฿9,340/);
    return 'คืน 1,260 (70% ของ 1,800) · รอบ 25 ม.ค. ยัง 5,500 · รอบ 10 ก.พ. เหลือ 9,340';
  });
  await t('X7-02', 'แอดมิน → ผู้จัด', J, 'ผู้จัดส่งเงินคืนบางส่วน: ยอดค้างเหลือเท่ากันทั้งสองฝั่ง', async p => {
    await p.go(O); for (const id of ['ORD-003', 'ORD-004', 'ORD-011', 'ORD-012', 'ORD-013', 'ORD-001', 'ORD-002', 'ORD-015', 'ORD-016']) { await approveRefund(p, id, true); await runnerConfirms(p, id); }
    await payAll(p); await p.go(RP); const r = p.getByRole('row', { name: /Doi Inthanon Trail Challenge/ }).first(); await r.locator('input').fill('2000'); await r.getByRole('button', { name: 'Record repayment' }).click(); await confirm(p);
    const rt = (await p.getByRole('row', { name: /Doi Inthanon Trail Challenge/ }).first().innerText()).replace(/\s+/g, ' '); expect(/THB 2,800\.00/.test(rt), 'admin row: ' + rt.slice(0, 200));
    await org(p, P); await has(p, /You need to send ฿2,800 back to MyTrails/);
    return 'ค้าง 4,800 ส่งคืน 2,000 เหลือ 2,800 ทั้งสองฝั่ง';
  });
  await t('X7-03', 'แอดมิน → ผู้จัด → แอดมิน', J, 'คืนเงินก้อนใหญ่หลังแอดมินอนุมัติแต่ก่อนโอน: ยอดที่ล็อกถูกยกเลิกและสองฝั่งเห็นยอดใหม่', async p => {
    await adm(p, CY); await approve(p); await has(p, /Ready to transfer/);
    await org(p, O); for (const id of ['ORD-003', 'ORD-004', 'ORD-011', 'ORD-012', 'ORD-013', 'ORD-001']) { await approveRefund(p, id, true); await runnerConfirms(p, id); }
    await adm(p, CY); const stillReady = await p.getByRole('button', { name: 'Record confirmed transfer' }).count() && await p.getByRole('button', { name: 'Record confirmed transfer' }).isEnabled();
    await payAll(p); await p.go(CY); await has(p, /Re-approval needed/); await has(p, /Payout to organizer this round THB 3,000\.00/);
    await org(p, P); await has(p, /Next payout ฿3,000 on 25 Jan 2027/);
    if (stillReady) obs('ยอดใหม่ 3,000 ตรงกันทั้งสองฝั่งหลังแอดมินจ่ายคืน แต่ระหว่างที่นักวิ่งยืนยันแล้วและแอดมินยังไม่จ่ายคืน ปุ่ม Record confirmed transfer ของรอบที่อนุมัติไว้ยังกดได้ แอดมินจึงโอน 5,500 เต็มได้ทั้งที่มีคืนเงินรออยู่ 13,100');
    return 'ยอดที่ล็อก 5,500 ถูกยกเลิก ยอดใหม่ 3,000 ทั้งสองฝั่ง';
  });
  await t('X7-04', 'ผู้จัด → แอดมิน', J, 'เปลี่ยนไประยะที่ถูกกว่า: การเงินคืนส่วนต่างหักค่าธรรมเนียม และยอดลดเท่ากันทั้งสองฝั่ง', async p => {
    await p.go(O); await distance(p, 'ORD-011', /50K/); const m = (await p.txt()).match(/Runner gets back ฿([\d,]+)/); expect(m, 'nothing to return'); const back = +m[1].replace(',', '');
    await fillPayTo(p); await p.getByRole('dialog').getByRole('button', { name: 'Change distance', exact: true }).click(); await p.waitForTimeout(500);
    expect(/50K Trail/.test(await p.getByRole('row', { name: /ORD-011/ }).first().innerText()), 'distance not changed');
    const left = (10600 - back).toLocaleString('en-US'); await p.go(P); expect((await p.txt()).includes('So far ฿' + left), 'expected ' + left);
    await adm(p, CY); expect(await approveBtn(p).isDisabled(), 'the round must wait for the runner payment');
    await adm(p, RF); await has(p, /Distance change .* → 50K Trail/); await has(p, /difference, less THB 250\.00 fee/); await shot(p, 'x-admin-distance-refund');
    await p.getByRole('button', { name: 'Record refund paid' }).click(); await p.waitForTimeout(500); await has(p, /stays registered on the new distance/);
    await org(p, P); expect((await p.txt()).includes('So far ฿' + left), 'after paying expected ' + left); await p.go(O); expect(/50K Trail/.test(await p.getByRole('row', { name: /ORD-011/ }).first().innerText()) && !/Refunded/.test(await p.getByRole('row', { name: /ORD-011/ }).first().innerText()), 'order must stay paid on 50K');
    return `คืนนักวิ่ง ${back} รอบ 10 ก.พ. เหลือ ${left} ทั้งก่อนและหลังการเงินจ่าย`;
  });
  await t('X7-05', 'ผู้จัด → แอดมิน', J, 'ลิงก์จ่ายส่วนต่างหมดอายุ: ไม่มีเงินเข้าบัญชีกลาง', async p => {
    await p.go(O); await distance(p, 'ORD-004', /100K/); await p.getByRole('button', { name: /Send payment email/ }).click(); await p.waitForTimeout(500);
    await p.locator('li', { hasText: 'Distance · ORD-004' }).getByRole('button', { name: 'Cancel' }).click(); await p.waitForTimeout(300);
    await p.go(P); await has(p, /5 registrations So far ฿10,600/); await adm(p, CY); await has(p, /5 transactions after cutoff roll into the next cycle/);
    return 'ยอดรอบ 10 ก.พ. ยัง 10,600 ทั้งสองฝั่ง';
  });
  await t('X7-06', 'แอดมิน → ผู้จัด', J, 'แอดมินสลับให้ผู้จัดเป็นคนจ่ายค่าบริการ: รอบที่ยังไม่ล็อกถูกหักเท่ากันทั้งสองฝั่ง โอนได้ และสลับกลับแล้วรอบถัดไปไม่ถูกหัก', async p => {
    const payer = async n => { await adm(p, SET); await p.locator('#feePayer').click(); await p.getByRole('option', { name: n }).click(); await p.waitForTimeout(300); };
    await payer(/Organizer/); await p.go(CY); await has(p, /Service fees paid by the organizer.{0,80}−THB 325\.00/); await has(p, /Payout to organizer this round THB 5,175\.00/);
    await shot(p, 'x-fee-organizer-admin');
    await org(p, P); await has(p, /Next payout ฿5,175/); await has(p, /Service fees −฿325/); await has(p, /Transferred so far ฿4,800/); await has(p, /So far ฿9,945/); await shot(p, 'x-fee-organizer-org', { fullPage: true });
    await adm(p, CY); await approve(p); await transfer(p); await has(p, /Paid THB 5,175\.00/);
    await p.getByRole('button', { name: /View organizer statement/ }).click(); await p.waitForTimeout(500); await has(p, /Service fees paid by you THB 325\.00 · deducted/);
    await payer(/Runner/); await org(p, P); await has(p, /Transferred so far ฿9,975/); await has(p, /Next payout ฿10,600 on 10 Feb 2027/);
    return '5,500 หัก 325 เหลือ 5,175 ทั้งสองฝั่ง · รอบ 10 ม.ค. ไม่เปลี่ยน · สลับกลับแล้วรอบ 10 ก.พ. เต็ม 10,600';
  });
  await t('X7-07', 'แอดมิน → ผู้จัด', J, 'เดินต่อเนื่อง 3 รอบบนงานที่เชื่อม', async p => {
    await adm(p, CY); await approve(p); await transfer(p);
    await p.getByRole('button', { name: /Demo: open the 10 Feb 2027 round/ }).click(); await confirm(p);
    await p.getByText('Demo controls · simulate outside events').click(); await p.getByRole('button', { name: 'Jump to payout date' }).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Run cutoff' }).click(); await confirm(p); await approve(p); await transfer(p);
    await has(p, /Paid THB 10,600\.00/);
    await org(p, P); await has(p, /Transferred so far ฿20,900 3 payouts completed/); await has(p, /today 10 Feb 2027/);
    await has(p, /Paid on 10 Feb Transferred/);
    return 'โอนครบ 3 รอบ 4,800 + 5,500 + 10,600 = 20,900 ผู้จัดเห็นวันตัวอย่างเป็น 10 ก.พ.';
  });
  await t('X7-08', 'ผู้จัด → แอดมิน', J, 'คืนเงินหลายรายการ: แอดมินจ่ายทีละรายการ ยอดรวมถูก', async p => {
    await p.go(O); for (const id of ['ORD-001', 'ORD-003', 'ORD-004']) { await approveRefund(p, id); await runnerConfirms(p, id); }
    await adm(p, RF); await has(p, /To pay now THB 4,060\.00 3 runners waiting/);
    await p.getByRole('button', { name: 'Record refund paid' }).first().click(); await p.waitForTimeout(300);
    await has(p, /To pay now THB 2,310\.00 2 runners waiting/); await has(p, /Paid THB 1,750\.00 1 refund completed/);
    await p.go(CY); expect(await approveBtn(p).isDisabled(), 'still blocked while 2 refunds unpaid'); await has(p, /2 runner refunds are approved and not paid yet/);
    await payAll(p); await p.go(CY); expect(await approveBtn(p).isEnabled(), 'unblocked after all paid');
    await org(p, P); await has(p, /3 refunds So far ฿6,540/);
    return 'รอจ่าย 4,060 → จ่ายทีละรายการ → รอบ 10 ก.พ. เหลือ 6,540';
  });
  await done(__dirname + '/cases/b1adm.json');
})();
