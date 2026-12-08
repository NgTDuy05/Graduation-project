import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisCacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisCacheService.name);
  private client: Redis | null = null;
  private isConnected = false;
  private readonly memoryCounters = new Map<string, { count: number; expiresAt: number }>();

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    const rawUrl =
      this.configService.get<string>('REDIS_URL') || process.env.REDIS_URL || '';
    const redisUrl = rawUrl.trim().replace(/^["']|["']$/g, '');

    if (!redisUrl) {
      this.logger.warn('REDIS_URL chưa được cấu hình — BackEnd chạy ở chế độ bỏ qua cache.');
      return;
    }

    this.client = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      connectTimeout: 5000,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => {
        if (times > 5) return null;
        return Math.min(times * 500, 3000);
      },
    });

    this.client.on('ready', () => {
      this.isConnected = true;
      this.logger.log('Kết nối Redis Cache (Upstash) thành công');
    });

    this.client.on('close', () => {
      this.isConnected = false;
    });

    this.client.on('error', (err) => {
      this.isConnected = false;
      this.logger.warn(`Lỗi Redis Cache: ${err.message}`);
    });

    try {
      await this.client.connect();
      await this.client.ping();
      this.isConnected = true;
    } catch (err) {
      this.isConnected = false;
      this.logger.warn(
        `Không thể kết nối Redis lúc khởi động, tạm fallback sang DB: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      try {
        await this.client.quit();
      } catch {
        this.client.disconnect();
      }
    }
  }

  isReady(): boolean {
    return Boolean(this.client && this.isConnected && this.client.status === 'ready');
  }

  /**
   * Đọc giá trị JSON từ Redis theo key
   */
  async get<T>(key: string): Promise<T | null> {
    if (!this.isReady() || !this.client) return null;
    try {
      const raw = await this.client.get(key);
      if (raw === null) return null;
      return JSON.parse(raw) as T;
    } catch (err) {
      this.logger.warn(
        `Redis GET thất bại (${key}): ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  /**
   * Ghi giá trị JSON vào Redis kèm thời gian sống TTL (giây)
   */
  async set<T>(key: string, value: T, ttlSeconds = 300): Promise<void> {
    if (!this.isReady() || !this.client) return;
    try {
      const payload = JSON.stringify(value);
      if (ttlSeconds > 0) {
        await this.client.set(key, payload, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, payload);
      }
    } catch (err) {
      this.logger.warn(
        `Redis SET thất bại (${key}): ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /**
   * Pattern Cache-Aside: ưu tiên đọc từ cache, nếu miss thì gọi fetcher rồi lưu vào Redis
   */
  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    fetcher: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const fresh = await fetcher();
    if (fresh !== null && fresh !== undefined) {
      await this.set(key, fresh, ttlSeconds);
    }
    return fresh;
  }

  /**
   * Xoá một hoặc nhiều key cache cụ thể
   */
  async del(...keys: string[]): Promise<void> {
    if (!this.isReady() || !this.client || keys.length === 0) return;
    try {
      await this.client.del(...keys);
    } catch (err) {
      this.logger.warn(
        `Redis DEL thất bại: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /**
   * Xoá các key theo tiền tố bằng SCAN (không block server như lệnh KEYS)
   */
  async delByPrefix(prefix: string): Promise<void> {
    if (!this.isReady() || !this.client) return;
    try {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await this.client.scan(
          cursor,
          'MATCH',
          `${prefix}*`,
          'COUNT',
          100,
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          await this.client.del(...keys);
        }
      } while (cursor !== '0');
    } catch (err) {
      this.logger.warn(
        `Redis delByPrefix thất bại (${prefix}): ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /**
   * Đọc giá trị bộ đếm số nguyên (dùng cho rate limit / quota hàng ngày)
   */
  async getNumber(key: string): Promise<number> {
    if (this.isReady() && this.client) {
      try {
        const val = await this.client.get(key);
        return val ? Number(val) || 0 : 0;
      } catch (err) {
        this.logger.warn(
          `Redis GET counter thất bại (${key}): ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }

    const mem = this.memoryCounters.get(key);
    if (!mem || Date.now() > mem.expiresAt) {
      this.memoryCounters.delete(key);
      return 0;
    }
    return mem.count;
  }

  /**
   * Tăng bộ đếm atomic +1 và gắn TTL khi tạo mới (fallback sang RAM nếu Redis tạm mất kết nối)
   */
  async incrWithTtl(key: string, ttlSeconds: number): Promise<number> {
    if (this.isReady() && this.client) {
      try {
        const nextVal = await this.client.incr(key);
        if (nextVal === 1 && ttlSeconds > 0) {
          await this.client.expire(key, ttlSeconds);
        }
        return nextVal;
      } catch (err) {
        this.logger.warn(
          `Redis INCR thất bại (${key}): ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }

    const now = Date.now();
    const existing = this.memoryCounters.get(key);
    if (!existing || now > existing.expiresAt) {
      const next = { count: 1, expiresAt: now + ttlSeconds * 1000 };
      this.memoryCounters.set(key, next);
      return 1;
    }
    existing.count += 1;
    return existing.count;
  }

  /**
   * Kiểm tra trạng thái và độ trễ tới Redis
   */
  async ping(): Promise<{ enabled: boolean; connected: boolean; latencyMs?: number }> {
    if (!this.client) {
      return { enabled: false, connected: false };
    }
    try {
      const start = Date.now();
      await this.client.ping();
      return { enabled: true, connected: true, latencyMs: Date.now() - start };
    } catch {
      return { enabled: true, connected: false };
    }
  }
}
