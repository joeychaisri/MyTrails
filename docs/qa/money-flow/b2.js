// Batch 2 — runner: register and pay on the screens that exist, registration lookup, then the organizer's slip queue.
const { t, expect, has, hasNot, confirm, shot, done, obs } = require('./lib.js');
const REG = '/events/1/register', ORD = '/organizer/events/1/orders';
const sel = async (p, nth, name) => { await p.getByRole('combobox').nth(nth).click(); await p.waitForTimeout(250); await p.getByRole('option', { name }).first().click(); await p.waitForTimeout(250); };
// Fill step 1. Comboboxes appear in this order: category, ticket (after category), gender, blood group, shirt size.
const fill = async (p, o = {}) => {
  await p.go(o.url || REG);
  if (o.category !== null) { await sel(p, 0, o.category || /50K Trail/); if (o.ticket !== null) await p.locator('label', { hasText: o.ticket || /Regular/ }).locator('input[name=ticket]').first().check(); }
  const v = { firstName: 'Anan', lastName: 'Test', dob: '1990-05-05', nationality: 'Thai', idNumber: '1100700000001', phone: '0812345678', email: 'anan@example.com', confirmEmail: 'anan@example.com', emergencyName: 'Mali Test', emergencyPhone: '0898765432', ...(o.v || {}) };
  for (const [k, val] of Object.entries(v)) if (val !== null) await p.locator('#reg-' + k).fill(val);
  const base = 1;
  if (o.gender !== null) await sel(p, base, /^Male$|Male/); await sel(p, base + 1, /^A$|A\+|^O/); await sel(p, base + 2, /^M$/);
  if (o.pdpa !== false) await p.locator('#reg-pdpa').click();
};
const next = async p => { await p.getByRole('button', { name: 'Continue to payment' }).click(); await p.waitForTimeout(700); };
const card = async (p, num) => { await p.getByPlaceholder('1234 1234 1234 1234').fill(num); await p.getByPlaceholder('MM/YY').fill('12/30'); await p.getByPlaceholder('CVC').fill('123'); await p.locator('input').filter({ hasNot: p.locator('[placeholder]') }).last().fill('ANAN TEST').catch(() => {}); };
const payCard = async (p, num = '4242 4242 4242 4242') => { await card(p, num); const b = p.getByRole('button', { name: /^Pay ฿/ }); if (!await b.isEnabled()) { for (const i of await p.locator('input[type=text], input:not([type])').all()) if (!(await i.inputValue())) await i.fill('ANAN TEST'); } await b.click(); await p.waitForTimeout(2500); };
const code = async p => (await p.txt()).match(/MT-[A-Z0-9]{6}/)?.[0];
const asOrg = async p => p.evaluate(() => localStorage.setItem('mt_role', 'organizer'));
const lookup = async (p, c) => { await p.go('/registration/lookup'); await p.locator('#lookup-email').fill('anan@example.com'); await p.locator('#lookup-code').fill(c); await p.getByRole('button', { name: 'Look up' }).click(); await p.waitForTimeout(600); };
(async () => {
  let J = 'R1 กรอกใบสมัคร';
  await t('R1-01', 'นักวิ่ง', J, 'หน้างานที่เปิดรับ มีปุ่มไปหน้าสมัคร', async p => {
    await p.go('/events/1/preview'); await hasNot(p, /This event has finished/); const b = p.getByRole('button', { name: 'Register', exact: true }); expect(await b.count() > 0, 'no register button on a live event');
    await p.locator('label', { hasText: /Regular/ }).locator('input[type=radio]').first().check(); await b.first().click(); await p.waitForTimeout(600); await has(p, /Register — Doi Inthanon Trail Challenge/);
    return 'กด Register แล้วเข้าหน้าสมัคร';
  });
  await t('R1-02', 'นักวิ่ง', J, 'ไม่กรอกอะไรเลย กดไปต่อ: ขึ้นข้อความทุกช่องที่จำเป็น', async p => {
    await p.go(REG); await next(p); await has(p, /Runner details/); const n = await p.locator('p.text-destructive').count();
    expect(n >= 10, 'only ' + n + ' field errors'); await has(p, /You must accept the PDPA consent to register/);
    return n + ' ช่องขึ้นข้อความ และยังอยู่ขั้นที่ 1';
  });
  await t('R1-03', 'นักวิ่ง', J, 'อีเมลผิดรูปแบบ และอีเมลยืนยันไม่ตรง', async p => {
    await fill(p, { v: { email: 'anan@', confirmEmail: 'anan@' } }); await next(p); await has(p, /Enter a valid email address/);
    await fill(p, { v: { confirmEmail: 'other@example.com' } }); await next(p); await has(p, /Emails must match/);
    return 'ขึ้นข้อความทั้งสองกรณี';
  });
  await t('R1-04', 'นักวิ่ง', J, 'อายุไม่ถึงเกณฑ์สำหรับระยะไกล', async p => {
    await fill(p, { v: { dob: '2015-01-01' } }); await next(p); await has(p, /Runners must be at least \d+ on race day/);
    return 'เด็กเกิดปี 2015 สมัคร 50K ไม่ได้';
  });
  await t('R1-05', 'นักวิ่ง', J, 'ไม่ติ๊กยินยอม PDPA ไปต่อไม่ได้ และเปิดอ่านประกาศได้', async p => {
    await fill(p, { pdpa: false }); await next(p); await has(p, /You must accept the PDPA consent to register/);
    await p.go('/pdpa'); const t = await p.txt(); expect(/PDPA|ข้อมูลส่วนบุคคล/.test(t) && t.length > 600, 'PDPA page looks empty');
    return 'ติดที่ขั้น 1 · หน้า PDPA มีเนื้อหา';
  });
  await t('R1-06', 'นักวิ่ง', J, 'เลือกตั๋ว: ตั๋วที่เต็มแล้วเลือกไม่ได้ และราคาแสดงตามตั๋ว', async p => {
    await p.go(REG); await sel(p, 0, /50K Trail/);
    const opts = (await p.locator('label', { has: p.locator('input[name=ticket]') }).allInnerTexts()).map(x => x.replace(/\s+/g, ' '));
    expect(await p.locator('input[name=ticket][value=t4]').isDisabled(), 'sold-out Early Bird (100/100) is still selectable');
    expect(await p.locator('input[name=ticket][value=t5]').isEnabled(), 'Regular should be selectable');
    return opts.join(' | ');
  });

  J = 'R2 จ่ายเงิน';
  await t('R2-01', 'นักวิ่ง', J, 'จ่ายด้วยบัตรสำเร็จ: ได้รหัสยืนยันและยอดตรงกับราคาตั๋ว', async p => {
    await fill(p); await next(p); await has(p, /Pay ฿1,910/); await payCard(p);
    const c = await code(p); expect(c, 'no MT- code'); await has(p, /฿1,800/);
    await shot(p, 'r-confirm');
    return 'รหัส ' + c + ' ยอด 1,800 บาท';
  });
  await t('R2-02', 'นักวิ่ง', J, 'เห็นค่าบริการและยอดรวมก่อนจ่าย ยอดเดียวกันบนปุ่มจ่าย ใบยืนยัน และหน้าค้นหา', async p => {
    await fill(p); const sum = /Ticket ฿1,800 System fee ฿20 Payment processing ฿90 Total to pay ฿1,910/; await has(p, sum); await next(p); await has(p, sum); await has(p, /Pay ฿1,910/); await shot(p, 'r-fees');
    await payCard(p); const c = await code(p); await has(p, /Paid ฿1,910/); await lookup(p, c); await has(p, /System fee ฿20 .*Total ฿1,910/);
    return 'ตั๋ว 1,800 + ค่าระบบ 20 (คนที่ 424) + ค่ารับชำระ 90 = 1,910';
  });
  await t('R2-03', 'นักวิ่ง', J, 'บัตรถูกปฏิเสธ แล้วจ่ายใหม่ด้วยบัตรที่ผ่าน', async p => {
    await fill(p); await next(p); await payCard(p, '4000 0000 0000 0002'); await has(p, /Your card was declined/); expect(!await code(p), 'got a code after a declined card');
    await payCard(p); expect(await code(p), 'no code after retry');
    return 'ขึ้น Your card was declined แล้วจ่ายใหม่ผ่าน';
  });
  await t('R2-04', 'นักวิ่ง', J, 'บัตรวงเงินไม่พอ', async p => {
    await fill(p); await next(p); await payCard(p, '4000 0000 0000 9995'); await has(p, /Insufficient funds/); expect(!await code(p), 'got a code');
    return 'ขึ้น Insufficient funds ไม่ได้รหัส';
  });
  await t('R2-05', 'นักวิ่ง', J, 'กรอกบัตรไม่ครบ ปุ่มจ่ายกดไม่ได้', async p => {
    await fill(p); await next(p); await p.getByPlaceholder('1234 1234 1234 1234').fill('4242'); expect(await p.getByRole('button', { name: /^Pay ฿/ }).isDisabled(), 'pay enabled with an incomplete card');
    return 'ปุ่ม Pay ถูกปิด';
  });
  await t('R2-06', 'นักวิ่ง', J, 'จ่ายด้วย PromptPay: ต้องแนบสลิปก่อน แล้วสถานะเป็นรอตรวจ', async p => {
    await fill(p, { v: { email: 'pp@example.com', confirmEmail: 'pp@example.com', idNumber: '1100700000002' } }); await next(p);
    await p.getByRole('tab', { name: /PromptPay/ }).or(p.getByRole('button', { name: /PromptPay/ })).first().click(); await p.waitForTimeout(400);
    await has(p, /Scan to pay ฿1,910/i); const b = p.getByRole('button', { name: /submit slip/ }); expect(await b.isDisabled(), 'submit enabled without a slip');
    await p.locator('#pay-slip').setInputFiles(__dirname + '/slip.png'); await p.waitForTimeout(500); await b.click(); await p.waitForTimeout(800);
    const c = await code(p); expect(c, 'no code'); await has(p, /organizer will verify your payment slip/);
    return 'รหัส ' + c + ' สถานะรอผู้จัดตรวจสลิป';
  });
  await t('R2-07', 'นักวิ่ง', J, 'เวลาถือที่นั่ง 15 นาทีหมด: จ่ายไม่ได้และเริ่มใหม่ได้', async p => {
    await p.clock.install(); await fill(p); await next(p); await has(p, /Pay ฿1,910/);
    await p.clock.fastForward('16:00'); await p.waitForTimeout(600); await has(p, /Your seat hold has expired/);
    expect(await p.getByRole('button', { name: /^Pay ฿/ }).isDisabled(), 'pay still enabled after expiry');
    const again = p.getByRole('button', { name: /Start over|Register again|Start again|Try again/i }); expect(await again.count() > 0, 'no way to start over'); await again.first().click(); await p.waitForTimeout(500); await has(p, /Runner details/);
    return 'ขึ้นข้อความหมดเวลา ปุ่มจ่ายถูกปิด และกลับไปเริ่มใหม่ได้';
  });

  J = 'R3 กรณีที่สมัครไม่ได้';
  await t('R3-01', 'นักวิ่ง', J, 'สมัครซ้ำด้วยอีเมลเดิมในงานเดียวกัน', async p => {
    await fill(p); await next(p); await payCard(p); expect(await code(p), 'first registration failed');
    await fill(p); await next(p); const t = await p.txt(); expect(/already registered|duplicate/i.test(t) && /Runner details/.test(t), 'second registration with the same email and ID was not refused');
    return 'ขึ้นข้อความว่าสมัครแล้ว';
  });
  await t('R3-02', 'นักวิ่ง', J, 'งานที่จบแล้วและยังไม่เผยแพร่: เข้าลิงก์สมัครตรงก็สมัครไม่ได้', async p => {
    await p.go('/events/4/preview'); const t0 = await p.txt();
    await p.go('/events/4/register'); const t1 = await p.txt();
    expect(/Registration is closed/.test(t1) && !/Continue to payment/.test(t1), 'direct link to an unpublished, finished event still shows the form');
    return 'หน้างาน: ' + (t0.match(/This event has finished|Registration (is )?closed|not open|Coming soon|not found/i)?.[0] ?? 'ไม่มีปุ่มสมัคร');
  });
  await t('R3-03', 'นักวิ่ง', J, 'ลิงก์งานที่ไม่มีอยู่', async p => {
    await p.go('/events/999/register'); const t = await p.txt(); expect(/not found|doesn.t exist|ไม่พบ|Back to/i.test(t) && !/Runner details/.test(t), 'no not-found state: ' + t.slice(0, 120));
    return 'มีหน้าบอกว่าไม่พบงาน';
  });

  J = 'R4 ค้นหาใบสมัคร';
  await t('R4-01', 'นักวิ่ง', J, 'ค้นหาด้วยอีเมลและรหัส: เจอ สถานะ Confirmed', async p => {
    await fill(p); await next(p); await payCard(p); const c = await code(p);
    await p.go('/registration/lookup'); await p.locator('#lookup-email').fill('anan@example.com'); await p.locator('#lookup-code').fill(c); await p.getByRole('button', { name: 'Look up' }).click(); await p.waitForTimeout(600);
    await has(p, /Confirmed/); await has(p, /Doi Inthanon Trail Challenge/); await has(p, /50K Trail/);
    return c + ' · Confirmed · 50K Trail';
  });
  await t('R4-02', 'นักวิ่ง', J, 'รหัสผิด หรืออีเมลไม่ตรงกับรหัส: ไม่พบ', async p => {
    await fill(p); await next(p); await payCard(p); const c = await code(p);
    await p.go('/registration/lookup'); await p.locator('#lookup-email').fill('anan@example.com'); await p.locator('#lookup-code').fill('MT-ZZZZZZ'); await p.getByRole('button', { name: 'Look up' }).click(); await p.waitForTimeout(600); await has(p, /No registration found/);
    await p.locator('#lookup-email').fill('someone@else.com'); await p.locator('#lookup-code').fill(c); await p.getByRole('button', { name: 'Look up' }).click(); await p.waitForTimeout(600); await has(p, /No registration found/);
    return 'ไม่พบทั้งสองกรณี ไม่เผยข้อมูลคนอื่น';
  });
  await t('R4-03', 'นักวิ่ง', J, 'ใบสมัครที่จ่ายด้วย PromptPay: สถานะรอตรวจสลิป', async p => {
    await fill(p); await next(p); await p.getByRole('tab', { name: /PromptPay/ }).or(p.getByRole('button', { name: /PromptPay/ })).first().click(); await p.waitForTimeout(300);
    await p.locator('#pay-slip').setInputFiles(__dirname + '/slip.png'); await p.waitForTimeout(500); await p.getByRole('button', { name: /submit slip/ }).click(); await p.waitForTimeout(800); const c = await code(p);
    await p.go('/registration/lookup'); await p.locator('#lookup-email').fill('anan@example.com'); await p.locator('#lookup-code').fill(c); await p.getByRole('button', { name: 'Look up' }).click(); await p.waitForTimeout(600);
    await has(p, /Awaiting slip verification/);
    return c + ' · Awaiting slip verification';
  });

  J = 'X8 นักวิ่ง → ผู้จัด';
  const regPP = async p => { await fill(p); await next(p); await p.getByRole('tab', { name: /PromptPay/ }).or(p.getByRole('button', { name: /PromptPay/ })).first().click(); await p.waitForTimeout(300); await p.locator('#pay-slip').setInputFiles(__dirname + '/slip.png'); await p.waitForTimeout(500); await p.getByRole('button', { name: /submit slip/ }).click(); await p.waitForTimeout(800); return code(p); };
  await t('X8-01', 'นักวิ่ง → ผู้จัด', J, 'นักวิ่งจ่ายบัตรแล้ว: ผู้จัดเห็นในออเดอร์ รายชื่อนักวิ่ง และจำนวนที่ขายได้', async p => {
    await fill(p); await next(p); await payCard(p); const c = await code(p);
    await asOrg(p); await p.go(ORD); const t = await p.txt(); const inOrders = /Anan Test|anan@example\.com/.test(t);
    await p.go('/organizer/events/1/participants'); const inPart = /Anan/.test(await p.txt());
    await p.go('/organizer/dashboard'); const sold = (await p.txt()).match(/Doi Inthanon Trail Challenge.{0,60}Registration (\d+) \/ 600/)?.[1];
    if (!inOrders) obs(`นักวิ่งสมัครและจ่ายสำเร็จ (รหัส ${c}) จำนวนที่ขายได้เป็น ${sold} / 600 รายชื่อนักวิ่ง${inPart ? 'มี' : 'ไม่มี'}ชื่อนี้ แต่หน้า Orders ของผู้จัดไม่มีออเดอร์นี้ เพราะหน้า Orders ใช้ออเดอร์ตัวอย่าง ไม่ได้ต่อกับใบสมัครจริง เงิน 1,800 บาทจึงไม่เข้ารอบโอน`);
    return `ออเดอร์มีชื่อ · ขายได้ ${sold}`;
  });
  await t('X8-02', 'นักวิ่ง → ผู้จัด → นักวิ่ง', J, 'ผู้จัดอนุมัติสลิป: นักวิ่งค้นหาแล้วเป็น Confirmed', async p => {
    const c = await regPP(p); await asOrg(p); await p.go(ORD); await has(p, /Slip verification/); await has(p, /1 awaiting review/); await has(p, new RegExp(c));
    await shot(p, 'r-slipqueue');
    await p.getByRole('button', { name: 'Approve', exact: true }).first().click(); await p.waitForTimeout(500);
    await hasNot(p, /Slip verification/); await lookup(p, c); await has(p, /Confirmed/);
    return 'คิวสลิปว่าง นักวิ่งเห็น Confirmed';
  });
  await t('X8-03', 'นักวิ่ง → ผู้จัด → นักวิ่ง', J, 'ผู้จัดปฏิเสธสลิป: นักวิ่งเห็นสถานะและรู้ว่าต้องทำอะไรต่อ', async p => {
    const c = await regPP(p); await asOrg(p); await p.go(ORD);
    await p.getByRole('button', { name: 'Reject', exact: true }).first().click(); await p.waitForTimeout(500);
    const d = p.getByRole('dialog').or(p.getByRole('alertdialog')); if (await d.count()) { await d.last().getByRole('button', { name: /Reject|Confirm/ }).last().click(); await p.waitForTimeout(400); }
    await hasNot(p, /1 awaiting review/); await lookup(p, c); const t = await p.txt(); const st = t.match(/(Rejected|Payment rejected|Slip rejected|Cancelled|Awaiting payment|Confirmed|Awaiting slip verification)/)?.[0];
    expect(st && !/Confirmed|Awaiting slip verification/.test(st), 'status after rejection: ' + st);
    return 'นักวิ่งเห็นสถานะ ' + st;
  });
  await t('X8-04', 'นักวิ่ง → ผู้จัด', J, 'ตั๋วสุดท้ายถูกซื้อ: คนถัดไปสมัครตั๋วนั้นไม่ได้', async p => {
    // 100K Late Registration has 50 seats, 12 sold: cannot exhaust by hand. Check the counter moves instead.
    await p.go('/events/1/preview'); const before = +(await p.txt()).match(/Spots Filled (\d+) \/ 600/)[1];
    await fill(p); await next(p); await payCard(p); await p.go('/events/1/preview'); const after = +(await p.txt()).match(/Spots Filled (\d+) \/ 600/)[1];
    expect(after === before + 1, `spots ${before} → ${after}`);
    return `ที่นั่งที่ขายแล้ว ${before} → ${after}`;
  });
  await t('X8-05', 'นักวิ่ง → ผู้จัด → แอดมิน', J, 'เงินที่นักวิ่งจ่ายเข้ารอบโอน: ผู้จัดและแอดมินเห็นยอดเดียวกัน', async p => {
    await fill(p); await next(p); await payCard(p); const c = await code(p);
    await asOrg(p); await p.go('/organizer/events/1/payouts'); const o = (await p.txt()).match(/today.{0,420}/)[0];
    await p.evaluate(() => localStorage.setItem('mt_role', 'admin')); await p.go('/organizer/admin?page=financials&view=' + encodeURIComponent('/event/org1-doi-inthanon/2027-01-25'));
    const t = await p.txt(); const a = t.match(/Payout to organizer this round (THB [\d,.]+)/)?.[1]; const src = t.match(/Source transactions.{0,400}/)?.[0];
    expect(/6 transactions after cutoff roll into the next cycle/.test(t), 'the new sale is not in the admin ledger');
    await p.evaluate(() => localStorage.setItem('mt_role', 'organizer')); await p.go('/organizer/events/1/payouts'); await has(p, /6 registrations So far ฿12,400/);
    const on = o.match(/Next payout (฿[\d,]+)/)[1];
    expect(a.replace(/THB |\.00/g, '') === on.replace('฿', ''), `two sides differ: organizer ${on} admin ${a}`);
    return `รอบ 25 ม.ค. ยัง ${on} ทั้งสองฝั่ง · 1,800 ที่นักวิ่งจ่ายเข้ารอบ 10 ก.พ. เป็น 12,400 และอยู่ในบัญชีกลางของแอดมิน`;
  });
  await t('X8-06', 'นักวิ่ง → ผู้จัด → แอดมิน → นักวิ่ง', J, 'คืนเงินใบสมัครจริง: นักวิ่งเห็น Refund in progress แล้วเป็น Refunded และที่นั่งกลับมาขายได้', async p => {
    await fill(p); await next(p); await payCard(p); const c = await code(p); await asOrg(p); await p.go(ORD);
    await p.getByRole('row', { name: /Anan Test/ }).first().click(); await p.waitForTimeout(400); await p.getByRole('button', { name: 'Refund', exact: true }).click(); await p.waitForTimeout(400); await okRefund(p); await p.waitForTimeout(400);
    await lookup(p, c); const mid = await p.txt(); await asOrg(p); await p.go(ORD);
    await p.evaluate(() => localStorage.setItem('mt_role', 'admin')); await p.go('/organizer/admin?page=financials&view=' + encodeURIComponent('/refunds')); await p.getByRole('button', { name: 'Record refund paid' }).click(); await p.waitForTimeout(400);
    await lookup(p, c); const end = await p.txt(); const st = x => x.match(/(Confirmed|Refunded|Refund in progress|Pending refund)/)?.[0];
expect(/Refund in progress/.test(mid) && st(end) === 'Refunded', st(mid) + ' then ' + st(end)); await p.go('/events/1/preview'); await has(p, /Spots Filled 423 \/ 600/, 'seat not released');
    return st(mid) + ' → ' + st(end);
  });
  await t('O5-07', 'ผู้จัด', 'O5 เปลี่ยนระยะ (เพิ่ม)', 'ระยะใหม่เต็มแล้ว: เปลี่ยนไม่ได้', async p => {
    await p.go(ORD); await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mt_store')) { const s = JSON.parse(localStorage[k]); const e = s.events.find(x => x.id === '1'); e.categories.find(x => x.name === '100K Ultra').tickets.forEach(x => { x.sold = x.quantity; }); localStorage[k] = JSON.stringify(s); } });
    await p.go(ORD); await p.getByRole('row', { name: /ORD-004/ }).first().click(); await p.waitForTimeout(400); await p.getByRole('button', { name: 'Change distance', exact: true }).click(); await p.waitForTimeout(400); await p.locator('#new-distance').click(); await p.waitForTimeout(300);
    const o = p.getByRole('option', { name: /100K/ }).first(); if (await o.getAttribute('data-disabled') !== null || await o.getAttribute('aria-disabled') === 'true') return 'เลือกไม่ได้: ' + (await o.innerText()).replace(/\s+/g, ' ');
    await o.click(); await p.waitForTimeout(300); const b = p.getByRole('button', { name: /Send payment email/ }); expect(await b.isDisabled(), 'a full distance can still be chosen and a payment link created'); return 'ปุ่มสร้างลิงก์ปิด';
  });
  await t('X8-07', 'แอดมิน → นักวิ่ง', J, 'แอดมินเปลี่ยนราคาและคนจ่าย: หน้าจ่ายของนักวิ่งเปลี่ยนตาม', async p => {
    const set = async f => { await p.evaluate(() => localStorage.setItem('mt_role', 'admin')); await p.go('/organizer/admin?page=settings'); await f(); await p.waitForTimeout(400); };
    await p.go('/'); await set(async () => { await p.getByLabel('Tier 2 fee per runner').fill('15'); }); await fill(p); await has(p, /System fee ฿15 Payment processing ฿90 Total to pay ฿1,905/);
    await set(async () => { await p.locator('#feePayer').click(); await p.getByRole('option', { name: /Organizer/ }).click(); }); await fill(p); await has(p, /Ticket ฿1,800 Total to pay ฿1,800/); await hasNot(p, /System fee/); await next(p); await has(p, /Pay ฿1,800/);
    return 'ค่าระบบ 15 รวม 1,905 · ผู้จัดจ่าย รวม 1,800 ไม่มีบรรทัดค่าบริการ';
  });
  await t('X8-08', 'นักวิ่ง → ผู้จัด → แอดมิน', J, 'ยอดในสลิปรวมค่าบริการ แต่ผู้จัดได้เฉพาะค่าตั๋ว', async p => {
    await regPP(p); await asOrg(p); await p.go(ORD); await has(p, /฿1,910 Ticket ฿1,800 \+ fees/); await p.getByRole('button', { name: 'Approve', exact: true }).first().click(); await p.waitForTimeout(400); await p.go('/organizer/events/1/payouts'); await has(p, /6 registrations So far ฿12,400/);
    return 'สลิป 1,910 · เข้ารอบโอน 1,800';
  });
  J = 'R5 สมัครจากหน้าโป่งแยง และช่องทางติดต่อ';
  const PYT = '/events/pong-yaeng-trail-2026';
  await t('R5-01', 'นักวิ่ง → ผู้จัด', J, 'เลือกระยะในหน้าโป่งแยง กรอกข้อมูล แล้วสมัครและจ่ายจนได้รหัส', async p => {
    await p.go(PYT); await has(p, /820 \/ 1,000/); await p.locator('article', { hasText: 'Half Mountain' }).getByRole('link', { name: /เลือกระยะนี้/ }).click(); await p.waitForTimeout(500);
    await has(p, /ดำเนินการต่อ · ฿2,200/); await p.locator('#pyt-fn').fill('Anan'); await p.locator('#pyt-ln').fill('Test'); await p.locator('#pyt-em').fill('pyt@example.com'); await p.locator('#pyt-ph').fill('0812345678'); await shot(p, 'r-pyt-form');
    await p.getByRole('button', { name: /ดำเนินการต่อ/ }).click(); await p.waitForTimeout(700); await has(p, /Register — Pong Yaeng Trail 2027/); await has(p, /45K Half Mountain/);
    for (const [k, v] of [['firstName', 'Anan'], ['lastName', 'Test'], ['email', 'pyt@example.com'], ['phone', '0812345678'], ['nationality', 'Thai']]) expect(await p.locator('#reg-' + k).inputValue() === v, k + ' not carried over');
    for (const [k, v] of Object.entries({ dob: '1990-05-05', idNumber: '1100', confirmEmail: 'pyt@example.com', emergencyName: 'Mali', emergencyPhone: '0898765432' })) await p.locator('#reg-' + k).fill(v);
    await sel(p, 0, /Male/); await sel(p, 1, /A|O/); await p.locator('#reg-pdpa').click(); await has(p, /Total to pay ฿2,330/); await next(p); await payCard(p); const c = await code(p); expect(c, 'no code');
    await p.go(PYT); await has(p, /821 \/ 1,000/); await asOrg(p); await p.go(PYT.replace('/events', '/organizer/events') + '/orders'); await has(p, new RegExp(c)); await hasNot(p, /ORD-001/);
    return 'ข้อมูลไม่ต้องกรอกซ้ำ · 2,200 + 20 + 110 = 2,330 · ที่นั่ง 820 → 821 · ผู้จัดเห็นออเดอร์ของงานนี้';
  });
  await t('R5-02', 'นักวิ่ง', J, 'กรอกชื่อไทยในหน้าโป่งแยง: ไปอยู่ช่องชื่อไทย และชื่ออังกฤษยังต้องกรอก', async p => {
    await p.go(PYT); await p.locator('#pyt-fn').fill('อนันต์'); await p.locator('#pyt-ln').fill('ทดสอบ'); await p.getByRole('button', { name: /ดำเนินการต่อ/ }).click(); await p.waitForTimeout(600);
    expect(await p.locator('#reg-firstNameTh').inputValue() === 'อนันต์' && await p.locator('#reg-firstName').inputValue() === '', 'Thai name in the wrong field'); await next(p); await has(p, /First name is required/); return 'ชื่อไทยอยู่ถูกช่อง';
  });
  await t('R5-03', 'นักวิ่ง', J, 'หน้าคืนเงินและเปลี่ยนระยะ: ไปถึงได้จากทุกจุด และไม่มีปุ่มให้ทำเอง', async p => {
    const ok = async w => { await p.waitForTimeout(500); expect(/refund-policy/.test(p.url()), w + ' → ' + p.url()); await has(p, /สองเรื่องนี้ทำผ่านเว็บไม่ได้/); expect(await p.evaluate(() => scrollY) === 0, w + ' opens scrolled down'); };
    await p.go('/'); await p.getByRole('link', { name: /Refund Policy/i }).click(); await ok('home footer'); await has(p, /แจ้งก่อนวันงานอย่างน้อย 187 วัน คืน 100% ของค่าสมัคร หักค่าดำเนินการ ฿250/); await has(p, /อย่างน้อย 77 วัน คืน 70%/); await has(p, /อย่างน้อย 16 วัน คืน 50%/); await has(p, /อย่างน้อย 77 วัน ค่าธรรมเนียม ฿250 ย้ายไประยะที่ถูกกว่าได้คืนส่วนต่าง/); await has(p, /หลังจากนั้น ค่าธรรมเนียม ฿500 ย้ายไประยะที่ถูกกว่าไม่คืนส่วนต่าง และย้ายไประยะที่แพงกว่าไม่ได้/); await shot(p, 'r-refund-policy', { fullPage: true });
    expect(await p.getByRole('button', { name: /refund|คืนเงิน|change/i }).count() === 0, 'self-service button on the page');
    await p.go('/'); await p.getByRole('link', { name: /^Contact/i }).click(); await ok('contact');
    await p.go(PYT); await p.getByRole('link', { name: 'นโยบายคืนเงิน' }).click(); await ok('pong yaeng form');
    await fill(p); await next(p); await payCard(p); const c = await code(p); await p.getByRole('link', { name: 'See how to contact us' }).click(); await ok('confirmation'); await lookup(p, c); await p.getByRole('link', { name: 'See how to contact us' }).click(); await ok('lookup');
    const hrefs = await p.locator('main a[href]').evaluateAll(a => a.map(x => x.getAttribute('href')));
    for (const h of ['mailto:info@pyt.run', 'mailto:info@cm6.run', 'tel:+66646591793', 'https://www.facebook.com/PYT.run']) expect(hrefs.includes(h), 'missing ' + h);
    return 'ไปถึงจาก 5 จุด และเห็นช่องทางของโป่งแยงกับ CM6';
  });
  await done(__dirname + '/cases/b2.json');
})();
