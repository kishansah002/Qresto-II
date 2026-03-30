const crypto = require('crypto');

const con = require('../config/database');
const { razorpay, keyId, keySecret, isConfigured } = require('../config/razorpay');
const { getPriceInPaise, isValidPlan, isValidDurationForPlan } = require('../utils/pricing');
const { getPlanChangeType } = require('../utils/planRank');

class SubscriptionController {
    static addMonths(baseDate, monthsToAdd) {
        const nextDate = new Date(baseDate);
        nextDate.setMonth(nextDate.getMonth() + Number(monthsToAdd || 0));
        return nextDate;
    }

    static normalizeDuration(value) {
        const duration = Number(value);
        return Number.isInteger(duration) ? duration : null;
    }

    static verifySignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
        const body = `${razorpayOrderId}|${razorpayPaymentId}`;
        const expected = crypto
            .createHmac('sha256', keySecret)
            .update(body)
            .digest('hex');

        return expected === razorpaySignature;
    }

    static async resolveRestaurantId(req, connection) {
        const bodyRestaurantId = req.body?.restaurant_id ? Number(req.body.restaurant_id) : null;
        let resolvedRestaurantId = req.user?.restaurantId ? Number(req.user.restaurantId) : null;

        // Fallback for older tokens where restaurantId may be absent
        if (!resolvedRestaurantId && req.user?.email) {
            const [rows] = await connection.query(
                'SELECT restaurant_id FROM users WHERE email = ? LIMIT 1',
                [req.user.email]
            );

            if (rows.length === 0) {
                return null;
            }

            resolvedRestaurantId = Number(rows[0].restaurant_id);
        }

        if (!resolvedRestaurantId) {
            return null;
        }

        if (bodyRestaurantId && bodyRestaurantId !== resolvedRestaurantId) {
            return 'MISMATCH';
        }

        return resolvedRestaurantId;
    }

    // Get subscription details for logged-in user
    static async getPlan(req, res) {
        try {
            const connection = con.promise();
            let restaurantId = req.user?.restaurantId || req.user?.restaurant_id;

            if (!restaurantId && req.user?.email) {
                const [userRows] = await connection.query(
                    'SELECT restaurant_id FROM users WHERE email = ? LIMIT 1',
                    [req.user.email]
                );

                restaurantId = userRows.length > 0 ? userRows[0].restaurant_id : null;
            }

            if (!restaurantId) {
                return res.status(401).json({ message: 'Unauthorized - missing restaurant context' });
            }

            const [subscriptionRows] = await connection.query(
                `SELECT subscription_id, plan, next_plan, next_duration_months, scheduled_change_at,
                        change_type, status, start_date, end_date
                 FROM subscriptions
                 WHERE restaurant_id = ?
                 LIMIT 1`,
                [restaurantId]
            );

            if (subscriptionRows.length === 0) {
                return res.status(404).json({
                    message: 'No subscription found',
                    plan: 'none',
                    status: 'expired',
                    isActive: false,
                    isPro: false
                });
            }

            const subscription = subscriptionRows[0];
            const now = new Date();
            const calculatedStatus = new Date(subscription.end_date) < now ? 'expired' : 'active';

            if (subscription.status !== calculatedStatus) {
                await connection.query(
                    'UPDATE subscriptions SET status = ?, updated_at = NOW() WHERE subscription_id = ?',
                    [calculatedStatus, subscription.subscription_id]
                );
                subscription.status = calculatedStatus;
            }

            return res.json({
                plan: subscription.plan,
                nextPlan: subscription.next_plan,
                nextDurationMonths: subscription.next_duration_months,
                scheduledChangeAt: subscription.scheduled_change_at,
                changeType: subscription.change_type,
                status: subscription.status,
                startDate: subscription.start_date,
                endDate: subscription.end_date,
                isActive: subscription.status === 'active',
                isPro: subscription.plan === 'pro' || subscription.plan === 'pro_plus'
            });
        } catch (error) {
            console.error('Error fetching subscription plan:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    // API 1: Create Razorpay order and pending payment row
    static async createOrder(req, res) {
        const connection = await con.promise().getConnection();

        try {
            if (!isConfigured || !razorpay) {
                return res.status(500).json({ message: 'Razorpay is not configured on server' });
            }

            const { plan } = req.body;
            const durationMonths = SubscriptionController.normalizeDuration(req.body?.duration_months);

            if (!isValidPlan(plan)) {
                return res.status(400).json({ message: 'Invalid plan selected' });
            }

            if (!durationMonths || !isValidDurationForPlan(plan, durationMonths)) {
                return res.status(400).json({ message: 'Invalid duration for selected plan' });
            }

            const restaurantId = await SubscriptionController.resolveRestaurantId(req, connection);

            if (restaurantId === 'MISMATCH') {
                return res.status(403).json({ message: 'restaurant_id does not match authenticated user' });
            }

            if (!restaurantId) {
                return res.status(404).json({ message: 'Restaurant not found for current user' });
            }

            // Never trust amount from frontend; derive from backend pricing config
            const amountPaise = getPriceInPaise(plan, durationMonths);
            const amountRupees = Number((amountPaise / 100).toFixed(2));

            // Create Razorpay order in paise
            const order = await razorpay.orders.create({
                amount: amountPaise,
                currency: 'INR',
                receipt: `sub_${restaurantId}_${Date.now()}`,
                payment_capture: 1,
                notes: {
                    restaurant_id: String(restaurantId),
                    plan,
                    duration_months: String(durationMonths)
                }
            });

            // Persist pending payment
            await connection.query(
                `INSERT INTO subscription_payments (
                    restaurant_id,
                    plan,
                    amount,
                    duration_months,
                    payment_status,
                    razorpay_order_id,
                    created_at,
                    updated_at
                ) VALUES (?, ?, ?, ?, 'pending', ?, NOW(), NOW())`,
                [restaurantId, plan, amountRupees, durationMonths, order.id]
            );

            return res.status(201).json({
                message: 'Order created successfully',
                order,
                razorpayKeyId: keyId
            });
        } catch (error) {
            console.error('Error creating subscription order:', error);
            return res.status(500).json({ message: 'Failed to create payment order' });
        } finally {
            connection.release();
        }
    }

    // API 2: Verify Razorpay payment and apply subscription state rules
    static async verifyPayment(req, res) {
        const connection = await con.promise().getConnection();

        try {
            if (!isConfigured || !keySecret) {
                return res.status(500).json({ message: 'Razorpay is not configured on server' });
            }

            const {
                plan,
                razorpay_order_id: razorpayOrderId,
                razorpay_payment_id: razorpayPaymentId,
                razorpay_signature: razorpaySignature
            } = req.body;

            const durationMonths = SubscriptionController.normalizeDuration(req.body?.duration_months);

            if (!isValidPlan(plan)) {
                return res.status(400).json({ message: 'Invalid plan selected' });
            }

            if (!durationMonths || !isValidDurationForPlan(plan, durationMonths)) {
                return res.status(400).json({ message: 'Invalid duration for selected plan' });
            }

            if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
                return res.status(400).json({ message: 'Missing required Razorpay payment fields' });
            }

            const restaurantId = await SubscriptionController.resolveRestaurantId(req, connection);

            if (restaurantId === 'MISMATCH') {
                return res.status(403).json({ message: 'restaurant_id does not match authenticated user' });
            }

            if (!restaurantId) {
                return res.status(404).json({ message: 'Restaurant not found for current user' });
            }

            // Mandatory signature verification
            const isSignatureValid = SubscriptionController.verifySignature({
                razorpayOrderId,
                razorpayPaymentId,
                razorpaySignature
            });

            if (!isSignatureValid) {
                return res.status(400).json({ message: 'Invalid Razorpay signature' });
            }

            await connection.beginTransaction();

            // Lock matching payment row
            const [paymentRows] = await connection.query(
                `SELECT payment_id, payment_status, subscription_id
                 FROM subscription_payments
                 WHERE restaurant_id = ?
                   AND plan = ?
                   AND duration_months = ?
                   AND razorpay_order_id = ?
                 ORDER BY payment_id DESC
                 LIMIT 1
                 FOR UPDATE`,
                [restaurantId, plan, durationMonths, razorpayOrderId]
            );

            if (paymentRows.length === 0) {
                await connection.rollback();
                return res.status(404).json({ message: 'Pending payment record not found' });
            }

            const payment = paymentRows[0];

            if (payment.payment_status === 'paid') {
                await connection.commit();
                return res.status(200).json({
                    message: 'Payment already verified',
                    data: {
                        action: 'already_verified',
                        paymentId: payment.payment_id,
                        subscriptionId: payment.subscription_id || null
                    }
                });
            }

            // Mark payment as paid
            await connection.query(
                `UPDATE subscription_payments
                 SET payment_status = 'paid',
                     razorpay_payment_id = ?,
                     razorpay_signature = ?,
                     paid_at = NOW(),
                     updated_at = NOW()
                 WHERE payment_id = ?`,
                [razorpayPaymentId, razorpaySignature, payment.payment_id]
            );

            // Lock current subscription row for transition logic
            const [subscriptionRows] = await connection.query(
                `SELECT subscription_id, plan, status, start_date, end_date, next_plan, next_duration_months, scheduled_change_at
                 FROM subscriptions
                 WHERE restaurant_id = ?
                 LIMIT 1
                 FOR UPDATE`,
                [restaurantId]
            );

            let subscriptionId = null;
            let action = 'fresh';
            const now = new Date();

            // Case A: No subscription or expired -> fresh subscription
            if (subscriptionRows.length === 0) {
                const startDate = now;
                const endDate = SubscriptionController.addMonths(now, durationMonths);

                const [insertResult] = await connection.query(
                    `INSERT INTO subscriptions (
                        restaurant_id,
                        plan,
                        next_plan,
                        next_duration_months,
                        scheduled_change_at,
                        change_type,
                        status,
                        start_date,
                        end_date,
                        created_at,
                        updated_at
                    ) VALUES (?, ?, NULL, NULL, NULL, NULL, 'active', ?, ?, NOW(), NOW())`,
                    [restaurantId, plan, startDate, endDate]
                );

                subscriptionId = insertResult.insertId;
                action = 'fresh';
            } else {
                const current = subscriptionRows[0];
                const currentEndDate = new Date(current.end_date);
                const isExpired = currentEndDate < now || current.status === 'expired';

                if (isExpired) {
                    // Case A (existing but expired): reset as fresh active subscription
                    const startDate = now;
                    const endDate = SubscriptionController.addMonths(now, durationMonths);

                    await connection.query(
                        `UPDATE subscriptions
                         SET plan = ?,
                             start_date = ?,
                             end_date = ?,
                             next_plan = NULL,
                             next_duration_months = NULL,
                             scheduled_change_at = NULL,
                             change_type = NULL,
                             status = 'active',
                             updated_at = NOW()
                         WHERE subscription_id = ?`,
                        [plan, startDate, endDate, current.subscription_id]
                    );

                    subscriptionId = current.subscription_id;
                    action = 'fresh';
                } else {
                    // Case B/C/D for active subscription
                    const changeType = getPlanChangeType(current.plan, plan);

                    if (changeType === 'renewal') {
                        // Same plan renewal: extend end_date, keep start_date
                        await connection.query(
                            `UPDATE subscriptions
                             SET end_date = DATE_ADD(end_date, INTERVAL ? MONTH),
                                 next_plan = NULL,
                                 next_duration_months = NULL,
                                 scheduled_change_at = NULL,
                                 change_type = 'renewal',
                                 status = 'active',
                                 updated_at = NOW()
                             WHERE subscription_id = ?`,
                            [durationMonths, current.subscription_id]
                        );

                        action = 'renewal';
                    } else if (changeType === 'upgrade') {
                        // Upgrade: immediate fresh period, no carry-forward
                        const startDate = now;
                        const endDate = SubscriptionController.addMonths(now, durationMonths);

                        await connection.query(
                            `UPDATE subscriptions
                             SET plan = ?,
                                 start_date = ?,
                                 end_date = ?,
                                 next_plan = NULL,
                                 next_duration_months = NULL,
                                 scheduled_change_at = NULL,
                                 change_type = 'upgrade',
                                 status = 'active',
                                 updated_at = NOW()
                             WHERE subscription_id = ?`,
                            [plan, startDate, endDate, current.subscription_id]
                        );

                        action = 'upgrade';
                    } else {
                        // Downgrade: keep current active plan and schedule next plan at expiry
                        await connection.query(
                            `UPDATE subscriptions
                             SET next_plan = ?,
                                 next_duration_months = ?,
                                 scheduled_change_at = end_date,
                                 change_type = 'downgrade',
                                 status = 'active',
                                 updated_at = NOW()
                             WHERE subscription_id = ?`,
                            [plan, durationMonths, current.subscription_id]
                        );

                        action = 'downgrade';
                    }

                    subscriptionId = current.subscription_id;
                }
            }

            // Link payment history row to resulting subscription
            await connection.query(
                `UPDATE subscription_payments
                 SET subscription_id = ?,
                     updated_at = NOW()
                 WHERE payment_id = ?`,
                [subscriptionId, payment.payment_id]
            );

            await connection.commit();

            return res.status(200).json({
                message: 'Payment verified and subscription updated successfully',
                data: {
                    action,
                    subscriptionId,
                    paymentId: payment.payment_id
                }
            });
        } catch (error) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error('Subscription payment rollback failed:', rollbackError);
            }

            console.error('Error verifying subscription payment:', error);
            return res.status(500).json({ message: 'Payment verification failed' });
        } finally {
            connection.release();
        }
    }

    // Get subscription status by restaurant identifier (email or restaurant_id)
    static async getStatusByEmail(req, res) {
        try {
            const { email } = req.params;
            const identifier = String(email || '').trim();

            if (!identifier) {
                return res.status(400).json({ message: 'Restaurant identifier is required' });
            }

            const connection = con.promise();

            let restaurantId = null;
            const isNumericIdentifier = /^\d+$/.test(identifier);

            if (isNumericIdentifier) {
                restaurantId = Number(identifier);
            } else {
                const [userRows] = await connection.query(
                    'SELECT restaurant_id FROM users WHERE email = ? LIMIT 1',
                    [identifier]
                );

                if (userRows.length > 0) {
                    restaurantId = Number(userRows[0].restaurant_id);
                }
            }

            if (!restaurantId) {
                return res.status(404).json({
                    message: 'Restaurant not found',
                    status: 'expired'
                });
            }

            // Get subscription
            const [subscriptionRows] = await connection.query(
                `SELECT plan, status, start_date, end_date
                 FROM subscriptions
                 WHERE restaurant_id = ?
                 LIMIT 1`,
                [restaurantId]
            );

            if (subscriptionRows.length === 0) {
                return res.status(200).json({
                    message: 'No subscription found',
                    plan: 'none',
                    status: 'expired',
                    isActive: false
                });
            }

            const subscription = subscriptionRows[0];
            const now = new Date();
            const calculatedStatus = new Date(subscription.end_date) < now ? 'expired' : 'active';

            // Update status if mismatch
            if (String(calculatedStatus).toLowerCase() !== String(subscription.status).toLowerCase()) {
                await connection.query(
                    'UPDATE subscriptions SET status = ? WHERE restaurant_id = ?',
                    [calculatedStatus, restaurantId]
                );
            }

            return res.status(200).json({
                plan: subscription.plan,
                status: calculatedStatus,
                isActive: calculatedStatus === 'active',
                start_date: subscription.start_date,
                end_date: subscription.end_date
            });
        } catch (error) {
            console.error('Error getting subscription status:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }
}

module.exports = SubscriptionController;
