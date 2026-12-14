import { useMemo, useState } from 'react';
import {
    Alert,
    Chip,
    CircularProgress,
    FormControl,
    InputAdornment,
    InputLabel,
    MenuItem,
    Select,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import {
    IPermissionItem,
    IRbacUserSummary,
    IUserPermissionsDetail,
    PermissionEffect,
    UserRole,
} from '../../types';

export type OverrideState = 'inherit' | PermissionEffect;

interface IUserPermissionsPanelProps {
    usersList: IRbacUserSummary[];
    userSearch: string;
    onUserSearchChange: (value: string) => void;
    userRoleFilter: string;
    onUserRoleFilterChange: (value: string) => void;
    selectedUserId: string;
    onSelectUser: (userId: string) => void;
    userDetail: IUserPermissionsDetail | null;
    isLoadingUserDetail: boolean;
    groupedPermissions: [string, IPermissionItem[]][];
    updatingKey: string | null;
    onChangeUserPermission: (permissionName: string, nextState: OverrideState | null) => Promise<void>;
}

const UserPermissionsPanel: React.FC<IUserPermissionsPanelProps> = ({
    usersList,
    userSearch,
    onUserSearchChange,
    userRoleFilter,
    onUserRoleFilterChange,
    selectedUserId,
    onSelectUser,
    userDetail,
    isLoadingUserDetail,
    groupedPermissions,
    updatingKey,
    onChangeUserPermission,
}) => {
    const [permSearch, setPermSearch] = useState<string>('');

    const filteredGroups = useMemo(() => {
        const query = permSearch.trim().toLowerCase();
        if (!query) return groupedPermissions;
        return groupedPermissions
            .map(([resource, perms]): [string, IPermissionItem[]] => [
                resource,
                perms.filter(
                    (perm) =>
                        perm.name.toLowerCase().includes(query) ||
                        resource.toLowerCase().includes(query) ||
                        (perm.description ?? '').toLowerCase().includes(query),
                ),
            ])
            .filter(([, perms]) => perms.length > 0);
    }, [groupedPermissions, permSearch]);

    const getUserOverrideState = (permissionName: string): OverrideState => {
        const override = userDetail?.userPermissions.find((item) => item.permissionName === permissionName);
        return override ? override.effect : 'inherit';
    };

    return (
        <div className="space-y-5">
            {/* Search & Target User Selection Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
                    <TextField
                        label="Search user (name or email)"
                        size="small"
                        value={userSearch}
                        onChange={(e) => onUserSearchChange(e.target.value)}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon fontSize="small" className="text-slate-400" />
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />
                    <FormControl size="small">
                        <InputLabel id="rbac-role-filter-label">Filter by Role</InputLabel>
                        <Select
                            labelId="rbac-role-filter-label"
                            value={userRoleFilter}
                            label="Filter by Role"
                            onChange={(e) => onUserRoleFilterChange(e.target.value)}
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
                        <InputLabel id="rbac-select-user-label">Target User</InputLabel>
                        <Select
                            labelId="rbac-select-user-label"
                            value={selectedUserId}
                            label="Target User"
                            onChange={(e) => onSelectUser(e.target.value)}
                        >
                            {usersList.map((u) => (
                                <MenuItem key={u._id} value={u._id}>
                                    {u.name} ({u.role}) — {u.email}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <TextField
                        label="Filter permissions"
                        size="small"
                        value={permSearch}
                        onChange={(e) => setPermSearch(e.target.value)}
                    />
                </div>
            </div>

            {isLoadingUserDetail ? (
                <div className="flex justify-center py-12">
                    <CircularProgress />
                </div>
            ) : userDetail ? (
                <>
                    {/* User Summary Banner */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-bold text-slate-900">{userDetail.user.name}</h3>
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    {userDetail.user.role}
                                </span>
                                {userDetail.user.userType && (
                                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                        {userDetail.user.userType}
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                                {userDetail.user.email} &bull; ID:{' '}
                                <span className="font-mono text-slate-700">{userDetail.user._id}</span>
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <Chip
                                size="small"
                                label={`Role Default: ${userDetail.rolePermissions.length}`}
                                variant="outlined"
                            />
                            <Chip
                                size="small"
                                label={`Overrides: ${userDetail.userPermissions.length}`}
                                color="secondary"
                                variant="outlined"
                            />
                            <Chip
                                size="small"
                                label={`Effective: ${userDetail.effectivePermissions.length}`}
                                color="primary"
                            />
                        </div>
                    </div>

                    {/* Permission Override Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {filteredGroups.map(([resource, perms]) => (
                            <div
                                key={resource}
                                className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5"
                            >
                                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                        {resource.replace(/_/g, ' ')}
                                    </h4>
                                    <span className="text-[11px] font-semibold text-slate-400">
                                        {perms.length} rules
                                    </span>
                                </div>

                                <div className="divide-y divide-slate-100">
                                    {perms.map((perm) => {
                                        const overrideState = getUserOverrideState(perm.name);
                                        const inherited = userDetail.rolePermissions.includes(perm.name);
                                        const effective = userDetail.effectivePermissions.includes(perm.name);
                                        const busy =
                                            updatingKey === `user:${userDetail.user._id}:${perm.name}`;
                                        return (
                                            <div
                                                key={perm._id}
                                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-3 first:pt-0 last:pb-0"
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-mono text-xs sm:text-sm font-semibold text-slate-800 truncate">
                                                            {perm.name}
                                                        </span>
                                                        <Chip
                                                            size="small"
                                                            label={effective ? 'Allowed' : 'Denied'}
                                                            color={effective ? 'success' : 'default'}
                                                            variant="outlined"
                                                        />
                                                    </div>
                                                    <p className="text-xs text-slate-500 mt-0.5">
                                                        Role default: {inherited ? 'allow' : 'none'}
                                                    </p>
                                                </div>
                                                <ToggleButtonGroup
                                                    size="small"
                                                    exclusive
                                                    value={overrideState}
                                                    disabled={busy}
                                                    onChange={(_e, val: OverrideState | null) =>
                                                        onChangeUserPermission(perm.name, val)
                                                    }
                                                >
                                                    <ToggleButton value="inherit">Inherit</ToggleButton>
                                                    <ToggleButton value="allow" color="success">
                                                        Allow
                                                    </ToggleButton>
                                                    <ToggleButton
                                                        value="deny"
                                                        color="error"
                                                        disabled={
                                                            userDetail.user.role === UserRole.SUPER_ADMIN
                                                        }
                                                    >
                                                        Deny
                                                    </ToggleButton>
                                                </ToggleButtonGroup>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            ) : (
                <Alert severity="info" sx={{ borderRadius: '14px' }}>
                    Select a user from the dropdown above to view and manage user-level permission overrides.
                </Alert>
            )}
        </div>
    );
};

export default UserPermissionsPanel;
