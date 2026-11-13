import {afterEach, expect, it, vi} from 'vitest';
import {boundedPurposeJson, createPurposeProvider} from './purpose-provider';
import {purposeFailureDiagnostic} from './purpose-failure';
import {purposeDeadline} from './purpose-timeout';
import {withPaidAnalysis} from './paid-budget';

afterEach(() => {vi.useRealTimers(); vi.restoreAllMocks();});

function delayedCancellation(chunk?: Uint8Array) {
 let release!: () => void;
 const cleanup = new Promise<void>(resolve => {release = resolve;});
 const cancel = vi.fn(() => cleanup);
 const response = new Response(new ReadableStream<Uint8Array>({
  start(controller) {if (chunk) controller.enqueue(chunk);},
  cancel,
 }));
 return {response, cancel, release};
}

it('rejects an oversized count body before stream cancellation finishes, without starting generation', async () => {
 vi.useFakeTimers();
 const body = delayedCancellation(new Uint8Array(256001));
 const network = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('unexpected_network'));
 const transport = vi.fn(async () => body.response);
 const provider = createPurposeProvider({model:'gpt-6-luna', apiKey:'offline-fixture', contractConfirmed:true, fetchFn:transport});
 let outcome: unknown = 'pending';
 const pending = withPaidAnalysis('oversized-count-body', () => provider({stage:'purpose', sources:{}}, new AbortController().signal))
  .then(() => {outcome = 'resolved';}, error => {outcome = error;});
 try {
  await vi.advanceTimersByTimeAsync(0);
  expect(purposeFailureDiagnostic(outcome)).toMatchObject({stage:'purpose', phase:'count', code:'purpose_provider_body_budget'});
  expect(body.cancel).toHaveBeenCalledTimes(1);
  expect(transport).toHaveBeenCalledTimes(1);
  expect(network).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
 } finally {body.release(); await pending;}
});

it('preserves an already-aborted caller reason without waiting for body cleanup', async () => {
 vi.useFakeTimers();
 const body = delayedCancellation(), controller = new AbortController();
 const reason = new DOMException('PRIVATE_CANCEL_CANARY', 'AbortError');
 controller.abort(reason);
 let outcome: unknown = 'pending';
 const pending = boundedPurposeJson(body.response, controller.signal).then(() => {outcome = 'resolved';}, error => {outcome = error;});
 try {
  await vi.advanceTimersByTimeAsync(0);
  expect(outcome).toBe(reason);
  expect(body.cancel).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(purposeFailureDiagnostic(outcome))).not.toContain('PRIVATE_CANCEL_CANARY');
 } finally {body.release(); await pending;}
});

it('stops a pending body read at the existing deadline and retains timer provenance', async () => {
 vi.useFakeTimers();
 const body = delayedCancellation(), deadline = purposeDeadline(20, 'provider_timeout');
 let outcome: unknown = 'pending';
 const pending = boundedPurposeJson(body.response, deadline.signal).then(() => {outcome = 'resolved';}, error => {outcome = error;});
 try {
  await vi.advanceTimersByTimeAsync(20);
  expect(outcome).toBe(deadline.signal.reason);
  expect(purposeFailureDiagnostic(outcome)).toMatchObject({code:'purpose_timeout', timeoutOrigin:'provider_timeout', timeoutMs:20});
  expect(body.cancel).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
 } finally {body.release(); await pending; deadline.dispose();}
});
