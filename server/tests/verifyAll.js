process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_skillsphere_verification_32chars';
process.env.RAZORPAY_KEY_SECRET = 'test_rzp_secret_for_hmac_verification';

const assert = require('assert');
const crypto = require('crypto');
const http = require('http');
const mongoose = require('mongoose');
const request = require('supertest');
const speakeasy = require('speakeasy');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { connectDB } = require('../config/db');
const { createApp } = require('../app');
const { initSocket } = require('../config/socket');
const User = require('../models/User');
const Gig = require('../models/Gig');
const Payment = require('../models/Payment');
const { signToken } = require('../utils/tokens');
const { seedDatabase } = require('../seed/seed');

async function runPhase1Verification() {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDB(uri);

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocket(httpServer);

  const api = request(app);

  // 1. Health check
  const healthRes = await api.get('/api/health').expect(200);
  assert.strictEqual(healthRes.body.success, true);

  // 2. Register Freelancer & Client
  const fReg = await api
    .post('/api/auth/register')
    .send({
      name: 'Riya Verma',
      email: 'riya@test.com',
      password: 'password123',
      role: 'freelancer',
      city: 'Bengaluru',
      title: 'React & Node Developer',
    })
    .expect(201);
  assert(fReg.body.token);
  assert(fReg.body.verificationToken);
  const fToken = fReg.body.token;
  const fUserId = fReg.body.user._id;

  const cReg = await api
    .post('/api/auth/register')
    .send({
      name: 'Vikram Mehta',
      email: 'vikram@test.com',
      password: 'password123',
      role: 'client',
      city: 'Bengaluru',
      companyName: 'Mehta Tech',
    })
    .expect(201);
  const cToken = cReg.body.token;

  // 3. Reject self-registration as admin
  await api
    .post('/api/auth/register')
    .send({ name: 'Bad Admin', email: 'bad@test.com', password: 'password123', role: 'admin' })
    .expect(400);

  // 4. Verify Email
  await api.get(`/api/auth/verify-email/${fReg.body.verificationToken}`).expect(200);
  const meAfterVerify = await api
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${fToken}`)
    .expect(200);
  assert.strictEqual(meAfterVerify.body.user.isEmailVerified, true);

  // 5. Forgot & Reset Password
  const forgotRes = await api
    .post('/api/auth/forgot-password')
    .send({ email: 'riya@test.com' })
    .expect(200);
  assert(forgotRes.body.resetToken);
  await api
    .post(`/api/auth/reset-password/${forgotRes.body.resetToken}`)
    .send({ password: 'newpassword123' })
    .expect(200);
  const loginNew = await api
    .post('/api/auth/login')
    .send({ email: 'riya@test.com', password: 'newpassword123' })
    .expect(200);
  assert(loginNew.body.token);

  // 6. 2FA Setup -> Enable -> Login Challenge -> Disable
  const setup2FA = await api
    .post('/api/auth/2fa/setup')
    .set('Authorization', `Bearer ${fToken}`)
    .expect(200);
  const totpCode = speakeasy.totp({ secret: setup2FA.body.secret, encoding: 'base32' });
  await api
    .post('/api/auth/2fa/enable')
    .set('Authorization', `Bearer ${fToken}`)
    .send({ code: totpCode })
    .expect(200);

  const login2FA = await api
    .post('/api/auth/login')
    .send({ email: 'riya@test.com', password: 'newpassword123' })
    .expect(200);
  assert.strictEqual(login2FA.body.requires2FA, true);
  assert(login2FA.body.tempToken);

  const totpVerify = speakeasy.totp({ secret: setup2FA.body.secret, encoding: 'base32' });
  const complete2FA = await api
    .post('/api/auth/2fa/verify-login')
    .send({ tempToken: login2FA.body.tempToken, code: totpVerify })
    .expect(200);
  assert(complete2FA.body.token);

  // Disable 2FA cleanly
  const totpDisable = speakeasy.totp({ secret: setup2FA.body.secret, encoding: 'base32' });
  await api
    .post('/api/auth/2fa/disable')
    .set('Authorization', `Bearer ${complete2FA.body.token}`)
    .send({ code: totpDisable })
    .expect(200);

  // 7. RBAC check: Client cannot hit freelancer profile update
  await api
    .put('/api/profiles/freelancer/me')
    .set('Authorization', `Bearer ${cToken}`)
    .send({ title: 'Should fail' })
    .expect(403);

  // 8. Freelancer Profile Update + Portfolio + Public View Tracking
  const profUpd = await api
    .put('/api/profiles/freelancer/me')
    .set('Authorization', `Bearer ${fToken}`)
    .send({
      title: 'Senior Full-Stack MERN Engineer',
      bio: 'Building hyperlocal web apps in Bengaluru',
      yearsOfExperience: 4,
      skills: [
        { name: 'React', level: 'expert', years: 4 },
        { name: 'Node.js', level: 'expert', years: 4 },
      ],
      pricing: { hourlyRate: 1200, milestoneMin: 5000 },
    })
    .expect(200);
  assert.strictEqual(profUpd.body.freelancer.skills.length, 2);

  const portAdd = await api
    .post('/api/profiles/freelancer/portfolio')
    .set('Authorization', `Bearer ${fToken}`)
    .send({
      title: 'Hyperlocal Delivery Portal',
      description: 'Built with React & Socket.IO',
      projectUrl: 'https://example.com',
      tags: 'React,Node.js',
    })
    .expect(201);
  assert.strictEqual(portAdd.body.portfolio.length, 1);

  const publicView = await api
    .get(`/api/profiles/freelancers/${fUserId}`)
    .set('Authorization', `Bearer ${cToken}`)
    .expect(200);
  assert.strictEqual(publicView.body.freelancer.profileViews, 1);

  // 9. Client profile update
  const cUpd = await api
    .put('/api/profiles/client/me')
    .set('Authorization', `Bearer ${cToken}`)
    .send({ companyName: 'Mehta Ventures', industry: 'FinTech' })
    .expect(200);
  assert.strictEqual(cUpd.body.client.companyName, 'Mehta Ventures');

  console.log('PHASE 1 VERIFICATION PASSED (Auth, RBAC, 2FA, Email Verify, Reset, Profiles)');

  // --- PHASE 2: Gigs, Proposals, Search, AI Matching ---
  const gigCreate = await api
    .post('/api/gigs')
    .set('Authorization', `Bearer ${cToken}`)
    .send({
      title: 'Build Local React Marketplace',
      description: 'Need a React and Node.js developer in Bengaluru with MongoDB expertise.',
      category: 'Web Development',
      requiredSkills: ['React', 'Node.js', 'MongoDB'],
      experienceLevel: 'intermediate',
      budget: { min: 15000, max: 30000, type: 'fixed' },
      location: { city: 'Bengaluru', country: 'India', coordinates: [77.5946, 12.9716] },
      milestones: [
        { title: 'Frontend Setup', amount: 15000 },
        { title: 'Backend APIs', amount: 15000 },
      ],
    })
    .expect(201);
  const gigId = gigCreate.body.gig._id;
  assert.strictEqual(gigCreate.body.gig.status, 'pending_approval');

  // Approve gig for marketplace flow (admin approval tested in Phase 4)
  await Gig.findByIdAndUpdate(gigId, { approvalStatus: 'approved', status: 'open' });

  // Search gigs & freelancers
  const searchGigsRes = await api
    .get('/api/search/gigs')
    .query({ city: 'Bengaluru', skills: 'React' })
    .expect(200);
  assert.strictEqual(searchGigsRes.body.gigs.length, 1);

  const searchFreelancersRes = await api
    .get('/api/search/freelancers')
    .query({ skill: 'React', maxRate: 2000 })
    .expect(200);
  assert.strictEqual(searchFreelancersRes.body.freelancers.length, 1);

  // AI Job Matching + Recommendations + Trending Skills
  const aiMatches = await api
    .get(`/api/ai/gigs/${gigId}/matches`)
    .set('Authorization', `Bearer ${cToken}`)
    .expect(200);
  assert(aiMatches.body.matches.length >= 1);
  assert(aiMatches.body.matches[0].matchScore > 0);

  const aiRecs = await api
    .get('/api/ai/recommendations')
    .set('Authorization', `Bearer ${fToken}`)
    .expect(200);
  assert(aiRecs.body.recommendations.length >= 1);

  const trending = await api.get('/api/ai/trending-skills').expect(200);
  assert(trending.body.trendingSkills.length >= 1);

  // Invite freelancer
  await api
    .post(`/api/gigs/${gigId}/invite`)
    .set('Authorization', `Bearer ${cToken}`)
    .send({ freelancerId: fUserId })
    .expect(200);

  // Submit proposal -> Negotiate -> Accept
  const propRes = await api
    .post('/api/proposals')
    .set('Authorization', `Bearer ${fToken}`)
    .send({
      gigId,
      coverLetter: 'I have 4 years of React & Node.js experience in Bengaluru.',
      bidAmount: 28000,
      estimatedDays: 14,
    })
    .expect(201);
  const proposalId = propRes.body.proposal._id;

  const negRes = await api
    .patch(`/api/proposals/${proposalId}/negotiate`)
    .set('Authorization', `Bearer ${cToken}`)
    .send({ amount: 25000, message: 'Can we finalize at ₹25,000?' })
    .expect(200);
  assert.strictEqual(negRes.body.proposal.status, 'negotiating');
  assert.strictEqual(negRes.body.proposal.bidAmount, 25000);

  const accRes = await api
    .patch(`/api/proposals/${proposalId}/accept`)
    .set('Authorization', `Bearer ${cToken}`)
    .expect(200);
  assert.strictEqual(accRes.body.proposal.status, 'accepted');
  assert.strictEqual(accRes.body.gig.status, 'in_progress');

  console.log('PHASE 2 VERIFICATION PASSED (Gigs, Proposals, Negotiation, Search, AI Matching)');

  // --- PHASE 3: Chat, Reviews & Fraud Detection, Notifications ---
  const convRes = await api
    .post('/api/chat/conversations')
    .set('Authorization', `Bearer ${cToken}`)
    .send({ participantId: fUserId, gigId })
    .expect(200);
  const convId = convRes.body.conversation._id;

  const msgRes = await api
    .post(`/api/chat/conversations/${convId}/messages`)
    .set('Authorization', `Bearer ${cToken}`)
    .send({ text: 'Hi Riya, excited to kick off the project!' })
    .expect(201);
  assert.strictEqual(msgRes.body.message.text, 'Hi Riya, excited to kick off the project!');

  await api
    .patch(`/api/chat/conversations/${convId}/read`)
    .set('Authorization', `Bearer ${fToken}`)
    .expect(200);

  const msgsAfterRead = await api
    .get(`/api/chat/conversations/${convId}/messages`)
    .set('Authorization', `Bearer ${cToken}`)
    .expect(200);
  assert(msgsAfterRead.body.messages[0].readBy.some((id) => String(id) === String(fUserId)));

  // Submit verified review + check weighted reputation
  const revRes = await api
    .post('/api/reviews')
    .set('Authorization', `Bearer ${cToken}`)
    .send({
      gigId,
      revieweeId: fUserId,
      rating: 5,
      subRatings: { quality: 5, communication: 5, timeliness: 5, professionalism: 5 },
      comment: 'Delivered clean React components and well-structured Node APIs ahead of schedule.',
    })
    .expect(201);
  assert.strictEqual(revRes.body.review.isVerifiedWork, true);
  assert.strictEqual(revRes.body.review.isFlagged, false);

  const revAnalytics = await api.get(`/api/reviews/analytics/${fUserId}`).expect(200);
  assert(revAnalytics.body.analytics.reputationScore > 0);
  assert.strictEqual(revAnalytics.body.analytics.averageRating, 5);

  // Notifications
  const notifRes = await api
    .get('/api/notifications')
    .set('Authorization', `Bearer ${fToken}`)
    .expect(200);
  assert(notifRes.body.notifications.length >= 3);
  await api.patch('/api/notifications/read-all').set('Authorization', `Bearer ${fToken}`).expect(200);

  console.log('PHASE 3 VERIFICATION PASSED (Chat, Read Receipts, Weighted Reviews, Notifications)');

  // --- PHASE 4: Payments (Escrow/Release/Refund), Admin, Analytics ---
  const adminUser = await User.create({
    name: 'Platform Admin',
    email: 'admin@test.com',
    password: 'password123',
    role: 'admin',
    isEmailVerified: true,
  });
  const adminToken = signToken(adminUser._id, 'admin');

  // Admin approves a new pending gig
  const pendingGigRes = await api
    .post('/api/gigs')
    .set('Authorization', `Bearer ${cToken}`)
    .send({
      title: 'UI Audit for Retail App',
      description: 'Audit mobile screens and deliver Figma report.',
      category: 'UI/UX Design',
      requiredSkills: ['Figma', 'UI/UX'],
      budget: { min: 5000, max: 8000 },
    })
    .expect(201);
  const pendingGigId = pendingGigRes.body.gig._id;

  const pendingList = await api
    .get('/api/admin/gigs/pending')
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);
  assert(pendingList.body.gigs.some((g) => String(g._id) === String(pendingGigId)));

  await api
    .patch(`/api/admin/gigs/${pendingGigId}/approve`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ decision: 'approved' })
    .expect(200);

  // Admin verifies freelancer badge
  await api
    .patch(`/api/admin/freelancers/${fUserId}/verify`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'verified', notes: 'ID & portfolio verified' })
    .expect(200);

  // Payment escrow verification (HMAC-SHA256 signature verification) + Release
  const orderId = `order_test_${Date.now()}`;
  const payId = `pay_test_${Date.now()}`;
  await Payment.create({
    gig: gigId,
    client: cReg.body.user._id,
    freelancer: fUserId,
    amount: 15000,
    platformFee: 1500,
    netAmount: 13500,
    razorpayOrderId: orderId,
    status: 'created',
  });

  const validSig = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${payId}`)
    .digest('hex');

  const verifyPayRes = await api
    .post('/api/payments/verify')
    .set('Authorization', `Bearer ${cToken}`)
    .send({
      razorpay_order_id: orderId,
      razorpay_payment_id: payId,
      razorpay_signature: validSig,
    })
    .expect(200);
  assert.strictEqual(verifyPayRes.body.payment.status, 'escrow_held');

  const releaseRes = await api
    .post('/api/payments/release-milestone')
    .set('Authorization', `Bearer ${cToken}`)
    .send({ paymentId: verifyPayRes.body.payment._id })
    .expect(200);
  assert.strictEqual(releaseRes.body.payment.status, 'paid_out');

  // Freelancer analytics & Admin analytics
  const fAnalytics = await api
    .get('/api/analytics/freelancer')
    .set('Authorization', `Bearer ${fToken}`)
    .expect(200);
  assert.strictEqual(fAnalytics.body.analytics.earnings.totalEarnings, 13500);
  assert(fAnalytics.body.analytics.monthlyRevenue.length === 6);

  const aAnalytics = await api
    .get('/api/admin/analytics')
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(200);
  assert.strictEqual(aAnalytics.body.analytics.platformRevenue, 1500);

  console.log('PHASE 4 VERIFICATION PASSED (Escrow/HMAC/Payout, Admin Center, Analytics)');

  // --- PHASE 5: Availability Scheduler/Booking, Disputes, Progress Tracker ---
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const slotsRes = await api
    .get(`/api/bookings/slots/${fUserId}`)
    .query({ date: tomorrow })
    .expect(200);
  assert(Array.isArray(slotsRes.body.slots));

  const autoBookRes = await api
    .post('/api/bookings/auto-schedule')
    .set('Authorization', `Bearer ${cToken}`)
    .send({
      freelancerId: fUserId,
      gigId,
      topic: 'Sprint Planning & Milestone Walkthrough',
    })
    .expect(201);
  assert.strictEqual(autoBookRes.body.booking.status, 'confirmed');
  assert.strictEqual(autoBookRes.body.booking.isAutoScheduled, true);

  // Project Progress Tracker
  const progInit = await api
    .get(`/api/progress/gig/${gigId}`)
    .set('Authorization', `Bearer ${fToken}`)
    .expect(200);
  assert(progInit.body.progress.tasks.length >= 2);
  const firstTaskId = progInit.body.progress.tasks[0]._id;

  const taskToggle = await api
    .patch(`/api/progress/gig/${gigId}/tasks/${firstTaskId}`)
    .set('Authorization', `Bearer ${fToken}`)
    .expect(200);
  assert(taskToggle.body.progress.completionPercentage > 0);

  const logRes = await api
    .post(`/api/progress/gig/${gigId}/logs`)
    .set('Authorization', `Bearer ${fToken}`)
    .send({ summary: 'Completed Milestone 1 UI components', hoursSpent: 4 })
    .expect(201);
  assert.strictEqual(logRes.body.progress.logs.length, 1);

  await api
    .post(`/api/progress/gig/${gigId}/remind`)
    .set('Authorization', `Bearer ${cToken}`)
    .expect(200);

  // Dispute Resolution System
  const heldPay = await Payment.create({
    gig: pendingGigId,
    client: cReg.body.user._id,
    freelancer: fUserId,
    amount: 6000,
    platformFee: 600,
    netAmount: 5400,
    razorpayOrderId: 'order_dispute_test',
    status: 'escrow_held',
  });
  await Gig.findByIdAndUpdate(pendingGigId, {
    assignedFreelancer: fUserId,
    status: 'in_progress',
  });

  const dispRes = await api
    .post('/api/disputes')
    .set('Authorization', `Bearer ${cToken}`)
    .send({
      gigId: pendingGigId,
      paymentId: heldPay._id,
      category: 'quality',
      reason: 'Deliverables missing mobile responsive states',
      description: 'Requested mobile breakpoints were not included in final build.',
    })
    .expect(201);
  const disputeId = dispRes.body.dispute._id;

  await api
    .post(`/api/disputes/${disputeId}/evidence`)
    .set('Authorization', `Bearer ${cToken}`)
    .send({ name: 'screenshot-bug.png', url: 'https://example.com/bug.png' })
    .expect(200);

  await api
    .post(`/api/disputes/${disputeId}/messages`)
    .set('Authorization', `Bearer ${fToken}`)
    .send({ text: 'Uploading mobile fix commit shortly.' })
    .expect(200);

  const resolveRes = await api
    .patch(`/api/disputes/${disputeId}/resolve`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      decision: 'resolved_split',
      splitPercentage: 60,
      resolutionNotes: '60% released to freelancer for core work delivered.',
    })
    .expect(200);
  assert.strictEqual(resolveRes.body.dispute.status, 'resolved_split');

  console.log('PHASE 5 VERIFICATION PASSED (Scheduler/Auto-Book, Progress Tracker, Disputes)');

  // --- PHASE 6: Seed Data Verification ---
  const seedSummary = await seedDatabase();
  assert.strictEqual(seedSummary.freelancers.length, 3);
  assert.strictEqual(seedSummary.clients.length, 2);
  assert.strictEqual(seedSummary.gigsCount, 5);
  console.log('PHASE 6 VERIFICATION PASSED (Seed Data verified: 1 admin, 3 freelancers, 2 clients, 5 gigs)');

  await mongoose.disconnect();
  await mongod.stop();
}

runPhase1Verification().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
