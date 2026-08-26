type SendMailInput = {
  to: string;
  subject: string;
  text: string;
};

/**
 * Minimal transactional mailer.
 *
 * With RESEND_API_KEY set, mail is delivered through Resend. Without it (local
 * development, CI), messages are logged to the server console so verification
 * and password-reset links remain testable without an SMTP dependency.
 */
export async function sendMail({ to, subject, text }: SendMailInput) {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.info(`\n[email:dev] To: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }

  const from = process.env.MAIL_FROM?.trim();
  if (!from) throw new Error("Set MAIL_FROM to a verified Resend sender.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to, subject, text }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Failed to send email (${response.status}): ${detail}`);
  }
}
