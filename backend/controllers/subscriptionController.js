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

            // Fetch subscription details from the subscriptions table
            const [subscriptionData] = await con.promise().query(
                'SELECT plan, status, start_date, end_date FROM subscriptions WHERE restaurant_id = ?',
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
