import { z } from 'zod';

// Request schemas
export const CreateTenantSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  primaryLocale: z.string().default('en-US'),
});

export const CreateArticleSchema = z.object({
  tenantId: z.string().uuid('Invalid tenant ID'),
  title: z.string().min(1, 'Title is required'),
  body: z.string().min(1, 'Body is required'),
  publishedYear: z.number().int().min(1900).max(2100),
  aliases: z.array(z.string()).optional().default([]),
  topicIds: z.array(z.string().uuid()).optional().default([]),
});

export const UpdateArticleSchema = z.object({
  title: z.string().min(1).optional(),
  body: z.string().min(1).optional(),
  publishedYear: z.number().int().min(1900).max(2100).optional(),
  aliases: z.array(z.string()).optional(),
  topicIds: z.array(z.string().uuid()).optional(),
  needsReview: z.boolean().optional(),
});

export const ListArticlesQuerySchema = z.object({
  tenantId: z.string().uuid().optional(),
  title: z.string().optional(),
  publishedYear: z.coerce.number().int().optional(),
  topicId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const CreateTopicSchema = z.object({
  name: z.string().min(1, 'Name is required'),
});

// Response types (dates as ISO strings for SQLite compatibility)
export interface ArticleResponse {
  id: string;
  tenantId: string;
  title: string;
  body: string;
  publishedYear: number;
  needsReview: boolean;
  aliases: string[];
  topics: { id: string; name: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface TenantResponse {
  id: string;
  name: string;
  primaryLocale: string;
  createdAt: string;
  updatedAt: string;
}

export interface DuplicateWarningResponse {
  id: string;
  newArticleId: string;
  existingArticleId: string;
  matchType: string;
  matchedValue: string;
  resolved: boolean;
  createdAt: string;
}

// Event types
export interface DuplicateArticleWarningEvent {
  newArticleId: string;
  existingArticleId: string;
  tenantId: string;
  matchType: 'title' | 'alias';
  matchedValue: string;
  timestamp: Date;
}

export type CreateTenant = z.infer<typeof CreateTenantSchema>;
export type CreateArticle = z.infer<typeof CreateArticleSchema>;
export type UpdateArticle = z.infer<typeof UpdateArticleSchema>;
export type ListArticlesQuery = z.infer<typeof ListArticlesQuerySchema>;
export type CreateTopic = z.infer<typeof CreateTopicSchema>;
