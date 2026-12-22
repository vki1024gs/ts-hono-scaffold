import { contract } from '@proj/api';
import type { FailureReason } from '@proj/api';
import { ApiError, safeRequestId } from './api';

const guidance = {
  NETWORK_ERROR:
    'No response received. Check whether the local service is running.',
  TIMEOUT: 'The request timed out. Check service health and connectivity.',
  CANCELLED: 'The request was cancelled.',
  INVALID_RESPONSE:
    'The response could not be validated. Check the client and server versions.',
  HTTP_ERROR: 'Unexpected response. Check the service and proxy.',
  INVALID_REQUEST: 'Check the submitted values.',
  UNAUTHORIZED: 'Sign in and try again.',
  FORBIDDEN: 'Check your access to this operation.',
  NOT_FOUND: 'This item is unavailable. Refresh the list.',
  NOT_READY: 'The service is starting or stopping. Check its status.',
  INTERNAL_ERROR: 'The service encountered an error. Check the request log.',
  CLIENT_ERROR:
    'The page encountered an error. Save the diagnostics before reloading.',
};
const reasons = {
  INVALID_INPUT: 'Check the submitted values.',
  MALFORMED_JSON: 'The request was unreadable. Check the client version.',
  RESPONSE_SCHEMA:
    'The service produced an invalid response. Check the server log.',
  EACCES: 'Access denied. Check permissions for the service account.',
  EPERM: 'Operation denied. Check permissions and file locks.',
  EBUSY: 'A resource is busy. Close other operations using it.',
  ENOSPC: 'Storage is full. Free space on the affected volume.',
  ENOENT: 'A required resource is missing. Check the configured location.',
  EIO: 'The system reported an I/O error. Check storage and connectivity.',
  ETIMEDOUT: 'An upstream request timed out. Check the connection.',
  ECONNREFUSED: 'An upstream service refused the connection. Check its status.',
} satisfies Record<FailureReason, string>;
export type Operation = keyof typeof contract.items | 'render';
const labels = {
  list: 'Load items',
  create: 'Add item',
  update: 'Edit item',
  delete: 'Delete item',
  render: 'Display page',
} satisfies Record<Operation, string>;
export function reportFailure(operation: Operation, cause: unknown) {
  const error = cause instanceof ApiError ? cause : undefined;
  const route = operation === 'render' ? undefined : contract.items[operation];
  const code = error
    ? Object.prototype.hasOwnProperty.call(guidance, error.code)
      ? (error.code as keyof typeof guidance)
      : 'HTTP_ERROR'
    : 'CLIENT_ERROR';
  const reason =
    error?.reasonCode &&
    Object.prototype.hasOwnProperty.call(reasons, error.reasonCode)
      ? error.reasonCode
      : undefined;
  const status = error?.status;
  const requestId = safeRequestId(error?.requestId);
  const checkResult =
    route &&
    route.method !== 'GET' &&
    (!status ||
      status >= 500 ||
      status < 400 ||
      code === 'INVALID_RESPONSE' ||
      code === 'TIMEOUT' ||
      code === 'CANCELLED');
  // Only contract routes and known codes can enter a report. Never copy a raw error.
  const text = [
    'Operation  ' + labels[operation],
    'Time  ' + new Date().toISOString(),
    route && 'Endpoint  ' + route.method + ' ' + route.path,
    status ? 'HTTP  ' + status : undefined,
    'Code  ' + code,
    reason && 'Reason  ' + reason,
    requestId ? 'Request ID  ' + requestId : 'No request ID available',
  ]
    .filter(Boolean)
    .join('\n');
  return {
    operation,
    label: labels[operation],
    text,
    requestId,
    checkResult,
    message: reason ? reasons[reason] : guidance[code],
  };
}
export type FailureReport = ReturnType<typeof reportFailure>;
