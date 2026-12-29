const Reminder = require("../models/Reminder");
const Session = require("../models/Session");
const User = require("../models/User");
const sendEmail = require("./sendEmail");
const { createNotification } = require("./notify");

let timer = null;
let running = false;

/**
 * Send due session reminders. Each reminder is processed once: the status is
 * advanced to Sent (or Failed) inside the loop, so the same document cannot be
 * emailed repeatedly on the next tick.
 */
const processDueReminders = async () => {
    if (running) {
        return { processed: 0, skipped: true };
    }

    running = true;
    let processed = 0;

    try {
        const due = await Reminder.find({
            status: "Pending",
            scheduledFor: { $lte: new Date() }
        })
            .limit(100)
            .lean();

        for (const reminder of due) {
            try {
                const [session, attendee] = await Promise.all([
                    Session.findById(reminder.session).select("title startTime location"),
                    User.findById(reminder.attendee).select("fullName email isActive")
                ]);

                if (!session || !attendee || !attendee.isActive) {
                    await Reminder.updateOne(
                        { _id: reminder._id },
                        { $set: { status: "Failed", sentAt: new Date() } }
                    );
                    continue;
                }

                const startTime = new Date(session.startTime).toLocaleString();

                await sendEmail({
                    email: attendee.email,
                    subject: `Reminder: ${session.title}`,
                    message: `
                        <h2>Session reminder</h2>
                        <p>Hello ${attendee.fullName},</p>
                        <p>Your session <strong>${session.title}</strong> starts at
                        ${startTime}.</p>
                        <p>Location: ${session.location || "See expo floor plan"}</p>
                        <p>EventSphere Team</p>
                    `
                });

                await createNotification({
                    recipient: attendee._id,
                    type: "SessionReminder",
                    title: "Session starts soon",
                    message: `${session.title} starts at ${startTime}.`,
                    data: {
                        sessionId: session._id,
                        expoId: reminder.expo,
                        reminderId: reminder._id
                    }
                });

                await Reminder.updateOne(
                    { _id: reminder._id },
                    {
                        $set: {
                            status: "Sent",
                            sentAt: new Date(),
                            emailSent: true
                        }
                    }
                );

                processed += 1;
            } catch (error) {
                console.error(`Reminder ${reminder._id} failed:`, error.message);
                await Reminder.updateOne(
                    { _id: reminder._id },
                    { $set: { status: "Failed", sentAt: new Date() } }
                );
            }
        }

        return { processed };
    } finally {
        running = false;
    }
};

const startReminderScheduler = () => {
    if (timer) {
        return timer;
    }

    // Run once shortly after boot, then every minute.
    timer = setInterval(() => {
        processDueReminders().catch((error) => {
            console.error("Reminder scheduler error:", error.message);
        });
    }, 60 * 1000);

    // Do not keep the process alive solely for reminders.
    if (typeof timer.unref === "function") {
        timer.unref();
    }

    return timer;
};

module.exports = {
    processDueReminders,
    startReminderScheduler
};
