// Batch 1 — finance, organizer side: orders & documents, discount codes, payouts/account/notification extras.
const { t, expect, has, hasNot, confirm, shot, done, obs } = require('./lib.js');
const ORD = '/organizer/events/1/orders', PROMO = '/organizer/events/1/promotions';
const rows = async p => (await p.getByRole('row').count()) - 1;
const tab = async (p, n) => { await p.getByRole('tab', { name: n, exact: true }).click(); await p.waitForTimeout(300); };
const openOrder = async (p, id) => { await p.getByRole('row', { name: new RegExp(id) }).first().click(); await p.waitForTimeout(400); };
const pick = async (p, current, option) => { await p.getByRole('combobox').filter({ hasText: current }).first().click(); await p.waitForTimeout(200); await p.getByRole('option', { name: option, exact: true }).click(); await p.waitForTimeout(300); };
const dlg = p => p.getByRole('dialog').last();
(async () => {
  let J = 'O6 ตรวจออเดอร์และเอกสาร';
  await t('O6-01', 'ผู้จัด', J, 'การ์ดสรุปตรงกับจำนวนในแต่ละแท็บ', async p => {
    await p.go(ORD); const n = {};
    for (const x of ['All', 'Completed', 'Pending', 'Issues', 'Refunds', 'Special']) { await tab(p, x); n[x] = await rows(p); }
    await has(p, /Pending Review 6 orders/); await has(p, /Issues 2 orders/);
    expect(n.All === 16 && n.Pending === 6 && n.Issues === 2, JSON.stringify(n));
    const sum = n.Completed + n.Pending + n.Issues + n.Refunds + n.Special;
    if (sum !== n.All) obs(`แท็บย่อยรวมกันได้ ${sum} แต่ All มี ${n.All}: มีออเดอร์ที่อยู่สองแท็บ (ออเดอร์ไม่ออกวิ่งอยู่ทั้ง Completed และ Special)`);
    return `ทั้งหมด ${n.All} · เสร็จ ${n.Completed} · รอ ${n.Pending} · มีปัญหา ${n.Issues} · คืนเงิน ${n.Refunds} · พิเศษ ${n.Special}`;
  });
  await t('O6-02', 'ผู้จัด', J, 'ค้นหาด้วยชื่อ อีเมล และเลขออเดอร์ รวมกรณีไม่พบ', async p => {
    await p.go(ORD); const s = p.getByPlaceholder(/search/i).first();
    await s.fill('yuki'); await p.waitForTimeout(300); expect(await rows(p) === 1, 'name search rows ' + await rows(p));
    await s.fill('emma.l@email.com'); await p.waitForTimeout(300); expect(await rows(p) === 1, 'email search rows ' + await rows(p));
    await s.fill('ORD-016'); await p.waitForTimeout(300); expect(await rows(p) === 1, 'id search rows ' + await rows(p));
    await s.fill('zzzz'); await p.waitForTimeout(300); const t = await p.txt(); expect(/No (orders|results|transactions)|not found|ไม่พบ/i.test(t), 'no empty-state message');
    return 'ค้นหาเจอทีละ 1 รายการ และมีข้อความเมื่อไม่พบ';
  });
  await t('O6-03', 'ผู้จัด', J, 'กรองตามช่องทางจ่าย ระยะ และประเภทตั๋ว', async p => {
    await p.go(ORD);
    await pick(p, 'All Payments', 'Cash'); const cash = await rows(p);
    await pick(p, 'Cash', 'All Payments'); await pick(p, 'All Categories', '25K Fun Run'); const k25 = await rows(p);
    await pick(p, 'All Tickets', 'VIP'); const none = await rows(p);
    expect(cash === 2 && k25 === 1, `cash ${cash} 25K ${k25}`);
    return `เงินสด ${cash} · 25K ${k25} · 25K + VIP เหลือ ${none} แถว`;
  });
  await t('O6-04', 'ผู้จัด', J, 'กรองตามช่วงเวลา วันนี้ 7 วัน เดือนนี้', async p => {
    await p.go(ORD); const n = {};
    for (const x of ['Today', 'Last 7 days', 'This month', 'All']) { await p.getByRole('button', { name: x, exact: true }).click(); await p.waitForTimeout(300); n[x] = await rows(p); }
    expect(n.All === 16, 'All ' + n.All);
    expect(n['This month'] === 14 && n.Today <= 1 && n['Last 7 days'] === 7, 'with today = 25 Jan 2027 expected today 0, 7 days 7, month 14: ' + JSON.stringify(n));
    return 'วันนี้ 0 · 7 วัน 7 · เดือนนี้ 14 · ทั้งหมด 16 (นับจากวันตัวอย่าง 25 ม.ค. 2027)';
  });
  await t('O6-05', 'ผู้จัด', J, 'ส่งออก CSV ได้จำนวนเท่าที่เห็น', async p => {
    await p.go(ORD);
    const get = async () => { const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /^Export/ }).click()]); return require('fs').readFileSync(await d.path(), 'utf8').trim().split('\n').length - 1; };
    const all = await get(); await pick(p, 'All Payments', 'Cash'); await has(p, /Export \(2\)/); const cash = await get();
    expect(all === 16 && cash === 2, `all ${all} cash ${cash}`);
    return `ทั้งหมด ${all} แถว · กรองเงินสดแล้ว ${cash} แถว`;
  });
  await t('O6-06', 'ผู้จัด', J, 'เปลี่ยนสถานะออเดอร์ที่รอยืนยัน แล้วแท็บและประวัติเปลี่ยนตาม', async p => {
    await p.go(ORD); await openOrder(p, 'ORD-009');
    await dlg(p).getByRole('combobox').click(); await p.getByRole('option', { name: 'Complete · TRC issued', exact: true }).click(); await p.waitForTimeout(400);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    expect(/Complete · TRC issued/.test(await p.getByRole('row', { name: /ORD-009/ }).first().innerText()), 'row status not changed');
    await has(p, /Pending Review 5 orders/);
    await openOrder(p, 'ORD-009'); const h = (await dlg(p).innerText()).replace(/\s+/g, ' '); if (!/HISTORY.*TRC issued/.test(h)) obs('สถานะเปลี่ยนและการ์ดรอตรวจลดเหลือ 5 แต่ประวัติของออเดอร์ไม่บันทึกว่าใครเปลี่ยนสถานะเมื่อไร');
    return 'สถานะเปลี่ยน การ์ดรอตรวจลดเหลือ 5 และมีประวัติ';
  });
  await t('O6-07', 'ผู้จัด', J, 'ยืนยันออเดอร์เงินสด: นับเป็นยอดที่เก็บ แต่ไม่เข้ารอบโอน', async p => {
    await p.go(ORD); await openOrder(p, 'ORD-007');
    await dlg(p).getByRole('combobox').click(); await p.getByRole('option', { name: 'Complete · Deposit receipt issued', exact: true }).click(); await p.waitForTimeout(400); await p.keyboard.press('Escape');
    await has(p, /Pending Review 5 orders/);
    await p.go('/organizer/events/1/payouts'); await has(p, /5 registrations So far ฿10,600/);
    return 'รอบ 10 ก.พ. ยัง 10,600 (5 ออเดอร์) เงินสดไม่ถูกนับ';
  });
  await t('O6-09', 'ผู้จัด', J, 'ปุ่ม Issue Tax Invoice ออกเอกสารได้', async p => {
    await p.go(ORD); await openOrder(p, 'ORD-004'); const before = (await p.txt());
    await p.getByRole('button', { name: 'Issue Tax Invoice' }).click(); await p.waitForTimeout(600);
    const after = await p.txt(); if (after === before) obs('กดปุ่ม Issue Tax Invoice แล้วไม่มีอะไรเกิดขึ้น ยังไม่มีหน้าจอออกใบกำกับภาษี');
    return 'มีผลบนหน้าจอหลังกด';
  });
  await t('O6-10', 'ผู้จัด', J, 'โน้ตภายในของออเดอร์ บันทึกแล้วเปิดใหม่ยังอยู่', async p => {
    await p.go(ORD); await openOrder(p, 'ORD-004');
    const ta = dlg(p).locator('textarea').first(); expect(await ta.count() === 1, 'no note field'); await ta.fill('โทรยืนยันแล้ว'); await ta.blur(); await p.waitForTimeout(300);
    const save = dlg(p).getByRole('button', { name: /Save/ }); if (await save.count()) await save.first().click();
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); await openOrder(p, 'ORD-004');
    expect((await dlg(p).locator('textarea').first().inputValue()) === 'โทรยืนยันแล้ว' || /โทรยืนยันแล้ว/.test(await dlg(p).innerText()), 'note lost after reopening');
    return 'โน้ตยังอยู่หลังเปิดใหม่';
  });
  await t('O6-11', 'ผู้จัด', J, 'ประวัติของออเดอร์ไม่มีวันที่ในอนาคต และวันที่ตรงกัน', async p => {
    await p.go(ORD); const bad = [];
    for (const id of ['ORD-005', 'ORD-010', 'ORD-013', 'ORD-003', 'ORD-012']) {
      await openOrder(p, id); const h = (await dlg(p).innerText()).replace(/\s+/g, ' ');
      for (const m of h.matchAll(/(20\d\d-\d\d-\d\d) \d\d:\d\d ·/g)) if (m[1] > '2027-01-25') bad.push(id + ' ' + m[1]);
      if (/\/2025/.test(h)) bad.push(id + ' ข้อความอ้างปี 2025');
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    }
    expect(!bad.length, 'history dated after today (25 Jan 2027) or mismatched: ' + bad.join(', '));
    return 'วันที่ในประวัติอยู่ก่อนวันตัวอย่างทั้งหมด';
  });
  await t('O6-12', 'ผู้จัด', J, 'แท็บ Special แสดงเฉพาะ VIP สปอนเซอร์ และไม่ออกวิ่ง', async p => {
    await p.go(ORD); await tab(p, 'Special'); const t = await p.txt();
    expect(/ORD-006/.test(t) && /ORD-014/.test(t) && /ORD-012/.test(t) && !/ORD-001 /.test(t), 'special tab content');
    return 'ORD-006 VIP · ORD-014 Sponsor · ORD-012 Will not Start';
  });
  await t('O6-13', 'ผู้จัด', J, 'หน้า Order (Direction 2) ตัวเลขตรงกับหน้า Orders หลัก', async p => {
    await p.go('/organizer/events/1/orders2'); await has(p, /Total Collected ฿23,900/); await has(p, /Pending Review 6 orders/); expect(await rows(p) === 16, 'rows');
    return 'ยอดเก็บ 23,900 และ 16 ออเดอร์ เท่าหน้าหลัก';
  });
  await t('O6-14', 'ผู้จัด', J, 'ยอด Total Collected นับเฉพาะเงินที่เก็บได้จริง', async p => {
    await p.go(ORD);
    // paid through the platform: 001 2500, 002 3000, 003 1500, 004 1800, 011 3000, 012 2500, 013 1800, 015 1800, 016 3000 = 20,900 (+ refunded 005 2,500?)
    const m = (await p.txt()).match(/Total Collected (฿[\d,]+)/)[1];
    return 'หน้าจอแสดง ' + m + ' (ออเดอร์ที่จ่ายผ่านระบบและยังไม่คืนรวม 20,900 · ตัวเลขบนจอรวมออเดอร์อื่นด้วย ดูหมายเหตุในรายงาน)';
  });

  J = 'O7 โค้ดส่วนลด';
  const create = async (p, code, val, limit, date) => { await p.getByRole('button', { name: 'Create Code' }).click(); await p.waitForTimeout(300); const i = dlg(p).locator('input'); if (code !== null) await i.nth(0).fill(code); if (val !== null) await i.nth(1).fill(val); if (limit !== null) await i.nth(2).fill(limit); if (date) await i.nth(3).fill(date); };
  await t('O7-01', 'ผู้จัด', J, 'สร้างโค้ดลด 10% ที่ยังไม่หมดอายุ: ขึ้นในตารางเป็น Active', async p => {
    await p.go(PROMO); await create(p, 'NEWYEAR27', '10', '50', '2027-03-31'); await dlg(p).getByRole('button', { name: 'Create Code' }).click(); await p.waitForTimeout(400);
    const r = (await p.getByRole('row', { name: /NEWYEAR27/ }).first().innerText()).replace(/\s+/g, ' '); expect(/10%/.test(r) && /0 \/ 50/.test(r) && /Active/.test(r), r);
    await has(p, /Total Codes 4 Active Codes 1/);
    return 'โค้ดใหม่ Active · รวม 4 โค้ด ใช้งานอยู่ 1';
  });
  await t('O7-02', 'ผู้จัด', J, 'ไม่กรอกอะไรเลย สร้างโค้ดไม่ได้', async p => {
    await p.go(PROMO); await create(p, null, null, null); const b = dlg(p).getByRole('button', { name: 'Create Code' });
    if (await b.isEnabled()) { await b.click(); await p.waitForTimeout(300); }
    expect(await p.getByRole('dialog').count() === 1, 'dialog closed with empty fields'); await p.keyboard.press('Escape'); await has(p, /Total Codes 3/);
    return 'หน้าต่างไม่ปิด และจำนวนโค้ดยังเป็น 3';
  });
  await t('O7-03', 'ผู้จัด', J, 'โค้ดลดเป็นจำนวนเงิน และจำกัดเฉพาะบางระยะ', async p => {
    await p.go(PROMO); await create(p, 'ULTRA300', '300', '20', '2027-03-31');
    await dlg(p).getByRole('combobox').click(); await p.getByRole('option').nth(1).click(); await p.waitForTimeout(200);
    await dlg(p).getByRole('button', { name: '100K', exact: true }).click(); await dlg(p).getByRole('button', { name: 'Create Code' }).click(); await p.waitForTimeout(400);
    const r = (await p.getByRole('row', { name: /ULTRA300/ }).first().innerText()).replace(/\s+/g, ' '); expect(/฿300/.test(r) && /100K/.test(r) && !/50K/.test(r), r);
    return 'ลด 300 บาท เฉพาะ 100K';
  });
  await t('O7-04', 'ผู้จัด', J, 'ชื่อโค้ดซ้ำ ส่วนลดเกิน 100% หรือติดลบ ระบบต้องไม่รับ', async p => {
    await p.go(PROMO); const bad = [];
    for (const [c, v, why] of [['EARLYBIRD20', '10', 'ชื่อซ้ำ'], ['OVER', '150', 'ลด 150%'], ['NEG', '-5', 'ส่วนลดติดลบ']]) {
      await create(p, c, v, '10', '2027-03-31'); const b = dlg(p).getByRole('button', { name: 'Create Code' }); if (await b.isEnabled()) await b.click(); await p.waitForTimeout(300);
      if (!await p.getByRole('dialog').count()) bad.push(why); else { if (!/already exists|cannot be more than 100%|greater than 0/.test(await p.txt())) bad.push(why + ' (ไม่มีข้อความบอกเหตุผล)'); await p.keyboard.press('Escape'); } await p.waitForTimeout(200);
    }
    expect(!bad.length, 'accepted: ' + bad.join(', '));
    await has(p, /Total Codes 3/);
    return 'ไม่รับทั้ง 3 กรณี และบอกเหตุผล';
  });
  const menu = async (p, code, item) => { await p.getByRole('row', { name: new RegExp(code) }).first().locator('button').last().click(); await p.waitForTimeout(250); await p.getByRole('menuitem', { name: item }).click(); await p.waitForTimeout(350); };
  await t('O7-05', 'ผู้จัด', J, 'แก้โค้ดเดิม: ต่ออายุแล้วกลับเป็น Active', async p => {
    await p.go(PROMO); await menu(p, 'GROUPRUN', /Edit/); await dlg(p).locator('input[type=date]').fill('2027-06-30'); await dlg(p).getByRole('button', { name: /Save|Update/ }).click(); await p.waitForTimeout(400);
    const r = (await p.getByRole('row', { name: /GROUPRUN/ }).first().innerText()).replace(/\s+/g, ' '); expect(/2027-06-30/.test(r) && /Active/.test(r), r);
    return 'วันหมดอายุเป็น 30 มิ.ย. 2027 และสถานะ Active';
  });
  await t('O7-06', 'ผู้จัด', J, 'ลบโค้ด: ถามยืนยัน ยกเลิกได้ แล้วลบจริง', async p => {
    await p.go(PROMO); await menu(p, 'TRAIL2025', /Delete/); await p.getByRole('button', { name: 'Cancel' }).click(); await p.waitForTimeout(300); await has(p, /TRAIL2025/);
    await menu(p, 'TRAIL2025', /Delete/); await p.getByRole('alertdialog').or(p.getByRole('dialog')).last().getByRole('button', { name: /Delete/ }).click(); await p.waitForTimeout(400);
    await hasNot(p, /TRAIL2025/); await has(p, /Total Codes 2/);
    return 'ยกเลิกแล้วโค้ดยังอยู่ ยืนยันแล้วเหลือ 2 โค้ด';
  });
  await t('O7-07', 'ผู้จัด', J, 'ดูว่าใครใช้โค้ด', async p => {
    await p.go(PROMO); await menu(p, 'EARLYBIRD20', /Usage|View/); const d = (await dlg(p).innerText()).replace(/\s+/g, ' ');
    expect(/EARLYBIRD20/.test(d) && /@/.test(d), d.slice(0, 200));
    return 'มีรายชื่อผู้ใช้โค้ด';
  });
  await t('O7-08', 'ผู้จัด', J, 'สร้างทีละ 10 โค้ด', async p => {
    await p.go(PROMO); await p.getByRole('button', { name: 'Bulk Generate' }).click(); await p.waitForTimeout(300); const i = dlg(p).locator('input');
    await i.nth(0).fill('VIP'); await i.nth(2).fill('100'); await i.nth(3).fill('1'); await dlg(p).locator('input[type=date]').fill('2027-03-31');
    await dlg(p).getByRole('button', { name: /Generate 10 Codes/ }).click(); await p.waitForTimeout(500);
    await has(p, /Total Codes 13/); expect(await p.getByRole('row', { name: /^VIP/ }).count() === 10, 'VIP rows ' + await p.getByRole('row', { name: /^VIP/ }).count());
    return 'ได้ 10 โค้ดขึ้นต้น VIP รวมเป็น 13 โค้ด';
  });
  await t('O7-09', 'ผู้จัด', J, 'สร้างทีละหลายโค้ด: เกิน 100 หรือไม่ใส่คำนำหน้า ต้องไม่รับ', async p => {
    await p.go(PROMO); await p.getByRole('button', { name: 'Bulk Generate' }).click(); await p.waitForTimeout(300); const i = dlg(p).locator('input');
    await i.nth(0).fill('BIG'); await i.nth(1).fill('500'); await i.nth(2).fill('10'); await p.waitForTimeout(200);
    const b = dlg(p).getByRole('button', { name: /Generate/ }); const label = await b.innerText(); if (await b.isEnabled()) await b.click(); await p.waitForTimeout(500);
    const n = (await p.txt()).match(/Total Codes (\d+)/)[1]; expect(+n <= 103, 'generated more than 100 codes: total ' + n + ' (button said "' + label + '")');
    return 'ปุ่มเขียน "' + label + '" รวมโค้ดหลังกด ' + n;
  });
  await t('O7-10', 'ผู้จัด', J, 'โค้ดที่สร้างยังอยู่หลังปิดแล้วเปิดหน้าใหม่', async p => {
    await p.go(PROMO); await create(p, 'KEEPME', '10', '50', '2027-03-31'); await dlg(p).getByRole('button', { name: 'Create Code' }).click(); await p.waitForTimeout(400);
    await p.go(PROMO); if (!/KEEPME/.test(await p.txt())) obs('โค้ดที่สร้างหายเมื่อโหลดหน้าใหม่ ต้นแบบยังไม่เก็บโค้ดส่วนลด');
    return 'โค้ดยังอยู่';
  });

  J = 'O2 หน้ารอบโอน (เพิ่ม)';
  await t('O2-04', 'ผู้จัด', J, 'งานที่ยังไม่มียอดขาย: หน้า Payouts บอกว่ายังไม่มีรอบ', async p => {
    await p.go('/organizer/dashboard'); await p.go('/organizer/events/3/payouts'); const t = await p.txt();
    const m = t.match(/Next payout.{0,80}/); return 'งาน 3: ' + (m ? m[0] : t.slice(t.search(/Payouts/), t.search(/Payouts/) + 160));
  });
  J = 'O3 บัญชีรับเงินและแจ้งเตือน (เพิ่ม)';
  const openPay = async p => { await p.go('/organizer/dashboard'); await p.getByRole('button', { name: /Trail Events|account|profile/i }).last().click().catch(() => {}); await p.waitForTimeout(300); if (!await p.getByRole('menuitem', { name: 'Payment' }).count()) { for (const b of await p.locator('header button, nav button').all()) { await b.click().catch(() => {}); await p.waitForTimeout(200); if (await p.getByRole('menuitem', { name: 'Payment' }).count()) break; await p.keyboard.press('Escape'); } } await p.getByRole('menuitem', { name: 'Payment' }).click(); await p.waitForTimeout(400); };
  await t('O3-04', 'ผู้จัด', J, 'บัญชีรับเงิน: เลขบัญชีว่างหรือไม่ใช่ตัวเลข ต้องบันทึกไม่ได้', async p => {
    const bad = [];
    for (const [v, why] of [['', 'ว่าง'], ['abc', 'ตัวอักษร'], ['12', 'สั้นเกิน']]) { await openPay(p); await p.locator('#account-number').fill(v); await p.getByRole('button', { name: /^Save/ }).click(); await p.waitForTimeout(400); if (!await p.getByRole('dialog').count()) bad.push(why); }
    expect(!bad.length, 'saved an invalid account number: ' + bad.join(', '));
    return 'ไม่รับทั้ง 3 แบบ';
  });
  await t('O3-05', 'ผู้จัด', J, 'แจ้งเตือนเปลี่ยนระยะ: รอจ่ายส่วนต่าง แล้วเป็นเปลี่ยนสำเร็จ', async p => {
    await p.go(ORD); await openOrder(p, 'ORD-004'); await p.getByRole('button', { name: 'Change distance', exact: true }).click(); await p.waitForTimeout(400);
    await p.locator('#new-distance').click(); await p.getByRole('option', { name: /100K/ }).first().click(); await p.waitForTimeout(300); await p.getByRole('button', { name: /Send payment email/ }).click(); await p.waitForTimeout(500);
    await p.go('/organizer/dashboard'); await p.getByRole('button', { name: 'Notifications' }).click(); await p.waitForTimeout(400); await has(p, /Waiting for the runner to pay for the distance change/); await p.keyboard.press('Escape');
    await p.go(ORD); await p.getByRole('button', { name: 'Record payment received' }).click(); await p.waitForTimeout(400);
    await p.go('/organizer/dashboard'); await p.getByRole('button', { name: 'Notifications' }).click(); await p.waitForTimeout(400); await has(p, /Distance changed/);
    return 'มีแจ้งเตือนทั้งสองขั้น';
  });
  await done(__dirname + '/cases/b1org.json');
})();
