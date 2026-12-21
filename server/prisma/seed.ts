import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { BUSINESS_CATEGORIES, LOAN_SCHEMES } from '../src/data/seedData.js';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Vyapar Shakti PostgreSQL database...');

  for (const s of LOAN_SCHEMES) {
    await prisma.loanScheme.upsert({
      where: { code: s.code },
      update: {
        nameHi: s.name.hi,
        nameGu: s.name.gu,
        nameEn: s.name.en,
        minProjectCost: s.minProjectCost,
        maxProjectCost: s.maxProjectCost,
        fundingPercentage: s.fundingPercentage,
        maxLoanAmount: s.maxLoanAmount,
        annualInterestRate: s.annualInterestRate,
        tenureYears: s.tenureYears,
        moratoriumMonths: s.moratoriumMonths,
        moratoriumNoteHi: s.moratoriumNote.hi,
        moratoriumNoteGu: s.moratoriumNote.gu,
        moratoriumNoteEn: s.moratoriumNote.en,
        eligibilityPoints: s.eligibilityPoints as object,
        sourceType: s.sourceType,
        sourceLabel: s.sourceLabel,
        sourceDate: s.sourceDate,
      },
      create: {
        id: s.id,
        code: s.code,
        nameHi: s.name.hi,
        nameGu: s.name.gu,
        nameEn: s.name.en,
        minProjectCost: s.minProjectCost,
        maxProjectCost: s.maxProjectCost,
        fundingPercentage: s.fundingPercentage,
        maxLoanAmount: s.maxLoanAmount,
        annualInterestRate: s.annualInterestRate,
        tenureYears: s.tenureYears,
        moratoriumMonths: s.moratoriumMonths,
        moratoriumNoteHi: s.moratoriumNote.hi,
        moratoriumNoteGu: s.moratoriumNote.gu,
        moratoriumNoteEn: s.moratoriumNote.en,
        eligibilityPoints: s.eligibilityPoints as object,
        sourceType: s.sourceType,
        sourceLabel: s.sourceLabel,
        sourceDate: s.sourceDate,
      },
    });
  }

  for (const c of BUSINESS_CATEGORIES) {
    await prisma.businessCategory.upsert({
      where: { slug: c.slug },
      update: {
        nameHi: c.name.hi,
        nameGu: c.name.gu,
        nameEn: c.name.en,
        descHi: c.description.hi,
        descGu: c.description.gu,
        descEn: c.description.en,
        minInvestment: c.minInvestment,
        maxInvestment: c.maxInvestment,
        typicalMarginPct: c.typicalMarginPct,
        imagePath: c.imagePath,
        iconName: c.iconName,
        sampleBusinesses: c.sampleBusinesses as object,
        sourceType: c.sourceType,
        sourceLabel: c.sourceLabel,
        sourceDate: c.sourceDate,
      },
      create: {
        id: c.id,
        slug: c.slug,
        nameHi: c.name.hi,
        nameGu: c.name.gu,
        nameEn: c.name.en,
        descHi: c.description.hi,
        descGu: c.description.gu,
        descEn: c.description.en,
        minInvestment: c.minInvestment,
        maxInvestment: c.maxInvestment,
        typicalMarginPct: c.typicalMarginPct,
        imagePath: c.imagePath,
        iconName: c.iconName,
        sampleBusinesses: c.sampleBusinesses as object,
        sourceType: c.sourceType,
        sourceLabel: c.sourceLabel,
        sourceDate: c.sourceDate,
      },
    });
  }

  // Optional clearly marked demo entrepreneur account for walkthrough/testing
  const demoEmail = 'demo@vyaparshakti.example';
  const passwordHash = await bcrypt.hash('Demo@1234', 10);
  await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      name: 'Demo Entrepreneur (Sample Account)',
      email: demoEmail,
      passwordHash,
      preferredLanguage: 'hi',
      voiceEnabled: true,
      villageOrTown: 'Anand',
      district: 'Anand',
      state: 'Gujarat',
    },
  });

  console.log('Seed completed: 2 LoanSchemes, 8 BusinessCategories, 1 Demo User.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
