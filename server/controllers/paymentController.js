const crypto = require('crypto');
const Payment = require('../models/Payment');
const Gig = require('../models/Gig');
const Freelancer = require('../models/Freelancer');
const Client = require('../models/Client');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { getRazorpayInstance } = require('../config/razorpay');

const FEE_PERCENT = Number(process.env.PLATFORM_FEE_PERCENT) || 10;

exports.createEscrowOrder = async (req, res, next) => {
  try {
    console.log('CREATE ESCROW CONTROLLER REACHED:', req.user?.role, req.user?._id);
    const { gigId, milestoneId, amount } = req.body;
    if (!gigId || !amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'gigId and valid amount are required' });
    }

    const gig = await Gig.findById(gigId);
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });
    if (String(gig.client) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only gig client can fund escrow' });
    }
    if (!gig.assignedFreelancer) {
      return res.status(400).json({
        success: false,
        message: 'Assign a freelancer (accept a proposal) before funding escrow',
      });
    }

    const razorpay = getRazorpayInstance();
    const numericAmount = Number(amount);
    const platformFee = Math.round((numericAmount * FEE_PERCENT) / 100);
    const netAmount = numericAmount - platformFee;

    const order = await razorpay.orders.create({
      amount: Math.round(numericAmount * 100), // paise
      currency: 'INR',
      receipt: `ss_${gig._id.toString().slice(-8)}_${Date.now()}`,
      notes: {
        gigId: String(gig._id),
        milestoneId: milestoneId ? String(milestoneId) : '',
      },
    });

    const payment = await Payment.create({
      gig: gig._id,
      milestoneId: milestoneId || null,
      client: req.user._id,
      freelancer: gig.assignedFreelancer,
      amount: numericAmount,
      platformFee,
      netAmount,
      currency: 'INR',
      razorpayOrderId: order.id,
      type: 'escrow_deposit',
      status: 'created',
    });

    res.status(201).json({
      success: true,
      order,
      payment,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.log('FULL ESCROW ERROR OBJECT:', err);
    console.log('ESCROW ERROR JSON:', JSON.stringify(err, null, 2));
    console.log('ESCROW ERROR PROPERTIES:', Object.keys(err || {}));
    next(err);
  }
};

exports.verifyEscrowPayment = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: 'Razorpay order_id, payment_id, and signature are required',
      });
    }

    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({
        success: false,
        message: 'Razorpay secret not configured in server/.env',
      });
    }

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Invalid Razorpay payment signature' });
    }

    const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }

    payment.razorpayPaymentId = razorpay_payment_id;
    payment.razorpaySignature = razorpay_signature;
    payment.status = 'escrow_held';
    await payment.save();

    if (payment.milestoneId) {
      await Gig.updateOne(
        { _id: payment.gig, 'milestones._id': payment.milestoneId },
        { $set: { 'milestones.$.status': 'escrow_held' } }
      );
    }

    await Notification.notify({
      userId: payment.freelancer,
      type: 'payment_escrow',
      title: 'Milestone Funded in Escrow',
      message: `₹${payment.amount} is secured in Razorpay escrow for your gig milestone.`,
      link: `/dashboard/payments`,
    });

    res.json({ success: true, message: 'Payment verified and held in escrow', payment });
  } catch (err) {
    next(err);
  }
};

exports.releaseMilestone = async (req, res, next) => {
  try {
    const { paymentId } = req.body;
    const payment = await Payment.findById(paymentId);
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });

    const isOwner = String(payment.client) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to release escrow' });
    }

    if (payment.status !== 'escrow_held') {
      return res.status(400).json({
        success: false,
        message: `Cannot release payment in status '${payment.status}'`,
      });
    }

    payment.status = 'paid_out';
    payment.type = 'payout';
    payment.razorpayPayoutId = `pout_ss_${Date.now()}`;
    payment.releasedAt = new Date();
    await payment.save();

    await Promise.all([
      Freelancer.findOneAndUpdate(
        { user: payment.freelancer },
        { $inc: { totalEarnings: payment.netAmount } }
      ),
      Client.findOneAndUpdate(
        { user: payment.client },
        { $inc: { totalSpent: payment.amount }, verifiedPayment: true }
      ),
    ]);

    const gig = await Gig.findById(payment.gig);
    if (gig) {
      if (payment.milestoneId) {
        const ms = gig.milestones.id(payment.milestoneId);
        if (ms) ms.status = 'released';
      }
      const allReleased =
        gig.milestones.length > 0 && gig.milestones.every((m) => m.status === 'released');
      if (allReleased || gig.milestones.length === 0) {
        gig.status = 'completed';
        await Freelancer.findOneAndUpdate(
          { user: payment.freelancer },
          { $inc: { completedJobs: 1 } }
        );
      }
      await gig.save();
    }

    const freelancerUser = await User.findById(payment.freelancer).select('email');
    await Notification.notify({
      userId: payment.freelancer,
      email: freelancerUser?.email,
      type: 'payment_received',
      title: 'Escrow Payout Released!',
      message: `₹${payment.netAmount} (after ${FEE_PERCENT}% platform fee) has been released to you.`,
      link: '/dashboard/payments',
      sendMail: true,
    });

    res.json({ success: true, message: 'Milestone released and payout processed', payment });
  } catch (err) {
    next(err);
  }
};

exports.refundPayment = async (req, res, next) => {
  try {
    const { paymentId, reason } = req.body;
    const payment = await Payment.findById(paymentId);
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });

    const isOwner = String(payment.client) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to refund' });
    }
    if (!['escrow_held', 'disputed'].includes(payment.status)) {
      return res.status(400).json({
        success: false,
        message: 'Only escrow-held or disputed payments can be refunded',
      });
    }

    let refundId = `rfnd_local_${Date.now()}`;
    if (payment.razorpayPaymentId && !payment.razorpayPaymentId.startsWith('pay_test_')) {
      const razorpay = getRazorpayInstance();
      const refund = await razorpay.payments.refund(payment.razorpayPaymentId, {
        amount: Math.round(payment.amount * 100),
        notes: { reason: reason || 'Escrow refund' },
      });
      refundId = refund.id;
    }

    payment.status = 'refunded';
    payment.type = 'refund';
    payment.razorpayRefundId = refundId;
    payment.refundReason = reason || 'Refunded from escrow';
    payment.refundedAt = new Date();
    await payment.save();

    await Notification.notify({
      userId: payment.client,
      type: 'payment_refunded',
      title: 'Escrow Refund Processed',
      message: `₹${payment.amount} has been refunded (${refundId}).`,
      link: '/dashboard/payments',
    });

    res.json({ success: true, message: 'Refund processed', payment });
  } catch (err) {
    next(err);
  }
};

exports.getPaymentHistory = async (req, res, next) => {
  try {
    const query =
      req.user.role === 'admin'
        ? {}
        : { $or: [{ client: req.user._id }, { freelancer: req.user._id }] };

    const payments = await Payment.find(query)
      .populate('gig', 'title status')
      .populate('client', 'name email')
      .populate('freelancer', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, payments });
  } catch (err) {
    next(err);
  }
};

exports.handleWebhook = async (req, res, next) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return res.status(503).json({ success: false, message: 'Webhook secret not configured' });
    }

    const signature = req.headers['x-razorpay-signature'];
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(req.rawBody || JSON.stringify(req.body))
      .digest('hex');

    if (signature !== expected) {
      return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
    }

    const event = req.body.event;
    if (event === 'payment.captured') {
      const entity = req.body.payload?.payment?.entity;
      if (entity?.order_id) {
        await Payment.findOneAndUpdate(
          { razorpayOrderId: entity.order_id, status: 'created' },
          { razorpayPaymentId: entity.id, status: 'escrow_held' }
        );
      }
    }

    res.json({ success: true, received: true });
  } catch (err) {
    next(err);
  }
};
