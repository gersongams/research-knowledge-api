import { eq } from 'drizzle-orm';
import { db, topics } from '../db/index.js';
import { CreateTopic } from '../types/index.js';

export interface TopicResponse {
  id: string;
  name: string;
  createdAt: string;
}

export class TopicService {
  async list(): Promise<TopicResponse[]> {
    const result = await db.query.topics.findMany({
      orderBy: (topics, { asc }) => [asc(topics.name)],
    });

    return result.map(t => ({
      id: t.id,
      name: t.name,
      createdAt: t.createdAt,
    }));
  }

  async getById(id: string): Promise<TopicResponse | null> {
    const topic = await db.query.topics.findFirst({
      where: eq(topics.id, id),
    });

    if (!topic) return null;

    return {
      id: topic.id,
      name: topic.name,
      createdAt: topic.createdAt,
    };
  }

  async create(data: CreateTopic): Promise<TopicResponse> {
    const [newTopic] = await db.insert(topics).values({
      name: data.name,
    }).returning();

    return {
      id: newTopic.id,
      name: newTopic.name,
      createdAt: newTopic.createdAt,
    };
  }

  async delete(id: string): Promise<boolean> {
    const result = await db.delete(topics).where(eq(topics.id, id)).returning();
    return result.length > 0;
  }
}

export const topicService = new TopicService();
