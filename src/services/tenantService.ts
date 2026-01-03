import { eq } from 'drizzle-orm';
import { db, tenants } from '../db/index.js';
import { CreateTenant, TenantResponse } from '../types/index.js';

export class TenantService {
  async list(): Promise<TenantResponse[]> {
    const result = await db.query.tenants.findMany({
      orderBy: (tenants, { asc }) => [asc(tenants.name)],
    });

    return result.map(t => ({
      id: t.id,
      name: t.name,
      primaryLocale: t.primaryLocale,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    }));
  }

  async getById(id: string): Promise<TenantResponse | null> {
    const tenant = await db.query.tenants.findFirst({
      where: eq(tenants.id, id),
    });

    if (!tenant) return null;

    return {
      id: tenant.id,
      name: tenant.name,
      primaryLocale: tenant.primaryLocale,
      createdAt: tenant.createdAt,
      updatedAt: tenant.updatedAt,
    };
  }

  async create(data: CreateTenant): Promise<TenantResponse> {
    const [newTenant] = await db.insert(tenants).values({
      name: data.name,
      primaryLocale: data.primaryLocale,
    }).returning();

    return {
      id: newTenant.id,
      name: newTenant.name,
      primaryLocale: newTenant.primaryLocale,
      createdAt: newTenant.createdAt,
      updatedAt: newTenant.updatedAt,
    };
  }

  async delete(id: string): Promise<boolean> {
    const result = await db.delete(tenants).where(eq(tenants.id, id)).returning();
    return result.length > 0;
  }
}

export const tenantService = new TenantService();
