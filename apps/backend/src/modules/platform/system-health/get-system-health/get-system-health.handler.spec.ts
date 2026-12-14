import { Test } from '@nestjs/testing';
import { createPrismaMock } from '../../../../../test/factories';
import { GetSystemHealthHandler } from './get-system-health.handler';
import { PrismaService } from '../../../../infrastructure/database/prisma.service';
import { RedisService } from '../../../../infrastructure/cache/redis.service';
import { BullMqService } from '../../../../infrastructure/queue/bull-mq.service';
import { MinioService } from '../../../../infrastructure/storage/minio.service';
describe('GetSystemHealthHandler', () => {
  let handler: GetSystemHealthHandler;
  let prisma: { $queryRaw: jest.Mock };
  let redis: { getClient: jest.Mock };
  let redisClient: { ping: jest.Mock };
  let bullmq: { getQueue: jest.Mock };
  let bullmqQueue: { getWaitingCount: jest.Mock };
  let minio: { bucketExists: jest.Mock };

  beforeEach(async () => {
    prisma = createPrismaMock({}, { $queryRaw: [{ '?column?': 1 }] });
    redisClient = { ping: jest.fn().mockResolvedValue('PONG') };
    redis = { getClient: jest.fn().mockReturnValue(redisClient) };
    bullmqQueue = { getWaitingCount: jest.fn().mockResolvedValue(0) };
    bullmq = { getQueue: jest.fn().mockReturnValue(bullmqQueue) };
    minio = { bucketExists: jest.fn().mockResolvedValue(true) };

    // Mock global fetch for resend probe
    global.fetch = jest.fn().mockResolvedValue({ status: 200 }) as unknown as typeof fetch;
    process.env.RESEND_API_KEY = 're_xxx';
    process.env.MINIO_BUCKET = 'test-bucket';

    const module = await Test.createTestingModule({
      providers: [
        GetSystemHealthHandler,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redis },
        { provide: BullMqService, useValue: bullmq },
        { provide: MinioService, useValue: minio },
      ],
    }).compile();
    handler = module.get(GetSystemHealthHandler);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    delete process.env.RESEND_API_KEY;
    delete process.env.MINIO_BUCKET;
  });

  it('returns overall=ok when every subsystem is healthy', async () => {
    const result = await handler.execute();
    expect(result.overall).toBe('ok');
    expect(result.subsystems).toHaveLength(5);
    expect(result.subsystems.map((s) => s.name).sort()).toEqual(
      ['bullmq', 'minio', 'postgres', 'redis', 'resend'],
    );
    expect(result.subsystems.every((s) => s.status === 'ok')).toBe(true);
  });

  it('marks postgres down when $queryRaw rejects', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));
    const result = await handler.execute();
    const pg = result.subsystems.find((s) => s.name === 'postgres')!;
    expect(pg.status).toBe('down');
    expect(pg.detail).toContain('connection refused');
    expect(result.overall).toBe('down');
  });

  it('marks redis down when ping rejects', async () => {
    redisClient.ping.mockRejectedValue(new Error('redis offline'));
    const result = await handler.execute();
    expect(result.subsystems.find((s) => s.name === 'redis')!.status).toBe('down');
  });

  it('marks redis degraded when ping returns unexpected value', async () => {
    redisClient.ping.mockResolvedValue('NOT_PONG');
    const result = await handler.execute();
    const r = result.subsystems.find((s) => s.name === 'redis')!;
    expect(r.status).toBe('degraded');
    expect(r.detail).toContain('unexpected ping');
  });

  it('clears probe timers once all health reads finish', async () => {
    jest.useFakeTimers();
    await handler.execute();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('reports a stalled queue as down after five seconds', async () => {
    jest.useFakeTimers();
    bullmqQueue.getWaitingCount.mockReturnValue(new Promise(() => {}));
    const pending = handler.execute();
    await jest.advanceTimersByTimeAsync(5000);
    const result = await pending;
    expect(result.subsystems.find((s) => s.name === 'bullmq')).toMatchObject({
      status: 'down', detail: 'probe_timeout_5000ms',
    });
    expect(jest.getTimerCount()).toBe(0);
  });

  it.each([0, 12])('checks the mail queue without consuming its %i waiting jobs', async (count) => {
    bullmqQueue.getWaitingCount.mockResolvedValue(count);
    const result = await handler.execute();
    expect(bullmq.getQueue).toHaveBeenCalledWith('platform-mail');
    expect(bullmqQueue.getWaitingCount).toHaveBeenCalledTimes(1);
    expect(result.subsystems.find((s) => s.name === 'bullmq')!.status).toBe('ok');
  });

  it('reports a failed queue read even when the cache connection is healthy', async () => {
    bullmqQueue.getWaitingCount.mockRejectedValue(new Error('queue offline'));
    const result = await handler.execute();
    expect(result.subsystems.find((s) => s.name === 'redis')!.status).toBe('ok');
    expect(result.subsystems.find((s) => s.name === 'bullmq')).toMatchObject({
      status: 'down', detail: 'queue offline',
    });
    expect(result.overall).toBe('down');
  });

  it.each([-1, NaN, 0.5])('marks invalid queue count %p as degraded', async (count) => {
    bullmqQueue.getWaitingCount.mockResolvedValue(count);
    const result = await handler.execute();
    expect(result.subsystems.find((s) => s.name === 'bullmq')!.status).toBe('degraded');
    expect(result.overall).toBe('degraded');
  });

  it('marks minio degraded when bucket does not exist', async () => {
    minio.bucketExists.mockResolvedValue(false);
    const result = await handler.execute();
    const m = result.subsystems.find((s) => s.name === 'minio')!;
    expect(m.status).toBe('degraded');
    expect(m.detail).toContain('missing');
  });

  it('marks resend degraded when env not set', async () => {
    delete process.env.RESEND_API_KEY;
    const result = await handler.execute();
    expect(result.subsystems.find((s) => s.name === 'resend')!.status).toBe('degraded');
  });

  it('records latencyMs for every subsystem', async () => {
    const result = await handler.execute();
    expect(result.subsystems.every((s) => typeof s.latencyMs === 'number' && s.latencyMs >= 0)).toBe(true);
  });

  it('overall = degraded when at least one subsystem is degraded but none is down', async () => {
    delete process.env.RESEND_API_KEY; // resend → degraded
    const result = await handler.execute();
    expect(result.overall).toBe('degraded');
  });
});
