import { useMemo, useState } from 'react';
import { Alert, CircularProgress, Switch, TextField, InputAdornment, Tooltip } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import { IPermissionItem, IRoleWithPermissions, UserRole } from '../../types';

interface IRolePermissionsPanelProps {
    rolesData: IRoleWithPermissions[];
    groupedPermissions: [string, IPermissionItem[]][];
    selectedRoleName: string;
    onSelectRole: (roleName: string) => void;
    updatingKey: string | null;
    onTogglePermission: (permissionName: string, currentlyEnabled: boolean) => Promise<void>;
    onResetRoleToDefault: (roleName: string, defaultCount?: number) => void;
}

const arePermissionSetsEqual = (current: string[], defaults?: string[]): boolean => {
    if (!defaults) return false;
    if (current.length !== defaults.length) return false;
    const defaultSet = new Set(defaults);
    return current.every((perm) => defaultSet.has(perm));
};

const RolePermissionsPanel: React.FC<IRolePermissionsPanelProps> = ({
    rolesData,
    groupedPermissions,
    selectedRoleName,
    onSelectRole,
    updatingKey,
    onTogglePermission,
    onResetRoleToDefault,
}) => {
    const [permSearch, setPermSearch] = useState<string>('');

    const selectedRoleEntry = useMemo(
        () => rolesData.find((entry) => entry.role.name === selectedRoleName) ?? null,
        [rolesData, selectedRoleName],
    );

    const filteredGroups = useMemo(() => {
        const query = permSearch.trim().toLowerCase();
        if (!query) return groupedPermissions;
        return groupedPermissions
            .map(([resource, perms]): [string, IPermissionItem[]] => [
                resource,
                perms.filter(
                    (perm) =>
                        perm.name.toLowerCase().includes(query) ||
                        (perm.description ?? '').toLowerCase().includes(query) ||
                        resource.toLowerCase().includes(query),
                ),
            ])
            .filter(([, perms]) => perms.length > 0);
    }, [groupedPermissions, permSearch]);

    const isSuperAdminRoleSelected = selectedRoleName === UserRole.SUPER_ADMIN;
    const selectedDefaults = selectedRoleEntry?.defaultPermissions;
    const isSelectedAtDefault = selectedRoleEntry
        ? arePermissionSetsEqual(selectedRoleEntry.permissions, selectedDefaults)
        : true;
    const isResettingSelected = updatingKey === `role:reset:${selectedRoleName}`;

    return (
        <div className="space-y-5">
            {/* Role Selector Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {rolesData.map(({ role, permissions, defaultPermissions }) => {
                    const isSelected = selectedRoleName === role.name;
                    const hasDefaults = Array.isArray(defaultPermissions) && defaultPermissions.length > 0;
                    const isCustomized =
                        hasDefaults && !arePermissionSetsEqual(permissions, defaultPermissions);
                    const isResettingCard = updatingKey === `role:reset:${role.name}`;

                    return (
                        <div
                            key={role._id}
                            role="button"
                            tabIndex={0}
                            onClick={() => onSelectRole(role.name)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    onSelectRole(role.name);
                                }
                            }}
                            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                                isSelected
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                                    : 'bg-white text-slate-800 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40'
                            }`}
                        >
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold tracking-tight truncate">
                                        {role.name}
                                    </span>
                                    <VerifiedUserOutlinedIcon
                                        sx={{ fontSize: 15 }}
                                        className={isSelected ? 'text-indigo-200' : 'text-slate-400'}
                                    />
                                </div>
                                <p
                                    className={`text-[11px] mt-1 font-medium ${
                                        isSelected ? 'text-indigo-100' : 'text-slate-500'
                                    }`}
                                >
                                    {permissions.length} permission{permissions.length === 1 ? '' : 's'}
                                </p>
                            </div>

                            {hasDefaults && (
                                <div className="flex items-center justify-between gap-1.5 pt-1">
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                            isSelected
                                                ? isCustomized
                                                    ? 'bg-amber-400/20 text-amber-100 border-amber-300/40'
                                                    : 'bg-white/15 text-white border-white/25'
                                                : isCustomized
                                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        }`}
                                    >
                                        {isCustomized ? 'Customized' : 'Default'}
                                    </span>

                                    {isCustomized && (
                                        <Tooltip title={`Reset ${role.name} to default`}>
                                            <button
                                                type="button"
                                                disabled={isResettingCard}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onResetRoleToDefault(
                                                        role.name,
                                                        defaultPermissions.length,
                                                    );
                                                }}
                                                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                                                    isSelected
                                                        ? 'bg-white text-indigo-700 border-white hover:bg-indigo-50'
                                                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200'
                                                }`}
                                            >
                                                {isResettingCard ? (
                                                    <CircularProgress size={10} color="inherit" />
                                                ) : (
                                                    <RestartAltOutlinedIcon sx={{ fontSize: 12 }} />
                                                )}
                                                Reset
                                            </button>
                                        </Tooltip>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Role Header, Reset Action & Permission Filter */}
            {selectedRoleEntry && (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="text-lg font-bold text-slate-900">
                                Role: <span className="text-indigo-600">{selectedRoleEntry.role.name}</span>
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                {selectedRoleEntry.permissions.length} enabled
                            </span>
                            {selectedDefaults && selectedDefaults.length > 0 && (
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                        isSelectedAtDefault
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-amber-50 text-amber-800 border-amber-200'
                                    }`}
                                >
                                    {isSelectedAtDefault
                                        ? 'Matches Default'
                                        : `Default: ${selectedDefaults.length}`}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            {selectedRoleEntry.role.description || 'System RBAC role definition'}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {selectedDefaults && selectedDefaults.length > 0 && (
                            <button
                                type="button"
                                disabled={isSelectedAtDefault || isResettingSelected}
                                onClick={() =>
                                    onResetRoleToDefault(selectedRoleEntry.role.name, selectedDefaults.length)
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                            >
                                {isResettingSelected ? (
                                    <CircularProgress size={14} color="inherit" />
                                ) : (
                                    <RestartAltOutlinedIcon sx={{ fontSize: 16 }} />
                                )}
                                {isResettingSelected
                                    ? 'Resetting...'
                                    : isSelectedAtDefault
                                      ? 'At Default'
                                      : 'Reset to Default'}
                            </button>
                        )}

                        <TextField
                            size="small"
                            placeholder="Filter permissions..."
                            value={permSearch}
                            onChange={(e) => setPermSearch(e.target.value)}
                            sx={{ minWidth: 230 }}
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
                    </div>
                </div>
            )}

            {isSuperAdminRoleSelected && (
                <Alert
                    severity="info"
                    icon={<LockOutlinedIcon fontSize="inherit" />}
                    sx={{ borderRadius: '14px' }}
                >
                    <strong>superAdmin</strong> retains all system permissions and cannot have access revoked.
                </Alert>
            )}

            {/* Permission Matrix Cards */}
            {filteredGroups.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                    No permissions match &ldquo;{permSearch}&rdquo;.
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredGroups.map(([resource, perms]) => (
                        <div
                            key={resource}
                            className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col"
                        >
                            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                    {resource.replace(/_/g, ' ')}
                                </h4>
                                <span className="text-[11px] font-semibold text-slate-400">
                                    {perms.length} rule{perms.length === 1 ? '' : 's'}
                                </span>
                            </div>

                            <div className="divide-y divide-slate-100">
                                {perms.map((perm) => {
                                    const enabled =
                                        selectedRoleEntry?.permissions.includes(perm.name) ?? false;
                                    const busy = updatingKey === `role:${selectedRoleName}:${perm.name}`;
                                    return (
                                        <div
                                            key={perm._id}
                                            className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                                        >
                                            <div className="min-w-0">
                                                <p className="font-mono text-xs sm:text-sm font-semibold text-slate-800 truncate">
                                                    {perm.name}
                                                </p>
                                                {perm.description && (
                                                    <p className="text-xs text-slate-500 mt-0.5">
                                                        {perm.description}
                                                    </p>
                                                )}
                                            </div>
                                            <Switch
                                                size="small"
                                                color="primary"
                                                checked={enabled}
                                                disabled={
                                                    busy ||
                                                    isResettingSelected ||
                                                    (isSuperAdminRoleSelected && enabled)
                                                }
                                                onChange={() => onTogglePermission(perm.name, enabled)}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default RolePermissionsPanel;
