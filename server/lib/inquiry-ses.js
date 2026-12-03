import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';

export function createInquirySesTransport({ region, fromEmail, client } = {}) {
  if (typeof region !== 'string' || !/^[a-z]{2}-[a-z]+-\d$/u.test(region)
    || typeof fromEmail !== 'string' || !/^[^\s@]+@[^\s@]+$/u.test(fromEmail)) {
    throw new TypeError('An AWS region and verified sender email are required');
  }
  const ses = client ?? new SESv2Client({ region });
  return {
    async send({ to, subject, text }) {
      try {
        const result = await ses.send(new SendEmailCommand({
          FromEmailAddress: fromEmail,
          Destination: { ToAddresses: [to] },
          Content: { Simple: {
            Subject: { Data: subject, Charset: 'UTF-8' },
            Body: { Text: { Data: text, Charset: 'UTF-8' } },
          } },
        }));
        return { messageId: result.MessageId };
      } catch (error) {
        // SDK messages can contain recipient addresses. Persist only a safe error code.
        throw new Error(typeof error?.name === 'string' && /^[A-Za-z0-9]+$/u.test(error.name)
          ? error.name : 'ses_delivery_failed');
      }
    },
  };
}
