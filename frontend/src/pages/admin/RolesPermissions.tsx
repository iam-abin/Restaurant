import { useCallback, useEffect, useMemo, useState } from 'react';
import { Tab, Tabs } from '@mui/material';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';

import {
    assignRolePermissionApi,
    getRbacPermissionsApi,
    getRbacRolesApi,
    getRbacUsersApi,
    getUserPermissionsDetailApi,
    removeRolePermissionApi,
    removeUserPermissionApi,
    resetRolePermissionsApi,
    setUserPermissionApi,
} from '../../api/apiMethods';
import { useConfirmationContext } from '../../context/confirmationContext';
import {
    IPermissionItem,
    IRbacUserSummary,
    IRoleWithPermissions,
    IUserPermissionsDetail,
    UserRole,
} from '../../types';
import { hotToastMessage } from '../../utils';
import RolePermissionsPanel from '../../components/admin/RolePermissionsPanel';
import UserPermissionsPanel, { OverrideState } from '../../components/admin/UserPermissionsPanel';
import CompanyUsersPanel from '../../components/admin/CompanyUsersPanel';
import StatSummaryCard from '../../components/cards/StatSummaryCard';
import ApiErrorState from '../../components/common/ApiErrorState';
import { RbacPageSkeleton } from '../../components/shimmer';

const RolesPermissions: React.FC = () => {
    const { showConfirmation } = useConfirmationContext();
    const [activeTab, setActiveTab] = useState<number>(0);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [rolesData, setRolesData] = useState<IRoleWithPermissions[]>([]);
    const [allPermissions, setAllPermissions] = useState<IPermissionItem[]>([]);
    const [selectedRoleName, setSelectedRoleName] = useState<string>(UserRole.ADMIN);
    const [updatingKey, setUpdatingKey] = useState<string | null>(null);

    // User-level permission state
    const [usersList, setUsersList] = useState<IRbacUserSummary[]>([]);
    const [userSearch, setUserSearch] = useState<string>('');
    const [userRoleFilter, setUserRoleFilter] = useState<string>('');
    const [selectedUserId, setSelectedUserId] = useState<string>('');
    const [userDetail, setUserDetail] = useState<IUserPermissionsDetail | null>(null);
    const [isLoadingUserDetail, setIsLoadingUserDetail] = useState<boolean>(false);

    const groupedPermissions = useMemo(() => {
        const groups = new Map<string, IPermissionItem[]>();
        for (const permission of allPermissions) {
            const list = groups.get(permission.resource) ?? [];
            list.push(permission);
            groups.set(permission.resource, list);
        }
        return Array.from(groups.entries());
    }, [allPermissions]);

    const selectedRoleEntry = useMemo(
        () => rolesData.find((entry) => entry.role.name === selectedRoleName) ?? null,
        [rolesData, selectedRoleName],
    );

    const refreshUsersList = useCallback(async (search?: string, role?: string) => {
        try {
            const res = await getRbacUsersApi(search || undefined, role || undefined);
            setUsersList(res.data ?? []);
        } catch {
            setUsersList([]);
        }
    }, []);

    const loadInitialRbac = async (): Promise<void> => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const [rolesRes, permissionsRes, usersRes] = await Promise.all([
                getRbacRolesApi(),
                getRbacPermissionsApi(),
                getRbacUsersApi(),
            ]);
            setRolesData(rolesRes.data ?? []);
            setAllPermissions(permissionsRes.data ?? []);
            const users = usersRes.data ?? [];
            setUsersList(users);
            if (users.length > 0 && !selectedUserId) {
                setSelectedUserId(users[0]._id);
            }
        } catch (error: unknown) {
            setLoadError((error as Error).message || 'Something went wrong');
            setRolesData([]);
            setAllPermissions([]);
            setUsersList([]);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadInitialRbac();
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            refreshUsersList(userSearch, userRoleFilter);
        }, 300);
        return () => clearTimeout(timer);
    }, [userSearch, userRoleFilter, refreshUsersList]);

    useEffect(() => {
        if (!selectedUserId) {
            setUserDetail(null);
            return;
        }
        (async () => {
            setIsLoadingUserDetail(true);
            try {
                const res = await getUserPermissionsDetailApi(selectedUserId);
                setUserDetail(res.data ?? null);
            } catch {
                setUserDetail(null);
            } finally {
                setIsLoadingUserDetail(false);
            }
        })();
    }, [selectedUserId]);

    const handleRolePermissionToggle = async (
        permissionName: string,
        currentlyEnabled: boolean,
    ): Promise<void> => {
        if (!selectedRoleEntry) return;
        const roleName = selectedRoleEntry.role.name;
        setUpdatingKey(`role:${roleName}:${permissionName}`);
        try {
            const res = currentlyEnabled
                ? await removeRolePermissionApi({ roleName, permissionName })
                : await assignRolePermissionApi({ roleName, permissionName });
            const updatedPermissions = res.data ?? [];
            setRolesData((prev) =>
                prev.map((entry) =>
                    entry.role.name === roleName ? { ...entry, permissions: updatedPermissions } : entry,
                ),
            );
            hotToastMessage(res.message, 'success');
            if (userDetail && userDetail.user.role === roleName) {
                const refreshed = await getUserPermissionsDetailApi(userDetail.user._id);
                setUserDetail(refreshed.data ?? null);
            }
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to update role permission', 'error');
        } finally {
            setUpdatingKey(null);
        }
    };

    const handleUserPermissionChange = async (
        permissionName: string,
        nextState: OverrideState | null,
    ): Promise<void> => {
        if (!userDetail || !nextState) return;
        const userId = userDetail.user._id;
        setUpdatingKey(`user:${userId}:${permissionName}`);
        try {
            const res =
                nextState === 'inherit'
                    ? await removeUserPermissionApi(userId, { permissionName })
                    : await setUserPermissionApi(userId, { permissionName, effect: nextState });
            setUserDetail(res.data ?? null);
            hotToastMessage(res.message, 'success');
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to update user permission', 'error');
        } finally {
            setUpdatingKey(null);
        }
    };

    const handleInspectUserPermissions = (userId: string): void => {
        setSelectedUserId(userId);
        setActiveTab(1);
    };

    const handleResetRolePermissions = (roleName: string, defaultCount?: number): void => {
        showConfirmation({
            title: `Reset "${roleName}" to default permissions?`,
            description:
                defaultCount !== undefined
                    ? `This will restore "${roleName}" back to its ${defaultCount} default system permissions and remove any custom role-level additions or removals.`
                    : `This will restore "${roleName}" back to its default system permissions.`,
            okayText: 'Reset to Default',
            closeText: 'Cancel',
            onAgree: async () => {
                setUpdatingKey(`role:reset:${roleName}`);
                try {
                    const res = await resetRolePermissionsApi({ roleName });
                    const updatedPermissions = res.data ?? [];
                    setRolesData((prev) =>
                        prev.map((entry) =>
                            entry.role.name === roleName
                                ? { ...entry, permissions: updatedPermissions }
                                : entry,
                        ),
                    );
                    hotToastMessage(res.message, 'success');
                    if (userDetail && userDetail.user.role === roleName) {
                        const refreshed = await getUserPermissionsDetailApi(userDetail.user._id);
                        setUserDetail(refreshed.data ?? null);
                    }
                } catch (error: unknown) {
                    hotToastMessage(
                        (error as Error).message || 'Failed to reset role permissions to default',
                        'error',
                    );
                } finally {
                    setUpdatingKey(null);
                }
            },
        });
    };

    if (isLoading) {
        return <RbacPageSkeleton />;
    }

    return (
        <div className="space-y-6">
            {/* Overview Header & KPIs */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-center">
                    <h2 className="text-xl font-bold text-slate-900">Access Control &amp; Staff Directory</h2>
                    <p className="text-xs text-slate-500 mt-1">
                        Manage role templates, user-level overrides (evaluated before role defaults), and
                        internal company staff accounts.
                    </p>
                </div>

                <StatSummaryCard
                    title="System Roles"
                    value={rolesData.length}
                    subtitle="Database-backed RBAC"
                    isLoading={isLoading}
                    error={loadError}
                />

                <StatSummaryCard
                    title="Registered Permissions"
                    value={allPermissions.length}
                    subtitle={
                        loadError
                            ? 'Unable to load permissions'
                            : `Across ${groupedPermissions.length} resource modules`
                    }
                    isLoading={isLoading}
                    error={loadError}
                />
            </div>

            {/* Navigation Tabs */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-2">
                <Tabs
                    value={activeTab}
                    onChange={(_e, newValue: number) => setActiveTab(newValue)}
                    variant="scrollable"
                    scrollButtons="auto"
                    sx={{
                        '& .MuiTab-root': {
                            textTransform: 'none',
                            fontWeight: 600,
                            minHeight: 52,
                        },
                    }}
                >
                    <Tab
                        icon={<SecurityOutlinedIcon fontSize="small" />}
                        iconPosition="start"
                        label="Role Permissions"
                    />
                    <Tab
                        icon={<TuneOutlinedIcon fontSize="small" />}
                        iconPosition="start"
                        label="User Overrides (userId)"
                    />
                    <Tab
                        icon={<BadgeOutlinedIcon fontSize="small" />}
                        iconPosition="start"
                        label="Company Staff"
                    />
                </Tabs>
            </div>

            {activeTab === 0 &&
                (loadError ? (
                    <div className="bg-white rounded-2xl border border-rose-200/90 shadow-sm">
                        <ApiErrorState message={loadError} onRetry={loadInitialRbac} />
                    </div>
                ) : (
                    <RolePermissionsPanel
                        rolesData={rolesData}
                        groupedPermissions={groupedPermissions}
                        selectedRoleName={selectedRoleName}
                        onSelectRole={setSelectedRoleName}
                        updatingKey={updatingKey}
                        onTogglePermission={handleRolePermissionToggle}
                        onResetRoleToDefault={handleResetRolePermissions}
                    />
                ))}

            {activeTab === 1 &&
                (loadError ? (
                    <div className="bg-white rounded-2xl border border-rose-200/90 shadow-sm">
                        <ApiErrorState message={loadError} onRetry={loadInitialRbac} />
                    </div>
                ) : (
                    <UserPermissionsPanel
                        usersList={usersList}
                        userSearch={userSearch}
                        onUserSearchChange={setUserSearch}
                        userRoleFilter={userRoleFilter}
                        onUserRoleFilterChange={setUserRoleFilter}
                        selectedUserId={selectedUserId}
                        onSelectUser={setSelectedUserId}
                        userDetail={userDetail}
                        isLoadingUserDetail={isLoadingUserDetail}
                        groupedPermissions={groupedPermissions}
                        updatingKey={updatingKey}
                        onChangeUserPermission={handleUserPermissionChange}
                    />
                ))}

            {activeTab === 2 && (
                <CompanyUsersPanel
                    onCompanyUserCreated={() => refreshUsersList(userSearch, userRoleFilter)}
                    onInspectUserPermissions={handleInspectUserPermissions}
                />
            )}
        </div>
    );
};

export default RolesPermissions;
