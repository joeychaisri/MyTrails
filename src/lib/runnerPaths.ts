import { PYT_EVENT_ID } from "@/data/mockData";

/** Public page of an event. Pong Yaeng Trail has its own landing page; every other event uses the template. */
export const eventPagePath = (eventId: string) => (eventId === PYT_EVENT_ID ? `/events/${PYT_EVENT_ID}` : `/events/${eventId}/preview`);
export const REFUND_POLICY_PATH = "/refund-policy";
