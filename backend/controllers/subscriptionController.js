const con = require('../config/database');

class SubscriptionController {
    // Get user's subscription plan
    static async getPlan(req, res) {
        try {
            const email = req.user.email;

            // Get restaurant_id from email
            const [userResult] = await con.promise().query(
                'SELECT restaurant_id FROM users WHERE email = ?',
                [email]
            );

            if (userResult.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            const restaurantId = userResult[0].restaurant_id;

            // Fetch latest subscription details from the subscriptions table
            const [subscriptionData] = await con.promise().query(
                'SELECT subscription_id, plan, status, start_date, end_date FROM subscriptions WHERE restaurant_id = ? ORDER BY subscription_id DESC LIMIT 1',
                [restaurantId]
            );

            // If no subscription found
            if (subscriptionData.length === 0) {
                return res.status(404).json({ 
                    message: 'No subscription found',
                    plan: 'none',
                    status: 'inactive'
                });
            }

            const subscription = subscriptionData[0];

            // Recalculate status from start_date/end_date during dashboard load
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const startDate = subscription.start_date ? new Date(subscription.start_date) : null;
            const endDate = subscription.end_date ? new Date(subscription.end_date) : null;
            const startDay = startDate ? new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()) : null;
            const endDay = endDate ? new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()) : null;

            let calculatedStatus = 'expired';
            if (
                startDay &&
                endDay &&
                !Number.isNaN(startDate.getTime()) &&
                !Number.isNaN(endDate.getTime()) &&
                today >= startDay &&
                today <= endDay
            ) {
                calculatedStatus = 'active';
            }

            if (subscription.status !== calculatedStatus) {
                await con.promise().query(
                    'UPDATE subscriptions SET status = ? WHERE subscription_id = ?',
                    [calculatedStatus, subscription.subscription_id]
                );
                subscription.status = calculatedStatus;
            }

            // On dashboard load, if subscription is expired, unpublish all categories
            if (subscription.status === 'expired') {
                await con.promise().query(
                    `UPDATE category
                     SET show_category = 0
                     WHERE email IN (
                        SELECT email FROM users WHERE restaurant_id = ?
                     )`,
                    [restaurantId]
                );
            }

            // Return subscription details
            res.json({
                plan: subscription.plan,
                status: subscription.status,
                startDate: subscription.start_date,
                endDate: subscription.end_date,
                isActive: subscription.status === 'active',
                isPro: subscription.plan === 'pro' || subscription.plan === 'pro_plus'
            });

        } catch (err) {
            console.error('Error fetching subscription plan:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }
}

module.exports = SubscriptionController;
