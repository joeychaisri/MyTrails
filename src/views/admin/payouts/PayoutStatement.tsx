import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { ScheduledCycle, ScheduledEvent } from "@/lib/payout-scheduled/types";
import { money, date } from "@/views/admin/payout-scheduled/format";
import { GATEWAY_RATE, grossOf } from "./shared";
import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// Thai explanations for each statement row (demo help for presentations).
const rowHelp: [string, string][] = [
  ["Payout period ends", "วันตัดยอดของรอบนี้ — นับเฉพาะเงินที่เข้ามาจนถึงวันนี้ เงินที่เข้าหลังจากนี้ไปอยู่รอบถัดไป"],
  ["Scheduled payout date", "วันที่โอนเงินรอบนี้ให้ผู้จัด (วันที่ 7 หรือ 22 ตามที่เลือกไว้ ไม่เลื่อนแม้ตรงวันหยุด)"],
  ["Next scheduled payout", "วันโอนรอบถัดไป ถ้ายังมีเงินเข้ามาเพิ่ม"],
  ["Collected from runners this period", "ค่าสมัครที่นักวิ่งจ่ายเข้ามาในรอบนี้ (ยอดเต็มก่อนหักค่าธรรมเนียมใดๆ)"],
  ["Payment gateway fee", "ค่าธรรมเนียมบัตรเครดิต/PromptPay ที่ Omise หรือ Stripe หักไปตั้งแต่ตอนเงินเข้า เป็นต้นทุนของผู้จัด MyTrails ไม่ได้รับส่วนนี้"],
  ["Refunds this period", "เงินที่คืนให้นักวิ่งในรอบนี้ ถูกหักออกจากยอดโอน"],
  ["Organizer payments this period", "เงินที่ผู้จัดโอนคืนให้ MyTrails ในรอบนี้ เช่น กรณียอดติดลบเพราะคืนเงินนักวิ่งหลังจากโอนไปแล้ว"],
  ["Post-cutoff refund adjustment", "คืนเงินที่เกิดหลังวันตัดยอดแต่ก่อนโอน ระบบหักออกจากรอบนี้เลย เพื่อไม่ให้โอนเงินที่ต้องคืนนักวิ่งไป"],
  ["Platform fee deducted this cycle", "ค่าบริการ MyTrails ที่หักในรอบนี้ (฿15 ต่อนักวิ่งที่จ่ายเงิน ขั้นต่ำ 500 คน = ฿7,500) รอบแรกหักขั้นต่ำ รอบหลังหักเพิ่มเฉพาะคนที่เกิน 500"],
  ["Platform fees collected to date", "ค่าบริการที่หักไปแล้วทั้งหมดตั้งแต่รอบแรกจนถึงรอบนี้"],
  ["Fee carried forward", "ค่าบริการที่ยังหักไม่ได้เพราะเงินรอบนี้ไม่พอ จะยกไปหักรอบหน้า"],
  ["Transferred this cycle", "ยอดที่โอนเข้าบัญชีผู้จัดจริงในรอบนี้"],
  ["Total transferred to date", "ยอดที่โอนให้ผู้จัดแล้วทั้งหมดตั้งแต่รอบแรกจนถึงรอบนี้"],
  ["Receiving account", "บัญชีธนาคารของผู้จัดที่รับโอน (ยืนยันชื่อบัญชีแล้ว)"],
  ["Bank reference", "เลขอ้างอิงการโอนจากธนาคาร ใช้ตรวจสอบกับ statement ธนาคารของผู้จัด"],
  ["Bank confirmed", "วันที่ธนาคารยืนยันว่าโอนสำเร็จ"],
  ["Evidence", "ไฟล์หลักฐานการโอน (สลิปหรือไฟล์ bulk ของธนาคาร)"],
];
function RowInfo({ label }: { label: string }) {
  const help = rowHelp.find(([k]) => label.startsWith(k))?.[1];
  if (!help) return null;
  return <Popover><PopoverTrigger asChild><button type="button" aria-label={`What is ${label}?`} className="rounded-full text-muted-foreground/70 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Info className="h-3.5 w-3.5" /></button></PopoverTrigger>
    <PopoverContent side="top" className="w-72 text-sm leading-relaxed">{help}</PopoverContent></Popover>;
}

export default function PayoutStatement({event,cycle}:{event:ScheduledEvent;cycle:ScheduledCycle}) {
  if(!cycle.committed) return null;
  const snapshot=cycle.snapshot;
  const previous=event.cycles.filter(c=>c.committed && c.window.cutoffAt<cycle.window.cutoffAt);
  const previousCutoff=previous.at(-1)?.window.cutoffAt;
  const sourceIds=new Set(snapshot?.sourceTransactionIds??[]);
  const transactions=event.transactions.filter(t=>sourceIds.has(t.id) && Date.parse(t.settledAt)<=Date.parse(cycle.window.cutoffAt) && (!previousCutoff || Date.parse(t.settledAt)>Date.parse(previousCutoff)));
  const nextDate=new Date(cycle.window.payoutDate+"T12:00:00Z");nextDate.setUTCMonth(nextDate.getUTCMonth()+1);
  const total=(kind:"sale"|"refund"|"repayment")=>transactions.filter(t=>t.kind===kind).reduce((sum,t)=>sum+t.amountSatang,0);
  const rows:[string,string][]=[
    ["Payout period ends",date(cycle.window.cutoffAt)],
    ["Scheduled payout date",date(cycle.window.payoutDate)],
    ["Next scheduled payout",event.closed?"No further payouts scheduled":date(nextDate.toISOString())+" · if a balance remains"],
    ["Collected from runners this period",money(grossOf(total("sale")))],
    [`Payment gateway fee (${(GATEWAY_RATE*100).toFixed(2)}%)`,"−"+money(grossOf(total("sale"))-total("sale"))],
    ["Refunds this period",money(total("refund"))],
    ["Organizer payments this period",money(total("repayment"))],
    ["Post-cutoff refund adjustment",money(snapshot?.calculation.postCutoffRefundAdjustmentSatang??0)],
    ["Platform fee deducted this cycle",money(cycle.committed.feeDeductedSatang)],
    ["Platform fees collected to date",money(previous.reduce((s,c)=>s+c.committed!.feeDeductedSatang,0)+cycle.committed.feeDeductedSatang)],
    ["Fee carried forward",money(snapshot?.calculation.feeOutstandingSatang??0)],
    ["Transferred this cycle",money(cycle.committed.transferredSatang)],
    ["Total transferred to date",money(previous.reduce((s,c)=>s+c.committed!.transferredSatang,0)+cycle.committed.transferredSatang)],
    ["Receiving account",snapshot?.bankAccount??event.bankAccount],
    ["Bank reference",cycle.transfer?.reference??"No transfer required"],
    ["Bank confirmed",cycle.transfer?date(cycle.transfer.confirmedAt):"No bank transaction"],
    ["Evidence",cycle.transfer?.evidenceName??"Cycle ledger only"],
  ];
  const download=()=>{
    const csv=[...[['Organizer',event.organizer],['Event',event.name],['Cycle',cycle.id]],...rows].map(row=>row.map(v=>`"${v.replace(/"/g,'""')}"`).join(",")).join("\n");
    const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));
    const anchor=document.createElement("a");anchor.href=url;anchor.download=`scheduled-${event.id}-${cycle.id}.csv`;anchor.click();URL.revokeObjectURL(url);
  };
  return <Card><CardHeader><CardTitle>Organizer payout statement</CardTitle><p className="text-sm text-muted-foreground">{event.organizer} · {event.name} · payout {date(cycle.window.payoutDate)}</p></CardHeader><CardContent>
    <dl className="divide-y divide-border">{rows.map(([label,value])=><div key={label} className="grid grid-cols-1 gap-1 py-3 text-sm sm:grid-cols-2"><dt className="flex items-center gap-1.5 text-muted-foreground">{label}<RowInfo label={label} /></dt><dd className="break-words font-medium sm:text-right">{value}</dd></div>)}</dl>
    {cycle.returnReason && <p className="mt-4 text-sm text-muted-foreground">{cycle.returnReason}</p>}
    <Button variant="outline" className="mt-5" onClick={download}>Download statement</Button>
  </CardContent></Card>;
}
