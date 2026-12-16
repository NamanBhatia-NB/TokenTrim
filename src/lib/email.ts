import { Resend } from "resend";

export interface ReportEmailParams {
  to: string;
  reportUrl: string;
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  annualSavings: number;
  leadType: "save_report" | "meterline_call" | "price_alert";
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export async function sendReportEmail(
  params: ReportEmailParams,
): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, error: "RESEND_API_KEY not configured." };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "TokenTrim by Meterline <onboarding@resend.dev>";

  const resend = new Resend(apiKey);

  const subject =
    params.leadType === "price_alert"
      ? `Price-drop alerts enabled — your TokenTrim stack report`
      : params.leadType === "meterline_call"
        ? `Your Meterline savings audit: ${formatUsd(params.annualSavings)}/yr identified`
        : `Your TokenTrim LLM Cost Report (${formatUsd(params.annualSavings)}/yr savings)`;

  const intro =
    params.leadType === "price_alert"
      ? "Your workload is already lean. We saved your report and flagged your stack for provider price-drop notifications."
      : params.leadType === "meterline_call"
        ? "We saved your full workload breakdown and queued your Meterline committed-capacity & routing review."
        : "Here is your saved TokenTrim cost optimization breakdown.";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; line-height: 1.5;">
      <p style="font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #047857; font-weight: 700; margin-bottom: 8px;">TokenTrim by Meterline</p>
      <h1 style="font-size: 22px; margin: 0 0 12px;">${formatUsd(params.annualSavings)} / year potential savings</h1>
      <p style="color: #334155; margin: 0 0 20px;">${intro}</p>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; border: 1px solid #e2e8f0;">
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; color: #475569;">Current monthly spend</td>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 600;">${formatUsd(params.currentMonthlySpend)}/mo</td>
        </tr>
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; color: #475569;">Optimized monthly spend</td>
          <td style="padding: 12px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 600; color: #047857;">${formatUsd(params.optimizedMonthlySpend)}/mo</td>
        </tr>
        <tr>
          <td style="padding: 12px; color: #475569;">Projected annual savings</td>
          <td style="padding: 12px; text-align: right; font-weight: 700; color: #047857;">${formatUsd(params.annualSavings)}/yr</td>
        </tr>
      </table>
      <a href="${params.reportUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">Open Your Saved Report</a>
      <p style="font-size: 12px; color: #64748b; margin-top: 24px;">Direct link: <a href="${params.reportUrl}" style="color: #047857;">${params.reportUrl}</a></p>
    </div>
  `;

  try {
    const result = await resend.emails.send({
      from,
      to: params.to,
      subject,
      html,
    });

    if (result.error) {
      return { sent: false, error: result.error.message };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Email send failed",
    };
  }
}
