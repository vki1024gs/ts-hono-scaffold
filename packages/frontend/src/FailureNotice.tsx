import { useState } from 'react';
import type { FailureReport } from './diagnostics';

export function DiagnosticDetails({ report }: { report: FailureReport }) {
  const [feedback, setFeedback] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(report.text);
      setFeedback('Diagnostics copied.');
    } catch {
      setFeedback('Clipboard unavailable. Select and copy the details above.');
    }
  }
  return (
    <details className="diagnostics">
      <summary>Diagnostic details</summary>
      <pre>{report.text}</pre>
      {report.requestId && (
        <p>
          Check local logs with{' '}
          <code>pnpm app:logs --request-id {report.requestId}</code>
        </p>
      )}
      <button type="button" onClick={() => void copy()}>
        Copy diagnostics
      </button>
      {feedback && <span role="status">{feedback}</span>}
    </details>
  );
}
export function FailureNotice({
  report,
  onRefresh,
}: {
  report: FailureReport;
  onRefresh?: () => void;
}) {
  return (
    <section role="alert">
      <strong>{report.label} failed</strong>
      <p>{report.message}</p>
      {report.checkResult && (
        <p>
          The change may have taken effect. Check the list before trying again.
        </p>
      )}
      <DiagnosticDetails key={report.text} report={report} />
      {onRefresh && (
        <button type="button" onClick={onRefresh}>
          {report.operation === 'list' ? 'Retry loading' : 'Refresh list'}
        </button>
      )}
    </section>
  );
}
