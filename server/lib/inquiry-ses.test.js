import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInquirySesTransport } from './inquiry-ses.js';

test('SES sender uses one text-only message and stores no provider error text', async () => {
  let input;
  const transport = createInquirySesTransport({ region: 'us-west-2', fromEmail: 'contact@intex.lotholmstead.com',
    client: { async send(command) { input = command.input; return { MessageId: 'test-id' }; } } });
  assert.deepEqual(await transport.send({ to: 'test@example.org', subject: 'Hello', text: 'Safe text' }), { messageId: 'test-id' });
  assert.equal(input.FromEmailAddress, 'contact@intex.lotholmstead.com');
  assert.deepEqual(input.Destination.ToAddresses, ['test@example.org']);
  assert.equal(input.Content.Simple.Body.Text.Data, 'Safe text');
  assert.equal(input.Content.Simple.Body.Html, undefined);
  const failing = createInquirySesTransport({ region: 'us-west-2', fromEmail: 'contact@intex.lotholmstead.com',
    client: { async send() { const error = new Error('private recipient@example.org'); error.name = 'MessageRejected'; throw error; } } });
  await assert.rejects(() => failing.send({ to: 'test@example.org', subject: 'Hi', text: 'Safe' }), /^Error: MessageRejected$/u);
});
