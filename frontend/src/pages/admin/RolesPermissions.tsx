import { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    Box,
    Chip,
    CircularProgress,
    Divider,
    FormControl,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Switch,
    Tab,
    Tabs,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material';
import SecurityIcon from '@mui/icons-material/Security';
import PersonIcon from '@mui/icons-material/Person';

import {
    assignRolePermissionApi,
    getRbacPermissionsApi,
    getRbacRolesApi,
    getRbacUsersApi,
    getUserPermissionsDetailApi,
    removeRolePermissionApi,
    removeUserPermissionApi,
    setUserPermissionApi,
} from '../../api/apiMethods';
import {
    IPermissionItem,
    IRbacUserSummary,
    IRoleWithPermissions,
    IUserPermissionsDetail,
    PermissionEffect,
    UserRole,
} from '../../types';
import { hotToastMessage } from '../../utils';

type OverrideState = 'inherit' | PermissionEffect;

const RolesPermissions: React.FC = () => {
    const [activeTab, setActiveTab] = useState<number>(0);
    const [isLoading, setIsLoading] = useState<boolean>(true);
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

    const loadInitialRbac = async (): Promise<void> => {
        setIsLoading(true);
        try {
            const [rolesRes, permissionsRes, usersRes] = await Promise.all([
                getRbacRolesApi(),
                getRbacPermissionsApi(),
                getRbacUsersApi(),
            ]);
            const roles = rolesRes.data ?? [];
            setRolesData(roles);
            setAllPermissions(permissionsRes.data ?? []);
            const users = usersRes.data ?? [];
            setUsersList(users);
            if (users.length > 0 && !selectedUserId) {
                setSelectedUserId(users[0]._id);
            }
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to load RBAC data', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadInitialRbac();
    }, []);

    useEffect(() => {
        const timer = setTimeout(async () => {
            try {
                const res = await getRbacUsersApi(userSearch || undefined, userRoleFilter || undefined);
                setUsersList(res.data ?? []);
            } catch (error: unknown) {
                hotToastMessage((error as Error).message || 'Failed to fetch users', 'error');
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [userSearch, userRoleFilter]);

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
            } catch (error: unknown) {
                hotToastMessage((error as Error).message || 'Failed to load user permissions', 'error');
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

    const getUserOverrideState = (permissionName: string): OverrideState => {
        const override = userDetail?.userPermissions.find((item) => item.permissionName === permissionName);
        return override ? override.effect : 'inherit';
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

    if (isLoading) {
        return (
            <div className="flex justify-center items-center min-h-[60vh]">
                <CircularProgress />
            </div>
        );
    }

    const isSuperAdminRoleSelected = selectedRoleName === UserRole.SUPER_ADMIN;

    return (
        <div className="max-w-7xl mx-auto px-4 py-8">
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900">Roles & Permissions Management</h1>
                <p className="text-sm text-gray-600 mt-1">
                    User-level overrides take precedence over role-level permissions in the database.
                </p>
            </div>

            <Paper elevation={2} className="mb-6">
                <Tabs
                    value={activeTab}
                    onChange={(_e, newValue: number) => setActiveTab(newValue)}
                    variant="fullWidth"
                >
                    <Tab icon={<SecurityIcon />} iconPosition="start" label="Role-Level Permissions" />
                    <Tab icon={<PersonIcon />} iconPosition="start" label="User-Level Overrides (userId)" />
                </Tabs>
            </Paper>

            {activeTab === 0 && (
                <div className="space-y-6">
                    <div className="flex flex-wrap gap-2">
                        {rolesData.map(({ role, permissions }) => (
                            <Chip
                                key={role._id}
                                label={`${role.name} (${permissions.length})`}
                                color={selectedRoleName === role.name ? 'primary' : 'default'}
                                variant={selectedRoleName === role.name ? 'filled' : 'outlined'}
                                onClick={() => setSelectedRoleName(role.name)}
                            />
                        ))}
                    </div>

                    {selectedRoleEntry && (
                        <Paper elevation={1} className="p-4">
                            <Typography variant="h6" className="font-semibold">
                                Role: {selectedRoleEntry.role.name}
                            </Typography>
                            <Typography variant="body2" color="text.secondary" className="mt-1">
                                {selectedRoleEntry.role.description || 'System role'}
                            </Typography>
                            {isSuperAdminRoleSelected && (
                                <Alert severity="info" className="mt-3">
                                    superAdmin retains full system permissions and cannot have permissions
                                    removed.
                                </Alert>
                            )}
                        </Paper>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {groupedPermissions.map(([resource, perms]) => (
                            <Paper key={resource} elevation={2} className="p-4">
                                <Typography variant="subtitle1" className="font-bold uppercase text-gray-800">
                                    {resource.replace(/_/g, ' ')}
                                </Typography>
                                <Divider className="my-2" />
                                <div className="space-y-2">
                                    {perms.map((perm) => {
                                        const enabled =
                                            selectedRoleEntry?.permissions.includes(perm.name) ?? false;
                                        const busy = updatingKey === `role:${selectedRoleName}:${perm.name}`;
                                        return (
                                            <div
                                                key={perm._id}
                                                className="flex items-center justify-between py-1"
                                            >
                                                <div>
                                                    <div className="font-mono text-sm font-medium text-gray-900">
                                                        {perm.name}
                                                    </div>
                                                    {perm.description && (
                                                        <div className="text-xs text-gray-500">
                                                            {perm.description}
                                                        </div>
                                                    )}
                                                </div>
                                                <Switch
                                                    checked={enabled}
                                                    disabled={busy || (isSuperAdminRoleSelected && enabled)}
                                                    onChange={() =>
                                                        handleRolePermissionToggle(perm.name, enabled)
                                                    }
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </Paper>
                        ))}
                    </div>
                </div>
            )}

            {activeTab === 1 && (
                <div className="space-y-6">
                    <Paper elevation={2} className="p-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <TextField
                                label="Search user (name or email)"
                                size="small"
                                value={userSearch}
                                onChange={(e) => setUserSearch(e.target.value)}
                            />
                            <FormControl size="small">
                                <InputLabel id="rbac-role-filter-label">Filter by Role</InputLabel>
                                <Select
                                    labelId="rbac-role-filter-label"
                                    value={userRoleFilter}
                                    label="Filter by Role"
                                    onChange={(e) => setUserRoleFilter(e.target.value)}
                                >
                                    <MenuItem value="">All Roles</MenuItem>
                                    {Object.values(UserRole)
                                        .filter((role) => role !== UserRole.RESTAURANT)
                                        .map((role) => (
                                            <MenuItem key={role} value={role}>
                                                {role}
                                            </MenuItem>
                                        ))}
                                </Select>
                            </FormControl>
                            <FormControl size="small">
                                <InputLabel id="rbac-select-user-label">Select User</InputLabel>
                                <Select
                                    labelId="rbac-select-user-label"
                                    value={selectedUserId}
                                    label="Select User"
                                    onChange={(e) => setSelectedUserId(e.target.value)}
                                >
                                    {usersList.map((u) => (
                                        <MenuItem key={u._id} value={u._id}>
                                            {u.name} ({u.role}) — {u.email}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </div>
                    </Paper>

                    {isLoadingUserDetail ? (
                        <div className="flex justify-center py-10">
                            <CircularProgress />
                        </div>
                    ) : userDetail ? (
                        <>
                            <Paper elevation={1} className="p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <Typography variant="h6" className="font-semibold">
                                            {userDetail.user.name} ({userDetail.user.email})
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            User ID: <span className="font-mono">{userDetail.user._id}</span>{' '}
                                            | Role: <strong>{userDetail.user.role}</strong>
                                            {userDetail.user.userType ? ` (${userDetail.user.userType})` : ''}
                                        </Typography>
                                    </div>
                                    <div className="flex gap-2">
                                        <Chip
                                            label={`Role Perms: ${userDetail.rolePermissions.length}`}
                                            variant="outlined"
                                        />
                                        <Chip
                                            label={`User Overrides: ${userDetail.userPermissions.length}`}
                                            color="secondary"
                                            variant="outlined"
                                        />
                                        <Chip
                                            label={`Effective: ${userDetail.effectivePermissions.length}`}
                                            color="primary"
                                        />
                                    </div>
                                </div>
                            </Paper>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {groupedPermissions.map(([resource, perms]) => (
                                    <Paper key={resource} elevation={2} className="p-4">
                                        <Typography
                                            variant="subtitle1"
                                            className="font-bold uppercase text-gray-800"
                                        >
                                            {resource.replace(/_/g, ' ')}
                                        </Typography>
                                        <Divider className="my-2" />
                                        <div className="space-y-3">
                                            {perms.map((perm) => {
                                                const overrideState = getUserOverrideState(perm.name);
                                                const inherited = userDetail.rolePermissions.includes(
                                                    perm.name,
                                                );
                                                const effective = userDetail.effectivePermissions.includes(
                                                    perm.name,
                                                );
                                                const busy =
                                                    updatingKey ===
                                                    `user:${userDetail.user._id}:${perm.name}`;
                                                return (
                                                    <Box
                                                        key={perm._id}
                                                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1"
                                                    >
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-mono text-sm font-medium">
                                                                    {perm.name}
                                                                </span>
                                                                <Chip
                                                                    size="small"
                                                                    label={effective ? 'Allowed' : 'Denied'}
                                                                    color={effective ? 'success' : 'default'}
                                                                    variant="outlined"
                                                                />
                                                            </div>
                                                            <div className="text-xs text-gray-500">
                                                                Role default: {inherited ? 'allow' : 'none'}
                                                            </div>
                                                        </div>
                                                        <ToggleButtonGroup
                                                            size="small"
                                                            exclusive
                                                            value={overrideState}
                                                            disabled={busy}
                                                            onChange={(_e, val: OverrideState | null) =>
                                                                handleUserPermissionChange(perm.name, val)
                                                            }
                                                        >
                                                            <ToggleButton value="inherit">
                                                                Inherit
                                                            </ToggleButton>
                                                            <ToggleButton value="allow" color="success">
                                                                Allow
                                                            </ToggleButton>
                                                            <ToggleButton
                                                                value="deny"
                                                                color="error"
                                                                disabled={
                                                                    userDetail.user.role ===
                                                                    UserRole.SUPER_ADMIN
                                                                }
                                                            >
                                                                Deny
                                                            </ToggleButton>
                                                        </ToggleButtonGroup>
                                                    </Box>
                                                );
                                            })}
                                        </div>
                                    </Paper>
                                ))}
                            </div>
                        </>
                    ) : (
                        <Alert severity="info">
                            Select a user to view and manage user-level permissions.
                        </Alert>
                    )}
                </div>
            )}
        </div>
    );
};

export default RolesPermissions;
