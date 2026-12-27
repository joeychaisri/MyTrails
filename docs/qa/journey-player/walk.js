// Walks every user journey in the real prototype and records one screenshot per step + where the next click lands.
const { page } = require('./lib.js'); const fs = require('fs'), OUT = __dirname + '/play/';
const J = []; let cur, p, n;
const wait = ms => p.waitForTimeout(ms || 350);
const as = async r => { if (!p.url().startsWith('http')) await p.go('/'); await p.evaluate(r => localStorage.setItem('mt_role', r), r); };
const go = async (r, u) => { await as(r === 'แอดมิน' ? 'admin' : 'organizer'); await p.go(u); };
const b = (name, exact = true) => p.getByRole('button', { name, exact }).first();
// step(side, caption, target?, opts): screenshot; ring drawn around `target` (the thing pressed or looked at next).
const step = async (side, text, target, o = {}) => {
  let box = null;
  if (target) { await target.scrollIntoViewIfNeeded().catch(() => {}); await wait(200); box = await target.boundingBox(); if (box) { const x = Math.max(4, box.x), y = Math.max(4, box.y); box = { x, y, width: Math.min(1276, box.x + box.width) - x, height: Math.min(896, box.y + box.height) - y }; } }
  const f = `${cur.id}-${++n}`; await p.screenshot({ path: OUT + 'img/' + f + '.png' });
  cur.steps.push({ side, text, img: f, box: box && [box.x / 1280, box.y / 900, box.width / 1280, box.height / 900].map(v => +v.toFixed(4)), ...(o.demo ? { demo: o.demo } : {}) });
  if (target && o.click !== false) { await target.click(); await wait(o.wait || 500); }
};
const journey = async (id, group, title, goal, o, fn) => {
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(id)) return;
  cur = { id, group, title, goal, status: o.status || 'full', missing: o.missing || [], steps: [] }; n = 0;
  if (fn) { p = await page('organizer'); try { await fn(); } catch (e) { cur.error = e.message.split('\n')[0]; console.log('ERR', id, 'after step', n, cur.error.slice(0, 200)); await p.screenshot({ path: OUT + 'ERR-' + id + '.png' }); } await p.context().close(); }
  J.push(cur); console.log(id, cur.steps.length, cur.status);
};
const R = 'นักวิ่ง', O = 'ผู้จัด', A = 'แอดมิน', X = 'ข้ามฝั่ง';
const opt = async (nth, name) => { await p.getByRole('combobox').nth(nth).click(); await wait(200); await p.getByRole('option', { name }).first().click(); await wait(200); };
const fillRunner = async () => { for (const [k, v] of Object.entries({ firstName: 'Anan', lastName: 'Srisuk', dob: '1990-05-05', nationality: 'Thai', idNumber: '1100700000001', phone: '0812345678', email: 'anan@example.com', confirmEmail: 'anan@example.com', emergencyName: 'Mali Srisuk', emergencyPhone: '0898765432' })) await p.locator('#reg-' + k).fill(v); await opt(1, /Male/); await opt(2, /A|O/); await opt(3, /^M$/); await p.locator('#reg-pdpa').click(); };
const pickTicket = async () => { await p.go('/events/1/register'); await opt(0, /50K Trail/); await p.locator('input[name=ticket][value=t5]').check(); };
const payCard = async () => { await p.getByPlaceholder('1234 1234 1234 1234').fill('4242424242424242'); await p.getByPlaceholder('MM/YY').fill('12/30'); await p.getByPlaceholder('CVC').fill('123'); for (const i of await p.locator('input').all()) if (await i.isVisible() && !(await i.inputValue())) await i.fill('ANAN SRISUK'); };
const register = async () => { await pickTicket(); await fillRunner(); await b('Continue to payment').click(); await wait(700); await payCard(); await p.getByRole('button', { name: /^Pay ฿/ }).click(); await wait(2400); return (await p.txt()).match(/MT-[A-Z0-9]{6}/)[0]; };
const row = re => p.getByRole('row', { name: re }).first();
const F = v => '/organizer/admin?page=financials' + (v ? '&view=' + encodeURIComponent(v) : ''), CY = F('/event/org1-doi-inthanon/2027-01-25');
const ORD = '/organizer/events/1/orders', PAY = '/organizer/events/1/payouts', AP = '/organizer/admin?page=approvals';
const dlgBtn = re => p.getByRole('dialog').or(p.getByRole('alertdialog')).last().getByRole('button', { name: re }).last();
const cardMenu = t => p.locator('div', { has: p.getByRole('heading', { name: t }) }).filter({ has: p.locator('[aria-haspopup=menu]') }).last().locator('[aria-haspopup=menu]').last();
const wiz = async title => { await p.getByPlaceholder('Doi Inthanon Trail Challenge').fill(title); await opt(0, 'Chiang Mai'); await p.locator('input[type=date]').nth(0).fill('2027-11-20'); await p.locator('input[type=date]').nth(1).fill('2027-11-21'); };
const wiz2 = async () => { await p.getByPlaceholder('100K Ultra').fill('30K Trail'); await p.locator('input[type=time]').first().fill('06:00'); await p.getByPlaceholder('100', { exact: true }).fill('30'); };
const wiz3 = async () => { await b('Add Price Tier').click(); await wait(200); await p.getByPlaceholder(/Tier name/).fill('Regular'); await p.getByPlaceholder('Price (THB)').fill('1000'); await p.getByPlaceholder('Quantity').fill('100'); };
const createEvent = async title => { await p.go('/organizer/events/new'); await wiz(title); await b('Next').click(); await wiz2(); await b('Next').click(); await wiz3(); await b('Next').click(); await b('Next').click(); await wait(); };
const openPayment = async () => { await p.getByRole('button', { name: /Trail Events|^T$/ }).first().click(); await wait(300); };
(async () => {
  // ---------- Runner
  await journey('r1', R, 'หางานและดูรายละเอียด', 'เจองานที่สนใจและเลือกระยะได้', {}, async () => {
    await p.go('/'); await step(R, 'เปิดหน้าแรก เห็นวิดีโอและปุ่มดูงานทั้งหมด', b('Browse Races'), { wait: 1200 });
    await step(R, 'กรองเฉพาะภาคเหนือ', b('North')); await step(R, 'สลับเป็นปฏิทินเพื่อดูตามวันที่', b('Calendar'), { wait: 800 }); await step(R, 'เห็นว่างานไหนจัดวันไหน กดกลับเป็นตาราง', b('Grid'));
    await step(R, 'กดงานที่สนใจ', b('Register'), { wait: 900 }); await step(R, 'หน้างาน: อ่านรายละเอียดและเลือกระยะ 50K', p.getByText('50K Trail', { exact: true }).first()); await step(R, 'ระยะ ความสูง และเวลาตัดตัวเปลี่ยนตามระยะที่เลือก');
  });
  await journey('r2', R, 'สมัครและจ่ายด้วยบัตร', 'ได้รหัสยืนยันการสมัคร', { status: 'partial', missing: ['ยังไม่มีช่องใส่โค้ดส่วนลด'] }, async () => {
    await pickTicket(); await step(R, 'เลือกระยะและตั๋ว ตั๋วที่เต็มแล้วเลือกไม่ได้', p.locator('label', { has: p.locator('input[value=t5]') }), { click: false });
    await fillRunner(); await step(R, 'กรอกข้อมูลนักวิ่ง ผู้ติดต่อฉุกเฉิน และยินยอม PDPA', b('Continue to payment'), { wait: 800 });
    await payCard(); await step(R, 'เห็นค่าตั๋ว ค่าบริการ และยอดรวม แล้วกรอกบัตร ระบบกันที่นั่งไว้ 15 นาที', p.getByRole('button', { name: /^Pay ฿/ }), { wait: 2500 }); await step(R, 'จ่ายสำเร็จ ได้รหัสยืนยัน MT-');
  });
  await journey('r3', R, 'จ่ายด้วย PromptPay และแนบสลิป', 'ส่งสลิปให้ผู้จัดตรวจ', {}, async () => {
    await pickTicket(); await fillRunner(); await b('Continue to payment').click(); await wait(700);
    await step(R, 'เลือกแท็บ PromptPay', p.getByRole('tab', { name: /PromptPay/ })); await step(R, 'สแกนจ่าย แล้วแนบสลิป', p.locator('#pay-slip'), { click: false });
    await p.locator('#pay-slip').setInputFiles(__dirname + '/slip.png'); await wait(500); await step(R, 'เห็นตัวอย่างสลิป กดส่ง', p.getByRole('button', { name: /submit slip/ }), { wait: 800 }); await step(R, 'ได้รหัสแล้ว รอผู้จัดตรวจสลิป');
  });
  await journey('r4', R, 'ค้นหาใบสมัครและดูสถานะ', 'รู้สถานะการสมัครโดยไม่ต้องมีบัญชี', {}, async () => {
    const c = await register(); await p.go('/registration/lookup'); await p.locator('#lookup-email').fill('anan@example.com'); await p.locator('#lookup-code').fill(c);
    await step(R, 'กรอกอีเมลและรหัสที่ได้ตอนสมัคร', b('Look up'), { wait: 700 }); await step(R, 'เห็นสถานะ งาน ระยะ และยอดที่จ่าย');
  });
  await journey('r5', R, 'สมัครจากหน้าโป่งแยง', 'ข้อมูลที่กรอกไปต่อที่หน้าสมัครได้เลย', {}, async () => {
    await p.go('/events/pong-yaeng-trail-2026'); await step(R, 'เลือกระยะ 45K ในหน้างาน', p.locator('article', { hasText: 'Half Mountain' }).getByRole('link', { name: /เลือกระยะนี้/ }), { wait: 900 });
    await p.locator('#pyt-fn').fill('Anan'); await p.locator('#pyt-ln').fill('Srisuk'); await p.locator('#pyt-em').fill('anan@example.com'); await p.locator('#pyt-ph').fill('0812345678'); await step(R, 'กรอกข้อมูลพื้นฐาน ราคาเปลี่ยนตามระยะ', p.getByRole('button', { name: /ดำเนินการต่อ/ }), { wait: 900 });
    await step(R, 'หน้าสมัครเปิดพร้อมระยะ ข้อมูลที่กรอกแล้ว และยอดรวม'); for (const [k, v] of Object.entries({ dob: '1990-05-05', idNumber: '1100', confirmEmail: 'anan@example.com', emergencyName: 'Mali', emergencyPhone: '0898765432' })) await p.locator('#reg-' + k).fill(v); await opt(0, /Male/); await opt(1, /A|O/); await p.locator('#reg-pdpa').click();
    await step(R, 'กรอกส่วนที่เหลือ', b('Continue to payment'), { wait: 800 }); await payCard(); await step(R, 'จ่ายเงิน', p.getByRole('button', { name: /^Pay ฿/ }), { wait: 2500 }); await step(R, 'ได้รหัสยืนยัน');
  });
  await journey('r6', R, 'ขอคืนเงินหรือเปลี่ยนระยะ', 'รู้ว่าต้องติดต่อที่ไหนและเตรียมอะไร', { status: 'partial', missing: ['ช่องทางติดต่อจริง (LINE อีเมล หรือเบอร์โทร) รอใส่'] }, async () => {
    const c = await register(); await p.go('/registration/lookup'); await p.locator('#lookup-email').fill('anan@example.com'); await p.locator('#lookup-code').fill(c); await b('Look up').click(); await wait(600);
    await step(R, 'หน้าใบสมัครบอกว่าทำผ่านเว็บไม่ได้ กดดูวิธีติดต่อ', p.getByRole('link', { name: 'See how to contact us' }), { wait: 700 }); await step(R, 'ช่องทางติดต่อและสิ่งที่ต้องเตรียม', p.getByRole('heading', { name: /Contact us/ }), { click: false }); await step(R, 'เงื่อนไขคืนเงินและเปลี่ยนระยะ', p.getByRole('heading', { name: /Distance changes/ }), { click: false });
  });
  // ---------- Organizer
  await journey('o1', O, 'เข้าสู่ระบบและดูหน้าแรก', 'เห็นงานทั้งหมดและเรื่องที่ต้องทำ', { status: 'partial', missing: ['หน้าลืมรหัสผ่าน และข้อความเมื่อใส่รหัสผิด'] }, async () => {
    await p.go('/organizer/login'); await p.locator('#login-email').fill('somchai@trailevents.co.th'); await p.locator('#login-password').fill('password'); await step(O, 'กรอกอีเมลและรหัสผ่าน', b('Log In'), { wait: 1600 });
    await step(O, 'หน้าแรก: สรุปยอดและงานทุกสถานะ', p.getByRole('tab', { name: /Action Needed/ })); await step(O, 'แท็บ Action Needed แสดงงานที่ต้องแก้', b('Notifications')); await step(O, 'แจ้งเตือนรวมเรื่องเงิน คืนเงิน และผลตรวจงาน');
  });
  await journey('o2', O, 'สร้างและส่งงานเข้าตรวจ', 'งานเข้าคิวแอดมิน', { status: 'partial', missing: ['อัปโหลดรูปหน้าปกงาน'] }, async () => {
    await p.go('/organizer/dashboard'); await step(O, 'กดสร้างงานใหม่', b('Create New Event'), { wait: 700 }); await wiz('Mae Rim Forest Trail'); await step(O, 'ขั้น 1 ข้อมูลงาน จังหวัด และวันที่', b('Next')); await wiz2(); await step(O, 'ขั้น 2 ตั้งระยะ เวลาเริ่ม และไฟล์เส้นทาง', b('Next')); await wiz3(); await step(O, 'ขั้น 3 ตั้งราคาตั๋วและจำนวนที่นั่ง', b('Next')); await step(O, 'ขั้น 4 เผยแพร่ทันทีหรือตั้งเวลา', b('Next')); await step(O, 'ขั้น 5 ตรวจค่าบริการต่อหัวและยอดที่จะได้รับ', b('Submit for Review'), { wait: 500 }); await step(O, 'ส่งแล้ว รอแอดมินตรวจ');
  });
  await journey('o3', O, 'แก้งานที่ถูกขอให้แก้', 'ส่งงานกลับเข้าตรวจ', {}, async () => {
    await p.go('/organizer/dashboard'); await b('Notifications').click(); await wait(); await step(O, 'แจ้งเตือนบอกว่างานถูกขอให้แก้', p.getByRole('menuitem', { name: /Changes requested/ }), { wait: 800 }); await step(O, 'เห็นเหตุผลจากแอดมินบนหน้าแก้งาน', p.getByText(/missing ticket prices/), { click: false }); for (let i = 0; i < 4; i++) { await b('Next').click(); await wait(200); } await step(O, 'แก้แล้วกดส่งใหม่', p.getByRole('button', { name: /Resubmit for Review/ })); await step(O, 'งานกลับเข้าคิวตรวจ');
  });
  await journey('o4', O, 'ตรวจออเดอร์และสลิป', 'ยืนยันเงินที่เข้ามา', { status: 'partial', missing: ['หน้าออกใบเสร็จและใบกำกับภาษี (ปุ่มมีแล้วแต่กดไม่มีผล)'] }, async () => {
    await pickTicket(); await fillRunner(); await b('Continue to payment').click(); await wait(700); await p.getByRole('tab', { name: /PromptPay/ }).click(); await p.locator('#pay-slip').setInputFiles(__dirname + '/slip.png'); await wait(400); await p.getByRole('button', { name: /submit slip/ }).click(); await wait(700);
    await go(O, ORD); await step(O, 'มีสลิป PromptPay รอตรวจอยู่ด้านบน กดอนุมัติ', b('Approve')); await step(O, 'คิวสลิปว่าง ออเดอร์เปลี่ยนเป็นชำระแล้ว', p.getByRole('tab', { name: 'Issues' })); await step(O, 'ดูเฉพาะออเดอร์ที่มีปัญหา', row(/ORD-008/)); await step(O, 'เปิดออเดอร์ เห็นข้อมูลและประวัติครบ');
  });
  await journey('o5', O, 'คืนเงินให้นักวิ่ง', 'ส่งต่อให้แอดมินจ่าย และยอดโอนถูก', { status: 'partial', missing: ['คืนเงินทุกคนพร้อมกันเมื่อยกเลิกงาน'] }, async () => {
    await go(O, ORD); await step(O, 'นักวิ่งติดต่อมาแล้ว เปิดออเดอร์', row(/ORD-001/)); await step(O, 'กด Refund', b('Refund')); await step(O, 'เลือกยอดคืนตามนโยบาย เต็มจำนวน หรือกำหนดเอง', p.getByText(/^Policy · \d+%$/).first(), { click: false }); await fillPayTo(p); await step(O, 'กรอกบัญชีที่นักวิ่งแจ้ง ระบบบอกว่าเงินหักจากรอบไหน', b('Approve refund')); await step(O, 'รอแอดมินจ่าย ยกเลิกได้จนกว่าจะจ่าย');
  });
  await journey('o6', O, 'เปลี่ยนระยะให้นักวิ่ง', 'เก็บส่วนต่างแล้วระยะเปลี่ยน', {}, async () => {
    await go(O, ORD); await step(O, 'นักวิ่งติดต่อมาแล้ว เปิดออเดอร์', row(/ORD-004/)); await step(O, 'กด Change distance', b('Change distance')); await p.locator('#new-distance').click(); await p.getByRole('option', { name: /100K/ }).first().click(); await wait(); await step(O, 'เห็นส่วนต่างและอีเมลที่จะส่ง กดส่ง', b('Send payment email')); await step(O, 'นักวิ่งโอนและส่งสลิปกลับมา กดบันทึกรับเงิน', b('Record payment received')); await step(O, 'ระยะและยอดในออเดอร์เปลี่ยน');
  });
  await journey('o7', O, 'ดูเงินที่จะได้รับ', 'รู้ว่าได้เท่าไร วันไหน', {}, async () => {
    await go(O, PAY); await step(O, 'ยอดรอบถัดไป ยอดที่โอนแล้ว และบัญชีรับเงิน'); await step(O, 'เปิดรอบที่กำลังเก็บยอด', p.getByRole('button', { name: /Pays on 10 Feb/ })); await step(O, 'เปิดรอบที่โอนแล้ว', p.getByRole('button', { name: /Paid on 10 Jan/ })); await step(O, 'เห็นยอดขาย ยอดโอน และเลขอ้างอิงธนาคาร');
  });
  await journey('o8', O, 'ตั้งและเปลี่ยนบัญชีรับเงิน', 'เงินเข้าบัญชีใหม่หลังแอดมินยืนยัน', {}, async () => {
    await p.go('/organizer/dashboard'); await openPayment(); await step(O, 'เปิดเมนูบัญชี เลือก Payment', p.getByRole('menuitem', { name: 'Payment' })); await p.locator('#account-number').fill('111-2-33355-12'); await step(O, 'แก้เลขบัญชี แล้วบันทึก', b('Save Changes')); await go(O, PAY); await step(O, 'การโอนพักไว้จนกว่าแอดมินยืนยันบัญชีใหม่', p.getByText(/payouts pause until/), { click: false });
  });
  await journey('o9', O, 'สร้างโค้ดส่วนลด', 'มีโค้ดให้นักวิ่งใช้', { status: 'partial', missing: ['นักวิ่งยังใส่โค้ดตอนจ่ายไม่ได้', 'โค้ดที่สร้างหายเมื่อโหลดหน้าใหม่'] }, async () => {
    await go(O, '/organizer/events/1/promotions'); await step(O, 'รายการโค้ดและยอดที่ใช้ไป', b('Create Code')); const i = p.getByRole('dialog').locator('input'); await i.nth(0).fill('NEWYEAR27'); await i.nth(1).fill('10'); await i.nth(2).fill('50'); await i.nth(3).fill('2027-03-31'); await step(O, 'ตั้งส่วนลด จำนวนครั้ง และวันหมดอายุ', dlgBtn('Create Code')); await step(O, 'โค้ดใหม่ใช้งานได้', row(/NEWYEAR27/), { click: false });
  });
  await journey('o10', O, 'จัดการนักวิ่งและเลข BIB', 'นักวิ่งทุกคนมีข้อมูลถูกและมีเลข', { status: 'partial', missing: ['นำเข้าไฟล์ BIB แล้วยังไม่ได้ใช้เลขจากไฟล์จริง'] }, async () => {
    await go(O, '/organizer/events/1/participants'); await step(O, 'ค้นหาและกรองรายชื่อนักวิ่ง', row(/Somchai Jaidee/).locator('button').last()); await step(O, 'แก้ข้อมูลนักวิ่ง ระยะแก้ตรงนี้ไม่ได้เพราะเกี่ยวกับเงิน', b('Cancel')); await go(O, '/organizer/events/1/bib'); await step(O, 'กดเลขของคนที่ยังเป็น TBA', b('TBA')); await p.locator('table input').first().fill('900'); await step(O, 'พิมพ์เลข BIB แล้วกด Enter', p.locator('table input').first(), { click: false }); await p.keyboard.press('Enter'); await wait(); await step(O, 'จำนวนที่กำหนดแล้วเพิ่มขึ้น เลขซ้ำระบบไม่รับ');
  });
  await journey('o11', O, 'ส่งข้อความถึงนักวิ่ง', 'นักวิ่งได้รับข่าวจากผู้จัด', {}, async () => {
    await go(O, '/organizer/events/1/broadcast'); await p.getByPlaceholder('Important Race Day Information').fill('Race day update'); await p.getByPlaceholder('Write your message here...').fill('Start time is now 05:30.'); await step(O, 'เลือกกลุ่มผู้รับ เขียนข้อความ', b('Send Email')); await step(O, 'ยืนยันจำนวนผู้รับก่อนส่ง', b('Send now')); await step(O, 'ส่งแล้ว');
  });
  // ---------- Admin
  await journey('a1', A, 'ตรวจและอนุมัติงาน', 'งานขึ้นหน้านักวิ่ง', {}, async () => {
    await go(A, AP); await step(A, 'คิวงานที่รอตรวจ', b('Review')); await step(A, 'อ่านข้อมูลงาน ระยะ ตั๋ว และผู้จัด'); await step(A, 'ดูค่าบริการที่ประเมินไว้ ปรับราคาเฉพาะงานนี้ได้', p.getByText('Service fees (estimate)').first(), { click: false }); await step(A, 'กดอนุมัติ', b('Approve'), { wait: 700 }); await step(A, 'งานย้ายไปแท็บ Live');
  });
  await journey('a2', A, 'ขอให้ผู้จัดแก้งาน', 'ผู้จัดรู้ว่าต้องแก้อะไร', {}, async () => {
    await go(A, '/organizer/admin/review/2'); await step(A, 'เปิดงานที่ข้อมูลไม่ครบ', b('Request Changes')); await p.getByRole('dialog').locator('textarea').fill('ขอไฟล์เส้นทาง GPX และเวลาตัดตัวของแต่ละจุด'); await step(A, 'เขียนเหตุผล ไม่เขียนส่งไม่ได้', b('Send Back to Organizer')); await step(A, 'งานออกจากคิว รอผู้จัดแก้');
  });
  await journey('a3', A, 'โอนเงินให้ผู้จัดตามรอบ', 'ผู้จัดได้เงินและมีหลักฐาน', {}, async () => {
    await go(A, F()); await step(A, 'คิวโอนรอบ 25 ม.ค. ยอดที่ต้องโอนรวมทุกงาน'); await step(A, 'เปิดงานหนึ่งงาน', row(/Doi Inthanon Trail Challenge/)); await step(A, 'ตรวจว่ายอดคิดมาอย่างไร แล้วอนุมัติ', p.getByRole('button', { name: /^Approve payout/ })); await step(A, 'ยืนยันยอดและบัญชีปลายทาง', b('Confirm')); await step(A, 'โอนในแอปธนาคาร แล้วกรอกเลขอ้างอิงกับสลิป', b('Record confirmed transfer')); await b('Confirm').click(); await wait(500); await step(A, 'บันทึกว่าโอนแล้ว', p.getByRole('button', { name: /View organizer statement/ }), { wait: 700 }); await step(A, 'ใบแจ้งยอดของผู้จัดสร้างให้อัตโนมัติ');
  });
  await journey('a4', A, 'โอนหลายงานพร้อมกัน', 'โอนทั้งรอบด้วยไฟล์เดียว', {}, async () => {
    await go(A, F()); const ap = p.getByRole('button', { name: /^Approve \d+$/ }); await step(A, 'อนุมัติทุกงานที่ไม่มีปัญหาในครั้งเดียว', ap); await step(A, 'ยืนยัน งานที่มีปัญหาจะไม่ถูกรวม', b('Confirm')); await step(A, 'ดาวน์โหลดไฟล์ธนาคารไปอัปโหลดโอน', b('Bank file')); await step(A, 'กลับมาบันทึกว่าโอนครบ', b('Record transfers')); await b('Confirm').click(); await wait(500); await step(A, 'ทุกงานเป็น Paid');
  });
  await journey('a5', A, 'แก้ปัญหาก่อนโอน', 'เคลียร์สิ่งที่กั้นการโอน', {}, async () => {
    await go(A, F('/exceptions')); await step(A, 'รายการปัญหาทั้งหมด แยกว่าอันไหนกั้นการโอน'); await step(A, 'ธนาคารตีกลับ: กดโอนซ้ำ', b('Retry transfer')); await b('Confirm').click(); await wait(400); await step(A, 'บัญชีใหม่: ตรวจแล้วกดยืนยัน', b('Mark account verified')); await b('Confirm').click(); await wait(400); await step(A, 'เงินเข้าไม่มีชื่อ: จับคู่กับใบสมัคร', p.getByRole('button', { name: /Match to registration/ })); await b('Confirm').click(); await wait(400); await step(A, 'เหลือเฉพาะเรื่องที่ต้องรอผู้จัด');
  });
  await journey('a6', A, 'จ่ายเงินคืนนักวิ่ง', 'นักวิ่งได้เงิน รอบโอนเดินต่อได้', {}, async () => {
    await go(O, ORD); await row(/ORD-001/).click(); await wait(); await b('Refund').click(); await wait(); await okRefund(p); await wait();
    await go(A, CY); await step(A, 'รอบโอนถูกกันไว้ เพราะมีเงินคืนที่ยังไม่จ่าย', p.getByRole('button', { name: 'Open runner refunds' })); await step(A, 'โอนเข้าบัญชีของนักวิ่ง แล้วกดบันทึก', b('Record refund paid')); await step(A, 'ย้ายไปรายการที่จ่ายแล้ว รอบโอนอนุมัติได้ตามปกติ');
  });
  await journey('a7', A, 'ตามเงินที่ผู้จัดต้องส่งคืน', 'ยอดค้างเป็นศูนย์', {}, async () => {
    await go(A, F('/repayments')); await step(A, 'งานที่คืนเงินนักวิ่งมากกว่าเงินที่ถืออยู่'); const r = row(/Kanchanaburi/); await r.locator('input').fill('60000'); await step(A, 'ผู้จัดโอนมาแล้ว กรอกยอดและบันทึก', r.getByRole('button', { name: 'Record repayment' })); await b('Confirm').click(); await wait(500); await step(A, 'งานนี้ไม่มียอดค้างแล้ว');
  });
  await journey('a8', A, 'ตั้งราคาและวันโอน', 'ราคาใหม่มีผลทุกหน้า', {}, async () => {
    await go(A, '/organizer/admin?page=settings'); await step(A, 'ค่าระบบต่อหัว: 1–300 คน 25 บาท เกินนั้น 20 บาท', p.getByLabel('Tier 2 fee per runner'), { click: false }); await p.getByLabel('Tier 2 fee per runner').fill('15'); await wait(); await step(A, 'แก้ราคา ตัวอย่างยอดเปลี่ยนทันที', p.getByText(/600 runners/).first(), { click: false }); await step(A, 'เลือกว่าใครเป็นคนจ่ายค่าบริการ', p.locator('#feePayer'), { click: false }); await step(A, 'ตั้งวันโอน 10 และ 25', p.locator('#payoutDayA'), { click: false });
  });
  await journey('a9', A, 'จัดการบัญชีผู้จัด', 'ผู้จัดเข้าระบบได้หรือถูกระงับ', {}, async () => {
    await go(A, '/organizer/admin?page=users'); await step(A, 'รายชื่อผู้จัดทั้งหมด', b('Create New Organizer')); const d = p.getByRole('dialog'); await d.locator('input').nth(0).fill('Mae Rim Runners'); await d.locator('input[type=email]').fill('hello@maerim.run'); await p.getByTitle('Generate a strong password').click(); await wait(); await step(A, 'กรอกข้อมูลและสร้างรหัสชั่วคราว', b('Create Account')); await step(A, 'ระงับบัญชีที่มีปัญหา', row(/Gulf Coast/).locator('button').last()); await step(A, 'ยืนยันการระงับ', dlgBtn(/Confirm/)); await step(A, 'บัญชีเป็น Suspended เข้าหน้าผู้จัดไม่ได้', row(/Gulf Coast/), { click: false });
  });
  await journey('a10', A, 'ถอดงานฉุกเฉิน', 'นักวิ่งไม่เห็นงานนั้น', {}, async () => {
    await go(A, AP); await p.getByText(/Live Events \(/).click(); await wait(); await step(A, 'แท็บ Live กด Force Unpublish', row(/Chiang Rai Highland Ultra/).getByRole('button', { name: 'Force Unpublish' })); const ta = p.getByRole('dialog').or(p.getByRole('alertdialog')).last().locator('textarea'); if (await ta.count()) await ta.fill('เส้นทางปิดเพราะไฟป่า'); await step(A, 'ยืนยันการถอดงาน', dlgBtn(/Unpublish|Confirm/)); await step(A, 'งานหายจากแท็บ Live และหน้านักวิ่ง');
  });
  await journey('a11', A, 'ปิดบัญชีงานหลังจบงาน', 'ไม่มีเงินค้างในงานนั้น', {}, async () => {
    await go(A, F('/closing')); await step(A, 'เลือกงานที่พร้อมปิด', p.getByRole('button', { name: /Koh Chang Coastal Run/ })); await step(A, 'รายการตรวจครบทุกข้อ กดปิดบัญชี', b('Close event account')); await b('Confirm').click(); await wait(500); await step(A, 'ปิดบัญชีแล้ว');
  });
  // ---------- Cross
  await journey('x1', X, 'งานใหม่ ตั้งแต่สร้างจนเปิดรับสมัคร', 'ผู้จัด → แอดมิน → นักวิ่ง', { status: 'partial', missing: ['อัปโหลดรูปหน้าปกงาน'] }, async () => {
    await createEvent('Mae Rim Forest Trail'); await step(O, 'ผู้จัดกรอกครบและส่งงาน', b('Submit for Review'), { wait: 2600 }); await go(A, AP); await step(A, 'งานเข้าคิวแอดมิน', row(/Mae Rim/).getByRole('button', { name: 'Review' }), { wait: 700 }); await step(A, 'แอดมินตรวจแล้วอนุมัติ', b('Approve'), { wait: 700 }); await p.go('/'); await step(R, 'งานขึ้นหน้าแรกของนักวิ่ง', p.getByText('Mae Rim Forest Trail').first(), { wait: 900 }); await step(R, 'นักวิ่งเปิดหน้างานและสมัครได้'); await go(O, '/organizer/dashboard'); await b('Notifications').click(); await wait(); await step(O, 'ผู้จัดได้แจ้งเตือนว่างานเผยแพร่แล้ว', p.getByRole('menuitem', { name: /your event is live/ }), { click: false });
  });
  await journey('x2', X, 'เงินหนึ่งก้อน จากนักวิ่งถึงผู้จัด', 'นักวิ่งจ่าย → ผู้จัดเห็น → แอดมินโอน', {}, async () => {
    await pickTicket(); await fillRunner(); await b('Continue to payment').click(); await wait(700); await payCard(); await step(R, 'นักวิ่งจ่าย 1,910 บาท คือค่าตั๋ว 1,800 กับค่าบริการ 110', p.getByRole('button', { name: /^Pay ฿/ }), { wait: 2500 }); await step(R, 'ได้รหัสยืนยัน'); await go(O, ORD); await step(O, 'ผู้จัดเห็นออเดอร์ใหม่', row(/Anan Srisuk/), { click: false }); await go(O, PAY); await step(O, 'เงินเข้ารอบ 10 ก.พ. ที่กำลังเก็บยอด', p.getByRole('button', { name: /Pays on 10 Feb/ })); await go(A, CY); await step(A, 'แอดมินอนุมัติรอบ 25 ม.ค.', p.getByRole('button', { name: /^Approve payout/ })); await b('Confirm').click(); await wait(500); await step(A, 'โอนแล้วบันทึกเลขอ้างอิง', b('Record confirmed transfer')); await b('Confirm').click(); await wait(500); await go(O, PAY); await step(O, 'ผู้จัดเห็นว่าโอนแล้ว ยอดสะสมเพิ่มขึ้น');
  });
  await journey('x3', X, 'คืนเงินครบวงจร', 'นักวิ่งติดต่อมา → ผู้จัดอนุมัติ → แอดมินจ่าย → นักวิ่งเห็นผล', { status: 'partial', missing: ['ช่องทางติดต่อจริง (LINE อีเมล หรือเบอร์โทร) รอใส่'] }, async () => {
    const c = await register(); await p.go('/refund-policy'); await step(R, 'นักวิ่งดูช่องทางและติดต่อเข้ามา', p.getByRole('heading', { name: /Contact us/ }), { click: false }); await go(O, ORD); await row(/Anan Srisuk/).click(); await wait(); await b('Refund').click(); await wait(500); await fillPayTo(p); await step(O, 'ผู้จัดเลือกยอดคืนและกรอกบัญชีของนักวิ่ง', b('Approve refund'));
    const look = async () => { await p.go('/registration/lookup'); await p.locator('#lookup-email').fill('anan@example.com'); await p.locator('#lookup-code').fill(c); await b('Look up').click(); await wait(600); }; await look(); await step(R, 'นักวิ่งเห็น Refund in progress', p.getByText('Refund in progress'), { click: false }); await go(A, F('/refunds')); await step(A, 'แอดมินโอนคืนแล้วบันทึก', b('Record refund paid')); await look(); await step(R, 'นักวิ่งเห็น Refunded', p.getByText('Refunded', { exact: true }), { click: false }); await go(O, PAY); await step(O, 'ยอดรอบถัดไปของผู้จัดหักเงินคืนแล้ว', p.getByRole('button', { name: /Pays on 10 Feb/ }));
  });
  const f = OUT + 'journeys.json'; const old = process.env.ONLY && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : []; const m = new Map(old.map(j => [j.id, j])); for (const j of J) m.set(j.id, j); fs.writeFileSync(f, JSON.stringify([...m.values()], null, 1));
  console.log('steps', J.reduce((s, j) => s + j.steps.length, 0), 'errors', J.filter(j => j.error).length); process.exit(0);
})();
