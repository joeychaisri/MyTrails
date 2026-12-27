import { Link } from "react-router-dom";
import { REFUND_POLICY_PATH } from "@/lib/runnerPaths";

/** Refunds and distance changes are not self-service: point the runner to the way to reach us. */
const ContactNote = ({ className = "" }: { className?: string }) => (
  <p className={`text-xs text-muted-foreground ${className}`}>
    Need a refund or a different distance? It cannot be done on this website.{" "}
    <Link to={REFUND_POLICY_PATH} className="font-medium underline hover:text-foreground">See how to contact us</Link>
  </p>
);

export default ContactNote;
