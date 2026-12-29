require("dotenv").config();

const emailService = require("./utils/sendEmail");

const testEmail = async () => {
    const to = process.env.EMAIL_TEST_TO || process.env.EMAIL_USER;

    if (!to) {
        console.error("EMAIL_TEST_TO is not set and EMAIL_USER is missing.");
        process.exitCode = 1;
        return;
    }

    try {
        await emailService.sendEmail({
            email: to,
            subject: "EventSphere Email Test",
            message: `
                <h2>EventSphere email test</h2>
                <p>If you received this message, your SMTP configuration is working.</p>
            `,
            text: "If you received this message, your SMTP configuration is working."
        });

        console.log(`Test email sent to ${to}.`);
    } catch (error) {
        console.error(`Test email failed: ${error.code || error.responseCode || error.message}`);
        process.exitCode = 1;
    }
};

testEmail();
