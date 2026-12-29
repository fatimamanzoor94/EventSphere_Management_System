const test = require("node:test");
const assert = require("node:assert/strict");
const ExcelJS = require("exceljs");

const User = require("../models/User");
const Expo = require("../models/Expo");
const ExpoRegistration = require("../models/ExpoRegistration");
const BoothReservation = require("../models/BoothReservation");
const ExpoApplication = require("../models/ExpoApplication");
const ActivityLog = require("../models/ActivityLog");
const Feedback = require("../models/Feedback");
const Notification = require("../models/Notification");
const Hall = require("../models/Hall");
const Booth = require("../models/Booth");

const {
    exportUsers,
    getAllExpos,
    exportExpos,
    updateExpoStatus,
    exportActivityLogs,
    exportReport
} = require("../controllers/adminController");
const { getAllFeedback, exportFeedback } = require("../controllers/feedbackController");
const { exportVenue } = require("../controllers/venueExportController");

const makeRes = () => ({
    statusCode: 200,
    body: null,
    headers: {},
    buffer: null,
    chunks: [],
    status(code) {
        this.statusCode = code;
        return this;
    },
    json(payload) {
        this.body = payload;
        return this;
    },
    setHeader(key, value) {
        this.headers[String(key).toLowerCase()] = value;
        return this;
    },
    write(chunk) {
        this.chunks.push(String(chunk));
        return true;
    },
    end(chunk) {
        if (chunk !== undefined && chunk !== null) {
            this.buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        }
        this.writableEnded = true;
        return this;
    },
    once() {},
    off() {}
});

const makeReq = (overrides = {}) => ({
    query: {},
    body: {},
    params: { id: "507f1f77bcf86cd799439021" },
    user: { _id: "507f1f77bcf86cd799439011", role: "Admin", fullName: "Admin User" },
    ...overrides
});

const withMock = async (obj, key, impl, fn) => {
    const original = obj[key];
    obj[key] = impl;
    try {
        return await fn();
    } finally {
        obj[key] = original;
    }
};

const loadWorkbook = async (res) => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(res.buffer);
    return workbook;
};

const findChain = (rows, onSelect) => {
    const chain = {
        select: (fields) => {
            onSelect?.(fields);
            return chain;
        },
        lean: async () => rows
    };
    return chain;
};

const mockNotificationWrites = (notifications) =>
    withMock(Notification, "countDocuments", async () => 0, () =>
        withMock(Notification, "findOneAndUpdate", async () => null, () =>
            withMock(Notification, "create", async (entry) => {
                notifications.push(entry);
                return entry;
            }, async () => {})
        )
    );

test("exportUsers builds a styled XLSX and CSV with safe cells, dates and no secrets", async () => {
    const users = [
        {
            _id: "u1",
            fullName: "Ali Raza",
            email: "ali@example.com",
            role: "Organizer",
            isActive: true,
            isEmailVerified: true,
            lastLoginAt: null,
            createdAt: new Date("2026-12-23T19:00:00.000Z") // 24 Dec 2026 PKT
        },
        {
            _id: "u2",
            fullName: "=SUM(A1:A2)",
            email: "+bad@example.com",
            role: "Attendee",
            isActive: false,
            isEmailVerified: false,
            lastLoginAt: new Date("2026-12-20T10:30:00.000Z"), // 20 Dec 2026 3:30 pm PKT
            createdAt: new Date("2026-12-01T00:00:00.000Z")
        }
    ];

    let capturedFilter;
    let capturedSelect;
    let capturedSort;

    await withMock(
        User,
        "find",
        (filter) => {
            capturedFilter = filter;
            const chain = {
                select(select) {
                    capturedSelect = select;
                    return chain;
                },
                sort(sort) {
                    capturedSort = sort;
                    return chain;
                },
                lean: async () => users
            };
            return chain;
        },
        async () => {
            const req = makeReq({
                query: { format: "xlsx", role: "Organizer", isActive: "true", search: "ali", page: "9", limit: "1" }
            });
            const res = makeRes();
            await exportUsers(req, res, (e) => { throw e; });

            assert.equal(res.statusCode, 200);
            assert.equal(
                res.headers["content-type"],
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            );
            assert.match(res.headers["content-disposition"], /^attachment; filename="users-export-\d{4}-\d{2}-\d{2}\.xlsx"$/);
            assert.equal(res.headers["cache-control"], "no-store");

            assert.equal(capturedFilter.role, "Organizer");
            assert.equal(capturedFilter.isActive, true);
            assert.equal(capturedFilter.$or.length, 2);
            assert.deepEqual(capturedSort, { createdAt: -1 });
            // Export ignores list pagination and never selects credentials.
            assert.ok(capturedSelect.includes("fullName"));
            assert.ok(capturedSelect.includes("lastLoginAt"));
            assert.equal(/password|token/i.test(capturedSelect), false);

            const workbook = await loadWorkbook(res);
            const sheet = workbook.getWorksheet("Users");
            assert.ok(sheet);
            assert.equal(sheet.getCell("A1").value, "EventSphere Users Export");
            assert.equal(sheet.getCell("A1").font.bold, true);
            assert.match(sheet.getCell("A2").value, /^Exported: /);
            assert.deepEqual(sheet.getRow(4).values.slice(1), [
                "Full Name",
                "Email",
                "Role",
                "Status",
                "Email Verified",
                "Last Login",
                "Joined"
            ]);
            assert.equal(sheet.getCell("A4").fill.fgColor.argb, "FF2E2560");
            assert.equal(sheet.getCell("A4").font.color.argb, "FFFFFFFF");
            assert.equal(sheet.getCell("A4").font.bold, true);
            assert.equal(sheet.getCell("A4").border.top.style, "thin");
            assert.equal(sheet.views[0].state, "frozen");
            assert.equal(sheet.views[0].ySplit, 4);
            assert.equal(sheet.autoFilter, "A4:G4");
            for (let index = 1; index <= 7; index += 1) {
                assert.ok(sheet.getColumn(index).width >= 10);
            }

            assert.deepEqual(sheet.getRow(5).values.slice(1), [
                "Ali Raza",
                "ali@example.com",
                "Organizer",
                "Active",
                "Yes",
                "Never",
                new Date("2026-12-24T00:00:00.000Z")
            ]);
            assert.equal(sheet.getCell("G5").numFmt, "dd mmm yyyy");

            assert.equal(sheet.getCell("A6").value, "'=SUM(A1:A2)");
            assert.equal(sheet.getCell("B6").value, "'+bad@example.com");
            assert.equal(sheet.getCell("D6").value, "Inactive");
            assert.equal(sheet.getCell("F6").value.toISOString(), "2026-12-20T15:30:00.000Z");
            assert.equal(sheet.getCell("F6").numFmt, "dd mmm yyyy, hh:mm AM/PM");

            // CSV with the same filters (all records, no page limit).
            const csvRes = makeRes();
            await exportUsers(
                makeReq({ query: { format: "csv", role: "Organizer", isActive: "true" } }),
                csvRes,
                (e) => { throw e; }
            );
            assert.equal(csvRes.statusCode, 200);
            assert.equal(csvRes.headers["content-type"], "text/csv; charset=utf-8");
            assert.match(csvRes.headers["content-disposition"], /^attachment; filename="users-export-\d{4}-\d{2}-\d{2}\.csv"$/);
            assert.equal(csvRes.buffer[0], 0xef);
            assert.equal(csvRes.buffer[1], 0xbb);
            assert.equal(csvRes.buffer[2], 0xbf);
            const lines = csvRes.buffer.toString("utf8").slice(1).trimEnd().split("\r\n");
            assert.equal(lines[0], "Full Name,Email,Role,Status,Email Verified,Last Login,Joined");
            assert.equal(lines[1], "Ali Raza,ali@example.com,Organizer,Active,Yes,Never,24 Dec 2026");
            assert.match(lines[2], /^'=SUM\(A1:A2\),'\+bad@example\.com,Attendee,Inactive,No,"20 Dec 2026, .*pm",01 Dec 2026$/);
        }
    );

    // Invalid format is rejected before querying users.
    let findCalled = false;
    await withMock(User, "find", () => { findCalled = true; throw new Error("should not query"); }, async () => {
        const res = makeRes();
        await exportUsers(makeReq({ query: { format: "pdf" } }), res, (e) => { throw e; });
        assert.equal(res.statusCode, 400);
        assert.equal(res.body.success, false);
        assert.equal(findCalled, false);
    });
});

test("getAllExpos validates and applies search, organizer, date and sort filters", async () => {
    const expoDoc = {
        _id: "507f1f77bcf86cd799439021",
        title: "Lahore Tech Expo",
        city: "Lahore",
        venue: "Expo Centre",
        status: "Published",
        organizer: { _id: "507f1f77bcf86cd799439031", fullName: "Org User", email: "org@example.com" },
        toObject() {
            return { ...this };
        }
    };

    let capturedFilter;
    let capturedSort;
    const chain = {
        populate: () => chain,
        sort: (sort) => {
            capturedSort = sort;
            return chain;
        },
        skip: () => chain,
        limit: async () => [expoDoc]
    };

    await withMock(Expo, "find", (filter) => { capturedFilter = filter; return chain; }, async () => {
        await withMock(Expo, "countDocuments", async () => 1, async () => {
            await withMock(ExpoRegistration, "aggregate", async () => [{ _id: expoDoc._id, count: 4 }], async () => {
                await withMock(BoothReservation, "aggregate", async () => [{ _id: expoDoc._id, count: 2 }], async () => {
                    await withMock(ExpoApplication, "aggregate", async () => [{ _id: expoDoc._id, count: 1 }], async () => {
                        const res = makeRes();
                        const req = makeReq({
                            query: {
                                status: "Published",
                                organizer: "507f1f77bcf86cd799439031",
                                search: "lahore",
                                from: "2026-12-01",
                                to: "2026-12-31",
                                sort: "title",
                                order: "desc",
                                page: "2",
                                limit: "10"
                            }
                        });
                        await getAllExpos(req, res, (e) => { throw e; });

                        assert.equal(res.statusCode, 200);
                        assert.equal(capturedFilter.status, "Published");
                        assert.equal(capturedFilter.organizer, "507f1f77bcf86cd799439031");
                        assert.equal(capturedFilter.$or.length, 3);
                        assert.ok(capturedFilter.startDate.$lte instanceof Date);
                        assert.ok(capturedFilter.endDate.$gte instanceof Date);
                        assert.deepEqual(capturedSort, { title: -1, createdAt: -1 });
                        assert.equal(res.body.total, 1);
                        assert.equal(res.body.expos[0].stats.registrations, 4);
                        assert.equal(res.body.expos[0].registrationCount, 4);
                        assert.equal(res.body.expos[0].stats.reservations, 2);
                        assert.equal(res.body.expos[0].stats.applications, 1);
                        assert.equal(res.body.pagination.hasNextPage, false);
                    });
                });
            });
        });
    });

    for (const query of [
        { organizer: "not-an-id" },
        { status: "Archived" },
        { sort: "password" },
        { order: "sideways" },
        { from: "nope" },
        { to: "2026-99-99" },
        { from: "2026-02-02", to: "2026-01-01" }
    ]) {
        const res = makeRes();
        await getAllExpos(makeReq({ query }), res, (e) => { throw e; });
        assert.equal(res.statusCode, 400, "expected 400 for " + JSON.stringify(query));
    }
});

const makeExpoForStatus = (overrides = {}) => ({
    _id: "507f1f77bcf86cd799439021",
    title: "Test Expo",
    status: "Published",
    isPublished: true,
    endDate: new Date("2020-01-01T00:00:00.000Z"),
    organizer: { _id: "507f1f77bcf86cd799439031", fullName: "Org User", email: "org@example.com" },
    save: async function () {
        this.saved = true;
        return this;
    },
    populate: async function () {
        return this;
    },
    ...overrides
});

test("updateExpoStatus blocks Completed until after end date and allows it afterwards", async () => {
    const futureExpo = makeExpoForStatus({ endDate: new Date("2999-01-01T00:00:00.000Z") });
    await withMock(Expo, "findById", () => ({ populate: async () => futureExpo }), async () => {
        const res = makeRes();
        await updateExpoStatus(makeReq({ body: { status: "Completed" } }), res, (e) => { throw e; });
        assert.equal(res.statusCode, 400);
        assert.match(res.body.message, /after its end date/i);
        assert.equal(futureExpo.saved, undefined);
    });

    const pastExpo = makeExpoForStatus({ endDate: new Date("2020-01-01T00:00:00.000Z") });
    const notifications = [];
    await withMock(Expo, "findById", () => ({ populate: async () => pastExpo }), async () => {
        await withMock(ActivityLog, "create", async (entry) => entry, async () => {
            await withMock(Notification, "countDocuments", async () => 0, async () => {
                await withMock(Notification, "findOneAndUpdate", async () => null, async () => {
                    await withMock(Notification, "create", async (entry) => {
                        notifications.push(entry);
                        return entry;
                    }, async () => {
                        const res = makeRes();
                        await updateExpoStatus(makeReq({ body: { status: "Completed" } }), res, (e) => { throw e; });
                        assert.equal(res.statusCode, 200);
                        assert.equal(pastExpo.status, "Completed");
                        assert.equal(pastExpo.saved, true);
                        assert.equal(notifications.length, 1);
                        assert.equal(notifications[0].title, "Expo status changed");
                    });
                });
            });
        });
    });
});

test("updateExpoStatus cancel notifies organizer and deduplicated affected users", async () => {
    const expo = makeExpoForStatus({ status: "Published" });
    const notifications = [];
    const logs = [];

    const mockFindRows = (rows) => {
        const chain = {
            select: () => chain,
            lean: async () => rows
        };
        return () => chain;
    };

    await withMock(Expo, "findById", () => ({ populate: async () => expo }), async () => {
        await withMock(ExpoRegistration, "find", mockFindRows([
            { attendee: "u1" },
            { attendee: "u2" },
            { attendee: "org1" }
        ]), async () => {
            await withMock(BoothReservation, "find", mockFindRows([
                { exhibitor: "u2" },
                { exhibitor: "u3" }
            ]), async () => {
                await withMock(ExpoApplication, "find", mockFindRows([
                    { exhibitor: "u4" },
                    { exhibitor: "u4" }
                ]), async () => {
                    await withMock(ActivityLog, "create", async (entry) => {
                        logs.push(entry);
                        return entry;
                    }, async () => {
                        await withMock(Notification, "countDocuments", async () => 0, async () => {
                            await withMock(Notification, "findOneAndUpdate", async () => null, async () => {
                                await withMock(Notification, "create", async (entry) => {
                                    notifications.push(entry);
                                    return entry;
                                }, async () => {
                                    const res = makeRes();
                                    await updateExpoStatus(
                                        makeReq({ body: { status: "Cancelled", reason: "Venue unavailable" } }),
                                        res,
                                        (e) => { throw e; }
                                    );
                                    assert.equal(res.statusCode, 200);
                                    assert.equal(expo.status, "Cancelled");
                                    assert.equal(expo.saved, true);
                                    const recipients = notifications.map((n) => String(n.recipient)).sort();
                                    assert.deepEqual(recipients, ["507f1f77bcf86cd799439031", "org1", "u1", "u2", "u3", "u4"]);
                                    assert.ok(notifications.every((n) => n.title === "Expo cancelled"));
                                    assert.ok(notifications.every((n) => n.message.includes("Venue unavailable")));
                                    assert.equal(logs.length, 1);
                                    assert.equal(logs[0].action, "EXPO_STATUS_UPDATED");
                                });
                            });
                        });
                    });
                });
            });
        });
    });
});

test("exportActivityLogs supports styled XLSX while preserving the CSV default", async () => {
    const logs = [
        {
            action: "USER_UPDATED",
            entityType: "User",
            entityId: "507f1f77bcf86cd799439011",
            description: "=SUM(A1:A2)",
            createdAt: new Date("2026-12-23T10:00:00.000Z"),
            actor: { fullName: "Ali Raza", email: "ali@example.com", role: "Admin" }
        },
        {
            action: "USER_LOGIN",
            entityType: "User",
            entityId: "507f1f77bcf86cd799439012",
            description: "Signed in",
            createdAt: new Date("2026-12-22T10:00:00.000Z"),
            actor: null
        }
    ];

    let capturedFilter;
    let capturedPopulate;
    await withMock(ActivityLog, "find", (filter) => {
        capturedFilter = filter;
        const chain = {
            populate: (path, select) => {
                capturedPopulate = [path, select];
                return chain;
            },
            sort: () => chain,
            lean: async () => logs
        };
        return chain;
    }, async () => {
        const res = makeRes();
        await exportActivityLogs(
            makeReq({ query: { format: "xlsx", action: "USER_UPDATED", from: "2026-12-01", to: "2026-12-31" } }),
            res,
            (e) => { throw e; }
        );

        assert.equal(res.statusCode, 200);
        assert.equal(
            res.headers["content-type"],
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        assert.match(res.headers["content-disposition"], /^attachment; filename="activity-logs-\d{4}-\d{2}-\d{2}\.xlsx"$/);
        assert.equal(capturedFilter.action, "USER_UPDATED");
        assert.deepEqual(capturedPopulate, ["actor", "fullName role email"]);

        const workbook = await loadWorkbook(res);
        const sheet = workbook.getWorksheet("Activity Logs");
        assert.ok(sheet);
        assert.equal(sheet.getCell("A1").value, "EventSphere Activity Log Export");
        assert.equal(sheet.autoFilter, "A4:H4");
        assert.equal(sheet.views[0].ySplit, 4);
        assert.deepEqual(sheet.getRow(4).values.slice(1), [
            "When",
            "Action",
            "Actor",
            "Actor Email",
            "Actor Role",
            "Entity Type",
            "Entity ID",
            "Description"
        ]);
        assert.equal(sheet.getCell("A5").value.toISOString(), "2026-12-23T15:00:00.000Z"); // 10:00 UTC = 3:00 pm PKT
        assert.equal(sheet.getCell("B5").value, "USER_UPDATED");
        assert.equal(sheet.getCell("C5").value, "Ali Raza");
        assert.equal(sheet.getCell("D5").value, "ali@example.com");
        assert.equal(sheet.getCell("H5").value, "'=SUM(A1:A2)");
        assert.equal(sheet.getCell("C6").value, "System");
        assert.equal(sheet.getCell("D6").value, "—");
    });

    const invalidRes = makeRes();
    await exportActivityLogs(makeReq({ query: { format: "docx" } }), invalidRes, (e) => { throw e; });
    assert.equal(invalidRes.statusCode, 400);
    assert.equal(invalidRes.body.success, false);
});

test("getAllFeedback returns global status counts and 1-5 distribution; exportFeedback exports safe XLSX/CSV", async () => {
    const feedbackRows = [
        {
            _id: "f1",
            isAnonymous: false,
            user: { _id: "u1", fullName: "Ali Raza", role: "Attendee", email: "ali@example.com" },
            expo: { title: "Lahore Tech Expo" },
            role: "Attendee",
            name: "Ali Raza",
            email: "ali@example.com",
            rating: 5,
            comment: "Great event",
            status: "New",
            response: "",
            createdAt: new Date("2026-12-20T10:00:00.000Z"),
            toObject() {
                return { ...this };
            }
        }
    ];

    const aggregateResult = [
        {
            overall: [{ averageRating: 4.5, totalReviews: 2 }],
            byStatus: [
                { _id: "New", count: 1 },
                { _id: "Reviewed", count: 1 }
            ],
            byRating: [
                { _id: 5, count: 1 },
                { _id: 4, count: 1 }
            ]
        }
    ];

    await withMock(Feedback, "find", () => {
        const chain = {
            populate: () => chain,
            sort: () => chain,
            skip: () => chain,
            limit: async () => feedbackRows
        };
        return chain;
    }, async () => {
        await withMock(Feedback, "countDocuments", async () => 1, async () => {
            await withMock(Feedback, "aggregate", async () => aggregateResult, async () => {
                const res = makeRes();
                await getAllFeedback(makeReq({ query: { status: "New" } }), res, (e) => { throw e; });
                assert.equal(res.statusCode, 200);
                assert.equal(res.body.summary.averageRating, 4.5);
                assert.equal(res.body.summary.totalReviews, 2);
                assert.equal(res.body.summary.new, 1);
                assert.equal(res.body.summary.reviewed, 1);
                assert.equal(res.body.summary.archived, 0);
                assert.deepEqual(res.body.summary.statusCounts, { New: 1, Reviewed: 1, Archived: 0 });
                assert.deepEqual(res.body.distribution, [
                    { rating: 1, count: 0 },
                    { rating: 2, count: 0 },
                    { rating: 3, count: 0 },
                    { rating: 4, count: 1 },
                    { rating: 5, count: 1 }
                ]);
                assert.equal(res.body.feedback[0].displayName, "Ali Raza");
            });
        });
    });

    const exportRows = [
        {
            _id: "f1",
            isAnonymous: false,
            user: { fullName: "Ali Raza", role: "Attendee", email: "ali@example.com" },
            expo: { title: "Lahore Tech Expo" },
            role: "Attendee",
            name: "Ali Raza",
            email: "ali@example.com",
            rating: 5,
            comment: "Great event",
            status: "New",
            response: "",
            createdAt: new Date("2026-12-20T10:00:00.000Z")
        },
        {
            _id: "f2",
            isAnonymous: true,
            user: { fullName: "Secret Person", role: "Attendee", email: "secret@example.com" },
            expo: null,
            role: "Attendee",
            name: "Secret Person",
            email: "secret@example.com",
            rating: 2,
            comment: "=HYPERLINK(\"http://evil\")",
            status: "Reviewed",
            response: "Thanks for the note",
            createdAt: new Date("2026-12-19T10:00:00.000Z")
        }
    ];

    let capturedPopulate = [];
    await withMock(Feedback, "find", () => {
        const chain = {
            populate: (path, select) => {
                capturedPopulate.push([path, select]);
                return chain;
            },
            sort: () => chain,
            lean: async () => exportRows
        };
        return chain;
    }, async () => {
        const res = makeRes();
        await exportFeedback(makeReq({ query: { format: "xlsx", status: "New" } }), res, (e) => { throw e; });
        assert.equal(res.statusCode, 200);
        assert.match(res.headers["content-disposition"], /^attachment; filename="feedback-export-\d{4}-\d{2}-\d{2}\.xlsx"$/);
        assert.deepEqual(capturedPopulate, [
            ["user", "fullName role email"],
            ["expo", "title"]
        ]);

        const workbook = await loadWorkbook(res);
        const sheet = workbook.getWorksheet("Feedback");
        assert.ok(sheet);
        assert.equal(sheet.getCell("A1").value, "EventSphere Feedback Export");
        assert.equal(sheet.autoFilter, "A4:I4");
        assert.equal(sheet.views[0].ySplit, 4);
        assert.deepEqual(sheet.getRow(4).values.slice(1), [
            "Submitted",
            "User",
            "Email",
            "Role",
            "Expo",
            "Rating",
            "Comment",
            "Status",
            "Response"
        ]);
        assert.equal(sheet.getCell("B5").value, "Ali Raza");
        assert.equal(sheet.getCell("C5").value, "ali@example.com");
        assert.equal(sheet.getCell("F5").value, 5);
        assert.equal(sheet.getCell("I5").value, "—");
        assert.equal(sheet.getCell("B6").value, "Anonymous");
        assert.equal(sheet.getCell("C6").value, "—");
        assert.equal(sheet.getCell("E6").value, "General feedback");
        assert.equal(sheet.getCell("G6").value, "'=HYPERLINK(\"http://evil\")");
        // Anonymous identity must not leak anywhere in exported cells.
        const allValues = [];
        sheet.eachRow((row) => allValues.push(...row.values));
        assert.equal(allValues.some((value) => String(value).includes("Secret Person") || String(value).includes("secret@example.com")), false);

        const csvRes = makeRes();
        await exportFeedback(makeReq({ query: { format: "csv" } }), csvRes, (e) => { throw e; });
        assert.equal(csvRes.statusCode, 200);
        assert.equal(csvRes.buffer.subarray(0, 3).toString("hex"), "efbbbf");
        const lines = csvRes.buffer.toString("utf8").slice(1).trimEnd().split("\r\n");
        assert.equal(lines[0], "Submitted,User,Email,Role,Expo,Rating,Comment,Status,Response");
        assert.match(lines[1], /^"\d{2} Dec 2026, .*",Ali Raza,ali@example\.com,Attendee,Lahore Tech Expo,5,Great event,New,—$/);
        assert.match(lines[2], /^"\d{2} Dec 2026, .*",Anonymous,—,Attendee,General feedback,2,"'=HYPERLINK\(""http:\/\/evil""\)",Reviewed,Thanks for the note$/);
    });
});

test("exportReport writes separate titled sheets for XLSX and a formatted CSV", async () => {
    let revenueCalls = 0;
    const runWithReportMocks = (fn) =>
        withMock(User, "aggregate", async () => [{ _id: "Admin", count: 1 }, { _id: "Organizer", count: 2 }], () =>
            withMock(User, "countDocuments", async () => 3, () =>
                withMock(Expo, "aggregate", async () => [{ _id: "Published", count: 2 }, { _id: "Draft", count: 1 }], () =>
                    withMock(Expo, "countDocuments", async () => 3, () =>
                        withMock(ExpoApplication, "aggregate", async () => [{ _id: "Pending", count: 1 }], () =>
                            withMock(ExpoApplication, "countDocuments", async () => 1, () =>
                                withMock(BoothReservation, "aggregate", async (pipeline) => {
                                    if (pipeline[0]?.$match?.status === "Approved") {
                                        revenueCalls += 1;
                                        return [{ _id: null, total: 250000 }];
                                    }
                                    return [{ _id: "Approved", count: 2 }, { _id: "Pending", count: 1 }];
                                }, () =>
                                    withMock(BoothReservation, "countDocuments", async () => 3, () =>
                                        withMock(ExpoRegistration, "aggregate", async () => [{ _id: { y: 2026, m: 12 }, count: 5 }], fn)
                                    )
                                )
                            )
                        )
                    )
                )
            )
        );

    await runWithReportMocks(async () => {
    const res = makeRes();
    await exportReport(
        makeReq({ query: { format: "xlsx", from: "2026-01-01", to: "2026-12-31" } }),
        res,
        (e) => { throw e; }
    );
    assert.equal(res.statusCode, 200);
    assert.equal(
        res.headers["content-type"],
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    assert.match(res.headers["content-disposition"], /^attachment; filename="admin-report-\d{4}-\d{2}-\d{2}\.xlsx"$/);
    assert.ok(revenueCalls >= 1);

    const workbook = await loadWorkbook(res);
    assert.deepEqual(
        workbook.worksheets.map((sheet) => sheet.name),
        [
            "Summary",
            "Expos by Status",
            "Registrations by Month",
            "Applications by Status",
            "Reservations by Status",
            "Users by Role"
        ]
    );

    const summary = workbook.getWorksheet("Summary");
    assert.equal(summary.getCell("A1").value, "EventSphere Platform Report — Summary");
    assert.equal(summary.getCell("B5").value, "Generated at");
    assert.equal(summary.getCell("C5").value instanceof Date, true);
    assert.equal(summary.getCell("A6").value, "Filters");
    assert.equal(summary.getCell("C6").value, "All expos");
    assert.equal(summary.getCell("C7").value.toISOString(), "2026-01-01T00:00:00.000Z");
    const revenueRow = [];
    summary.eachRow((row) => {
        if (row.getCell(2).value === "Approved booth revenue") revenueRow.push(...row.values);
    });
    assert.equal(revenueRow[3], 250000);
    assert.equal(summary.getCell("C14").numFmt, '"Rs" #,##0');
    assert.equal(summary.autoFilter, "A4:C4");

    const exposSheet = workbook.getWorksheet("Expos by Status");
    assert.equal(exposSheet.getCell("A1").value, "Expos by Status");
    assert.deepEqual(exposSheet.getRow(5).values.slice(1), ["Published", 2]);
    assert.equal(exposSheet.getCell("B5").value, 2);

    const registrationSheet = workbook.getWorksheet("Registrations by Month");
    assert.deepEqual(registrationSheet.getRow(5).values.slice(1), ["Dec 2026", 5]);

    const applicationSheet = workbook.getWorksheet("Applications by Status");
    assert.deepEqual(applicationSheet.getRow(5).values.slice(1), ["Pending", 1]);

    const reservationSheet = workbook.getWorksheet("Reservations by Status");
    assert.deepEqual(reservationSheet.getRow(5).values.slice(1), ["Approved", 2]);

    const usersSheet = workbook.getWorksheet("Users by Role");
    assert.deepEqual(usersSheet.getRow(5).values.slice(1), ["Admin", 1]);
    assert.deepEqual(usersSheet.getRow(6).values.slice(1), ["Organizer", 2]);

    for (const sheet of workbook.worksheets) {
        assert.equal(sheet.getCell("A4").fill.fgColor.argb, "FF2E2560", `${sheet.name} header fill`);
        assert.equal(sheet.getCell("A4").font.color.argb, "FFFFFFFF", `${sheet.name} header text`);
        assert.equal(sheet.views[0].ySplit, 4, `${sheet.name} freeze`);
    }

    // CSV uses the same filters and readable dates/currency.
    const csvRes = makeRes();
    await exportReport(
        makeReq({ query: { format: "csv", from: "2026-01-01", to: "2026-12-31" } }),
        csvRes,
        (e) => { throw e; }
    );
    assert.equal(csvRes.statusCode, 200);
    assert.equal(csvRes.headers["content-type"], "text/csv; charset=utf-8");
    const csvText = csvRes.buffer.toString("utf8");
    assert.equal(csvText.startsWith("\uFEFFSection,Metric,Value\r\n"), true);
    assert.match(csvText, /Filters,From,01 Jan 2026/);
    assert.match(csvText, /Totals,Total users,3/);
    assert.match(csvText, /Totals,Approved booth revenue,"Rs 250,000"/);
    assert.match(csvText, /Registrations by month,Dec 2026,5/);
    assert.match(csvText, /Users by role,Organizer,2/);
    });
});

test("exportExpos validates filters and exports every matching expo with stats as XLSX and CSV", async () => {
    const expoRows = [
        {
            _id: "507f1f77bcf86cd799439021",
            title: "Lahore Tech Expo",
            city: "Lahore",
            venue: "Expo Centre",
            category: "Technology",
            status: "Published",
            organizer: { fullName: "Org User", email: "org@example.com" },
            startDate: new Date("2026-12-01T10:00:00.000Z"),
            endDate: new Date("2026-12-03T10:00:00.000Z"),
            registrationDeadline: new Date("2026-11-30T10:00:00.000Z"),
            createdAt: new Date("2026-11-01T10:00:00.000Z"),
            password: "secret-hash",
            tokens: ["secret-token"]
        },
        {
            _id: "507f1f77bcf86cd799439022",
            title: "=HYPERLINK(\"http://evil\")",
            city: "Karachi",
            venue: "Expo Hall",
            category: "Technology",
            status: "Draft",
            organizer: null,
            startDate: new Date("2026-12-10T10:00:00.000Z"),
            endDate: new Date("2026-12-12T10:00:00.000Z"),
            registrationDeadline: new Date("2026-12-05T10:00:00.000Z"),
            createdAt: new Date("2026-11-02T10:00:00.000Z")
        }
    ];

    let capturedFilter;
    let capturedSort;
    let capturedPopulate;
    const mockExpoFind = (filter) => {
        capturedFilter = filter;
        const chain = {
            populate: (path, select) => {
                capturedPopulate = [path, select];
                return chain;
            },
            sort: (sort) => {
                capturedSort = sort;
                return chain;
            },
            lean: async () => expoRows
        };
        return chain;
    };
    const aggregateCounts = (rows) => async () => rows;

    const runMocks = (fn) =>
        withMock(Expo, "find", mockExpoFind, () =>
            withMock(
                ExpoRegistration,
                "aggregate",
                aggregateCounts([{ _id: "507f1f77bcf86cd799439021", count: 12 }]),
                () =>
                    withMock(
                        BoothReservation,
                        "aggregate",
                        aggregateCounts([{ _id: "507f1f77bcf86cd799439021", count: 4 }]),
                        () =>
                            withMock(
                                ExpoApplication,
                                "aggregate",
                                aggregateCounts([{ _id: "507f1f77bcf86cd799439021", count: 3 }]),
                                fn
                            )
                    )
            )
        );

    await runMocks(async () => {
        const res = makeRes();
        await exportExpos(
            makeReq({
                query: {
                    format: "xlsx",
                    status: "Published",
                    organizer: "507f1f77bcf86cd799439031",
                    from: "2026-12-01",
                    to: "2026-12-31",
                    search: "lahore",
                    sort: "title",
                    order: "desc"
                }
            }),
            res,
            (e) => { throw e; }
        );

        assert.equal(res.statusCode, 200);
        assert.equal(
            res.headers["content-type"],
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        assert.match(res.headers["content-disposition"], /^attachment; filename="expos-export-\d{4}-\d{2}-\d{2}\.xlsx"$/);
        assert.equal(capturedFilter.status, "Published");
        assert.equal(capturedFilter.organizer, "507f1f77bcf86cd799439031");
        assert.equal(capturedFilter.$or.length, 3);
        assert.ok(capturedFilter.startDate.$lte instanceof Date);
        assert.ok(capturedFilter.endDate.$gte instanceof Date);
        assert.deepEqual(capturedSort, { title: -1, createdAt: -1 });
        assert.deepEqual(capturedPopulate, ["organizer", "fullName email"]);

        const workbook = await loadWorkbook(res);
        const sheet = workbook.getWorksheet("Expos");
        assert.ok(sheet);
        assert.equal(sheet.getCell("A1").value, "EventSphere Expos Export");
        assert.equal(sheet.autoFilter, "A4:N4");
        assert.equal(sheet.views[0].ySplit, 4);
        assert.deepEqual(sheet.getRow(4).values.slice(1), [
            "Expo",
            "City",
            "Venue",
            "Category",
            "Organizer",
            "Organizer Email",
            "Status",
            "Start Date",
            "End Date",
            "Registration Deadline",
            "Registrations",
            "Reservations",
            "Applications",
            "Created At"
        ]);
        assert.equal(sheet.getCell("A4").fill.fgColor.argb, "FF2E2560");
        assert.equal(sheet.getCell("A4").font.color.argb, "FFFFFFFF");

        // Real date and numeric cells, not strings.
        assert.equal(sheet.getCell("A5").value, "Lahore Tech Expo");
        assert.equal(sheet.getCell("E5").value, "Org User");
        assert.equal(sheet.getCell("F5").value, "org@example.com");
        assert.equal(sheet.getCell("H5").value instanceof Date, true);
        assert.equal(sheet.getCell("H5").numFmt, "dd mmm yyyy");
        assert.equal(sheet.getCell("J5").value instanceof Date, true);
        assert.equal(sheet.getCell("K5").value, 12);
        assert.equal(sheet.getCell("L5").value, 4);
        assert.equal(sheet.getCell("M5").value, 3);
        assert.equal(sheet.getCell("E6").value, "—");
        assert.equal(sheet.getCell("A6").value, "'=HYPERLINK(\"http://evil\")");

        // No sensitive fields leak into any cell.
        const allValues = [];
        sheet.eachRow((row) => allValues.push(...row.values));
        const flat = allValues.map((v) => String(v)).join("|");
        assert.equal(flat.includes("secret-hash"), false);
        assert.equal(flat.includes("secret-token"), false);
    });

    await runMocks(async () => {
        const res = makeRes();
        await exportExpos(makeReq({ query: { format: "csv" } }), res, (e) => { throw e; });
        assert.equal(res.statusCode, 200);
        assert.equal(res.headers["content-type"], "text/csv; charset=utf-8");
        assert.equal(res.buffer.subarray(0, 3).toString("hex"), "efbbbf");
        const lines = res.buffer.toString("utf8").slice(1).trimEnd().split("\r\n");
        assert.equal(
            lines[0],
            "Expo,City,Venue,Category,Organizer,Organizer Email,Status,Start Date,End Date,Registration Deadline,Registrations,Reservations,Applications,Created At"
        );
        assert.equal(
            lines[1],
            "Lahore Tech Expo,Lahore,Expo Centre,Technology,Org User,org@example.com,Published,01 Dec 2026,03 Dec 2026,\"30 Nov 2026, 03:00 pm\",12,4,3,\"01 Nov 2026, 03:00 pm\""
        );
        assert.match(lines[2], /^"'=HYPERLINK\(""http:\/\/evil""\)",Karachi/);
    });

    for (const query of [
        { format: "docx" },
        { status: "Archived" },
        { organizer: "not-an-id" },
        { sort: "password" },
        { order: "sideways" },
        { from: "2026-02-02", to: "2026-01-01" }
    ]) {
        const res = makeRes();
        await exportExpos(makeReq({ query }), res, (e) => { throw e; });
        assert.equal(res.statusCode, 400, "expected 400 for " + JSON.stringify(query));
        assert.equal(res.body.success, false);
    }
});

const makeVenueRows = () => ({
    halls: [
        {
            _id: "507f1f77bcf86cd799439041",
            hallName: "Hall A",
            hallCode: "HA",
            status: "Active",
            totalArea: 1200,
            maxBoothCapacity: 45,
            description: "=Main hall",
            createdAt: new Date("2026-11-05T10:00:00.000Z"),
            expo: { title: "Lahore Tech Expo" }
        },
        {
            _id: "507f1f77bcf86cd799439042",
            hallName: "Annex",
            hallCode: "",
            status: "Inactive",
            totalArea: null,
            maxBoothCapacity: 10,
            description: "",
            createdAt: new Date("2026-11-06T10:00:00.000Z"),
            expo: { title: "Lahore Tech Expo" }
        }
    ],
    booths: [
        {
            _id: "507f1f77bcf86cd799439051",
            boothNumber: "A-01",
            boothName: "Corner Booth",
            status: "Available",
            area: 36,
            size: { width: 6, length: 6 },
            price: 250000,
            facilities: ["Power", "WiFi"],
            description: "Near entrance",
            createdAt: new Date("2026-11-07T10:00:00.000Z"),
            expo: { title: "Lahore Tech Expo" },
            hall: { hallName: "Hall A", hallCode: "HA" },
            assignedExhibitor: null
        },
        {
            _id: "507f1f77bcf86cd799439052",
            boothNumber: "A-02",
            boothName: "Standard Booth",
            status: "Reserved",
            area: null,
            size: { width: 3, length: 4 },
            price: 12500.5,
            facilities: [],
            description: "",
            createdAt: new Date("2026-11-08T10:00:00.000Z"),
            expo: { title: "Lahore Tech Expo" },
            hall: { hallName: "Hall A", hallCode: "HA" },
            assignedExhibitor: { fullName: "Exhibitor One" }
        }
    ]
});

const runVenueMocks = ({
    user = { _id: "507f1f77bcf86cd799439031", role: "Admin", fullName: "Admin User" },
    scopeExpos = [{ _id: "507f1f77bcf86cd799439021" }],
    selectedExpo = null,
    venueRows = makeVenueRows(),
    captured = {}
} = {}, fn) => {
    const expoChainForFind = {
        select: () => expoChainForFind,
        lean: async () => scopeExpos
    };
    const expoChainForFindById = {
        select: () => expoChainForFindById,
        lean: async () => selectedExpo
    };
    const hallChain = {
        populate: () => hallChain,
        sort: (sort) => {
            captured.hallSort = sort;
            return hallChain;
        },
        lean: async () => venueRows.halls
    };
    const boothChain = {
        populate: () => boothChain,
        sort: (sort) => {
            captured.boothSort = sort;
            return boothChain;
        },
        lean: async () => venueRows.booths
    };

    return withMock(Expo, "find", (filter) => {
        captured.expoFindFilter = filter;
        return expoChainForFind;
    }, () =>
        withMock(Expo, "findById", (id) => {
            captured.expoFindById = id;
            return expoChainForFindById;
        }, () =>
            withMock(Hall, "find", (filter) => {
                captured.hallFilter = filter;
                return hallChain;
            }, () =>
                withMock(Booth, "find", (filter) => {
                    captured.boothFilter = filter;
                    return boothChain;
                }, () =>
                    withMock(Booth, "aggregate", async () => [
                        { _id: "507f1f77bcf86cd799439041", count: 2 }
                    ], () => fn(makeReq({ query: captured.query || {}, user })))
                )
            )
        )
    );
};

test("exportVenue exports two styled sheets with halls, booths, numeric cells and scoped data", async () => {
    const captured = { query: { format: "xlsx", hallStatus: "Active", boothStatus: "Reserved", hallSortBy: "hallName", hallOrder: "desc" } };
    await runVenueMocks({ captured }, async (req) => {
        const res = makeRes();
        await exportVenue(req, res, (e) => { throw e; });

        assert.equal(res.statusCode, 200);
        assert.equal(
            res.headers["content-type"],
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );
        assert.match(res.headers["content-disposition"], /^attachment; filename="venue-export-\d{4}-\d{2}-\d{2}\.xlsx"$/);
        assert.deepEqual(captured.expoFindFilter, {});
        assert.equal(captured.hallFilter.expo.$in.length, 1);
        assert.equal(captured.hallFilter.status, "Active");
        assert.deepEqual(captured.boothFilter.status, { $in: ["Reserved"] });
        assert.deepEqual(captured.hallSort, { hallName: -1, _id: 1 });
        assert.deepEqual(captured.boothSort, { boothNumber: 1, _id: 1 });

        const workbook = await loadWorkbook(res);
        assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), ["Halls", "Booths"]);

        const hallsSheet = workbook.getWorksheet("Halls");
        assert.equal(hallsSheet.getCell("A1").value, "EventSphere Venue Export — Halls");
        assert.equal(hallsSheet.autoFilter, "A4:I4");
        assert.equal(hallsSheet.views[0].ySplit, 4);
        assert.equal(hallsSheet.getCell("A4").fill.fgColor.argb, "FF2E2560");
        assert.equal(hallsSheet.getCell("A4").font.color.argb, "FFFFFFFF");
        assert.deepEqual(hallsSheet.getRow(4).values.slice(1), [
            "Expo",
            "Hall",
            "Hall Code",
            "Status",
            "Total Area (sq m)",
            "Max Booth Capacity",
            "Booths Created",
            "Description",
            "Created At"
        ]);
        assert.equal(hallsSheet.getCell("A5").value, "Lahore Tech Expo");
        assert.equal(hallsSheet.getCell("B5").value, "Hall A");
        assert.equal(hallsSheet.getCell("E5").value, 1200);
        assert.equal(hallsSheet.getCell("F5").value, 45);
        assert.equal(hallsSheet.getCell("G5").value, 2);
        assert.equal(hallsSheet.getCell("H5").value, "'=Main hall");
        assert.equal(hallsSheet.getCell("I5").value instanceof Date, true);
        assert.equal(hallsSheet.getCell("E6").value, "—");
        assert.equal(hallsSheet.getCell("C6").value, "—");
        assert.equal(hallsSheet.getCell("H6").value, "—");

        const boothsSheet = workbook.getWorksheet("Booths");
        assert.equal(boothsSheet.getCell("A1").value, "EventSphere Venue Export — Booths");
        assert.equal(boothsSheet.autoFilter, "A4:K4");
        assert.equal(boothsSheet.views[0].ySplit, 4);
        assert.deepEqual(boothsSheet.getRow(4).values.slice(1), [
            "Expo",
            "Hall",
            "Booth Number",
            "Booth Name",
            "Status",
            "Area (sq m)",
            "Price (PKR)",
            "Facilities",
            "Assigned Exhibitor",
            "Description",
            "Created At"
        ]);
        assert.equal(boothsSheet.getCell("B5").value, "Hall A (HA)");
        assert.equal(boothsSheet.getCell("F5").value, 36);
        assert.equal(boothsSheet.getCell("G5").value, 250000);
        assert.equal(boothsSheet.getCell("G5").numFmt, '"Rs" #,##0');
        assert.equal(boothsSheet.getCell("H5").value, "Power, WiFi");
        assert.equal(boothsSheet.getCell("I5").value, "Unassigned");
        // Falls back to size.width * size.length when area is missing.
        assert.equal(boothsSheet.getCell("F6").value, 12);
        assert.equal(boothsSheet.getCell("G6").value, 12500.5);
        assert.equal(boothsSheet.getCell("I6").value, "Exhibitor One");
        assert.equal(boothsSheet.getCell("J6").value, "—");
    });
});

test("exportVenue emits BOM CSV with separate HALLS and BOOTHS blocks and safe escaping", async () => {
    const captured = { query: { format: "csv" } };
    await runVenueMocks({ captured }, async (req) => {
        const res = makeRes();
        await exportVenue(req, res, (e) => { throw e; });
        assert.equal(res.statusCode, 200);
        assert.equal(res.headers["content-type"], "text/csv; charset=utf-8");
        assert.equal(res.buffer.subarray(0, 3).toString("hex"), "efbbbf");
        const text = res.buffer.toString("utf8").slice(1);
        const lines = text.trimEnd().split("\r\n");
        assert.equal(lines[0], "HALLS");
        assert.match(lines[1], /^"Exported: .* \(PKT\) · All expos"$/);
        assert.equal(
            lines[2],
            "Expo,Hall,Hall Code,Status,Total Area (sq m),Max Booth Capacity,Booths Created,Description,Created At"
        );
        assert.match(lines[3], /^Lahore Tech Expo,Hall A,HA,Active,1200,45,2,'=Main hall,"05 Nov 2026, 03:00 pm"$/);
        assert.match(lines[4], /^Lahore Tech Expo,Annex,—,Inactive,—,10,0,—,"06 Nov 2026, 03:00 pm"$/);
        const boothHeaderIndex = lines.indexOf(
            "Expo,Hall,Booth Number,Booth Name,Status,Area (sq m),Price (PKR),Facilities,Assigned Exhibitor,Description,Created At"
        );
        assert.ok(boothHeaderIndex > 4);
        assert.equal(lines[boothHeaderIndex - 2], "BOOTHS");
        assert.match(
            lines[boothHeaderIndex + 1],
            /^Lahore Tech Expo,Hall A \(HA\),A-01,Corner Booth,Available,36,250000,"Power, WiFi",Unassigned,Near entrance,"07 Nov 2026, 03:00 pm"$/
        );
        assert.match(
            lines[boothHeaderIndex + 2],
            /^Lahore Tech Expo,Hall A \(HA\),A-02,Standard Booth,Reserved,12,12500\.50,—,Exhibitor One,—,"08 Nov 2026, 03:00 pm"$/
        );
    });
});

test("exportVenue enforces role/expo scoping and validates query parameters", async () => {
    // Organizer export is scoped to their own expos.
    const orgCaptured = { query: { format: "xlsx" } };
    await runVenueMocks(
        { user: { _id: "507f1f77bcf86cd799439099", role: "Organizer" }, scopeExpos: [], captured: orgCaptured },
        async (req) => {
            const res = makeRes();
            await exportVenue(req, res, (e) => { throw e; });
            assert.equal(res.statusCode, 200);
            assert.deepEqual(orgCaptured.expoFindFilter, { organizer: "507f1f77bcf86cd799439099" });
            // With no expos in scope, no hall/booth queries run and the sheets are still valid.
            const workbook = await loadWorkbook(res);
            assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), ["Halls", "Booths"]);
        }
    );

    // Organizer cannot export a foreign expo.
    await runVenueMocks(
        {
            user: { _id: "507f1f77bcf86cd799439099", role: "Organizer" },
            captured: { query: { expoId: "507f1f77bcf86cd799439021" } },
            selectedExpo: {
                _id: "507f1f77bcf86cd799439021",
                title: "Other Expo",
                organizer: "507f1f77bcf86cd799439031"
            }
        },
        async (req) => {
            const res = makeRes();
            await exportVenue(req, res, (e) => { throw e; });
            assert.equal(res.statusCode, 403);
            assert.equal(res.body.success, false);
        }
    );

    // Owner organizer passing expoId is allowed.
    const ownCaptured = {
        query: { format: "csv", expoId: "507f1f77bcf86cd799439021" }
    };
    await runVenueMocks(
        {
            user: { _id: "507f1f77bcf86cd799439031", role: "Organizer" },
            captured: ownCaptured,
            selectedExpo: {
                _id: "507f1f77bcf86cd799439021",
                title: "Own Expo",
                organizer: "507f1f77bcf86cd799439031"
            }
        },
        async (req) => {
            const res = makeRes();
            await exportVenue(req, res, (e) => { throw e; });
            assert.equal(res.statusCode, 200);
            assert.match(res.buffer.toString("utf8"), /\(PKT\) · Own Expo/);
        }
    );

    // Missing expo -> 404.
    await runVenueMocks(
        {
            query: { format: "xlsx" },
            captured: { query: { expoId: "507f1f77bcf86cd799439021" } },
            selectedExpo: null
        },
        async (req) => {
            const res = makeRes();
            await exportVenue(req, res, (e) => { throw e; });
            assert.equal(res.statusCode, 404);
        }
    );

    // Invalid query parameters are rejected before touching the database.
    for (const query of [
        { format: "docx" },
        { expoId: "bad-id" },
        { hallId: "bad-id" },
        { hallStatus: "Maintenance" },
        { boothStatus: "Nonsense" },
        { hallSortBy: "description" },
        { boothSortBy: "password" },
        { hallOrder: "sideways" },
        { boothOrder: "up" },
        { hallSearch: "x".repeat(121) }
    ]) {
        const captured = { query };
        await runVenueMocks({ captured }, async (req) => {
            const res = makeRes();
            await exportVenue(req, res, (e) => { throw e; });
            assert.equal(res.statusCode, 400, "expected 400 for " + JSON.stringify(query));
            assert.equal(res.body.success, false);
        });
    }
});

test("updateExpoStatus returns a clear message when the stored expo has an invalid category", async () => {
    const expo = {
        ...makeExpoForStatus(),
        category: "Business (ya Technology / Finance)"
    };
    await withMock(Expo, "findById", () => ({ populate: async () => expo }), async () => {
        const res = makeRes();
        await updateExpoStatus(
            makeReq({ params: { id: "507f1f77bcf86cd799439021" }, body: { status: "Draft" } }),
            res,
            (e) => { throw e; }
        );
        assert.equal(res.statusCode, 400);
        assert.equal(res.body.success, false);
        assert.equal(
            res.body.message,
            "This expo has an invalid category. Edit the expo and choose a valid one."
        );
        assert.equal(expo.status, "Published");
        assert.equal(expo.saved, undefined);
    });
});
