import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import {
  User,
  Institution,
  LostItem,
  FoundItem,
  Match,
  Claim,
  CustodyHistory,
  TransferRequest,
  CollectionCode,
  Notification,
  AuditLog,
} from './models/index.js';
import { recordCustodyEvent } from './services/custodyService.js';
import { generateCollectionQR } from './services/qrService.js';

async function seed() {
  await connectDB();

  console.log('[Seed] Clearing existing collections...');
  await Promise.all([
    User.deleteMany({}),
    Institution.deleteMany({}),
    LostItem.deleteMany({}),
    FoundItem.deleteMany({}),
    Match.deleteMany({}),
    Claim.deleteMany({}),
    CustodyHistory.collection.deleteMany({}),
    TransferRequest.deleteMany({}),
    CollectionCode.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  console.log('[Seed] Creating institutions...');
  const [inst1, inst2, inst3] = await Institution.insertMany([
    {
      name: 'National Institute of Technology Campus',
      code: 'NIT-MAIN',
      type: 'university',
      address: '100 Academic Boulevard, Knowledge Park',
      city: 'Bengaluru',
      contactEmail: 'lostfound@nitcampus.edu',
      contactNumber: '+91 80 4100 2200',
      registrationStatus: 'approved',
      description: 'Central campus security and student property recovery desk serving 12,000+ students and faculty.',
      storageLocations: ['Main Security Vault', 'Library Front Desk', 'Admin Block Locker B2'],
    },
    {
      name: 'Metro Central Transit Authority',
      code: 'MCTA-HUB',
      type: 'transport_hub',
      address: '45 Station Concourse Road, Central District',
      city: 'Bengaluru',
      contactEmail: 'recovery@metrocentral.org',
      contactNumber: '+91 80 4900 8800',
      registrationStatus: 'approved',
      description: 'Interchange transit hub lost property office connected across 18 commuter stations.',
      storageLocations: ['Concourse Vault A', 'Platform 2 Intake Desk'],
    },
    {
      name: 'Apex Innovation Tech Park',
      code: 'AITP-OFF',
      type: 'office',
      address: '88 Outer Ring Tech Corridor',
      city: 'Hyderabad',
      contactEmail: 'security@apextechpark.com',
      contactNumber: '+91 40 6700 1100',
      registrationStatus: 'pending',
      description: 'Multi-tenant corporate campus awaiting final onboarding approval.',
      storageLocations: ['Tower A Security Room'],
    },
  ]);

  console.log('[Seed] Creating users...');
  const demoPass = await User.hashPassword('Demo@1234');

  const admin = await User.create({
    fullName: 'Aarav Mehta',
    email: 'admin@reclaim360.com',
    passwordHash: demoPass,
    phone: '+91 98000 00001',
    role: 'admin',
    accountStatus: 'active',
  });

  const staff1 = await User.create({
    fullName: 'Priya Nair',
    email: 'staff@nitcampus.edu',
    passwordHash: demoPass,
    phone: '+91 98000 00002',
    role: 'staff',
    institutionId: inst1._id,
    accountStatus: 'active',
  });

  const staff2 = await User.create({
    fullName: 'Rohan Kulkarni',
    email: 'staff@metrocentral.org',
    passwordHash: demoPass,
    phone: '+91 98000 00003',
    role: 'staff',
    institutionId: inst2._id,
    accountStatus: 'active',
  });

  const user1 = await User.create({
    fullName: 'Ananya Sharma',
    email: 'user@reclaim360.com',
    passwordHash: demoPass,
    phone: '+91 98000 00004',
    role: 'user',
    accountStatus: 'active',
  });

  const user2 = await User.create({
    fullName: 'Kabir Verma',
    email: 'kabir@example.com',
    passwordHash: demoPass,
    phone: '+91 98000 00005',
    role: 'user',
    accountStatus: 'active',
  });

  inst1.administratorId = staff1._id;
  inst2.administratorId = staff2._id;
  await Promise.all([inst1.save(), inst2.save()]);

  const daysAgo = (d) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);

  console.log('[Seed] Creating lost items...');
  const lost1 = await LostItem.create({
    userId: user1._id,
    institutionId: inst1._id,
    itemName: 'Silver MacBook Air M2 13-inch',
    category: 'Laptops',
    brand: 'Apple',
    colour: 'Silver',
    description: 'Left my silver Apple MacBook Air M2 in a dark grey sleeve near the second-floor reading room tables.',
    lastSeenLocation: 'Central Library 2nd Floor, NIT Campus',
    lostDate: daysAgo(3),
    approximateTime: '16:30',
    identifyingInfo: 'Small blue hexagon sticker near bottom-right corner and serial ends in 7K9Q.',
    status: 'matched',
  });

  const lost2 = await LostItem.create({
    userId: user1._id,
    institutionId: inst2._id,
    itemName: 'Black Sony WH-1000XM5 Headphones',
    category: 'Electronics',
    brand: 'Sony',
    colour: 'Black',
    description: 'Black over-ear wireless noise cancelling headphones inside a hard zip carrying case.',
    lastSeenLocation: 'Metro Central Platform 2',
    lostDate: daysAgo(5),
    approximateTime: '09:15',
    identifyingInfo: 'USB-C braided blue charging cable tucked inside the pouch.',
    status: 'claim_submitted',
  });

  const lost3 = await LostItem.create({
    userId: user2._id,
    institutionId: inst1._id,
    itemName: 'Brown Leather Bi-Fold Wallet',
    category: 'Wallets',
    brand: 'Tommy Hilfiger',
    colour: 'Brown',
    description: 'Dark brown leather wallet with student ID card and metro pass inside.',
    lastSeenLocation: 'Cafeteria Courtyard',
    lostDate: daysAgo(12),
    approximateTime: '13:00',
    status: 'recovered',
  });

  console.log('[Seed] Creating found items...');
  const found1 = await FoundItem.create({
    reporterId: staff1._id,
    institutionId: inst1._id,
    currentCustodianId: staff1._id,
    itemName: 'Apple MacBook Air Laptop (Silver)',
    category: 'Laptops',
    brand: 'Apple',
    colour: 'Silver',
    description: 'Silver thin Apple laptop found inside a grey protective fabric sleeve near library study desks.',
    foundLocation: 'Central Library 2nd Floor',
    storageLocation: 'Main Security Vault — Shelf A3',
    foundDate: daysAgo(3),
    approximateTime: '17:10',
    sensitiveDetails: 'Has a small blue sticker near hinge; serial ends in 7K9Q.',
    status: 'in_custody',
  });

  const found2 = await FoundItem.create({
    reporterId: staff2._id,
    institutionId: inst2._id,
    currentCustodianId: staff2._id,
    itemName: 'Sony Over-Ear Wireless Headphones',
    category: 'Electronics',
    brand: 'Sony',
    colour: 'Black',
    description: 'Black wireless headphones in a matte dark carrying case handed in by a commuter.',
    foundLocation: 'Metro Central Platform 2 Bench',
    storageLocation: 'Concourse Vault A — Bin 14',
    foundDate: daysAgo(5),
    approximateTime: '09:45',
    sensitiveDetails: 'Blue braided USB-C cable inside the case pocket.',
    status: 'approved_for_pickup',
  });

  const found3 = await FoundItem.create({
    reporterId: staff1._id,
    institutionId: inst1._id,
    currentCustodianId: staff1._id,
    itemName: 'Leather Wallet (Brown)',
    category: 'Wallets',
    brand: 'Tommy Hilfiger',
    colour: 'Brown',
    description: 'Brown leather bi-fold wallet turned in at the campus security desk.',
    foundLocation: 'Cafeteria Seating Area',
    storageLocation: 'Main Security Vault',
    foundDate: daysAgo(12),
    approximateTime: '13:30',
    sensitiveDetails: 'Contained student ID for Kabir Verma.',
    status: 'recovered',
    recoveredAt: daysAgo(10),
    recoveredByUserId: user2._id,
  });

  const found4 = await FoundItem.create({
    reporterId: staff1._id,
    institutionId: inst1._id,
    currentCustodianId: staff1._id,
    itemName: 'Navy Blue Hiking Backpack',
    category: 'Bags',
    brand: 'Wildcraft',
    colour: 'Navy Blue',
    description: 'Medium navy backpack with two side mesh pockets found near the main auditorium entrance.',
    foundLocation: 'Auditorium Lobby',
    storageLocation: 'Admin Block Locker B2',
    foundDate: daysAgo(1),
    approximateTime: '18:20',
    status: 'in_custody',
  });

  console.log('[Seed] Creating chain-of-custody records...');
  for (const item of [found1, found4]) {
    await recordCustodyEvent({
      foundItem: item,
      eventType: 'item_reported',
      eventTitle: 'Item Reported in ReClaim 360',
      newCustodian: staff1,
      institution: inst1,
      transferLocation: item.foundLocation,
      transferReason: 'Initial discovery logged by campus security desk.',
      responsibleStaff: staff1,
      confirmationStatus: 'confirmed',
    });
    await recordCustodyEvent({
      foundItem: item,
      eventType: 'received_by_staff',
      eventTitle: 'Received by Security Office',
      previousCustodian: staff1,
      newCustodian: staff1,
      institution: inst1,
      transferLocation: item.storageLocation,
      transferReason: 'Physical item tagged and placed into secure vault storage.',
      responsibleStaff: staff1,
      confirmationStatus: 'verified',
    });
  }

  await recordCustodyEvent({
    foundItem: found2,
    eventType: 'item_reported',
    eventTitle: 'Item Discovered at Transit Hub',
    newCustodian: staff2,
    institution: inst2,
    transferLocation: found2.foundLocation,
    transferReason: 'Handed over by commuter to platform supervisor.',
    responsibleStaff: staff2,
    confirmationStatus: 'confirmed',
  });
  await recordCustodyEvent({
    foundItem: found2,
    eventType: 'ownership_verified',
    eventTitle: 'Ownership Verified by Staff',
    previousCustodian: staff2,
    newCustodian: staff2,
    institution: inst2,
    transferLocation: found2.storageLocation,
    transferReason: 'Claimant accurately described the internal blue braided cable.',
    responsibleStaff: staff2,
    confirmationStatus: 'verified',
  });

  await recordCustodyEvent({
    foundItem: found3,
    eventType: 'item_reported',
    eventTitle: 'Item Reported',
    newCustodian: staff1,
    institution: inst1,
    transferLocation: found3.foundLocation,
    transferReason: 'Turned in by cafeteria staff.',
    responsibleStaff: staff1,
    confirmationStatus: 'confirmed',
  });
  await recordCustodyEvent({
    foundItem: found3,
    eventType: 'recovery_completed',
    eventTitle: 'Successfully Returned to Verified Owner',
    previousCustodian: staff1,
    newCustodian: user2,
    newCustodianName: user2.fullName,
    institution: inst1,
    transferLocation: 'Main Security Vault Handover Desk',
    transferReason: 'Verified via one-time QR collection pass.',
    responsibleStaff: staff1,
    confirmationStatus: 'verified',
  });

  console.log('[Seed] Creating AI matches...');
  await Match.insertMany([
    {
      lostItemId: lost1._id,
      foundItemId: found1._id,
      lostOwnerId: user1._id,
      score: 92,
      scoreBreakdown: {
        imageScore: 88,
        nameScore: 90,
        descriptionScore: 92,
        categoryScore: 100,
        colourScore: 100,
        brandScore: 100,
        locationScore: 85,
        dateScore: 100,
      },
      explanation:
        'Strong match across category (Laptops), brand (Apple), colour (Silver), library 2nd floor location, and identical report date. Please submit a claim with private identifying proof for staff verification.',
      matchingEngine: 'gemini',
      status: 'suggested',
    },
    {
      lostItemId: lost2._id,
      foundItemId: found2._id,
      lostOwnerId: user1._id,
      score: 94,
      scoreBreakdown: {
        imageScore: 91,
        nameScore: 88,
        descriptionScore: 94,
        categoryScore: 100,
        colourScore: 100,
        brandScore: 100,
        locationScore: 95,
        dateScore: 100,
      },
      explanation:
        'High attribute alignment for Black Sony over-ear headphones in a hard case found on Platform 2 the same morning.',
      matchingEngine: 'gemini',
      status: 'claimed',
    },
  ]);

  console.log('[Seed] Creating claims & QR collection code...');
  const approvedClaim = await Claim.create({
    foundItemId: found2._id,
    lostItemId: lost2._id,
    claimantId: user1._id,
    institutionId: inst2._id,
    assignedStaffId: staff2._id,
    ownershipStatement: 'These are my Sony WH-1000XM5 headphones left on Platform 2 before the 09:20 train.',
    verificationAnswers: [
      {
        question: 'What unique mark, scratch, or feature does the item have?',
        answer: 'Slight scuff on the right earcup swivel joint.',
      },
      {
        question: 'What was stored inside or attached to the item?',
        answer: 'A blue braided USB-C charging cable inside the inner mesh pouch.',
      },
    ],
    status: 'approved',
    decisionReason: 'Claimant accurately identified the contents inside the carrying case.',
    riskLevel: 'low',
    riskScore: 5,
    history: [
      {
        status: 'pending',
        note: 'Claim submitted by owner.',
        actorId: user1._id,
        actorRole: 'user',
      },
      {
        status: 'approved',
        note: 'Ownership verified by Metro Central staff.',
        actorId: staff2._id,
        actorRole: 'staff',
      },
    ],
  });

  const qrData = await generateCollectionQR({ itemCode: found2.itemCode });
  await CollectionCode.create({
    claimId: approvedClaim._id,
    foundItemId: found2._id,
    claimantId: user1._id,
    institutionId: inst2._id,
    generatedByStaffId: staff2._id,
    tokenHash: qrData.tokenHash,
    shortCode: qrData.shortCode,
    qrDataUrl: qrData.qrDataUrl,
    expiresAt: qrData.expiresAt,
    status: 'active',
  });

  await Claim.create({
    foundItemId: found4._id,
    claimantId: user2._id,
    institutionId: inst1._id,
    ownershipStatement: 'Think this might be my backpack from last week.',
    verificationAnswers: [
      {
        question: 'What was stored inside or attached to the item?',
        answer: 'Not sure, maybe a notebook.',
      },
    ],
    status: 'pending',
    riskLevel: 'medium',
    riskScore: 35,
    riskFlags: ['Ownership statement is brief and lacks specific identifying evidence.'],
    history: [
      {
        status: 'pending',
        note: 'Claim submitted for manual review.',
        actorId: user2._id,
        actorRole: 'user',
      },
    ],
  });

  await TransferRequest.create({
    foundItemId: found1._id,
    fromInstitutionId: inst1._id,
    toInstitutionId: inst2._id,
    requestedByStaffId: staff1._id,
    reason: 'Owner requested convenient pickup closer to Metro Central commuter hub.',
    status: 'requested',
  });

  await Notification.insertMany([
    {
      userId: user1._id,
      type: 'ai_match',
      title: 'Potential AI Match (92%)',
      message: 'Your lost MacBook Air M2 matched a found laptop at NIT Campus Central Library.',
      link: '/dashboard/matches',
      isRead: false,
    },
    {
      userId: user1._id,
      type: 'qr_generated',
      title: 'Collection QR Pass Ready',
      message: `Your Sony Headphones claim was approved! One-time code: ${qrData.shortCode}`,
      link: '/dashboard/claims',
      isRead: false,
    },
    {
      userId: staff1._id,
      type: 'claim_submitted',
      title: 'Claim Pending Review',
      message: 'A new ownership claim for Navy Blue Hiking Backpack requires manual verification.',
      link: '/staff/claims',
      isRead: false,
    },
  ]);

  await AuditLog.create({
    actorId: admin._id,
    actorEmail: admin.email,
    actorRole: 'admin',
    action: 'DATABASE_SEEDED',
    entityType: 'System',
    status: 'success',
    details: { message: 'Initial demo dataset populated for ReClaim 360.' },
  });

  console.log('\n[Seed] ReClaim 360 demo data created successfully!');
  console.log('---------------------------------------------');
  console.log('Admin Login : admin@reclaim360.com     / Demo@1234');
  console.log('Staff Login : staff@nitcampus.edu      / Demo@1234');
  console.log('Staff Login : staff@metrocentral.org   / Demo@1234');
  console.log('User Login  : user@reclaim360.com      / Demo@1234');
  console.log('---------------------------------------------');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
