// Initialization replaces the package scope before dependencies exist.
// prettier-ignore
import { contract, initClient, ErrorResponse, z } from '@proj/api';
// Keep generated scopes formatting-stable.
// prettier-ignore
import type { ApiFetcherArgs, ClientInferRequest, FailureReason } from '@proj/api';
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public requestId?: string,
    public reasonCode?: FailureReason,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
export function createApi(baseUrl = '', timeoutMs = 15000) {
  const client = initClient(contract, {
    baseUrl,
    validateResponse: true,
    throwOnUnknownStatus: true,
    api: async (args: ApiFetcherArgs) => {
      const parent = args.fetchOptions?.signal;
      const deadline = AbortSignal.timeout(timeoutMs);
      const signal = parent ? AbortSignal.any([parent, deadline]) : deadline;
      let response: Response | undefined;
      let requestId: string | undefined;
      try {
        signal.throwIfAborted();
        response = await fetch(args.path, {
          ...args.fetchOptions,
          method: args.method,
          headers: args.headers,
          body: args.body,
          signal,
        });
        const { status, headers } = response;
        requestId = headers.get('X-Request-Id') ?? undefined;
        const schema = args.route.responses[status];
        // This client handles typed JSON. Streaming routes have their own adapter.
        if (!(schema instanceof z.ZodType)) {
          void response.body?.cancel().catch(() => {});
          throw new ApiError(
            status,
            'HTTP_ERROR',
            'Unexpected HTTP status',
            requestId,
          );
        }
        const parsed = schema.safeParse(await response.json());
        if (!parsed.success)
          throw new ApiError(
            status,
            'INVALID_RESPONSE',
            'Response schema mismatch',
            requestId,
          );
        return { status, headers, body: parsed.data };
      } catch (error) {
        const status = response?.status ?? 0;
        if (signal.aborted) {
          if (parent?.aborted && signal.reason === parent.reason)
            throw new ApiError(
              status,
              'CANCELLED',
              'Request cancelled',
              requestId,
            );
          throw new ApiError(status, 'TIMEOUT', 'Request timed out', requestId);
        }
        if (error instanceof ApiError) throw error;
        if (response)
          throw new ApiError(
            status,
            'INVALID_RESPONSE',
            'Unreadable response',
            requestId,
          );
        throw new ApiError(0, 'NETWORK_ERROR', 'No response received');
      }
    },
  });
  function unwrap<
    T extends { status: number; body: unknown; headers: Headers },
  >(result: T): Exclude<T['body'], { error: string }> {
    if (result.status >= 400) {
      const parsed = ErrorResponse.safeParse(result.body);
      throw new ApiError(
        result.status,
        parsed.success ? parsed.data.error : 'HTTP_ERROR',
        parsed.success ? parsed.data.message : 'Request failed',
        result.headers.get('X-Request-Id') ??
          (parsed.success ? parsed.data.requestId : undefined),
        parsed.success ? parsed.data.reasonCode : undefined,
      );
    }
    return result.body as Exclude<T['body'], { error: string }>;
  }
  return {
    client,
    items: {
      list: async (
        query: ClientInferRequest<typeof contract.items.list>['query'] = {},
        signal?: AbortSignal,
      ) => unwrap(await client.items.list({ query, fetchOptions: { signal } })),
      create: async (name: string, signal?: AbortSignal) =>
        unwrap(
          await client.items.create({
            body: { name },
            fetchOptions: { signal },
          }),
        ),
      update: async (id: string, name: string, signal?: AbortSignal) =>
        unwrap(
          await client.items.update({
            params: { id },
            body: { name },
            fetchOptions: { signal },
          }),
        ),
      delete: async (id: string, signal?: AbortSignal) =>
        unwrap(
          await client.items.delete({
            params: { id },
            fetchOptions: { signal },
          }),
        ),
    },
  };
}
export const api = createApi();

export function safeRequestId(value: string | undefined) {
  return value && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(value)
    ? value
    : undefined;
}
// Compact fallback for the optional recipes.
export function errorMessage(error: unknown) {
  const id =
    error instanceof ApiError ? safeRequestId(error.requestId) : undefined;
  return 'Request failed' + (id ? ' · Request ID: ' + id : '');
}
