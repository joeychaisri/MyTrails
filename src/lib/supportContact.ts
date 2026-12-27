/**
 * Where runners reach each event about refunds and distance changes (approved by Joey, 27 Dec 2026).
 * Taken from the events' own sites: pyt.run contact page and cm6.run. Neither lists a LINE account.
 */
export interface EventContact { event: string; email: string; phone: string; facebook?: { name: string; url: string }; hours?: [th: string, en: string] }

export const EVENT_CONTACTS: EventContact[] = [
  {
    event: "Pong Yaeng Trail", email: "info@pyt.run", phone: "064 659 1793",
    facebook: { name: "Pong Yaeng Trail", url: "https://www.facebook.com/PYT.run" },
    hours: ["จันทร์–ศุกร์ 9:00–17:00", "Mon–Fri, 9:00–17:00"],
  },
  { event: "CM6", email: "info@cm6.run", phone: "064 659 1793" },
];
