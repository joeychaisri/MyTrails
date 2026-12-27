import { Link } from "react-router-dom";
import { ArrowLeft, Mail, MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import Logo from "@/components/Logo";
import { REFUND_TIERS } from "@/lib/refundPolicy";
import { SUPPORT_CONTACT } from "@/lib/supportContact";

// Refunds and distance changes are handled by people, not by a form (Joey, 27 Dec 2026).
// Same bilingual layout as PdpaPage.
const CHANNELS = [
  { key: "line", label: "LINE", icon: MessageCircle, href: (v: string) => `https://line.me/R/ti/p/${encodeURIComponent(v)}` },
  { key: "email", label: "Email · อีเมล", icon: Mail, href: (v: string) => `mailto:${v}` },
  { key: "phone", label: "Phone · โทรศัพท์", icon: Phone, href: (v: string) => `tel:${v.replace(/[^+\d]/g, "")}` },
] as const;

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
  const channels = CHANNELS.filter((c) => SUPPORT_CONTACT[c.key]);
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
          {channels.length ? (
            <ul className="mt-4 space-y-3">
              {channels.map(({ key, label, icon: Icon, href }) => (
                <li key={key} className="flex items-center gap-3">
                  <Icon className="h-5 w-5 text-primary" />
                  <span className="text-sm text-muted-foreground">{label}</span>
                  <a href={href(SUPPORT_CONTACT[key]!)} className="font-medium text-foreground underline underline-offset-4 hover:text-primary">{SUPPORT_CONTACT[key]}</a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">ช่องทางติดต่อจะใส่ก่อนเปิดใช้จริง · Contact details will be added before launch.</p>
          )}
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
          ["ถ้าระยะใหม่แพงกว่า เราจะส่งอีเมลแจ้งยอดส่วนต่างและวิธีจ่าย", "If it costs more, we email you the difference and how to pay it."],
          ["ระยะเปลี่ยนหลังเราได้รับเงินส่วนต่างแล้ว", "Your distance changes after we receive the payment."],
        ]} />

        <Button variant="outline" asChild><Link to="/registration/lookup">ค้นหาใบสมัคร · Look up my registration</Link></Button>
      </main>
    </div>
  );
};

export default RefundPolicyPage;
