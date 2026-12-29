const generateTicketNumber = () =>
    `TKT-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

const createTicketWithRetry = async (SupportTicket, payload, maxAttempts = 3) => {
    let lastError;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        try {
            return await SupportTicket.create({
                ...payload,
                ticketNumber: generateTicketNumber()
            });
        } catch (error) {
            lastError = error;
            if (error?.code === 11000 && error?.keyPattern?.ticketNumber && attempt < maxAttempts - 1) {
                continue;
            }
            throw error;
        }
    }

    throw lastError;
};

module.exports = { generateTicketNumber, createTicketWithRetry };
