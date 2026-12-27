import { Link } from "react-router-dom";
import { ArrowLeft, Clock, Facebook, Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import Logo from "@/components/Logo";
import { DISTANCE_TIERS } from "@/lib/distanceChangePolicy";
import { REFUND_TIERS } from "@/lib/refundPolicy";
import { EVENT_CONTACTS } from "@/lib/supportContact";

// Refunds and distance changes are handled by people, not by a form (Joey, 27 Dec 2026).
// Same bilingual layout as PdpaPage.
const contactLink = "break-all font-medium text-foreground underline underline-offset-4 hover:text-primary";

const Block = ({ title, items }: { title: string; items: [string, string][] }) => (
  <section>
    <h2 className="mb-4 text-2xl font-bold text-foreground">{title}</h2>
    <ul className="space-y-4">
      {items.map(([th, en]) => (
        <li key={en} className="border-l-2 border-primary/40 pl-4">
          <p className="text-foreground">{th}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{en}</p>
        </li>
      ))}
    </ul>
  </section>
);

const RefundPolicyPage = () => {
  return (
    <div className="min-h-screen bg-background">
      <nav className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo size="sm" />
          <Button variant="outline" asChild><Link to="/"><ArrowLeft className="mr-2 h-4 w-4" />Back</Link></Button>
        </div>
      </nav>

      <main className="mx-auto max-w-3xl space-y-10 px-4 py-12">
        <div>
          <h1 className="text-3xl font-bold text-foreground">คืนเงินและเปลี่ยนระยะ</h1>
          <p className="mt-1 text-muted-foreground">Refunds and distance changes</p>
          <p className="mt-4 text-foreground">สองเรื่องนี้ทำผ่านเว็บไม่ได้ กรุณาติดต่อเราโดยตรง</p>
          <p className="text-sm text-muted-foreground">Neither can be done on this website. Please contact us.</p>
        </div>

        <section className="rounded-xl border border-border bg-card p-6" aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="text-xl font-bold text-foreground">ติดต่อเรา · Contact us</h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            {EVENT_CONTACTS.map(({ event, email, phone, facebook, hours }) => (
              <div key={event}>
                <h3 className="font-semibold text-foreground">{event}</h3>
                <ul className="mt-3 space-y-3 text-sm">
                  <li className="flex items-center gap-3"><Mail className="h-5 w-5 shrink-0 text-primary" aria-label="Email" /><a href={`mailto:${email}`} className={contactLink}>{email}</a></li>
                  <li className="flex items-center gap-3"><Phone className="h-5 w-5 shrink-0 text-primary" aria-label="Phone" /><a href={`tel:+66${phone.replace(/\D/g, "").slice(1)}`} className={contactLink}>{phone}</a></li>
                  {facebook && <li className="flex items-center gap-3"><Facebook className="h-5 w-5 shrink-0 text-primary" aria-label="Facebook" /><a href={facebook.url} target="_blank" rel="noreferrer" className={contactLink}>{facebook.name}</a></li>}
                  {hours && <li className="flex items-start gap-3"><Clock className="h-5 w-5 shrink-0 text-primary" aria-label="Hours" /><span className="text-foreground">{hours[0]}<span className="block text-muted-foreground">{hours[1]}</span></span></li>}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-foreground">เตรียมรหัสสมัคร (MT-XXXXXX) และอีเมลที่ใช้สมัคร</p>
          <p className="text-sm text-muted-foreground">Have your registration code and the email you registered with ready.</p>
        </section>

        <Block title="ขอคืนเงิน · Refunds" items={[
          ...REFUND_TIERS.map(({ percent, processingFee, daysBefore }): [string, string] => [
            `แจ้งก่อนวันงานอย่างน้อย ${daysBefore} วัน คืน ${percent}% ของค่าสมัคร${processingFee ? ` หักค่าดำเนินการ ฿${processingFee}` : ""}`,
            `Contact us at least ${daysBefore} days before race day: ${percent}% of the ticket price${processingFee ? `, less a ฿${processingFee} processing fee` : ""}.`,
          ]),
          ["หลังจากนั้นไม่คืนเงิน", "After that there is no refund."],
          ["นับจากวันที่คุณติดต่อเรา", "The day you contact us decides the rate."],
          ["ค่าระบบและค่ารับชำระไม่คืน", "The system fee and the payment processing fee are not refunded."],
          ["แจ้งธนาคาร เลขบัญชี และชื่อบัญชีที่จะรับเงินคืน", "Tell us the bank, account number and account name that should receive the refund."],
          ["ดูสถานะได้ที่หน้าค้นหาใบสมัคร", "Follow the status on the registration lookup page."],
        ]} />

        <Block title="เปลี่ยนระยะ · Distance changes" items={[
          ["ระยะใหม่ต้องยังมีที่ว่าง", "The new distance must still have places."],
          ...DISTANCE_TIERS.map(({ fee, downgradeRefund, upgradeAllowed, daysBefore }): [string, string] => [
            `${daysBefore ? `แจ้งก่อนวันงานอย่างน้อย ${daysBefore} วัน` : "หลังจากนั้น"} ${fee ? `ค่าธรรมเนียม ฿${fee}` : "ไม่มีค่าธรรมเนียม"} ${downgradeRefund ? "ย้ายไประยะที่ถูกกว่าได้คืนส่วนต่าง" : "ย้ายไประยะที่ถูกกว่าไม่คืนส่วนต่าง"}${upgradeAllowed ? "" : " และย้ายไประยะที่แพงกว่าไม่ได้"}`,
            `${daysBefore ? `Contact us at least ${daysBefore} days before race day` : "After that"}: ${fee ? `฿${fee} fee` : "no fee"}, ${downgradeRefund ? "the price difference is returned for a cheaper distance" : "no money back for a cheaper distance"}${upgradeAllowed ? "" : ", and no move to a more expensive one"}.`,
          ]),
          ["ถ้ามียอดต้องจ่าย เราจะส่งอีเมลแจ้งยอดและวิธีจ่าย ระยะเปลี่ยนหลังเราได้รับเงิน", "If there is something to pay, we email you the amount and how to pay it. Your distance changes after we receive the payment."],
        ]} />

        <Button variant="outline" asChild><Link to="/registration/lookup">ค้นหาใบสมัคร · Look up my registration</Link></Button>
      </main>
    </div>
  );
};

export default RefundPolicyPage;
