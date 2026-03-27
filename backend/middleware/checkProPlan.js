const con = require('../connection');

const checkProPlan = async (req, res, next) => {
    try {
        console.log('checkProPlan middleware called');
        const email = req.user.email;

        // Get restaurant_id from email
        const [userResult] = await con.promise().query(
            'SELECT restaurant_id FROM users WHERE email = ?',
            [email]
        );

        if (userResult.length === 0) {
            console.log('User not found');
            return res.status(404).json({ message: 'User not found' });
        }

        const restaurantId = userResult[0].restaurant_id;

        // Fetch latest subscription from the subscriptions table
        const [subscriptionData] = await con.promise().query(
            'SELECT subscription_id, plan, status, start_date, end_date FROM subscriptions WHERE restaurant_id = ? ORDER BY subscription_id DESC LIMIT 1',
            [restaurantId]
        );

        // If no subscription found
        if (subscriptionData.length === 0) {
            console.log('No subscription found for user');
            return res.status(403).json({ 
                message: 'No active subscription found',
                requiresPro: true 
            });
        }

        const subscription = subscriptionData[0];

        // Recalculate status from start_date/end_date on dashboard access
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

        // Check if subscription is active
        if (subscription.status !== 'active') {
            console.log('Subscription is not active');
            return res.status(403).json({ 
                message: 'Your subscription has expired. Please renew to access this feature.',
                requiresPro: true 
            });
        }

        // Check if plan is pro or pro_plus
        if (subscription.plan === 'pro' || subscription.plan === 'pro_plus') {
            console.log(`Access granted for ${subscription.plan} plan`);
            req.user.subscription_plan = subscription.plan;
            next();
        } else {
            console.log(`Access denied for ${subscription.plan} plan`);
            return res.status(403).json({ 
                message: 'This feature requires a Pro or Pro Plus subscription plan. Please upgrade your plan to access this feature.',
                currentPlan: subscription.plan,
                requiresPro: true 
            });
        }

    } catch (err) {
        console.error('Error checking pro plan:', err);
        res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = checkProPlan;
