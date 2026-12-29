import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
    RotateCcw,
    Search,
    ShieldAlert,
    UserCheck,
    UserCog
} from "lucide-react";

import { http } from "../../../../api/client";
import { useAsync } from "../../../../hooks/useAsync";
import useDebouncedValue from "../../../../hooks/useDebouncedValue";
import { useAuth } from "../../../../context/AuthContext";
import { useToast } from "../../../../context/ToastContext";
import Loading from "../../../../components/Loading";
import Button from "../../../../components/Button";
import {
    Avatar,
    EmptyState,
    ErrorState,
    Modal,
    Pagination,
    StatusBadge
} from "../../../../components/Ui";
import { exportViaEndpoint } from "../../../../utils/exportDownload";
import { formatDate, formatDateTime } from "../../../../utils/format";
import { PanelIntro, ResponsiveTable } from "../shared";
import {
    ConfirmDialog,
    ExportMenu,
    FilterAction,
    FilterBar,
    FilterField,
    RowActionsMenu,
    SortHeader,
    WarningNote
} from "./AdminUi";

const ROLES = ["", "Admin", "Organizer", "Exhibitor", "Attendee"];
const ROLE_OPTIONS = ROLES.filter(Boolean);
const SORTS = [
    { value: "newest", label: "Newest first" },
    { value: "oldest", label: "Oldest first" },
    { value: "name", label: "Name (A–Z)" },
    { value: "email", label: "Email (A–Z)" },
    { value: "role", label: "Role" },
    { value: "status", label: "Status" },
    { value: "verified", label: "Verification" },
    { value: "lastLogin", label: "Last login" }
];
const SORT_VALUES = SORTS.map((sort) => sort.value);
const LIMITS = [10, 20, 50];
const SEARCH_DEBOUNCE_MS = 400;

const readQuery = (params) => ({
    search: params.get("search") || "",
    role: ROLES.includes(params.get("role") || "") ? params.get("role") || "" : "",
    status: ["", "active", "inactive"].includes(params.get("status") || "")
        ? params.get("status") || ""
        : "",
    verified: ["", "true", "false"].includes(params.get("verified") || "")
        ? params.get("verified") || ""
        : "",
    from: params.get("from") || "",
    to: params.get("to") || "",
    sort: SORT_VALUES.includes(params.get("sort")) ? params.get("sort") : "newest",
    limit: LIMITS.includes(Number(params.get("limit"))) ? Number(params.get("limit")) : 20,
    page: Math.max(parseInt(params.get("page") || "1", 10) || 1, 1)
});

const toParams = (query) => {
    const p = new URLSearchParams();
    p.set("tab", "users");
    if (query.search) p.set("search", query.search);
    if (query.role) p.set("role", query.role);
    if (query.status) p.set("status", query.status);
    if (query.verified) p.set("verified", query.verified);
    if (query.from) p.set("from", query.from);
    if (query.to) p.set("to", query.to);
    if (query.sort && query.sort !== "newest") p.set("sort", query.sort);
    if (query.limit !== 20) p.set("limit", String(query.limit));
    if (query.page > 1) p.set("page", String(query.page));
    return p;
};

const buildApiParams = (query, { pagination = true } = {}) => {
    const p = new URLSearchParams();
    if (pagination) {
        p.set("page", String(query.page));
        p.set("limit", String(query.limit));
    }
    p.set("sort", query.sort || "newest");
    if (query.search) p.set("search", query.search);
    if (query.role) p.set("role", query.role);
    if (query.status === "active") p.set("isActive", "true");
    if (query.status === "inactive") p.set("isActive", "false");
    if (query.verified) p.set("verified", query.verified);
    if (query.from) p.set("from", query.from);
    if (query.to) p.set("to", query.to);
    return p;
};

export const AdminUsersPanel = () => {
    const { user: me } = useAuth();
    const toast = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const query = useMemo(() => readQuery(searchParams), [searchParams]);
    const [searchDraft, setSearchDraft] = useState(query.search);
    const debouncedSearch = useDebouncedValue(searchDraft, SEARCH_DEBOUNCE_MS);

    useEffect(() => {
        setSearchDraft(query.search);
    }, [query.search]);

    const patchQuery = (patch, resetPage = true) => {
        const next = { ...query, ...patch };
        if (resetPage) next.page = 1;
        setSearchParams(toParams(next));
    };

    useEffect(() => {
        if (debouncedSearch !== query.search) {
            patchQuery({ search: debouncedSearch.trim() }, true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedSearch]);

    const apiParams = useMemo(() => buildApiParams(query, { pagination: true }).toString(), [query]);
    const { data, loading, error, run } = useAsync(
        () => http.get(`/admin/users?${apiParams}`),
        [apiParams]
    );
    const users = data?.users || [];
    const pagination = data?.pagination || {
        currentPage: 1,
        limit: query.limit,
        totalPages: 1
    };
    const total = data?.total || 0;

    const [selectedIds, setSelectedIds] = useState([]);
    useEffect(() => {
        setSelectedIds([]);
    }, [apiParams]);

    const [detailsId, setDetailsId] = useState(null);
    const details = useAsync(
        () => (detailsId ? http.get(`/admin/users/${detailsId}`) : Promise.resolve(null)),
        [detailsId]
    );

    const [confirm, setConfirm] = useState(null);
    const [reason, setReason] = useState("");
    const [nextRole, setNextRole] = useState("");
    const [busy, setBusy] = useState(false);
    const [exporting, setExporting] = useState(false);

    const closeConfirm = () => {
        if (busy) return;
        setConfirm(null);
        setReason("");
    };

    const openStatusConfirm = (user) => {
        if (String(user._id) === String(me?._id)) {
            toast.error("You cannot change your own account status.");
            return;
        }
        setReason("");
        setConfirm({
            type: "status",
            users: [user],
            action: user.isActive ? "deactivate" : "activate"
        });
    };

    const openRoleConfirm = (user) => {
        if (String(user._id) === String(me?._id)) {
            toast.error("You cannot change your own role.");
            return;
        }
        setNextRole(user.role);
        setReason("");
        setConfirm({ type: "role", users: [user], action: "role" });
    };

    const openBulkConfirm = (action) => {
        const selectedUsers = users.filter(
            (user) =>
                selectedIds.includes(String(user._id)) &&
                String(user._id) !== String(me?._id)
        );
        if (selectedUsers.length === 0) return;
        setReason("");
        setConfirm({ type: "bulk", users: selectedUsers, action });
    };

    const submitConfirm = async () => {
        if (!confirm) return;
        setBusy(true);
        try {
            if (confirm.type === "status") {
                const target = confirm.users[0];
                await http.patch(`/admin/users/${target._id}`, {
                    isActive: confirm.action === "activate",
                    reason: reason.trim() || undefined
                });
                toast.success(
                    `${target.fullName} ${confirm.action === "activate" ? "activated" : "deactivated"}.`
                );
            } else if (confirm.type === "role") {
                const target = confirm.users[0];
                if (!nextRole || nextRole === target.role) {
                    toast.error("Select a different role.");
                    return;
                }
                await http.patch(`/admin/users/${target._id}`, {
                    role: nextRole,
                    reason: reason.trim() || undefined
                });
                toast.success(`${target.fullName} is now ${nextRole}.`);
            } else if (confirm.type === "bulk") {
                const res = await http.patch("/admin/users/bulk/status", {
                    userIds: confirm.users.map((user) => user._id),
                    action: confirm.action,
                    reason: reason.trim() || undefined
                });
                const updated = res.updated?.length || 0;
                const skipped = res.skipped?.length || 0;
                const failed = res.errors?.length || 0;
                toast.success(
                    `${updated} updated, ${skipped} skipped${failed ? `, ${failed} failed` : ""}.`
                );
                setSelectedIds([]);
            }
            setConfirm(null);
            setReason("");
            run().catch(() => {});
        } catch (err) {
            toast.error(err.message || "Could not update the selected user(s).");
        } finally {
            setBusy(false);
        }
    };

    const handleExport = async (format) => {
        if (exporting) return;
        setExporting(true);
        try {
            const params = buildApiParams(query, { pagination: false });
            await exportViaEndpoint({
                url: "/admin/users/export",
                params: Object.fromEntries(params.entries()),
                format,
                fallbackName: "users-export"
            });
            toast.success(
                format === "csv" ? "Users exported as CSV." : "Users exported as Excel (.xlsx)."
            );
        } catch (err) {
            toast.error(err.message || "Could not export users.");
        } finally {
            setExporting(false);
        }
    };

    const selfId = String(me?._id || "");
    const selectableUsers = users.filter((user) => String(user._id) !== selfId);
    const allOnPageSelected =
        selectableUsers.length > 0 &&
        selectableUsers.every((user) => selectedIds.includes(String(user._id)));

    const toggleAll = () => {
        if (selectableUsers.length === 0) return;
        if (allOnPageSelected) {
            setSelectedIds((ids) =>
                ids.filter(
                    (id) => !selectableUsers.some((user) => String(user._id) === id)
                )
            );
        } else {
            setSelectedIds((ids) => [
                ...new Set([...ids, ...selectableUsers.map((user) => String(user._id))])
            ]);
        }
    };
    const toggleOne = (id) => {
        if (id === selfId) return;
        setSelectedIds((ids) =>
            ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]
        );
    };

    const clearFilters = () => {
        setSearchDraft("");
        setSearchParams(
            toParams({
                ...query,
                search: "",
                role: "",
                status: "",
                verified: "",
                from: "",
                to: "",
                sort: "newest",
                page: 1
            })
        );
    };

    const hasFilters = Boolean(
        query.search ||
            query.role ||
            query.status ||
            query.verified ||
            query.from ||
            query.to ||
            query.sort !== "newest"
    );

    const start = total === 0 ? 0 : (pagination.currentPage - 1) * pagination.limit + 1;
    const end = Math.min(pagination.currentPage * pagination.limit, total);

    const headers = [
        <input
            key="select-all"
            type="checkbox"
            aria-label="Select all selectable users on this page"
            checked={allOnPageSelected}
            disabled={selectableUsers.length === 0}
            onChange={toggleAll}
        />,
        <SortHeader
            key="user"
            label="User"
            active={query.sort === "name"}
            direction="asc"
            onSort={() => patchQuery({ sort: "name" })}
        />,
        <SortHeader
            key="role"
            label="Role"
            active={query.sort === "role"}
            direction="asc"
            onSort={() => patchQuery({ sort: "role" })}
        />,
        <SortHeader
            key="status"
            label="Status"
            active={query.sort === "status"}
            direction="desc"
            onSort={() => patchQuery({ sort: "status" })}
        />,
        <SortHeader
            key="verified"
            label="Verified"
            active={query.sort === "verified"}
            direction="desc"
            onSort={() => patchQuery({ sort: "verified" })}
        />,
        <SortHeader
            key="lastLogin"
            label="Last login"
            active={query.sort === "lastLogin"}
            direction="desc"
            onSort={() => patchQuery({ sort: "lastLogin" })}
        />,
        <SortHeader
            key="joined"
            label="Joined"
            active={query.sort === "newest" || query.sort === "oldest"}
            direction={query.sort === "oldest" ? "asc" : "desc"}
            onSort={() =>
                patchQuery({ sort: query.sort === "newest" ? "oldest" : "newest" })
            }
        />,
        "Actions"
    ];

    const confirmUser = confirm?.users?.[0];
    const confirmTitle =
        confirm?.type === "role"
            ? "Change user role"
            : confirm?.type === "bulk"
              ? `${confirm.action === "activate" ? "Activate" : "Deactivate"} selected users`
              : confirm?.action === "activate"
                ? "Activate account"
                : "Deactivate account";
    const confirmVariant =
        confirm?.type === "role"
            ? "primary"
            : confirm?.action === "deactivate"
              ? "danger"
              : "primary";
    const confirmLabel =
        confirm?.type === "role"
            ? "Change role"
            : confirm?.action === "activate"
              ? "Activate"
              : "Deactivate";

    return (
        <>
            <PanelIntro
                title="Users"
                description="Manage every account, role and activation state on the platform."
                action={
                    <ExportMenu
                        onExport={handleExport}
                        exporting={exporting}
                        label="Export"
                    />
                }
            />
            <div className="card overflow-hidden">
                <FilterBar>
                    <FilterField label="Search" className="xl:col-span-2">
                        <div className="relative">
                            <Search
                                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                                aria-hidden="true"
                            />
                            <input
                                className="input pl-9"
                                placeholder="Search by name or email..."
                                aria-label="Search users"
                                value={searchDraft}
                                onChange={(event) => setSearchDraft(event.target.value)}
                            />
                        </div>
                    </FilterField>
                    <FilterField label="Role">
                        <select
                            className="input"
                            aria-label="Filter by role"
                            value={query.role}
                            onChange={(event) => patchQuery({ role: event.target.value })}
                        >
                            <option value="">All roles</option>
                            {ROLE_OPTIONS.map((role) => (
                                <option key={role} value={role}>
                                    {role}
                                </option>
                            ))}
                        </select>
                    </FilterField>
                    <FilterField label="Status">
                        <select
                            className="input"
                            aria-label="Filter by status"
                            value={query.status}
                            onChange={(event) => patchQuery({ status: event.target.value })}
                        >
                            <option value="">All statuses</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>
                    </FilterField>
                    <FilterField label="Email verification">
                        <select
                            className="input"
                            aria-label="Filter by email verification"
                            value={query.verified}
                            onChange={(event) => patchQuery({ verified: event.target.value })}
                        >
                            <option value="">All verification</option>
                            <option value="true">Verified</option>
                            <option value="false">Not verified</option>
                        </select>
                    </FilterField>
                    <FilterField label="Sort by">
                        <select
                            className="input"
                            aria-label="Sort users"
                            value={query.sort}
                            onChange={(event) => patchQuery({ sort: event.target.value })}
                        >
                            {SORTS.map((sort) => (
                                <option key={sort.value} value={sort.value}>
                                    {sort.label}
                                </option>
                            ))}
                        </select>
                    </FilterField>
                    <FilterField label="Joined from">
                        <input
                            className="input"
                            type="date"
                            value={query.from ? String(query.from).slice(0, 10) : ""}
                            onChange={(event) => patchQuery({ from: event.target.value })}
                            aria-label="Joined from"
                        />
                    </FilterField>
                    <FilterField label="Joined to">
                        <input
                            className="input"
                            type="date"
                            value={query.to ? String(query.to).slice(0, 10) : ""}
                            onChange={(event) => patchQuery({ to: event.target.value })}
                            aria-label="Joined to"
                        />
                    </FilterField>
                    <FilterField label="Rows per page">
                        <select
                            className="input"
                            value={query.limit}
                            onChange={(event) =>
                                patchQuery({ limit: Number(event.target.value) })
                            }
                            aria-label="Rows per page"
                        >
                            {LIMITS.map((n) => (
                                <option key={n} value={n}>
                                    {n} / page
                                </option>
                            ))}
                        </select>
                    </FilterField>
                    <FilterAction>
                        <Button
                            variant="secondary"
                            type="button"
                            icon={RotateCcw}
                            onClick={clearFilters}
                            disabled={!hasFilters}
                            fullWidth
                        >
                            Clear filters
                        </Button>
                    </FilterAction>
                </FilterBar>

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-xs text-muted">
                    <span>
                        Showing <span className="font-semibold text-heading">{start}–{end}</span> of{" "}
                        <span className="font-semibold text-heading">{total}</span> user(s)
                    </span>
                    <span>Actions open from the ⋯ menu on each row.</span>
                </div>

                {selectedIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
                        <p className="text-sm font-medium text-slate-700">
                            {selectedIds.length} selected
                        </p>
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openBulkConfirm("activate")}
                        >
                            Bulk activate
                        </Button>
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openBulkConfirm("deactivate")}
                        >
                            Bulk deactivate
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="!text-muted hover:!bg-ice hover:!text-royal"
                            onClick={() => setSelectedIds([])}
                        >
                            Clear selection
                        </Button>
                    </div>
                )}

                {loading ? (
                    <Loading label="Loading users..." />
                ) : error ? (
                    <div className="p-4">
                        <ErrorState message={error.message} onRetry={run} />
                    </div>
                ) : users.length === 0 ? (
                    <EmptyState
                        title={
                            hasFilters ? "No users match your filters" : "No users on the platform yet"
                        }
                        description={
                            hasFilters
                                ? "Try a different search or clear the current filters."
                                : "New accounts will appear here."
                        }
                        action={
                            hasFilters ? (
                                <Button variant="secondary" onClick={clearFilters}>
                                    Clear filters
                                </Button>
                            ) : null
                        }
                    />
                ) : (
                    <ResponsiveTable headers={headers} minWidth={1080} caption="Users">
                        {users.map((user) => {
                            const id = String(user._id);
                            const isSelf = id === selfId;
                            const checked = selectedIds.includes(id);
                            return (
                                <tr key={user._id} className="hover:bg-app/60">
                                    <td className="px-4 py-2.5">
                                        <input
                                            type="checkbox"
                                            aria-label={
                                                isSelf
                                                    ? "Your own account cannot be selected"
                                                    : `Select ${user.fullName}`
                                            }
                                            title={
                                                isSelf
                                                    ? "You cannot select your own account"
                                                    : undefined
                                            }
                                            disabled={isSelf}
                                            checked={checked}
                                            onChange={() => toggleOne(id)}
                                            onClick={(event) => event.stopPropagation()}
                                        />
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <div className="flex items-center gap-2.5">
                                            <Avatar name={user.fullName} size="sm" />
                                            <div className="min-w-0">
                                                <p className="truncate text-[13px] font-semibold text-slate-800">
                                                    {user.fullName}
                                                    {isSelf && (
                                                        <span className="ml-1 text-[11px] font-normal text-muted">
                                                            (you)
                                                        </span>
                                                    )}
                                                </p>
                                                <p className="truncate text-xs text-slate-500">
                                                    {user.email || "—"}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <StatusBadge value={user.role} />
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <span
                                            className={`badge ${
                                                user.isActive
                                                    ? "bg-success-soft text-heading"
                                                    : "bg-danger-soft text-heading"
                                            }`}
                                        >
                                            {user.isActive ? "Active" : "Inactive"}
                                        </span>
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <span
                                            className={`badge ${
                                                user.isEmailVerified
                                                    ? "bg-success-soft text-heading"
                                                    : "bg-warning-soft text-heading"
                                            }`}
                                        >
                                            {user.isEmailVerified ? "Verified" : "Unverified"}
                                        </span>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-500">
                                        {user.lastLoginAt
                                            ? formatDateTime(user.lastLoginAt)
                                            : "Never"}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-500">
                                        {formatDate(user.createdAt)}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5">
                                        <div className="flex flex-nowrap items-center gap-1.5">
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                type="button"
                                                onClick={() => setDetailsId(id)}
                                            >
                                                View
                                            </Button>
                                            <RowActionsMenu
                                                label={`More actions for ${user.fullName}`}
                                                actions={[
                                                    {
                                                        key: "role",
                                                        label: "Change role",
                                                        icon: UserCog,
                                                        disabled: isSelf,
                                                        title: isSelf
                                                            ? "You cannot change your own role"
                                                            : undefined,
                                                        onSelect: () => openRoleConfirm(user)
                                                    },
                                                    {
                                                        key: "status",
                                                        label: user.isActive
                                                            ? "Deactivate"
                                                            : "Activate",
                                                        icon: user.isActive
                                                            ? ShieldAlert
                                                            : UserCheck,
                                                        danger: user.isActive,
                                                        disabled: isSelf,
                                                        title: isSelf
                                                            ? "You cannot change your own account"
                                                            : undefined,
                                                        onSelect: () => openStatusConfirm(user)
                                                    }
                                                ]}
                                            />
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </ResponsiveTable>
                )}
                <Pagination
                    pagination={pagination}
                    onPage={(page) => patchQuery({ page }, false)}
                />
            </div>

            <Modal
                open={Boolean(detailsId)}
                onClose={() => setDetailsId(null)}
                title="User details"
            >
                {details.loading && <Loading label="Loading details..." />}
                {!details.loading && details.error && (
                    <ErrorState
                        message={details.error.message}
                        onRetry={() => details.run().catch(() => {})}
                    />
                )}
                {!details.loading && !details.error && details.data?.user && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <Avatar name={details.data.user.fullName} size="lg" />
                            <div className="min-w-0">
                                <p className="truncate font-bold text-heading">
                                    {details.data.user.fullName}
                                </p>
                                <p className="truncate text-sm text-slate-500">
                                    {details.data.user.email}
                                </p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    <StatusBadge value={details.data.user.role} />
                                    <span
                                        className={`badge ${
                                            details.data.user.isActive
                                                ? "bg-success-soft text-heading"
                                                : "bg-danger-soft text-heading"
                                        }`}
                                    >
                                        {details.data.user.isActive ? "Active" : "Inactive"}
                                    </span>
                                    <span
                                        className={`badge ${
                                            details.data.user.isEmailVerified
                                                ? "bg-success-soft text-heading"
                                                : "bg-warning-soft text-heading"
                                        }`}
                                    >
                                        {details.data.user.isEmailVerified
                                            ? "Email verified"
                                            : "Email not verified"}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Joined</p>
                                <p className="text-sm font-semibold text-heading">
                                    {formatDateTime(details.data.user.createdAt)}
                                </p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Last login</p>
                                <p className="text-sm font-semibold text-heading">
                                    {details.data.user.lastLoginAt
                                        ? formatDateTime(details.data.user.lastLoginAt)
                                        : "Never"}
                                </p>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {Object.entries(details.data.activity || {}).map(([key, value]) => (
                                <div key={key} className="rounded-xl bg-app p-3 text-center">
                                    <p className="text-lg font-bold text-heading">{value}</p>
                                    <p className="text-[11px] capitalize text-slate-500">{key}</p>
                                </div>
                            ))}
                        </div>
                        {String(details.data.user._id) !== selfId && (
                            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    icon={UserCog}
                                    onClick={() => {
                                        const target = details.data.user;
                                        setDetailsId(null);
                                        openRoleConfirm(target);
                                    }}
                                >
                                    Change role
                                </Button>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    icon={ShieldAlert}
                                    onClick={() => {
                                        const target = details.data.user;
                                        setDetailsId(null);
                                        openStatusConfirm(target);
                                    }}
                                >
                                    {details.data.user.isActive
                                        ? "Deactivate account"
                                        : "Activate account"}
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </Modal>

            <ConfirmDialog
                open={Boolean(confirm)}
                onClose={closeConfirm}
                title={confirmTitle}
                confirmLabel={confirmLabel}
                confirmVariant={confirmVariant}
                onConfirm={submitConfirm}
                busy={busy}
                disabled={
                    confirm?.type === "role" &&
                    (!nextRole || nextRole === confirmUser?.role)
                }
                icon={confirm?.type === "role" ? UserCog : ShieldAlert}
            >
                {confirm && (
                    <div className="space-y-4">
                        <p className="text-sm text-muted">
                            {confirm.type === "role" ? (
                                <>
                                    Change the role for{" "}
                                    <span className="font-medium text-heading">
                                        {confirmUser?.fullName}
                                    </span>{" "}
                                    from{" "}
                                    <span className="font-medium text-heading">
                                        {confirmUser?.role}
                                    </span>
                                    ?
                                </>
                            ) : confirm.type === "bulk" ? (
                                <>
                                    {confirm.action === "activate" ? "Activate" : "Deactivate"}{" "}
                                    <span className="font-medium text-heading">
                                        {confirm.users.length} user(s)
                                    </span>
                                    ?{" "}
                                    {confirm.action === "deactivate"
                                        ? "Deactivated users will no longer be able to sign in."
                                        : "Activated users will be able to sign in again."}
                                </>
                            ) : (
                                <>
                                    {confirm.action === "activate" ? "Activate" : "Deactivate"}{" "}
                                    <span className="font-medium text-heading">
                                        {confirmUser?.fullName}
                                    </span>
                                    ?{" "}
                                    {confirm.action === "deactivate"
                                        ? "They will no longer be able to sign in."
                                        : "They will be able to sign in again."}
                                </>
                            )}
                        </p>

                        {confirm.type === "role" && (
                            <label className="block">
                                <span className="mb-1 block text-sm font-medium text-slate-700">
                                    New role
                                </span>
                                <select
                                    className="input"
                                    value={nextRole}
                                    onChange={(event) => setNextRole(event.target.value)}
                                >
                                    {ROLE_OPTIONS.map((role) => (
                                        <option key={role} value={role}>
                                            {role}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}

                        <label className="block">
                            <span className="mb-1 block text-sm font-medium text-slate-700">
                                Reason{" "}
                                <span className="font-normal text-muted">
                                    (optional, saved to activity log)
                                </span>
                            </span>
                            <textarea
                                className="input min-h-20"
                                maxLength={300}
                                value={reason}
                                onChange={(event) => setReason(event.target.value)}
                                placeholder="Reason for this admin action"
                            />
                        </label>

                        {(confirm.action === "deactivate" ||
                            (confirm.type === "role" &&
                                confirmUser?.role === "Admin" &&
                                nextRole !== "Admin")) && (
                            <WarningNote>
                                Safety rules apply: you cannot change your own account, and the
                                last active admin cannot be deactivated or demoted.
                            </WarningNote>
                        )}

                        <p className="text-xs text-muted">
                            The affected user will be notified when their account is deactivated.
                            This action is recorded in the activity log.
                        </p>
                    </div>
                )}
            </ConfirmDialog>
        </>
    );
};

export default AdminUsersPanel;
