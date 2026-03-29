const con = require('../config/database');

/**
 * Subscription cron logic:
 * 1) Apply due scheduled downgrades
 * 2) Mark naturally ended subscriptions as expired
 */
class SubscriptionCron {
    static addMonths(baseDate, monthsToAdd) {
        const nextDate = new Date(baseDate);
        nextDate.setMonth(nextDate.getMonth() + Number(monthsToAdd || 0));
        return nextDate;
    }

    static async runSubscriptionMaintenance() {
        const connection = await con.promise().getConnection();

        try {
            await connection.beginTransaction();

            // Step 1: Apply scheduled downgrades that are due now or overdue
            const [dueDowngrades] = await connection.query(
                `SELECT subscription_id, next_plan, next_duration_months, scheduled_change_at
                 FROM subscriptions
                 WHERE next_plan IS NOT NULL
                   AND next_duration_months IS NOT NULL
                   AND scheduled_change_at IS NOT NULL
                   AND scheduled_change_at <= NOW()
                 FOR UPDATE`
            );

            let appliedDowngrades = 0;

            for (const row of dueDowngrades) {
                const effectiveStart = row.scheduled_change_at ? new Date(row.scheduled_change_at) : new Date();
                const nextEnd = SubscriptionCron.addMonths(effectiveStart, row.next_duration_months);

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
                    [row.next_plan, effectiveStart, nextEnd, row.subscription_id]
                );

                appliedDowngrades += 1;
            }

            // Step 2: Expire subscriptions that ended and have no future scheduled plan
            const [expiredResult] = await connection.query(
                `UPDATE subscriptions
                 SET status = 'expired',
                     updated_at = NOW()
                 WHERE end_date < NOW()
                   AND next_plan IS NULL
                   AND scheduled_change_at IS NULL
                   AND status <> 'expired'`
            );

            await connection.commit();

            return {
                appliedDowngrades,
                expiredSubscriptions: expiredResult.affectedRows || 0
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    static startCronJob(intervalMs = 60 * 1000) {
        console.log(`🕐 Starting subscription cron job (every ${Math.floor(intervalMs / 1000)}s)...`);

        // Run once at startup
        SubscriptionCron.runSubscriptionMaintenance()
            .then((result) => {
                if (result.appliedDowngrades || result.expiredSubscriptions) {
                    console.log('✅ Initial subscription maintenance:', result);
                }
            })
            .catch((error) => {
                console.error('❌ Initial subscription maintenance failed:', error);
            });

        // Schedule repeated execution
        setInterval(async () => {
            try {
                const result = await SubscriptionCron.runSubscriptionMaintenance();
                if (result.appliedDowngrades || result.expiredSubscriptions) {
                    console.log('✅ Subscription maintenance:', result);
                }
            } catch (error) {
                console.error('❌ Subscription maintenance error:', error);
            }
        }, intervalMs);
    }
}

module.exports = SubscriptionCron;
