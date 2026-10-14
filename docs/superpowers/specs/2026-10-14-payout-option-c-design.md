# Option C — Scheduled payouts after registration fees

วันที่: 14 ต.ค. 2026 (เวลาไทย)

## Intent and scope

Joey ต้องการเพิ่มเดโม C ให้เลือกเทียบกับ A/B ใน Admin Financials โดยอิงข้อมูลที่คุยกับ Runlah: ค่าบริการ 15 บาท/คน ขั้นต่ำ 500 คน และทยอยโอนเดือนละครั้งตามวันที่ 7 หรือ 22 หลังหักค่าบริการ ไม่มีการกันเงินสำรองในเส้นทางปกติของเดโม C

ผลลัพธ์ต้องเดินได้ตั้งแต่ตั้งรอบ ตัดยอด ตรวจคำนวณ อนุมัติ บันทึกโอน ออกใบสรุป ไปจนปิดบัญชีงาน และมีเส้นทางสำหรับงวดที่เงินไม่พอค่าบริการ ผู้สมัครเพิ่ม เงินคืนหลังจ่ายแล้ว และโอนล้มเหลว

ผู้ใช้อนุมัติให้วางแผนจากข้อเสนอในแชทแล้ว เอกสารนี้กำหนดรายละเอียดเดโมสำหรับแผนดำเนินงาน ไม่ถือเป็นการเลือกนโยบายจ่ายเงินจริงของ MyTrails

## Evidence and demo assumptions

ต้นทางหลักเพียงชุดเดียว:
`/home/joey/file/clients/odds/2026-10-05-mytrails-competitor-mystery-shop/runlah-registration-payout-2026-10-14.md`

| เรื่อง | ข้อมูลที่ Joey ได้รับแจ้ง | กติกาที่ใช้เดินเดโม |
|---|---|---|
| ค่าบริการ | 15 บาท/คน ขั้นต่ำ 500 คน ไม่ใช่เพดาน | ใช้ตรงตามข้อมูล |
| ฐานจำนวนคน | ยังไม่ได้ยืนยัน | นับ registration ที่เคยชำระสำเร็จสะสมถึง cutoff; registration เดียวไม่นับซ้ำ และการคืนเงินไม่ลดค่าบริการในเดโม |
| รอบโอน | เดือนละครั้ง เลือก 7 หรือ 22 | เลือกรอบต่อลูกค้า/อีเวนต์ ก่อนสร้างงวดแรก |
| ตัดยอดรอบ 7 | Joey เล่าว่าวันที่ 30 เดือนก่อนหน้า | ใช้สิ้นเดือนก่อนหน้าเป็นสมมติฐานเดโม รวมวันที่ 31 และกุมภาพันธ์ |
| ตัดยอดรอบ 22 | วันที่ 15 เดือนเดียวกัน | สิ้นวันที่ 15 เวลาไทย |
| วันหยุด | ยังไม่ได้ยืนยัน | ใช้วันที่ปฏิทิน ไม่เลื่อนวันหยุดในเดโม |
| ค่าบริการงวดแรกไม่พอ | Joey สันนิษฐานว่าหักต่อเดือนหน้า | หักจากเงินที่มี ส่วนค้างยกไปงวดต่อไป |
| ผู้สมัครเพิ่มหลังหักงวดแรก | ยังไม่ได้ยืนยัน | คิดค่าบริการสะสมใหม่ หักเฉพาะส่วนที่ยังไม่เคยเก็บ |
| การกันเงิน | รายงานว่าโอนส่วนที่เหลือทั้งหมด | ไม่มี reserve/advance cap แต่รายการยอดไม่ตรงหรือโอนผิดบัญชียังขวางการจ่ายได้ |
| คืนเงินและยอดติดลบ | ยังไม่ได้ยืนยัน | หักยอดรอบต่อไป หรือเปิดเคสรับเงินคืนจากผู้จัดเมื่อเงินไม่พอ |
| ปิดงาน | ยังไม่ได้ยืนยัน | ปิดได้เมื่อปิดรับสมัคร งานจบ รายการค้างหมด ยอดเงินและค่าบริการครบถ้วน |

หน้า C แสดงข้อมูลที่ทราบกับสมมติฐานแยกกันในกล่องอ่านเพิ่มเติม ใช้คำว่า “Inspired by Runlah · demo assumptions” ไม่อ้างว่าเป็นระบบจริงของ Runlah

## Global constraints

- Demo only: C reads/writes its own browser localStorage; no Supabase mutations, bank transfers, email or LINE sends.
- Keep A/B/current behavior and existing A/B localStorage data intact.
- Reuse existing `--mt-*` tokens, Tailwind and shadcn/ui components; no new dependencies or invented visual tokens.
- Back-office and organizer statement copy is English, matching the existing Admin demos.
- C stays under `Experiments (not for build)`; UX status remains Draft until Joey signs off.
- Source evidence remains in the existing Runlah note; spec/plan link to it rather than creating another interview record.
- Monetary calculations use integer satang; display as THB and validate finite safe integers.
- User-facing schedule dates use Asia/Bangkok; persisted timestamps use ISO 8601.
- Plain `npm run build` and `npm run storybook:deploy` overwrite live artifacts; verify in separate output directories.

## UX and navigation

Add a third choice, “Option C · Scheduled full payouts”, to the existing model chooser. Use the existing card style and a responsive 3-column desktop / stacked mobile layout. A/B/C comparison shows both payout mechanics and fee-model differences; C does not silently use the MyTrails percentage commission from A/B.

Route:
`/organizer/admin?page=financials&workflow=scheduled&event=<c-event-id>&cycle=<c-cycle-id>`

Keep existing A/B `cycle=jul-2026|aug-2026|sep-2026|final` parsing. C gets a separate raw cycle-ID prop so new cycles are not coerced to `Sep 2026`. Switching policies clears event/cycle query parameters. Unknown C event/cycle shows a recoverable not-found state with a return-to-list action.

C screens:

1. **Scheduled payout operations:** event/batch list, payout day, cutoff, collected funds, unpaid platform fee, scheduled payout and exceptions; filters All / Awaiting review / Awaiting approval / Ready / Completed / Needs attention.
2. **Event schedule:** pick 7 or 22 before generating the first cycle; once a cycle exists, schedule is read-only in this version. Show next cutoff/pay date and demo calendar assumptions.
3. **Cycle detail:** period and cumulative calculation, first-fee/extra-fee/carry-forward explanation, role switch, approval snapshot, account and transfer evidence.
4. **Organizer statement:** amount collected, refunds, fees deducted this cycle, fees collected to date, fee still outstanding, payout, bank confirmation, cumulative paid and next payout date. Read-only demo preview/download, no external delivery.
5. **Event closing:** outstanding transactions, residual payout/fee debt/recovery, reconciliation outcome and explicit zero-payment closure.

## Ledger and arithmetic

C uses its own transaction/cycle ledger, not B's `reserveRate=0`. Each sale has a stable registration ID and bank-settled timestamp. Refund and organizer-repayment transactions also have stable IDs. Cutoffs are inclusive; the next period starts strictly after the previous cutoff. A sale can appear in only one period.

At a cutoff:

```
fee due = max(unique ever-paid registrations through cutoff, 500) × 1,500 satang
fees collected = sum of fee deductions from completed C cycles
transferred = sum of confirmed outgoing transfers from completed C cycles
cash balance = settled sales − settled refunds + organizer repayments
               − fees collected − transferred
fee outstanding before this cycle = fee due − fees collected
fee to deduct = min(max(cash balance, 0), fee outstanding before this cycle)
payout = max(cash balance − fee to deduct, 0)
fee outstanding after this cycle = fee outstanding before this cycle − fee to deduct
recovery due = max(−cash balance, 0)
```

Only paid/fee-only-completed/no-payout-completed cycles commit their financial effects. Prepared/approved/failed transfers never reduce cash or count as transferred. Repeating a completed action does not charge or transfer twice. Only one unresolved financial cycle per event can advance; older unpaid cycles must be resolved before a newer one can consume the same cash.

Refunds after a cutoff appear in the next period. If a newly settled refund makes an approved but untransferred payout unaffordable, stop that transfer and return the snapshot for fresh review. Preserve the sale cutoff, disclose a post-cutoff refund adjustment that reduces the payable cash, and lock a new snapshot; later cumulative-ledger calculations must not charge the refund twice. New sales after cutoff normally belong to the next period and do not increase the approved payout.

Count-basis assumption makes fee due monotonic. Do not implement a fee refund on cancelled/refunded registrations as if Runlah confirmed it.

## States and ownership

Cycle states: `open`, `review`, `approval`, `returned`, `ready`, `failed`, `paid`, `fee-only`, `no-payout`, `recovery`.

- Operator simulates cutoff, prepares calculation and submits a locked snapshot.
- Approver approves or returns with a reason; Operator cannot approve their own preparation.
- Operator records positive transfers only after required reference, confirmed timestamp and evidence filename are present. Bank confirmation cannot predate preparation or approval.
- A zero-payout cycle still gets independent approval and explicit completion as `fee-only` or `no-payout`; it never asks for a fake bank reference or zero-baht slip.
- Bank/account or approved calculation changes invalidate approval. Failed transfers retain their snapshot, never commit financial effects, and can retry once cleared; retries cannot duplicate a completed payout.
- Recovery tracks amount required, repayments received and remaining balance. Partial repayments keep the case open; new cash cannot bypass the outstanding calculation.
- At event closing, calculate any residual funds/fees, settle them with the same reviewed process, then close only when cash, fee debt and recovery are zero and pending payments/refunds/disputes/unconfirmed transfers are resolved.
- Status `paid` means one cycle paid. Event status `closed` means the whole event reconciled. Keep these distinct in copy and filters.

External outcomes are visibly labelled demo controls: cycle cutoff, settled refund, organizer repayment, bank failure and bank-account change. Real-world operations are not represented as an actual bank integration.

## Reviewable scenarios

| Scenario | Expected result |
|---|---|
| 300 paid × ฿1,000 then another 300 × ฿1,000 | First cycle fee ฿7,500 and payout ฿292,500; second incremental fee ฿1,500 and payout ฿298,500; total fee ฿9,000 and total payout ฿591,000 |
| First receipts ฿5,000, later receipts ฿10,000, participants below minimum | First fee-only cycle deducts ฿5,000, carries ฿2,500 fee debt, no bank transfer; second deducts ฿2,500 and pays ฿7,500 |
| No new receipts or adjustments after a completed cycle | Approved no-payout cycle has statement/history, no fee re-deduction and no fake transfer |
| ฿50,000 refund after all available cash has been transferred | Open ฿50,000 recovery; receiving ฿20,000 leaves ฿30,000; receiving the rest clears recovery |
| Bank rejects a transfer | No fee/cash ledger commitment until confirmed retry; duplicate completion is a no-op |
| Account changes after approval | Existing approval becomes unusable until resubmitted and approved |
| Work ends with all balances zero | Close without another transfer; pending refund or fee debt blocks closure |
| Boundary sale at cutoff vs immediately after | Included once in the proper period; no omission or double counting |

## Delivery boundaries

Planning deliverables are this spec and the linked implementation plan. Execution adds the C module, integration, stories and meaningful financial/interaction tests. Publishing to the live app/catalog is a separate final action after isolated verification and the user's execution/publishing instruction. It uses a Supabase-mode app build only when deploying the app; C itself still uses its isolated demo ledger.

Keep C as an experiment and do not mark Journey 8 or Journey 10 final/UX-verified merely because the C mockup is implemented.

## Execution rulings from independent review

- Fully repaid recovery cycles retain a frozen zero-outflow reconciliation snapshot, so opening old recovery records never recalculates against newer commitments. Incoming repayments remain separate ledger transactions.
- Statement source rows use locked transaction IDs and numerical timestamp comparisons. Next payout date is shown separately as conditional scheduling information.
- Saved calendar dates must match the event schedule, be ordered chronologically and contain at most one unresolved cycle; invalid state loads the visible recovery path.
- The schedule-setup fixture is included in addition to the six financial scenarios so users can actually choose day 22 before creating a cycle.

- Closing a below-minimum event can record an incoming organizer fee payment and apply it in a reviewed fee-only cycle. This is an explicit C demo assumption, not a confirmed Runlah policy.
