import { Logger } from '@nestjs/common';

export function createStubQueue(queueName: string) {
  const logger = new Logger(`StubQueue:${queueName}`);

  return {
    add: async (jobName: string, _data?: unknown) => {
      logger.warn(`Redis disabled — dropped job "${jobName}" on queue "${queueName}"`);
      return { id: 'stub' };
    },
  };
}
