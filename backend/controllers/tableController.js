const con = require('../config/database');
const SessionService = require('../services/sessionService');
const { emitSessionStatusUpdate } = require('../config/socket');

const MANUAL_TABLE_NUMBER = 999999;
const MANUAL_TABLE_CODE_PREFIX = 'MANUAL_INTERNAL_';

class TableController {
    static async bulkCreateTables(req, res) {
        const email = req.user.email;
        const { tableCount } = req.body;

        const parsedCount = parseInt(tableCount, 10);
        if (!Number.isInteger(parsedCount) || parsedCount <= 0 || parsedCount > 500) {
            return res.status(400).json({ message: 'tableCount must be an integer between 1 and 500' });
        }

        let connection;
        try {
            connection = await con.promise().getConnection();
            await connection.beginTransaction();

            // Get restaurant_id from user email
            const [userResult] = await connection.query(
                'SELECT restaurant_id FROM users WHERE email = ?',
                [email]
            );

            if (userResult.length === 0) {
                await connection.rollback();
                return res.status(404).json({ message: 'User not found' });
            }

            const restaurantId = userResult[0].restaurant_id;

            // Get existing table records for this restaurant
            const [existingTables] = await connection.query(
                'SELECT table_id, table_number, table_code FROM `tables` WHERE restaurant_id = ? ORDER BY table_number ASC, table_id ASC',
                [restaurantId]
            );

            const standardTables = existingTables.filter((table) => {
                const tableNumber = Number(table.table_number);
                const tableCode = String(table.table_code || '');
                return (
                    tableNumber !== MANUAL_TABLE_NUMBER &&
                    !tableCode.startsWith(MANUAL_TABLE_CODE_PREFIX)
                );
            });

            // Collect existing valid table numbers and their IDs
            const existingNumbers = new Set();
            const tableIdsByNumber = new Map();
            for (const table of standardTables) {
                const tableNumber = Number(table.table_number);
                if (Number.isInteger(tableNumber) && tableNumber >= 1) {
                    existingNumbers.add(tableNumber);
                    tableIdsByNumber.set(tableNumber, table.table_id);
                }
            }

            // Delete tables with numbers > parsedCount (reduction case)
            for (const tableNumber of existingNumbers) {
                if (tableNumber > parsedCount) {
                    const tableId = tableIdsByNumber.get(tableNumber);
                    await connection.query(
                        'DELETE FROM `tables` WHERE table_id = ?',
                        [tableId]
                    );
                    existingNumbers.delete(tableNumber);
                }
            }

            // Find missing numbers and insert only those
            const missingNumbers = [];
            for (let tableNumber = 1; tableNumber <= parsedCount; tableNumber += 1) {
                if (!existingNumbers.has(tableNumber)) {
                    missingNumbers.push(tableNumber);
                }
            }

            if (missingNumbers.length > 0) {
                const tablesToInsert = missingNumbers.map((tableNumber) => [
                    restaurantId,
                    tableNumber,
                    `T${restaurantId}-${tableNumber}`
                ]);

                await connection.query(
                    'INSERT INTO `tables` (restaurant_id, table_number, table_code) VALUES ?',
                    [tablesToInsert]
                );
            }

            await connection.commit();
            res.json({ message: 'Tables updated successfully', count: parsedCount });
        } catch (error) {
            if (connection) {
                await connection.rollback();
            }
            console.error('Error updating tables:', error);
            res.status(500).json({ message: 'Internal server error' });
        } finally {
            if (connection) {
                connection.release();
            }
        }
    }

    static async getAllTables(req, res) {
        const email = req.user.email;

        try {
            // Get restaurant_id from user email
            const [userResult] = await con.promise().query(
                'SELECT restaurant_id FROM users WHERE email = ?',
                [email]
            );

            if (userResult.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            const restaurantId = userResult[0].restaurant_id;

            // Fetch only customer tables for this restaurant (exclude all internal/manual rows)
            const [tables] = await con.promise().query(
                `SELECT table_id, restaurant_id, table_number, table_code
                 FROM \`tables\`
                 WHERE restaurant_id = ?
                   AND table_number BETWEEN 1 AND 500
                   AND table_number <> ?
                   AND table_code NOT LIKE ?
                 ORDER BY table_number ASC, table_id ASC`,
                [restaurantId, MANUAL_TABLE_NUMBER, `${MANUAL_TABLE_CODE_PREFIX}%`]
            );

            // De-duplicate defensively by table_number for QR generation output.
            const uniqueByNumber = new Map();
            for (const table of tables) {
                const tableNumber = Number(table.table_number);
                if (!uniqueByNumber.has(tableNumber)) {
                    uniqueByNumber.set(tableNumber, table);
                }
            }

            const sanitizedTables = Array.from(uniqueByNumber.values()).sort(
                (a, b) => Number(a.table_number) - Number(b.table_number)
            );

            res.json({ tables: sanitizedTables, count: sanitizedTables.length });
        } catch (error) {
            console.error('Error fetching tables:', error);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async validateTable(req, res) {
        const { restaurantId, tableCode } = req.params;

        try {
            // Get table by code
            const [tableResults] = await con.promise().query(
                'SELECT table_id, table_number FROM `tables` WHERE restaurant_id = ? AND table_code = ?',
                [restaurantId, tableCode]
            );

            if (tableResults.length === 0) {
                return res.status(404).json({ valid: false, message: 'Table not found' });
            }

            const tableId = tableResults[0].table_id;
            const tableNumber = tableResults[0].table_number;

            // Check if table already has an active/occupied session
            const existingSession = await SessionService.getTableSession(tableId, restaurantId);

            if (existingSession) {
                return res.status(409).json({ 
                    valid: false, 
                    occupied: true,
                    message: 'Table already has an active session',
                    session_status: existingSession.status
                });
            }

            return res.json({ valid: true, tableNumber, tableCode });
        } catch (error) {
            console.error('Error validating table:', error);
            res.status(500).json({ valid: false, message: 'Internal server error' });
        }
    }

    static async occupyTable(req, res) {
        const { restaurantId, tableCode } = req.params;

        try {
            // Get table by code
            const [tableResults] = await con.promise().query(
                'SELECT table_id, table_number FROM `tables` WHERE restaurant_id = ? AND table_code = ?',
                [restaurantId, tableCode]
            );

            if (tableResults.length === 0) {
                return res.status(404).json({ valid: false, message: 'Table not found' });
            }

            const tableId = tableResults[0].table_id;
            const tableNumber = tableResults[0].table_number;

            // Check if table already has an active/occupied session
            const existingSession = await SessionService.getTableSession(tableId, restaurantId);

            if (existingSession) {
                // Session already exists - second scan is trying to join as viewer
                return res.status(409).json({ 
                    valid: false, 
                    occupied: true,
                    message: 'Table already has an active session',
                    requires_code: true, // Frontend should prompt for access code
                    table_id: tableId,
                    table_number: tableNumber
                });
            }

            // Create new session for this table (CONTROLLER - First Scan)
            const newSession = await SessionService.createSession(tableId, restaurantId);

            // Real-time update for dashboard: table is now active/viewing menu
            emitSessionStatusUpdate(Number(restaurantId), {
                session_id: newSession.session_id,
                table_number: tableNumber,
                status: 'active'
            });

            return res.json({ 
                valid: true, 
                occupied: false, 
                tableNumber,
                session_id: newSession.session_id,
                access_code: newSession.access_code,
                controller_token: newSession.controller_token,
                expires_at: newSession.expires_at,
                role: 'controller' // First scan = controller
            });
        } catch (error) {
            console.error('Error occupying table:', error);
            res.status(500).json({ valid: false, message: 'Internal server error' });
        }
    }
}

module.exports = TableController;
