import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';
import {
  BusinessPlanRecord,
  ChatMessageRecord,
  ReportRecord,
  UserRecord,
} from '../types/domain.js';

interface LocalStoreShape {
  users: UserRecord[];
  plans: BusinessPlanRecord[];
  reports: ReportRecord[];
  messages: ChatMessageRecord[];
}

const LOCAL_DATA_DIR = path.resolve(process.cwd(), '.local-data');
const LOCAL_DATA_FILE = path.join(LOCAL_DATA_DIR, 'store.json');

let prisma: PrismaClient | null = null;
let storageMode: 'POSTGRESQL_PRISMA' | 'LOCAL_JSON_DEV_FALLBACK' = 'LOCAL_JSON_DEV_FALLBACK';

function ensureLocalFile(): LocalStoreShape {
  if (!fs.existsSync(LOCAL_DATA_DIR)) {
    fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LOCAL_DATA_FILE)) {
    const empty: LocalStoreShape = { users: [], plans: [], reports: [], messages: [] };
    fs.writeFileSync(LOCAL_DATA_FILE, JSON.stringify(empty, null, 2), 'utf-8');
    return empty;
  }
  try {
    return JSON.parse(fs.readFileSync(LOCAL_DATA_FILE, 'utf-8')) as LocalStoreShape;
  } catch {
    const empty: LocalStoreShape = { users: [], plans: [], reports: [], messages: [] };
    fs.writeFileSync(LOCAL_DATA_FILE, JSON.stringify(empty, null, 2), 'utf-8');
    return empty;
  }
}

function saveLocalFile(data: LocalStoreShape): void {
  if (!fs.existsSync(LOCAL_DATA_DIR)) {
    fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(LOCAL_DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

const makeId = (prefix: string) => `${prefix}_${crypto.randomBytes(8).toString('hex')}`;

export async function initDatabase(): Promise<'POSTGRESQL_PRISMA' | 'LOCAL_JSON_DEV_FALLBACK'> {
  if (!env.databaseUrl) {
    storageMode = 'LOCAL_JSON_DEV_FALLBACK';
    ensureLocalFile();
    console.log('[DB] No DATABASE_URL configured. Using local persisted JSON store (.local-data/store.json).');
    return storageMode;
  }

  try {
    const client = new PrismaClient();
    await client.$connect();
    await client.$queryRaw`SELECT 1`;
    prisma = client;
    storageMode = 'POSTGRESQL_PRISMA';
    console.log('[DB] Connected to PostgreSQL via Prisma ORM.');
    return storageMode;
  } catch (err) {
    if (env.useLocalFallbackIfNoDb) {
      storageMode = 'LOCAL_JSON_DEV_FALLBACK';
      ensureLocalFile();
      console.warn(
        '[DB] PostgreSQL unreachable; running in LOCAL_JSON_DEV_FALLBACK mode (.local-data/store.json). Start Docker/Postgres to use Prisma PostgreSQL.'
      );
      return storageMode;
    }
    throw err;
  }
}

export function getStorageMode() {
  return storageMode;
}

export const db = {
  users: {
    async findByEmail(email: string): Promise<UserRecord | null> {
      const normalized = email.trim().toLowerCase();
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const u = await prisma.user.findUnique({ where: { email: normalized } });
        if (!u) return null;
        return {
          ...u,
          preferredLanguage: (u.preferredLanguage as UserRecord['preferredLanguage']) || 'hi',
          createdAt: u.createdAt.toISOString(),
          updatedAt: u.updatedAt.toISOString(),
        };
      }
      const store = ensureLocalFile();
      return store.users.find((u) => u.email.toLowerCase() === normalized) || null;
    },

    async findById(id: string): Promise<UserRecord | null> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const u = await prisma.user.findUnique({ where: { id } });
        if (!u) return null;
        return {
          ...u,
          preferredLanguage: (u.preferredLanguage as UserRecord['preferredLanguage']) || 'hi',
          createdAt: u.createdAt.toISOString(),
          updatedAt: u.updatedAt.toISOString(),
        };
      }
      const store = ensureLocalFile();
      return store.users.find((u) => u.id === id) || null;
    },

    async create(data: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserRecord> {
      const normalizedEmail = data.email.trim().toLowerCase();
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const u = await prisma.user.create({
          data: {
            name: data.name,
            email: normalizedEmail,
            phone: data.phone || null,
            passwordHash: data.passwordHash,
            preferredLanguage: data.preferredLanguage,
            voiceEnabled: data.voiceEnabled,
            villageOrTown: data.villageOrTown || null,
            district: data.district || null,
            state: data.state || null,
          },
        });
        return {
          ...u,
          preferredLanguage: (u.preferredLanguage as UserRecord['preferredLanguage']) || 'hi',
          createdAt: u.createdAt.toISOString(),
          updatedAt: u.updatedAt.toISOString(),
        };
      }
      const store = ensureLocalFile();
      const now = new Date().toISOString();
      const record: UserRecord = {
        ...data,
        email: normalizedEmail,
        id: makeId('usr'),
        createdAt: now,
        updatedAt: now,
      };
      store.users.push(record);
      saveLocalFile(store);
      return record;
    },

    async update(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const u = await prisma.user.update({
          where: { id },
          data: {
            name: patch.name,
            phone: patch.phone,
            preferredLanguage: patch.preferredLanguage,
            voiceEnabled: patch.voiceEnabled,
            villageOrTown: patch.villageOrTown,
            district: patch.district,
            state: patch.state,
          },
        });
        return {
          ...u,
          preferredLanguage: (u.preferredLanguage as UserRecord['preferredLanguage']) || 'hi',
          createdAt: u.createdAt.toISOString(),
          updatedAt: u.updatedAt.toISOString(),
        };
      }
      const store = ensureLocalFile();
      const idx = store.users.findIndex((u) => u.id === id);
      if (idx === -1) return null;
      store.users[idx] = { ...store.users[idx], ...patch, updatedAt: new Date().toISOString() };
      saveLocalFile(store);
      return store.users[idx];
    },

    async deleteAllUserData(userId: string): Promise<void> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        await prisma.chatMessage.deleteMany({ where: { userId } });
        await prisma.report.deleteMany({ where: { userId } });
        await prisma.businessPlan.deleteMany({ where: { userId } });
        await prisma.user.delete({ where: { id: userId } });
        return;
      }
      const store = ensureLocalFile();
      store.messages = store.messages.filter((m) => m.userId !== userId);
      store.reports = store.reports.filter((r) => r.userId !== userId);
      store.plans = store.plans.filter((p) => p.userId !== userId);
      store.users = store.users.filter((u) => u.id !== userId);
      saveLocalFile(store);
    },
  },

  plans: {
    async listByUser(userId?: string | null): Promise<BusinessPlanRecord[]> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const rows = await prisma.businessPlan.findMany({
          where: userId ? { userId } : undefined,
          orderBy: { updatedAt: 'desc' },
          take: 50,
        });
        return rows.map((p) => ({
          ...p,
          status: p.status as BusinessPlanRecord['status'],
          language: (p.language as BusinessPlanRecord['language']) || 'hi',
          onboardingData: (p.onboardingData as Record<string, unknown>) || null,
          marketAnalysis: (p.marketAnalysis as Record<string, unknown>) || null,
          feasibilityData: (p.feasibilityData as Record<string, unknown>) || null,
          loanCalculation: (p.loanCalculation as Record<string, unknown>) || null,
          repaymentPlan: (p.repaymentPlan as Record<string, unknown>) || null,
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        }));
      }
      const store = ensureLocalFile();
      return store.plans
        .filter((p) => (userId ? p.userId === userId : true))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async findById(id: string): Promise<BusinessPlanRecord | null> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const p = await prisma.businessPlan.findUnique({ where: { id } });
        if (!p) return null;
        return {
          ...p,
          status: p.status as BusinessPlanRecord['status'],
          language: (p.language as BusinessPlanRecord['language']) || 'hi',
          onboardingData: (p.onboardingData as Record<string, unknown>) || null,
          marketAnalysis: (p.marketAnalysis as Record<string, unknown>) || null,
          feasibilityData: (p.feasibilityData as Record<string, unknown>) || null,
          loanCalculation: (p.loanCalculation as Record<string, unknown>) || null,
          repaymentPlan: (p.repaymentPlan as Record<string, unknown>) || null,
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        };
      }
      const store = ensureLocalFile();
      return store.plans.find((p) => p.id === id) || null;
    },

    async create(data: Omit<BusinessPlanRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<BusinessPlanRecord> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const p = await prisma.businessPlan.create({
          data: {
            userId: data.userId || null,
            title: data.title,
            status: data.status,
            currentStep: data.currentStep,
            language: data.language,
            locationName: data.locationName || null,
            district: data.district || null,
            state: data.state || null,
            latitude: data.latitude ?? null,
            longitude: data.longitude ?? null,
            availableMargin: data.availableMargin ?? null,
            businessType: data.businessType || null,
            selectedBusiness: data.selectedBusiness || null,
            hasSpace: data.hasSpace ?? null,
            experienceLevel: data.experienceLevel || null,
            onboardingData: (data.onboardingData as object) || undefined,
            marketAnalysis: (data.marketAnalysis as object) || undefined,
            feasibilityData: (data.feasibilityData as object) || undefined,
            loanCalculation: (data.loanCalculation as object) || undefined,
            repaymentPlan: (data.repaymentPlan as object) || undefined,
          },
        });
        return {
          ...p,
          status: p.status as BusinessPlanRecord['status'],
          language: (p.language as BusinessPlanRecord['language']) || 'hi',
          onboardingData: (p.onboardingData as Record<string, unknown>) || null,
          marketAnalysis: (p.marketAnalysis as Record<string, unknown>) || null,
          feasibilityData: (p.feasibilityData as Record<string, unknown>) || null,
          loanCalculation: (p.loanCalculation as Record<string, unknown>) || null,
          repaymentPlan: (p.repaymentPlan as Record<string, unknown>) || null,
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        };
      }
      const store = ensureLocalFile();
      const now = new Date().toISOString();
      const rec: BusinessPlanRecord = {
        ...data,
        id: makeId('pln'),
        createdAt: now,
        updatedAt: now,
      };
      store.plans.push(rec);
      saveLocalFile(store);
      return rec;
    },

    async update(id: string, patch: Partial<BusinessPlanRecord>): Promise<BusinessPlanRecord | null> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const p = await prisma.businessPlan.update({
          where: { id },
          data: {
            title: patch.title,
            status: patch.status,
            currentStep: patch.currentStep,
            language: patch.language,
            locationName: patch.locationName,
            district: patch.district,
            state: patch.state,
            latitude: patch.latitude,
            longitude: patch.longitude,
            availableMargin: patch.availableMargin,
            businessType: patch.businessType,
            selectedBusiness: patch.selectedBusiness,
            hasSpace: patch.hasSpace,
            experienceLevel: patch.experienceLevel,
            onboardingData: patch.onboardingData as object | undefined,
            marketAnalysis: patch.marketAnalysis as object | undefined,
            feasibilityData: patch.feasibilityData as object | undefined,
            loanCalculation: patch.loanCalculation as object | undefined,
            repaymentPlan: patch.repaymentPlan as object | undefined,
          },
        });
        return {
          ...p,
          status: p.status as BusinessPlanRecord['status'],
          language: (p.language as BusinessPlanRecord['language']) || 'hi',
          onboardingData: (p.onboardingData as Record<string, unknown>) || null,
          marketAnalysis: (p.marketAnalysis as Record<string, unknown>) || null,
          feasibilityData: (p.feasibilityData as Record<string, unknown>) || null,
          loanCalculation: (p.loanCalculation as Record<string, unknown>) || null,
          repaymentPlan: (p.repaymentPlan as Record<string, unknown>) || null,
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        };
      }
      const store = ensureLocalFile();
      const idx = store.plans.findIndex((p) => p.id === id);
      if (idx === -1) return null;
      store.plans[idx] = { ...store.plans[idx], ...patch, updatedAt: new Date().toISOString() };
      saveLocalFile(store);
      return store.plans[idx];
    },

    async remove(id: string): Promise<boolean> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        await prisma.businessPlan.delete({ where: { id } });
        return true;
      }
      const store = ensureLocalFile();
      const len = store.plans.length;
      store.plans = store.plans.filter((p) => p.id !== id);
      saveLocalFile(store);
      return store.plans.length < len;
    },
  },

  reports: {
    async listByUser(userId?: string | null): Promise<ReportRecord[]> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const rows = await prisma.report.findMany({
          where: userId ? { userId } : undefined,
          orderBy: { createdAt: 'desc' },
          take: 50,
        });
        return rows.map((r) => ({
          ...r,
          language: (r.language as ReportRecord['language']) || 'hi',
          reportData: (r.reportData as Record<string, unknown>) || {},
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        }));
      }
      const store = ensureLocalFile();
      return store.reports
        .filter((r) => (userId ? r.userId === userId : true))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    async findById(id: string): Promise<ReportRecord | null> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const r = await prisma.report.findUnique({ where: { id } });
        if (!r) return null;
        return {
          ...r,
          language: (r.language as ReportRecord['language']) || 'hi',
          reportData: (r.reportData as Record<string, unknown>) || {},
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        };
      }
      const store = ensureLocalFile();
      return store.reports.find((r) => r.id === id) || null;
    },

    async create(data: Omit<ReportRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<ReportRecord> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const r = await prisma.report.create({
          data: {
            userId: data.userId || null,
            planId: data.planId || null,
            title: data.title,
            language: data.language,
            isDemo: data.isDemo,
            reportData: data.reportData as object,
          },
        });
        return {
          ...r,
          language: (r.language as ReportRecord['language']) || 'hi',
          reportData: (r.reportData as Record<string, unknown>) || {},
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        };
      }
      const store = ensureLocalFile();
      const now = new Date().toISOString();
      const rec: ReportRecord = {
        ...data,
        id: makeId('rpt'),
        createdAt: now,
        updatedAt: now,
      };
      store.reports.push(rec);
      saveLocalFile(store);
      return rec;
    },
  },

  messages: {
    async create(data: Omit<ChatMessageRecord, 'id' | 'createdAt'>): Promise<ChatMessageRecord> {
      if (storageMode === 'POSTGRESQL_PRISMA' && prisma) {
        const m = await prisma.chatMessage.create({
          data: {
            userId: data.userId || null,
            sessionId: data.sessionId,
            role: data.role,
            content: data.content,
            language: data.language,
            source: data.source || null,
          },
        });
        return {
          ...m,
          role: m.role as 'user' | 'assistant',
          language: (m.language as ChatMessageRecord['language']) || 'hi',
          createdAt: m.createdAt.toISOString(),
        };
      }
      const store = ensureLocalFile();
      const rec: ChatMessageRecord = {
        ...data,
        id: makeId('msg'),
        createdAt: new Date().toISOString(),
      };
      store.messages.push(rec);
      saveLocalFile(store);
      return rec;
    },
  },
};
