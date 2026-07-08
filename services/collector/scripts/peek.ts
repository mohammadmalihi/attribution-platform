import { config } from '../src/config.js';
import { createRedis } from '../src/redis.js';
import { createQueues, QUEUE_NAMES, type QueueKey } from '../src/queue.js';

const main = async (): Promise<void> => {
  const redis = createRedis();
  const queues = createQueues(redis);

  for (const key of Object.keys(QUEUE_NAMES) as QueueKey[]) {
    const queue = queues[key];
    const counts = await queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
    const recent = await queue.getJobs(['waiting', 'completed'], 0, 4);
    process.stdout.write(`\n[${QUEUE_NAMES[key]}] prefix=${config.queuePrefix}\n`);
    process.stdout.write(`  counts: ${JSON.stringify(counts)}\n`);
    for (const job of recent) {
      const data = job.data as { event_name?: string; event_id?: string };
      process.stdout.write(`  job ${job.id} ${data.event_name ?? '?'} ${data.event_id ?? ''}\n`);
    }
  }

  await Promise.all(Object.values(queues).map((queue) => queue.close()));
  await redis.quit();
};

void main();
