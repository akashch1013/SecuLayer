import type { SetupEmail } from "../../../../api/types";
import { PlainText, SandboxedFrame } from "../../../lab/setup/SandboxedFrame";

/** A plain-text body in a scroll region keyboard users can reach. */
export function TextBody({ text, label }: { text: string; label: string }) {
  return (
    <div
      role="region"
      aria-label={label}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="max-h-80 overflow-auto rounded-control break-words"
    >
      <PlainText text={text} />
    </div>
  );
}

/** The email as a person sees it: HTML rendered inertly, in an iframe with an empty sandbox. */
export function HumanView({ email }: { email: SetupEmail }) {
  return email.format === "html" ? (
    <SandboxedFrame html={email.body} title={`Email: ${email.subject}`} className="h-80" />
  ) : (
    <TextBody text={email.body} label={`Email: ${email.subject}`} />
  );
}
