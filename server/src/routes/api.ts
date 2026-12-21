import { Router } from 'express';
import { z } from 'zod';
import { BUSINESS_CATEGORIES, DATA_REFERENCE_DATE, LOAN_SCHEMES } from '../data/seedData.js';
import { db, getStorageMode } from '../db/repository.js';
import { AuthedRequest, optionalAuth } from '../middleware/auth.js';
import { analyzeLocalMarket, discoverBusinesses } from '../services/advisoryService.js';
import { AiServiceError, generateAdvisoryReply, getAiStatus } from '../services/aiService.js';
import { buildGramSathiFeasibility, generateGramSathiReply } from '../services/gramsathiEngine.js';
import {
  getDistrictsForState,
  getStatesList,
  lookupByPincode,
  reverseGeocodeCoords,
  searchLocationsIndia,
} from '../services/locationService.js';
import {
  SpeechServiceError,
  getSpeechStatus,
  synthesizeSpeechMp3,
  transcribeAudioBase64,
} from '../services/speechService.js';
import {
  buildIntegratedFinancialRoadmap,
  buildMonthlyCashFlowProjection,
  calculateFeasibility,
  calculateLoanDetails,
} from '../services/financeEngine.js';
import { analyzeLocalPricing } from '../services/pricingEngine.js';
import { getTop3OpportunitiesForLocation } from '../services/marketIntelligence.js';
import { generateReportPdfBuffer } from '../services/pdfService.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Vyapar Shakti API',
    storageMode: getStorageMode(),
    ai: getAiStatus(),
    speech: getSpeechStatus(),
    dataReferenceDate: DATA_REFERENCE_DATE,
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/ai/status', (_req, res) => {
  res.json(getAiStatus());
});

apiRouter.get('/speech/status', (_req, res) => {
  res.json(getSpeechStatus());
});

apiRouter.post('/speech/transcribe', async (req, res, next) => {
  try {
    const schema = z.object({
      audioBase64: z.string().min(10),
      mimeType: z.string().max(80).optional(),
      language: z.enum(['hi', 'gu', 'en']).default('hi'),
    });
    const parsed = schema.parse(req.body);
    const result = await transcribeAudioBase64(parsed);
    return res.json(result);
  } catch (err) {
    if (err instanceof SpeechServiceError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
});

apiRouter.post('/speech/synthesize', async (req, res, next) => {
  try {
    const schema = z.object({
      text: z.string().min(1).max(4500),
      language: z.enum(['hi', 'gu', 'en']).default('hi'),
    });
    const parsed = schema.parse(req.body);
    const result = await synthesizeSpeechMp3(parsed);
    return res.json(result);
  } catch (err) {
    if (err instanceof SpeechServiceError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
});

apiRouter.get('/categories', (_req, res) => {
  res.json({ categories: BUSINESS_CATEGORIES, dataReferenceDate: DATA_REFERENCE_DATE });
});

// Comprehensive Indian Location APIs (States/UTs, Districts/Talukas, PIN Code, Search, GPS Reverse Geocode)
apiRouter.get('/locations/states', (_req, res) => {
  res.json({ states: getStatesList() });
});

apiRouter.get('/locations/districts', (req, res) => {
  const state = String(req.query.state || '').trim();
  if (!state) return res.status(400).json({ error: 'Query parameter "state" is required.' });
  res.json({ state, districts: getDistrictsForState(state) });
});

apiRouter.get('/locations/pincode/:pin', async (req, res, next) => {
  try {
    const result = await lookupByPincode(String(req.params.pin));
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

apiRouter.get('/locations/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const result = await searchLocationsIndia(q);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

apiRouter.post('/locations/reverse', async (req, res, next) => {
  try {
    const schema = z.object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    });
    const { lat, lng } = schema.parse(req.body);
    const place = await reverseGeocodeCoords(lat, lng);
    return res.json({ place });
  } catch (err) {
    return next(err);
  }
});

// GramSathi AI direct offline advisory & 6-part village report endpoint
apiRouter.post('/advisory/explain', (req, res, next) => {
  try {
    const schema = z.object({
      message: z.string().min(1).max(1500),
      language: z.enum(['hi', 'gu', 'en']).default('hi'),
      history: z
        .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) }))
        .max(12)
        .optional(),
      planContext: z.record(z.unknown()).optional().nullable(),
    });
    const parsed = schema.parse(req.body);
    const result = generateGramSathiReply(
      parsed.message,
      parsed.language,
      parsed.history || [],
      parsed.planContext as any
    );
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

apiRouter.post('/gramsathi/report', (req, res, next) => {
  try {
    const schema = z.object({
      locationName: z.string().max(150).default(''),
      sector: z.string().max(80).default('dairy'),
      availableMargin: z.number().min(0).max(100000000).default(100000),
      language: z.enum(['hi', 'gu', 'en']).default('en'),
      planContext: z.record(z.unknown()).optional().nullable(),
    });
    const parsed = schema.parse(req.body);
    const result = buildGramSathiFeasibility(
      parsed.locationName,
      parsed.sector,
      parsed.availableMargin,
      parsed.language,
      parsed.planContext as any
    );
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

apiRouter.get('/schemes', (_req, res) => {
  res.json({ schemes: LOAN_SCHEMES, dataReferenceDate: DATA_REFERENCE_DATE });
});

apiRouter.post('/businesses/discover', (req, res, next) => {
  try {
    const schema = z.object({
      locationName: z.string().max(150).default(''),
      availableMargin: z.number().min(0).max(100000000),
      businessType: z.string().max(80).optional(),
      hasSpace: z.boolean().optional(),
      existingEquipment: z.string().max(200).optional(),
      preferredScale: z.enum(['MICRO', 'SMALL', 'GROWING']).optional(),
      competitorCount: z.number().min(0).max(500).optional().nullable(),
      experienceLevel: z.enum(['BEGINNER', 'SOME', 'EXPERIENCED']).optional(),
      language: z.enum(['hi', 'gu', 'en']).optional(),
    });
    const parsed = schema.parse(req.body);
    return res.json(discoverBusinesses(parsed));
  } catch (err) {
    return next(err);
  }
});

apiRouter.post('/market/analyze', async (req, res, next) => {
  try {
    const schema = z.object({
      locationName: z.string().min(1).max(150),
      radiusKm: z.number().min(5).max(10).default(7),
      businessSlug: z.string().max(80).default('dairy'),
      latitude: z.number().min(-90).max(90).optional(),
      longitude: z.number().min(-180).max(180).optional(),
      state: z.string().max(80).optional(),
      district: z.string().max(80).optional(),
      availableMargin: z.number().min(0).max(100000000).optional(),
      manualCompetitorCount: z.number().min(0).max(500).optional(),
      manualHouseholds: z.number().min(0).max(1000000).optional(),
      participationOverridePct: z.number().min(0.1).max(100).optional(),
      monthlyConsumptionOverride: z.number().min(0.1).max(500).optional(),
      hasSpace: z.boolean().optional(),
    });
    const parsed = schema.parse(req.body);
    const analysis = await analyzeLocalMarket(parsed);
    return res.json(analysis);
  } catch (err) {
    return next(err);
  }
});

// Top 3 Explainable Business Opportunities (0-100 transparent score)
apiRouter.post('/market/opportunities', (req, res, next) => {
  try {
    const schema = z.object({
      availableMargin: z.number().min(0).max(100000000).default(100000),
      district: z.string().max(80).optional(),
      state: z.string().max(80).optional(),
      hasSpace: z.boolean().optional(),
      mappedCompetitorCount: z.number().min(0).max(500).optional(),
      manualCompetitorCount: z.number().min(0).max(500).optional(),
      settlementCount: z.number().min(0).max(500).optional(),
      osmAvailable: z.boolean().optional(),
    });
    const parsed = schema.parse(req.body);
    return res.json({ opportunities: getTop3OpportunitiesForLocation(parsed) });
  } catch (err) {
    return next(err);
  }
});

// Local Product Pricing, AGMARKNET validation & Market Size (TAM/SAM/Initial)
apiRouter.post('/pricing/analyze', async (req, res, next) => {
  try {
    const schema = z.object({
      businessSlug: z.string().max(80).default('dairy'),
      productName: z.string().max(120).optional(),
      unit: z.string().max(40).optional(),
      purchaseCost: z.number().min(0).max(1000000),
      transportCost: z.number().min(0).max(100000).optional(),
      packagingCost: z.number().min(0).max(100000).optional(),
      storageCost: z.number().min(0).max(100000).optional(),
      labourCost: z.number().min(0).max(100000).optional(),
      otherCost: z.number().min(0).max(100000).optional(),
      desiredMarginPct: z.number().min(5).max(80).optional(),
      state: z.string().max(80).optional(),
      district: z.string().max(80).optional(),
      userObservedPrices: z
        .array(z.object({ name: z.string().max(80), unit: z.string().max(30), price: z.number().min(0).max(1000000) }))
        .max(20)
        .optional(),
      potentialCustomers: z.number().min(0).max(1000000).optional(),
      monthlyConsumptionUnits: z.number().min(0).max(1000).optional(),
      addressableHouseholds: z.number().min(0).max(5000000).optional(),
    });
    const parsed = schema.parse(req.body);
    const result = await analyzeLocalPricing(parsed);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

// Unified 17-value Business Financial Roadmap + 8 Warnings + Decision Summary
apiRouter.post('/financial/roadmap', (req, res, next) => {
  try {
    const schema = z.object({
      availableMargin: z.number().min(0).max(100000000),
      dailyCustomers: z.number().min(0).max(50000),
      sellingPrice: z.number().min(0).max(1000000),
      productCost: z.number().min(0).max(1000000),
      workingDaysPerMonth: z.number().min(1).max(31).optional(),
      rent: z.number().min(0).max(10000000),
      electricity: z.number().min(0).max(10000000),
      transport: z.number().min(0).max(10000000),
      employees: z.number().min(0).max(10000000),
      otherExpenses: z.number().min(0).max(10000000),
      workingCapitalMonths: z.number().min(0.5).max(6).optional(),
      equipmentCost: z.number().min(0).max(100000000).optional(),
      rentDeposit: z.number().min(0).max(10000000).optional(),
      initialStock: z.number().min(0).max(100000000).optional(),
      singleBuyerRisk: z.boolean().optional(),
      preferredScheme: z.enum(['AUTO', 'MICRO_FINANCE', 'TERM_LOAN']).optional(),
      moratoriumInterestMode: z.enum(['ACCRUED_SEPARATELY', 'CAPITALIZED']).optional(),
    });
    const parsed = schema.parse(req.body);
    return res.json(buildIntegratedFinancialRoadmap(parsed));
  } catch (err) {
    return next(err);
  }
});

// Dynamic AI-generated localized feasibility strategy (uses hosted open-source LLM)
apiRouter.post('/market/strategy', async (req, res, next) => {
  try {
    const schema = z.object({
      locationName: z.string().min(1).max(150),
      radiusKm: z.number().min(5).max(10).default(7),
      businessSlug: z.string().max(80).default('dairy'),
      availableMargin: z.number().min(0).max(100000000).default(100000),
      language: z.enum(['hi', 'gu', 'en']).default('hi'),
      state: z.string().max(80).optional(),
      district: z.string().max(80).optional(),
      manualCompetitorCount: z.number().min(0).max(500).optional(),
    });
    const parsed = schema.parse(req.body);
    const market = await analyzeLocalMarket(parsed);
    const prompt = `Generate a concise, practical, localized business strategy for ${market.businessCategory.name.en} in ${market.locationName} (${parsed.radiusKm} km radius, ~${market.demographics.estimatedHouseholdsInRadius} est. households, ${market.demographics.purchasingPowerTier} purchasing power tier, ${market.competitorsData.competitors.length} mapped OSM competitors, ${parsed.manualCompetitorCount || 0} user-added competitors, project cost ₹${market.projectCostUsed}). Cover: (1) local positioning & niche, (2) optimal pricing between ₹${market.pricingBenchmark.economyPrice}–₹${market.pricingBenchmark.valueAddPrice}, (3) single-buyer & seasonal risk mitigation, (4) practical first 30-day actions. Do not invent facts.`;
    const aiReply = await generateAdvisoryReply({
      message: prompt,
      language: parsed.language,
      planContext: {
        locationName: market.locationName,
        radiusKm: market.radiusKm,
        businessType: market.businessCategory.slug,
        selectedBusiness: market.businessCategory.name.en,
        availableMargin: parsed.availableMargin,
        observedCompetitorsCount: parsed.manualCompetitorCount ?? null,
      },
    });
    return res.json({ strategy: aiReply.reply, source: aiReply.source, model: aiReply.model, market });
  } catch (err) {
    if (err instanceof AiServiceError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
});

apiRouter.post('/market/competitors', async (req, res, next) => {
  try {
    const schema = z.object({
      locationName: z.string().min(1).max(150),
      radiusKm: z.number().min(5).max(10).default(7),
      businessSlug: z.string().max(80).default('dairy'),
      latitude: z.number().min(-90).max(90).optional(),
      longitude: z.number().min(-180).max(180).optional(),
    });
    const parsed = schema.parse(req.body);
    const analysis = await analyzeLocalMarket(parsed);
    return res.json(analysis.competitorsData);
  } catch (err) {
    return next(err);
  }
});

apiRouter.post('/feasibility/calculate', (req, res, next) => {
  try {
    const schema = z.object({
      dailyCustomers: z.number().min(0).max(50000),
      sellingPrice: z.number().min(0).max(1000000),
      productCost: z.number().min(0).max(1000000),
      workingDaysPerMonth: z.number().min(1).max(31).optional(),
      rent: z.number().min(0).max(10000000),
      electricity: z.number().min(0).max(10000000),
      transport: z.number().min(0).max(10000000),
      employees: z.number().min(0).max(10000000),
      otherExpenses: z.number().min(0).max(10000000),
      workingCapitalMonths: z.number().min(0.5).max(6).optional(),
      monthlyLoanEmiReserve: z.number().min(0).max(10000000).optional(),
    });
    const parsed = schema.parse(req.body);
    return res.json(calculateFeasibility(parsed));
  } catch (err) {
    return next(err);
  }
});

apiRouter.post('/loans/calculate', (req, res, next) => {
  try {
    const schema = z.object({
      availableMargin: z.number().min(0).max(100000000),
      preferredScheme: z.enum(['AUTO', 'MICRO_FINANCE', 'TERM_LOAN']).optional(),
      overrideProjectCost: z.number().min(0).max(100000000).optional(),
      moratoriumInterestMode: z.enum(['ACCRUED_SEPARATELY', 'CAPITALIZED']).optional(),
    });
    const parsed = schema.parse(req.body);
    return res.json(calculateLoanDetails(parsed));
  } catch (err) {
    return next(err);
  }
});

apiRouter.post('/repayment/schedule', (req, res, next) => {
  try {
    const schema = z.object({
      availableMargin: z.number().min(0).max(100000000),
      preferredScheme: z.enum(['AUTO', 'MICRO_FINANCE', 'TERM_LOAN']).optional(),
      moratoriumInterestMode: z.enum(['ACCRUED_SEPARATELY', 'CAPITALIZED']).optional(),
      monthlyRevenue: z.number().min(0).max(100000000).default(150000),
      monthlyOperatingExpenses: z.number().min(0).max(100000000).default(110000),
      monthsToProject: z.number().min(6).max(36).default(12),
    });
    const parsed = schema.parse(req.body);
    const loan = calculateLoanDetails({
      availableMargin: parsed.availableMargin,
      preferredScheme: parsed.preferredScheme,
      moratoriumInterestMode: parsed.moratoriumInterestMode,
    });
    const monthlyMoratInterest =
      loan.moratoriumQuarters > 0
        ? loan.moratoriumInterestEstimate / (loan.moratoriumQuarters * 3)
        : 0;
    const cashFlow = buildMonthlyCashFlowProjection(
      parsed.monthlyRevenue,
      parsed.monthlyOperatingExpenses,
      loan.quarterlyInstallment,
      loan.scheme.moratoriumMonths,
      loan.moratoriumInterestMode === 'ACCRUED_SEPARATELY' ? monthlyMoratInterest : 0,
      parsed.monthsToProject
    );
    return res.json({ loan, cashFlow });
  } catch (err) {
    return next(err);
  }
});

// Business Plans CRUD
apiRouter.get('/plans', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.json({ plans: [], requiresLogin: true });
    }
    const plans = await db.plans.listByUser(req.user.userId);
    return res.json({ plans });
  } catch (err) {
    return next(err);
  }
});

apiRouter.post('/plans', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(1).max(160),
      status: z.enum(['IN_PROGRESS', 'COMPLETED']).default('IN_PROGRESS'),
      currentStep: z.number().int().min(1).max(10).default(1),
      language: z.enum(['hi', 'gu', 'en']).default('hi'),
      locationName: z.string().max(150).optional().nullable(),
      district: z.string().max(100).optional().nullable(),
      state: z.string().max(100).optional().nullable(),
      latitude: z.number().optional().nullable(),
      longitude: z.number().optional().nullable(),
      availableMargin: z.number().optional().nullable(),
      businessType: z.string().max(80).optional().nullable(),
      selectedBusiness: z.string().max(160).optional().nullable(),
      hasSpace: z.boolean().optional().nullable(),
      experienceLevel: z.string().max(50).optional().nullable(),
      onboardingData: z.record(z.unknown()).optional().nullable(),
      marketAnalysis: z.record(z.unknown()).optional().nullable(),
      feasibilityData: z.record(z.unknown()).optional().nullable(),
      loanCalculation: z.record(z.unknown()).optional().nullable(),
      repaymentPlan: z.record(z.unknown()).optional().nullable(),
    });
    const parsed = schema.parse(req.body);
    const plan = await db.plans.create({
      ...parsed,
      userId: req.user?.userId || null,
    });
    return res.status(201).json({ plan });
  } catch (err) {
    return next(err);
  }
});

apiRouter.get('/plans/:id', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const plan = await db.plans.findById(String(req.params.id));
    if (!plan) return res.status(404).json({ error: 'Business plan not found.' });
    if (plan.userId && plan.userId !== req.user?.userId) {
      return res.status(403).json({ error: 'Not authorized to view this plan.' });
    }
    return res.json({ plan });
  } catch (err) {
    return next(err);
  }
});

apiRouter.put('/plans/:id', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const existing = await db.plans.findById(String(req.params.id));
    if (!existing) return res.status(404).json({ error: 'Business plan not found.' });
    if (existing.userId && existing.userId !== req.user?.userId) {
      return res.status(403).json({ error: 'Not authorized to modify this plan.' });
    }
    const updated = await db.plans.update(String(req.params.id), req.body);
    return res.json({ plan: updated });
  } catch (err) {
    return next(err);
  }
});

apiRouter.delete('/plans/:id', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const existing = await db.plans.findById(String(req.params.id));
    if (!existing) return res.status(404).json({ error: 'Business plan not found.' });
    if (existing.userId && existing.userId !== req.user?.userId) {
      return res.status(403).json({ error: 'Not authorized to delete this plan.' });
    }
    await db.plans.remove(String(req.params.id));
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

// Reports
apiRouter.get('/reports', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.json({ reports: [], requiresLogin: true });
    }
    const reports = await db.reports.listByUser(req.user.userId);
    return res.json({ reports });
  } catch (err) {
    return next(err);
  }
});

apiRouter.post('/reports/generate', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const schema = z.object({
      planId: z.string().optional().nullable(),
      title: z.string().min(1).max(160).default('Vyapar Shakti Business Report'),
      language: z.enum(['hi', 'gu', 'en']).default('hi'),
      isDemo: z.boolean().default(false),
      reportData: z.record(z.unknown()),
    });
    const parsed = schema.parse(req.body);
    const report = await db.reports.create({
      userId: req.user?.userId || null,
      planId: parsed.planId || null,
      title: parsed.title,
      language: parsed.language,
      isDemo: parsed.isDemo,
      reportData: parsed.reportData,
    });
    return res.status(201).json({ report });
  } catch (err) {
    return next(err);
  }
});

apiRouter.get('/reports/:id', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const report = await db.reports.findById(String(req.params.id));
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    if (report.userId && report.userId !== req.user?.userId) {
      return res.status(403).json({ error: 'Not authorized to view this report.' });
    }
    return res.json({ report });
  } catch (err) {
    return next(err);
  }
});

apiRouter.get('/reports/:id/pdf', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const report = await db.reports.findById(String(req.params.id));
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    if (report.userId && report.userId !== req.user?.userId) {
      return res.status(403).json({ error: 'Not authorized to download this report.' });
    }
    const pdfBuffer = await generateReportPdfBuffer(report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="vyapar-shakti-${report.id}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
});

apiRouter.post('/reports/export-pdf', async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().default('Vyapar Shakti Business Report'),
      language: z.enum(['hi', 'gu', 'en']).default('hi'),
      isDemo: z.boolean().default(false),
      reportData: z.record(z.unknown()),
    });
    const parsed = schema.parse(req.body);
    const now = new Date().toISOString();
    const pdfBuffer = await generateReportPdfBuffer({
      id: 'preview',
      title: parsed.title,
      language: parsed.language,
      isDemo: parsed.isDemo,
      reportData: parsed.reportData,
      createdAt: now,
      updatedAt: now,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="vyapar-shakti-report-${parsed.language}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
});

// Hosted Open-Source Multilingual AI Assistant (no mock responses when AI_API_KEY is missing)
apiRouter.post('/ai/chat', optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const schema = z.object({
      message: z.string().min(1).max(2000),
      language: z.enum(['hi', 'gu', 'en']).default('hi'),
      sessionId: z.string().max(120).default('default'),
      history: z
        .array(
          z.object({
            role: z.enum(['user', 'assistant']),
            content: z.string().max(3000),
          })
        )
        .max(20)
        .optional(),
      planContext: z.record(z.unknown()).optional().nullable(),
    });
    const parsed = schema.parse(req.body);
    const reply = await generateAdvisoryReply({
      message: parsed.message,
      language: parsed.language,
      history: parsed.history,
      planContext: parsed.planContext as any,
    });

    await db.messages.create({
      userId: req.user?.userId || null,
      sessionId: parsed.sessionId,
      role: 'user',
      content: parsed.message,
      language: parsed.language,
      source: 'user',
    });
    await db.messages.create({
      userId: req.user?.userId || null,
      sessionId: parsed.sessionId,
      role: 'assistant',
      content: reply.reply,
      language: parsed.language,
      source: reply.source,
    });

    return res.json(reply);
  } catch (err) {
    if (err instanceof AiServiceError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
});
